import { useMemo } from 'react'
import { formatDate, formatMonth, plural } from '../lib/format'
import { buildStats, placeOfVisit } from '../lib/stats'
import { useVoz } from '../lib/voz'

const R = 52
const CIRC = 2 * Math.PI * R

function Ring({ pct }) {
  return (
    <svg className="ring" viewBox="0 0 120 120" width="120" height="120">
      <circle cx="60" cy="60" r={R} className="ring-track" />
      <circle
        cx="60"
        cy="60"
        r={R}
        className="ring-fill"
        strokeDasharray={CIRC}
        strokeDashoffset={CIRC * (1 - pct / 100)}
      />
      <text x="60" y="58" className="ring-pct">
        {pct}%
      </text>
      <text x="60" y="76" className="ring-cap">
        do mapa
      </text>
    </svg>
  )
}

function Bar({ label, done, total, pct, color }) {
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div
          className="bar-fill"
          style={{ width: `${pct}%`, background: color ?? '#14b8a6' }}
        />
      </div>
      <span className="bar-count">
        {done}/{total}
      </span>
    </div>
  )
}

export default function StatsScreen({ visits, byPlace, places, regioes }) {
  const dizer = useVoz()
  // As conquistas seguem a região aberta no mapa. Sem isso, uma região nova
  // diluiria o progresso de todas as outras e a 👑 Rota completa viraria
  // um alvo que só se afasta.
  const s = useMemo(() => {
    const daRegiao = new Set(places.daRegiao.map((p) => p.id))
    return buildStats(
      visits.filter((v) => daRegiao.has(v.place_id)),
      byPlace,
      places.daRegiao
    )
  }, [visits, byPlace, places.daRegiao])
  const { records } = s

  return (
    <div className="pane">
      <div className="pane-head">
        <h2>🏆 Conquistas</h2>
        {regioes.varias && (
          <span className="pane-scope">{regioes.regiao?.nome ?? 'Todas as regiões'}</span>
        )}
      </div>

      <div className="card ring-card">
        <Ring pct={s.pct} />
        <div className="ring-side">
          <p className="big">
            {s.visitedCount}
            <span>/{s.total}</span>
          </p>
          <p className="muted">lugares visitados</p>
          {places.counts.mapa > 0 && places.counts.nossos > 0 && (
            <p className="muted small">
              {places.counts.mapa} do mapa + {places.counts.nossos}{' '}
              {places.counts.nossos === 1
                ? dizer('meu', 'nosso')
                : dizer('meus', 'nossos')}
            </p>
          )}
          <p className="muted small">
            {plural(records.totalVisitas, 'visita registrada', 'visitas registradas')}
          </p>
          <p className="muted small">
            {s.conquistadas} de {s.badges.length} conquistas
          </p>
        </div>
      </div>

      <section className="card">
        <h3>Por categoria</h3>
        {s.byCategory.map((c) => (
          <Bar
            key={c.key}
            label={`${c.emoji} ${c.label}`}
            done={c.done}
            total={c.total}
            pct={c.pct}
            color={c.color}
          />
        ))}
      </section>

      <section className="card">
        <h3>Por cidade</h3>
        {s.byCity.map((c) => (
          <Bar
            key={c.city}
            label={c.city}
            done={c.done}
            total={c.total}
            pct={c.pct}
          />
        ))}
      </section>

      <section className="card">
        <h3>Conquistas</h3>
        <ul className="badges">
          {s.badges.map((b) => (
            <li key={b.id} className={b.done ? 'badge done' : 'badge'}>
              <span className="badge-emoji">{b.emoji}</span>
              <div>
                <strong>{b.label}</strong>
                <span className="badge-hint">
                  {b.done && b.detail ? b.detail : b.hint}
                </span>
                {!b.done && (
                  <span className="badge-progress">
                    {Math.min(b.value, b.goal)}/{b.goal}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {records.totalVisitas > 0 && (
        <section className="card">
          <h3>Recordes</h3>
          <ul className="records">
            {records.primeira && (
              <li>
                <span>🥇 Primeiro passeio</span>
                <strong>
                  {placeOfVisit(records.primeira, places.byId).name} ·{' '}
                  {formatDate(records.primeira.visited_on)}
                </strong>
              </li>
            )}
            {records.ultima && (
              <li>
                <span>🕒 Último passeio</span>
                <strong>
                  {placeOfVisit(records.ultima, places.byId).name} ·{' '}
                  {formatDate(records.ultima.visited_on)}
                </strong>
              </li>
            )}
            {records.maisVisitado && (
              <li>
                <span>❤️ Lugar preferido</span>
                <strong>
                  {records.maisVisitado.place.name} ·{' '}
                  {records.maisVisitado.count}×
                </strong>
              </li>
            )}
            {records.mesCorrido && (
              <li>
                <span>🔥 Mês mais corrido</span>
                <strong>
                  {formatMonth(`${records.mesCorrido.key}-01`)} ·{' '}
                  {plural(records.mesCorrido.size, 'lugar', 'lugares')}
                </strong>
              </li>
            )}
            {records.cidadeFavorita && (
              <li>
                <span>📍 Cidade mais explorada</span>
                <strong>
                  {records.cidadeFavorita.city} · {records.cidadeFavorita.done}{' '}
                  de {records.cidadeFavorita.total}
                </strong>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  )
}
