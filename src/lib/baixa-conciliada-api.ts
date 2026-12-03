import { API_BASE } from './api';
import { supabase } from './supabase';
import { connectionError, httpErrorFromResponse } from './errors';
export interface RateioBaixa { id: string; cotista_id?: string | null; socio_id?: string | null; valor_rateado_centavos: number; valor_pago_real_centavos: number | null; data_vencimento?: string | null; status: string; data_pagamento?: string | null; numero_nf?: string | null; numero_doc?: string | null; numero_recibo?: string | null; cotista_nome?: string | null }
export interface HistoricoPagamentoBaixa { id: string; rateio_id: string; valor_centavos: number; data_pagamento: string; comprovante_url?: string | null; forma_pagamento?: string | null; pagador_cotista_id?: string | null; pagador_holding_id?: string | null; observacoes?: string | null }
export interface ContextoBaixa { natureza: 'RECEBIMENTO_SHARE' | 'PAGAMENTO_DIRETO'; conta_id: string | null; cotista_id: string | null; lancamento: { descricao: string; aeronave_id: string }; rateios: RateioBaixa[]; pagamentos?: HistoricoPagamentoBaixa[] }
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
export const buscarContextoBaixa = (id: string) => request<ContextoBaixa>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/contexto-baixa`);
export const confirmarBaixaConciliada = (id: string, pagamento: PagamentoConciliado) => request(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/baixa-conciliada`, { pagamentos: [pagamento] });
export interface BaixaFornecedorShare {
  idempotency_key: string;
  rateio_id: string;
  valor_centavos: number;
  data_pagamento: string;
  conta_bancaria_id: string;
  forma_pagamento: string;
  comprovante_url?: string;
  observacoes?: string;
  status_reembolso: 'PENDENTE' | 'PAGO';
  data_recebimento?: string;
  conta_recebimento_id?: string;
  forma_recebimento?: string;
  comprovante_recebimento_url?: string;
}
export const confirmarBaixaFornecedorShare = (id: string, pagamento: BaixaFornecedorShare) =>
  request(`/api/financeiro/cotista/lancamentos/${encodeURIComponent(id)}/baixa-share`, pagamento);
export type TabelaBaixaFechamento = 'rateio_despesas' | 'rateio_hold';
const caminhoBaixaFechamento = (tabela: TabelaBaixaFechamento, id: string) =>
  `/api/financeiro/fechamento-cotista/baixa/${tabela}/${encodeURIComponent(id)}`;
export const buscarContextoBaixaFechamento = (tabela: TabelaBaixaFechamento, id: string) =>
  request<ContextoBaixa>(caminhoBaixaFechamento(tabela, id));
export const confirmarBaixaFechamento = (tabela: TabelaBaixaFechamento, id: string, pagamento: PagamentoConciliado) =>
  request(caminhoBaixaFechamento(tabela, id), { pagamentos: [pagamento] });
export function avisarAtualizacaoFinanceiro() {
  window.dispatchEvent(new Event('financeiro-atualizado'));
  try { localStorage.setItem('financeiro-atualizado', `${Date.now()}-${crypto.randomUUID()}`); } catch { /* Same-tab refresh still works. */ }
}

