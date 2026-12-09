import { colaboradorRequest } from "@/lib/colaborador-api";

export type CorEtapaChecklist = "verde" | "azul" | "laranja" | "amarelo";
type ItemEstado = { estado?: string; observacao?: string };

export type EstadoPlanoPreparacao = { resumo?: { pendencias?: number; linhas?: Array<{ tipo?: string; estado?: string; cadastro_id?: string; observacao?: string; dados?: { nome_fornecedor?: string } }> }; dados?: { itens?: Record<string, ItemEstado> } };

function corItemEtapa(item: ItemEstado | undefined): CorEtapaChecklist {
  const estado = item?.estado;
  if (!estado) return "amarelo";
  if (estado === "CONCLUIDO") return "verde";
  if (estado === "NAO_APLICAVEL" || item?.observacao?.trim()) return "azul";
  if (estado === "EM_ANDAMENTO" || estado === "PENDENTE") return "laranja";
  return "amarelo";
}

export function corEtapaChecklist(itens: Array<ItemEstado | undefined>): CorEtapaChecklist {
  const cores = itens.map(corItemEtapa);
  if (cores.every((cor) => cor === "amarelo")) return "amarelo";
  if (cores.every((cor) => cor === "verde")) return "verde";
  if (cores.includes("laranja") || cores.includes("amarelo")) return "laranja";
  return "azul";
}
export function planoConferidoNaPreparacao(registro?: EstadoPlanoPreparacao | null) {
  return registro?.dados?.itens?.plano_voo?.estado === "CONCLUIDO";
}
export function buscarEstadoPlanoPreparacao(id: string) {
  return colaboradorRequest<EstadoPlanoPreparacao>(`/api/interno/agendamento/${encodeURIComponent(id)}/preparacao`);
}
