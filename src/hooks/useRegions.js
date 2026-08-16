import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'
import { PACOTE_BASE, REGIAO_BASE } from '../data/places'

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
 * As regiões do espaço, com a REGIAO_BASE na frente para quem carrega o
 * pacote embutido. Para quem não carrega (espaço novo), a lista começa
 * literalmente vazia — e é isso que a tela de boas-vindas atende.
 */
export function useRegions(session, baseRegion) {
  const userId = session?.user?.id
  const pacote = baseRegion === PACOTE_BASE
  // Dentro dos inicializadores, e não numa const acima: solto no corpo do
  // hook, o `readJSON` faria um parse de JSON a cada render.
  const [lista, setLista] = useState(() => readJSON(CACHE_KEY, null) ?? [])
  const [carregado, setCarregado] = useState(
    () => readJSON(CACHE_KEY, null) !== null
  )
  // Sem pacote não existe região de casa para abrir por padrão, então o
  // valor inicial é nulo e quem resolve é o `ativa` lá embaixo, já com a
  // lista em mãos.
  const [escolhida, setEscolhida] = useState(() => readJSON(ATIVA_KEY, null))

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    try {
      const { data, error } = await supabase.from('regions').select('*')
      if (error) return
      setLista(data)
    } finally {
      setCarregado(true)
    }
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
      ...(pacote ? [REGIAO_BASE] : []),
      ...[...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    ],
    [lista, pacote]
  )

  // Qual região está aberta é preferência do aparelho, não dado do
  // espaço: você olhando Ouro Preto no trabalho não pode arrastar o mapa
  // de quem está em casa. Por isso mora no localStorage e não no banco.
  const setAtiva = useCallback((id) => {
    setEscolhida(id)
    writeJSON(ATIVA_KEY, id)
  }, [])

  // Sem pacote, o padrão é a primeira região importada — não existe
  // "casa" para cair de volta.
  const padrao = pacote ? REGIAO_BASE.id : (todas[0]?.id ?? null)

  // A outra pessoa pode ter apagado a região que ficou aberta aqui.
  const ativa =
    escolhida === TODAS || todas.some((r) => r.id === escolhida)
      ? escolhida
      : padrao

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
      if (escolhida === id) setAtiva(padrao)
    },
    [escolhida, padrao, setAtiva]
  )

  // `null` em "todas as regiões" — é o que diz ao mapa para não voar
  // para lugar nenhum.
  const regiao = useMemo(
    () => todas.find((r) => r.id === ativa) ?? null,
    [todas, ativa]
  )

  // Onde o mapa abre quando nenhuma região está aberta. Precisa ser
  // separado de `regiao` justamente porque este não pode ser nulo — e
  // não pode ser a REGIAO_BASE, senão quem mora em Belo Horizonte e
  // deixou "todas as regiões" escolhido reabriria o app no litoral
  // fluminense.
  const centro = useMemo(
    () => regiao ?? todas[0] ?? REGIAO_BASE,
    [regiao, todas]
  )

  return useMemo(
    () => ({
      todas,
      ativa,
      regiao,
      centro,
      setAtiva,
      save,
      remove,
      pacote,
      carregado,
      // Espaço sem pacote e sem nada importado: não há mapa para mostrar
      // ainda, e é a tela de boas-vindas que entra no lugar do app.
      vazio: todas.length === 0,
      varias: todas.length > 1,
    }),
    [todas, ativa, regiao, centro, setAtiva, save, remove, pacote, carregado]
  )
}
