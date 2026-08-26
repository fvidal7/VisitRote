// Descoberta dos pontos de uma região, sem back-end nenhum: o navegador
// fala direto com três serviços públicos e gratuitos.
//
//   Nominatim  → "Ouro Preto" vira centro e moldura (bbox)
//   Overpass   → os pontos catalogados dentro da moldura
//   Wikipédia  → a descrição e o sinal de "isso aqui é conhecido"
//
// A Wikipédia não é enfeite: numa cidade que vocês não conhecem, uma
// lista de 80 nomes não ajuda a decidir nada — quem decide é a descrição.
//
// Nominatim e Overpass pedem uso comedido, e o desenho respeita isso: a
// busca só dispara no envio do formulário (autocomplete a cada tecla é
// proibido pela política do Nominatim) e cada região é consultada uma
// vez, com o resultado guardado no banco junto dela.

import { distanceKm } from './format'

const NOMINATIM = 'https://nominatim.openstreetmap.org/search'
const WIKIPEDIA = 'https://pt.wikipedia.org/w/api.php'
const WIKIDATA = 'https://www.wikidata.org/w/api.php'

// O Overpass é o único dos quatro que cai — os outros são CDN, este é um
// punhado de servidores doados. Quando o principal recusa (sobrecarga, ou
// a faixa de IP do celular na banda larga móvel), a recusa vem do portão
// de entrada, sem cabeçalho de CORS: o navegador não deixa ler nem o
// código do erro, e o `fetch` estoura como se fosse falta de internet.
// Daí a lista: um espelho fora do ar não pode matar a funcionalidade.
//
// O primeiro é o principal, e é nele que as duas primeiras tentativas
// caem. Os outros dois são reserva de verdade — para quando o principal
// está fora, e não para dividir o trabalho com ele. Medindo em agosto de
// 2026 os dois estavam mortos (500 sem cabeçalho de CORS, quando
// respondiam), e quem sustentava a busca era o primeiro sozinho.
const ESPELHOS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

// Prazos nossos, porque o navegador não tem um: sem isso o celular fica
// pendurado até o sistema operacional cortar a conexão, o que na rua
// acontece calado e sem aviso — e era o que a tela chamava de "sem
// conexão".
//
// O prazo do contorno é folgado de propósito. A tentação é apertá-lo,
// porque ele é a parte lenta, mas medindo dá 31s em Ouro Preto e 32s no
// Rio: cortar em 30s trocaria justamente Ouro Preto pelo retângulo que
// invade Mariana — o defeito que o contorno existe para evitar. 50s
// aceita os dois e ainda corta o que travou de verdade.
//
// Por tamanho não dava para separar: Ouro Preto (2885 km²) é maior que o
// Rio (2669). O que pesa é quanta coisa está catalogada dentro, não o
// tamanho — daí o critério ser o relógio.
const PRAZO_CONTORNO = 50000
const PRAZO_RETANGULO = 60000
// A reserva só recebe a consulta do retângulo, que o servidor principal
// responde em 2,5s. Um espelho que não devolveu nada em 25s não vai
// devolver — e pagar 60s em cada um dos dois transformava uma busca
// perdida em quase três minutos de rodinha antes do aviso.
const PRAZO_ESPELHO = 25000
const PRAZO_PADRAO = 20000

// Acima disso o Overpass demora demais e a lista perde a graça — é um
// estado inteiro, não uma viagem. A UI usa isso para explicar em vez de
// deixar a busca estourar.
export const AREA_MAXIMA_KM2 = 6000

// Uma cidade grande devolve centenas de pontos; passando disso a tela
// vira rolagem infinita. Cortamos pelos mais conhecidos.
const TETO_CANDIDATOS = 120

const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\(.*?\)/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na'])

const palavras = (s) =>
  new Set(norm(s).split(' ').filter((t) => t.length > 1 && !LIGACOES.has(t)))

