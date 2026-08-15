import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Marker, Popup } from 'react-leaflet'
import { CATEGORIES } from '../data/places'
import { todayLocal } from '../hooks/useVisits'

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

function formatDate(ymd) {
  const [y, m, d] = ymd.split('-')
  return `${d}/${m}/${y}`
}

export default function PlaceMarker({ place, visits = [], onAdd, onRemove }) {
  const cat = CATEGORIES[place.category]
  const [adding, setAdding] = useState(false)
  const [date, setDate] = useState(todayLocal)
  const [note, setNote] = useState('')
  const boxRef = useRef(null)

  // Sem isso, digitar ou rolar dentro do popup mexe no mapa.
  useEffect(() => {
    if (!boxRef.current) return
    L.DomEvent.disableClickPropagation(boxRef.current)
    L.DomEvent.disableScrollPropagation(boxRef.current)
  }, [adding])

  function handleSubmit(e) {
    e.preventDefault()
    onAdd({ visitedOn: date, note })
    setNote('')
    setDate(todayLocal())
    setAdding(false)
  }

  return (
    <Marker
      position={[place.lat, place.lng]}
      icon={pinIcon(cat.color, visits.length > 0)}
    >
      <Popup>
        <div className="popup" ref={boxRef}>
          <h3>{place.name}</h3>
          <p className="meta">
            {cat.emoji} {cat.label} · {place.city}
          </p>
          <p className="desc">{place.description}</p>
          {place.approx && <p className="approx">📍 Localização aproximada</p>}

          {visits.length > 0 && (
            <div className="visit-list">
              <p className="visit-count">
                ✅ {visits.length}{' '}
                {visits.length === 1 ? 'visita' : 'visitas'}
              </p>
              <ul>
                {visits.map((v) => (
                  <li key={v.id}>
                    <div className="visit-body">
                      <span className="visit-date">
                        {formatDate(v.visited_on)}
                      </span>
                      {v.note && <span className="visit-note">{v.note}</span>}
                    </div>
                    <button
                      className="visit-remove"
                      title="Apagar esta visita"
                      onClick={() => onRemove(v.id)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {adding ? (
            <form className="visit-form" onSubmit={handleSubmit}>
              <label>
                Quando?
                <input
                  type="date"
                  value={date}
                  max={todayLocal()}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </label>
              <label>
                Nota (opcional)
                <textarea
                  rows={2}
                  value={note}
                  placeholder="como foi?"
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="visit-form-actions">
                <button type="button" onClick={() => setAdding(false)}>
                  Cancelar
                </button>
                <button type="submit" className="primary">
                  Salvar
                </button>
              </div>
            </form>
          ) : (
            <button className="toggle-btn" onClick={() => setAdding(true)}>
              {visits.length ? '+ Registrar outra visita' : 'Marcar visita ✓'}
            </button>
          )}
        </div>
      </Popup>
    </Marker>
  )
}
