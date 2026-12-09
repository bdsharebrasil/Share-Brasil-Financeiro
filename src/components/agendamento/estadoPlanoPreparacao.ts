import { colaboradorRequest } from "@/lib/colaborador-api";

export type EstadoPlanoPreparacao = { resumo?: { pendencias?: number; linhas?: Array<{ tipo?: string; estado?: string; cadastro_id?: string; observacao?: string; dados?: { nome_fornecedor?: string } }> }; dados?: { itens?: { plano_voo?: { estado?: string } } } };
export function planoConferidoNaPreparacao(registro?: EstadoPlanoPreparacao | null) {
  return registro?.dados?.itens?.plano_voo?.estado === "CONCLUIDO";
}
export function buscarEstadoPlanoPreparacao(id: string) {
  return colaboradorRequest<EstadoPlanoPreparacao>(`/api/interno/agendamento/${encodeURIComponent(id)}/preparacao`);
}
