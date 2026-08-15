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
   Security e liga o realtime. É idempotente: pode rodar de novo.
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
  (id único, nome, cidade, categoria, lat/lng, descrição).
- As visitas ficam no `localStorage` do navegador
  (chave `visitrote:visits`), por enquanto por aparelho.

## Roadmap

1. ~~MVP: mapa + pins + check de visitado (localStorage)~~ ✅
   ~~+ publicado na Vercel~~ ✅
2. ~~Supabase para sincronizar as visitas entre os dois celulares
   + notas por visita~~ ✅
3. Upload de fotos com compressão no cliente (Supabase Storage)
4. Extras: conquistas ("todas as praias de Rio das Ostras ✓"),
   sorteio de "próximo passeio", filtro por cidade
