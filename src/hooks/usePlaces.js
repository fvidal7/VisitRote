import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'
import { PLACES, baseCity } from '../data/places'

const CACHE_KEY = 'visitrote:lugares'
const PENDING_KEY = 'visitrote:lugares-pendentes'

// Os 46 do código não têm `origem`; os do casal ganham 'nosso'. É esse
// campo que libera editar e apagar — nos originais não mexemos.
const ehNosso = (place) => place?.origem === 'nosso'

/**
 * A coleção de lugares que o app inteiro enxerga: os 46 versionados em
 * código mais os que o casal cadastrou. Quem consome (mapa, lista,
 * troféus, perfil) lê daqui em vez de importar PLACES direto — senão o
 * "de 46" nunca deixaria de ser fixo.
 */
export function usePlaces(session) {
  const userId = session?.user?.id
  const [custom, setCustom] = useState(() => readJSON(CACHE_KEY, []))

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
            ? await supabase.from('places').delete().eq('id', op.id)
            : await supabase.from('places').upsert(op.row)
        if (error) throw error
      } catch {
        restantes.push(op)
      }
    }
    savePending(restantes)
    return restantes.length === 0
  }, [savePending])

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    await flush()
    const { data, error } = await supabase.from('places').select('*')
    if (error) return
    setCustom(data.map((row) => ({ ...row, origem: 'nosso' })))
  }, [flush, userId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    writeJSON(CACHE_KEY, custom)
  }, [custom])

  // O lugar que um cadastra aparece na hora no celular do outro.
  useEffect(() => {
    if (!supabase || !userId) return
    const canal = supabase
      .channel('places-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'places' },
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

  const save = useCallback(
    async (dados) => {
      // O id sai do cliente para a visita conseguir apontar para o
      // lugar mesmo antes de ele chegar ao banco.
      const row = {
        id: dados.id ?? crypto.randomUUID(),
        name: dados.name.trim(),
        city: dados.city.trim(),
        category: dados.category,
        lat: dados.lat,
        lng: dados.lng,
        description: dados.description?.trim() || null,
        created_by: userId,
      }

      setCustom((prev) => {
        const place = { ...row, origem: 'nosso' }
        return prev.some((p) => p.id === row.id)
          ? prev.map((p) => (p.id === row.id ? { ...p, ...place } : p))
          : [...prev, place]
      })

      savePending([
        ...pendingRef.current.filter((op) => op.row?.id !== row.id),
        { type: 'upsert', row },
      ])
      await flush()
      return row.id
    },
    [flush, savePending, userId]
  )

  const remove = useCallback(
    async (id) => {
      setCustom((prev) => prev.filter((p) => p.id !== id))
      savePending([
        ...pendingRef.current.filter(
          (op) => op.id !== id && op.row?.id !== id
        ),
        { type: 'delete', id },
      ])
      await flush()
    },
    [flush, savePending]
  )

  const all = useMemo(() => [...PLACES, ...custom], [custom])

  const byId = useMemo(
    () => Object.fromEntries(all.map((p) => [p.id, p])),
    [all]
  )

  const cities = useMemo(
    () =>
      [...new Set(all.map((p) => baseCity(p.city)))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
    [all]
  )

  return useMemo(
    () => ({
      all,
      byId,
      cities,
      counts: { mapa: PLACES.length, nossos: custom.length },
      ehNosso,
      save,
      remove,
    }),
    [all, byId, cities, custom.length, save, remove]
  )
}
