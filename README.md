# 🗺️ VisitRote

Mapa dos pontos turísticos da região de Rio das Ostras para marcar, a dois,
os lugares que já visitamos. PWA feito com React + Vite + Leaflet
(tiles do OpenStreetMap) — custo zero.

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

## Como funciona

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
2. Supabase (grátis) para sincronizar as visitas entre os dois celulares
   + notas por visita
3. Upload de fotos com compressão no cliente (Supabase Storage)
4. Extras: conquistas ("todas as praias de Rio das Ostras ✓"),
   sorteio de "próximo passeio", filtro por cidade
