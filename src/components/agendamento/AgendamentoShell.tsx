import type { ReactNode } from "react";
import { ArrowLeft, X, Plane, Users, History, Clock3, Radio } from "lucide-react";
import { TabsBtn, TabsProvider } from "@/components/ui/motion-tabs";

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

const abaSelecionadaDark =
  "dark:aria-selected:!text-[rgba(195,211,228,1)] dark:aria-selected:[&>div]:!border-[rgba(77,108,131,1)] dark:aria-selected:[&>div]:!bg-accent dark:aria-selected:[&>div]:!shadow-[inset_0_0_0_1px_rgba(51,69,87,1)]";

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
      <header className="agenda-header dark:bg-[rgba(12,16,27,1)]">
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

        <TabsProvider
          className="agenda-nav"
          value={area}
          onValueChange={(valor) => aoSelecionar(valor as AreaAgendamento)}
          wobbly
        >
          {areas.map(({ id, label, icon: Icon }) => (
            <TabsBtn key={id} value={id} className={abaSelecionadaDark}>
              <Icon size={16} aria-hidden />
              {label}
            </TabsBtn>
          ))}
        </TabsProvider>
      </header>

      <div className="agenda-content">
        {children}
      </div>
    </div>
  );
}
