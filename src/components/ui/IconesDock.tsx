"use client";

import { useId, type ReactNode } from "react";

/**
 * Ícones "arte" do dock financeiro. Todos seguem o mesmo padrão da referência:
 * arte em viewBox 120 que preenche o squircle, peças internas separadas
 * (classes .share-dock-art-*) que se mexem no hover via dock-share.css.
 * O fundo colorido do squircle vem da paleta de cada item (ver IconesDock).
 */

export type PaletaIcone = {
  top: string;
  mid: string;
  bottom: string;
  rim: string;
  glow: string;
};

function Arte({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 120 120" className="share-dock-art" aria-hidden="true">
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Todos os lançamentos: folha de extrato com linhas entrada/saída  */
/* ------------------------------------------------------------------ */
export function IconeTodosLancamentos() {
  const uid = useId().replace(/:/g, "");
  const linhas = [
    { y: 38, cor: "#0f991a", w: 28 },
    { y: 52, cor: "#e02323", w: 22 },
    { y: 66, cor: "#14993c", w: 30 },
    { y: 80, cor: "#f73737", w: 18 },
  ];

  return (
    <Arte>
      <defs>
        <linearGradient id={`${uid}-sheet`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#c8d2f7" />
        </linearGradient>
      </defs>

      <rect
        className="share-dock-art-sheet-back"
        x="34"
        y="18"
        width="56"
        height="78"
        rx="9"
        fill="rgba(255,255,255,0.32)"
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="1"
      />

      <g className="share-dock-art-sheet">
        <rect
          x="28"
          y="24"
          width="60"
          height="76"
          rx="9"
          fill={`url(#${uid}-sheet)`}
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.2"
        />
        {linhas.map((l, i) => (
          <g key={l.y} className={`share-dock-art-row share-dock-art-row-${i + 1}`}>
            <circle cx="40" cy={l.y} r="4" fill={l.cor} />
            <rect x="50" y={l.y - 2.6} width={l.w} height="5.2" rx="2.6" fill="#7f90cc" />
          </g>
        ))}
      </g>
    </Arte>
  );
}

/* ------------------------------------------------------------------ */
/* Bandeja compartilhada por Entrada e Saída                           */
/* ------------------------------------------------------------------ */
function Bandeja() {
  return (
    <g className="share-dock-art-tray">
      <path
        d="M 26 70 V 88 C 26 92.5 29.5 96 34 96 H 86 C 90.5 96 94 92.5 94 88 V 70"
        fill="rgba(255,255,255,0.16)"
        stroke="#ffffff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Moeda({ uid, className }: { uid: string; className: string }) {
  return (
    <g className={className}>
      <circle cx="90" cy="34" r="9" fill={`url(#${uid}-coin)`} stroke="rgba(255,255,255,0.85)" strokeWidth="1.2" />
      <circle cx="90" cy="34" r="5.6" fill="none" stroke="rgba(120,70,0,0.45)" strokeWidth="1.1" />
    </g>
  );
}

function GradienteMoeda({ uid }: { uid: string }) {
  return (
    <linearGradient id={`${uid}-coin`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#fff3b8" />
      <stop offset="100%" stopColor="#d9962a" />
    </linearGradient>
  );
}

/* 2. Entrada: seta entrando na bandeja */
export function IconeEntrada() {
  const uid = useId().replace(/:/g, "");
  return (
    <Arte>
      <defs>
        <GradienteMoeda uid={uid} />
      </defs>
      <Bandeja />
      <g
        className="share-dock-art-arrow share-dock-art-arrow--in"
        fill="none"
        stroke="#ffffff"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="54" y1="24" x2="54" y2="62" />
        <polyline points="38,48 54,64 70,48" />
      </g>
      <Moeda uid={uid} className="share-dock-art-coinfly share-dock-art-coinfly--in" />
    </Arte>
  );
}

/* 3. Saída: seta saindo da bandeja */
export function IconeSaida() {
  const uid = useId().replace(/:/g, "");
  return (
    <Arte>
      <defs>
        <GradienteMoeda uid={uid} />
      </defs>
      <Bandeja />
      <g
        className="share-dock-art-arrow share-dock-art-arrow--out"
        fill="none"
        stroke="#ffffff"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="54" y1="82" x2="54" y2="30" />
        <polyline points="38,46 54,30 70,46" />
      </g>
      <Moeda uid={uid} className="share-dock-art-coinfly share-dock-art-coinfly--out" />
    </Arte>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Despesas particulares: cartão com cadeado                        */
/* ------------------------------------------------------------------ */
export function IconeDespesasParticulares() {
  const uid = useId().replace(/:/g, "");
  return (
    <Arte>
      <defs>
        <linearGradient id={`${uid}-card`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffd9a0" />
        </linearGradient>
        <linearGradient id={`${uid}-chip`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b8" />
          <stop offset="100%" stopColor="#d9962a" />
        </linearGradient>
      </defs>

      <g className="share-dock-art-card">
        <rect
          x="20"
          y="30"
          width="78"
          height="52"
          rx="9"
          fill={`url(#${uid}-card)`}
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.2"
        />
        <rect x="20" y="42" width="78" height="9" fill="rgba(120,60,0,0.55)" />
        <rect x="29" y="59" width="14" height="10" rx="2.5" fill={`url(#${uid}-chip)`} />
        <rect x="50" y="62" width="22" height="4.2" rx="2.1" fill="rgba(120,60,0,0.35)" />
      </g>

      <g className="share-dock-art-lock">
        <circle cx="86" cy="84" r="17" fill="rgba(60,25,0,0.55)" />
        <circle
          cx="86"
          cy="84"
          r="16"
          fill="rgba(255,255,255,0.12)"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2"
        />
        <path
          className="share-dock-art-shackle"
          d="M 80.5 82 V 78 A 5.5 5.5 0 0 1 91.5 78 V 82"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x="77" y="82" width="18" height="13" rx="3.2" fill="#ffffff" />
        <circle cx="86" cy="88" r="1.9" fill="rgba(120,60,0,0.7)" />
      </g>
    </Arte>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Financeiro cotista: gráfico de cotas + cotista + moeda           */
/* ------------------------------------------------------------------ */
export function IconeCotista() {
  const uid = useId().replace(/:/g, "");
  return (
    <Arte>
      <defs>
        <linearGradient id={`${uid}-pie`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#c6d2f5" />
        </linearGradient>
        <linearGradient id={`${uid}-slice`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#ffe48f" />
          <stop offset="100%" stopColor="#f0a020" />
        </linearGradient>
        <linearGradient id={`${uid}-coin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b8" />
          <stop offset="100%" stopColor="#d9962a" />
        </linearGradient>
        <clipPath id={`${uid}-badge`}>
          <circle cx="82" cy="82" r="15.2" />
        </clipPath>
      </defs>

      <g className="share-dock-art-pie">
        <path
          d="M 54 56 L 54 27 A 29 29 0 1 0 83 56 Z"
          fill={`url(#${uid}-pie)`}
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
      <path
        className="share-dock-art-slice"
        d="M 57 53 L 57 24 A 29 29 0 0 1 86 53 Z"
        fill={`url(#${uid}-slice)`}
        stroke="rgba(255,255,255,0.8)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      <g className="share-dock-art-person">
        <circle cx="82" cy="82" r="17" fill="rgba(8,14,50,0.55)" />
        <circle
          cx="82"
          cy="82"
          r="16"
          fill="rgba(255,255,255,0.12)"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2"
        />
        <g clipPath={`url(#${uid}-badge)`}>
          <path d="M 67 100 C 67 90 73 86.5 82 86.5 C 91 86.5 97 90 97 100 Z" fill="#ffffff" />
        </g>
        <circle className="share-dock-art-head" cx="82" cy="77" r="6" fill="#ffffff" />
      </g>

      <g className="share-dock-art-coin">
        <circle cx="34" cy="88" r="10" fill={`url(#${uid}-coin)`} stroke="rgba(255,255,255,0.8)" strokeWidth="1.2" />
        <circle cx="34" cy="88" r="6.4" fill="none" stroke="rgba(120,70,0,0.45)" strokeWidth="1.2" />
        <path
          d="M 34 83.8 V 92.2 M 36.6 85.8 C 35.6 84.8 32.2 84.8 32 86.6 C 31.8 88.6 36.2 88 36 90.2 C 35.8 92 32.6 92.2 31.4 90.8"
          fill="none"
          stroke="rgba(120,70,0,0.75)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </g>
    </Arte>
  );
}

/* ------------------------------------------------------------------ */
/* Mapa por id: ícone + paleta de cada item do dock                    */
/* ------------------------------------------------------------------ */
export const IconesDock: Record<string, { icone: ReactNode; paleta: PaletaIcone }> = {
  todos: {
    icone: <IconeTodosLancamentos />,
    paleta: {
      top: "#322bfc",
      mid: "#4e44ee",
      bottom: "#2f23bf",
      rim: "rgba(129, 136, 243, 0.72)",
      glow: "rgba(99, 91, 255, 0.56)",
    },
  },
  entrada: {
    icone: <IconeEntrada />,
    paleta: {
      top: "#06885f",
      mid: "#0f8562",
      bottom: "#085440",
      rim: "rgba(13, 150, 104, 0.66)",
      glow: "rgba(3, 129, 87, 0.82)",
    },
  },
  saida: {
    icone: <IconeSaida />,
    paleta: {
      top: "#f70f2e",
      mid: "#b3304a",
      bottom: "#741a31",
      rim: "rgba(243, 64, 97, 0.66)",
      glow: "rgba(167, 8, 30, 0.77)",
    },
  },
  particulares: {
    icone: <IconeDespesasParticulares />,
    paleta: {
      top: "#fcaa1e",
      mid: "#f18c18",
      bottom: "#b3590c",
      rim: "rgba(248, 193, 66, 0.9)",
      glow: "rgba(235, 142, 32, 0.52)",
    },
  },
  "financeiro-cotista": {
    icone: <IconeCotista />,
    paleta: {
      top: "#3470ee",
      mid: "#1d49b8",
      bottom: "#0f2978",
      rim: "rgba(170, 210, 255, 0.72)",
      glow: "rgba(52, 112, 238, 0.56)",
    },
  },
};
