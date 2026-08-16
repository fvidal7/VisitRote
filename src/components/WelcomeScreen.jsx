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
            'Aqui você marca os lugares que já visitou e vai vendo o mapa se preencher.',
            'Aqui vocês marcam os lugares que já visitaram e vão vendo o mapa se preencher.'
          )}
        </p>
        <p className="welcome-texto">
          Para começar, escolha a região onde você mora. O app procura no
          OpenStreetMap o que existe de praia, cachoeira, trilha e centro
          histórico por lá, e você decide o que entra no mapa.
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
