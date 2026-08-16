import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Marker, Popup } from 'react-leaflet'
import { categoria } from '../data/places'
import { directionsUrl } from '../lib/format'
import { useVoz } from '../lib/voz'
import VisitForm from './VisitForm'
import VisitList from './VisitList'

const iconCache = new Map()

// Coração do pin de desejo: um path 24x24 encolhido e centrado no bulbo.
const CORACAO =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'

function pinIcon(color, visited, wished) {
  const key = `${color}|${visited}|${wished}`
  if (!iconCache.has(key)) {
    const fill = visited ? '#16a34a' : color
    const inner = visited
      ? '<path d="M10.5 17.5l4.5 4.5 8.5-9.5" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : wished
        ? `<path d="${CORACAO}" transform="translate(10.5 10) scale(0.54)" fill="#fff" fill-opacity="0.95"/>`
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

export default function PlaceMarker({
  place,
  visits = [],
  nameOf,
  photos,
  wished,
  nosso,
  focusKey,
  onAdd,
  onUpdate,
  onRemove,
  onToggleWish,
  onEdit,
}) {
  const dizer = useVoz()
  const cat = categoria(place.category)
  const [adding, setAdding] = useState(false)
  const boxRef = useRef(null)
  const markerRef = useRef(null)

  // Sem isso, digitar ou rolar dentro do popup mexe no mapa.
  useEffect(() => {
    if (!boxRef.current) return
    L.DomEvent.disableClickPropagation(boxRef.current)
    L.DomEvent.disableScrollPropagation(boxRef.current)
  }, [adding])

  // Chegou aqui vindo da lista ou do sorteio: já abre o balão.
  useEffect(() => {
    if (focusKey) markerRef.current?.openPopup()
  }, [focusKey])

  function handleSubmit(dados) {
    onAdd(dados)
    setAdding(false)
  }

  return (
    <Marker
      ref={markerRef}
      position={[place.lat, place.lng]}
      icon={pinIcon(cat.color, visits.length > 0, wished)}
    >
      <Popup>
        <div className="popup" ref={boxRef}>
          <h3>{place.name}</h3>
          <p className="meta">
            {cat.emoji} {cat.label} · {place.city}
            {nosso && <span className="tag-nosso">{dizer('meu', 'nosso')}</span>}
          </p>
          {place.description && <p className="desc">{place.description}</p>}
          {place.approx && <p className="approx">📍 Localização aproximada</p>}

          <VisitList
            visits={visits}
            nameOf={nameOf}
            photos={photos}
            onUpdate={onUpdate}
            onRemove={onRemove}
          />

          {adding ? (
            <VisitForm
              submitLabel="Salvar"
              onSubmit={handleSubmit}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <>
              <button className="toggle-btn" onClick={() => setAdding(true)}>
                {visits.length ? '+ Registrar outra visita' : 'Marcar visita ✓'}
              </button>
              {visits.length === 0 && onToggleWish && (
                <button
                  className={wished ? 'wish-btn on' : 'wish-btn'}
                  onClick={() => onToggleWish(place.id)}
                >
                  {wished ? '💛 Está na lista de desejos' : '🤍 Quero ir'}
                </button>
              )}
              <div className="popup-links">
                <a
                  className="route-link"
                  href={directionsUrl(place)}
                  target="_blank"
                  rel="noreferrer"
                >
                  🧭 Como chegar
                </a>
                {nosso && onEdit && (
                  <button className="route-link as-btn" onClick={onEdit}>
                    ✏️ Corrigir
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </Popup>
    </Marker>
  )
}
