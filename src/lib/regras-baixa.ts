// src/lib/regras-baixa.ts
// Fonte única das regras de baixa usadas pelo dashboard, caixa Share e financeiro cotista.
export type VarianteBaixa =
  | "PAGAMENTO_DIRETO_COTISTA"
  | "HOLDING"
  | "REEMBOLSO_SHARE"
  | "DESPESA_SHARE"
  | "BLOQUEADA";

export type ItemBaixa = {
  tipo?: string | null;
  origemTipo?: string | null;
  origem_tipo?: string | null;
  fluxo?: string | null;
  caixa?: string | null;
  grupoCategoria?: string | null;
  grupo_categoria?: string | null;
  cotistaId?: string | null;
  categoria?: string | null;
  categoriaNome?: string | null;
  reembolsavel?: boolean | number | string | null;
  reembolsoShare?: unknown;
  reembolsosShare?: readonly unknown[] | null;
  naturezaBaixa?: string | null;
  temContaAReceber?: boolean | number | string | null;
  tem_conta_areceber?: boolean | number | string | null;
  contaReceberId?: string | null;
  conta_receber_id?: string | null;
  natureza?: string | null;
  status?: string | null;
  baixaDireta?: boolean | number | string | null;
  baixaShare?: boolean | number | string | null;
};

export type ContextoBaixa =
  | "DASHBOARD_FINANCEIRO"
  | "FINANCEIRO_COTISTA"
  | "CAIXA_SHARE";

const sem = (valor?: string | null) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

const flag = (valor: unknown) =>
  valor === true || valor === 1 || valor === "1" || sem(String(valor ?? "")) === "TRUE";

const GRUPOS_SO_SHARE = new Set(["DESPESAS EMPRESA", "DESPESAS PARTICULARES"]);
const GRUPOS_REEMBOLSO = new Set(["DESPESAS REEMBOLSAVEIS", "REEMBOLSOS ENTRADAS"]);
const STATUS_ABERTO = new Set([
  "EM_ABERTO", "EM ABERTO", "EM_ATRASO", "EM ATRASO", "ABERTO", "PENDENTE", "ATRASADO",
]);

function grupo(item: ItemBaixa): string {
  return sem(item.grupoCategoria ?? item.grupo_categoria);
}

function origem(item: ItemBaixa): string {
  return sem(item.tipo ?? item.origemTipo ?? item.origem_tipo).replace(/[\s-]+/g, "_");
}

export function emAberto(item: ItemBaixa): boolean {
  return STATUS_ABERTO.has(sem(item.status));
}

/** Unifica rótulos de grupos de reembolso somente para entradas no Caixa Share. */
export function normalizarGrupoReembolsoEntrada(grupoCategoria: string | null | undefined, fluxo: string | null | undefined): string {
  const grupoNormalizado = sem(grupoCategoria);
  const fluxoNormalizado = sem(fluxo).replace(/_/g, " ");
  if (fluxoNormalizado.startsWith("ENTRADA") && grupoNormalizado.includes("REEMBOLS")) {
    return "REEMBOLSO · ENTRADA";
  }
  return String(grupoCategoria ?? "").trim();
}

export function ehReembolso(item: ItemBaixa): boolean {
  const natureza = sem(item.naturezaBaixa ?? item.natureza);
  if (natureza === "RECEBIMENTO_SHARE") return true;
  if (["PAGAMENTO_DIRETO", "DESPESA_SHARE"].includes(natureza)) return false;

  const temContaAReceber = item.temContaAReceber ?? item.tem_conta_areceber;
  if (temContaAReceber != null) return flag(temContaAReceber);
  return Boolean(item.contaReceberId ?? item.conta_receber_id)
    || Boolean(item.reembolsoShare)
    || Boolean(item.reembolsosShare?.length);
}

export function ehEntradaReembolsoShare(item: ItemBaixa): boolean {
  const fluxo = sem(item.fluxo).replace(/_/g, " ");
  const caixa = sem(item.caixa);
  if (!fluxo.startsWith("ENTRADA") || (caixa && caixa !== "SHARE")) return false;
  const sinaisExplicitosDeReembolso = flag(item.reembolsavel)
    || grupo(item).includes("REEMBOLS")
    || fluxo.includes("REEMBOLSO");
  // Recibos de receita da Share são baixados diretamente, sem criar rateio.
  // RECEBIMENTO_SHARE também é usado para classificar recebíveis comuns, então
  // não pode, sozinho, transformar um RECIBO_SAIDA em reembolso.
  if (origem(item) === "RECIBO_SAIDA" && !sinaisExplicitosDeReembolso) return false;
  return sinaisExplicitosDeReembolso || ehReembolso(item);
}

function ehSaida(item: ItemBaixa): boolean {
  return sem(item.fluxo).startsWith("SAIDA");
}

function ehPagamentoDiretoDoCotista(item: ItemBaixa): boolean {
  return sem(item.caixa) === "CLIENTE"
    && ehSaida(item)
    && Boolean(item.cotistaId)
    && !ehReembolso(item);
}

