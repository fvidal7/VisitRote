import { useMemo, useState } from 'react'
import { categoria } from '../data/places'
import { formatLongDate, formatMonth, monthKey, plural } from '../lib/format'
import { placeOfVisit } from '../lib/stats'
import { useVoz } from '../lib/voz'
import PhotoStrip from './PhotoStrip'
import VisitForm from './VisitForm'

export default function DiaryScreen({
  visits,
  places,
  nameOf,
  photos,
  onUpdate,
  onRemove,
  onShowMap,
}) {
  const dizer = useVoz()
  const [editando, setEditando] = useState(null)

  const meses = useMemo(() => {
    const mapa = new Map()
    const ordenadas = [...visits].sort((a, b) =>
      b.visited_on.localeCompare(a.visited_on)
    )
    for (const v of ordenadas) {
      const k = monthKey(v.visited_on)
      if (!mapa.has(k)) mapa.set(k, [])
      mapa.get(k).push(v)
    }
    return [...mapa.entries()]
  }, [visits])

  const lugaresUnicos = new Set(visits.map((v) => v.place_id)).size

  return (
    <div className="pane">
      <div className="pane-head">
        <h2>{dizer('📖 Meu diário', '📖 Nosso diário')}</h2>
      </div>

      {visits.length === 0 ? (
        <p className="empty">
          Ainda não temos histórias por aqui.
          <br />
          Marque a primeira visita no mapa 💚
        </p>
      ) : (
        <p className="hint">
          {plural(visits.length, 'visita', 'visitas')} em{' '}
          {plural(lugaresUnicos, 'lugar', 'lugares')}
        </p>
      )}

      {meses.map(([mes, doMes]) => (
        <section key={mes} className="month">
          <h3 className="month-title">
            {formatMonth(`${mes}-01`)}
            <span>{plural(doMes.length, 'visita', 'visitas')}</span>
          </h3>

          <ul className="timeline">
            {doMes.map((v) => {
              const place = placeOfVisit(v, places.byId)
              const cat = categoria(place.category)
              const autor = nameOf?.(v.created_by)
              return (
                <li key={v.id}>
                  <span className="timeline-dot" style={{ background: cat.color }}>
                    {cat.emoji}
                  </span>
                  <div className="timeline-card">
                    {editando === v.id ? (
                      <>
                        <strong>{place.name}</strong>
                        <VisitForm
                          date={v.visited_on}
                          note={v.note ?? ''}
                          submitLabel="Atualizar"
                          onCancel={() => setEditando(null)}
                          onSubmit={(dados) => {
                            onUpdate(v.id, dados)
                            setEditando(null)
                          }}
                        />
                      </>
                    ) : (
                      <>
                        <span className="timeline-date">
                          {formatLongDate(v.visited_on)}
                          {autor && <> · {autor}</>}
                        </span>
                        <strong>{place.name}</strong>
                        <span className="timeline-city">{place.city}</span>
                        {v.note && <p className="timeline-note">{v.note}</p>}
                        {photos && <PhotoStrip visitId={v.id} photos={photos} />}
                        <div className="timeline-actions">
                          <button onClick={() => setEditando(v.id)}>editar</button>
                          {!place.unknown && (
                            <button onClick={() => onShowMap(place)}>no mapa</button>
                          )}
                          <button
                            className="danger"
                            onClick={() => onRemove(v.id)}
                          >
                            apagar
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
