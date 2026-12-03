"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import "./dock-share.css";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";

export type ItemDockFinanceiro = {
  id: string;
  rotulo: string;
  icone: ReactNode;
  cor?: string;
  aviso?: number;
  rotuloMobile?: string;
  ativo: boolean;
  aoClicar: () => void;
};

type TransicaoGenie = { caminho: string; identificador: number };

function DockItemMac({
  mouseX,
  item,
  aoSelecionar,
  reduzirMovimento,
}: {
  mouseX: MotionValue<number>;
  item: ItemDockFinanceiro;
  aoSelecionar: (botao: HTMLButtonElement) => void;
  reduzirMovimento: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  const distancia = useTransform(mouseX, (valor) => {
    const limites = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return valor - limites.x - limites.width / 2;
  });
  const tamanhoSincrono = useTransform(distancia, [-125, 0, 125], [54, 66, 54]);
  const tamanho = useSpring(tamanhoSincrono, {
    mass: 0.1,
    stiffness: 170,
    damping: 19,
  });

  return (
    <div className="group relative flex flex-col items-center">
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-9 z-50 whitespace-nowrap rounded-md border border-white/15 bg-slate-900/95 px-2.5 py-1 text-[11px] font-medium text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {item.rotulo}
      </span>
      <motion.button
        ref={ref}
        type="button"
        aria-label={item.aviso ? `${item.rotulo}, ${item.aviso} pendências` : item.rotulo}
        aria-pressed={item.ativo}
        data-area={item.id}
        title={item.rotulo}
        onClick={(evento) => aoSelecionar(evento.currentTarget)}
        style={{
          width: reduzirMovimento ? 54 : tamanho,
          height: reduzirMovimento ? 54 : tamanho,
        }}
        whileTap={reduzirMovimento ? undefined : { scale: 0.94 }}
        className={`share-dock-button relative flex aspect-square items-center justify-center rounded-2xl border transition-colors motion-reduce:transform-none ${
          item.ativo
            ? "border-white/60 ring-2 ring-white/40 shadow-md"
            : "border-white/15 hover:border-white/30"
        } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60`}
      >
        {item.icone}
        {!!item.aviso && <span className="share-dock-badge" aria-hidden="true">{item.aviso}</span>}
      </motion.button>
      {item.rotuloMobile && <span className="share-dock-mobile-label" aria-hidden="true">{item.rotuloMobile}</span>}
      <span
        aria-hidden="true"
        className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
          item.ativo ? "bg-sky-400 opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function criarCaminhoGenie(botao: HTMLButtonElement): string {
  const origem = botao.getBoundingClientRect();
  const tabela = botao.closest(".erp-financeiro")?.querySelector(".erp-tabela-container");
  const destino = tabela?.getBoundingClientRect();
  const x = origem.left + origem.width / 2;
  const y = origem.top + origem.height / 2;
  const destinoY = destino
    ? Math.max(20, y - 60)
    : Math.max(24, y - 60);
  const destinoLargura = destino
    ? Math.min(destino.width * 0.72, 110)
    : Math.min(window.innerWidth * 0.72, 110);
  const metadeOrigem = Math.max(origem.width / 2, 16);
  const metadeDestino = destinoLargura / 2;
  const xEsquerda = Math.max(12, Math.min(window.innerWidth - 12, x - metadeDestino));
  const xDireita = Math.max(12, Math.min(window.innerWidth - 12, x + metadeDestino));
  const controleY = destinoY + (y - destinoY) * 0.55;

  return [
    `M ${x - metadeOrigem} ${y}`,
    `C ${x - metadeOrigem} ${controleY}, ${xEsquerda} ${controleY}, ${xEsquerda} ${destinoY}`,
    `L ${xDireita} ${destinoY}`,
    `C ${xDireita} ${controleY}, ${x + metadeOrigem} ${controleY}, ${x + metadeOrigem} ${y}`,
    "Z",
  ].join(" ");
}

export function DockFinanceiroMac({ itens, variante = "financeiro", ariaLabel }: { itens: ItemDockFinanceiro[]; variante?: "financeiro" | "operacoes"; ariaLabel?: string }) {
  const gradientId = useId();
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);
  const reduzirMovimento = useReducedMotion();
  const [transicao, setTransicao] = useState<TransicaoGenie | null>(null);
  const temporizadorRef = useRef<number | null>(null);
  const identificadorRef = useRef(0);

  useEffect(
    () => () => {
      if (temporizadorRef.current !== null) {
        window.clearTimeout(temporizadorRef.current);
      }
    },
    [],
  );

  function selecionar(item: ItemDockFinanceiro, botao: HTMLButtonElement) {
    if (!reduzirMovimento && !item.ativo && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      if (temporizadorRef.current !== null) {
        window.clearTimeout(temporizadorRef.current);
      }
      identificadorRef.current += 1;
      setTransicao({
        caminho: criarCaminhoGenie(botao),
        identificador: identificadorRef.current,
      });
      temporizadorRef.current = window.setTimeout(() => setTransicao(null), 190);
    }

    item.aoClicar();
  }

  return (
    <>
      {transicao && (
        <motion.svg
          key={transicao.identificador}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 size-full print:hidden"
          viewBox={`0 0 ${window.innerWidth} ${window.innerHeight}`}
          preserveAspectRatio="none"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.25, 0] }}
          transition={{ duration: 0.19, ease: "easeOut" }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--app-info-solid)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--app-info-solid)" stopOpacity="0.34" />
            </linearGradient>
          </defs>
          <motion.path
            d={transicao.caminho}
            fill={`url(#${gradientId})`}
            stroke="var(--app-info-solid)"
            strokeOpacity="0.30"
            strokeWidth="1.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          />
        </motion.svg>
      )}
      <nav
        aria-label={ariaLabel ?? "Menu rápido financeiro"}
        className={`share-dock share-dock--${variante} print:hidden`}
      >
        <motion.div
          onPointerMove={(evento) => { if (evento.pointerType === "mouse") mouseX.set(evento.clientX); }}
          onPointerLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
          className="share-dock-track"
        >
          {itens.map((item) => (
            <DockItemMac
              key={item.id}
              mouseX={mouseX}
              item={item}
              reduzirMovimento={Boolean(reduzirMovimento)}
              aoSelecionar={(botao) => selecionar(item, botao)}
            />
          ))}
        </motion.div>
      </nav>
    </>
  );
}
