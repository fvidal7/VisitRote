// Pontos turísticos da região de Rio das Ostras.
// Coordenadas vindas do OpenStreetMap (Overpass API); os itens com
// `approx: true` foram posicionados manualmente e podem ser ajustados.

// A região que vem no código e não se apaga. As outras vivem na tabela
// `regions`, uma por espaço — e é por isso que lugar sem `region_id` é
// lugar daqui.
//
// Ela não vale mais para todo mundo: quem carrega este pacote é quem tem
// `couples.base_region = 'rio-das-ostras'`. Espaço novo entra sem pacote
// nenhum, começa vazio e importa a própria cidade — senão quem mora
// longe daqui abriria o app com 46 praias que nunca vai visitar e não
// consegue remover.
export const PACOTE_BASE = 'rio-das-ostras'

export const REGIAO_BASE = {
  id: 'base',
  nome: 'Rio das Ostras e região',
  lat: -22.72,
  lng: -41.97,
  zoom: 10,
}

// Lugar importado sempre traz `region_id`; o `??` só responde por quem
// veio do pacote embutido, que é a única origem sem coluna no banco.
export const regiaoDe = (place) => place?.region_id ?? REGIAO_BASE.id

// 'Macaé (Sana)' e 'Macaé (Glicério)' contam como Macaé nos filtros e
// nas estatísticas — o parêntese é só para localizar o distrito.
export function baseCity(city) {
  return city.replace(/\s*\(.*\)\s*$/, '')
}

export const CATEGORIES = {
  praia: { label: 'Praia', emoji: '🏖️', color: '#0ea5e9' },
  lagoa: { label: 'Lagoa', emoji: '🏞️', color: '#14b8a6' },
  cachoeira: { label: 'Cachoeira', emoji: '💦', color: '#8b5cf6' },
  trilha: { label: 'Trilha', emoji: '🥾', color: '#f59e0b' },
  historico: { label: 'Histórico', emoji: '🏛️', color: '#f43f5e' },
  passeio: { label: 'Passeio', emoji: '📸', color: '#6366f1' },
}

const CATEGORIA_PADRAO = { label: 'Outro', emoji: '📍', color: '#64748b' }

// `places.category` é texto livre no banco, então um lugar pode chegar
// com categoria que o app ainda não conhece. Ler CATEGORIES direto
// devolveria undefined e o `cat.color` derrubaria a tela inteira.
export function categoria(key) {
  return CATEGORIES[key] ?? CATEGORIA_PADRAO
}

