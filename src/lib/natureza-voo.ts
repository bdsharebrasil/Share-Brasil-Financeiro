export const NATUREZA_TRASLADO_MANUTENCAO = "TR - Traslado (manutenção)";
export const NATUREZA_TESTE_MANUTENCAO = "VT - Voo Teste (manutenção)";

const naturezasRateioIgual = new Set(["TR - TRASLADO", "VT - VOO TESTE"]);
const naturezasRateioPorUso = new Set([
  "TR - TRASLADO (MANUTENCAO)",
  "VT - VOO TESTE (MANUTENCAO)",
]);

const normalizar = (valor: string | null | undefined) =>
  (valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();

export function naturezaVooCompartilhada(natureza: string | null | undefined) {
  const normalizada = normalizar(natureza);
  return naturezasRateioIgual.has(normalizada) || naturezasRateioPorUso.has(normalizada);
}

export function naturezaVooProporcionalUso(natureza: string | null | undefined) {
  return naturezasRateioPorUso.has(normalizar(natureza));
}