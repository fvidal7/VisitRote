import { useState } from 'react'
import { CATEGORIES } from '../data/places'
import { plural } from '../lib/format'

/**
 * Folha de baixo para cadastrar ou corrigir um lugar do casal. A
 * coordenada não é digitada: vem do pin arrastável no mapa.
 */
export default function PlaceForm({
  initial,
  coord,
  visitCount = 0,
  onSave,
  onCancel,
  onDelete,
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [city, setCity] = useState(initial?.city ?? '')
  const [category, setCategory] = useState(initial?.category ?? 'passeio')
  const [description, setDescription] = useState(initial?.description ?? '')

  const editando = Boolean(initial)

  function handleSubmit(e) {
    e.preventDefault()
    onSave({
      id: initial?.id,
      name,
      city,
      category,
      description,
      lat: coord.lat,
      lng: coord.lng,
    })
  }

  return (
    <form className="place-sheet" onSubmit={handleSubmit}>
      <div className="sheet-grip" />
      <h3>{editando ? 'Corrigir lugar' : 'Novo lugar'}</h3>
      <p className="sheet-coord">
        📍 {coord.lat.toFixed(5)}, {coord.lng.toFixed(5)} — arraste o pin para
        ajustar
      </p>

      <label>
        Nome
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Quiosque do Zé"
          maxLength={80}
          required
          autoFocus
        />
      </label>

      <div className="sheet-row">
        <label>
          Cidade
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Rio das Ostras"
            maxLength={60}
            required
          />
        </label>
        <label>
          Categoria
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {Object.entries(CATEGORIES).map(([key, cat]) => (
              <option key={key} value={key}>
                {cat.emoji} {cat.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label>
        Descrição (opcional)
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="por que vale a pena?"
          maxLength={280}
        />
      </label>

      <div className="sheet-actions">
        <button type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="primary">
          Salvar
        </button>
      </div>

      {editando && (
        <>
          <button
            type="button"
            className="sheet-delete"
            disabled={visitCount > 0}
            onClick={onDelete}
          >
            Apagar lugar
          </button>
          {visitCount > 0 && (
            <p className="sheet-hint">
              Tem {plural(visitCount, 'visita registrada', 'visitas registradas')}{' '}
              aqui. Apague as visitas primeiro — assim nenhuma foto ou
              lembrança some sem querer.
            </p>
          )}
        </>
      )}
    </form>
  )
}
