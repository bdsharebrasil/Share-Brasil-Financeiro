import type { Lancamento } from "@/components/financeiro-share/tipos";
import type { MovimentoHoldingPendente, RateioCaixaHolding } from "@/lib/financeiro-share-api";

export type FiltroCaixaHolding = "todos" | "banco" | "banco-entradas" | "despesas" | "socios" | "pendentes";
export type FiltroFluxoHolding = "todos" | "entradas" | "saidas";
export type ModoData = "emissao" | "vencimento" | "pagamento" | "ambas";

export type LinhaCaixaHolding = {
  movimento: MovimentoHoldingPendente;
  legado: boolean;
  entrada: boolean;
  aporte: boolean;
  pagoDireto: boolean;
  efetivado: boolean;
  cancelado: boolean;
  valorBancoCentavos: number;
  valorDiretoCentavos: number;
  situacao: "Recebido" | "Pago" | "Cancelado" | "Atrasado" | "Em aberto";
};

export const ROTULO_DATA: Record<ModoData, string> = {
  emissao: "Emissão",
  vencimento: "Vencimento",
  pagamento: "Pagamento",
  ambas: "Emissão + Vencimento",
};

const FLUXOS_ENTRADA = new Set(["ENTRADA", "RECEITA", "APORTE", "ESTORNO", "REEMBOLSO", "ENTRADA REEMBOLSO"]);
const STATUS_EFETIVADOS = new Set(["PAGO", "RECEBIDO", "REEMBOLSADO", "ENTRADA", "APORTE_MENSAL", "RENDIMENTO_BANCARIO"]);
const normalizar = (valor: string | null | undefined) => (valor ?? "").trim().toUpperCase();

export function movimentoEhEntradaHolding(fluxo: string | null | undefined) {
  return FLUXOS_ENTRADA.has(normalizar(fluxo).replace(/_/g, " "));
}

function adaptarLegado(lancamento: Lancamento): MovimentoHoldingPendente {
  return {
    id: lancamento.id,
    holding_id: null,
    holding_nome: null,
    socio_id: null,
    socio_nome: lancamento.cotistaNome || lancamento.cotista || null,
    aeronave_id: lancamento.aeronaveId ?? null,
    aeronave: null,
    descricao: lancamento.descricao,
    categoria_nome: lancamento.categoria || null,
    fornecedor_nome: lancamento.fornecedor || null,
    fluxo: lancamento.fluxoOriginal || lancamento.fluxo,
    status: lancamento.status,
    valor_centavos: lancamento.valorCentavos,
    rateado_centavos: 0,
    pago_centavos: 0,
    data_emissao: lancamento.data || lancamento.criadoEm || null,
    data_vencimento: lancamento.prazo || null,
    data_pagamento: lancamento.dataPagamento ?? lancamento.dataRecebimento,
    conta_bancaria_id: lancamento.contaBancariaId,
    conta_bancaria_nome: lancamento.contaBancaria,
    comprovante_url: lancamento.comprovanteUrl,
    pago_diretamente: lancamento.pagoDiretamente,
    numero_doc: lancamento.numeroDoc || lancamento.documento,
    url_doc: lancamento.url_doc || lancamento.documentoUrl,
    numero_nf: lancamento.numeroNf,
    url_nf: lancamento.url_nf,
    numero_recibo: lancamento.numeroRecibo,
    url_recibo: lancamento.url_recibo,
    numero_demonstrativo: lancamento.numeroDemonstrativo,
    url_demonstrativo: lancamento.url_demonstrativo,
    url_boleto: lancamento.url_boleto,
  };
}

