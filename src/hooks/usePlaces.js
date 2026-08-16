import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'
import { PLACES, REGIAO_BASE, baseCity, regiaoDe } from '../data/places'
import { TODAS } from './useRegions'

const CACHE_KEY = 'visitrote:lugares'
const PENDING_KEY = 'visitrote:lugares-pendentes'

// Os 46 do código não têm `origem`; os do casal ganham 'nosso'. É esse
// campo que libera editar e apagar — nos originais não mexemos.
const ehNosso = (place) => place?.origem === 'nosso'

const nomesDeCidade = (lugares) =>
  [...new Set(lugares.map((p) => baseCity(p.city)))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  )

/**
 * A coleção de lugares que o app inteiro enxerga: os 46 versionados em
 * código mais os que o casal cadastrou. Quem consome (mapa, lista,
 * conquistas, perfil) lê daqui em vez de importar PLACES direto — senão o
 * "de 46" nunca deixaria de ser fixo.
 *
 * `all` é sempre tudo (o diário precisa achar o lugar de qualquer visita,
 * de qualquer região); `daRegiao` é o recorte da região aberta, e é ele
 * que alimenta mapa, lista e conquistas.
 */
export function usePlaces(session, regioes) {
  const userId = session?.user?.id
  const { ativa, todas: regioesTodas, pacote } = regioes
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
  const recarga = useRef(null)
  useEffect(() => {
    if (!supabase || !userId) return
    const canal = supabase
      .channel('places-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'places' },
        () => {
          // Importar uma região manda 23 lugares de uma vez, e o realtime
          // avisa um por um. Sem a espera seriam 23 recargas seguidas.
          clearTimeout(recarga.current)
          recarga.current = setTimeout(load, 400)
        }
      )
      .subscribe()
    return () => {
      clearTimeout(recarga.current)
      supabase.removeChannel(canal)
    }
  }, [userId, load])

  useEffect(() => {
    if (!userId) return
    const onOnline = () => load()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [userId, load])

  const save = useCallback(
    async (dados) => {
      // Cadastrar com uma região aberta guarda o lugar nela. Em "todas as
      // regiões" não dá para adivinhar qual é, então fica sem — que é o
      // mesmo que dizer "região de casa".
      const regiao =
        dados.region_id ??
        (ativa === TODAS || ativa === REGIAO_BASE.id ? null : ativa)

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
        // Só mandamos a coluna quando ela tem o que dizer. Duas razões:
        // o app continua salvando em banco que ainda não rodou a parte
        // nova do schema.sql, e corrigir um lugar de Ouro Preto estando
        // em "todas as regiões" não o arrasta para a região de casa (o
        // upsert só mexe nas colunas que chegam).
        ...(regiao ? { region_id: regiao } : {}),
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
    [ativa, flush, savePending, userId]
  )

  // A importação de uma região chega em bloco: um insert só, sem passar
  // pela fila de offline (os dados acabaram de vir da rede, então não há
  // cenário de "salvar agora e subir depois").
  const importar = useCallback(
    async (escolhidos, regionId) => {
      if (!supabase) throw new Error('Sem conexão com o servidor.')

      const linhas = escolhidos.map((c) => ({
        id: crypto.randomUUID(),
        name: c.name,
        city: c.city,
        category: c.category,
        lat: c.lat,
        lng: c.lng,
        description: c.description ?? null,
        source: 'osm',
        source_ref: c.ref,
        region_id: regionId,
        created_by: userId,
      }))

      setCustom((prev) => [
        ...prev,
        ...linhas.map((l) => ({ ...l, origem: 'nosso' })),
      ])

      const { error } = await supabase.from('places').insert(linhas)
      if (error) {
        // Desfaz o otimismo: senão o mapa passaria a mostrar lugar que
        // não existe em banco nenhum.
        const ids = new Set(linhas.map((l) => l.id))
        setCustom((prev) => prev.filter((p) => !ids.has(p.id)))
        throw new Error('Não consegui salvar os lugares importados.')
      }

      return linhas.length
    },
    [userId]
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

  // Os 46 do código entram só para quem carrega o pacote embutido. Sem
  // essa condição, todo espaço novo nasceria com as praias de Rio das
  // Ostras no mapa e no "de 46" das conquistas.
  const all = useMemo(
    () => (pacote ? [...PLACES, ...custom] : custom),
    [custom, pacote]
  )

  const byId = useMemo(
    () => Object.fromEntries(all.map((p) => [p.id, p])),
    [all]
  )

  const daRegiao = useMemo(
    () =>
      ativa === TODAS ? all : all.filter((p) => regiaoDe(p) === ativa),
    [all, ativa]
  )

  const cities = useMemo(() => nomesDeCidade(daRegiao), [daRegiao])

  // Só serve ao filtro do Explorar quando está em "todas as regiões":
  // uma lista chapada de 30 cidades de regiões diferentes não se navega.
  const cityGroups = useMemo(
    () =>
      regioesTodas
        .map((r) => ({
          id: r.id,
          nome: r.nome,
          cities: nomesDeCidade(all.filter((p) => regiaoDe(p) === r.id)),
        }))
        .filter((g) => g.cities.length > 0),
    [all, regioesTodas]
  )

  const counts = useMemo(
    () => ({
      mapa: daRegiao.filter((p) => !ehNosso(p)).length,
      nossos: daRegiao.filter(ehNosso).length,
    }),
    [daRegiao]
  )

  return useMemo(
    () => ({
      all,
      byId,
      daRegiao,
      cities,
      cityGroups,
      counts,
      // O selo "nosso" só quer dizer alguma coisa onde há lugar do mapa
      // para contrastar. Numa região importada — ou num espaço sem
      // pacote, onde tudo é importado — ele apareceria em todos os pinos
      // e não separaria nada: marcar tudo é o mesmo que não marcar.
      distingueNossos: counts.mapa > 0,
      ehNosso,
      save,
      remove,
      importar,
    }),
    [all, byId, daRegiao, cities, cityGroups, counts, save, remove, importar]
  )
}
