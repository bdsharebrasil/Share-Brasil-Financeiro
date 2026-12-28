export function ProcessLegend() {
  return (
    <div className="flex flex-wrap gap-2">
      {[
        ["Atividade", "bg-primary"],
        ["Decisão", "bg-[hsl(var(--warning))]"],
        ["Aprovação", "bg-[hsl(var(--chart-3))]"],
        ["Encerramento", "bg-[hsl(var(--chart-2))]"],
      ].map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
          <span className={`h-1.5 w-1.5 rounded-full ${color}`} />{label}
        </span>
      ))}
    </div>
  );
}
