import { carregarArquivoColaborador, colaboradorRequest } from '@/lib/colaborador-api'
import type { HoleriteLido } from './holerite-parser'

export type TipoPagamentoFolha = 'SALARIO' | 'FERIAS' | 'DECIMO_TERCEIRO' | 'RESCISAO' | 'ADIANTAMENTO' | 'OUTRO'
export type StatusPagamentoFolha = 'PENDENTE' | 'AGUARDANDO_APROVACAO' | 'APROVADO' | 'AGENDADO' | 'PAGO' | 'REJEITADO' | 'CANCELADO'
export type RotuloPagamento = 'SALARIO' | 'BENEFICIO' | 'HORAS_VOO' | 'EXTRA' | 'FERIAS' | '13_P1' | '13_P2' | 'RESCISAO' | 'ADIANTAMENTO'

export type PagamentoFolha = {
  id: string
  user_id: string
  folha_id: string | null
  tipo_pagamento: TipoPagamentoFolha
  rotulo: RotuloPagamento | null
  competencia_ano: number | null
  competencia_mes: number | null
  valor_centavos: number
  data_prevista: string
  data_pagamento: string | null
  status: StatusPagamentoFolha
  comprovante_url: string | null
  holerite_url: string | null
  conta_pagamento_id: string | null
  observacoes: string | null
  idempotency_key?: string | null
  lancamento_rh_id?: string | null
  holerite_dados_json?: string | null
}

export type ItemPagamentoPayload = {
  rotulo: RotuloPagamento
  tipo_pagamento: TipoPagamentoFolha
  valor_centavos: number
}

export type RegistrarPagamentoPayload = {
  user_id: string
  empresa_id?: string
  ano: number
  mes: number
  /** Efetiva se PAGO; compatibilidade com clientes antigos usa a prevista enquanto pendente. */
  data_pagamento: string | null
  data_prevista?: string | null
  conta_pagamento_id: string | null
  observacoes: string | null
  comprovante_url: string | null
  holerite_url: string | null
  itens: ItemPagamentoPayload[]
  idempotency_key: string
  status_pagamento?: 'PENDENTE' | 'PAGO'
  holerite_dados?: HoleriteLido | null
}

export type EmpresaFolha = { id: string; nome: string; cnpj: string | null }

export function buscarPagamentosFolha(ano: number, mes: number, empresaId?: string) {
  const query = new URLSearchParams({ ano: String(ano), mes: String(mes) })
  if (empresaId) query.set('empresa_id', empresaId)
  return colaboradorRequest<{ pagamentos: PagamentoFolha[]; pode_marcar_pago?: boolean; empresas: EmpresaFolha[]; empresa_id: string | null }>(`/api/financeiro/pagamentos-folha?${query}`)
}

export function registrarPagamentoFolha(payload: RegistrarPagamentoPayload) {
  return colaboradorRequest<{ ok: boolean; pagamentos: PagamentoFolha[] }>(
    '/api/financeiro/pagamentos-folha',
    { method: 'POST', body: JSON.stringify(payload) },
  )
}

export function excluirPagamentosFolhaColaborador(userId: string, ano: number, mes: number, empresaId?: string) {
  const query = new URLSearchParams({ user_id: userId, ano: String(ano), mes: String(mes) })
  if (empresaId) query.set('empresa_id', empresaId)
  return colaboradorRequest<{ ok: boolean }>(`/api/financeiro/pagamentos-folha?${query}`, { method: 'DELETE' })
}

export function enviarAnexoPagamentoFolha(
  arquivo: File,
  tipo: 'holerite' | 'comprovante',
  userId: string,
  ano: number,
  mes: number,
  empresaId?: string,
) {
  const body = new FormData()
  body.append('arquivo', arquivo, arquivo.name)
  body.append('tipo', tipo)
  body.append('user_id', userId)
  body.append('ano', String(ano))
  body.append('mes', String(mes))
  if (empresaId) body.append('empresa_id', empresaId)
  return colaboradorRequest<{ url: string }>('/api/financeiro/pagamentos-folha/anexos', { method: 'POST', body })
}

export function carregarAnexoPagamentoFolha(url: string) {
  return carregarArquivoColaborador(url)
}

export function lerHoleriteArquivo(arquivo: File, userId: string, empresaId?: string) {
  const body = new FormData()
  body.append('arquivo', arquivo, arquivo.name)
  body.append('user_id', userId)
  if (empresaId) body.append('empresa_id', empresaId)
  return colaboradorRequest<{ leitura: HoleriteLido }>('/api/financeiro/pagamentos-folha/ler-holerite', { method: 'POST', body })
}


