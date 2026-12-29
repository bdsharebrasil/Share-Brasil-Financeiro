import type { ReactNode } from "react";
import aviationHero from "@/assets/aviation-hero.jpg";
import aviationHeroOperacoes from "@/assets/aviation-hero1.jpg";
import { ArrowDownRight, ArrowRight, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { nomesAmbiente, type Ambiente } from "@/types/navegacao";

export function IndicadorPagina({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("-mt-[3px] mb-2.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-primary sm:mb-3 sm:gap-2.5 sm:text-[11px] sm:tracking-[.16em]", className)}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
      <span className="-my-[9px] truncate py-[6px]">{children}</span>
    </div>
  );
}

export function CabecalhoSecao({ icon, title, detail, action, tituloClassName, detalheClassName, className }: { icon: ReactNode; title: string; detail?: string; action?: ReactNode; tituloClassName?: string; detalheClassName?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start justify-between gap-3 border-b border-border px-3 py-3 sm:flex-row sm:items-center sm:px-4 sm:py-3.5", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-primary">{icon}</span>
        <div className="min-w-0">
          <h2 className={cn("truncate text-xs font-bold", tituloClassName)}>{title}</h2>
          {detail && <p className={cn("mt-0.5 truncate text-[10px] text-muted-foreground", detalheClassName)}>{detail}</p>}
        </div>
      </div>
      <div className="w-full min-w-0 sm:w-auto">{action}</div>
    </div>
  );
}

export const cartaoDashboard = "min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-b from-card to-muted/60 shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_18px_32px_-14px_rgba(15,23,42,.4),0_2px_6px_rgba(15,23,42,.08)] dark:to-background dark:shadow-[inset_0_1px_0_rgba(255,255,255,.06),0_18px_32px_-14px_rgba(0,0,0,.75)]";

export function HeroDashboard({ ambiente, title, subtitle, children }: { ambiente: Ambiente; title: string; subtitle?: string; children?: ReactNode }) {
  const heroImage = ambiente === "operacoes" ? aviationHeroOperacoes : aviationHero;
  return (
    <section className="hero-panel relative mb-4 overflow-hidden rounded-xl border border-border dark:border-white/10 bg-card shadow-[0_12px_36px_rgba(0,0,0,.18)] sm:rounded-2xl">
      <img src={heroImage} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-center" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,12,22,.94)_0%,rgba(5,12,22,.68)_45%,rgba(5,12,22,.28)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(5,12,22,.45)_0%,transparent_60%)]" />
      <div className="relative flex min-h-[84px] flex-col items-start sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 sm:min-h-[96px] sm:gap-6 sm:px-6 sm:py-4 md:px-8">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[hsl(var(--sidebar-primary))]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span className="truncate">Dashboard {nomesAmbiente[ambiente]}</span>
          </p>
          <h1 className="break-words text-xl font-extrabold leading-tight tracking-[-.02em] text-white sm:text-2xl md:text-[28px]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs font-medium text-white/65 sm:text-xs">{subtitle}</p>}
        </div>
        {children && <div className="shrink-0">{children}</div>}
      </div>
    </section>
  );
}
export type TomKpi = "blue" | "green" | "amber" | "red" | "violet";


