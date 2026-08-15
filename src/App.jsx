import { useMemo, useState } from 'react'
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import { PLACES, CATEGORIES, MAP_CENTER, MAP_ZOOM } from './data/places'
import { supabaseConfigured, configError } from './lib/supabase'
import { useAuth } from './hooks/useAuth'
import { useVisits } from './hooks/useVisits'
import PlaceMarker from './components/PlaceMarker'
import Auth from './components/Auth'

const SYNC_LABEL = {
  carregando: { text: 'sincronizando…', cls: 'loading' },
  sincronizado: { text: 'tudo salvo', cls: 'ok' },
  pendente: { text: 'salvo no aparelho', cls: 'warn' },
  offline: { text: 'sem conexão', cls: 'warn' },
}

export default function App() {
  const { session, loading, signIn, signOut } = useAuth()
  const { byPlace, sync, pendingCount, addVisit, removeVisit } =
    useVisits(session)
  const [filter, setFilter] = useState('todos')

  const places = useMemo(
    () => (filter === 'todos' ? PLACES : PLACES.filter((p) => p.category === filter)),
    [filter]
  )

  if (!supabaseConfigured) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1>🗺️ VisitRote</h1>
          {configError === 'chave-secreta' ? (
            <>
              <p className="auth-sub">Configuração perigosa.</p>
              <p className="auth-error">
                A chave em <code>VITE_SUPABASE_ANON_KEY</code> é uma chave
                secreta (<code>service_role</code>). Ela ignora o Row Level
                Security e não pode ir para o navegador.
              </p>
              <p className="setup-hint">
                Revogue essa chave no Supabase e use a{' '}
                <code>sb_publishable_…</code> no lugar.
              </p>
            </>
          ) : configError === 'url-invalida' ? (
            <>
              <p className="auth-sub">URL do Supabase inválida.</p>
              <p className="setup-hint">
                <code>VITE_SUPABASE_URL</code> precisa ser a Project URL, no
                formato <code>https://xxxxxxxx.supabase.co</code> — não uma
                chave.
              </p>
            </>
          ) : (
            <>
              <p className="auth-sub">Falta configurar o Supabase.</p>
              <p className="setup-hint">
                Crie um arquivo <code>.env</code> (use o{' '}
                <code>.env.example</code> como base) com{' '}
                <code>VITE_SUPABASE_URL</code> e{' '}
                <code>VITE_SUPABASE_ANON_KEY</code>, e reinicie o servidor.
              </p>
            </>
          )}
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1>🗺️ VisitRote</h1>
          <p className="auth-sub">Carregando…</p>
        </div>
      </div>
    )
  }

  if (!session) return <Auth onSignIn={signIn} />

  const visitedCount = PLACES.filter((p) => byPlace[p.id]?.length).length
  const pct = Math.round((visitedCount / PLACES.length) * 100)
  const status = SYNC_LABEL[sync] ?? SYNC_LABEL.carregando

  return (
    <div className="app">
      <MapContainer
        center={MAP_CENTER}
        zoom={MAP_ZOOM}
        zoomControl={false}
        className="map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />
        {places.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            visits={byPlace[place.id] ?? []}
            onAdd={(data) => addVisit(place.id, data)}
            onRemove={removeVisit}
          />
        ))}
      </MapContainer>

      <header className="header">
        <div className="title-row">
          <h1>🗺️ VisitRote</h1>
          <span className="progress-label">
            {visitedCount} de {PLACES.length} · {pct}%
          </span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="chips">
          <button
            className={filter === 'todos' ? 'chip active' : 'chip'}
            onClick={() => setFilter('todos')}
          >
            Todos
          </button>
          {Object.entries(CATEGORIES).map(([key, cat]) => (
            <button
              key={key}
              className={filter === key ? 'chip active' : 'chip'}
              onClick={() => setFilter(key)}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>
        <div className="status-row">
          <span className={`sync ${status.cls}`}>
            {status.text}
            {pendingCount > 0 && ` (${pendingCount} p/ enviar)`}
          </span>
          <button className="signout" onClick={signOut}>
            sair
          </button>
        </div>
      </header>
    </div>
  )
}
