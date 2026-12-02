import { ArrowDownLeft, Building2, Landmark, List, Users, Wallet, Clock3 } from "lucide-react";
import { formatarCentavos } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { resumirCaixaHolding, type FiltroCaixaHolding } from "./movimentos";

const ABAS = [
  { id: "todos", rotulo: "Extrato", Icon: List },
  { id: "aportes", rotulo: "Aportes", Icon: ArrowDownLeft },
  { id: "banco", rotulo: "Banco", Icon: Landmark },
  { id: "socios", rotulo: "Sócios", Icon: Users },
  { id: "pendentes", rotulo: "Em aberto", Icon: Clock3 },
] as const;

const CARTOES = [
  { id: "saldoBanco", filtro: "banco", titulo: "Saldo bancário", detalhe: "Entradas menos saídas efetivadas", Icon: Landmark },
  { id: "aportes", filtro: "aportes", titulo: "Aportes recebidos", detalhe: "Créditos na conta da holding", Icon: ArrowDownLeft },
  { id: "despesasBanco", filtro: "despesas", titulo: "Despesas bancárias", detalhe: "Pagas pela conta da holding", Icon: Wallet },
  { id: "pagamentosSocios", filtro: "socios", titulo: "Pago por cotistas", detalhe: "Pagamentos diretos dos sócios", Icon: Building2 },
] as const;

export function CaixaHoldingDock({ filtro, aoFiltrar }: { filtro: FiltroCaixaHolding; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  return (
    <nav aria-label="Visões do Caixa Holding" className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1.5 shadow-sm">
      {ABAS.map(({ id, rotulo, Icon }) => (
        <button key={id} type="button" aria-pressed={filtro === id || (id === "banco" && filtro === "despesas")} onClick={() => aoFiltrar(id)}
          className={cn("inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors motion-reduce:transition-none sm:flex-none sm:px-4",
            filtro === id || (id === "banco" && filtro === "despesas") ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
          <Icon size={15} aria-hidden="true" />{rotulo}
        </button>
      ))}
    </nav>
  );
}

export function CaixaHoldingResumo({ totais, aoFiltrar }: { totais: ReturnType<typeof resumirCaixaHolding> | null; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  return (
    <section aria-label="Resumo da holding" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {CARTOES.map(({ id, filtro, titulo, detalhe, Icon }) => (
        <button key={id} type="button" onClick={() => aoFiltrar(filtro)} disabled={!totais}
          className={cn("flex min-w-0 flex-col gap-2 rounded-xl border p-3 text-left shadow-sm transition-colors motion-reduce:transition-none sm:p-4",
            id === "saldoBanco" ? "border-primary/30 bg-primary/5 hover:bg-primary/10" : "border-border bg-card hover:bg-muted/60")}>
          <span className="flex items-start justify-between gap-1 text-xs font-medium text-muted-foreground">
            {titulo}<Icon size={16} className="shrink-0 text-primary" aria-hidden="true" />
          </span>
          <strong className={cn("break-words text-base font-semibold leading-tight tabular-nums sm:text-xl", id === "saldoBanco" && totais && totais.saldoBanco < 0 && "text-destructive")}>
            {totais ? formatarCentavos(totais[id]) : "—"}
          </strong>
          <span className="text-[11px] leading-snug text-muted-foreground">{detalhe}</span>
        </button>
      ))}
    </section>
  );
}
