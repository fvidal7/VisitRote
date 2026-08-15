import { useRef, useState } from 'react'
import { MAX_POR_VISITA, formatBytes } from '../lib/photos'
import { plural } from '../lib/format'

/**
 * Miniaturas de uma visita, com botão de adicionar e visualizador.
 * Aparece no balão do mapa, na lista e no diário.
 */
export default function PhotoStrip({ visitId, photos }) {
  const lista = photos.byVisit[visitId] ?? []
  const inputRef = useRef(null)
  const [aberta, setAberta] = useState(null)

  const cheio = lista.length >= MAX_POR_VISITA

  function escolher(e) {
    const files = [...e.target.files].slice(0, MAX_POR_VISITA - lista.length)
    if (files.length) photos.addPhotos(visitId, files)
    e.target.value = '' // deixa reescolher a mesma foto depois
  }

  function apagar(foto) {
    if (!confirm('Apagar esta foto?')) return
    photos.removePhoto(foto)
    setAberta(null)
  }

  return (
    <div className="photos">
      <div className="photo-strip">
        {lista.map((foto, i) => (
          <button
            key={foto.id}
            className="thumb"
            title="Ver foto"
            onClick={() => setAberta(i)}
          >
            {photos.urls[foto.path] ? (
              <img src={photos.urls[foto.path]} alt="" loading="lazy" />
            ) : (
              <span className="thumb-loading" />
            )}
          </button>
        ))}

        {photos.uploading > 0 && (
          <span className="thumb enviando">
            <span className="thumb-loading" />
          </span>
        )}

        {!cheio && (
          <button
            className="thumb add"
            title="Adicionar foto"
            onClick={() => inputRef.current?.click()}
          >
            +
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={escolher}
        />
      </div>

      {photos.uploading > 0 && (
        <p className="photo-hint">
          Enviando {plural(photos.uploading, 'foto', 'fotos')}…
        </p>
      )}

      {photos.error && (
        <p className="photo-hint erro" onClick={photos.dismissError}>
          {photos.error} <span>(toque para fechar)</span>
        </p>
      )}

      {aberta !== null && lista[aberta] && (
        <div className="modal-backdrop" onClick={() => setAberta(null)}>
          <div className="lightbox" onClick={(e) => e.stopPropagation()}>
            <img src={photos.urls[lista[aberta].path]} alt="" />
            <div className="lightbox-bar">
              <button
                disabled={aberta === 0}
                onClick={() => setAberta(aberta - 1)}
              >
                ‹
              </button>
              <span>
                {aberta + 1}/{lista.length}
                {lista[aberta].bytes && ` · ${formatBytes(lista[aberta].bytes)}`}
              </span>
              <button
                disabled={aberta === lista.length - 1}
                onClick={() => setAberta(aberta + 1)}
              >
                ›
              </button>
            </div>
            <div className="lightbox-actions">
              <button onClick={() => apagar(lista[aberta])}>Apagar foto</button>
              <button className="primary" onClick={() => setAberta(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
