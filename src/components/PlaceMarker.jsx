import L from 'leaflet'
import { Marker, Popup } from 'react-leaflet'
import { CATEGORIES } from '../data/places'

const iconCache = new Map()

function pinIcon(color, visited) {
  const key = `${color}|${visited}`
  if (!iconCache.has(key)) {
    const fill = visited ? '#16a34a' : color
    const inner = visited
      ? '<path d="M10.5 17.5l4.5 4.5 8.5-9.5" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<circle cx="17" cy="16.5" r="5.5" fill="#fff" fill-opacity="0.9"/>'
    iconCache.set(
      key,
      L.divIcon({
        className: 'pin-icon',
        html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 1C8.2 1 1 8.1 1 16.9 1 28.5 17 43 17 43s16-14.5 16-26.1C33 8.1 25.8 1 17 1z" fill="${fill}" stroke="#ffffff" stroke-width="1.5"/>
          ${inner}
        </svg>`,
        iconSize: [34, 44],
        iconAnchor: [17, 43],
        popupAnchor: [0, -38],
      })
    )
  }
  return iconCache.get(key)
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function PlaceMarker({ place, visit, onToggle }) {
  const cat = CATEGORIES[place.category]

  return (
    <Marker
      position={[place.lat, place.lng]}
      icon={pinIcon(cat.color, Boolean(visit))}
    >
      <Popup>
        <div className="popup">
          <h3>{place.name}</h3>
          <p className="meta">
            {cat.emoji} {cat.label} · {place.city}
          </p>
          <p className="desc">{place.description}</p>
          {place.approx && <p className="approx">📍 Localização aproximada</p>}
          {visit && (
            <p className="visited-when">✅ Visitado em {formatDate(visit.date)}</p>
          )}
          <button
            className={visit ? 'toggle-btn undo' : 'toggle-btn'}
            onClick={onToggle}
          >
            {visit ? 'Desmarcar visita' : 'Marcar como visitado ✓'}
          </button>
        </div>
      </Popup>
    </Marker>
  )
}
