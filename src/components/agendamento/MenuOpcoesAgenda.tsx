import { CalendarPlus, ChevronDown, Clock3, Flag, Plane } from "lucide-react";
import { useState } from "react";
import { MorphPopover, MorphPopoverContent, MorphPopoverTrigger } from "@/components/motion/popover-morph";

export function MenuOpcoesAgenda({
  aoNovaPerna,
  aoAtualizarHorarios,
  aoRegistrarHorarios,
  aoEncerrarJornada,
  aoEncerrarOperacao,
  aoVerVoo,
}: {
  aoNovaPerna?: () => void;
  aoAtualizarHorarios?: () => void;
  aoRegistrarHorarios?: () => void;
  aoEncerrarJornada?: () => void;
  aoEncerrarOperacao?: () => void;
  aoVerVoo: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const escolher = (acao: () => void) => () => {
    setAberto(false);
    acao();
  };
  const classeItem = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted";

  return (
    <MorphPopover open={aberto} onOpenChange={setAberto}>
      <MorphPopoverTrigger>
        <button type="button" className="agenda-control">
          Opções <ChevronDown size={14} aria-hidden />
        </button>
      </MorphPopoverTrigger>
      <MorphPopoverContent align="end" className="agenda-opcoes-menu w-56 p-2">
        {aoNovaPerna && (
          <button type="button" className={classeItem} onClick={escolher(aoNovaPerna)}>
            <CalendarPlus size={15} aria-hidden /> Agendar próxima etapa
          </button>
        )}
        {aoAtualizarHorarios && (
          <button type="button" className={classeItem} onClick={escolher(aoAtualizarHorarios)}>
            <Clock3 size={15} aria-hidden /> Atualizar horários
          </button>
        )}
        {aoRegistrarHorarios && (
          <button type="button" className={classeItem} onClick={escolher(aoRegistrarHorarios)}>
            <Clock3 size={15} aria-hidden /> Registrar horários
          </button>
        )}
        {aoEncerrarOperacao && (
          <button type="button" className={classeItem} onClick={escolher(aoEncerrarOperacao)}>
            <Flag size={15} aria-hidden /> Encerrar operação
          </button>
        )}
        {aoEncerrarJornada && (
          <button type="button" className={classeItem} onClick={escolher(aoEncerrarJornada)}>
            <Flag size={15} aria-hidden /> Encerrar jornada
          </button>
        )}
        <button type="button" className={classeItem} onClick={escolher(aoVerVoo)}>
          <Plane size={15} aria-hidden /> Ver voo
        </button>
      </MorphPopoverContent>
    </MorphPopover>
  );
}