export const PLACES = [
  // ── Rio das Ostras ────────────────────────────────────────────────
  {
    id: 'rdo-praia-centro',
    name: 'Praia do Centro',
    city: 'Rio das Ostras',
    category: 'praia',
    lat: -22.52794,
    lng: -41.94422,
    description:
      'A praia do coração da cidade, com a Praça 1º de Junho e o pôr do sol na Boca da Barra.',
  },
  {
    id: 'rdo-costazul',
    name: 'Praia Costazul',
    city: 'Rio das Ostras',
    category: 'praia',
    lat: -22.51675,
    lng: -41.91674,
    description:
      'A mais famosa de Rio das Ostras: orla extensa, ciclovia e mar aberto.',
  },
  {
    id: 'rdo-tartaruga',
    name: 'Praia da Tartaruga',
    city: 'Rio das Ostras',
    category: 'praia',
    lat: -22.5215,
    lng: -41.9295,
    approx: true,
    description: 'Pequena e charmosa, entre o Centro e a Costazul.',
  },
  {
    id: 'rdo-iriry',
    name: 'Lagoa de Iriry',
    city: 'Rio das Ostras',
    category: 'lagoa',
    lat: -22.50747,
    lng: -41.91217,
    description:
      'Lagoa de águas esverdeadas coladinha na praia — clássico para relaxar em família.',
  },
  {
    id: 'rdo-costoes',
    name: 'Monumento Natural dos Costões Rochosos',
    city: 'Rio das Ostras',
    category: 'trilha',
    lat: -22.52857,
    lng: -41.92274,
    description:
      'Caminhada pelas pedras à beira-mar, com mirantes, a Estátua da Baleia e piscininhas naturais.',
  },
  {
    id: 'rdo-letreiro',
    name: 'Letreiro de Rio das Ostras',
    city: 'Rio das Ostras',
    category: 'passeio',
    lat: -22.52435,
    lng: -41.92119,
    description: 'Foto obrigatória no letreiro da cidade, na orla.',
  },
  {
    id: 'rdo-virgem',
    name: 'Praia Virgem',
    city: 'Rio das Ostras',
    category: 'praia',
    lat: -22.503,
    lng: -41.899,
    approx: true,
    description: 'Trecho selvagem e quase deserto do litoral norte da cidade.',
  },
  {
    id: 'rdo-itapebussus',
    name: 'Lagoa de Itapebussus',
    city: 'Rio das Ostras',
    category: 'lagoa',
    lat: -22.479,
    lng: -41.8832,
    description:
      'Lagoa e praia selvagem dentro da reserva de restinga de Itapebussus.',
  },
  {
    id: 'rdo-gemeas',
    name: 'Praias Gêmeas',
    city: 'Rio das Ostras',
    category: 'praia',
    lat: -22.47679,
    lng: -41.8636,
    description: 'Duas enseadas gêmeas escondidas rumo ao Mar do Norte.',
  },
  {
    id: 'rdo-petroglifos',
    name: 'Petróglifos do Mar do Norte',
    city: 'Rio das Ostras',
    category: 'historico',
    lat: -22.46745,
    lng: -41.86122,
    description: 'Gravuras rupestres milenares nas pedras da praia.',
  },

  // ── Macaé ─────────────────────────────────────────────────────────
  {
    id: 'mac-pecado',
    name: 'Praia do Pecado',
    city: 'Macaé',
    category: 'praia',
    lat: -22.41142,
    lng: -41.80844,
    description: 'A praia queridinha de Macaé, com quiosques e mar animado.',
  },
  {
    id: 'mac-campista',
    name: 'Praia Campista',
    city: 'Macaé',
    category: 'praia',
    lat: -22.39621,
    lng: -41.78208,
    description: 'Orla urbana que emenda com a dos Cavaleiros.',
  },
  {
    id: 'mac-forte-farol',
    name: 'Praia do Forte e Farol de Imbetiba',
    city: 'Macaé',
    category: 'praia',
    lat: -22.38926,
    lng: -41.76896,
    description: 'Praia do farol histórico de Macaé.',
  },
  {
    id: 'mac-santana',
    name: 'Ilha de Santana',
    city: 'Macaé',
    category: 'passeio',
    lat: -22.4128,
    lng: -41.70479,
    description:
      'Arquipélago a 8 km da costa — passeio de barco com praias e piscinas naturais.',
  },
  {
    id: 'mac-sete-quedas',
    name: 'Cachoeira Sete Quedas',
    city: 'Macaé (Sana)',
    category: 'cachoeira',
    lat: -22.31563,
    lng: -42.19123,
    description: 'A mais famosa do Sana, com poços deliciosos para nadar.',
  },
  {
    id: 'mac-escorrega',
    name: 'Cachoeira do Escorrega',
    city: 'Macaé (Sana)',
    category: 'cachoeira',
    lat: -22.31737,
    lng: -42.18582,
    description: 'Tobogã natural na pedra — diversão garantida.',
  },
  {
    id: 'mac-fortuna',
    name: 'Cachoeira da Fortuna',
    city: 'Macaé (Glicério)',
    category: 'cachoeira',
    lat: -22.29418,
    lng: -42.02964,
    description: 'Queda d’água imponente na serra macaense.',
  },

  // ── Casimiro de Abreu / Barra de São João ─────────────────────────
  {
    id: 'cas-pai-joao',
    name: 'Poço Pai João',
    city: 'Casimiro de Abreu',
    category: 'cachoeira',
    lat: -22.44524,
    lng: -42.20832,
    description: 'Poço de rio com águas claras, clássico casimirense.',
  },
  {
    id: 'cas-barra-centro',
    name: 'Centro Histórico de Barra de São João',
    city: 'Casimiro de Abreu',
    category: 'historico',
    lat: -22.5877,
    lng: -41.997,
    approx: true,
    description:
      'Casario colonial, a igreja de São João Batista e a casa do poeta Casimiro de Abreu.',
  },
  {
    id: 'cas-rio-sao-joao',
    name: 'Passeio de Barco pelo Rio São João',
    city: 'Casimiro de Abreu',
    category: 'passeio',
    lat: -22.58867,
    lng: -41.99381,
    description: 'Passeio de barco pelo manguezal até a foz do rio.',
  },
  {
    id: 'cas-morro-sao-joao',
    name: 'Morro de São João',
    city: 'Casimiro de Abreu',
    category: 'trilha',
    lat: -22.547,
    lng: -42.021,
    approx: true,
    description:
      'Vulcão extinto que domina o horizonte da região — trilha puxada, vista épica.',
  },

  // ── Armação dos Búzios ────────────────────────────────────────────
  {
    id: 'buz-rua-pedras',
    name: 'Rua das Pedras e Orla Bardot',
    city: 'Búzios',
    category: 'passeio',
    lat: -22.7465,
    lng: -41.8838,
    approx: true,
    description:
      'O coração de Búzios: lojinhas, restaurantes e a estátua da Brigitte Bardot.',
  },
  {
    id: 'buz-geriba',
    name: 'Praia de Geribá',
    city: 'Búzios',
    category: 'praia',
    lat: -22.78039,
    lng: -41.91006,
    description: 'A praia do surf e do agito buziano.',
  },
  {
    id: 'buz-ferradura',
    name: 'Praia da Ferradura',
    city: 'Búzios',
    category: 'praia',
    lat: -22.77159,
    lng: -41.88596,
    description: 'Enseada calma em forma de ferradura, ótima para snorkel.',
  },
  {
    id: 'buz-ferradurinha',
    name: 'Praia da Ferradurinha',
    city: 'Búzios',
    category: 'praia',
    lat: -22.78157,
    lng: -41.90011,
    description: 'Piscininha natural entre pedras, pequena e linda.',
  },
  {
    id: 'buz-joao-fernandes',
    name: 'Praia João Fernandes',
    city: 'Búzios',
    category: 'praia',
    lat: -22.74168,
    lng: -41.87588,
    description: 'Águas claras e clima mediterrâneo.',
  },
  {
    id: 'buz-azeda',
    name: 'Praias Azeda e Azedinha',
    city: 'Búzios',
    category: 'praia',
    lat: -22.74215,
    lng: -41.88182,
    description:
      'Cartão-postal de Búzios, com acesso por trilhinha a partir da Praia dos Ossos.',
  },
  {
    id: 'buz-tartaruga',
    name: 'Praia da Tartaruga',
    city: 'Búzios',
    category: 'praia',
    lat: -22.75666,
    lng: -41.9051,
    description: 'Mar de piscina e quiosques charmosos.',
  },
  {
    id: 'buz-brava',
    name: 'Praia Brava',
    city: 'Búzios',
    category: 'praia',
    lat: -22.75484,
    lng: -41.87143,
    description: 'Selvagem e de mar forte, vizinha da Olho de Boi.',
  },
  {
    id: 'buz-pai-vitorio',
    name: 'Ponta do Pai Vitório e Mangue de Pedra',
    city: 'Búzios',
    category: 'trilha',
    lat: -22.73231,
    lng: -41.95605,
    description:
      'Mirante na Rasa com o raro manguezal que nasce sobre as pedras.',
  },
  {
    id: 'buz-porto-barra',
    name: 'Porto da Barra',
    city: 'Búzios',
    category: 'passeio',
    lat: -22.7693,
    lng: -41.91116,
    description:
      'Deck sobre o mar em Manguinhos, com restaurantes e pôr do sol famoso.',
  },

  // ── Cabo Frio ─────────────────────────────────────────────────────
  {
    id: 'cf-praia-forte',
    name: 'Praia do Forte',
    city: 'Cabo Frio',
    category: 'praia',
    lat: -22.88659,
    lng: -42.01515,
    description: 'A gigante de Cabo Frio: areia branquíssima e mar azul.',
  },
  {
    id: 'cf-forte',
    name: 'Forte São Mateus',
    city: 'Cabo Frio',
    category: 'historico',
    lat: -22.88535,
    lng: -42.0081,
    description: 'Fortaleza do século XVII guardando o canto da Praia do Forte.',
  },
  {
    id: 'cf-conchas',
    name: 'Praia das Conchas',
    city: 'Cabo Frio',
    category: 'praia',
    lat: -22.86954,
    lng: -41.98205,
    description: 'Enseada tranquila com quiosques pé na areia.',
  },
  {
    id: 'cf-pero',
    name: 'Praia do Peró',
    city: 'Cabo Frio',
    category: 'praia',
    lat: -22.8449,
    lng: -41.97818,
    description: '7 km de areia com dunas, point de kitesurf.',
  },
  {
    id: 'cf-japones',
    name: 'Ilha do Japonês',
    city: 'Cabo Frio',
    category: 'passeio',
    lat: -22.88145,
    lng: -42.00476,
    description:
      'Ilhota de águas rasas e cristalinas no canal — travessia de barquinho ou a nado.',
  },
  {
    id: 'cf-boulevard',
    name: 'Boulevard Canal do Itajuru',
    city: 'Cabo Frio',
    category: 'passeio',
    lat: -22.8815,
    lng: -42.0215,
    approx: true,
    description: 'Orla do canal com bares, barcos e fim de tarde animado.',
  },

  // ── Arraial do Cabo ───────────────────────────────────────────────
  {
    id: 'arr-prainhas',
    name: 'Prainhas do Pontal do Atalaia',
    city: 'Arraial do Cabo',
    category: 'praia',
    lat: -22.98964,
    lng: -42.01412,
    description:
      'O cenário mais famoso do “Caribe brasileiro”, descendo a escadaria do Atalaia.',
  },
  {
    id: 'arr-forno',
    name: 'Praia do Forno',
    city: 'Arraial do Cabo',
    category: 'praia',
    lat: -22.966,
    lng: -42.01447,
    description: 'Acesso por trilha ou barquinho, água azul-turquesa.',
  },
  {
    id: 'arr-grande',
    name: 'Praia Grande',
    city: 'Arraial do Cabo',
    category: 'praia',
    lat: -22.9704,
    lng: -42.03663,
    description: 'Mar aberto, falésias e pôr do sol.',
  },
  {
    id: 'arr-anjos',
    name: 'Praia dos Anjos',
    city: 'Arraial do Cabo',
    category: 'praia',
    lat: -22.97309,
    lng: -42.01991,
    description:
      'De onde saem os barcos de passeio; água gelada e cristalina.',
  },
  {
    id: 'arr-letreiro',
    name: 'Letreiro “Eu ❤ Arraial”',
    city: 'Arraial do Cabo',
    category: 'passeio',
    lat: -22.95139,
    lng: -42.04424,
    description: 'Parada rápida para foto na entrada da cidade.',
  },
  {
    id: 'arr-gigante',
    name: 'Cara do Gigante',
    city: 'Arraial do Cabo',
    category: 'passeio',
    lat: -22.99737,
    lng: -42.01297,
    description:
      'Paredão de pedra em formato de rosto, visto do passeio de barco.',
  },
  {
    id: 'arr-ilha-farol',
    name: 'Ilha do Cabo Frio e Praia do Farol',
    city: 'Arraial do Cabo',
    category: 'praia',
    lat: -23.00135,
    lng: -42.00488,
    description:
      'Considerada uma das praias mais perfeitas do Brasil — acesso só de barco autorizado.',
  },

  // ── São Pedro da Aldeia ───────────────────────────────────────────
  {
    id: 'spa-orla',
    name: 'Orla da Lagoa de Araruama',
    city: 'São Pedro da Aldeia',
    category: 'lagoa',
    lat: -22.84062,
    lng: -42.22296,
    description:
      'Águas calmas da maior laguna hipersalina do mundo, boa para o fim de tarde.',
  },

  // ── Carapebus / Quissamã ──────────────────────────────────────────
  {
    id: 'jur-jurubatiba',
    name: 'Parque Nacional da Restinga de Jurubatiba',
    city: 'Carapebus',
    category: 'lagoa',
    lat: -22.29092,
    lng: -41.6921,
    description:
      'Restinga preservada com lagoas escuras entre dunas — ecoturismo raiz.',
  },
]

// Os índices derivados (byId, cities, o recorte por região) vivem em
// src/hooks/usePlaces.js, porque precisam misturar esta lista com os
// lugares que o casal cadastrou — daqui sairia sempre um recorte
// incompleto.
