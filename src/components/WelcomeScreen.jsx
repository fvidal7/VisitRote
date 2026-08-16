import { useVoz } from '../lib/voz'

/**
 * O primeiro acesso de um espaço que não carrega pacote embutido: não há
 * mapa para mostrar porque ainda não há região nenhuma.
 *
 * A tela pede uma coisa só. A tentação é aproveitar o primeiro acesso
 * para explicar o app inteiro — diário, conquistas, lista de desejos —, mas
 * nada disso significa nada antes de existir um lugar no mapa, e quem
 * chega aqui quer ver o próprio mapa, não ler sobre ele. O resto se
 * descobre usando.
 */
export default function WelcomeScreen({ nome, onEscolherRegiao, onSignOut }) {
  const dizer = useVoz()

  return (
    <div className="auth-screen">
      <div className="auth-card welcome-card">
        <h1>🗺️ VisitRote</h1>
        <p className="auth-sub">
          {nome ? `Boas-vindas, ${nome}!` : 'Boas-vindas!'}
        </p>

        <p className="welcome-texto">
          {dizer(
            'Aqui você descobre novos lugares, marca os que visitou e vê o mapa se preencher.',
            'Aqui vocês descobrem novos lugares, marcam os que visitaram e veem o mapa se preencher.'
          )}
        </p>
        <p className="welcome-texto">
          {dizer(
            'Para começar, escolha a região onde você mora. O app procura o que existe de legal por aí, e você decide o que entra no seu mapa.',
            'Para começar, escolham a região onde moram. O app procura o que existe de legal por aí, e vocês decidem o que entra no mapa.'
          )}
        </p>

        <button className="primary" onClick={onEscolherRegiao}>
          Escolher minha região
        </button>

        <p className="welcome-depois">
          Dá para acrescentar outras regiões depois, a cada viagem.
        </p>

        {/* Sem isto, quem entrasse na conta errada ficaria preso: esta
            tela cobre o app inteiro, e a saída normal fica no perfil. */}
        <button className="link-btn" onClick={onSignOut}>
          Sair
        </button>
      </div>
    </div>
  )
}
