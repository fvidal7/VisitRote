import { useState } from 'react'

function mensagemDeErro(err) {
  const raw = err.message ?? ''
  if (raw === 'Invalid login credentials') return 'E-mail ou senha incorretos.'
  if (raw === 'Email not confirmed')
    return 'Esse e-mail ainda não foi confirmado.'
  if (/failed to fetch|network|load failed/i.test(raw))
    return 'Sem conexão com o servidor. Confira a internet e tente de novo.'
  if (/rate limit|too many/i.test(raw))
    return 'Muitas tentativas seguidas. Espere um minuto.'
  return raw || 'Não foi possível entrar. Tente de novo.'
}

export default function Auth({ onSignIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const err = await onSignIn(email, password)
    if (err) setError(mensagemDeErro(err))
    setBusy(false)
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>🗺️ VisitRote</h1>
        {/* Neutro de proposito: aqui ainda nao se sabe quem esta entrando,
            nem se o espaco tem uma pessoa ou duas. */}
        <p className="auth-sub">Mapa de passeios</p>

        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="password">Senha</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
