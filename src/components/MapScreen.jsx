import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, ZoomControl, useMap } from 'react-leaflet'
import { CATEGORIES, MAP_CENTER, MAP_ZOOM, PLACES } from '../data/places'
import { useGeolocation } from '../hooks/useGeolocation'
import PlaceMarker from './PlaceMarker'

const SYNC_LABEL = {
  carregando: { text: 'sincronizando…', cls: 'loading' },
  sincronizado: { text: 'tudo salvo', cls: 'ok' },
  pendente: { text: 'salvo no aparelho', cls: 'warn' },
  offline: { text: 'sem conexão', cls: 'warn' },
}

const meIcon = L.divIcon({
  className: 'me-icon',
  html: '<span></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

/**
 * O mapa fica montado o tempo todo (trocar de aba não perde o zoom),
 * então precisa ser avisado quando volta a aparecer e quando alguém
 * escolheu um lugar em outra tela.
 */
function MapEffects({ active, focus, me }) {
  const map = useMap()

  useEffect(() => {
    if (active) map.invalidateSize()
  }, [active, map])

  useEffect(() => {
    if (!focus) return
    map.flyTo([focus.place.lat, focus.place.lng], Math.max(map.getZoom(), 14))
  }, [focus, map])

  useEffect(() => {
    if (me) map.flyTo([me.lat, me.lng], Math.max(map.getZoom(), 12))
  }, [me, map])

  return null
}

export default function MapScreen({
  active,
  byPlace,
  nameOf,
  photos,
  wishes,
  sync,
  pendingCount,
  focus,
  onAdd,
  onUpdate,
  onRemove,
}) {
  const [filter, setFilter] = useState('todos')
  const { position, status: geoStatus, request } = useGeolocation()

  // Um lugar escolhido na lista não pode ficar escondido por um filtro.
  useEffect(() => {
    if (focus) setFilter('todos')
  }, [focus])

  const places = useMemo(
    () =>
      filter === 'todos' ? PLACES : PLACES.filter((p) => p.category === filter),
    [filter]
  )

  const visitedCount = PLACES.filter((p) => byPlace[p.id]?.length).length
  const pct = Math.round((visitedCount / PLACES.length) * 100)
  const status = SYNC_LABEL[sync] ?? SYNC_LABEL.carregando

  return (
    <>
      <MapContainer
        center={MAP_CENTER}
        zoom={MAP_ZOOM}
        zoomControl={false}
        className="map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />
        <MapEffects active={active} focus={focus} me={position} />
        {position && <Marker position={[position.lat, position.lng]} icon={meIcon} />}
        {places.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            visits={byPlace[place.id] ?? []}
            nameOf={nameOf}
            photos={photos}
            wished={wishes.has(place.id)}
            focusKey={focus?.place.id === place.id ? focus.key : null}
            onAdd={(data) => onAdd(place.id, data)}
            onUpdate={onUpdate}
            onRemove={onRemove}
            onToggleWish={wishes.toggle}
          />
        ))}
      </MapContainer>

      <header className="header">
        <div className="title-row">
          <h1>🗺️ VisitRote</h1>
          <span className="progress-label">
            {visitedCount} de {PLACES.length} · {pct}%
          </span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="chips">
          <button
            className={filter === 'todos' ? 'chip active' : 'chip'}
            onClick={() => setFilter('todos')}
          >
            Todos
          </button>
          {Object.entries(CATEGORIES).map(([key, cat]) => (
            <button
              key={key}
              className={filter === key ? 'chip active' : 'chip'}
              onClick={() => setFilter(key)}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>
        <div className="status-row">
          <span className={`sync ${status.cls}`}>
            {status.text}
            {pendingCount > 0 && ` (${pendingCount} p/ enviar)`}
          </span>
        </div>
      </header>

      <button
        className="locate-btn"
        title="Onde eu estou"
        onClick={request}
        disabled={geoStatus === 'buscando'}
      >
        {geoStatus === 'buscando' ? '…' : geoStatus === 'erro' ? '🚫' : '📍'}
      </button>
    </>
  )
}
