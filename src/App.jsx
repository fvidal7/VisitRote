import { useMemo, useState } from 'react'
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import { PLACES, CATEGORIES, MAP_CENTER, MAP_ZOOM } from './data/places'
import { useVisits } from './hooks/useVisits'
import PlaceMarker from './components/PlaceMarker'

export default function App() {
  const { visits, toggleVisit } = useVisits()
  const [filter, setFilter] = useState('todos')

  const places = useMemo(
    () =>
      filter === 'todos'
        ? PLACES
        : PLACES.filter((p) => p.category === filter),
    [filter]
  )

  const visitedCount = PLACES.filter((p) => visits[p.id]).length
  const pct = Math.round((visitedCount / PLACES.length) * 100)

  return (
    <div className="app">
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
        {places.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            visit={visits[place.id]}
            onToggle={() => toggleVisit(place.id)}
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
      </header>
    </div>
  )
}
