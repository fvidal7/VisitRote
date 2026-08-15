import { useEffect, useState } from 'react'

// O navegador dispara `beforeinstallprompt` uma única vez, logo no
// carregamento — por isso guardamos o evento no módulo (importado no
// boot) e não dentro de um componente, que ainda nem existia lá.
let deferred = null
const inscritos = new Set()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e
    inscritos.forEach((fn) => fn(true))
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    inscritos.forEach((fn) => fn(false))
  })
}

export function useInstallPrompt() {
  const [available, setAvailable] = useState(Boolean(deferred))

  useEffect(() => {
    inscritos.add(setAvailable)
    return () => inscritos.delete(setAvailable)
  }, [])

  async function install() {
    if (!deferred) return
    deferred.prompt()
    await deferred.userChoice
    deferred = null
    setAvailable(false)
  }

  return { available, install }
}
