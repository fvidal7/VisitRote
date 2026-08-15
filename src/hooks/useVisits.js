import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'

const CACHE_KEY = 'visitrote:cache'
const PENDING_KEY = 'visitrote:pending'
const LEGACY_KEY = 'visitrote:visits' // etapa 1, antes do Supabase

function byDateDesc(a, b) {
  return b.visited_on.localeCompare(a.visited_on)
}

export function todayLocal() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

/**
 * Visitas sincronizadas com o Supabase, com espelho local para
 * aguentar sinal ruim: a tela responde na hora e o que não subiu
 * fica numa fila que é reenviada na próxima chance.
 */
export function useVisits(session) {
  const userId = session?.user?.id
  const [visits, setVisits] = useState(() => readJSON(CACHE_KEY, []))
  const [sync, setSync] = useState('carregando')

  const pendingRef = useRef(readJSON(PENDING_KEY, []))
  const [pendingCount, setPendingCount] = useState(pendingRef.current.length)

  const savePending = useCallback((next) => {
    pendingRef.current = next
    writeJSON(PENDING_KEY, next)
    setPendingCount(next.length)
  }, [])

  const enqueue = useCallback(
    (op) => savePending([...pendingRef.current, op]),
    [savePending]
  )

  // Reenvia o que ficou para trás. Devolve true se a fila esvaziou.
  const flush = useCallback(async () => {
    if (!supabase || pendingRef.current.length === 0) return true

    const remaining = []
    for (const op of pendingRef.current) {
      try {
        const { error } =
          op.type === 'delete'
            ? await supabase.from('visits').delete().eq('id', op.id)
            : await supabase.from('visits').upsert(op.row)
        if (error) throw error
      } catch {
        remaining.push(op)
      }
    }
    savePending(remaining)
    return remaining.length === 0
  }, [savePending])

  const load = useCallback(async () => {
    if (!supabase || !userId) return

    const drained = await flush()
    const { data, error } = await supabase
      .from('visits')
      .select('*')
      .order('visited_on', { ascending: false })

    if (error) {
      setSync('offline')
      return
    }

    setVisits(data)
    setSync(drained ? 'sincronizado' : 'pendente')
  }, [flush, userId])

  // Traz o que foi marcado na etapa 1 (localStorage) para o banco.
  const importLegacy = useCallback(() => {
    const legacy = readJSON(LEGACY_KEY, null)
    if (!legacy || typeof legacy !== 'object') return

    const rows = Object.entries(legacy).map(([placeId, entry]) => ({
      id: crypto.randomUUID(),
      place_id: placeId,
      visited_on: String(entry?.date ?? new Date().toISOString()).slice(0, 10),
      note: null,
      created_by: userId,
    }))

    localStorage.removeItem(LEGACY_KEY)
    if (rows.length === 0) return

    setVisits((prev) => [...rows, ...prev].sort(byDateDesc))
    savePending([
      ...pendingRef.current,
      ...rows.map((row) => ({ type: 'upsert', row })),
    ])
  }, [savePending, userId])

  useEffect(() => {
    if (!userId) return
    importLegacy()
    load()
  }, [userId, importLegacy, load])

  // Espelho local sempre atualizado.
  useEffect(() => {
    writeJSON(CACHE_KEY, visits)
  }, [visits])

  // O check de um aparece na hora no celular do outro.
  useEffect(() => {
    if (!supabase || !userId) return
    const channel = supabase
      .channel('visits-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'visits' },
        () => load()
      )
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [userId, load])

  // Voltou o sinal: reenvia a fila.
  useEffect(() => {
    if (!userId) return
    const onOnline = () => load()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [userId, load])

  const addVisit = useCallback(
    async (placeId, { visitedOn, note }) => {
      const row = {
        id: crypto.randomUUID(),
        place_id: placeId,
        visited_on: visitedOn || todayLocal(),
        note: note?.trim() || null,
        created_by: userId,
      }
      setVisits((prev) => [row, ...prev].sort(byDateDesc))
      enqueue({ type: 'upsert', row })
      if (await flush()) setSync('sincronizado')
      else setSync('pendente')
    },
    [enqueue, flush, userId]
  )

  const updateVisit = useCallback(
    async (id, { visitedOn, note }) => {
      const atual = visits.find((v) => v.id === id)
      if (!atual) return

      const row = {
        ...atual,
        visited_on: visitedOn || atual.visited_on,
        note: note?.trim() || null,
      }
      setVisits((prev) => prev.map((v) => (v.id === id ? row : v)).sort(byDateDesc))
      enqueue({ type: 'upsert', row })
      if (await flush()) setSync('sincronizado')
      else setSync('pendente')
    },
    [visits, enqueue, flush]
  )

  const removeVisit = useCallback(
    async (id) => {
      setVisits((prev) => prev.filter((v) => v.id !== id))
      enqueue({ type: 'delete', id })
      if (await flush()) setSync('sincronizado')
      else setSync('pendente')
    },
    [enqueue, flush]
  )

  const byPlace = useMemo(() => {
    const map = {}
    for (const v of visits) (map[v.place_id] ??= []).push(v)
    return map
  }, [visits])

  return {
    visits,
    byPlace,
    sync,
    pendingCount,
    addVisit,
    updateVisit,
    removeVisit,
    refresh: load,
  }
}
