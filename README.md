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
   As contas são criadas à mão, ninguém de fora se cadastra.
4. **Authentication → Users → Add user** (com *Auto Confirm User* ligado)
   para cada um dos dois, com e-mail e senha.
5. Editar [supabase/membros.sql](supabase/membros.sql) com os nomes e
   e-mails reais e rodar. **Sem esse passo ninguém enxerga nada** — o RLS
   libera cada pessoa só dentro do casal dela.
6. **Project Settings → API**: copiar a *Project URL* e a chave *anon
   public* para um arquivo `.env` (veja [.env.example](.env.example)).
7. Na Vercel, adicionar as mesmas duas variáveis em
   **Settings → Environment Variables** e refazer o deploy.

A chave `anon` é pública por design — ela vai no bundle do navegador. Quem
protege os dados é o RLS. A chave `service_role` nunca deve ser usada aqui.

### Multi-casal

O banco é dividido por casal: cada um enxerga só as próprias visitas. A
coluna `visits.couple_id` tem como padrão a função `my_couple_id()`, então
o banco carimba o casal sozinho e o app não precisa saber disso.

Para convidar outro casal: criar as duas contas em **Authentication →
Users** e rodar o bloco "Casal 2" (comentado) do
[membros.sql](supabase/membros.sql). Nada no código muda.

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

- **🗺️ Mapa** — os 46 pins, filtro por categoria, botão "onde eu estou" e
  link "como chegar" (abre a rota no app de mapas do celular). O mapa
  fica montado o tempo todo, então trocar de aba não perde o zoom.
- **🔎 Explorar** — a mesma coleção em lista: busca por nome ou cidade
  (ignora acento), filtros de categoria, cidade e visitado/faltando,
  ordenação alfabética, por cidade ou **por distância de onde você está**.
  Tem também o **🎲 sorteio de passeio**, que tira da lista de desejos
  quando há algo lá dentro dos filtros, e senão entre os que ainda
  faltam.
- **📖 Diário** — linha do tempo de todas as visitas, agrupada por mês,
  com a nota, as fotos, quem marcou, e botões de editar, apagar e ver
  no mapa.
- **🏆 Troféus** — progresso por categoria e por cidade, 16 conquistas
  (todas as cachoeiras, uma cidade inteira, 3 lugares no mesmo dia…) e
  recordes: primeiro passeio, lugar preferido, mês mais corrido.
- **💑 Nós** — nome do casal e os dois membros, estado da sincronização
  com botão de forçar, exportação do diário em CSV/JSON, instalação do
  PWA e sair.

Qualquer lugar escolhido na lista, no diário ou no sorteio abre o mapa
já centralizado nele, com o balão aberto.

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

- **Pontos** ficam versionados em código; **visitas** ficam no Supabase.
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
- Para **adicionar um ponto**, basta acrescentar um objeto no array `PLACES`
  (id único, nome, cidade, categoria, lat/lng, descrição). As telas de
  lista e troféus se ajustam sozinhas.
- Troféus e recordes são **derivados** das visitas em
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
6. Pontos criados pelo próprio casal — tabela `places`, escolher a
   coordenada no mapa, e o "de 46" deixando de ser fixo
