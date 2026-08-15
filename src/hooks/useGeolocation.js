import { useCallback, useState } from 'react'

/**
 * Posição do celular, pedida só quando alguém aperta o botão —
 * assim o app não dispara a permissão do GPS logo ao abrir.
 */
export function useGeolocation() {
  const [position, setPosition] = useState(null)
  const [status, setStatus] = useState('parado') // parado | buscando | ok | erro

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus('erro')
      return
    }
    setStatus('buscando')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude })
        setStatus('ok')
      },
      () => setStatus('erro'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }, [])

  return { position, status, request }
}
