import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/**
 * A chave secreta (service_role) ignora o Row Level Security.
 * No navegador ela daria acesso total de administrador ao banco a
 * qualquer pessoa que abrisse o bundle — então aqui ela é recusada.
 * Cobre o formato novo (sb_secret_...) e o antigo (JWT service_role).
 */
function ehChaveSecreta(key) {
  if (key.startsWith('sb_secret_')) return true

  const partes = key.split('.')
  if (partes.length !== 3) return false
  try {
    const payload = JSON.parse(
      atob(partes[1].replace(/-/g, '+').replace(/_/g, '/'))
    )
    return payload.role === 'service_role'
  } catch {
    return false
  }
}

function urlValida(value) {
  try {
    return /^https?:$/.test(new URL(value).protocol)
  } catch {
    return false
  }
}

function checar() {
  if (!url || !anonKey) return 'faltando'
  if (!urlValida(url)) return 'url-invalida'
  if (ehChaveSecreta(anonKey)) return 'chave-secreta'
  return null
}

export const configError = checar()
export const supabaseConfigured = configError === null

export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null
