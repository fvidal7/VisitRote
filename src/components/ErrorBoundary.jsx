import { Component } from 'react'

/**
 * Rede de segurança: um erro de render vira uma tela com explicação e
 * botão de recarregar, em vez da tela branca sem pista nenhuma.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1>🗺️ VisitRote</h1>
          <p className="auth-sub">Algo deu errado por aqui.</p>
          <p className="auth-error">{String(this.state.error.message ?? this.state.error)}</p>
          <p className="setup-hint">
            Suas visitas estão salvas — nada se perdeu. Recarregue para tentar
            de novo.
          </p>
          <button onClick={() => window.location.reload()}>Recarregar</button>
        </div>
      </div>
    )
  }
}
