import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'

const CACHE_KEY = 'visitrote:membros'

/**
 * Quem é o casal e quem são as duas pessoas. O RLS já limita o
 * select ao próprio casal. Fica em cache para o diário continuar
 * mostrando "marcado por Fulano" mesmo sem sinal.
 */
export function useMembers(session) {
  const userId = session?.user?.id
  const [data, setData] = useState(() =>
    readJSON(CACHE_KEY, { couple: null, coupleId: null, members: [] })
  )

  useEffect(() => {
    if (!supabase || !userId) return
    let vivo = true

    ;(async () => {
      const [{ data: members }, { data: couples }] = await Promise.all([
        supabase.from('members').select('user_id, nome, couple_id'),
        supabase.from('couples').select('id, nome'),
      ])
      if (!vivo || !members) return

      const next = {
        couple: couples?.[0]?.nome ?? null,
        // O caminho das fotos no Storage começa por ele.
        coupleId: couples?.[0]?.id ?? members[0]?.couple_id ?? null,
        members,
      }
      setData(next)
      writeJSON(CACHE_KEY, next)
    })()

    return () => {
      vivo = false
    }
  }, [userId])

  const nomes = useMemo(
    () => Object.fromEntries(data.members.map((m) => [m.user_id, m.nome])),
    [data.members]
  )

  const nameOf = useCallback(
    (id) => nomes[id] ?? (id === userId ? 'você' : null),
    [nomes, userId]
  )

  return {
    couple: data.couple,
    coupleId: data.coupleId ?? null,
    members: data.members,
    nameOf,
  }
}
