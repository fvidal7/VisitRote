import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readJSON, writeJSON } from '../lib/storage'
import { PACOTE_BASE } from '../data/places'

const CACHE_KEY = 'visitrote:membros'

// O cache gravado antes de o pacote existir não tem a chave `baseRegion`.
// Lê-la como ausente daria "espaço sem pacote", e quem já usa o app
// abriria na tela de primeiro acesso, sem os 47 lugares, até a rede
// responder — sem rede, ficaria assim. Mesma regra da coluna que pode não
// existir no banco: ausência é o comportamento de antes.
function doCache() {
  const c = readJSON(CACHE_KEY, null)
  if (!c) return null
  return {
    ...c,
    baseRegion: 'baseRegion' in c ? c.baseRegion : PACOTE_BASE,
  }
}

/**
 * Quem é o espaço e quem são as pessoas dele. O RLS já limita o select
 * ao próprio espaço. Fica em cache para o diário continuar mostrando
 * "marcado por Fulano" mesmo sem sinal.
 *
 * `carregado` existe para a tela de boas-vindas não piscar: sem ele,
 * quem tem regiões veria por um instante o "importe sua primeira
 * região" enquanto a resposta não chega.
 */
export function useMembers(session) {
  const userId = session?.user?.id
  // Dentro dos inicializadores, e não numa const acima: solto no corpo do
  // hook, o `readJSON` faria um parse de JSON a cada render.
  const [data, setData] = useState(
    () =>
      doCache() ?? {
        couple: null,
        coupleId: null,
        members: [],
        baseRegion: null,
      }
  )
  const [carregado, setCarregado] = useState(() => doCache() !== null)

  useEffect(() => {
    if (!supabase || !userId) return
    let vivo = true

    ;(async () => {
      try {
        const [{ data: members }, { data: couples }] = await Promise.all([
          supabase.from('members').select('user_id, nome, couple_id'),
          // `*` e não a lista de colunas: em banco que ainda não rodou a
          // seção 14 do schema, pedir `base_region` pelo nome derrubaria
          // o select inteiro e o espaço ficaria sem nome nenhum.
          supabase.from('couples').select('*'),
        ])
        if (!vivo || !members) return

        const casal = couples?.[0]
        const next = {
          couple: casal?.nome ?? null,
          // O caminho das fotos no Storage começa por ele.
          coupleId: casal?.id ?? members[0]?.couple_id ?? null,
          members,
          // Coluna ausente é banco antigo, de quando o pacote valia para
          // todo mundo — manter o comportamento de antes. Coluna presente
          // e nula é espaço novo, que começa vazio de propósito.
          baseRegion: casal
            ? 'base_region' in casal
              ? casal.base_region
              : PACOTE_BASE
            : null,
        }
        setData(next)
        writeJSON(CACHE_KEY, next)
      } finally {
        // Também no erro: sem isso, uma falha de rede no primeiro acesso
        // deixaria o app preso em "Carregando…" para sempre.
        if (vivo) setCarregado(true)
      }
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
    baseRegion: data.baseRegion ?? null,
    carregado,
    nameOf,
  }
}
