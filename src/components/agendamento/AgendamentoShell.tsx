import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, CalendarDays, History, Radio, Timer, Users, X } from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";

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

function AtalhoAgenda({ destino, ativo, cursor, reduzir, pendentes, aoSelecionar }: {
  destino: (typeof areas)[number];
  ativo: boolean;
  cursor: MotionValue<number>;
  reduzir: boolean;
  pendentes: number;
  aoSelecionar: (area: AreaAgendamento) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const escala = useSpring(useTransform(cursor, (x) => {
    const caixa = ref.current?.getBoundingClientRect();
    if (!caixa) return 1;
    const distancia = Math.abs(x - caixa.left - caixa.width / 2);
    return 1 + (24 / 50) * Math.max(0, 1 - distancia / 130);
  }), { stiffness: 290, damping: 25 });
  const Icon = destino.icon;
  const aviso = destino.id === "agenda" && pendentes > 0;

  return (
    <button ref={ref} type="button" className="agenda-dock-atalho" data-area={destino.id}
      aria-label={aviso ? destino.label + ", " + pendentes + (pendentes === 1 ? " solicitação pendente" : " solicitações pendentes") : destino.label}
      aria-current={ativo ? "page" : undefined} onClick={() => aoSelecionar(destino.id)}>
      <span className="agenda-dock-tooltip" aria-hidden>{destino.label}</span>
      <motion.span className="agenda-dock-icone" style={{ scale: reduzir ? 1 : escala }}>
        <Icon size={23} aria-hidden />
        {aviso && <span className="agenda-dock-badge" aria-hidden>{pendentes}</span>}
      </motion.span>
      <span className="agenda-dock-mobile" aria-hidden>{destino.mobile}</span>
    </button>
  );
}

type JornadaAtiva = { inicio: string; rotulo: string; aoAbrir: () => void };

function Cronometro({ jornada }: { jornada?: JornadaAtiva }) {
  const [agora, setAgora] = useState(Date.now);
  const inicio = jornada?.inicio;
  useEffect(() => {
    if (!inicio) return;
    setAgora(Date.now());
    const timer = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [inicio]);
  const data = inicio?.replace(" ", "T");
  const desde = data ? Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(data) ? data : data + "Z") : NaN;
  const segundos = Math.max(0, Math.floor((agora - desde) / 1000));
  const tempo = Number.isFinite(segundos)
    ? [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60].map(n => String(n).padStart(2, "0")).join(":")
    : "—";
  return jornada ? (
    <button className="agenda-control agenda-cronometro" onClick={jornada.aoAbrir} type="button">
      <Timer size={17} aria-hidden />
      <span>{jornada.rotulo}<strong className="block tabular-nums">{tempo}</strong></span>
    </button>
  ) : (
    <span className="agenda-cronometro text-muted-foreground"><Timer size={16} aria-hidden /> Sem jornada ativa</span>
  );
}

const painelInteiro = "polygon(0% 0%, 100% 0%, 100% 46%, 100% 100%, 0% 100%, 0% 46%)";

function quadrosGenie(painel: DOMRect, icone: DOMRect): Keyframe[] {
  const x = Math.max(0, Math.min(100, ((icone.left + icone.width / 2 - painel.left) / painel.width) * 100));
  const y = Math.max(0, Math.min(100, ((icone.top + icone.height / 2 - painel.top) / painel.height) * 100));
  const meio = `polygon(4% ${y * 0.1}%, 96% ${y * 0.1}%, 84% ${y * 0.55}%, ${x + 8}% ${y}%, ${x - 8}% ${y}%, 16% ${y * 0.55}%)`;
  const fim = `polygon(${x - 1}% ${y - 1}%, ${x + 1}% ${y - 1}%, ${x + 2}% ${y}%, ${x + 2}% ${y}%, ${x - 2}% ${y}%, ${x - 2}% ${y}%)`;
  return [{ clipPath: painelInteiro, opacity: 1 }, { clipPath: meio, opacity: 0.85 }, { clipPath: fim, opacity: 0 }];
}

export function AgendamentoShell({ area, title, detalhe, pendentes, jornada, aoSelecionar, aoVoltar, aoFechar, children }: {
  area: AreaAgendamento;
  title?: string;
  detalhe: boolean;
  pendentes: number;
  jornada?: JornadaAtiva;
  aoSelecionar: (area: AreaAgendamento) => void;
  aoVoltar: () => void;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const cursor = useMotionValue(Infinity);
  const reduzir = useReducedMotion() ?? false;
  const painel = useRef<HTMLDivElement>(null);
  const cabecalho = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const animacao = useRef<Animation | null>(null);
  useEffect(() => () => animacao.current?.cancel(), []);

  const trocar = async (destino: AreaAgendamento) => {
    const navegar = () => {
      aoSelecionar(destino);
      cabecalho.current?.scrollIntoView({ block: "start", behavior: "instant" });
    };
    if (animacao.current) {
      animacao.current.cancel();
      animacao.current = null;
      navegar();
      return;
    }
    const corpo = painel.current;
    const atual = nav.current?.querySelector("[aria-current=page]");
    const proximo = nav.current?.querySelector('[data-area="' + destino + '"]');
    if (reduzir || destino === area || !corpo?.animate || !atual || !proximo) {
      navegar();
      return;
    }
    const fechar = corpo.animate(quadrosGenie(corpo.getBoundingClientRect(), atual.getBoundingClientRect()), {
      duration: 210, easing: "ease-in", fill: "both",
    });
    animacao.current = fechar;
    try { await fechar.finished; } catch { return; }
    if (animacao.current !== fechar) return;
    flushSync(navegar);
    fechar.cancel();
    const abrir = corpo.animate(quadrosGenie(corpo.getBoundingClientRect(), proximo.getBoundingClientRect()).reverse(), {
      duration: 260, easing: "ease-out",
    });
    animacao.current = abrir;
    try { await abrir.finished; } catch { /* A navegação pode desmontar o painel. */ }
    if (animacao.current === abrir) animacao.current = null;
  };

  return (
    <div className="agenda-shell">
      <header ref={cabecalho} className="agenda-header">
        <div className="flex min-w-0 items-center gap-2.5">
          <button type="button" aria-label={detalhe ? "Voltar para a lista" : "Fechar agendamento"}
            onClick={detalhe ? aoVoltar : aoFechar} className="agenda-control agenda-back">
            {detalhe ? <ArrowLeft size={18} aria-hidden /> : <X size={18} aria-hidden />}
          </button>
          <div className="min-w-0">
            {title && <span className="text-xs text-muted-foreground">{areas.find(a => a.id === area)?.label}</span>}
            <h1 className="break-words text-lg font-bold tracking-tight sm:text-2xl">{title || areas.find(a => a.id === area)?.label}</h1>
          </div>
        </div>
        <Cronometro jornada={jornada} />
      </header>
      <div ref={painel} className="agenda-content">{children}</div>
      <nav ref={nav} className="agenda-nav" aria-label="Agendamento de voos"
        onPointerMove={e => { if (e.pointerType === "mouse") cursor.set(e.clientX); }}
        onPointerLeave={() => cursor.set(Infinity)}>
        {areas.map(destino => <AtalhoAgenda key={destino.id} destino={destino}
          ativo={area === destino.id} cursor={cursor} reduzir={reduzir} pendentes={pendentes} aoSelecionar={trocar} />)}
      </nav>
    </div>
  );
}
