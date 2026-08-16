import { useRef, useState } from 'react'
import { REGIAO_BASE, regiaoDe } from '../data/places'
import { moldura } from '../hooks/useRegions'
import { plural } from '../lib/format'
import { useVoz } from '../lib/voz'
import { baixar, planejar } from '../lib/tiles'

/**
 * Onde as regiões se administram: acrescentar, procurar mais pontos numa
 * que já existe, baixar o mapa dela para a viagem e remover. Trocar de
 * região não é aqui — isso é no Mapa e no Explorar, que é onde a troca
 * faz efeito.
 */
export default function RegionsCard({ regioes, places, byPlace, onAbrir }) {
  const dizer = useVoz()
  const [baixando, setBaixando] = useState(null) // { id, feitos, total }
  const [erro, setErro] = useState(null)
  const pararRef = useRef(false)

  const lugaresDe = (id) => places.all.filter((p) => regiaoDe(p) === id)

  async function baixarMapa(r) {
    const bbox = moldura(r)
    if (!bbox) return
    const plano = planejar(bbox)
    setBaixando({ id: r.id, feitos: 0, total: plano.total })
    await baixar(
      plano.urls,
      (feitos) => setBaixando((b) => (b?.id === r.id ? { ...b, feitos } : b)),
      () => pararRef.current
    )
  }

  async function remover(r) {
    const lugares = lugaresDe(r.id)
    const comVisita = lugares.filter((p) => byPlace[p.id]?.length)

    // Mesma regra do PlaceForm: lugar com visita não se apaga. Aqui ela
    // importa mais ainda — `visits.place_id` não tem FK, então a visita
    // sobreviveria virando "Lugar desconhecido" no diário.
    if (comVisita.length > 0) {
      setErro(
        `Não dá para remover: ${plural(
          comVisita.length,
          'lugar daqui tem visita registrada',
          'lugares daqui têm visitas registradas'
        )}. Apague as visitas primeiro.`
      )
      return
    }

    if (
      !confirm(
        `Remover "${r.nome}" e ${plural(
          lugares.length,
          'lugar',
          'lugares'
        )} do mapa?`
      )
    )
      return

    setErro(null)
    try {
      await regioes.remove(r.id)
    } catch (e) {
      setErro(e.message)
    }
  }

  return (
    <section className="card">
      <h3>{dizer('Minhas regiões', 'Nossas regiões')}</h3>
      <p className="muted small">
        O progresso e as conquistas são contados por região.
      </p>

      {erro && <p className="hint warn">{erro}</p>}

      <ul className="region-list">
        {regioes.todas.map((r) => {
          const daCasa = r.id === REGIAO_BASE.id
          const n = lugaresDe(r.id).length
          const emAndamento = baixando?.id === r.id
          return (
            <li key={r.id}>
              <div className="region-line">
                <strong>{r.nome}</strong>
                <span className="muted small">
                  {plural(n, 'lugar', 'lugares')}
                </span>
              </div>

              {!daCasa && (
                <div className="region-acoes">
                  <button onClick={() => onAbrir(r)}>🔎 Buscar mais</button>
                  <button
                    onClick={() => baixarMapa(r)}
                    disabled={Boolean(baixando)}
                  >
                    {emAndamento
                      ? baixando.feitos >= baixando.total
                        ? '✅ Mapa guardado'
                        : `${baixando.feitos}/${baixando.total}…`
                      : '📥 Baixar mapa'}
                  </button>
                  <button className="danger" onClick={() => remover(r)}>
                    Remover
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <button className="wide-btn" onClick={() => onAbrir(null)}>
        ＋ Adicionar região
      </button>
    </section>
  )
}
