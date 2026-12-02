import { useId, useState, type ReactNode } from "react";

interface Props {
  titulo: string;
  descricao?: string;
  acessorio?: ReactNode;
  children: ReactNode;
  abertaInicialmente?: boolean;
}

export function Secao({ titulo, descricao, acessorio, children, abertaInicialmente = true }: Props) {
  const painelId = useId();
  const [aberta, setAberta] = useState(abertaInicialmente);
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={aberta ? painelId : undefined}
          onClick={() => setAberta((v) => !v)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span
            className={`shrink-0 text-xs text-muted-foreground transition-transform ${aberta ? "rotate-90" : ""}`}
            aria-hidden
          >
            ▶
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">
              {titulo}
            </span>
            {descricao && <span className="block text-xs text-muted-foreground">{descricao}</span>}
          </span>
        </button>
        {acessorio && <div className="shrink-0">{acessorio}</div>}
      </header>
      {aberta && <div id={painelId} className="plano-corpo p-3 sm:p-4">{children}</div>}
    </section>
  );
}

export function Campo({
  rotulo,
  ajuda,
  extra,
  children,
}: {
  rotulo: string;
  ajuda?: string;
  extra?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${extra ?? ""}`}>
      <span className="mb-0.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </span>
      {children}
      {ajuda && <span className="mt-1 block text-[11px] text-muted-foreground">{ajuda}</span>}
    </label>
  );
}

export function Dado({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-background px-2 py-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="break-words tabular-nums text-xs font-semibold text-foreground">{valor ?? "—"}</p>
    </div>
  );
}
