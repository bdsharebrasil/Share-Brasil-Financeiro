import type { ReactNode } from "react";
import { ArrowLeft, X, Plane, Users, History, Clock3, Radio } from "lucide-react";

export type AreaAgendamento = "agenda" | "escala" | "historico" | "horas" | "ao-vivo";

const areas = [
  { id: "agenda", label: "Agenda de Voos", icon: Plane },
  { id: "escala", label: "Escala", icon: Users },
  { id: "historico", label: "Histórico", icon: History },
  { id: "horas", label: "Horas Voadas", icon: Clock3 },
  { id: "ao-vivo", label: "Ao Vivo", icon: Radio },
] as const;

export const cardAgenda = "agenda-panel";
export const subcardAgenda = "agenda-inset";
export const botaoAgenda = "agenda-control agenda-primary";

export function AgendamentoShell({
  area,
  title,
  detalhe,
  aoSelecionar,
  aoVoltar,
  aoFechar,
  children,
}: {
  area: AreaAgendamento;
  title?: string;
  detalhe: boolean;
  aoSelecionar: (area: AreaAgendamento) => void;
  aoVoltar: () => void;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const rotulo = title || areas.find((a) => a.id === area)?.label || "Agenda de Voos";

  return (
    <div className="agenda-shell">
      <header className="agenda-header">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label={detalhe ? "Voltar para a lista" : "Fechar agendamento"}
            onClick={detalhe ? aoVoltar : aoFechar}
            className="agenda-control agenda-back"
          >
            {detalhe ? <ArrowLeft size={18} aria-hidden /> : <X size={18} aria-hidden />}
          </button>
          <h1 className="min-w-0 break-words text-xl font-bold tracking-tight sm:text-2xl">{rotulo}</h1>
        </div>

        <nav className="agenda-nav" aria-label="Seções de agendamento">
          {areas.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={area === id ? "page" : undefined}
              onClick={() => aoSelecionar(id)}
              className="agenda-control agenda-tab"
            >
              <Icon size={16} aria-hidden />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <div className="agenda-content">
        {children}
      </div>
    </div>
  );
}
