/**
 * Indicadores financeiros por categoria econômica dos lançamentos atribuídos.
 *
 * Ticket médio = soma do custo rateado / número de lançamentos distintos
 * com parte positiva no período, e NÃO número de pernas ou litros de voo.
 * A mesma fonte é usada no balanço da tela e no PDF.
 */
export type LancamentoDespesaAtribuida = {
  id: string;
  categoria: string;
  suaParteCentavos: number;
};

export type IndicadorDespesa = {
  totalCentavos: number;
  quantidade: number;
  ticketMedioCentavos: number | null;
};

export type IndicadoresViagemCombustivel = {
  viagens: IndicadorDespesa;
  combustivel: IndicadorDespesa;
};

type GrupoDespesa = keyof IndicadoresViagemCombustivel;

const normalizarCategoria = (nome: string) =>
  String(nome ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

const categoriasViagem = new Set([
  "DESPESAS DE VIAGEM", "DESPESA DE VIAGEM", "RELATORIO DE VIAGEM",
]);
const categoriasCombustivel = new Set([
  "COMBUSTIVEIS", "COMBUSTIVEL", "ABASTECIMENTO", "ABASTECIMENTOS",
]);

export function categoriaIndicadorDespesa(nome: string): GrupoDespesa | null {
  const categoria = normalizarCategoria(nome);
  if (categoriasViagem.has(categoria)) return "viagens";
  if (categoriasCombustivel.has(categoria)) return "combustivel";
  return null;
}

export function calcularIndicadoresViagemCombustivel(
  lancamentos: readonly LancamentoDespesaAtribuida[],
): IndicadoresViagemCombustivel {
  const totais: Record<GrupoDespesa, number> = { viagens: 0, combustivel: 0 };
  const ids: Record<GrupoDespesa, Set<string>> = {
    viagens: new Set<string>(),
    combustivel: new Set<string>(),
  };

  for (const lancamento of lancamentos) {
    const grupo = categoriaIndicadorDespesa(lancamento.categoria);
    if (!grupo) continue;
    const valor = Number(lancamento.suaParteCentavos);
    if (!Number.isFinite(valor) || valor === 0) continue;
    totais[grupo] += valor;
    if (valor > 0 && lancamento.id) ids[grupo].add(String(lancamento.id));
  }

  const resumo = (grupo: GrupoDespesa): IndicadorDespesa => {
    const quantidade = ids[grupo].size;
    const totalCentavos = Math.round(totais[grupo]);
    return {
      totalCentavos,
      quantidade,
      ticketMedioCentavos: quantidade ? Math.round(totalCentavos / quantidade) : null,
    };
  };
  return { viagens: resumo("viagens"), combustivel: resumo("combustivel") };
}

/** Estatística dos relatórios, independente do custo financeiro rateado. A média
 * inclui todos os relatórios com detalhamento válido, inclusive os sem gasto na categoria. */
export function calcularMediasCategoriasViagem(relatorios: readonly {id: string; categoriasCentavos?: Record<string, number> | null}[]) {
  const unicos = new Map(relatorios.map(r => [r.id, r]));
  const validos = [...unicos.values()].filter(r => r.categoriasCentavos != null &&
    Object.values(r.categoriasCentavos).every(v => typeof v === "number" && Number.isFinite(v)));
  const totais = new Map<string, number>();
  for (const r of validos) for (const [categoria, valor] of Object.entries(r.categoriasCentavos ?? {})) {
    totais.set(categoria, (totais.get(categoria) ?? 0) + valor);
  }
  return {
    quantidade: validos.length, semDetalhamento: unicos.size - validos.length,
    categorias: [...totais].map(([nome, totalCentavos]) => ({ nome, totalCentavos, mediaCentavos: Math.round(totalCentavos / validos.length) }))
      .sort((a,b) => b.mediaCentavos - a.mediaCentavos || a.nome.localeCompare(b.nome,"pt-BR")),
  };
}
