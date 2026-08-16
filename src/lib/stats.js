// Tudo que a tela de conquistas mostra sai daqui: nenhum número novo é
// guardado no banco, é tudo derivado das visitas + src/data/places.js.

import { CATEGORIES, baseCity } from '../data/places'
import { monthKey, plural } from './format'

const CATEGORY_BADGE = {
  praia: { emoji: '🏖️', label: 'Rei da praia', hint: 'Todas as praias do mapa' },
  lagoa: { emoji: '🏞️', label: 'Alma de lagoa', hint: 'Todas as lagoas' },
  cachoeira: {
    emoji: '💦',
    label: 'Caçador de cachoeira',
    hint: 'Todas as cachoeiras',
  },
  trilha: { emoji: '🥾', label: 'Pernas de ferro', hint: 'Todas as trilhas' },
  historico: {
    emoji: '🏛️',
    label: 'Viajante do tempo',
    hint: 'Todos os pontos históricos',
  },
  passeio: { emoji: '📸', label: 'Turista raiz', hint: 'Todos os passeios' },
}

const MILESTONES = [
  { id: 'm1', emoji: '🌱', label: 'A primeira de muitas', goal: 1 },
  { id: 'm5', emoji: '🧭', label: 'Pegando o gosto', goal: 5 },
  { id: 'm10', emoji: '🗺️', label: 'Exploradores', goal: 10 },
  { id: 'm25', emoji: '🚙', label: 'Meio caminho andado', goal: 25 },
]

function badge(id, emoji, label, hint, value, goal, detail) {
  return { id, emoji, label, hint, value, goal, done: value >= goal, detail }
}

// `places` e `visits` chegam já recortados pela região aberta — por isso
// o total é argumento e não PLACES.length. Cada região tem o próprio
// progresso, a própria 👑 Rota completa e o próprio 🏙️ Donos da cidade.
export function buildStats(visits, byPlace, places) {
  const total = places.length
  const visitedCount = places.filter((p) => byPlace[p.id]?.length).length
  const pct = total ? Math.round((visitedCount / total) * 100) : 0

  // ── Progresso por categoria ───────────────────────────────────────
  const byCategory = Object.entries(CATEGORIES).map(([key, cat]) => {
    const doCat = places.filter((p) => p.category === key)
    const done = doCat.filter((p) => byPlace[p.id]?.length).length
    return {
      key,
      ...cat,
      done,
      total: doCat.length,
      pct: doCat.length ? Math.round((done / doCat.length) * 100) : 0,
    }
  })

  // ── Progresso por cidade ──────────────────────────────────────────
  const cidades = [...new Set(places.map((p) => baseCity(p.city)))]
  const byCity = cidades.map((city) => {
    const daCidade = places.filter((p) => baseCity(p.city) === city)
    const done = daCidade.filter((p) => byPlace[p.id]?.length).length
    return {
      city,
      done,
      total: daCidade.length,
      pct: daCidade.length ? Math.round((done / daCidade.length) * 100) : 0,
    }
  }).sort((a, b) => b.pct - a.pct || b.total - a.total)

  // ── Contagens que alimentam conquistas e recordes ─────────────────
  const ordenadas = [...visits].sort((a, b) =>
    a.visited_on.localeCompare(b.visited_on)
  )

  const porDia = {}
  const porMes = {}
  for (const v of visits) {
    ;(porDia[v.visited_on] ??= new Set()).add(v.place_id)
    ;(porMes[monthKey(v.visited_on)] ??= new Set()).add(v.place_id)
  }

  const maxNoDia = Math.max(0, ...Object.values(porDia).map((s) => s.size))
  const maxNoMes = Math.max(0, ...Object.values(porMes).map((s) => s.size))
  const maxRepeticao = Math.max(
    0,
    ...places.map((p) => byPlace[p.id]?.length ?? 0)
  )
  const comNota = visits.filter((v) => v.note?.trim()).length
  const cidadesCompletas = byCity.filter((c) => c.pct === 100)

  // ── Conquistas ────────────────────────────────────────────────────
  const badges = [
    ...MILESTONES.filter((m) => m.goal < total).map((m) =>
      badge(
        m.id,
        m.emoji,
        m.label,
        plural(m.goal, 'lugar diferente', 'lugares diferentes'),
        visitedCount,
        m.goal
      )
    ),
    ...byCategory.map((c) =>
      badge(
        `cat-${c.key}`,
        CATEGORY_BADGE[c.key]?.emoji ?? c.emoji,
        CATEGORY_BADGE[c.key]?.label ?? c.label,
        CATEGORY_BADGE[c.key]?.hint ?? `Todos: ${c.label}`,
        c.done,
        c.total
      )
    ),
    badge(
      'cidade',
      '🏙️',
      'Donos da cidade',
      'Complete uma cidade inteira',
      cidadesCompletas.length,
      1,
      cidadesCompletas.map((c) => c.city).join(', ')
    ),
    badge(
      'maratona',
      '🚗',
      'Maratona de passeio',
      '3 lugares no mesmo dia',
      maxNoDia,
      3
    ),
    badge(
      'mescheio',
      '📅',
      'Mês cheio',
      '4 lugares no mesmo mês',
      maxNoMes,
      4
    ),
    badge(
      'denovo',
      '🔁',
      'De novo, por favor',
      'Voltar 3 vezes ao mesmo lugar',
      maxRepeticao,
      3
    ),
    badge(
      'diario',
      '✍️',
      'Contadores de história',
      '10 visitas com anotação',
      comNota,
      10
    ),
    badge(
      'completo',
      '👑',
      'Rota completa',
      'Todos os lugares do mapa',
      visitedCount,
      total
    ),
  ].sort((a, b) => {
    if (a.done !== b.done) return a.done ? -1 : 1
    return b.value / b.goal - a.value / a.goal
  })

  // ── Recordes ──────────────────────────────────────────────────────
  const maisVisitado = places
    .map((p) => ({ place: p, count: byPlace[p.id]?.length ?? 0 }))
    .sort((a, b) => b.count - a.count)[0]

  const mesCorrido = Object.entries(porMes).sort(
    (a, b) => b[1].size - a[1].size || b[0].localeCompare(a[0])
  )[0]

  const records = {
    primeira: ordenadas[0] ?? null,
    ultima: ordenadas[ordenadas.length - 1] ?? null,
    maisVisitado: maisVisitado?.count > 1 ? maisVisitado : null,
    mesCorrido: mesCorrido ? { key: mesCorrido[0], size: mesCorrido[1].size } : null,
    cidadeFavorita: byCity.find((c) => c.done > 0) ?? null,
    totalVisitas: visits.length,
    comNota,
  }

  return {
    total,
    visitedCount,
    pct,
    byCategory,
    byCity,
    badges,
    records,
    conquistadas: badges.filter((b) => b.done).length,
  }
}

// Nome do lugar de uma visita, tolerante a id desconhecido (visita
// importada da etapa 1, ponto que saiu do arquivo de dados ou lugar do
// casal apagado com visita órfã).
export function placeOfVisit(visit, byId = {}) {
  return (
    byId[visit.place_id] ?? {
      id: visit.place_id,
      name: 'Lugar desconhecido',
      city: '—',
      category: 'passeio',
      unknown: true,
    }
  )
}
