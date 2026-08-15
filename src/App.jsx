import { useCallback, useState } from 'react'
import { supabaseConfigured, configError } from './lib/supabase'
import { useAuth } from './hooks/useAuth'
import { useMembers } from './hooks/useMembers'
import { usePhotos } from './hooks/usePhotos'
import { usePlaces } from './hooks/usePlaces'
import { useVisits } from './hooks/useVisits'
import { useWishes } from './hooks/useWishes'
import Auth from './components/Auth'
import BottomNav from './components/BottomNav'
import DiaryScreen from './components/DiaryScreen'
import ListScreen from './components/ListScreen'
import MapScreen from './components/MapScreen'
import ProfileScreen from './components/ProfileScreen'
import StatsScreen from './components/StatsScreen'

function ConfigScreen() {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>🗺️ VisitRote</h1>
        {configError === 'chave-secreta' ? (
          <>
            <p className="auth-sub">Configuração perigosa.</p>
            <p className="auth-error">
              A chave em <code>VITE_SUPABASE_ANON_KEY</code> é uma chave secreta
              (<code>service_role</code>). Ela ignora o Row Level Security e não
              pode ir para o navegador.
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
              formato <code>https://xxxxxxxx.supabase.co</code> — não uma chave.
            </p>
          </>
        ) : (
          <>
            <p className="auth-sub">Falta configurar o Supabase.</p>
            <p className="setup-hint">
              Crie um arquivo <code>.env</code> (use o <code>.env.example</code>{' '}
              como base) com <code>VITE_SUPABASE_URL</code> e{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>, e reinicie o servidor.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const { session, loading, signIn, signOut } = useAuth()
  const { visits, byPlace, sync, pendingCount, addVisit, updateVisit, removeVisit, refresh } =
    useVisits(session)
  const { couple, coupleId, members, nameOf } = useMembers(session)
  const photos = usePhotos(session, coupleId)
  const wishes = useWishes(session)
  const places = usePlaces(session)

  const [tab, setTab] = useState('mapa')
  // `key` muda a cada pedido para o mapa reagir mesmo ao mesmo lugar.
  const [focus, setFocus] = useState(null)

  const showOnMap = useCallback((place) => {
    setFocus({ place, key: Date.now() })
    setTab('mapa')
  }, [])

  // A linha de visit_photos some por cascade, mas o arquivo no Storage
  // ficaria para trás ocupando o 1 GB do plano free.
  const { removeForVisit } = photos
  const dropVisit = useCallback(
    async (id) => {
      await removeForVisit(id)
      await removeVisit(id)
    },
    [removeForVisit, removeVisit]
  )

  // Desejo realizado sai da lista: ela é de recados, não de histórico —
  // quem quer rever a ida abre o diário.
  const { has: quer, remove: removeWish } = wishes
  const registerVisit = useCallback(
    async (placeId, dados) => {
      await addVisit(placeId, dados)
      if (quer(placeId)) removeWish(placeId)
    },
    [addVisit, quer, removeWish]
  )

  if (!supabaseConfigured) return <ConfigScreen />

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

  return (
    <div className="app">
      <div className="screens">
        {/* O mapa fica montado sempre: trocar de aba não perde o zoom. */}
        <div className={tab === 'mapa' ? 'screen map-screen' : 'screen map-screen is-hidden'}>
          <MapScreen
            active={tab === 'mapa'}
            places={places}
            byPlace={byPlace}
            nameOf={nameOf}
            photos={photos}
            wishes={wishes}
            sync={sync}
            pendingCount={pendingCount}
            focus={focus}
            onAdd={registerVisit}
            onUpdate={updateVisit}
            onRemove={dropVisit}
          />
        </div>

        {tab === 'lista' && (
          <div className="screen">
            <ListScreen
              places={places}
              byPlace={byPlace}
              nameOf={nameOf}
              photos={photos}
              wishes={wishes}
              onAdd={registerVisit}
              onUpdate={updateVisit}
              onRemove={dropVisit}
              onShowMap={showOnMap}
            />
          </div>
        )}

        {tab === 'diario' && (
          <div className="screen">
            <DiaryScreen
              visits={visits}
              places={places}
              nameOf={nameOf}
              photos={photos}
              onUpdate={updateVisit}
              onRemove={dropVisit}
              onShowMap={showOnMap}
            />
          </div>
        )}

        {tab === 'trofeus' && (
          <div className="screen">
            <StatsScreen visits={visits} byPlace={byPlace} places={places} />
          </div>
        )}

        {tab === 'nos' && (
          <div className="screen">
            <ProfileScreen
              session={session}
              couple={couple}
              members={members}
              visits={visits}
              places={places}
              byPlace={byPlace}
              photoCount={photos.total}
              wishCount={wishes.total}
              sync={sync}
              pendingCount={pendingCount}
              nameOf={nameOf}
              onRefresh={refresh}
              onSignOut={signOut}
            />
          </div>
        )}
      </div>

      <BottomNav tab={tab} onChange={setTab} />
    </div>
  )
}