export function CartaoKpi({ label, value, detail, tone = "blue", icon, trend, className, onClick }: { label: string; value: string; detail: string; tone?: TomKpi; icon: ReactNode; trend?: string; className?: string; onClick?: () => void }) {
  const styles: Record<TomKpi, string> = { blue: "text-primary border-primary/25", green: "text-emerald-600 dark:text-emerald-300 border-emerald-500/30", amber: "text-amber-600 dark:text-amber-300 border-amber-500/30", red: "text-red-600 dark:text-red-300 border-red-500/30", violet: "text-violet-600 dark:text-violet-300 border-violet-500/30" };
  const content = (
    <>
      <div className="flex min-w-0 items-start justify-between gap-2">
        <span className="min-h-8 min-w-0 break-words text-[11px] font-bold uppercase leading-tight tracking-[.08em] text-muted-foreground sm:tracking-[.1em]">{label}</span>
        <span className={cn("shrink-0 rounded-lg border bg-secondary/70 p-1.5 shadow-sm sm:p-2", styles[tone])}>
          <span className="[&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-4 sm:[&>svg]:w-4">{icon}</span>
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-2 sm:mt-4 sm:gap-3">
        <strong className="break-all font-mono text-lg font-semibold tracking-[-.04em] sm:text-[23px] sm:tracking-[-.05em]">{value}</strong>
        {trend && (
          <span className={cn("mb-0.5 flex items-center gap-0.5 text-[11px] font-bold sm:mb-1", trend.startsWith("+") ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300")}>
            {trend.startsWith("+") ? <ArrowDownRight size={11} className="rotate-180" /> : <ArrowDownRight size={11} />}
            {trend}
          </span>
        )}
      </div>
      <p className="mt-2 min-h-8 break-words text-[11px] leading-snug text-muted-foreground">{detail}</p>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cn("dashboard-card group min-w-0 rounded-xl border border-border dark:border-border bg-card p-3.5 text-card-foreground shadow-sm dark:bg-card/80 dark:text-card-foreground dark:shadow-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-4", className)}>
      {content}
    </button>
  ) : (
    <div className={cn("dashboard-card group min-w-0 rounded-xl border border-border dark:border-border bg-card p-3.5 text-card-foreground shadow-sm dark:bg-card/80 dark:text-card-foreground dark:shadow-none sm:p-4", className)}>{content}</div>
  );
}

export function AcaoRapida({ icon, label, detail, color = "blue", onClick, iconeClassName, iconeInternoClassName }: { icon: ReactNode; label: string; detail: string; color?: "blue" | "green" | "amber" | "violet"; onClick: () => void; iconeClassName?: string; iconeInternoClassName?: string }) {
  const colors = { blue: "text-sky-800 border-sky-700/70 bg-sky-100 dark:text-sky-400 dark:border-sky-400/45 dark:bg-sky-500/15", green: "text-emerald-800 border-emerald-700/70 bg-emerald-100 dark:text-emerald-400 dark:border-emerald-400/45 dark:bg-emerald-500/15", amber: "text-amber-800 border-amber-700/70 bg-amber-100 dark:text-amber-400 dark:border-amber-400/45 dark:bg-amber-500/15", violet: "text-violet-800 border-violet-700/70 bg-violet-100 dark:text-violet-400 dark:border-violet-400/45 dark:bg-violet-500/15" };
  return (
    <button
      type="button"
      onClick={onClick}
      className="menu-dashboard atalho-card group flex min-h-[92px] min-w-0 w-full flex-col items-center justify-center rounded-xl border border-border dark:border-border bg-card/75 p-3 text-center text-card-foreground shadow-sm dark:bg-card/65 dark:text-card-foreground dark:hover:!border-[rgb(32,110,78)] dark:hover:!bg-sidebar-accent dark:hover:!text-sidebar-accent-foreground sm:min-h-[100px] sm:p-3.5"
    >
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border bg-secondary/70 shadow-sm sm:h-8 sm:w-8", colors[color], iconeClassName)}>
        <span className={cn("[&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-4 sm:[&>svg]:w-4", iconeInternoClassName)}>{icon}</span>
      </span>
      <span className="mt-2.5 block w-full min-w-0 text-center sm:mt-3">
        <span className="flex min-w-0 items-center justify-center gap-1.5 text-[11px] font-black text-[#020617] dark:text-slate-50">
          <span className="min-w-0 break-words">{label}</span>
          <ArrowRight size={12} className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
        </span>
        <span className="mt-1 block break-words text-[11px] text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}

export function BarraProgresso({ value, color = "blue" }: { value: number; color?: "blue" | "green" | "amber" | "red" }) {
  const colors = { blue: "bg-primary", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500" };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className={cn("h-full rounded-full transition-all", colors[color])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function EtiquetaStatus({ children, tone = "neutral", className }: { children: ReactNode; tone?: "green" | "amber" | "red" | "blue" | "violet" | "neutral"; className?: string }) {
  const styles = {
    green: "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    amber: "border-amber-600/25 bg-amber-500/10 text-amber-800 dark:border-amber-400/25 dark:text-amber-300",
    red: "border-red-600/25 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:text-red-300",
    blue: "border-sky-600/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:text-sky-300",
    violet: "border-violet-600/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:text-violet-300",
    neutral: "border-border bg-secondary/70 text-muted-foreground",
  };
  const rotulo = typeof children === "string" ? children.replace(/_/g, " ") : children;
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-bold uppercase tracking-[.07em]", styles[tone], className)}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      <span className="truncate">{rotulo}</span>
    </span>
  );
}

export function EstadoVazio({ label = "Nenhum registro encontrado" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center sm:py-12">
      <div className="mb-3 rounded-xl bg-secondary p-3 text-muted-foreground">
        <FileText size={20} className="sm:size-[21px]" />
      </div>
      <p className="text-xs font-bold">{label}</p>
      <p className="mt-1 max-w-xs text-[11px] text-muted-foreground">Os dados aparecerão aqui assim que forem registrados no sistema.</p>
    </div>
  );
}

export function formatarMoeda(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number.isFinite(valor) ? valor : 0);
}
