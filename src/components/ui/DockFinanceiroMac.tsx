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
  // Mede a célula imóvel, nunca o botão transformado: sem realimentação do hover.
  const ref = useRef<HTMLDivElement>(null);
  const distancia = useTransform(mouseX, (valor) => {
    const limites = ref.current?.getBoundingClientRect();
    return limites ? valor - limites.left - limites.width / 2 : Infinity;
  });
  const escalaAlvo = useTransform(distancia, [-112, -56, 0, 56, 112], [1, 1.10, 1.52, 1.10, 1]);
  const subidaAlvo = useTransform(distancia, [-112, -56, 0, 56, 112], [0, -3, -9, -3, 0]);
  const mola = { mass: 0.12, stiffness: 210, damping: 16 };
  const escala = useSpring(escalaAlvo, mola);
  const subida = useSpring(subidaAlvo, mola);
  const camada = useTransform(escala, (valor) => Math.round(valor * 10));

  return (
    <motion.div ref={ref} className="share-dock-slot group" style={{ zIndex: reduzirMovimento ? 1 : camada }}>
      <span
        role="tooltip"
        className="share-dock-tooltip"
      >
        {item.rotulo}
      </span>
      <motion.button
        type="button"
        aria-label={item.aviso ? `${item.rotulo}, ${item.aviso} pendências` : item.rotulo}
        aria-pressed={item.ativo}
        data-area={item.id}
        title={item.rotulo}
        onClick={(evento) => aoSelecionar(evento.currentTarget)}
        style={{ scale: reduzirMovimento ? 1 : escala, y: reduzirMovimento ? 0 : subida, transformOrigin: "center bottom" }}
        className={`share-dock-button relative flex aspect-square items-center justify-center rounded-xl border transition-colors motion-reduce:transform-none ${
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
        className={`share-dock-indicator ${
          item.ativo ? "opacity-100" : "opacity-0"
        }`}
      />
    </motion.div>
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
        <div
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
        </div>
      </nav>
    </>
  );
}
