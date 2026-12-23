import { FileText, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface Props {
  titulo: string;
  descricao?: string;
  icone?: LucideIcon;
  acessorio?: ReactNode;
  children: ReactNode;
}

export function TituloPlano({ titulo, descricao, icone: Icone = FileText, nivel = "h2" }: { titulo: ReactNode; descricao?: ReactNode; icone?: LucideIcon; nivel?: "h1" | "h2" | "h3" | "span" }) {
  const Tag = nivel;
  const Grupo = nivel === "span" ? "span" : "div";
  return <Grupo className="plano-titulo-grupo">
    <span className="plano-titulo-icone"><Icone size={17} aria-hidden="true" /></span>
    <Grupo className="plano-titulo-textos">
      <Tag className="plano-titulo-texto">{titulo}</Tag>
      {descricao && <span className="plano-titulo-subtexto">{descricao}</span>}
    </Grupo>
  </Grupo>;
}

export function Secao({ titulo, descricao, icone, acessorio, children }: Props) {
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <header className="plano-faixa-cabecalho flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <TituloPlano titulo={titulo} descricao={descricao} icone={icone} />
        {acessorio}
      </header>
      <div className="p-4">{children}</div>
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
      <span className="mb-1 block text-[11px] font-semibold text-foreground/80">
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
