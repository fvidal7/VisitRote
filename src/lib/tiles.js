// Baixar o mapa da região para a viagem funcionar sem sinal.
//
// Os lugares importados já ficam offline sozinhos (banco + localStorage),
// mas os quadradinhos do mapa não: chegar na serra sem internet daria
// pins flutuando sobre cinza. Quem guarda é o service worker — o
// runtimeCaching do vite.config.js já intercepta tile.openstreetmap.org
// com CacheFirst, então basta pedir os tiles uma vez ainda no wi-fi.
//
// Em `npm run dev` o service worker não está ativo, então aqui isso só
// aquece o cache do navegador; o efeito de verdade é no app publicado.
//
// Etiqueta: a política de uso do OSM desencoraja baixar tile em massa.
// Uma região por viagem, poucas vezes por ano, é pouca coisa — se um dia
// virar rotina, o caminho limpo é um provedor próprio (MapTiler) ou um
// arquivo .pmtiles no Storage.

const ZOOM_MIN = 12
const ZOOM_MAX = 15

// Uns 20 MB de tiles. Passando disso já não é "o mapa da viagem".
const TETO = 900

const url = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`

const lon2x = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z)

const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180
  return Math.floor(
    ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z
  )
}

function daFaixa(bbox, z) {
  const xs = [lon2x(bbox.minLng, z), lon2x(bbox.maxLng, z)]
  const ys = [lat2y(bbox.minLat, z), lat2y(bbox.maxLat, z)]
  const fora = []
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      fora.push(url(z, x, y))
    }
  }
  return fora
}

/**
 * Vai baixando o zoom máximo até a conta caber no teto: é melhor ter a
 * região inteira num zoom médio do que meia cidade num zoom alto.
 */
export function planejar(bbox) {
  let urls = []
  let zoomMax = ZOOM_MAX

  while (zoomMax >= ZOOM_MIN) {
    urls = []
    for (let z = ZOOM_MIN; z <= zoomMax; z++) urls.push(...daFaixa(bbox, z))
    if (urls.length <= TETO) break
    zoomMax--
  }

  return { urls, zoomMax, total: urls.length }
}

export async function baixar(urls, onProgresso, cancelado) {
  const fila = [...urls]
  let feitos = 0

  // Seis de cada vez: rápido o bastante e educado com o servidor.
  const trabalhador = async () => {
    while (fila.length > 0) {
      if (cancelado?.()) return
      const alvo = fila.shift()
      try {
        await fetch(alvo)
      } catch {
        /* tile que falhou o mapa busca de novo na hora */
      }
      onProgresso?.(++feitos)
    }
  }

  await Promise.all(Array.from({ length: 6 }, trabalhador))
  return feitos
}
