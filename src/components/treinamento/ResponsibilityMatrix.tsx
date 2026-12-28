import { Check, X } from "lucide-react";
import type { PermissionRow } from "@/types/treinamento";

export function ResponsibilityMatrix({ rows }: { rows: PermissionRow[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="grid grid-cols-[1fr_150px_150px] min-w-[620px] border-b border-border bg-muted/40">
        <div className="px-4 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Ação</div>
        <div className="border-l border-border px-4 py-3 text-center text-[10px] font-bold uppercase tracking-[0.08em]">Financeiro</div>
        <div className="border-l border-border px-4 py-3 text-center text-[10px] font-bold uppercase tracking-[0.08em]">Financeiro Master</div>
      </div>
      <div className="min-w-[620px]">
        {rows.map((row) => (
          <div key={row.action} className="grid grid-cols-[1fr_150px_150px] border-b border-border last:border-b-0">
            <div className="px-4 py-4">
              <p className="text-xs font-bold">{row.action}</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{row.note}</p>
            </div>
            <Permission value={row.financeiro} />
            <Permission value={row.master} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Permission({ value }: { value: "allowed" | "denied" }) {
  const allowed = value === "allowed";
  return (
    <div className="flex items-center justify-center border-l border-border px-4">
      <span className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${allowed ? "border-[hsl(var(--chart-2))]/40 bg-[hsl(var(--chart-2))]/10 text-[hsl(var(--chart-2))]" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
        {allowed ? <Check size={12} /> : <X size={12} />}
        {allowed ? "Autorizado" : "Não autorizado"}
      </span>
    </div>
  );
}
