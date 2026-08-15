import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { BUCKET, caminhoDaFoto, comprimir } from '../lib/photos'

const VALIDADE = 60 * 60 // 1h de URL assinada
const RENOVA_EM = 50 * 60 * 1000 // renova antes de vencer

/**
 * Fotos das visitas. O arquivo vai para o Storage (bucket privado) e
 * só o caminho vai para a tabela — quem exibe pede uma URL assinada,
 * então nada fica acessível por link solto.
 *
 * Sem fila offline aqui de propósito: guardar imagem em localStorage
 * estoura a cota rapidinho. Falhou o upload, a foto continua no
 * celular e é só tentar de novo.
 */
export function usePhotos(session, coupleId) {
  const userId = session?.user?.id
  const [photos, setPhotos] = useState([])
  const [urls, setUrls] = useState({})
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState(null)
  const photosRef = useRef(photos)
  photosRef.current = photos

  const assinar = useCallback(async (linhas) => {
    if (!supabase || linhas.length === 0) {
      setUrls({})
      return
    }
    const { data } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(
        linhas.map((p) => p.path),
        VALIDADE
      )
    if (!data) return
    setUrls(
      Object.fromEntries(
        data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])
      )
    )
  }, [])

  const load = useCallback(async () => {
    if (!supabase || !userId) return
    const { data, error: err } = await supabase
      .from('visit_photos')
      .select('*')
      .order('created_at', { ascending: true })

    if (err) return
    setPhotos(data)
    await assinar(data)
  }, [userId, assinar])

  useEffect(() => {
    load()
  }, [load])

  // A foto que um sobe aparece na hora no celular do outro.
  useEffect(() => {
    if (!supabase || !userId) return
    const canal = supabase
      .channel('photos-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'visit_photos' },
        () => load()
      )
      .subscribe()
    return () => supabase.removeChannel(canal)
  }, [userId, load])

  // URL assinada vence em 1h; com o app aberto o dia todo as
  // miniaturas quebrariam sem isso.
  useEffect(() => {
    if (!userId) return
    const t = setInterval(() => assinar(photosRef.current), RENOVA_EM)
    return () => clearInterval(t)
  }, [userId, assinar])

  const addPhotos = useCallback(
    async (visitId, files) => {
      if (!supabase || !coupleId || files.length === 0) return
      setError(null)
      setUploading((n) => n + files.length)

      for (const file of files) {
        try {
          const comprimida = await comprimir(file)
          const path = caminhoDaFoto(coupleId, visitId)

          const { error: upErr } = await supabase.storage
            .from(BUCKET)
            .upload(path, comprimida, {
              contentType: comprimida.type || 'image/jpeg',
            })
          if (upErr) throw upErr

          const { error: dbErr } = await supabase.from('visit_photos').insert({
            visit_id: visitId,
            path,
            bytes: comprimida.size,
            created_by: userId,
          })
          // Linha não entrou: tira o arquivo para não virar lixo órfão.
          if (dbErr) {
            await supabase.storage.from(BUCKET).remove([path])
            throw dbErr
          }
        } catch (e) {
          setError(
            /network|fetch|load failed/i.test(e?.message ?? '')
              ? 'Sem conexão para enviar a foto. Tente de novo com sinal.'
              : 'Não consegui enviar a foto. Tente de novo.'
          )
        } finally {
          setUploading((n) => n - 1)
        }
      }

      await load()
    },
    [coupleId, userId, load]
  )

  const removePhoto = useCallback(
    async (photo) => {
      if (!supabase) return
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
      await supabase.from('visit_photos').delete().eq('id', photo.id)
      await supabase.storage.from(BUCKET).remove([photo.path])
    },
    []
  )

  // Chamado quando a visita inteira é apagada: a linha some por
  // cascade, mas o arquivo no Storage ficaria para trás.
  const removeForVisit = useCallback(async (visitId) => {
    if (!supabase) return
    const alvos = photosRef.current.filter((p) => p.visit_id === visitId)
    if (alvos.length === 0) return
    setPhotos((prev) => prev.filter((p) => p.visit_id !== visitId))
    await supabase.storage.from(BUCKET).remove(alvos.map((p) => p.path))
  }, [])

  const byVisit = useMemo(() => {
    const map = {}
    for (const p of photos) (map[p.visit_id] ??= []).push(p)
    return map
  }, [photos])

  const dismissError = useCallback(() => setError(null), [])

  return useMemo(
    () => ({
      byVisit,
      urls,
      uploading,
      error,
      total: photos.length,
      addPhotos,
      removePhoto,
      removeForVisit,
      dismissError,
    }),
    [
      byVisit,
      urls,
      uploading,
      error,
      photos.length,
      addPhotos,
      removePhoto,
      removeForVisit,
      dismissError,
    ]
  )
}
