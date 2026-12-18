// src/lib/regras-baixa.ts
// Fonte ÚNICA das regras de baixa. Dashboard financeiro, Financeiro Cotista,
// balanço e DarBaixaCotistaDialog devem chamar apenas estas funções.

export type VarianteBaixa =
  | "PAGAMENTO_DIRETO_COTISTA" // rateio_despesas, caixa CLIENTE, grupo CAIXA CLIENTE
  | "HOLDING" // rateio_hold, caixa HOLD
  | "REEMBOLSO_SHARE" // lancamentos reembolsáveis (recebimento na conta Share)
  | "DESPESA_SHARE" // DESPESAS EMPRESA / DESPESAS PARTICULARES (sem cotista)
  | "BLOQUEADA"; // não abre baixa nesta tela

export type ItemBaixa = {
  tipo?: string | null; // origem: "rateio_despesas" | "rateio_hold" | "lancamentos" ...
  caixa?: string | null; // CLIENTE | SHARE | HOLD | HOLDING
  grupoCategoria?: string | null;
  reembolsavel?: boolean | number | string | null;
  status?: string | null;
  baixaDireta?: boolean | null;
};

export type ContextoBaixa =
  | "DASHBOARD_FINANCEIRO" // tela de pagamentos diretos do dashboard
  | "FINANCEIRO_COTISTA" // balanço / lançamentos do cotista
  | "CAIXA_SHARE"; // telas do caixa Share (contas a pagar/receber, solicitações)

const sem = (v?: string | null) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

const flag = (v: unknown) => v === true || v === 1 || v === "1" || sem(String(v)) === "TRUE";

const GRUPOS_SO_SHARE = ["DESPESAS EMPRESA", "DESPESAS PARTICULARES"];
const GRUPOS_REEMBOLSO = ["DESPESAS REEMBOLSAVEIS", "REEMBOLSOS ENTRADAS"];
const EM_ABERTO = ["EM_ABERTO", "EM ABERTO", "EM_ATRASO", "ABERTO", "PENDENTE", "ATRASADO"];

export function emAberto(item: ItemBaixa) {
  return EM_ABERTO.includes(sem(item.status));
}

export function ehReembolso(item: ItemBaixa) {
  const grupo = sem(item.grupoCategoria);
  return flag(item.reembolsavel) || GRUPOS_REEMBOLSO.includes(grupo) ||
    ["AGUARDANDO_REEMBOLSO", "REEMBOLSADO"].includes(sem(item.status));
}

export function ehDespesaSoShare(item: ItemBaixa) {
  return GRUPOS_SO_SHARE.includes(sem(item.grupoCategoria));
}

/** Qual card flip esta despesa usa, independente da tela. */
export function varianteDaBaixa(item: ItemBaixa): VarianteBaixa {
  const tipo = sem(item.tipo).toLowerCase();
  const caixa = sem(item.caixa);
  if (ehDespesaSoShare(item)) return "DESPESA_SHARE";
  if (ehReembolso(item)) return "REEMBOLSO_SHARE";
  if (tipo === "rateio_hold" && ["HOLD", "HOLDING"].includes(caixa)) return "HOLDING";
  if (tipo === "rateio_despesas" && caixa === "CLIENTE") return "PAGAMENTO_DIRETO_COTISTA";
  return "BLOQUEADA";
}

/**
 * A baixa aparece nesta tela?
 * - Dashboard financeiro e Financeiro Cotista: só pagamento direto (cotista/holding).
 * - Reembolso e despesas só-Share nunca abrem baixa aí (são do caixa Share).
 * - Caixa Share: reembolso e despesa Share, nunca rateio de cotista.
 */
export function podeDarBaixa(item: ItemBaixa, contexto: ContextoBaixa): boolean {
  if (!emAberto(item)) return false;
  const v = varianteDaBaixa(item);
  if (contexto === "CAIXA_SHARE") return v === "REEMBOLSO_SHARE" || v === "DESPESA_SHARE";
  return item.baixaDireta === true && (v === "PAGAMENTO_DIRETO_COTISTA" || v === "HOLDING");
}

/** O que cada variante do flip mostra. O FlipCardBaixa só renderiza isto. */
export const CONFIG_VARIANTE: Record<
  Exclude<VarianteBaixa, "BLOQUEADA">,
  { titulo: string; temRateioCotistas: boolean; exigeContaBancaria: boolean; contaShare: boolean; dadosBancariosHolding: boolean; criaRateioSeAusente: boolean }
> = {
  PAGAMENTO_DIRETO_COTISTA: { titulo: "Pagamento Direto", temRateioCotistas: true, exigeContaBancaria: false, contaShare: false, dadosBancariosHolding: false, criaRateioSeAusente: true },
  HOLDING: { titulo: "Despesa da Holding", temRateioCotistas: true, exigeContaBancaria: true, contaShare: false, dadosBancariosHolding: true, criaRateioSeAusente: true },
  REEMBOLSO_SHARE: { titulo: "Reembolso Share", temRateioCotistas: true, exigeContaBancaria: true, contaShare: true, dadosBancariosHolding: false, criaRateioSeAusente: false },
  DESPESA_SHARE: { titulo: "Despesa Share", temRateioCotistas: false, exigeContaBancaria: true, contaShare: true, dadosBancariosHolding: false, criaRateioSeAusente: false },
};
