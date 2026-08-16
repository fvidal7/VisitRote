import { useState } from 'react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { formatDate, plural } from '../lib/format'
import { placeOfVisit } from '../lib/stats'
import { useVoz } from '../lib/voz'
import RegionsCard from './RegionsCard'

const SYNC_TEXT = {
  carregando: 'Sincronizando…',
  sincronizado: 'Tudo salvo na nuvem',
  pendente: 'Salvo no aparelho, falta enviar',
  offline: 'Sem conexão com o servidor',
}

function baixar(nome, tipo, conteudo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

function paraCSV(visits, nameOf, byId) {
  const campo = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const linhas = [['data', 'lugar', 'cidade', 'quem marcou', 'nota']]
  for (const v of [...visits].sort((a, b) =>
    a.visited_on.localeCompare(b.visited_on)
  )) {
    const place = placeOfVisit(v, byId)
    linhas.push([
      v.visited_on,
      place.name,
      place.city,
      nameOf?.(v.created_by) ?? '',
      v.note ?? '',
    ])
  }
  // BOM para o Excel abrir os acentos direito.
  const bom = String.fromCharCode(0xfeff)
  return bom + linhas.map((l) => l.map(campo).join(';')).join('\r\n')
}

export default function ProfileScreen({
  session,
  couple,
  members,
  visits,
  places,
  regioes,
  byPlace,
  photoCount = 0,
  wishCount = 0,
  sync,
  pendingCount,
  nameOf,
  onRefresh,
  onSignOut,
  onAbrirRegiao,
}) {
  const dizer = useVoz()
  const { available, install } = useInstallPrompt()
  const [atualizando, setAtualizando] = useState(false)

  const visitedCount = places.all.filter((p) => byPlace[p.id]?.length).length
  const ultima = [...visits].sort((a, b) =>
    b.visited_on.localeCompare(a.visited_on)
  )[0]

  async function sincronizar() {
    setAtualizando(true)
    await onRefresh()
    setAtualizando(false)
  }

  return (
    <div className="pane">
      <div className="pane-head">
        <h2>{dizer('👤 Perfil', '💑 Nós')}</h2>
      </div>

      <section className="card couple-card">
        <p className="couple-name">{couple ?? dizer('Meu espaço', 'Nosso casal')}</p>
        <p className="muted">
          {visitedCount} de {places.all.length} lugares ·{' '}
          {plural(visits.length, 'visita', 'visitas')}
          {photoCount > 0 && <> · {plural(photoCount, 'foto', 'fotos')}</>}
        </p>
        {wishCount > 0 && (
          <p className="muted small">
            💛 {plural(wishCount, 'lugar', 'lugares')} na lista de desejos
          </p>
        )}
        {ultima && (
          <p className="muted small">
            Último passeio: {placeOfVisit(ultima, places.byId).name} em{' '}
            {formatDate(ultima.visited_on)}
          </p>
        )}
        {members.length > 0 && (
          <ul className="members">
            {members.map((m) => (
              <li key={m.user_id}>
                <span className="avatar">{m.nome.charAt(0)}</span>
                {m.nome}
                {m.user_id === session?.user?.id && (
                  <span className="tag">você</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">Conectado como {session?.user?.email}</p>
      </section>

      <RegionsCard
        regioes={regioes}
        places={places}
        byPlace={byPlace}
        onAbrir={onAbrirRegiao}
      />

      <section className="card">
        <h3>Sincronização</h3>
        <p className={`sync-line ${sync}`}>{SYNC_TEXT[sync] ?? SYNC_TEXT.carregando}</p>
        {pendingCount > 0 && (
          <p className="muted small">
            {plural(pendingCount, 'alteração esperando', 'alterações esperando')}{' '}
            para subir.
          </p>
        )}
        <button
          className="wide-btn"
          onClick={sincronizar}
          disabled={atualizando}
        >
          {atualizando ? 'Sincronizando…' : '🔄 Sincronizar agora'}
        </button>
      </section>

      <section className="card">
        <h3>{dizer('Meus dados', 'Nossos dados')}</h3>
        <p className="muted small">
          Baixe uma cópia do diário para guardar fora do app.
        </p>
        <div className="btn-row">
          <button
            onClick={() =>
              baixar(
                'visitrote.csv',
                'text/csv;charset=utf-8',
                paraCSV(visits, nameOf, places.byId)
              )
            }
            disabled={visits.length === 0}
          >
            Exportar CSV
          </button>
          <button
            onClick={() =>
              baixar(
                'visitrote.json',
                'application/json',
                JSON.stringify(visits, null, 2)
              )
            }
            disabled={visits.length === 0}
          >
            Exportar JSON
          </button>
        </div>
      </section>

      {available && (
        <section className="card">
          <h3>Instalar no celular</h3>
          <p className="muted small">
            Vira um ícone na tela inicial e abre sem a barra do navegador.
          </p>
          <button className="wide-btn" onClick={install}>
            📲 Instalar VisitRote
          </button>
        </section>
      )}

      <button
        className="wide-btn danger"
        onClick={() => {
          if (confirm('Sair da conta neste aparelho?')) onSignOut()
        }}
      >
        Sair
      </button>

      <p className="footer-note">
        VisitRote · {places.all.length} lugares no mapa · feito com 💚
      </p>
    </div>
  )
}
