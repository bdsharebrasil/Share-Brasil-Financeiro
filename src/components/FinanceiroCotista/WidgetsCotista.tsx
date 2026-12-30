import type { ReactNode } from "react";
import DraggableWidgetGrid, { type WidgetItem } from "@/components/ui/draggable-widget-grid";
import { cn } from "@/lib/utils";
import { painelModerno } from "@/components/ui/painel-moderno";

export type WidgetCotista = WidgetItem & { conteudo: ReactNode };

export function GradeWidgetsCotista({
  widgets,
  rowHeight,
  maxColumns = 4,
  compact = false,
}: {
  widgets: WidgetCotista[];
  rowHeight: number;
  maxColumns?: number;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div
        className={cn(
          "grid w-full max-w-4xl grid-cols-1 gap-2 sm:grid-cols-2",
          maxColumns >= 3 && "lg:grid-cols-3",
          maxColumns >= 4 && "xl:grid-cols-4",
        )}
      >
        {widgets.map((widget) => (
          <div
            key={widget.id}
            className="min-h-0 min-w-0 overflow-hidden rounded-xl border border-border bg-card"
            style={{ minHeight: rowHeight - 28 }}
          >
            {widget.conteudo}
          </div>
        ))}
      </div>
    );
  }

  return (
    <DraggableWidgetGrid
      // A grade guarda a ordem na montagem; recria quando o conjunto de cartões muda.
      key={widgets.map((widget) => widget.id).join("|")}
      items={widgets.map(({ id, size, label }) => ({ id, size, label }))}
      renderItem={(item) => widgets.find((widget) => widget.id === item.id)?.conteudo}
      minColumns={1}
      maxColumns={maxColumns}
      cellSize={260}
      rowHeight={rowHeight}
      radius={12}
    />
  );
}

export function CartaoWidget({
  titulo,
  meta,
  children,
  className,
}: {
  titulo: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex h-full min-h-0 flex-col gap-2.5 p-4 sm:p-5", className)}>
      <header className="flex items-start justify-between gap-2">
        <h3 className={cn(painelModerno.titulo, "min-w-0 truncate")} title={titulo}>
          {titulo}
        </h3>
        {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
      </header>
      {children}
    </section>
  );
}

export function LinhaWidget({ rotulo, valor }: { rotulo: ReactNode; valor: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground">{rotulo}</dt>
      <dd className="shrink-0 font-mono font-semibold tabular-nums text-foreground">{valor}</dd>
    </div>
  );
}
