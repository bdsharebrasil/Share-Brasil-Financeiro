import type { DiarioLancamento } from "@/lib/colaborador-api";

export const decimal = (value: number | string | null | undefined, digits = 1) => Number(value || 0).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const duration = (value: number | string | null | undefined) => {
  const totalMinutes = Math.max(0, Math.round(Number(value || 0) * 60));
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
};
export const date = (value?: string | null) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";
export const dataCurta = (value?: string | null) => value ? `${value.slice(8, 10)}/${value.slice(5, 7)}` : "—";
export const time = (value?: string | null) => value ? value.slice(0, 5) : "—";
export const tabelaDiarioStorageKey = (usuarioId: string) => `share-brasil:diario-bordo:tabela:${usuarioId}`;
export const nomeDestinoDiario = (entry: DiarioLancamento) => {
  if (entry.natureza_voo === "TR - Traslado" || entry.natureza_voo === "VT - Voo Teste") return entry.natureza_voo;
  return entry.voo_emprestado ? (entry.socio_tomador_nome || entry.cliente_tomador_nome || entry.socio_nome || entry.cliente_nome || "Não informado") : (entry.socio_nome || entry.cliente_nome || "Não informado");
};

export type Aba = "todos" | "resumo" | "emprestimos" | "discrepancias";
export type PreferenciasTabelaDiario = { aba?: Aba; ascending?: boolean; modoCelula?: "ttotal" | "tvoo"; flightSearch?: string; expandidos?: string[] };
