import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { categoria } from '../data/places'
import { comoAlvo } from '../hooks/useRegions'
import {
  AREA_MAXIMA_KM2,
  buscarPontos,
  buscarRegioes,
  marcarExistentes,
  zoomDaRegiao,
} from '../lib/descobrir'
import { plural } from '../lib/format'
import { baixar, planejar } from '../lib/tiles'
import { useVoz } from '../lib/voz'

/**
 * Trazer uma região nova para o mapa, em três passos: achar a região,
 * escolher o que entra, e (opcional) baixar o mapa dela para a viagem.
 *
 * O passo do meio é o que justifica a tela existir. Importar tudo
 * automático encheria o mapa de "mirante" de beira de estrada e faria o
 * "12 de 46" virar mentira; deixar tudo desmarcado daria 23 toques e
 * ninguém faria. Por isso quem tem sinal de ser conhecido já chega
 * marcado, e o casal só confere.
 */
export default function RegionSheet({
  regiao: existente,
  regioes,
  places,
  onClose,
}) {
  const dizer = useVoz()
  const [passo, setPasso] = useState(existente ? 'lista' : 'busca')
  const [termo, setTermo] = useState('')
  const [achados, setAchados] = useState(null)
  const [alvo, setAlvo] = useState(existente ? comoAlvo(existente) : null)
  const [candidatos, setCandidatos] = useState(existente?.candidatos ?? [])
  const [total, setTotal] = useState(existente?.candidatos?.length ?? 0)
  const [marcados, setMarcados] = useState(() => new Set())
  const [filtro, setFiltro] = useState('todos')
  const [ocupado, setOcupado] = useState(null)
  const [erro, setErro] = useState(null)
  const [importados, setImportados] = useState(0)
  const [baixados, setBaixados] = useState(null)

  const pararRef = useRef(false)
  useEffect(() => () => {
    pararRef.current = true
  }, [])

  // 120 candidatos contra ~50 lugares é distância demais para refazer a
  // cada toque num checkbox.
  const comStatus = useMemo(
    () => marcarExistentes(candidatos, places.all),
    [candidatos, places.all]
  )
  const novos = comStatus.filter((c) => !c.jaTem)
  const categorias = [...new Set(comStatus.map((c) => c.category))]
  const lista =
    filtro === 'todos'
      ? comStatus
      : comStatus.filter((c) => c.category === filtro)

  // O "marcar todos" age no que está à vista, e não nos 120: com o filtro
  // em Praia, marcar as praias é o gesto que se quer — marcar tudo às
  // cegas é justamente o que esta tela existe para evitar. Lugar que já
  // está no mapa fica de fora, o mesmo que o checkbox desligado já diz.
  const selecionaveis = lista.filter((c) => !c.jaTem)
  const todosMarcados =
    selecionaveis.length > 0 && selecionaveis.every((c) => marcados.has(c.ref))

  const carregarPontos = useCallback(
    async (regiao) => {
      setOcupado('pontos')
      setErro(null)
      try {
        const { candidatos: achou, achados: quantos } = await buscarPontos(regiao)
        setCandidatos(achou)
        setTotal(quantos)
        // Pré-marcar só o que ainda não está no mapa.
        const jaTem = new Set(
          marcarExistentes(achou, places.all)
            .filter((c) => c.jaTem)
            .map((c) => c.ref)
        )
        setMarcados(
          new Set(
            achou.filter((c) => c.escolhido && !jaTem.has(c.ref)).map((c) => c.ref)
          )
        )
      } catch (e) {
        setErro(e.message)
      } finally {
        setOcupado(null)
      }
    },
    [places.all]
  )

  // Região existente sem lista guardada (importada antes de a lista ser
  // guardada, ou salva sem candidatos): busca sozinha ao abrir.
  const jaBuscou = useRef(false)
  useEffect(() => {
    if (existente && candidatos.length === 0 && !jaBuscou.current) {
      jaBuscou.current = true
      carregarPontos(comoAlvo(existente))
    }
  }, [existente, candidatos.length, carregarPontos])

  async function procurar(e) {
    e.preventDefault()
    if (!termo.trim()) return
    setOcupado('regiao')
    setErro(null)
    try {
      setAchados(await buscarRegioes(termo.trim()))
    } catch (err) {
      setErro(err.message)
    } finally {
      setOcupado(null)
    }
  }

  function escolher(achado) {
    setAlvo(achado)
    setPasso('lista')
    carregarPontos(achado)
  }

  function alternar(ref) {
    setMarcados((prev) => {
      const proximo = new Set(prev)
      if (proximo.has(ref)) proximo.delete(ref)
      else proximo.add(ref)
      return proximo
    })
  }

  function alternarTodos() {
    setMarcados((prev) => {
      const proximo = new Set(prev)
      // Mexe só no que está filtrado: o que foi marcado em outra
      // categoria segue marcado, senão trocar de filtro apagaria escolha
      // já feita — e o rodapé conta o total das duas.
      for (const c of selecionaveis) {
        if (todosMarcados) proximo.delete(c.ref)
        else proximo.add(c.ref)
      }
      return proximo
    })
  }

  async function importar() {
    const escolhidos = novos.filter((c) => marcados.has(c.ref))
    if (escolhidos.length === 0) return

    setOcupado('importando')
    setErro(null)
    try {
      const id = await regioes.save({
        id: alvo.id,
        nome: alvo.nome,
        lat: alvo.lat,
        lng: alvo.lng,
        zoom: zoomDaRegiao(alvo),
        minLat: alvo.minLat,
        minLng: alvo.minLng,
        maxLat: alvo.maxLat,
        maxLng: alvo.maxLng,
        areaOsm: alvo.areaOsm,
        // Guardamos a lista inteira, inclusive o que não foi escolhido:
        // é o que deixa "o que mais tem por aqui?" funcionar no meio da
        // viagem, sem internet e sem refazer a consulta.
        candidatos,
      })
      await places.importar(escolhidos, id)
      regioes.setAtiva(id)
      setImportados(escolhidos.length)
      setPasso('pronto')
    } catch (err) {
      setErro(err.message)
    } finally {
      setOcupado(null)
    }
  }

  const plano = alvo?.minLat != null ? planejar(alvo) : null

  async function baixarMapa() {
    if (!plano) return
    setBaixados(0)
    await baixar(plano.urls, setBaixados, () => pararRef.current)
  }

  // ── Busca da região ───────────────────────────────────────────────

  if (passo === 'busca') {
    return (
      <div className="region-sheet">
        <div className="sheet-grip" />
        <div className="region-head">
          <h3>Nova região</h3>
          <button className="sheet-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={procurar} className="region-busca">
          <input
            type="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder={dizer(
              'Que região você quer no mapa?',
              'Que região vocês querem no mapa?'
            )}
            autoFocus
          />
          <button type="submit" className="primary" disabled={ocupado !== null}>
            {ocupado === 'regiao' ? '…' : 'Buscar'}
          </button>
        </form>

        {erro && <p className="hint warn">{erro}</p>}

        {achados?.length === 0 && (
          <p className="empty">Não achei nenhuma região com esse nome.</p>
        )}

        <ul className="region-achados">
          {(achados ?? []).map((a) => {
            const grande = a.area > AREA_MAXIMA_KM2
            return (
              <li key={a.fonte}>
                <button disabled={grande} onClick={() => escolher(a)}>
                  <strong>{a.nome}</strong>
                  <span>{a.detalhe}</span>
                  {grande && (
                    <span className="warn">
                      região grande demais — tente uma cidade
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        <p className="region-creditos">
          Regiões e pontos vêm do OpenStreetMap; as descrições, da
          Wikipédia.
        </p>
      </div>
    )
  }

  // ── Depois de importar ────────────────────────────────────────────

  if (passo === 'pronto') {
    return (
      <div className="region-sheet">
        <div className="sheet-grip" />
        <div className="region-head">
          <h3>Pronto 🎉</h3>
          <button className="sheet-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="region-ok">
          {plural(importados, 'lugar adicionado', 'lugares adicionados')} em{' '}
          <strong>{alvo.nome}</strong>.
        </p>

        <p className="hint">
          Na viagem sem sinal os lugares aparecem, mas os quadradinhos do
          mapa não — a não ser que você baixe agora, ainda no wi-fi.
        </p>

        {baixados === null ? (
          <button className="wide-btn" onClick={baixarMapa} disabled={!plano}>
            📥 Baixar o mapa desta região ({plano?.total ?? 0} peças)
          </button>
        ) : (
          <>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${Math.round((baixados / plano.total) * 100)}%` }}
              />
            </div>
            <p className="hint">
              {baixados >= plano.total
                ? 'Mapa guardado no aparelho 💚'
                : `${baixados} de ${plano.total}…`}
            </p>
          </>
        )}

        <button className="wide-btn primary" onClick={onClose}>
          Fechar
        </button>
      </div>
    )
  }

  // ── Curadoria ─────────────────────────────────────────────────────

  return (
    <div className="region-sheet">
      {/* Grudado no topo porque a folha inteira rola: numa cidade com 120
          achados, o filtro de categoria saía da tela no primeiro deslize e
          só voltava rolando tudo de volta — existia sem servir para nada.
          O ✕ vem junto, senão fechar exigiria a mesma volta. */}
      <div className="cand-topo">
        <div className="sheet-grip" />
        <div className="region-head">
          <h3>{alvo?.nome}</h3>
          <button className="sheet-x" onClick={onClose}>
            ✕
          </button>
        </div>

        {candidatos.length > 0 && (
          <>
            <div className="chips">
              <button
                className={filtro === 'todos' ? 'chip active' : 'chip'}
                onClick={() => setFiltro('todos')}
              >
                Todos
              </button>
              {categorias.map((key) => {
                const cat = categoria(key)
                return (
                  <button
                    key={key}
                    className={filtro === key ? 'chip active' : 'chip'}
                    onClick={() => setFiltro(key)}
                  >
                    {cat.emoji} {cat.label}
                  </button>
                )
              })}
            </div>

            <div className="cand-acoes">
              <span className="hint">
                {filtro !== 'todos'
                  ? `${lista.length} de ${candidatos.length}`
                  : total > candidatos.length
                    ? `${total} achados · mostrando os ${candidatos.length} mais conhecidos`
                    : plural(candidatos.length, 'achado', 'achados')}
              </span>
              <button
                onClick={alternarTodos}
                disabled={selecionaveis.length === 0}
              >
                {todosMarcados ? 'Desmarcar todos' : 'Marcar todos'}
              </button>
            </div>
          </>
        )}
      </div>

      {ocupado === 'pontos' && (
        <p className="hint">
          Procurando o que tem por lá… uma cidade histórica inteira pode
          levar até um minuto.
        </p>
      )}
      {/* Quem falha aqui é serviço de fora, e quase sempre por um minuto
          só. Sem este botão, tentar de novo significava fechar a tela e
          refazer a busca da região inteira. */}
      {erro && (
        <div className="region-erro">
          <p className="hint warn">{erro}</p>
          {ocupado === null && alvo && (
            <button onClick={() => carregarPontos(alvo)}>
              Tentar de novo
            </button>
          )}
        </div>
      )}

      {ocupado !== 'pontos' && candidatos.length === 0 && !erro && (
        <p className="empty">
          Não achamos pontos catalogados aqui.
          <br />
          Dá para marcar no mapa mesmo assim, com o <strong>+ Novo lugar</strong>.
        </p>
      )}

      {candidatos.length > 0 && (
        <>
          <ul className="cand-list">
            {lista.map((c) => {
              const cat = categoria(c.category)
              const notavel = Boolean(c.wiki || c.temWikidata)
              return (
                <li key={c.ref} className={c.jaTem ? 'cand ja' : 'cand'}>
                  <label>
                    <input
                      type="checkbox"
                      checked={marcados.has(c.ref)}
                      disabled={c.jaTem}
                      onChange={() => alternar(c.ref)}
                    />
                    <span
                      className="cand-dot"
                      style={{ background: cat.color }}
                    >
                      {cat.emoji}
                    </span>
                    <span className="cand-info">
                      <strong>{c.name}</strong>
                      <span className="cand-sub">
                        {c.jaTem ? (
                          'já está no mapa'
                        ) : (
                          <>
                            {notavel && (
                              <em className="cand-star">⭐ conhecido</em>
                            )}
                            {c.description ?? (notavel ? '' : 'sem descrição')}
                          </>
                        )}
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>

          <div className="cand-footer">
            <span>{plural(marcados.size, 'selecionado', 'selecionados')}</span>
            <button
              className="primary"
              disabled={marcados.size === 0 || ocupado !== null}
              onClick={importar}
            >
              {ocupado === 'importando' ? 'Importando…' : 'Importar'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