// Comparar por substring não serve: "Igreja São Francisco de Assis" (OSM)
// e "Igreja de São Francisco de Assis (Mariana)" (Wikipédia) são o mesmo
// lugar e nenhuma contém a outra. Comparando as palavras que importam,
// são idênticas.
function parecido(a, b) {
  const pa = palavras(a)
  const pb = palavras(b)
  if (pa.size === 0 || pb.size === 0) return false
  let comuns = 0
  for (const t of pa) if (pb.has(t)) comuns++
  return comuns / Math.min(pa.size, pb.size) >= 0.7
}

// "Sem conexão" era o que a tela dizia para qualquer `fetch` que
// estourasse, e quase nunca era verdade: serviço fora do ar, consulta
// pesada demais e limite de uso caem todos aqui e pedem reações
// diferentes ("espera um minuto" não adianta se o wi-fi caiu, e "veja sua
// internet" faz procurar defeito onde não tem).
async function pedir(url, { prazo = PRAZO_PADRAO, ...opcoes } = {}) {
  let res
  try {
    res = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(prazo) })
  } catch (e) {
    if (e.name === 'TimeoutError') {
      throw new Error('A busca demorou demais e foi interrompida.')
    }
    // `navigator.onLine` só é confiável no negativo: falso é falta de rede
    // mesmo, verdadeiro não promete que o outro lado respondeu.
    throw new Error(
      navigator.onLine === false
        ? 'Sem conexão para buscar agora.'
        : 'O serviço de busca não atendeu. Tente de novo em um minuto.'
    )
  }
  if (!res.ok) {
    throw new Error(
      res.status === 429
        ? 'O serviço de busca está cheio agora. Tente de novo em um minuto.'
        : `O serviço de busca respondeu ${res.status}. Tente de novo em um minuto.`
    )
  }
  return res.json()
}

// ── 1. Que região é essa? ───────────────────────────────────────────

// O Nominatim responde com qualquer coisa que case com o texto, e "ter
// boundingbox" não separa nada: loja, rua e prédio também têm. Buscar
// "Zona Sul - RJ" devolve seis supermercados da rede Zona Sul, e o app
// os oferecia como se fossem regiões.
//
// Escolher um deles não dava erro, dava coisa pior: loja é `way`, não
// `relation`, então a busca pelo contorno era pulada e sobrava o
// retângulo — 31 por 66 metros, o prédio do mercado. Dentro dele não há
// ponto turístico nenhum, e o casal ficava esperando por nada.
//
// Região de verdade é `boundary` (limite administrativo) ou `place`
// (cidade, vila, bairro, ilha). O resto não é lugar onde se passeia, é
// lugar onde se está.
const CATEGORIAS_DE_REGIAO = new Set(['boundary', 'place'])

// A categoria é um atalho; o critério de verdade é a moldura ter tamanho.
// "Chapada Diamantina" existe no OSM só como um ponto solto, e o
// Nominatim devolve uma moldura de 10 por 10 metros para ele — buscar
// passeios ali dá o mesmo nada que o supermercado dava, e demoraria o
// mesmo tanto para não achar. Meio quilômetro de lado descarta esses sem
// ameaçar bairro nenhum: Copacabana, o menor caso real que medi, tem 10
// km².
const AREA_MINIMA_KM2 = 0.25

// Pedimos mais do que vamos mostrar porque os filtros cortam: numa busca
// em que as primeiras respostas são comércio, os 6 de antes podiam virar
// zero e esconder a cidade que estava logo abaixo.
const PEDIDOS_AO_NOMINATIM = 15
const REGIOES_NA_TELA = 6

