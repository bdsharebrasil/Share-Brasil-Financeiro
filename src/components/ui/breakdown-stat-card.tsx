import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { painelModerno } from "@/components/ui/painel-moderno";

export type BreakdownSegment = { id: string; label: string; value: number };

export type BreakdownStatCardProps = {
  label: string;
  meta?: ReactNode;
  value: number | null;
  formatValue: (value: number) => string;
  segments?: BreakdownSegment[];
  details?: ReactNode;
  defaultExpanded?: boolean;
  className?: string;
};

const SEGMENT_TONES = ["bg-primary", "bg-primary/60", "bg-primary/35", "bg-primary/20"];

export function BreakdownStatCard({
  label,
  meta,
  value,
  formatValue,
  segments = [],
  details,
  defaultExpanded = false,
  className,
}: BreakdownStatCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [hovered, setHovered] = useState<string | null>(null);
  const segmentTotal = segments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <section className={cn("flex h-full min-h-0 flex-col gap-3 p-5", className)}>
      <header className="flex items-start justify-between gap-2">
        <h3 className={cn(painelModerno.titulo, "min-w-0 truncate")} title={label}>
          {label}
        </h3>
        {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
      </header>

      <strong className="font-mono text-2xl font-bold tabular-nums text-foreground">{value == null ? "—" : formatValue(value)}</strong>

      {segments.length > 0 && (
        <>
          <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            {segments.map((segment, index) => (
              <span
                key={segment.id}
                className={cn(
                  "rounded-full transition-opacity duration-150",
                  SEGMENT_TONES[index % SEGMENT_TONES.length],
                  hovered !== null && hovered !== segment.id && "opacity-35",
                )}
                style={{ width: `${segmentTotal > 0 ? (segment.value / segmentTotal) * 100 : 0}%` }}
              />
            ))}
          </div>
          <dl className="grid gap-1.5">
            {segments.map((segment, index) => (
              <div
                key={segment.id}
                onMouseEnter={() => setHovered(segment.id)}
                onMouseLeave={() => setHovered(null)}
                className={cn(
                  "flex items-baseline justify-between gap-2 text-xs transition-opacity duration-150",
                  hovered !== null && hovered !== segment.id && "opacity-50",
                )}
              >
                <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                  <i className={cn("size-1.5 shrink-0 rounded-full", SEGMENT_TONES[index % SEGMENT_TONES.length])} />
                  {segment.label}
                </dt>
                <dd className="shrink-0 font-mono font-semibold tabular-nums text-foreground">{formatValue(segment.value)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {details && (
        <div className="mt-auto flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
            className="flex items-center gap-1 self-start text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {expanded ? "Ocultar detalhes" : "Ver detalhes"}
            <ChevronDown size={14} className={cn("transition-transform duration-150", expanded && "rotate-180")} />
          </button>
          {expanded && <div className="grid gap-1.5 text-xs">{details}</div>}
        </div>
      )}
    </section>
  );
}
