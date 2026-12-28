import { API_BASE } from './api';
import { supabase } from './supabase';
import { connectionError, httpErrorFromResponse } from './errors';
export interface RateioBaixa { id: string; cotista_id?: string | null; socio_id?: string | null; valor_rateado_centavos: number; valor_pago_real_centavos: number | null; data_vencimento?: string | null; status: string; data_pagamento?: string | null; numero_nf?: string | null; numero_doc?: string | null; numero_recibo?: string | null; cotista_nome?: string | null; registrado_por?: string | null }
export interface HistoricoPagamentoBaixa { id: string; rateio_id: string; valor_centavos: number; data_pagamento: string; comprovante_url?: string | null; forma_pagamento?: string | null; pagador_cotista_id?: string | null; pagador_holding_id?: string | null; observacoes?: string | null }
export interface ProgramacaoPagamentoBaixa { envio_id: string; tipo: string; tipo_caixa?: string | null; pago_diretamente?: boolean; pagador_cotista_id?: string | null; pagamento_unico?: boolean; cotista_ids?: string[]; rateio_linhas?: Array<{ cotista_id?: string | null; percentual?: number | null; valor_centavos?: number | null; pago_por?: string | null }>; valor_centavos?: number | null; valor_total_centavos?: number | null }
export interface ContextoBaixa { natureza: 'RECEBIMENTO_SHARE' | 'PAGAMENTO_DIRETO'; conta_id: string | null; cotista_id: string | null; lancamento: { descricao: string; aeronave_id: string; [campo: string]: unknown }; rateios: RateioBaixa[]; pagamentos?: HistoricoPagamentoBaixa[]; programacao_pagamento?: ProgramacaoPagamentoBaixa | null }
export interface PagamentoConciliado { idempotency_key: string; tipo_pagador: 'COTISTA' | 'HOLDING'; pagador_cotista_id?: string; pagador_holding_id?: string; valor_centavos: number; data_pagamento: string; conta_bancaria_id?: string | null; forma_pagamento: string; comprovante_url?: string | null; observacoes?: string; rateios: {rateio_id: string; valor_centavos: number}[] }
async function request<T>(path: string, body?: unknown): Promise<T> {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) throw new Error('Sessão expirada. Entre novamente.');
  const headers: Record<string,string> = {Authorization: `Bearer ${session.access_token}`};
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (key) headers.apikey = key;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', credentials: 'omit' });
  } catch (cause) {
    throw connectionError(cause, `Baixa financeira ${path}`);
  }
  if (!response.ok) throw await httpErrorFromResponse(response, `Baixa financeira ${path}`);
  return await response.json() as T;
}
export type TabelaBaixaFechamento = 'rateio_despesas' | 'rateio_hold';
const caminhoBaixaFechamento = (tabela: TabelaBaixaFechamento, id: string) =>
  `/api/financeiro/fechamento-cotista/baixa/${tabela}/${encodeURIComponent(id)}`;
const caminhoBaixaCotista = (id: string, tabela: TabelaBaixaFechamento | undefined, operacao: 'contexto' | 'confirmacao') => {
  if (tabela) return caminhoBaixaFechamento(tabela, id);
  const endpoint = operacao === 'contexto' ? 'contexto-baixa' : 'baixa-conciliada';
  return `/api/financeiro/lancamentos/${encodeURIComponent(id)}/${endpoint}`;
};
export const buscarContextoBaixa = (id: string, tabela?: TabelaBaixaFechamento) =>
  request<ContextoBaixa>(caminhoBaixaCotista(id, tabela, 'contexto'));
export const confirmarBaixasCotistas = (
  id: string,
  pagamentos: PagamentoConciliado[],
  tabela?: TabelaBaixaFechamento,
) => request(caminhoBaixaCotista(id, tabela, 'confirmacao'), { pagamentos });
export const confirmarBaixaCotista = (id: string, pagamento: PagamentoConciliado, tabela?: TabelaBaixaFechamento) =>
  confirmarBaixasCotistas(id, [pagamento], tabela);
export function avisarAtualizacaoFinanceiro() {
  window.dispatchEvent(new Event('financeiro-atualizado'));
  try { localStorage.setItem('financeiro-atualizado', `${Date.now()}-${crypto.randomUUID()}`); } catch { /* Same-tab refresh still works. */ }
}
export interface ProgramacaoPagamentoBaixa { envio_id: string; tipo: string; tipo_caixa?: string | null; pago_diretamente?: boolean; pagador_cotista_id?: string | null; pagamento_unico?: boolean; cotista_ids?: string[]; rateio_linhas?: Array<{ cotista_id?: string | null; percentual?: number | null; valor_centavos?: number | null; pago_por?: string | null }>; valor_centavos?: number | null; valor_total_centavos?: number | null }
export interface ContextoBaixa { natureza: 'RECEBIMENTO_SHARE' | 'PAGAMENTO_DIRETO'; conta_id: string | null; cotista_id: string | null; lancamento: { descricao: string; aeronave_id: string; [campo: string]: unknown }; rateios: RateioBaixa[]; pagamentos?: HistoricoPagamentoBaixa[]; programacao_pagamento?: ProgramacaoPagamentoBaixa | null }