export async function buscarRegioes(termo) {
  const url = `${NOMINATIM}?${new URLSearchParams({
    q: termo,
    format: 'jsonv2',
    limit: String(PEDIDOS_AO_NOMINATIM),
    addressdetails: '1',
    'accept-language': 'pt-BR',
  })}`

  const data = await pedir(url)

  const achados = data
    .filter((r) => r.boundingbox && CATEGORIAS_DE_REGIAO.has(r.category))
    .map((r) => {
      const [minLat, maxLat, minLng, maxLng] = r.boundingbox.map(Number)
      const nome =
        r.name || String(r.display_name).split(',')[0].trim()
      const endereco = r.address ?? {}
      const largura = distanceKm(
        { lat: minLat, lng: minLng },
        { lat: minLat, lng: maxLng }
      )
      const altura = distanceKm(
        { lat: minLat, lng: minLng },
        { lat: maxLat, lng: minLng }
      )

      // A comparação é antes do arredondamento de propósito: `area` é
      // inteiro para a tela, e 0,3 km² arredondado viraria 0.
      const area = largura * altura
      if (area < AREA_MINIMA_KM2) return null

      return {
        nome,
        detalhe: [endereco.state, endereco.country].filter(Boolean).join(', '),
        lat: Number(r.lat),
        lng: Number(r.lon),
        minLat,
        maxLat,
        minLng,
        maxLng,
        area: Math.round(area),
        fonte: `osm:${r.osm_type}/${r.osm_id}`,
        // O contorno de verdade do município, quando existe. Sem ele a
        // busca usaria só o retângulo, que em Ouro Preto invade Mariana.
        areaOsm: r.osm_type === 'relation' ? 3600000000 + Number(r.osm_id) : null,
      }
    })
    .filter(Boolean)

  // O Nominatim costuma devolver a mesma cidade duas vezes (o ponto e o
  // contorno). Duas linhas idênticas na tela só confundem — e entre as
  // duas queremos a que tem contorno, que dá a busca precisa.
  const unicos = new Map()
  for (const a of achados) {
    const chave = `${norm(a.nome)}|${norm(a.detalhe)}`
    const atual = unicos.get(chave)
    if (!atual || (!atual.areaOsm && a.areaOsm)) unicos.set(chave, a)
  }
  // O corte é aqui, e não no pedido: o Nominatim já devolve por
  // relevância, então sobram as 6 mais relevantes que sobreviveram ao
  // filtro — em vez das 6 primeiras de qualquer tipo.
  return [...unicos.values()].slice(0, REGIOES_NA_TELA)
}

// Zoom que faz a moldura caber na tela — o mapa abre já mostrando a
// região inteira em vez de um quarteirão dela.
export function zoomDaRegiao({ minLat, maxLat, minLng, maxLng }) {
  const graus = Math.max(maxLat - minLat, (maxLng - minLng) * 0.7)
  if (graus > 1.2) return 8
  if (graus > 0.6) return 9
  if (graus > 0.3) return 10
  if (graus > 0.15) return 11
  if (graus > 0.07) return 12
  return 13
}

// ── 2. O que tem catalogado lá ──────────────────────────────────────

const FILTROS = [
  '["tourism"~"^(attraction|viewpoint|artwork|museum|gallery|theme_park|zoo|aquarium)$"]',
  '["natural"~"^(beach|waterfall|peak|cave_entrance|hot_spring)$"]',
  '["historic"]',
  '["leisure"~"^(park|nature_reserve|garden)$"]',
  '["waterway"="waterfall"]',
]

// As 6 categorias do app cobrem bem litoral e serra. O que não casa cai
// em 'passeio' de propósito: categoria errada dá para corrigir depois no
// ✏️ Corrigir, ponto que não aparece some para sempre.
const IGREJAS = new Set(['church', 'chapel', 'cathedral', 'monastery'])

function categoriaDeTags(t) {
  if (t.natural === 'beach') return 'praia'
  if (t.waterway === 'waterfall' || t.natural === 'waterfall') return 'cachoeira'
  if (t.natural === 'water' || t.natural === 'hot_spring') return 'lagoa'
  if (
    t.natural === 'peak' ||
    t.natural === 'cave_entrance' ||
    t.leisure === 'nature_reserve'
  )
    return 'trilha'
  if (
    t.historic ||
    t.tourism === 'museum' ||
    t.tourism === 'gallery' ||
    // Numa cidade histórica quase todo cartão-postal é igreja, e a
    // maioria não carrega tag `historic` nenhuma.
    t.amenity === 'place_of_worship' ||
    IGREJAS.has(t.building)
  )
    return 'historico'
  return 'passeio'
}

