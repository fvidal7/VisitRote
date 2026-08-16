import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'
import { REGIAO_BASE } from '../data/places'

const CACHE_KEY = 'visitrote:regioes'
const ATIVA_KEY = 'visitrote:regiao-ativa'

export const TODAS = 'todas'

// A moldura da região no formato que a busca e o download de tiles usam.
// Null para a região de casa, que não veio de importação nenhuma.
export const moldura = (r) =>
  r?.min_lat == null
    ? null
    : {
        minLat: r.min_lat,
        minLng: r.min_lng,
        maxLat: r.max_lat,
        maxLng: r.max_lng,
      }

// A região existente no formato que `buscarPontos` espera, para o
// "buscar mais" repetir a busca do mesmo jeito que a primeira.
export const comoAlvo = (r) => ({
  id: r.id,
  nome: r.nome,
  lat: r.lat,
  lng: r.lng,
  areaOsm: r.area_osm ?? null,
  ...moldura(r),
})

/**
 * As regiões do casal, com a REGIAO_BASE sempre na frente. Enquanto só
 * existir ela, o app inteiro se comporta como antes — nenhum seletor
 * aparece, nada muda de lugar.
 *
 * Etapa 8 acrescenta aqui o `save`/`remove`; por ora a tabela só é lida,
 * porque ainda não há tela que crie região.
 */
export function useRegions(session) {
  const userId = session?.user?.id
  const [lista, setLista] = useState(() => readJSON(CACHE_KEY, []))
  const [escolhida, setEscolhida] = useState(() =>
    readJSON(ATIVA_KEY, REGIAO_BASE.id)
  )

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    const { data, error } = await supabase.from('regions').select('*')
    if (error) return
    setLista(data)
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    writeJSON(CACHE_KEY, lista)
  }, [lista])

  // A região que um cadastra aparece na hora no celular do outro.
  useEffect(() => {
    if (!supabase || !userId) return
    const canal = supabase
      .channel('regions-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'regions' },
        () => load()
      )
      .subscribe()
    return () => supabase.removeChannel(canal)
  }, [userId, load])

  const todas = useMemo(
    () => [
      REGIAO_BASE,
      ...[...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    ],
    [lista]
  )

  // Qual região está aberta é preferência do aparelho, não dado do
  // casal: você olhando Ouro Preto no trabalho não pode arrastar o mapa
  // de quem está em casa. Por isso mora no localStorage e não no banco.
  const setAtiva = useCallback((id) => {
    setEscolhida(id)
    writeJSON(ATIVA_KEY, id)
  }, [])

  // A outra pessoa pode ter apagado a região que ficou aberta aqui.
  const ativa =
    escolhida === TODAS || todas.some((r) => r.id === escolhida)
      ? escolhida
      : REGIAO_BASE.id

  // Sem fila de offline, ao contrário dos lugares e das visitas: criar
  // região exige internet de qualquer jeito (os pontos acabaram de vir
  // da rede), então guardar a intenção para depois não faria sentido.
  const save = useCallback(
    async (dados) => {
      if (!supabase) throw new Error('Sem conexão com o servidor.')
      const row = {
        id: dados.id ?? crypto.randomUUID(),
        nome: dados.nome.trim(),
        lat: dados.lat,
        lng: dados.lng,
        zoom: dados.zoom,
        min_lat: dados.minLat,
        min_lng: dados.minLng,
        max_lat: dados.maxLat,
        max_lng: dados.maxLng,
        area_osm: dados.areaOsm ?? null,
        candidatos: dados.candidatos ?? null,
        importado_em: new Date().toISOString(),
        created_by: userId,
      }

      const { error } = await supabase.from('regions').upsert(row)
      if (error) throw new Error('Não consegui salvar a região.')

      setLista((prev) =>
        prev.some((r) => r.id === row.id)
          ? prev.map((r) => (r.id === row.id ? { ...r, ...row } : r))
          : [...prev, row]
      )
      return row.id
    },
    [userId]
  )

  const remove = useCallback(
    async (id) => {
      if (!supabase) throw new Error('Sem conexão com o servidor.')
      const { error } = await supabase.from('regions').delete().eq('id', id)
      if (error) throw new Error('Não consegui remover a região.')

      setLista((prev) => prev.filter((r) => r.id !== id))
      if (escolhida === id) setAtiva(REGIAO_BASE.id)
    },
    [escolhida, setAtiva]
  )

  // `null` em "todas as regiões" — é o que diz ao mapa para não voar
  // para lugar nenhum.
  const regiao = useMemo(
    () => todas.find((r) => r.id === ativa) ?? null,
    [todas, ativa]
  )

  return useMemo(
    () => ({
      todas,
      ativa,
      regiao,
      setAtiva,
      save,
      remove,
      varias: todas.length > 1,
    }),
    [todas, ativa, regiao, setAtiva, save, remove]
  )
}