export function montarExtratoHolding(movimentos: MovimentoHoldingPendente[], legados: Lancamento[], hoje: string): LinhaCaixaHolding[] {
  const ids = new Set(movimentos.map(({ id }) => id));
  const fontes = [
    ...movimentos.map((movimento) => ({ movimento, legado: false })),
    ...legados.filter(({ id }) => !ids.has(id)).map((item) => ({ movimento: adaptarLegado(item), legado: true })),
  ];
  return fontes.map(({ movimento, legado }) => {
    const fluxo = normalizar(movimento.fluxo).replace(/_/g, " ");
    const status = normalizar(movimento.status).replace(/[\s-]+/g, "_");
    const tipoConta = normalizar(movimento.conta_tipo_caixa);
    const entrada = movimentoEhEntradaHolding(fluxo);
    const pagoDireto = !entrada && Number(movimento.pago_diretamente) === 1;
    const cancelado = status === "CANCELADO";
    const efetivado = STATUS_EFETIVADOS.has(status);
    const pertenceAoBancoHolding = !tipoConta || ["HOLDING", "HOLD"].includes(tipoConta) || Boolean(movimento.receita_share_lancamento_id);
    const valorEfetivado = efetivado ? movimento.valor_centavos : 0;
    const valorBancoCentavos = legado || cancelado ? 0 : movimento.pago_banco_holding_centavos
      ?? (pertenceAoBancoHolding && !pagoDireto ? valorEfetivado : 0);
    const valorDiretoCentavos = legado || entrada || cancelado ? 0 : movimento.pago_direto_centavos
      ?? (pagoDireto ? valorEfetivado : 0);
    const atrasado = ["ATRASADO", "EM_ATRASO"].includes(status)
      || Boolean(movimento.data_vencimento && movimento.data_vencimento.slice(0, 10) < hoje);
    return {
      movimento,
      legado,
      entrada,
      aporte: fluxo === "APORTE" || status === "APORTE_MENSAL",
      pagoDireto,
      efetivado,
      cancelado,
      valorBancoCentavos,
      valorDiretoCentavos,
      situacao: cancelado ? "Cancelado" : efetivado ? (entrada ? "Recebido" : "Pago") : atrasado ? "Atrasado" : "Em aberto",
    };
  });
}

export function resumirCaixaHolding(linhas: LinhaCaixaHolding[]) {
  let aportes = 0;
  let entradas = 0;
  let despesasBanco = 0;
  let pagamentosSocios = 0;
  for (const linha of linhas) {
    if (linha.entrada) entradas += linha.valorBancoCentavos;
    else despesasBanco += linha.valorBancoCentavos;
    if (linha.aporte) aportes += linha.valorBancoCentavos;
    pagamentosSocios += linha.valorDiretoCentavos;
  }
  return { saldoBanco: entradas - despesasBanco, aportes, entradas, despesasBanco, pagamentosSocios };
}

export type ResumoSocioHolding = {
  chave: string;
  nome: string;
  aportesPeriodo: number;
  saidasPeriodo: number;
  aportesAcumulado: number;
  saidasAcumulado: number;
};

type ParcelaSocio = { chave: string; nome: string; centavos: number };

function parcelasDaSaida(linha: LinhaCaixaHolding, rateios: RateioCaixaHolding[] | undefined): ParcelaSocio[] {
  const m = linha.movimento;
  const socioDoLancamento = [{ chave: m.socio_id || m.socio_nome || "", nome: m.socio_nome || "", centavos: linha.valorBancoCentavos }];
  const linhasBanco = (rateios ?? []).filter((rateio) => rateio.socio_id && Number(rateio.pago_diretamente) !== 1);
  const base = linhasBanco.reduce((total, rateio) => total + rateio.valor_rateado_centavos, 0);
  if (!linhasBanco.length || base <= 0) return socioDoLancamento;
  let restante = linha.valorBancoCentavos;
  return linhasBanco.map((rateio, indice) => {
    const centavos = indice === linhasBanco.length - 1
      ? restante
      : Math.floor(linha.valorBancoCentavos * rateio.valor_rateado_centavos / base);
    restante -= centavos;
    return { chave: rateio.socio_id, nome: rateio.socio_nome || "", centavos };
  });
}

