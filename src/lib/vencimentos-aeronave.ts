export type GrupoVencimentoAeronave = "DOCUMENTOS" | "PAINEL" | "MANUTENCAO";
export type EstadoVencimentoAeronave = "VENCIDO" | "ATENCAO" | "EM_DIA" | "SEM_VENCIMENTO";

export type LinhaVencimentoAeronave = {
  id: string;
  data_vencimento?: string | null;
  data_validade?: string | null;
  dias_alerta?: number | null;
  nome?: string | null;
  descricao?: string | null;
  tipo_documento?: string | null;
};

export type ResumoVencimentosAeronave = {
  vencidos: number;
  atencao: number;
  emDia: number;
};

const DIA_MS = 86_400_000;
const statusOrdem: Record<EstadoVencimentoAeronave, number> = {
  VENCIDO: 0,
  ATENCAO: 1,
  EM_DIA: 2,
  SEM_VENCIMENTO: 3,
};

export function hojeAeronave(data = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(data);
}

function numeroDia(valor: string | null | undefined): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor ?? "").trim());
  if (!match) return null;
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const instante = Date.UTC(ano, mes - 1, dia);
  const validada = new Date(instante);
  if (validada.getUTCFullYear() !== ano || validada.getUTCMonth() !== mes - 1 || validada.getUTCDate() !== dia) return null;
  return Math.floor(instante / DIA_MS);
}

export function validadeDocumentoAeronave(documento: Pick<LinhaVencimentoAeronave, "tipo_documento" | "data_validade">): string | null {
  const tipo = String(documento.tipo_documento ?? "").trim().toLocaleLowerCase("pt-BR");
  if (tipo === "cartao_cnpj" || tipo === "cartão cnpj") return null;
  const valor = String(documento.data_validade ?? "").trim().slice(0, 10);
  return numeroDia(valor) === null ? null : valor;
}

export function diasAteVencimento(data: string | null | undefined, hoje = hojeAeronave()): number | null {
  const vencimento = numeroDia(data);
  const referencia = numeroDia(hoje);
  if (vencimento === null || referencia === null) return null;
  return vencimento - referencia;
}

export function estadoVencimentoAeronave(
  data: string | null | undefined,
  hoje = hojeAeronave(),
  diasAlerta = 30,
): EstadoVencimentoAeronave {
  const dias = diasAteVencimento(data, hoje);
  if (dias === null) return "SEM_VENCIMENTO";
  if (dias < 0) return "VENCIDO";
  const limite = Number.isFinite(Number(diasAlerta)) ? Math.max(0, Number(diasAlerta)) : 30;
  return dias <= limite ? "ATENCAO" : "EM_DIA";
}

function dataLinha(item: LinhaVencimentoAeronave): string | null {
  if (item.tipo_documento !== undefined) return validadeDocumentoAeronave(item);
  const valor = String(item.data_vencimento ?? item.data_validade ?? "").trim().slice(0, 10);
  return numeroDia(valor) === null ? null : valor;
}

function diasAlertaLinha(item: LinhaVencimentoAeronave): number {
  return Number.isFinite(Number(item.dias_alerta)) ? Math.max(0, Number(item.dias_alerta)) : 30;
}

export function ordenarPorUrgenciaAeronave<T extends LinhaVencimentoAeronave>(itens: readonly T[], hoje = hojeAeronave()): T[] {
  return [...itens].sort((a, b) => {
    const dataA = dataLinha(a);
    const dataB = dataLinha(b);
    const estadoA = estadoVencimentoAeronave(dataA, hoje, diasAlertaLinha(a));
    const estadoB = estadoVencimentoAeronave(dataB, hoje, diasAlertaLinha(b));
    const porEstado = statusOrdem[estadoA] - statusOrdem[estadoB];
    if (porEstado) return porEstado;
    const diasA = diasAteVencimento(dataA, hoje);
    const diasB = diasAteVencimento(dataB, hoje);
    if (diasA !== null && diasB !== null && diasA !== diasB) return diasA - diasB;
    const nomeA = String(a.nome ?? a.descricao ?? "").trim();
    const nomeB = String(b.nome ?? b.descricao ?? "").trim();
    return nomeA.localeCompare(nomeB, "pt-BR", { sensitivity: "base" }) || a.id.localeCompare(b.id);
  });
}

export function resumirVencimentosAeronave<T extends LinhaVencimentoAeronave>(itens: readonly T[], hoje = hojeAeronave()): ResumoVencimentosAeronave {
  const resumo: ResumoVencimentosAeronave = { vencidos: 0, atencao: 0, emDia: 0 };
  for (const item of itens) {
    const estado = estadoVencimentoAeronave(dataLinha(item), hoje, diasAlertaLinha(item));
    if (estado === "VENCIDO") resumo.vencidos += 1;
    else if (estado === "ATENCAO") resumo.atencao += 1;
    else if (estado === "EM_DIA") resumo.emDia += 1;
  }
  return resumo;
}

export function grupoDocumentoAeronave(tipoDocumento: string | null | undefined): GrupoVencimentoAeronave {
  const tipo = String(tipoDocumento ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  if (tipo === "painel") return "PAINEL";
  if (tipo === "micca" || tipo === "inspecao") return "MANUTENCAO";
  return "DOCUMENTOS";
}

export function grupoItemVencimentoAeronave(categoria: string | null | undefined): GrupoVencimentoAeronave {
  // O backend actual ainda guarda a categoria de manutenção como OUTRO.
  return String(categoria ?? "").trim().toUpperCase() === "OUTRO" ? "MANUTENCAO" : "PAINEL";
}