export function ehDespesaSoShare(item: ItemBaixa): boolean {
  return GRUPOS_SO_SHARE.has(grupo(item));
}

/** Classifica a variante do cartão com base na origem, no caixa e no grupo. */
export function varianteDaBaixa(item: ItemBaixa): VarianteBaixa {
  const tipo = origem(item);
  const caixa = sem(item.caixa);
  const natureza = sem(item.naturezaBaixa ?? item.natureza);

  if (natureza === "RECEBIMENTO_SHARE" || ehReembolso(item)) {
    return ehSaida(item) ? "DESPESA_SHARE" : "REEMBOLSO_SHARE";
  }
  if (natureza === "DESPESA_SHARE") return "DESPESA_SHARE";
  if (natureza === "PAGAMENTO_DIRETO") {
    return ["HOLD", "HOLDING"].includes(caixa) || tipo === "RATEIO_HOLD"
      ? "HOLDING"
      : "PAGAMENTO_DIRETO_COTISTA";
  }
  // Despesas CLIENTE criadas diretamente em lançamentos (por exemplo, hangar)
  // também pertencem ao Financeiro Cotista, mesmo sem origem RATEIO_DESPESAS.
  if (
    caixa === "CLIENTE"
    && ehSaida(item)
    && (flag(item.baixaDireta) || Boolean(item.cotistaId))
    && !ehReembolso(item)
  ) {
    return "PAGAMENTO_DIRETO_COTISTA";
  }
  if (
    caixa === "SHARE"
    && (flag(item.reembolsavel) || GRUPOS_REEMBOLSO.has(grupo(item)) || grupo(item).includes("REEMBOLS"))
  ) return "DESPESA_SHARE";
  // Esses grupos são exclusivos do caixa Share e nunca envolvem cotista.
  if (GRUPOS_SO_SHARE.has(grupo(item)) && caixa === "SHARE") return "DESPESA_SHARE";
  if (tipo === "RATEIO_HOLD" && ["HOLD", "HOLDING"].includes(caixa)) return "HOLDING";
  if (
    tipo === "RATEIO_DESPESAS"
    && caixa === "CLIENTE"
    && !GRUPOS_SO_SHARE.has(grupo(item))
  ) {
    return "PAGAMENTO_DIRETO_COTISTA";
  }
  if (
    caixa === "SHARE"
    && !item.cotistaId
    && !["RATEIO_DESPESAS", "RATEIO_HOLD"].includes(tipo)
  ) {
    return "DESPESA_SHARE";
  }
  return "BLOQUEADA";
}

/** A baixa só aparece na tela responsável pela origem daquele pagamento. */
export function podeDarBaixa(item: ItemBaixa, contexto: ContextoBaixa): boolean {
  if (!emAberto(item)) return false;

  const caixa = sem(item.caixa);
  const variante = varianteDaBaixa(item);
  if (contexto === "CAIXA_SHARE") {
    return caixa === "SHARE" && (variante === "REEMBOLSO_SHARE" || variante === "DESPESA_SHARE");
  }
  if (
    contexto === "FINANCEIRO_COTISTA"
    && variante === "DESPESA_SHARE"
    && (flag(item.baixaShare) || flag(item.reembolsavel))
  ) {
    return true;
  }
  if (!flag(item.baixaDireta) && !(contexto === "FINANCEIRO_COTISTA" && ehPagamentoDiretoDoCotista(item))) {
    return false;
  }
  if (contexto === "FINANCEIRO_COTISTA") return variante === "PAGAMENTO_DIRETO_COTISTA";
  return variante === "PAGAMENTO_DIRETO_COTISTA" || variante === "HOLDING";
}

/** Configuração semântica consumida pelo BaixaStepperCard. */
export const CONFIG_VARIANTE: Record<
  Exclude<VarianteBaixa, "BLOQUEADA">,
  {
    titulo: string;
    temRateioCotistas: boolean;
    exigeContaBancaria: boolean;
    contaShare: boolean;
    dadosBancariosHolding: boolean;
    criaRateioSeAusente: boolean;
  }
> = {
  PAGAMENTO_DIRETO_COTISTA: {
    titulo: "Pagamento Direto",
    temRateioCotistas: true,
    exigeContaBancaria: false,
    contaShare: false,
    dadosBancariosHolding: false,
    criaRateioSeAusente: true,
  },
  HOLDING: {
    titulo: "Despesa da Holding",
    temRateioCotistas: true,
    exigeContaBancaria: true,
    contaShare: false,
    dadosBancariosHolding: true,
    criaRateioSeAusente: true,
  },
  REEMBOLSO_SHARE: {
    titulo: "Reembolso Share",
    temRateioCotistas: true,
    exigeContaBancaria: true,
    contaShare: true,
    dadosBancariosHolding: false,
    criaRateioSeAusente: false,
  },
  DESPESA_SHARE: {
    titulo: "Despesa Share",
    temRateioCotistas: false,
    exigeContaBancaria: true,
    contaShare: true,
    dadosBancariosHolding: false,
    criaRateioSeAusente: false,
  },
};
