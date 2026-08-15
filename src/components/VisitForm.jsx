import { useState } from 'react'
import { todayLocal } from '../hooks/useVisits'

/**
 * Formulário de visita (data + nota). Serve tanto para registrar uma
 * nova quanto para editar uma já salva — muda só o rótulo do botão.
 */
export default function VisitForm({
  date: dateInicial,
  note: noteInicial = '',
  submitLabel = 'Salvar',
  cancelLabel = 'Cancelar',
  onSubmit,
  onCancel,
}) {
  const [date, setDate] = useState(dateInicial ?? todayLocal)
  const [note, setNote] = useState(noteInicial)

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ visitedOn: date, note })
  }

  return (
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
        <button type="button" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="submit" className="primary">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
