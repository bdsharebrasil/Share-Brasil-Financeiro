import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { userFacingMessage } from '@/lib/errors'

export type TipoMensagemPln = 'APROVACAO' | 'REJEICAO' | 'AVISO' | 'VALIDACAO' | 'ENVIO' | 'OUTRO'

export type MensagemPln = {
  id: string
  tipo: TipoMensagemPln
  titulo: string
  texto: string
  payload_hash: string | null
  message_id: string | null
  plano_id: string | null
  status: 'NAO_LIDA' | 'LIDA'
  lida_em: string | null
  created_at: string
}

export type DlaGerada = {
  id: string
  plano_id: string | null
  mensagem_id: string | null
  payload_hash: string | null
  protocolo: string | null
  texto_dla: string
  status: 'RASCUNHO' | 'GERADA' | 'ENVIADA'
  motivo: string | null
  created_at: string
  updated_at: string
}

export type HistoricoPlnItem = {
  id: string
  payload_hash: string
  status: string
  message_id: string | null
  timestamp: string
  tipo: string
  resposta: unknown
}

const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

async function plnRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || !session?.access_token) throw new Error('Sessão Share Brasil não encontrada ou expirada.')
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${session.access_token}`)
  if (publishableKey) headers.set('apikey', publishableKey)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  let response: Response
  try { response = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'omit', cache: 'no-store' }) }
  catch { throw new Error('Não foi possível conectar ao Worker do PLN.') }
  const data = await response.json().catch(() => null) as Record<string, unknown> | null
  if (!response.ok) {
    const code = typeof data?.erro === 'string' ? data.erro : `HTTP_${response.status}`
    const messages: Record<string, string> = {
      mensagem_nao_encontrada: 'Mensagem não encontrada.',
      dla_requer_plano_aprovado: 'A DLA só pode ser criada a partir de uma mensagem de plano aprovado ou de envio confirmado.',
      plano_original_nao_encontrado: 'Não foi localizado o plano original desta mensagem. Abra o plano aprovado e tente novamente.',
      plano_nao_autorizado: 'Este plano pertence a outro usuário.',
    }
    throw new Error(messages[code] ?? `Falha no PLN (${code}).`)
  }
  return data as T
}

export const buscarMensagensPln = () => plnRequest<{ mensagens: MensagemPln[]; naoLidas: number }>('/pln/mensagens')
export const marcarMensagemLida = (id: string) => plnRequest<{ ok: boolean }>(`/pln/mensagens/${encodeURIComponent(id)}/ler`, { method: 'POST' })
export const gerarDla = (id: string, motivo?: string) =>
  plnRequest<{ dla: { id: string; texto_dla: string; status: string; protocolo: string | null; criado_em: string } }>(`/pln/mensagens/${encodeURIComponent(id)}/dla`, {
    method: 'POST',
    body: JSON.stringify({ motivo: motivo ?? '' }),
  })
export const buscarDlas = () => plnRequest<{ dlas: DlaGerada[] }>('/pln/dlas')
export const buscarHistoricoPln = () => plnRequest<{ historico: HistoricoPlnItem[] }>('/pln/historico-detalhado')

const INTERVALO_ATUALIZACAO_MS = 30_000

export function usePlnMensagens(ativo: boolean) {
  const [mensagens, setMensagens] = useState<MensagemPln[]>([])
  const [dlas, setDlas] = useState<DlaGerada[]>([])
  const [historico, setHistorico] = useState<HistoricoPlnItem[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [naoLidas, setNaoLidas] = useState(0)
  const emCurso = useRef(false)

  const carregar = useCallback(async () => {
    if (emCurso.current) return
    emCurso.current = true
    setCarregando(true)
    setErro(null)
    try {
      const [respMensagens, respDlas, respHistorico] = await Promise.all([buscarMensagensPln(), buscarDlas(), buscarHistoricoPln()])
      setMensagens(respMensagens.mensagens ?? [])
      setNaoLidas(respMensagens.naoLidas ?? 0)
      setDlas(respDlas.dlas ?? [])
      setHistorico(respHistorico.historico ?? [])
    } catch (e) {
      setErro(userFacingMessage(e, 'Não foi possível carregar as mensagens do PLN.'))
    } finally {
      emCurso.current = false
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    if (!ativo) return
    void carregar()
    const timer = window.setInterval(() => { void carregar() }, INTERVALO_ATUALIZACAO_MS)
    return () => window.clearInterval(timer)
  }, [ativo, carregar])

  const marcarLida = useCallback(async (id: string) => {
    setMensagens((atual) => atual.map((item) => (item.id === id ? { ...item, status: 'LIDA' as const } : item)))
    setNaoLidas((total) => Math.max(0, total - 1))
    try { await marcarMensagemLida(id) }
    catch { void carregar() }
  }, [carregar])

  const criarDla = useCallback(async (mensagemId: string, motivo?: string) => {
    const resposta = await gerarDla(mensagemId, motivo)
    await carregar()
    return resposta.dla
  }, [carregar])

  return { mensagens, dlas, historico, carregando, erro, naoLidas, carregar, marcarLida, criarDla }
}