export function resumirSociosHolding(
  linhas: LinhaCaixaHolding[],
  rateiosPorMovimento: Map<string, RateioCaixaHolding[]>,
  modoData: ModoData,
  noPeriodo: (data: string) => boolean,
  ate: string | null,
): ResumoSocioHolding[] {
  const resumos = new Map<string, ResumoSocioHolding>();
  const obter = ({ chave, nome }: ParcelaSocio) => {
    const existente = resumos.get(chave) ?? { chave, nome, aportesPeriodo: 0, saidasPeriodo: 0, aportesAcumulado: 0, saidasAcumulado: 0 };
    resumos.set(chave, existente);
    return existente;
  };

  for (const linha of linhas) {
    if (linha.valorBancoCentavos <= 0) continue;
    const tipo = linha.aporte ? "aporte" : linha.entrada ? null : "saida";
    if (!tipo) continue;
    const data = dataDoMovimento(linha, modoData);
    if (!data) continue;
    const noPeriodoAtual = noPeriodo(data);
    const noAcumulado = !ate || data <= ate;
    if (!noPeriodoAtual && !noAcumulado) continue;

    const parcelas = tipo === "aporte"
      ? [{ chave: linha.movimento.socio_id || linha.movimento.socio_nome || "", nome: linha.movimento.socio_nome || "", centavos: linha.valorBancoCentavos }]
      : parcelasDaSaida(linha, rateiosPorMovimento.get(linha.movimento.id));

    for (const parcela of parcelas) {
      if (!parcela.centavos) continue;
      const resumo = obter(parcela);
      if (tipo === "aporte") {
        if (noPeriodoAtual) resumo.aportesPeriodo += parcela.centavos;
        if (noAcumulado) resumo.aportesAcumulado += parcela.centavos;
      } else {
        if (noPeriodoAtual) resumo.saidasPeriodo += parcela.centavos;
        if (noAcumulado) resumo.saidasAcumulado += parcela.centavos;
      }
    }
  }

  return [...resumos.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function correspondeAoDock(linha: LinhaCaixaHolding, filtro: FiltroCaixaHolding) {
  switch (filtro) {
    case "todos": return true;
    case "banco": return linha.valorBancoCentavos > 0;
    case "banco-entradas": return linha.valorBancoCentavos > 0 && linha.entrada;
    case "despesas": return linha.valorBancoCentavos > 0 && !linha.entrada;
    case "socios": return linha.valorDiretoCentavos > 0;
    case "pendentes": return !linha.entrada && !linha.efetivado && !linha.cancelado;
  }
}

export function correspondeAoFluxo(linha: LinhaCaixaHolding, filtro: FiltroFluxoHolding) {
  return filtro === "todos" || (filtro === "entradas" ? linha.entrada : !linha.entrada);
}

export function correspondeAoFiltroHolding(
  linha: LinhaCaixaHolding,
  filtro: FiltroCaixaHolding,
  filtroFluxo: FiltroFluxoHolding,
) {
  return correspondeAoDock(linha, filtro)
    && (filtro === "pendentes" || correspondeAoFluxo(linha, filtroFluxo));
}

export function datasDoMovimento(linha: LinhaCaixaHolding, modo: ModoData) {
  const movimento = linha.movimento;
  const datas = modo === "ambas"
    ? [movimento.data_emissao, movimento.data_vencimento]
    : [modo === "emissao" ? movimento.data_emissao : modo === "vencimento" ? movimento.data_vencimento : movimento.data_pagamento];
  return datas.flatMap((data) => data ? [data.slice(0, 10)] : []);
}

export function dataDoMovimento(linha: LinhaCaixaHolding, modo: ModoData) {
  return datasDoMovimento(linha, modo)[0] ?? "";
}


/** Origem do dinheiro da despesa, separada da conta que recebeu a transferência. */
export function contaDoMovimento(linha: LinhaCaixaHolding) {
  const m = linha.movimento;
  if (m.origem_pagamento) return m.origem_pagamento;
  if (!linha.entrada && (linha.pagoDireto || Number(m.pago_direto_centavos) > 0)) return "SÓCIO";
  if (!linha.entrada && !m.receita_share_lancamento_id && m.conta_tipo_caixa?.toUpperCase() === "SHARE") return "SHARE";
  return "HOLD";
}

/** Despesa dividida entre sócios (parcela menor que o total) mostra a holding, não o sócio da parcela. */
export function clienteDoMovimento(linha: LinhaCaixaHolding) {
  const m = linha.movimento;
  const rateadaEntreSocios = !linha.entrada && Number(m.rateado_centavos) > 0 && Number(m.rateado_centavos) < Number(m.valor_centavos);
  if (rateadaEntreSocios && m.holding_nome) return m.holding_nome;
  return m.socio_nome || "";
}

export function documentoDoMovimento(linha: LinhaCaixaHolding) {
  const m = linha.movimento;
  const docs = m.documentos?.length ? m.documentos : [
    {tipo:"NF",numero:m.numero_nf,url:m.url_nf},
    {tipo:"REC",numero:m.numero_recibo,url:m.url_recibo},
    {tipo:"COMANDA",numero:m.numero_comanda,url:m.comanda_url},
    {tipo:"DOC",numero:m.numero_doc,url:m.url_doc},
    {tipo:"BOLETO",numero:m.numero_boleto,url:m.url_boleto},
    {tipo:"DEMONSTRATIVO",numero:m.numero_demonstrativo,url:m.url_demonstrativo},
  ];
  return [...new Set(docs.filter(d => d.numero?.trim() || d.url?.trim())
    .map(d => [d.tipo, d.numero?.trim()].filter(Boolean).join(" ")))].join(" · ") || "—";
}
