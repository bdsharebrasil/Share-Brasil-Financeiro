"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
  cor: string;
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
  const tamanhoSincrono = useTransform(distancia, [-110, 0, 110], [42, 60, 42]);
  const tamanho = useSpring(tamanhoSincrono, {
    mass: 0.1,
    stiffness: 170,
    damping: 13,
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
        aria-label={item.rotulo}
        aria-pressed={item.ativo}
        title={item.rotulo}
        onClick={(evento) => aoSelecionar(evento.currentTarget)}
        style={{
          width: reduzirMovimento ? 48 : tamanho,
          height: reduzirMovimento ? 48 : tamanho,
        }}
        whileTap={reduzirMovimento ? undefined : { scale: 0.94 }}
        className={`flex aspect-square items-center justify-center rounded-xl border transition-colors motion-reduce:transform-none ${item.cor} ${
          item.ativo
            ? "border-sky-400/60 ring-2 ring-sky-400/80 shadow-lg"
            : "border-white/15 hover:border-white/30"
        } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60`}
      >
        {item.icone}
      </motion.button>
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
    ? Math.max(20, Math.min(y - 36, destino.top + 24))
    : Math.max(24, y - 150);
  const destinoLargura = destino
    ? Math.min(destino.width * 0.72, 360)
    : Math.min(window.innerWidth * 0.72, 360);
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

export function DockFinanceiroMac({ itens }: { itens: ItemDockFinanceiro[] }) {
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
    if (!reduzirMovimento) {
      if (temporizadorRef.current !== null) {
        window.clearTimeout(temporizadorRef.current);
      }
      identificadorRef.current += 1;
      setTransicao({
        caminho: criarCaminhoGenie(botao),
        identificador: identificadorRef.current,
      });
      temporizadorRef.current = window.setTimeout(() => setTransicao(null), 420);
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
          animate={{ opacity: [0, 0.68, 0] }}
          transition={{ duration: 0.42, ease: "easeOut" }}
        >
          <defs>
            <linearGradient id="financeiro-genie-gradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.34" />
            </linearGradient>
          </defs>
          <motion.path
            d={transicao.caminho}
            fill="url(#financeiro-genie-gradient)"
            stroke="#38bdf8"
            strokeOpacity="0.58"
            strokeWidth="1.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.36, ease: "easeOut" }}
          />
        </motion.svg>
      )}
      <nav
        aria-label="Menu rápido financeiro"
        className="sticky bottom-4 z-40 mx-auto w-fit print:hidden"
      >
        <motion.div
          onMouseMove={(evento) => mouseX.set(evento.clientX)}
          onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
          className="flex h-[62px] items-end gap-2.5 rounded-2xl border border-slate-700/70 bg-[rgb(8,17,32)] px-3 pb-2 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-md [html:not(.dark)_&]:border-[rgba(16,19,25,1)] [html:not(.dark)_&]:bg-[#0a121d]"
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
