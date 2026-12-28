import { AlertTriangle, CheckCircle2, ClipboardList, Info, X } from "lucide-react";
import type { TrainingNode } from "@/types/treinamento";

export function ProcessDetails({ node, onClose }: { node: TrainingNode | null; onClose: () => void }) {
  if (!node) return null;
  return (
    <aside className="absolute inset-y-0 right-0 z-40 w-full max-w-[390px] overflow-y-auto border-l border-border bg-card p-5 shadow-[-16px_0_40px_rgba(0,0,0,.12)] md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">{node.department}</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-tight">{node.title}</h3>
        </div>
        <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground" aria-label="Fechar detalhes">
          <X size={18} />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <DetailSection icon={CheckCircle2} title="Objetivo" text={node.details.objective} />
        <DetailSection icon={Info} title="Responsável" text={node.details.responsible} />
        <ListSection title="Instruções detalhadas" items={node.details.instructions} />
        <ListSection title="Informações necessárias" items={node.details.information} />
        <ListSection title="Regras de negócio" items={node.details.rules} />
        <DetailSection icon={ClipboardList} title="Após a conclusão" text={node.details.after} />
        {node.details.alerts?.length ? <ListSection title="Alertas e observações" items={node.details.alerts} warning /> : null}
      </div>
    </aside>
  );
}

function DetailSection({ icon: Icon, title, text }: { icon: typeof Info; title: string; text: string }) {
  return <section className="rounded-xl border border-border bg-background/40 p-4">
    <div className="flex items-center gap-2 text-xs font-bold"><Icon size={15} className="text-primary" />{title}</div>
    <p className="mt-2 text-xs leading-6 text-muted-foreground">{text}</p>
  </section>;
}

function ListSection({ title, items, warning }: { title: string; items: string[]; warning?: boolean }) {
  return <section className={`rounded-xl border p-4 ${warning ? "border-[hsl(var(--warning))]/40 bg-[hsl(var(--warning))]/[.06]" : "border-border bg-background/40"}`}>
    <div className="flex items-center gap-2 text-xs font-bold">
      {warning ? <AlertTriangle size={15} className="text-[hsl(var(--warning))]" /> : <ClipboardList size={15} className="text-primary" />}
      {title}
    </div>
    <ul className="mt-2 space-y-2">
      {items.map((item) => <li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />{item}</li>)}
    </ul>
  </section>;
}
