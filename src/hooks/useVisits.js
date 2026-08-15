import { useEffect, useState } from 'react'

const STORAGE_KEY = 'visitrote:visits'

// Visitas: { [placeId]: { date: string ISO } }
export function useVisits() {
  const [visits, setVisits] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
    } catch {
      return {}
    }
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visits))
  }, [visits])

  function toggleVisit(placeId) {
    setVisits((prev) => {
      const next = { ...prev }
      if (next[placeId]) {
        delete next[placeId]
      } else {
        next[placeId] = { date: new Date().toISOString() }
      }
      return next
    })
  }

  return { visits, toggleVisit }
}
