import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'

const CACHE_KEY = 'visitrote:desejos'
const PENDING_KEY = 'visitrote:desejos-pendentes'

/**
 * Lista de desejos do casal. Mesmo espírito de useVisits: a tela
 * responde na hora, o que não subiu fica numa fila e é reenviado na
 * próxima chance — dá para marcar "quero ir" com sinal ruim.
 */
export function useWishes(session) {
  const userId = session?.user?.id
  const [wishes, setWishes] = useState(() => readJSON(CACHE_KEY, []))

  const pendingRef = useRef(readJSON(PENDING_KEY, []))

  const savePending = useCallback((next) => {
    pendingRef.current = next
    writeJSON(PENDING_KEY, next)
  }, [])

  const flush = useCallback(async () => {
    if (!supabase || pendingRef.current.length === 0) return true

    const restantes = []
    for (const op of pendingRef.current) {
      try {
        const { error } =
          op.type === 'delete'
            ? await supabase
                .from('wishes')
                .delete()
                .eq('place_id', op.placeId)
            : await supabase.from('wishes').upsert(
                { place_id: op.placeId, created_by: userId },
                { onConflict: 'couple_id,place_id', ignoreDuplicates: true }
              )
        if (error) throw error
      } catch {
        restantes.push(op)
      }
    }
    savePending(restantes)
    return restantes.length === 0
  }, [savePending, userId])

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    await flush()
    const { data, error } = await supabase.from('wishes').select('*')
    if (error) return
    setWishes(data)
  }, [flush, userId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    writeJSON(CACHE_KEY, wishes)
  }, [wishes])

  // O desejo de um aparece na hora no celular do outro.
  useEffect(() => {
    if (!supabase || !userId) return
    const canal = supabase
      .channel('wishes-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wishes' },
        () => load()
      )
      .subscribe()
    return () => supabase.removeChannel(canal)
  }, [userId, load])

  useEffect(() => {
    if (!userId) return
    const onOnline = () => load()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [userId, load])

  const ids = useMemo(
    () => new Set(wishes.map((w) => w.place_id)),
    [wishes]
  )

  const remove = useCallback(
    async (placeId) => {
      setWishes((prev) => prev.filter((w) => w.place_id !== placeId))
      savePending([
        ...pendingRef.current.filter((op) => op.placeId !== placeId),
        { type: 'delete', placeId },
      ])
      await flush()
    },
    [flush, savePending]
  )

  const add = useCallback(
    async (placeId) => {
      setWishes((prev) =>
        prev.some((w) => w.place_id === placeId)
          ? prev
          : [
              ...prev,
              {
                id: crypto.randomUUID(),
                place_id: placeId,
                created_by: userId,
              },
            ]
      )
      savePending([
        ...pendingRef.current.filter((op) => op.placeId !== placeId),
        { type: 'upsert', placeId },
      ])
      await flush()
    },
    [flush, savePending, userId]
  )

  const toggle = useCallback(
    (placeId) => (ids.has(placeId) ? remove(placeId) : add(placeId)),
    [ids, add, remove]
  )

  return useMemo(
    () => ({
      ids,
      total: ids.size,
      has: (placeId) => ids.has(placeId),
      toggle,
      remove,
    }),
    [ids, toggle, remove]
  )
}
