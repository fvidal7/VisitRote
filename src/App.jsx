import { useCallback, useState } from 'react'
import { supabaseConfigured, configError } from './lib/supabase'
import { regiaoDe } from './data/places'
import { useAuth } from './hooks/useAuth'
import { useMembers } from './hooks/useMembers'
import { usePhotos } from './hooks/usePhotos'
import { usePlaces } from './hooks/usePlaces'
import { useRegions, TODAS } from './hooks/useRegions'
import { useVisits } from './hooks/useVisits'
import { useWishes } from './hooks/useWishes'
import Auth from './components/Auth'
import BottomNav from './components/BottomNav'
import DiaryScreen from './components/DiaryScreen'
import ListScreen from './components/ListScreen'
import MapScreen from './components/MapScreen'
import ProfileScreen from './components/ProfileScreen'
import RegionSheet from './components/RegionSheet'
import StatsScreen from './components/StatsScreen'
import WelcomeScreen from './components/WelcomeScreen'
import { VozProvider } from './lib/voz'

function CarregandoScreen() {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>🗺️ VisitRote</h1>
        <p className="auth-sub">Carregando…</p>
      </div>
    </div>
  )
}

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
  const { couple, coupleId, members, baseRegion, carregado: membrosProntos, nameOf } =
    useMembers(session)
  const photos = usePhotos(session, coupleId)
  const wishes = useWishes(session)
  const regioes = useRegions(session, baseRegion)
  const places = usePlaces(session, regioes)

  const [tab, setTab] = useState('mapa')
  // `key` muda a cada pedido para o mapa reagir mesmo ao mesmo lugar.
  const [focus, setFocus] = useState(null)

  // A folha de região mora aqui, e não em quem abre: ela é chamada do
  // perfil e dos dois seletores de região, e é uma sobreposição de tela
  // cheia — uma cópia por tela seria uma cópia de estado por tela.
  const [regionSheet, setRegionSheet] = useState(null)
  const abrirRegiao = useCallback(
    (regiao = null) => setRegionSheet({ regiao }),
    []
  )

  // O lugar pedido pelo diário pode ser de outra região: sem trocar, o
  // mapa voaria até um pin que o filtro de região está escondendo.
  const { ativa, setAtiva } = regioes
  const showOnMap = useCallback(
    (place) => {
      const regiao = regiaoDe(place)
      if (ativa !== TODAS && ativa !== regiao) setAtiva(regiao)
      setFocus({ place, key: Date.now() })
      setTab('mapa')
    },
    [ativa, setAtiva]
  )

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

  if (loading) return <CarregandoScreen />

  if (!session) return <Auth onSignIn={signIn} />

  // Esperar as duas respostas antes de decidir entre app e boas-vindas.
  // Sem isto, quem já tem região veria a tela de primeiro acesso piscar
  // enquanto a lista não chega — e ela cobre a tela inteira.
  if (!membrosProntos || !regioes.carregado) return <CarregandoScreen />

  // Uma pessoa só no espaço: "💑 Nós" e "Nosso diário" viram mentira, e
  // cada tela troca para a versão no singular. Só é seguro decidir aqui
  // porque a espera acima garante que `members` já chegou — antes dela,
  // o app piscaria a palavra errada a cada abertura.
  const sozinho = members.length === 1

  // Espaço sem pacote embutido e sem nada importado: não existe mapa a
  // mostrar ainda. A folha de região continua sendo a mesma do resto do
  // app — o primeiro acesso não ganha um fluxo próprio para manter.
  if (regioes.vazio) {
    return (
      <VozProvider value={sozinho}>
        <WelcomeScreen
          // Direto da lista, e não pelo `nameOf`: o fallback dele é
          // "você", que viraria "Boas-vindas, você!".
          nome={members.find((m) => m.user_id === session.user.id)?.nome ?? null}
          onEscolherRegiao={() => abrirRegiao(null)}
          onSignOut={signOut}
        />
        {regionSheet && (
          <RegionSheet
            regiao={regionSheet.regiao}
            regioes={regioes}
            places={places}
            onClose={() => setRegionSheet(null)}
          />
        )}
      </VozProvider>
    )
  }

  return (
    <VozProvider value={sozinho}>
      <div className="app">
        <div className="screens">
          {/* O mapa fica montado sempre: trocar de aba não perde o zoom. */}
          <div className={tab === 'mapa' ? 'screen map-screen' : 'screen map-screen is-hidden'}>
            <MapScreen
              active={tab === 'mapa'}
              places={places}
              regioes={regioes}
              onNovaRegiao={abrirRegiao}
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
                regioes={regioes}
                onNovaRegiao={abrirRegiao}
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
              <StatsScreen
                visits={visits}
                byPlace={byPlace}
                places={places}
                regioes={regioes}
              />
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
                regioes={regioes}
                onAbrirRegiao={abrirRegiao}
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

        {regionSheet && (
          <RegionSheet
            regiao={regionSheet.regiao}
            regioes={regioes}
            places={places}
            onClose={() => setRegionSheet(null)}
          />
        )}

        <BottomNav tab={tab} onChange={setTab} />
      </div>
    </VozProvider>
  )
}