// Duas formas de delimitar. O contorno do município é muito melhor — o
// retângulo em volta de Ouro Preto pega meia Mariana junto —, mas nem
// todo resultado do Nominatim tem relação com área no Overpass, então o
// retângulo fica de reserva.
function consultaOverpass(regiao, usarArea, prazo) {
  const dentro = usarArea
    ? '(area.regiao)'
    : `(${regiao.minLat},${regiao.minLng},${regiao.maxLat},${regiao.maxLng})`

  // Exigir `name` é o filtro mais barato contra ruído: ponto sem nome
  // não vira sugestão de passeio para ninguém.
  //
  // `nwr` (nó, linha e relação de uma vez) no lugar de um `node` mais um
  // `way`: metade das buscas dentro do contorno, que é a parte cara —
  // Ouro Preto caiu de 48s para 31s, o Rio de 60s para 32s. De brinde
  // entram as relações, que são os parques e conjuntos históricos
  // desenhados como multipolígono e que antes ficavam de fora (6 a mais
  // só em Ouro Preto).
  const partes = FILTROS.map((f) => `nwr${f}["name"]${dentro};`).join('')

  const area = usarArea ? `area(${regiao.areaOsm})->.regiao;` : ''
  // O teto do servidor é o nosso prazo, e não um número fixo. Sobrando
  // teto, a consulta que já desistimos de esperar segue ocupando um dos 2
  // lugares que o Overpass dá por IP, e é a tentativa seguinte que paga:
  // com 60 fixo contra os 50 do contorno, o retângulo logo depois levava
  // 504 de um servidor ocupado por nós mesmos. O servidor conta a partir
  // do momento em que a consulta sai da fila, então a folga não zera —
  // mas encolhe do tamanho da espera na fila, e não mais dos 10s inteiros.
  const teto = Math.round(prazo / 1000)
  return `[out:json][timeout:${teto}];${area}(${partes});out body center 600;`
}

// ── 3. A Wikipédia, que dá descrição e relevância ───────────────────

async function geoartigos(regiao) {
  const raio = Math.min(
    10000,
    Math.round(
      (distanceKm(
        { lat: regiao.minLat, lng: regiao.minLng },
        { lat: regiao.maxLat, lng: regiao.maxLng }
      ) /
        2) *
        1000
    ) || 5000
  )

  const url = `${WIKIPEDIA}?${new URLSearchParams({
    action: 'query',
    list: 'geosearch',
    gscoord: `${regiao.lat}|${regiao.lng}`,
    gsradius: String(Math.max(raio, 1000)),
    gslimit: '500',
    format: 'json',
    origin: '*',
  })}`

  try {
    const data = await pedir(url)
    return data?.query?.geosearch ?? []
  } catch {
    // Sem Wikipédia a importação ainda funciona, só fica mais seca.
    return []
  }
}

// Muito ponto traz `wikidata` sem trazer `wikipedia`. Uma chamada só
// converte os códigos (Q1234) no título do artigo em português — e é o
// que mais aumenta a quantidade de descrição na lista.
async function titulosDoWikidata(ids) {
  const fora = {}
  for (let i = 0; i < ids.length; i += 50) {
    const url = `${WIKIDATA}?${new URLSearchParams({
      action: 'wbgetentities',
      ids: ids.slice(i, i + 50).join('|'),
      props: 'sitelinks',
      sitefilter: 'ptwiki',
      format: 'json',
      origin: '*',
    })}`
    try {
      const data = await pedir(url)
      for (const [id, ent] of Object.entries(data?.entities ?? {})) {
        const titulo = ent?.sitelinks?.ptwiki?.title
        if (titulo) fora[id] = titulo
      }
    } catch {
      /* segue sem estes */
    }
  }
  return fora
}

