import type { Periodicidade } from "@/types/financeiro";

export type SugestaoPeriodicidadeCategoria = {
  periodicidade: Periodicidade | null;
  exigeEscolha: boolean;
};

const normalizarCategoria = (nome?: string | null) =>
  String(nome ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleUpperCase("pt-BR")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();

const PERIODICIDADES_POR_CATEGORIA: Record<string, Periodicidade> = {
  "HANGAR FIXO MENSAL": "MENSAL",
  ADM: "MENSAL",
  TRIPULANTES: "MENSAL",
  CONTABILIDADE: "MENSAL",
  SEGUROS: "ANUAL",
  ASSINATURAS: "ANUAL",
  "C M A": "ANUAL",
  CMA: "ANUAL",
  HABILITACOES: "ANUAL",
};

const CATEGORIAS_EXIGINDO_ESCOLHA = new Set([
  "MANUTENCAO AERONAVE",
  "MANUTENCAO DE AERONAVE",
]);

/** Sugestão de periodicidade para uma categoria; null significa sem sugestão automática. */
export function sugerirPeriodicidadeCategoria(nome?: string | null): SugestaoPeriodicidadeCategoria {
  const categoria = normalizarCategoria(nome);
  if (CATEGORIAS_EXIGINDO_ESCOLHA.has(categoria)) {
    return { periodicidade: null, exigeEscolha: true };
  }
  return { periodicidade: PERIODICIDADES_POR_CATEGORIA[categoria] ?? null, exigeEscolha: false };
}
