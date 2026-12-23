import { API_BASE } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import type { FormularioIcao } from '@/lib/tipos'
import { buscarPerfilColaborador } from '@/lib/colaborador-api'

const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export type StatusCredencialPln = { cadastrado: boolean; usuarioMascarado: string | null; atualizadoEm: string | null; origem: 'worker_secret'; integracaoConfigurada: boolean; envioHabilitado: boolean; motivoIndisponibilidade: string | null }
export type ResultadoValidacaoPln = {
  status: 'SUCCESS' | 'WARNING' | 'INVALID'; warnings: Array<string | { message?: string; field?: string }>; notificationMessages: string[]
  showComplianceModal: boolean; currentField18: string | null; draftId: string | null; submitButtonEnabled: boolean; payloadHash?: string; textoIcao?: string
  erros?: Array<{ campo: keyof FormularioIcao; mensagem: string }>
}
export type ResultadoEnvioPln = { messageId: string; notificationMessages: string[] }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    const fieldErrors = Array.isArray(data?.erros) ? data.erros.map((item: any) => `${String(item.campo ?? 'campo')}: ${String(item.mensagem ?? 'inválido')}`).join(' · ') : ''
    const messages: Record<string, string> = {
      envio_pln_desabilitado: 'O envio ao PLN está desabilitado no Worker.',
      SIGMA_ENDPOINTS_TODO: 'Endpoint SIGMA não configurado.',
      SIGMA_EXIGE_2FA_OU_CAPTCHA: 'O SIGMA exige autenticação interativa (2FA/CAPTCHA). A automação foi interrompida.',
      SIGMA_CREDENCIAIS_DO_WORKER_NAO_CONFIGURADAS: 'As credenciais globais do SIGMA ainda não foram configuradas no Worker.',
      SIGMA_CREDENCIAIS_INVALIDAS: 'O SIGMA recusou as credenciais configuradas no Worker.',
      validacao_ausente_expirada_ou_formulario_alterado: 'Valide novamente: o formulário foi alterado ou a validação expirou.',
      plano_ja_enviado: `Este plano já foi enviado. Protocolo existente: ${String(data?.messageId ?? 'indisponível')}.`,
      rate_limit_indisponivel: 'O limitador de solicitações está temporariamente indisponível.',
      formulario_invalido: `Revise os campos ICAO: ${fieldErrors}`,
      PERFIL_ASSINATURA_INCOMPLETO: 'Complete nome, CANAC e telefone no seu perfil para assinar o plano.',
    }
    const detailText = typeof data?.detalhe === 'string' && data.detalhe ? data.detalhe : data?.resposta ? JSON.stringify(data.resposta) : ''
    const detail = detailText ? ` — ${detailText}` : ''
    const sigmaStatus = typeof data?.sigmaStatus === 'number' ? ` (HTTP SIGMA ${data.sigmaStatus})` : ''
    throw new Error(`${messages[code] ?? `Falha no PLN (${code}).`}${sigmaStatus}${detail}`)
  }
  return data as T
}

export const buscarStatusCredenciaisPln = () => request<StatusCredencialPln>('/pln/credenciais')
export const conectarAoPln = () => request<{ conectado: boolean }>('/pln/conectar', { method: 'POST' })
export const validarNoPln = async (formulario: FormularioIcao, awareDcerta: boolean) => {
  const { perfil } = await buscarPerfilColaborador()
  const identidade = { filledBy: perfil?.nome_completo?.trim(), anacCode: perfil?.canac?.trim(), phoneNumber: perfil?.telefone?.trim() }
  return request<ResultadoValidacaoPln>('/pln/validar', { method: 'POST', body: JSON.stringify({ formulario, identidade, confirmacoes: { awareDcerta } }) })
}
export const enviarAoPln = (formulario: FormularioIcao, payloadHash: string, awareDcerta: boolean) => request<ResultadoEnvioPln>('/pln/enviar', { method: 'POST', body: JSON.stringify({ formulario, payloadHash, confirmacoes: { awareDcerta, revisadoPeloPiloto: true } }) })
