# 🗺️ VisitRote

Mapa dos pontos turísticos da região de Rio das Ostras para marcar, a dois,
os lugares que já visitamos. PWA feito com React + Vite + Leaflet
(tiles do OpenStreetMap) — custo zero.

**No ar:** <https://visit-rote.vercel.app/>

## Rodar em desenvolvimento

```bash
npm install
npm run dev
```

Abre em <http://localhost:5173>.

## Build de produção

```bash
npm run build
```

Sai em `dist/`. Para conferir o build localmente (é onde o service worker
do PWA realmente roda):

```bash
npm run preview
```

## Publicar na Vercel

O [vercel.json](vercel.json) já traz a configuração: framework Vite, e os
headers de cache certos — `sw.js` e o manifest sem cache (senão as
atualizações nunca chegam ao celular) e os assets com hash cacheados para
sempre.

**Opção recomendada — GitHub + Vercel (deploy automático a cada push):**

1. Criar um repositório vazio e privado em <https://github.com/new>
2. `git remote add origin <url>` e `git push -u origin main`
3. Em <https://vercel.com/new>, importar o repositório. A Vercel detecta o
   Vite sozinha — é só confirmar.

Depois disso, todo `git push` republica o app.

**Opção rápida — CLI, sem GitHub:**

```bash
npx vercel --prod
```

## Instalar no celular

Com o app publicado, abrir a URL no celular e usar "Adicionar à tela de
início" (Android: menu do Chrome; iPhone: botão de compartilhar no Safari).
Ele abre em tela cheia, como app.

## Configurar o Supabase (etapa 2)

1. Criar um projeto em <https://supabase.com> (região São Paulo).
2. **SQL Editor → New query** → abrir
   [supabase/schema.sql](supabase/schema.sql), copiar o **conteúdo** do
   arquivo (não o nome dele) e rodar. Cria as tabelas, o Row Level
   Security, o bucket privado `fotos` e liga o realtime. É idempotente:
   pode rodar de novo, e é assim que chegam as seções novas.
3. **Authentication → Providers → Email**: desligar *"Enable sign ups"*.
   As contas são criadas à mão, ninguém de fora se cadastra. Não existe
   tela de cadastro no app, e para um punhado de pessoas isso é economia,
   não gambiarra.
4. **Authentication → Users → Add user** (com *Auto Confirm User* ligado)
   para cada pessoa que vai usar, com e-mail e senha. Sem o *Auto
   Confirm* o login devolve "esse e-mail ainda não foi confirmado", que o
   app traduz mas não tem como resolver.
5. Editar [supabase/membros.sql](supabase/membros.sql) com os nomes e
   e-mails reais e rodar. **Sem esse passo a pessoa loga e não enxerga
   nada** — é a linha em `members` que faz `my_couple_id()` responder, e é
   contra ela que todo o RLS compara.
6. **Project Settings → API**: copiar a *Project URL* e a chave *anon
   public* para um arquivo `.env` (veja [.env.example](.env.example)).
7. Na Vercel, adicionar as mesmas duas variáveis em
   **Settings → Environment Variables** e refazer o deploy.

A chave `anon` é pública por design — ela vai no bundle do navegador. Quem
protege os dados é o RLS. A chave `service_role` nunca deve ser usada aqui.

### Espaços

O banco é dividido por **espaço**: quem está num não vê as visitas do
outro. A coluna `visits.couple_id` tem como padrão a função
`my_couple_id()`, então o banco carimba o espaço sozinho e o app não
precisa saber disso.

