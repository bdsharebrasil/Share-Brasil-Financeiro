import { useRef, type ReactNode } from "react";
import { ArrowLeft, X, Plane, Users, History, Clock3, Radio } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";

export type AreaAgendamento = "agenda" | "escala" | "historico" | "horas" | "ao-vivo";

const areas = [
  { id: "agenda", label: "Agenda", icon: Plane },
  { id: "ao-vivo", label: "Ao vivo", icon: Radio },
  { id: "escala", label: "Escala", icon: Users },
  { id: "historico", label: "Histórico", icon: History },
  { id: "horas", label: "Horas voadas", icon: Clock3 },
] as const;

export const cardAgenda = "agenda-panel";
export const subcardAgenda = "agenda-inset";
export const botaoAgenda = "agenda-control agenda-primary";

function AtalhoAgenda({ destino, ativo, cursor, reduzir, aoSelecionar }: {
  destino: (typeof areas)[number];
  ativo: boolean;
  cursor: MotionValue<number>;
  reduzir: boolean;
  aoSelecionar: (area: AreaAgendamento) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const escala = useSpring(useTransform(cursor, (x) => {
    const caixa = ref.current?.getBoundingClientRect();
    if (!caixa || reduzir) return 1;
    const distancia = Math.abs(x - caixa.left - caixa.width / 2);
    return 1 + 0.28 * Math.max(0, 1 - distancia / 105);
  }), { stiffness: 260, damping: 24 });
  const Icon = destino.icon;

  return (
    <button ref={ref} type="button" className="agenda-dock-atalho"
      aria-current={ativo ? "page" : undefined} onClick={() => aoSelecionar(destino.id)}>
      <motion.span className="agenda-dock-icone" style={{ scale: reduzir ? 1 : escala }}>
        <Icon size={19} aria-hidden />
      </motion.span>
      <span>{destino.label}</span>
    </button>
  );
}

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
  const cursor = useMotionValue(Infinity);
  const reduzir = useReducedMotion() ?? false;
  const rotulo = title || (area === "agenda" ? "Agendamento de voos" : areas.find((a) => a.id === area)?.label);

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

        <nav className="agenda-nav" aria-label="Agendamento de voos"
          onPointerMove={(event) => { if (event.pointerType === "mouse") cursor.set(event.clientX); }}
          onPointerLeave={() => cursor.set(Infinity)}>
          {areas.map((destino) => (
            <AtalhoAgenda key={destino.id} destino={destino} ativo={area === destino.id}
              cursor={cursor} reduzir={reduzir} aoSelecionar={aoSelecionar} />
          ))}
        </nav>
      </header>

      <div className="agenda-content">
        {children}
      </div>
    </div>
  );
}
