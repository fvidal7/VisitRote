import { useState } from 'react'
import { formatDate, plural } from '../lib/format'
import PhotoStrip from './PhotoStrip'
import VisitForm from './VisitForm'

/** Histórico de visitas de um lugar, com fotos, editar e apagar. */
export default function VisitList({ visits, nameOf, photos, onUpdate, onRemove }) {
  const [editando, setEditando] = useState(null)

  if (visits.length === 0) return null

  return (
    <div className="visit-list">
      <p className="visit-count">✅ {plural(visits.length, 'visita', 'visitas')}</p>
      <ul>
        {visits.map((v) =>
          editando === v.id ? (
            <li key={v.id} className="editing">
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
            </li>
          ) : (
            <li key={v.id}>
              <div className="visit-body">
                <span className="visit-date">
                  {formatDate(v.visited_on)}
                  {nameOf?.(v.created_by) && (
                    <span className="visit-author">
                      {' '}
                      · {nameOf(v.created_by)}
                    </span>
                  )}
                </span>
                {v.note && <span className="visit-note">{v.note}</span>}
                {photos && <PhotoStrip visitId={v.id} photos={photos} />}
              </div>
              <div className="visit-actions">
                {onUpdate && (
                  <button
                    className="visit-icon"
                    title="Editar esta visita"
                    onClick={() => setEditando(v.id)}
                  >
                    ✎
                  </button>
                )}
                <button
                  className="visit-icon danger"
                  title="Apagar esta visita"
                  onClick={() => onRemove(v.id)}
                >
                  ×
                </button>
              </div>
            </li>
          )
        )}
      </ul>
    </div>
  )
}
