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
  caixa?: string | null;
  grupoCategoria?: string | null;
  grupo_categoria?: string | null;
  cotistaId?: string | null;
  categoria?: string | null;
  categoriaNome?: string | null;
  reembolsavel?: boolean | number | string | null;
  reembolsoShare?: unknown;
  reembolsosShare?: readonly unknown[] | null;
  status?: string | null;
  baixaDireta?: boolean | number | string | null;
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

export function ehReembolso(item: ItemBaixa): boolean {
  const grupoNorm = grupo(item);
  const categorias = sem(`${item.categoria ?? ""} ${item.categoriaNome ?? ""}`);
  const tipoOrigem = origem(item);
  return flag(item.reembolsavel)
    || flag(item.reembolsoShare)
    || Boolean(item.reembolsoShare)
    || Boolean(item.reembolsosShare?.length)
    || GRUPOS_REEMBOLSO.has(grupoNorm)
    || grupoNorm.includes("REEMBOLS")
    || categorias.includes("REEMBOLS")
    || tipoOrigem.includes("REEMBOLS")
    || ["AGUARDANDO_REEMBOLSO", "REEMBOLSADO"].includes(sem(item.status).replace(/[\s-]+/g, "_"));
}

export function ehDespesaSoShare(item: ItemBaixa): boolean {
  return GRUPOS_SO_SHARE.has(grupo(item));
}

/** Classifica a variante do cartão com base na origem, no caixa e no grupo. */
export function varianteDaBaixa(item: ItemBaixa): VarianteBaixa {
  const tipo = origem(item);
  const caixa = sem(item.caixa);

  // Esses grupos são exclusivos do caixa Share e nunca envolvem cotista.
  if (GRUPOS_SO_SHARE.has(grupo(item)) && caixa === "SHARE") return "DESPESA_SHARE";
  if (ehReembolso(item)) return "REEMBOLSO_SHARE";
  if (tipo === "RATEIO_HOLD" && ["HOLD", "HOLDING"].includes(caixa)) return "HOLDING";
  if (
    tipo === "RATEIO_DESPESAS"
    && caixa === "CLIENTE"
    && grupo(item) === "CAIXA CLIENTE"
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
  if (!flag(item.baixaDireta)) return false;
  if (contexto === "FINANCEIRO_COTISTA") return variante === "PAGAMENTO_DIRETO_COTISTA";
  return variante === "PAGAMENTO_DIRETO_COTISTA" || variante === "HOLDING";
}

/** Configuração semântica consumida pelo FlipCardBaixa. */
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
