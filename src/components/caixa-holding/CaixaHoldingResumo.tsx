import { useRef } from "react";
import { ArrowDownLeft, Building2, Landmark, Layers, Wallet } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { formatarCentavos } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { resumirCaixaHolding, type FiltroCaixaHolding } from "./movimentos";

const ABAS = [
  { id: "todos", rotulo: "Lançamentos Mês", Icon: Layers, cor: "bg-[rgb(6,45,64)] text-sky-300" },
  { id: "banco", rotulo: "Banco", Icon: Wallet, cor: "bg-[rgb(5,58,41)] text-emerald-300" },
  { id: "pendentes", rotulo: "Despesas em Aberto", Icon: Building2, cor: "bg-[rgb(84,8,22)] text-rose-300" },
] as const;

const CARTOES = [
  { id: "saldoBanco", filtro: "banco", titulo: "Saldo bancário", detalhe: "Entradas menos saídas efetivadas", Icon: Landmark },
  { id: "entradas", filtro: "banco-entradas", titulo: "Entradas bancárias", detalhe: "Aportes e demais créditos na conta da holding", Icon: ArrowDownLeft },
  { id: "despesasBanco", filtro: "despesas", titulo: "Despesas bancárias", detalhe: "Pagas pela conta da holding", Icon: Wallet },
  { id: "pagamentosSocios", filtro: "socios", titulo: "Pago por cotistas", detalhe: "Pagamentos diretos dos sócios", Icon: Building2 },
] as const;

type AbaDock = (typeof ABAS)[number];

function ItemDockHolding({ item, mouseX, ativo, aoClicar }: {
  item: AbaDock;
  mouseX: ReturnType<typeof useMotionValue<number>>;
  ativo: boolean;
  aoClicar: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const distancia = useTransform(mouseX, (valor) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return valor - bounds.x - bounds.width / 2;
  });
  const tamanhoSync = useTransform(distancia, [-110, 0, 110], [42, 60, 42]);
  const tamanho = useSpring(tamanhoSync, { mass: 0.1, stiffness: 170, damping: 13 });
  const { Icon } = item;

  return (
    <div className="group relative flex flex-col items-center">
      <span role="tooltip" className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-md border border-white/15 bg-slate-900/95 px-2.5 py-1 text-[11px] font-medium text-slate-100 opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        {item.rotulo}
      </span>
      <motion.button ref={ref} type="button" aria-label={item.rotulo} aria-pressed={ativo} title={item.rotulo} onClick={aoClicar}
        style={{ width: tamanho, height: tamanho }}
        className={cn("flex aspect-square items-center justify-center rounded-xl border transition-colors motion-reduce:transition-none", item.cor,
          ativo ? "ring-2 ring-sky-400/80 shadow-lg" : "border-white/15 hover:border-white/30")}>
        <Icon size={20} aria-hidden="true" />
      </motion.button>
      <span aria-hidden="true" className={cn("mt-1 h-1 w-1 rounded-full transition-opacity", ativo ? "bg-sky-400 opacity-100" : "opacity-0")} />
    </div>
  );
}

export function CaixaHoldingDock({ filtro, aoFiltrar }: { filtro: FiltroCaixaHolding; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  const filtroBancoAtivo = filtro === "banco" || filtro === "banco-entradas" || filtro === "despesas";
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);
  return (
    <nav aria-label="Dock do Caixa Holding" className="sticky bottom-4 z-40 mx-auto w-fit print:hidden">
      <motion.div onMouseMove={(event) => mouseX.set(event.pageX)} onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
        className="flex h-[62px] items-end gap-2.5 rounded-2xl border border-slate-700/70 bg-[rgb(8,17,32)] px-3 pb-2 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-md [html:not(.dark)_&]:border-[rgba(16,19,25,1)] [html:not(.dark)_&]:bg-[rgb(5,5,10)]">
        {ABAS.map((item) => {
          const ativo = filtro === item.id || (item.id === "banco" && filtroBancoAtivo);
          return <ItemDockHolding key={item.id} item={item} mouseX={mouseX} ativo={ativo} aoClicar={() => aoFiltrar(item.id)} />;
        })}
      </motion.div>
    </nav>
  );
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
