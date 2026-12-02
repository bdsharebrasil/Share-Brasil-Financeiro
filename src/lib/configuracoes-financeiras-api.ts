import { API_BASE } from './api';
import { connectionError, httpErrorFromResponse } from './errors';
import { supabase } from './supabase';

export type ConfiguracaoFinanceira = {
  id: string;
  [key: string]: string | number | boolean | null | undefined;
};

export type ConfiguracoesFinanceiras = {
  fornecedores: ConfiguracaoFinanceira[];
  contas_bancarias: ConfiguracaoFinanceira[];
  categorias_share: ConfiguracaoFinanceira[];
  categorias_cliente: ConfiguracaoFinanceira[];
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) throw new Error('sessao_nao_encontrada');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${data.session.access_token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'omit' });
  } catch (error) {
    throw connectionError(error, `Configurações financeiras ${path}`);
  }
  if (!response.ok) throw await httpErrorFromResponse(response, `Configurações financeiras ${path}`);
  return await response.json() as T;
}

export function buscarConfiguracoesFinanceiras() { return request<ConfiguracoesFinanceiras>('/api/financeiro/configuracoes'); }
export function salvarConfiguracao(tipo: string, dados: Record<string, unknown>) { return request<{ item: ConfiguracaoFinanceira }>(`/api/financeiro/configuracoes/${tipo}`, { method: 'POST', body: JSON.stringify(dados) }); }
export function excluirConfiguracao(tipo: string, id: string) { return request<{ ok: boolean }>(`/api/financeiro/configuracoes/${tipo}/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
