import { useState } from "react";
import { Building2, Landmark, Plane, UsersRound } from "lucide-react";
import type { OrganizationNode } from "@/data/treinamento/organograma";
import { cn } from "@/lib/utils";

export function OrganizationChart({ root }: { root: OrganizationNode }) {
  const stages = root.children ?? [];
  const [activeIndex, setActiveIndex] = useState(0);
  const active = stages[activeIndex] ?? root;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-[hsl(var(--card))]">
      <div className="border-b border-border px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Estrutura Share Brasil</p>
        <h3 className="mt-1 text-lg font-extrabold tracking-tight">{root.name}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{root.role}</p>
      </div>

      <div className="grid min-h-[560px] md:grid-cols-[minmax(240px,0.78fr)_minmax(320px,1.22fr)]">
        <aside className="relative border-b border-border p-4 md:border-b-0 md:border-r">
          <div className="absolute bottom-10 left-[27px] top-10 w-px bg-primary/20" aria-hidden="true" />
          <ol className="relative space-y-2">
            {stages.map((stage, index) => {
              const Icon = stageIcon(stage.id);
              const isActive = index === activeIndex;
              const isPassed = index < activeIndex;
              return (
                <li key={stage.id}>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    aria-pressed={isActive}
                    className={cn(
                      "grid w-full grid-cols-[38px_minmax(0,1fr)_12px] items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all",
                      isActive
                        ? "border-primary/50 bg-primary/[0.08] shadow-sm"
                        : isPassed
                          ? "border-border bg-muted/25"
                          : "border-transparent hover:border-border hover:bg-muted/30",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 place-items-center rounded-full border text-[11px] font-bold",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : isPassed
                            ? "border-[hsl(var(--chart-2))]/50 bg-[hsl(var(--chart-2))]/10 text-[hsl(var(--chart-2))]"
                            : "border-border bg-card text-muted-foreground",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                        <Icon size={15} className={isActive ? "text-primary" : "text-muted-foreground"} />
                        {stage.name}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-muted-foreground">{stage.role}</span>
                    </span>
                    <span className={cn("size-1.5 rounded-full", isActive ? "bg-primary" : "bg-border")} />
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="relative min-h-[400px] overflow-hidden bg-[hsl(var(--secondary)/0.28)]">
          <div
            className="pointer-events-none absolute bottom-0 left-1/2 top-0 w-[220px] -translate-x-1/2 opacity-70"
            aria-hidden="true"
          >
            <div className="absolute inset-y-0 left-1/2 w-px border-l border-dashed border-primary/35" />
            {stages.map((stage, index) => (
              <span
                key={stage.id}
                className={cn(
                  "absolute left-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[10px] font-bold",
                  index <= activeIndex
                    ? "border-primary/60 bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground",
                )}
                style={{ top: `${14 + (index * 72) / Math.max(1, stages.length - 1)}%` }}
              >
                {index + 1}
              </span>
            ))}
          </div>

          <div
            className="absolute left-1/2 z-10 transition-[top] duration-500 ease-out"
            style={{ top: `${14 + (activeIndex * 72) / Math.max(1, stages.length - 1)}%` }}
            aria-hidden="true"
          >
            <div className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-xl" />
            <Plane
              size={42}
              strokeWidth={1.5}
              className="-translate-x-1/2 -translate-y-1/2 rotate-90 text-primary drop-shadow-[0_8px_12px_hsl(var(--primary)/0.25)]"
            />
          </div>

          <div className="relative z-20 mx-auto flex min-h-full max-w-[520px] items-center px-4 py-10 md:justify-end md:px-7">
            <StageCard stage={active} />
          </div>
        </div>
      </div>
    </div>
  );
}

function StageCard({ stage }: { stage: OrganizationNode }) {
  const Icon = stageIcon(stage.id);
  return (
    <div className="w-[min(280px,calc(100%-32px))] rounded-2xl border border-primary/30 bg-card p-5 shadow-[0_18px_50px_hsl(var(--foreground)/0.10)]">
      <div className="flex items-start justify-between gap-3">
        <div className="grid size-11 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <Icon size={20} />
        </div>
        <span className="rounded-full border border-border bg-muted/40 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          Etapa
        </span>
      </div>
      <h4 className="mt-5 text-xl font-extrabold tracking-tight">{stage.name}</h4>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{stage.role}</p>

      {stage.children?.length ? (
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          {stage.children.map((child) => {
            const ChildIcon = stageIcon(child.id);
            return (
              <div key={child.id} className="flex items-center gap-3 rounded-xl border border-border bg-background/50 px-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <ChildIcon size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold">{child.name}</p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{child.role}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function stageIcon(id: string) {
  if (id === "holding") return Building2;
  if (["cotistas", "socio", "tripulantes", "coordenacao"].includes(id)) return UsersRound;
  return Landmark;
}
