import type { AcertoCotistas, BalancoCotistas } from "./balanco-cotistas";

export type BalancoAcertoCotistas = BalancoCotistas;
export type ResultadoAcertoCotistas = {
  balanco: BalancoAcertoCotistas | null;
  acumulado: BalancoAcertoCotistas | null;
  erro: string | null;
  fim: string | null;
};

const regexMes = /^20\d{2}-(0[1-9]|1[0-2])$/;

/**
 * Entrega à tela e ao PDF o acerto calculado pelo backend, sem refazer a conta.
 * Um resultado de outros meses (painel ainda recarregando) nunca é exibido.
 */
export function lerAcertoCotistas(
  acerto: AcertoCotistas | null | undefined,
  mesesSelecionados: readonly string[],
  erroBackend?: string | null,
): ResultadoAcertoCotistas {
  const semResultado = (erro: string) => ({ balanco: null, acumulado: null, erro, fim: null });
  const meses = [...new Set(mesesSelecionados.filter((mes) => regexMes.test(mes)))].sort();
  if (!meses.length) return semResultado("Selecione ao menos um mês válido para ver o acerto.");
  if (erroBackend) return semResultado(erroBackend);
  if (!acerto || acerto.versao !== 1) {
    return semResultado("O acerto entre cotistas não está disponível para esta aeronave.");
  }
  if (acerto.meses.join() !== meses.join()) return semResultado("Atualizando o acerto dos meses selecionados.");
  return { balanco: acerto.periodo, acumulado: acerto.acumulado, erro: null, fim: acerto.fim };
}
