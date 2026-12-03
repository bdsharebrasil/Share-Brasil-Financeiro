import { ArrowDownLeft, Building2, Landmark, Layers, Wallet } from "lucide-react";
import { formatarCentavos } from "@/lib/financeiro-share-api";
import { DockFinanceiroMac, type ItemDockFinanceiro } from "@/components/ui/DockFinanceiroMac";
import { cn } from "@/lib/utils";
import { resumirCaixaHolding, type FiltroCaixaHolding } from "./movimentos";

const CARTOES = [
  { id: "saldoBanco", filtro: "banco", titulo: "Saldo bancário", detalhe: "Entradas menos saídas efetivadas", Icon: Landmark },
  { id: "entradas", filtro: "banco-entradas", titulo: "Entradas bancárias", detalhe: "Aportes e demais créditos na conta da holding", Icon: ArrowDownLeft },
  { id: "despesasBanco", filtro: "despesas", titulo: "Despesas bancárias", detalhe: "Pagas pela conta da holding", Icon: Wallet },
  { id: "pagamentosSocios", filtro: "socios", titulo: "Pago por cotistas", detalhe: "Pagamentos diretos dos sócios", Icon: Building2 },
] as const;

export function CaixaHoldingDock({ filtro, aoFiltrar }: { filtro: FiltroCaixaHolding; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  const filtroBancoAtivo = filtro === "banco" || filtro === "banco-entradas" || filtro === "despesas";
  const itens: ItemDockFinanceiro[] = [
    { id: "todos", rotulo: "Lançamentos Mês", icone: <Layers size={20} />, ativo: filtro === "todos", aoClicar: () => aoFiltrar("todos") },
    { id: "banco", rotulo: "Banco", icone: <Wallet size={20} />, ativo: filtroBancoAtivo, aoClicar: () => aoFiltrar("banco") },
    { id: "pendentes", rotulo: "Despesas em Aberto", icone: <Building2 size={20} />, ativo: filtro === "pendentes", aoClicar: () => aoFiltrar("pendentes") },
  ];
  return <DockFinanceiroMac itens={itens} ariaLabel="Dock do Caixa Holding" />;
}

export function CaixaHoldingResumo({ totais, aoFiltrar }: { totais: ReturnType<typeof resumirCaixaHolding> | null; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  return (
    <section aria-label="Resumo da holding" className="flex min-w-0 flex-wrap items-center gap-2">
      {CARTOES.map(({ id, filtro, titulo, detalhe }) => (
        <button key={id} type="button" onClick={() => aoFiltrar(filtro)} disabled={!totais}
          title={detalhe}
          className={cn("inline-flex min-h-9 items-center gap-2 rounded-md border px-3 py-1.5 text-left transition-colors motion-reduce:transition-none",
            id === "saldoBanco" ? "border-blue-300 bg-blue-50 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:hover:bg-blue-950/70" : "border-border bg-card hover:bg-muted/60")}>
          <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{titulo}</span>
          <strong className={cn("text-sm font-bold tabular-nums", id === "saldoBanco" && totais && totais.saldoBanco < 0 ? "text-blue-600 dark:text-blue-300" : id === "entradas" ? "text-emerald-600 dark:text-emerald-400" : id === "despesasBanco" ? "text-rose-600 dark:text-rose-400" : "text-foreground")}>
            {totais ? formatarCentavos(totais[id]) : "—"}
          </strong>
        </button>
      ))}
    </section>
  );
}