async function resumos(titulos) {
  const texto = {}
  // `exlimit` é 20 por requisição para quem não é bot.
  for (let i = 0; i < titulos.length; i += 20) {
    const lote = titulos.slice(i, i + 20)
    const url = `${WIKIPEDIA}?${new URLSearchParams({
      action: 'query',
      prop: 'extracts',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      exlimit: '20',
      redirects: '1',
      titles: lote.join('|'),
      format: 'json',
      origin: '*',
    })}`
    try {
      const data = await pedir(url)
      const q = data?.query ?? {}

      // O título que volta não é sempre o que foi pedido: a API arruma
      // maiúsculas (`normalized`) e segue redirecionamentos.
      const virou = {}
      for (const n of q.normalized ?? []) virou[n.from] = n.to
      for (const r of q.redirects ?? []) virou[r.from] = r.to

      const porTitulo = {}
      for (const p of Object.values(q.pages ?? {})) {
        // Alguns resumos começam com sobra de nota de rodapé ("0 Chafariz
        // dos Contos está…").
        if (p.extract) {
          porTitulo[p.title] = p.extract
            .replace(/\s+/g, ' ')
            .replace(/^[\d\s.,;:—–-]+/, '')
            .trim()
        }
      }

      for (const pedido of lote) {
        const passo1 = virou[pedido] ?? pedido
        const final = virou[passo1] ?? passo1
        if (porTitulo[final]) texto[pedido] = porTitulo[final]
      }
    } catch {
      /* segue sem o resumo deste lote */
    }
  }
  return texto
}

// Casar artigo com ponto: o jeito confiável é a própria tag `wikipedia`
// do OSM. Sem ela, aceitamos proximidade curta E nome compatível — só
// distância confunde vizinhos num centro histórico.
function casarComWiki(candidatos, artigos) {
  return candidatos.map((c) => {
    // A tag do OSM é a fonte mais confiável e vale ao pé da letra. Não dá
    // para procurá-la na lista do geosearch normalizando o nome: Ouro
    // Preto e Mariana têm, cada uma, uma "Igreja de Nossa Senhora do
    // Carmo", e os títulos só se distinguem pelo parêntese que a
    // normalização joga fora — foi assim que a igreja daqui ganhou a
    // descrição da de lá.
    const idioma = c.tagWiki?.match(/^([a-z-]+):(.+)$/)
    const daTag = idioma ? (idioma[1] === 'pt' ? idioma[2] : null) : c.tagWiki
    if (daTag) return { ...c, wiki: daTag }

    const perto = artigos.find(
      (a) =>
        distanceKm({ lat: a.lat, lng: a.lon }, c) <= 0.3 &&
        parecido(a.title, c.name)
    )
    return perto ? { ...c, wiki: perto.title } : c
  })
}

// ── 4. A busca inteira ──────────────────────────────────────────────

async function overpass(regiao, usarArea, espelho, prazo) {
  const data = await pedir(espelho, {
    method: 'POST',
    body: new URLSearchParams({
      data: consultaOverpass(regiao, usarArea, prazo),
    }),
    prazo,
  })
  return data.elements ?? []
}

// Área quando dá, retângulo quando não. A área é bem melhor: o retângulo
// em volta de Ouro Preto engole meia Mariana. Mas ela também é a parte
// cara — 31s de contorno contra 2,5s de retângulo no mesmo servidor —, e
// é onde a coisa toda costuma morrer.
//
// Por isso a segunda tentativa fica no mesmo servidor da primeira. O que
// muda entre as duas é a consulta, não o servidor: um Overpass que não
// deu conta dos 31s do contorno devolve o retângulo em 2,5s sem
// reclamar. Antes cada tentativa ia para um espelho diferente, e o efeito
// era o contrário do pretendido — a consulta barata era justamente a que
// ia para a reserva, e o único servidor de pé ficava com a parte cara e
// sozinho. Enquanto o contorno estourasse o prazo, cidade nenhuma
// importava.
//
// O que justificava espalhar era o "cheio agora" de repetir num servidor
// que ainda estava ocupado com a nossa consulta anterior. Isso agora se
// resolve no lugar certo: o teto da consulta é o nosso prazo, então a
// vaga se libera junto com a desistência.
async function pontosDoOverpass(regiao) {
  const tentativas = [
    ...(regiao.areaOsm
      ? [{ usarArea: true, espelho: 0, prazo: PRAZO_CONTORNO }]
      : []),
    { usarArea: false, espelho: 0, prazo: PRAZO_RETANGULO },
    { usarArea: false, espelho: 1, prazo: PRAZO_ESPELHO },
    { usarArea: false, espelho: 2, prazo: PRAZO_ESPELHO },
  ]

  // O primeiro erro, e não o último. Quem falha por último é sempre a
  // reserva, e a mensagem dela ("o serviço de busca não atendeu")
  // apagava a da tentativa que importa: um contorno estourando o prazo
  // chegava na tela como serviço fora do ar, e mandava procurar defeito
  // onde não tinha.
  let primeiroErro = null
  for (const { usarArea, espelho, prazo } of tentativas) {
    try {
      const elementos = await overpass(
        regiao,
        usarArea,
        ESPELHOS[espelho],
        prazo
      )
      // Área que não existe devolve vazio em vez de erro, daí só o
      // contorno vazio seguir adiante. Retângulo vazio é resposta de
      // verdade: não tem nada catalogado ali.
      if (elementos.length > 0 || !usarArea) return elementos
    } catch (e) {
      if (!primeiroErro) primeiroErro = e
    }
  }
  if (primeiroErro) throw primeiroErro
  return []
}

