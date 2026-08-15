import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import {
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { CATEGORIES, MAP_CENTER, MAP_ZOOM } from '../data/places'
import { useGeolocation } from '../hooks/useGeolocation'
import PlaceForm from './PlaceForm'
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

const novoIcon = L.divIcon({
  className: 'novo-icon',
  html: '<span>📍</span>',
  iconSize: [38, 38],
  iconAnchor: [19, 34],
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

function CliqueNoMapa({ ativo, onPick }) {
  useMapEvents({
    click(e) {
      if (ativo) onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export default function MapScreen({
  active,
  places,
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
  const [escolhendo, setEscolhendo] = useState(false)
  const [editor, setEditor] = useState(null) // { place, coord }
  const { position, status: geoStatus, request } = useGeolocation()

  // Um lugar escolhido na lista não pode ficar escondido por um filtro.
  useEffect(() => {
    if (focus) setFilter('todos')
  }, [focus])

  const visiveis = useMemo(
    () =>
      filter === 'todos'
        ? places.all
        : places.all.filter((p) => p.category === filter),
    [filter, places.all]
  )

  const visitedCount = places.all.filter((p) => byPlace[p.id]?.length).length
  const total = places.all.length
  const pct = total ? Math.round((visitedCount / total) * 100) : 0
  const status = SYNC_LABEL[sync] ?? SYNC_LABEL.carregando

  function comecarNovo() {
    setEditor(null)
    setEscolhendo(true)
  }

  function cancelar() {
    setEscolhendo(false)
    setEditor(null)
  }

  async function salvar(dados) {
    await places.save(dados)
    cancelar()
  }

  async function apagar() {
    if (!editor?.place) return
    if (!confirm(`Apagar "${editor.place.name}" do mapa?`)) return
    await places.remove(editor.place.id)
    cancelar()
  }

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
        <CliqueNoMapa
          ativo={escolhendo}
          onPick={(coord) => {
            setEscolhendo(false)
            setEditor({ place: null, coord })
          }}
        />
        {position && <Marker position={[position.lat, position.lng]} icon={meIcon} />}

        {editor && (
          <Marker
            position={[editor.coord.lat, editor.coord.lng]}
            icon={novoIcon}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const { lat, lng } = e.target.getLatLng()
                setEditor((prev) => ({ ...prev, coord: { lat, lng } }))
              },
            }}
          />
        )}

        {visiveis.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            visits={byPlace[place.id] ?? []}
            nameOf={nameOf}
            photos={photos}
            wished={wishes.has(place.id)}
            nosso={places.ehNosso(place)}
            focusKey={focus?.place.id === place.id ? focus.key : null}
            onAdd={(data) => onAdd(place.id, data)}
            onUpdate={onUpdate}
            onRemove={onRemove}
            onToggleWish={wishes.toggle}
            onEdit={() =>
              setEditor({
                place,
                coord: { lat: place.lat, lng: place.lng },
              })
            }
          />
        ))}
      </MapContainer>

      <header className="header">
        <div className="title-row">
          <h1>🗺️ VisitRote</h1>
          <span className="progress-label">
            {visitedCount} de {total} · {pct}%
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

      {escolhendo && (
        <div className="pick-bar">
          <span>Toque no mapa onde fica o lugar</span>
          <div>
            <button
              onClick={() => {
                if (position) {
                  setEscolhendo(false)
                  setEditor({ place: null, coord: position })
                } else {
                  request()
                }
              }}
            >
              {position ? '📍 Estou aqui' : '📍 Usar minha localização'}
            </button>
            <button onClick={cancelar}>Cancelar</button>
          </div>
        </div>
      )}

      {editor && (
        <PlaceForm
          initial={editor.place}
          coord={editor.coord}
          visitCount={
            editor.place ? (byPlace[editor.place.id]?.length ?? 0) : 0
          }
          onSave={salvar}
          onCancel={cancelar}
          onDelete={apagar}
        />
      )}

      {!escolhendo && !editor && (
        <>
          <button className="new-place-btn" onClick={comecarNovo}>
            + Novo lugar
          </button>
          <button
            className="locate-btn"
            title="Onde eu estou"
            onClick={request}
            disabled={geoStatus === 'buscando'}
          >
            {geoStatus === 'buscando' ? '…' : geoStatus === 'erro' ? '🚫' : '📍'}
          </button>
        </>
      )}
    </>
  )
}
