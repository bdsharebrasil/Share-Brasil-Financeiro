import type { DashboardCotista } from "@/lib/financeiro-share-api";
import { calcularBalancoMensal } from "@/lib/balanco-cotistas";

export type FontesAcertoCotistas = DashboardCotista["balanco_fontes"];
export type BalancoAcertoCotistas = ReturnType<typeof calcularBalancoMensal>;
export type ResultadoAcertoCotistas = {
  balanco: BalancoAcertoCotistas | null;
  erro: string | null;
  fim: string | null;
};

const regexMes = /^20\d{2}-(0[1-9]|1[0-2])$/;

/**
 * Usa rateios atuais ajustados, com a competência e data de pagamento selecionadas.
 * O histórico de baixas não participa do cálculo.
 */
export function calcularAcertoContasCotistas(
  fontes: FontesAcertoCotistas,
  mesesSelecionados: string[],
): ResultadoAcertoCotistas {
  if (!fontes || fontes.versao !== 1) {
    return {
      balanco: null,
      erro: "A fonte detalhada de rateios e pagamentos não está disponível para esta aeronave.",
      fim: null,
    };
  }

  const meses = [...new Set(mesesSelecionados.filter((mes) => regexMes.test(mes)))].sort();
  if (!meses.length) {
    return { balanco: null, erro: "Selecione ao menos um mês válido para calcular o acerto.", fim: null };
  }

  const primeiroMes = meses[0];
  const ultimoMes = meses[meses.length - 1];
  const [anoInicial] = primeiroMes.split("-").map(Number);
  const [ano, mes] = ultimoMes.split("-").map(Number);
  const inicio = `${anoInicial}-${primeiroMes.slice(5)}-01`;
  const fim = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);

  try {
    const balanco = calcularBalancoMensal(
      fontes.participantes,
      fontes.rateios,
      fontes.pagamentos,
      fontes.ajustes,
      inicio,
      fim,
      meses,
    );
    return { balanco, erro: null, fim };
  } catch (error) {
    console.error("Calculating shareholder balance failed", error);
    return {
      balanco: null,
      erro: "Não foi possível calcular o balanço dos cotistas. Revise os lançamentos e tente novamente.",
      fim,
    };
  }
}

/** Todo o histórico de competências disponível até o fim do último mês escolhido.
 * A fonte do dashboard contém todos os rateios da aeronave, não apenas os meses filtrados.
 * Usa o mesmo critério de corte do backend; não soma os saldos mensais nem os históricos de baixa.
 */
export function calcularAcertoAcumuladoCotistas(
  fontes: FontesAcertoCotistas, fim: string | null,
): ResultadoAcertoCotistas {
  if (!fontes || fontes.versao !== 1 || !fim) return { balanco: null, erro: "Histórico indisponível.", fim };
  try {
    return {
      balanco: calcularBalancoMensal(fontes.participantes, fontes.rateios, fontes.pagamentos, fontes.ajustes, "2000-01-01", fim),
      erro: null, fim,
    };
  } catch (error) {
    console.error("Calculating cumulative shareholder balance failed", error);
    return { balanco: null, erro: "Não foi possível calcular o acumulado.", fim };
  }
}