export async function buscarPontos(regiao) {
  const brutos = (await pontosDoOverpass(regiao))
    .map((el) => {
      const lat = el.lat ?? el.center?.lat
      const lng = el.lon ?? el.center?.lon
      const t = el.tags ?? {}
      if (lat == null || lng == null || !t.name) return null
      return {
        ref: `${el.type}/${el.id}`,
        name: t.name,
        city: t['addr:city'] || regiao.nome,
        category: categoriaDeTags(t),
        lat,
        lng,
        tagWiki: t.wikipedia ?? null,
        tagWikidata: t.wikidata ?? null,
        temWikidata: Boolean(t.wikidata || t.wikipedia),
        wiki: null,
        description: null,
      }
    })
    .filter(Boolean)

  // O mesmo ponto às vezes é nó e área ao mesmo tempo (a praia e o
  // polígono da praia). Nome igual a menos de 150 m é o mesmo lugar.
  const unicos = []
  for (const c of brutos) {
    const repetido = unicos.some(
      (u) => distanceKm(u, c) < 0.15 && parecido(u.name, c.name)
    )
    if (!repetido) unicos.push(c)
  }

  const porGeo = casarComWiki(unicos, await geoartigos(regiao))

  const porQ = await titulosDoWikidata([
    ...new Set(
      porGeo.filter((c) => !c.wiki && c.tagWikidata).map((c) => c.tagWikidata)
    ),
  ])
  const comWiki = porGeo.map((c) =>
    c.wiki || !porQ[c.tagWikidata] ? c : { ...c, wiki: porQ[c.tagWikidata] }
  )

  const textos = await resumos([
    ...new Set(comWiki.map((c) => c.wiki).filter(Boolean)),
  ])

  const completos = comWiki.map((c) => ({
    ...c,
    description: c.wiki ? (textos[c.wiki] ?? null) : null,
    // Pré-marcado é quem tem sinal de ser conhecido. Praia e cachoeira
    // com nome próprio entram porque, no litoral, isso já é o passeio.
    escolhido:
      Boolean(c.wiki) ||
      c.temWikidata ||
      c.category === 'praia' ||
      c.category === 'cachoeira',
  }))

  const peso = (c) =>
    (c.description ? 4 : 0) +
    (c.wiki ? 2 : 0) +
    (c.temWikidata ? 2 : 0) +
    (c.escolhido ? 1 : 0)

  const ordenados = completos.sort(
    (a, b) => peso(b) - peso(a) || a.name.localeCompare(b.name, 'pt-BR')
  )

  return {
    candidatos: ordenados.slice(0, TETO_CANDIDATOS),
    achados: ordenados.length,
  }
}

// ── 5. O que já está no mapa ────────────────────────────────────────

// Importar Búzios de novo não pode trazer a Geribá que já está lá desde
// os 46 do código — e ela não tem `source_ref` para comparar, daí o
// segundo critério: mesmo lugar é nome parecido a menos de 150 m.
export function marcarExistentes(candidatos, lugares) {
  const refs = new Set(lugares.map((p) => p.source_ref).filter(Boolean))

  return candidatos.map((c) => {
    if (refs.has(c.ref)) return { ...c, jaTem: true }
    const igual = lugares.some(
      (p) => distanceKm(p, c) <= 0.15 && parecido(p.name, c.name)
    )
    return igual ? { ...c, jaTem: true } : c
  })
}