Um espaço pode ter **duas pessoas ou uma só**. Nada no código exige duas:
`members` não tem limite, o RLS compara contra o espaço e não contra o
par, e as estatísticas são agregadas — nunca comparam uma pessoa com a
outra. A tabela se chama `couples` por história, não por regra, e o app
[fala no singular](#como-o-app-se-refere-a-você) com quem está sozinho.

Para acrescentar alguém: criar as contas em **Authentication → Users** e
rodar o bloco correspondente (comentado) do
[membros.sql](supabase/membros.sql) — há um molde para pessoa sozinha e
outro para casal. Nada no código muda.

Dois detalhes que só aparecem na segunda vez:

- **`couples.nome` é único no banco inteiro.** Com espaços criados à mão
  isso é só escolher nomes distintos, mas dois "Casa" dão erro de chave
  duplicada.
- **`base_region` fica NULL para espaço novo.** É o que faz a pessoa cair
  na tela de boas-vindas e escolher a própria região, em vez de herdar as
  46 praias de Rio das Ostras. Só o espaço original carrega o pacote.

### Não deixar o Supabase pausar

Projeto free do Supabase **pausa depois de ~7 dias sem atividade no
banco** — ou seja, justo depois de uma semana sem passear. Voltar exige
religar à mão no painel (*Restore project*), e isso ia acontecer sempre
no pior momento.

O workflow [keep-supabase-awake.yml](.github/workflows/keep-supabase-awake.yml)
resolve: toda segunda e quinta ele chama `public.ping()`, uma função que
toca a tabela `visits` e devolve só `'ok'`. Para ligar:

1. Rodar de novo o [supabase/schema.sql](supabase/schema.sql) (ou só a
   seção 8) — é idempotente, não mexe em nada que já existe.
2. No GitHub, em **Settings → Secrets and variables → Actions → New
   repository secret**, criar os dois:
   - `SUPABASE_URL` → `https://xxxxxxxx.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` → a chave `sb_publishable_…` do `.env`
3. Em **Actions → Manter o Supabase acordado → Run workflow** para testar
   na hora. Tem que sair `HTTP 200 — "ok"`.

Se o ping falhar, o GitHub manda e-mail — então um problema aparece antes
de virar app quebrado na praia. Dois detalhes: se o projeto **já** estiver
pausado o ping não religa (só o painel do Supabase religa), e o GitHub
desativa workflows agendados após 60 dias sem nenhuma atividade no
repositório (avisa por e-mail antes).

## As telas

A barra de baixo tem cinco abas:

- **🗺️ Mapa** — os 46 pins mais os que vocês cadastrarem, filtro por
  categoria, botão "onde eu estou", link "como chegar" (abre a rota no
  app de mapas do celular) e **+ Novo lugar**. O mapa fica montado o
  tempo todo, então trocar de aba não perde o zoom.
- **🔎 Explorar** — a mesma coleção em lista: busca por nome ou cidade
  (ignora acento), filtros de categoria, cidade e visitado/faltando,
  ordenação alfabética, por cidade ou **por distância de onde você está**.
  Tem também o **🎲 sorteio de passeio**, que tira da lista de desejos
  quando há algo lá dentro dos filtros, e senão entre os que ainda
  faltam.
- **📖 Diário** — linha do tempo de todas as visitas, agrupada por mês,
  com a nota, as fotos, quem marcou, e botões de editar, apagar e ver
  no mapa.
- **🏆 Conquistas** — progresso por categoria e por cidade, 16 medalhas
  (todas as cachoeiras, uma cidade inteira, 3 lugares no mesmo dia…) e
  recordes: primeiro passeio, lugar preferido, mês mais corrido.
- **💑 Nós** (ou **👤 Perfil**, ver abaixo) — nome do espaço e seus
  membros, estado da sincronização com botão de forçar, exportação do
  diário em CSV/JSON, instalação do PWA e sair.

Qualquer lugar escolhido na lista, no diário ou no sorteio abre o mapa
já centralizado nele, com o balão aberto.

### Lugares criados por vocês

O botão **+ Novo lugar** no mapa liga o modo de escolha: toque onde fica
o lugar (ou **📍 Estou aqui**, que é o caso que justifica a feature —
você está no quiosque e cadastra na hora), o pin cai arrastável e a
folha de baixo pede nome, cidade, categoria e descrição. Lugar de vocês
mostra o selinho **NOSSO** na lista e no balão, e o balão ganha um
**✏️ Corrigir** que reabre a mesma folha, pin arrastável incluso.

O selinho só aparece onde distingue alguma coisa. Numa região importada
— ou num espaço sem pacote embutido — todo lugar é de vocês, e marcar
todos é o mesmo que não marcar nenhum: ali ele some.

Três decisões que valem saber:

- **Contam nas conquistas.** O "de 46" deixou de ser fixo: cadastrar um
  lugar mexe no total, nas barras de categoria e cidade, e no `👑 Rota
  completa` — da região dele, e só dela. A tela de Conquistas mostra
  `46 do mapa + N nossos` para o número nunca ficar misterioso.
- **Não dá para apagar lugar que tem visita.** O botão fica desligado
  explicando o porquê — é preciso apagar as visitas antes. Como
  `visits.place_id` não tem FK, o banco não faria cascade, e a alternativa
  seria varrer visitas e fotos junto sem querer.
- **As categorias continuam as 6 do código.** A coluna `category` é
  texto livre no banco, então criar uma nova mais tarde não vai pedir
  migração — só mexer em `CATEGORIES`.

Os 46 originais seguem em [places.js](src/data/places.js); a tabela
`places` é só o que cada espaço acrescenta. A coleção mesclada sai de
[usePlaces.js](src/hooks/usePlaces.js), e é dela que mapa, lista, conquistas
e perfil leem — importar `PLACES` direto daria sempre um recorte
incompleto.

### Regiões

Os 46 do código são a **região de casa** (`REGIAO_BASE` em
[places.js](src/data/places.js)): não se apaga, e é onde cai todo lugar
com `region_id` nulo. As outras — a viagem para Ouro Preto, o fim de
semana na serra — ficam na tabela `regions`, uma por espaço.

### Como o app se refere a você

Num espaço de uma pessoa só, `💑 Nós` e `Nosso diário` passam a mentir.
Neutralizar tudo consertaria o texto de quem está sozinho apagando o
afeto de quem não está, então cada tela diz as duas versões e escolhe
pelo número de membros, em [voz.js](src/lib/voz.js):

| Sozinho | Acompanhado |
| --- | --- |
| 👤 Perfil | 💑 Nós |
| Meu espaço | Nosso casal |
| 📖 Meu diário | 📖 Nosso diário |
| Minhas regiões | Nossas regiões |
| Meus dados | Nossos dados |

As duas versões ficam lado a lado no ponto de uso, e não numa tabela
central de strings: tabela central some do campo de visão de quem edita a
tela, e é assim que copy apodrece. Um espaço que ganhe uma segunda pessoa
vira plural sozinho.

O que acontece **antes do login** não passa por aí — título da aba,
manifesto do PWA e tela de entrar são neutros para todos, inclusive para
o casal, porque ali ainda não se sabe quem está entrando. O manifesto
também deixou de citar Rio das Ostras: ele é o texto do convite de
instalação, igual para todo mundo.

As conquistas no plural (**Exploradores**, **Contadores de história**,
**Donos da cidade**) ficaram como estão, de propósito: adaptá-los
significaria duplicar a tabela de conquistas inteira por causa de três
nomes, e nome de conquista lê como título, não como frase sobre você.

### Pacote de região embutido

Os 46 **não valem para todo mundo**. Quem os carrega é o espaço com
`couples.base_region = 'rio-das-ostras'`; espaço novo entra com `NULL`,
começa literalmente vazio e escolhe a própria região no primeiro acesso.
Sem isso, quem mora em Belo Horizonte abriria o app com `0 de 46` praias
do litoral fluminense que não consegue remover, e as conquistas contariam
lugares onde nunca vai pisar.

Duas ausências significam "comportamento de antes", de propósito: coluna
que não existe (banco que ainda não rodou a seção 14) e cache do
navegador gravado antes dela. A alternativa seria o app de quem já usa
abrir vazio — e na tela de primeiro acesso — enquanto a rede não responde,
ou para sempre se estiver offline.

A região de casa **não** foi migrada para a tabela `places`, e não é
descuido: o id dos 46 é uma string estável (`'rdo-praia-centro'`) e
`visits.place_id` aponta para ela sem FK, para a visita funcionar sem
sinal. Em `places` o id é uuid, então a migração quebraria o vínculo de
todas as visitas já registradas — o diário é a parte menos
reconstituível do app.

### Primeiro acesso

Espaço sem pacote e sem nenhuma região cai em
[WelcomeScreen.jsx](src/components/WelcomeScreen.jsx), que pede uma coisa
só: a região onde a pessoa mora. A folha que abre é a mesma
`RegionSheet` do resto do app — o primeiro acesso não ganhou um fluxo
próprio para manter em dia.

O app espera as respostas de `members` e `regions` antes de decidir entre
mapa e boas-vindas. Sem essa espera, quem já tem região veria a tela de
primeiro acesso piscar por cima do app a cada abertura.

O que a região muda:

- **O progresso é dela.** `12 de 46 · 26%` passa a ser o placar da região
  aberta, e cada uma tem a própria `👑 Rota completa` e o próprio
  `🏙️ Donos da cidade`. Sem isso, uma cidade nova diluiria o placar de
  todas as outras e a coroa só se afastaria.
- **Mapa, Explorar e Conquistas seguem a região aberta**; Diário e Nós não,
  porque são história e panorama, não progresso.
- **Enquanto só existir a região de casa, nada muda de aparência** — o
  título continua sendo `🗺️ VisitRote` e não aparece seletor nenhum.
  Com duas ou mais, o título vira o seletor (com "Todas as regiões") e o
  Explorar ganha um filtro de região antes do de cidade.
- **Qual região está aberta é preferência do aparelho** (localStorage),
  não dado do casal: você olhando Ouro Preto no trabalho não pode
  arrastar o mapa de quem está em casa. Já *quais* regiões existem é
  compartilhado, com realtime como o resto.
- Cadastrar um lugar com uma região aberta guarda o lugar nela.

Regiões se administram em **💑 Nós → Nossas regiões**: adicionar, buscar
mais pontos numa que já existe, baixar o mapa dela e remover.

### Importar uma região

O botão **＋ Adicionar região** (ou o `＋ Nova região…` no seletor) abre a
busca. Digite a cidade, escolha entre os resultados, e o app procura o
que existe catalogado por lá.

Nada disso tem back-end: o navegador fala direto com quatro serviços
públicos e gratuitos, em [descobrir.js](src/lib/descobrir.js).

| Serviço | Papel |
| --- | --- |
| **Nominatim** | "Ouro Preto" vira centro, moldura e o contorno do município |
| **Overpass** | os pontos catalogados dentro do contorno |
| **Wikidata** | converte o código `Q1234` do ponto no artigo em português |
| **Wikipédia** | a descrição e o sinal de "isso aqui é conhecido" |

Detalhes que custaram para acertar:

- **Nem todo resultado do Nominatim é uma região.** Ele responde com o
  que casar com o texto, e "ter `boundingbox`" não separa nada — loja,
  rua e prédio também têm. Buscar `Zona Sul - RJ` devolve seis
  supermercados da rede Zona Sul, e escolher um não dava erro: dava
  espera. Loja é `way`, não `relation`, então a busca pelo contorno era
  pulada e sobrava o retângulo de 31 por 66 metros, o prédio do mercado.
  Passam só `category` `boundary` ou `place`, e só com moldura de pelo
  menos 0,25 km² — a categoria é atalho, o critério é a região ter
  tamanho. `Chapada Diamantina` existe no OSM só como ponto solto, com
  moldura de 10 metros, e cai nesse segundo filtro. O certo ali é buscar
  o município (`Lençóis, Bahia`), como em `Copacabana` e `Ipanema`, que
  são relações administrativas de verdade e funcionam.
- **Busca pelo contorno, não pelo retângulo.** O retângulo em volta de
  Ouro Preto engole meia Mariana — e ainda é pesado o bastante para o
  Overpass desistir no meio. Com o contorno (`area(3600…)`) vêm só os
  pontos do município. O retângulo fica de reserva para quando o
  Nominatim não devolve uma relação.
- **Casar nome não é comparar texto.** "Igreja São Francisco de Assis"
  (OSM) e "Igreja de São Francisco de Assis (Mariana)" (Wikipédia) são o
  mesmo lugar e nenhuma string contém a outra; a comparação é por
  palavras, ignorando as de ligação. E quando o ponto traz a tag
  `wikipedia`, ela vale ao pé da letra — normalizar o título faria a
  igreja de Ouro Preto herdar a descrição da de Mariana, que tem o mesmo
  nome.
- **Já está no mapa.** Reimportar Búzios não traz a Geribá de novo: o
  ponto casa por `source_ref` (`node/123456`) ou, para os 46 do código
  que não têm fonte, por nome parecido a menos de 150 m. Na prática, dos
  65 achados em Búzios, 7 são reconhecidos como já existentes.
- **A busca demora.** O contorno de uma cidade histórica leva uns 30
  segundos no Overpass; o litoral, menos de 5.
- **O Overpass cai, e cair não pode ser fatal.** Os outros três são CDN;
  este é um punhado de servidores doados, que recusa por sobrecarga e por
  faixa de IP — e a recusa vem sem cabeçalho de CORS, então o navegador
  não deixa nem ler o código do erro: o `fetch` estoura igualzinho a
  falta de internet. Por isso são três espelhos, cada tentativa no
  seguinte (insistir no mesmo não adianta, e a consulta abandonada ainda
  ocupa um dos 2 lugares que o Overpass dá por IP), com prazo nosso —
  senão o celular fica pendurado até o sistema cortar, calado.
- **`nwr`, não `node` + `way`.** Uma busca por filtro em vez de duas
  dentro do contorno, que é a parte cara: Ouro Preto caiu de 48s para
  31s, o Rio de 60s para 32s. De brinde entram as relações — parques e
  conjuntos históricos desenhados como multipolígono, que ficavam de fora
  (a Praia Rasa em Búzios, 6 pontos em Ouro Preto).

Você escolhe o que entra. Chega pré-marcado quem tem sinal de ser
conhecido (artigo na Wikipédia, código no Wikidata, ou praia/cachoeira
com nome próprio) — em Búzios, 27 dos 65; numa cidade histórica, perto de
um quinto. Os não escolhidos **ficam guardados** na região
(`regions.candidatos`), para "o que mais tem por aqui?" funcionar no meio
da viagem sem internet.

O filtro por categoria e o **marcar/desmarcar todos** ficam grudados no
topo, junto com o ✕. A folha inteira rola, então antes eles saíam da tela
no primeiro deslize: numa cidade com 120 achados o filtro existia sem dar
para alcançar. O "marcar todos" age **no que está filtrado**, e é a
combinação com o filtro que rende — filtra Praia, marca as três, troca
para Histórico, marca as quatro. Trocar de filtro não desmarca o que já
foi escolhido em outra categoria, e o rodapé soma as duas. Marcar tudo às
cegas é justamente o que esta tela existe para evitar.

O que entra vira lugar do casal como qualquer outro: editável pelo
**✏️ Corrigir**, apagável, e contando nas conquistas da região.

### Baixar o mapa para a viagem

Os lugares importados já funcionam offline, mas os quadradinhos do mapa
não — chegar na serra sem sinal daria pins sobre cinza. O **📥 Baixar
mapa** busca os tiles da região (zoom 12 a 15, uns 300 para uma cidade) e
o service worker guarda. Faça ainda no wi-fi.

Em `npm run dev` isso só aquece o cache do navegador: o service worker
não fica ativo em desenvolvimento.

> A política de uso do OSM desencoraja baixar tile em massa. Uma região
> por viagem é pouca coisa; se virar rotina, o caminho limpo é um
> provedor próprio (MapTiler) ou um `.pmtiles` no Storage.

### Remover uma região

Leva junto os lugares dela — menos se algum tiver visita registrada, e aí
o app barra e explica. É a mesma regra do `PlaceForm`, e aqui ela pesa
mais: `visits.place_id` não tem FK, então a visita sobreviveria virando
"Lugar desconhecido" no diário.

### Lista de desejos ("quero ir")

Lugar que ainda não foi visitado pode entrar na lista de desejos, pelo
balão do mapa ou pela lista. O que muda com isso:

- o pin no mapa passa a mostrar um **coração** no lugar da bolinha,
  mantendo a cor da categoria;
- aparece um 💛 na linha da lista, e o filtro **💛 Quero ir** mostra só
  eles;
- o **sorteio passa a puxar de lá primeiro** — se sobrar algum desejo
  dentro dos filtros, é dele que sai o passeio, e o modal avisa.

É uma lista de recados, não histórico: **quando a visita é registrada,
o desejo sai da lista sozinho**. Por isso a tabela `wishes` não tem
update, só entra e sai, e um lugar aparece uma vez só por casal
(`unique (couple_id, place_id)`). Assim como as visitas, marcar "quero
ir" funciona com sinal ruim: a tela responde na hora e o que não subiu
fica numa fila que é reenviada quando a conexão volta.

### Fotos

Toda visita aceita até 12 fotos, e a fitinha de miniaturas aparece nos
três lugares que mostram visita: balão do mapa, lista e diário. Tocar
numa miniatura abre o visualizador, com navegação e apagar.

- A foto é **comprimida no navegador antes de subir**
  (`browser-image-compression`, 1600px / ~0,4 MB) — uma foto de celular
  sai de 4 MB para uns 300 KB, o que dá alguns milhares dentro do 1 GB
  do plano free e sobe rápido no 4G da praia.
- O arquivo vai para o bucket **privado** `fotos` em
  `<couple_id>/<visit_id>/<uuid>.jpg`; o banco guarda só o caminho, em
  `visit_photos`. Quem exibe pede uma **URL assinada** de 1 hora (o app
  renova sozinho), então nada fica acessível por link solto.
- A policy do Storage compara a **primeira pasta** do caminho com
  `my_couple_id()`, então um casal não alcança o arquivo do outro nem
  sabendo a URL exata.
- Apagar uma visita apaga as fotos dela: a linha some por cascade e o
  app remove os arquivos do Storage antes, para não deixar lixo
  ocupando o 1 GB.
- **Sem fila offline para foto**, ao contrário das visitas: guardar
  imagem no `localStorage` estoura a cota. Se falhar, a foto continua no
  celular e é só tentar de novo com sinal.

## Como funciona

- **Pontos** ficam versionados em código; **visitas** e **regiões** ficam
  no Supabase.
  Cada ida a um lugar é um registro próprio (`visits`), com data e nota —
  dá para registrar várias visitas ao mesmo lugar.
- O app escreve primeiro na tela e no `localStorage`, e só depois no
  Supabase. Se estiver sem sinal na praia, a visita fica numa fila
  (`visitrote:pending`) e sobe sozinha quando a conexão voltar — o
  cabeçalho mostra o estado da sincronização.
- Com o realtime ligado, o check de um aparece na hora no celular do outro.
- Os pontos ficam em [src/data/places.js](src/data/places.js) — 46 lugares
  em Rio das Ostras, Macaé (incl. Sana e Glicério), Casimiro de Abreu,
  Búzios, Cabo Frio, Arraial do Cabo, São Pedro da Aldeia e Carapebus.
  Coordenadas vindas do OpenStreetMap; itens com `approx: true` foram
  posicionados manualmente e podem ser ajustados.
- Para **adicionar um ponto ao pacote de Rio das Ostras**, acrescente um
  objeto no array `PLACES` (id único, nome, cidade, categoria, lat/lng,
  descrição) e dê push — ele aparece para quem carrega esse pacote, não
  para todo espaço. Para adicionar só para o seu — e do celular, no meio
  do passeio — use o **+ Novo lugar** no mapa. Para trazer uma cidade
  inteira de uma vez, **＋ Adicionar região** em 💑 Nós.
- Conquistas e recordes são **derivados** das visitas em
  [src/lib/stats.js](src/lib/stats.js) — nada de novo é gravado no banco,
  então mexer nas conquistas não precisa de migração.
- Um erro de render cai no `ErrorBoundary` e vira uma tela com explicação
  e botão de recarregar, em vez de tela branca.

## Roadmap

1. ~~MVP: mapa + pins + check de visitado (localStorage)~~ ✅
   ~~+ publicado na Vercel~~ ✅
2. ~~Supabase para sincronizar as visitas entre os dois celulares
   + notas por visita~~ ✅
3. ~~Telas: lista com busca e filtros, diário, troféus/conquistas,
   sorteio de passeio, perfil do casal~~ ✅
4. ~~Upload de fotos com compressão no cliente (Supabase Storage)~~ ✅
5. ~~Lista de desejos ("quero ir")~~ ✅
6. ~~Pontos criados pelo próprio casal~~ ✅
7. ~~Regiões: progresso e troféus contados por região, em vez de um total
   único que cresce para sempre~~ ✅
8. ~~Importar uma região sob demanda — buscar a cidade, ver os pontos
   catalogados (OpenStreetMap + Wikipédia), escolher quais entram, e
   baixar o mapa dela para usar sem sinal durante a viagem~~ ✅
