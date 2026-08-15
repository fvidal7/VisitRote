import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, CITIES, PLACES, baseCity } from '../data/places'
import { useGeolocation } from '../hooks/useGeolocation'
import {
  directionsUrl,
  distanceKm,
  formatDistance,
  plural,
} from '../lib/format'
import VisitForm from './VisitForm'
import VisitList from './VisitList'

const STATUS = [
  { id: 'todos', label: 'Todos' },
  { id: 'faltando', label: 'Faltando' },
  { id: 'visitados', label: 'Visitados' },
]

// "Búzios" acha "buzios", "Macae" acha "Macaé".
const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export default function ListScreen({
  byPlace,
  nameOf,
  photos,
  onAdd,
  onUpdate,
  onRemove,
  onShowMap,
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('todos')
  const [city, setCity] = useState('todas')
  const [status, setStatus] = useState('todos')
  const [order, setOrder] = useState('nome')
  const [aberto, setAberto] = useState(null)
  const [sorteado, setSorteado] = useState(null)

  const { position, status: geoStatus, request } = useGeolocation()

  // Ordenar por distância só faz sentido com o GPS ligado.
  useEffect(() => {
    if (order === 'perto' && !position && geoStatus === 'parado') request()
  }, [order, position, geoStatus, request])

  const lista = useMemo(() => {
    const q = norm(query.trim())
    const out = PLACES.filter((p) => {
      if (category !== 'todos' && p.category !== category) return false
      if (city !== 'todas' && baseCity(p.city) !== city) return false
      const visitado = (byPlace[p.id]?.length ?? 0) > 0
      if (status === 'faltando' && visitado) return false
      if (status === 'visitados' && !visitado) return false
      if (q && !norm(`${p.name} ${p.city}`).includes(q)) return false
      return true
    })

    if (order === 'perto' && position) {
      return out.sort(
        (a, b) => distanceKm(position, a) - distanceKm(position, b)
      )
    }
    if (order === 'cidade') {
      return out.sort(
        (a, b) =>
          a.city.localeCompare(b.city, 'pt-BR') ||
          a.name.localeCompare(b.name, 'pt-BR')
      )
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [query, category, city, status, order, position, byPlace])

  function sortear() {
    const candidatos = lista.filter((p) => !byPlace[p.id]?.length)
    const fonte = candidatos.length ? candidatos : lista
    setSorteado(fonte.length ? fonte[Math.floor(Math.random() * fonte.length)] : null)
  }

  return (
    <div className="pane">
      <div className="pane-head">
        <h2>🔎 Explorar</h2>
        <button
          className="dice-btn"
          onClick={sortear}
          disabled={lista.length === 0}
        >
          🎲 Sortear passeio
        </button>
      </div>

      <input
        className="search"
        type="search"
        value={query}
        placeholder="Buscar lugar ou cidade…"
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="chips">
        <button
          className={category === 'todos' ? 'chip active' : 'chip'}
          onClick={() => setCategory('todos')}
        >
          Todos
        </button>
        {Object.entries(CATEGORIES).map(([key, cat]) => (
          <button
            key={key}
            className={category === key ? 'chip active' : 'chip'}
            onClick={() => setCategory(key)}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      <div className="chips">
        {STATUS.map((s) => (
          <button
            key={s.id}
            className={status === s.id ? 'chip active' : 'chip'}
            onClick={() => setStatus(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="selects">
        <select value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="todas">Todas as cidades</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={order} onChange={(e) => setOrder(e.target.value)}>
          <option value="nome">Ordem alfabética</option>
          <option value="cidade">Por cidade</option>
          <option value="perto">Mais perto de mim</option>
        </select>
      </div>

      {order === 'perto' && geoStatus === 'erro' && (
        <p className="hint warn">
          Não consegui pegar sua localização. Libere o GPS para o site e tente
          de novo.
        </p>
      )}

      <p className="hint">{plural(lista.length, 'lugar', 'lugares')}</p>

      {lista.length === 0 && (
        <p className="empty">Nada por aqui com esses filtros.</p>
      )}

      <ul className="place-list">
        {lista.map((place) => {
          const cat = CATEGORIES[place.category]
          const visits = byPlace[place.id] ?? []
          const open = aberto === place.id
          return (
            <li key={place.id} className={open ? 'place open' : 'place'}>
              <button
                className="place-row"
                onClick={() => setAberto(open ? null : place.id)}
              >
                <span
                  className="place-dot"
                  style={{ background: visits.length ? '#16a34a' : cat.color }}
                >
                  {visits.length ? '✓' : cat.emoji}
                </span>
                <span className="place-info">
                  <strong>{place.name}</strong>
                  <span className="place-meta">
                    {place.city}
                    {order === 'perto' && position && (
                      <> · {formatDistance(distanceKm(position, place))}</>
                    )}
                    {visits.length > 1 && <> · {visits.length}×</>}
                  </span>
                </span>
                <span className="place-chevron">{open ? '⌃' : '⌄'}</span>
              </button>

              {open && (
                <div className="place-body">
                  <p className="desc">{place.description}</p>
                  {place.approx && (
                    <p className="approx">📍 Localização aproximada</p>
                  )}

                  <VisitList
                    visits={visits}
                    nameOf={nameOf}
                    photos={photos}
                    onUpdate={onUpdate}
                    onRemove={onRemove}
                  />

                  <VisitForm
                    submitLabel={visits.length ? 'Registrar outra' : 'Marcar visita'}
                    cancelLabel="Fechar"
                    onSubmit={(dados) => onAdd(place.id, dados)}
                    onCancel={() => setAberto(null)}
                  />

                  <div className="place-links">
                    <button onClick={() => onShowMap(place)}>🗺️ Ver no mapa</button>
                    <a
                      href={directionsUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      🧭 Como chegar
                    </a>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {sorteado !== null && (
        <div className="modal-backdrop" onClick={() => setSorteado(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-kicker">🎲 O destino escolheu…</p>
            <h3>{sorteado.name}</h3>
            <p className="modal-meta">
              {CATEGORIES[sorteado.category].emoji} {sorteado.city}
            </p>
            <p className="desc">{sorteado.description}</p>
            <div className="modal-actions">
              <button onClick={sortear}>Sortear de novo</button>
              <button
                className="primary"
                onClick={() => {
                  onShowMap(sorteado)
                  setSorteado(null)
                }}
              >
                Bora! Ver no mapa
              </button>
            </div>
            <button className="modal-close" onClick={() => setSorteado(null)}>
              fechar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
