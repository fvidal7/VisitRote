// Formatação de datas e distâncias em português.

const DATE_FMT = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const LONG_FMT = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
})

// 'YYYY-MM-DD' vira meia-noite LOCAL. Com `new Date(ymd)` o
// navegador leria como UTC e a data andaria um dia para trás aqui.
export function parseYMD(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(ymd) {
  return DATE_FMT.format(parseYMD(ymd))
}

export function formatLongDate(ymd) {
  return LONG_FMT.format(parseYMD(ymd))
}

export function formatMonth(ymd) {
  const texto = MONTH_FMT.format(parseYMD(ymd))
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function monthKey(ymd) {
  return String(ymd).slice(0, 7)
}

export function plural(n, singular, plural_) {
  return `${n} ${n === 1 ? singular : plural_}`
}

// Haversine — bom o bastante para "qual praia está mais perto".
export function distanceKm(from, to) {
  const R = 6371
  const rad = (g) => (g * Math.PI) / 180
  const dLat = rad(to.lat - from.lat)
  const dLng = rad(to.lng - from.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(km < 10 ? 1 : 0)} km`
}

// Rota no app de mapas do celular.
export function directionsUrl(place) {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
}
