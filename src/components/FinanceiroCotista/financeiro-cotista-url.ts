export type AbaFinanceiroCotista = "fechamento-balanco" | "lancamentos" | "extrato" | "portal-cliente";

export function lerEstadoFinanceiroUrl(search: string) {
  const params = new URLSearchParams(search);
  const aeronave = params.get("aeronave")?.trim() || "";
  const aba = params.get("aba")?.trim() as AbaFinanceiroCotista | null;
  const mesesValidos = (params.get("mes")?.split(",") ?? [])
    .map((mes) => mes.trim())
    .filter((mes) => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes));
  return {
    aeronave,
    aba: aba && ["fechamento-balanco", "lancamentos", "extrato", "portal-cliente"].includes(aba)
      ? aba
      : null,
    meses: [...new Set(mesesValidos)].sort(),
  };
}

export function atualizarEstadoFinanceiroUrl(search: string, estado: {
  aeronave: string;
  aba: AbaFinanceiroCotista;
  meses: string[];
}) {
  const params = new URLSearchParams(search);
  if (estado.aeronave) params.set("aeronave", estado.aeronave);
  else params.delete("aeronave");
  params.set("aba", estado.aba);
  if (estado.meses.length) params.set("mes", [...new Set(estado.meses)].sort().join(","));
  else params.delete("mes");
  return params.toString();
}
