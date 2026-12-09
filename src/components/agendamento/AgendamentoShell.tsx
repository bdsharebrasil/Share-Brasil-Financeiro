import { useRef, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, CalendarPlus, History, Radio, Timer, Users, X } from "lucide-react";
import { DockFinanceiroMac } from "@/components/ui/DockFinanceiroMac";

const areas = [
  { id: "agenda", label: "Agenda de voo", mobile: "Agenda", icon: CalendarDays },
  { id: "escala", label: "Escala", mobile: "Escala", icon: Users },
  { id: "historico", label: "Histórico", mobile: "Histórico", icon: History },
  { id: "horas", label: "Horas voadas", mobile: "Horas", icon: Timer },
  { id: "ao-vivo", label: "Ao vivo", mobile: "Ao vivo", icon: Radio },
] as const;

export type AreaAgendamento = (typeof areas)[number]["id"];
export const cardAgenda = "agenda-panel";
export const subcardAgenda = "agenda-inset";
export const botaoAgenda = "agenda-control agenda-primary";

export function AgendamentoShell({ area, title, detalhe, pendentes, aoSelecionar, aoVoltar, aoFechar, aoNovoAgendamento, children }: {
  area: AreaAgendamento;
  title?: string;
  detalhe: boolean;
  pendentes: number;
  aoSelecionar: (area: AreaAgendamento) => void;
  aoVoltar: () => void;
  aoFechar: () => void;
  aoNovoAgendamento: () => void;
  children: ReactNode;
}) {
  const cabecalho = useRef<HTMLElement>(null);
  const trocar = (destino: AreaAgendamento) => {
    aoSelecionar(destino);
    cabecalho.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };

  return (
    <div className="agenda-shell" data-agenda-detalhe={detalhe ? "true" : "false"}>
      <header ref={cabecalho} className="agenda-header">
        <div className="agenda-header-identidade flex min-w-0 items-center gap-2.5">
          <button type="button" aria-label={detalhe ? "Voltar para a lista" : "Fechar agendamento"}
            onClick={detalhe ? aoVoltar : aoFechar} className="agenda-control agenda-back">
            {detalhe ? <ArrowLeft size={18} aria-hidden /> : <X size={18} aria-hidden />}
          </button>
          <div className="min-w-0">
            {title && <span className="text-xs text-muted-foreground">{areas.find(a => a.id === area)?.label}</span>}
            <h1 className="break-words text-lg font-bold tracking-tight sm:text-2xl">{title || areas.find(a => a.id === area)?.label}</h1>
          </div>
        </div>
        <div className="agenda-header-acoes flex flex-wrap items-center gap-2">
          {area === "agenda" && !detalhe && (
            <button type="button" className={botaoAgenda} onClick={aoNovoAgendamento}>
              <CalendarPlus size={16} aria-hidden />
              Novo agendamento
            </button>
          )}
        </div>
      </header>
      <div className="agenda-content">{children}</div>
      <DockFinanceiroMac variante="operacoes" ariaLabel="Agendamento de voos" itens={areas.map(destino => ({
        id: destino.id, rotulo: destino.label, rotuloMobile: destino.mobile, ativo: area === destino.id,
        icone: <destino.icon aria-hidden="true"/>, aviso: destino.id === "agenda" ? pendentes : undefined,
        aoClicar: () => trocar(destino.id),
      }))} />
    </div>
  );
}
