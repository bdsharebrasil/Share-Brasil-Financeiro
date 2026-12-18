"use client";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import "./dock-share.css";
import { IconesDock } from "./IconesDock";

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

type TransicaoGenie = {
  caminho: string;
  identificador: number;
  largura: number;
  altura: number;
};

type ConfiguracaoDock = {
  magnification: number;
  influenceRadius: number;
  maxLift: number;
  reflectionOpacity: number;
  enableBounce: boolean;
};

type PaletaIcone = {
  top: string;
  mid: string;
  bottom: string;
  rim: string;
  glow: string;
};

const PALETAS_DOCK: PaletaIcone[] = [
  {
    // Índigo / Violeta
    top: "#6b65ff",
    mid: "#4e44ee",
    bottom: "#2f23bf",
    rim: "rgba(198, 202, 255, 0.72)",
    glow: "rgba(99, 91, 255, 0.56)",
  },
  {
    // Ciano / Teal profundo
    top: "#1f8ec0",
    mid: "#0f598a",
    bottom: "#083457",
    rim: "rgba(148, 228, 255, 0.66)",
    glow: "rgba(24, 152, 204, 0.52)",
  },
  {
    // Magenta / Framboesa
    top: "#b83094",
    mid: "#7f1764",
    bottom: "#4b0a3e",
    rim: "rgba(255, 186, 232, 0.66)",
    glow: "rgba(190, 48, 148, 0.52)",
  },
  {
    // Azul Royal
    top: "#3470ee",
    mid: "#1d49b8",
    bottom: "#0f2978",
    rim: "rgba(170, 210, 255, 0.72)",
    glow: "rgba(52, 112, 238, 0.56)",
  },
  {
    // Âmbar / Dourado
    top: "#f7b749",
    mid: "#e0861f",
    bottom: "#b3590c",
    rim: "rgba(255, 238, 198, 0.72)",
    glow: "rgba(235, 142, 32, 0.52)",
  },
  {
    // Rosa / Carmim
    top: "#cf526e",
    mid: "#a02f4b",
    bottom: "#6f1930",
    rim: "rgba(255, 200, 214, 0.66)",
    glow: "rgba(207, 82, 110, 0.52)",
  },
  {
    // Esmeralda
    top: "#1fb887",
    mid: "#0f8562",
    bottom: "#085440",
    rim: "rgba(164, 248, 220, 0.66)",
    glow: "rgba(28, 180, 130, 0.50)",
  },
  {
    // Ardósia / Lavanda
    top: "#6d78ae",
    mid: "#4e5888",
    bottom: "#333a61",
    rim: "rgba(200, 208, 255, 0.62)",
    glow: "rgba(109, 120, 174, 0.48)",
  },
];

const CONFIG_PADRAO: ConfiguracaoDock = {
  magnification: 1.3,
  influenceRadius: 120,
  maxLift: 10,
  reflectionOpacity: 0.36,
  enableBounce: true,
};

const METRICAS_DESKTOP = { baseSize: 52, gap: 10 };

function estiloPaleta(
  cor: string | undefined,
  index: number,
  paletaEspecifica?: PaletaIcone,
): CSSProperties {
  if (cor) {
    return {
      "--dock-top": `color-mix(in srgb, ${cor} 82%, #ffffff)`,
      "--dock-mid": cor,
      "--dock-bottom": `color-mix(in srgb, ${cor} 62%, #070a18)`,
      "--dock-rim": `color-mix(in srgb, ${cor} 42%, rgba(255, 255, 255, 0.78))`,
      "--dock-glow": `color-mix(in srgb, ${cor} 56%, transparent)`,
    } as CSSProperties;
  }

  const paleta = paletaEspecifica ?? PALETAS_DOCK[index % PALETAS_DOCK.length];
  return {
    "--dock-top": paleta.top,
    "--dock-mid": paleta.mid,
    "--dock-bottom": paleta.bottom,
    "--dock-rim": paleta.rim,
    "--dock-glow": paleta.glow,
  } as CSSProperties;
}

function intensidadeProximidade(distancia: number, raio: number): number {
  if (raio <= 0) return 0;
  const s = Math.max(0, 1 - Math.abs(distancia) / raio);
  return s * s * (3 - 2 * s);
}

function atualizarAlvosDock(params: {
  count: number;
  baseSize: number;
  gap: number;
  pointerX: number | null;
  settings: ConfiguracaoDock;
  outScales: number[];
  outLifts: number[];
  outZIndices: number[];
}): void {
  const {
    count,
    baseSize,
    gap,
    pointerX,
    settings,
    outScales,
    outLifts,
    outZIndices,
  } = params;

  if (pointerX === null || settings.magnification <= 1.001) {
    for (let i = 0; i < count; i++) {
      outScales[i] = 1;
      outLifts[i] = 0;
      outZIndices[i] = 3;
    }
    return;
  }

  const passo = baseSize + gap;
  const deltaEscala = settings.magnification - 1;

  for (let i = 0; i < count; i++) {
    const centroX = i * passo + baseSize / 2;
    const intensidade = intensidadeProximidade(
      pointerX - centroX,
      settings.influenceRadius,
    );
    outScales[i] = 1 + deltaEscala * intensidade;
    outLifts[i] = -settings.maxLift * intensidade;
    outZIndices[i] = 3 + Math.round(10 * intensidade);
  }
}

function avancarMola(
  valor: number,
  velocidade: number,
  alvo: number,
  dtSegundos: number,
  opcoes: {
    stiffness?: number;
    damping?: number;
    valueThreshold: number;
    velocityThreshold: number;
  },
) {
  const stiffness = opcoes.stiffness ?? 460;
  const damping = opcoes.damping ?? 36;
  const clampedDt = Math.min(0.032, Math.max(0.001, dtSegundos));
  const subDt = clampedDt * 0.5;

  let x = valor;
  let v = velocidade;

  for (let s = 0; s < 2; s++) {
    const forca = (alvo - x) * stiffness;
    const aceleracao = forca - v * damping;
    v += aceleracao * subDt;
    x += v * subDt;
  }

  if (
    Math.abs(alvo - x) < opcoes.valueThreshold &&
    Math.abs(v) < opcoes.velocityThreshold
  ) {
    return { value: alvo, velocity: 0, settled: true };
  }

  return { value: x, velocity: v, settled: false };
}

function calcularMetricasDock(
  viewportWidth: number,
  quantidade: number,
): { baseSize: number; gap: number } {
  if (viewportWidth >= 900) return METRICAS_DESKTOP;
  if (viewportWidth >= 640) return { baseSize: 48, gap: 9 };

  const count = Math.max(1, quantidade);
  const disponivel = Math.max(240, viewportWidth - 24 - 22);
  const proporcaoGap = 0.14;
  const calculado = Math.floor(
    disponivel / (count + (count - 1) * proporcaoGap),
  );
  const baseSize = Math.max(30, Math.min(46, calculado));
  const gap = Math.max(4, Math.floor(baseSize * proporcaoGap));
  return { baseSize, gap };
}

function criarCaminhoGenie(botao: HTMLButtonElement): string {
  const origem = botao.getBoundingClientRect();
  const tabela = botao
    .closest(".erp-financeiro")
    ?.querySelector(".erp-tabela-container");
  const destino = tabela?.getBoundingClientRect();
  const x = origem.left + origem.width / 2;
  const y = origem.top + origem.height / 2;
  const destinoY = destino ? Math.max(20, y - 60) : Math.max(24, y - 60);
  const destinoLargura = destino
    ? Math.min(destino.width * 0.72, 110)
    : Math.min(window.innerWidth * 0.72, 110);
  const metadeOrigem = Math.max(origem.width / 2, 16);
  const metadeDestino = destinoLargura / 2;
  const xEsquerda = Math.max(
    12,
    Math.min(window.innerWidth - 12, x - metadeDestino),
  );
  const xDireita = Math.max(
    12,
    Math.min(window.innerWidth - 12, x + metadeDestino),
  );
  const controleY = destinoY + (y - destinoY) * 0.55;

  return [
    `M ${x - metadeOrigem} ${y}`,
    `C ${x - metadeOrigem} ${controleY}, ${xEsquerda} ${controleY}, ${xEsquerda} ${destinoY}`,
    `L ${xDireita} ${destinoY}`,
    `C ${xDireita} ${controleY}, ${x + metadeOrigem} ${controleY}, ${x + metadeOrigem} ${y}`,
    "Z",
  ].join(" ");
}

const ReflexosPrateleira = memo(function ReflexosPrateleira({
  itens,
  baseSize,
  gap,
  larguraLinha,
  topoReflexo,
  opacidade,
}: {
  itens: ItemDockFinanceiro[];
  baseSize: number;
  gap: number;
  larguraLinha: number;
  topoReflexo: number;
  opacidade: number;
}) {
  return (
    <div
      className="share-dock-reflections"
      style={{
        top: `${topoReflexo}px`,
        width: `${larguraLinha}px`,
        gap: `${gap}px`,
        opacity: opacidade,
      }}
    >
      {itens.map((item, index) => {
        const configuracao = IconesDock[item.id];

        return (
          <div
            key={item.id}
            className="share-dock-reflection-item"
            style={{
              width: `${baseSize}px`,
              height: `${baseSize}px`,
            }}
          >
            <div
              className="share-dock-squircle share-dock-squircle--reflection"
              data-active={item.ativo ? "true" : "false"}
              style={estiloPaleta(item.cor, index, configuracao?.paleta)}
            >
              {configuracao?.icone ?? item.icone}
            </div>
          </div>
        );
      })}
    </div>
  );
});

export function DockFinanceiroMac({
  itens,
  variante = "financeiro",
  ariaLabel,
}: {
  itens: ItemDockFinanceiro[];
  variante?: "financeiro" | "operacoes";
  ariaLabel?: string;
}) {
  const gradientId = useId();
  const count = itens.length;

  const [metricas, setMetricas] = useState(METRICAS_DESKTOP);
  const [transicao, setTransicao] = useState<TransicaoGenie | null>(null);

  const rowRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const visualRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const animRafRef = useRef(0);
  const bounceRafRef = useRef(0);
  const bounceTimerRef = useRef<number | null>(null);
  const genieTimerRef = useRef<number | null>(null);
  const genieIdRef = useRef(0);

  const rowRectRef = useRef<{ left: number; width: number } | null>(null);
  const reduceMotionRef = useRef(false);
  const pendingClientXRef = useRef<number | null>(null);
  const pointerActiveRef = useRef(false);

  const currentScalesRef = useRef<number[]>([]);
  const scaleVelsRef = useRef<number[]>([]);
  const targetScalesRef = useRef<number[]>([]);
  const currentLiftsRef = useRef<number[]>([]);
  const liftVelsRef = useRef<number[]>([]);
  const targetLiftsRef = useRef<number[]>([]);
  const targetZIndicesRef = useRef<number[]>([]);
  const lastZIndicesRef = useRef<number[]>([]);
  const lastFrameTimeRef = useRef(0);

  if (currentScalesRef.current.length !== count) {
    currentScalesRef.current = new Array(count).fill(1);
    scaleVelsRef.current = new Array(count).fill(0);
    targetScalesRef.current = new Array(count).fill(1);
    currentLiftsRef.current = new Array(count).fill(0);
    liftVelsRef.current = new Array(count).fill(0);
    targetLiftsRef.current = new Array(count).fill(0);
    targetZIndicesRef.current = new Array(count).fill(3);
    lastZIndicesRef.current = new Array(count).fill(3);
  }

  const { baseSize, gap } = metricas;

  const configEfetiva = useMemo<ConfiguracaoDock>(() => {
    const fator = baseSize / METRICAS_DESKTOP.baseSize;
    return {
      ...CONFIG_PADRAO,
      influenceRadius: CONFIG_PADRAO.influenceRadius * Math.max(0.65, fator),
      maxLift: Math.round(CONFIG_PADRAO.maxLift * Math.max(0.55, fator)),
    };
  }, [baseSize]);

  const geometryRef = useRef({ baseSize, gap, configEfetiva, count });
  geometryRef.current = { baseSize, gap, configEfetiva, count };

  const medirLinha = useCallback(() => {
    const el = rowRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    rowRectRef.current = { left: rect.left, width: rect.width };
    return rowRectRef.current;
  }, []);

  useEffect(() => {
    const atualizarViewport = () => {
      rowRectRef.current = null;
      const next = calcularMetricasDock(window.innerWidth, count);
      setMetricas((prev) =>
        prev.baseSize === next.baseSize && prev.gap === next.gap ? prev : next,
      );
    };

    atualizarViewport();
    window.addEventListener("resize", atualizarViewport);

    const rowEl = rowRef.current;
    let observer: ResizeObserver | null = null;
    if (rowEl && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        rowRectRef.current = null;
      });
      observer.observe(rowEl);
    }

    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    if (mq) {
      reduceMotionRef.current = mq.matches;
      const onMotionChange = (e: MediaQueryListEvent) => {
        reduceMotionRef.current = e.matches;
      };
      mq.addEventListener("change", onMotionChange);
      return () => {
        window.removeEventListener("resize", atualizarViewport);
        observer?.disconnect();
        mq.removeEventListener("change", onMotionChange);
      };
    }

    return () => {
      window.removeEventListener("resize", atualizarViewport);
      observer?.disconnect();
    };
  }, [count]);

  const aplicarAlvos = useCallback((relativeX: number | null) => {
    const g = geometryRef.current;
    atualizarAlvosDock({
      count: g.count,
      baseSize: g.baseSize,
      gap: g.gap,
      pointerX: relativeX,
      settings: g.configEfetiva,
      outScales: targetScalesRef.current,
      outLifts: targetLiftsRef.current,
      outZIndices: targetZIndicesRef.current,
    });

    for (let i = 0; i < g.count; i++) {
      const nextZ = targetZIndicesRef.current[i];
      if (lastZIndicesRef.current[i] !== nextZ) {
        lastZIndicesRef.current[i] = nextZ;
        const slot = slotRefs.current[i];
        if (slot) slot.style.zIndex = String(nextZ);
      }
    }
  }, []);

  const passoAnimacao = useCallback(
    (now: number) => {
      if (pointerActiveRef.current && pendingClientXRef.current !== null) {
        const rect = rowRectRef.current ?? medirLinha();
        if (rect) aplicarAlvos(pendingClientXRef.current - rect.left);
        pendingClientXRef.current = null;
      }

      const prevTime = lastFrameTimeRef.current || now - 16.667;
      const dt = (now - prevTime) / 1000;
      lastFrameTimeRef.current = now;

      let continuar = false;
      const total = geometryRef.current.count;

      for (let i = 0; i < total; i++) {
        const prevScale = currentScalesRef.current[i];
        const prevLift = currentLiftsRef.current[i];

        const sStep = avancarMola(
          prevScale,
          scaleVelsRef.current[i],
          targetScalesRef.current[i],
          dt,
          { valueThreshold: 0.0005, velocityThreshold: 0.002 },
        );
        const lStep = avancarMola(
          prevLift,
          liftVelsRef.current[i],
          targetLiftsRef.current[i],
          dt,
          { valueThreshold: 0.02, velocityThreshold: 0.08 },
        );

        currentScalesRef.current[i] = sStep.value;
        scaleVelsRef.current[i] = sStep.velocity;
        currentLiftsRef.current[i] = lStep.value;
        liftVelsRef.current[i] = lStep.velocity;

        if (!sStep.settled || !lStep.settled) continuar = true;

        if (
          sStep.value !== prevScale ||
          lStep.value !== prevLift ||
          !sStep.settled ||
          !lStep.settled
        ) {
          const visual = visualRefs.current[i];
          if (visual) {
            visual.style.transform = `translate3d(0, ${lStep.value.toFixed(2)}px, 0) scale(${sStep.value.toFixed(4)})`;
          }
        }
      }

      if (continuar) {
        animRafRef.current = requestAnimationFrame(passoAnimacao);
      } else {
        animRafRef.current = 0;
        lastFrameTimeRef.current = 0;
      }
    },
    [aplicarAlvos, medirLinha],
  );

  const garantirLoop = useCallback(() => {
    const total = geometryRef.current.count;

    if (reduceMotionRef.current) {
      for (let i = 0; i < total; i++) {
        currentScalesRef.current[i] = 1;
        currentLiftsRef.current[i] = 0;
        scaleVelsRef.current[i] = 0;
        liftVelsRef.current[i] = 0;
        const visual = visualRefs.current[i];
        if (visual) visual.style.transform = "translate3d(0, 0, 0) scale(1)";
      }
      return;
    }

    if (!animRafRef.current) {
      lastFrameTimeRef.current = 0;
      animRafRef.current = requestAnimationFrame(passoAnimacao);
    }
  }, [passoAnimacao]);

  const resetDock = useCallback(() => {
    pointerActiveRef.current = false;
    pendingClientXRef.current = null;
    aplicarAlvos(null);
    garantirLoop();
  }, [aplicarAlvos, garantirLoop]);



  const handlePointerEnter = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      medirLinha();
      pointerActiveRef.current = true;
      pendingClientXRef.current = e.clientX;
      garantirLoop();
    },
    [medirLinha, garantirLoop],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      pointerActiveRef.current = true;
      pendingClientXRef.current = e.clientX;
      garantirLoop();
    },
    [garantirLoop],
  );

  const handleFocus = useCallback(
    (index: number) => {
      if (reduceMotionRef.current) return;
      pointerActiveRef.current = false;
      pendingClientXRef.current = null;
      aplicarAlvos(index * (baseSize + gap) + baseSize / 2);
      garantirLoop();
    },
    [baseSize, gap, aplicarAlvos, garantirLoop],
  );

  function selecionar(
    item: ItemDockFinanceiro,
    index: number,
    botao: HTMLButtonElement,
  ) {
    const ponteiroFino =
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    if (CONFIG_PADRAO.enableBounce && !reduceMotionRef.current) {
      if (bounceRafRef.current) cancelAnimationFrame(bounceRafRef.current);
      if (bounceTimerRef.current !== null) {
        window.clearTimeout(bounceTimerRef.current);
      }
      for (let i = 0; i < count; i++) {
        buttonRefs.current[i]?.classList.remove("animate-share-dock-bounce");
      }
      bounceRafRef.current = requestAnimationFrame(() => {
        bounceRafRef.current = 0;
        const btn = buttonRefs.current[index];
        if (!btn) return;
        btn.classList.add("animate-share-dock-bounce");
        bounceTimerRef.current = window.setTimeout(() => {
          btn.classList.remove("animate-share-dock-bounce");
          bounceTimerRef.current = null;
        }, 560);
      });
    }

    if (!reduceMotionRef.current && !item.ativo && ponteiroFino) {
      if (genieTimerRef.current !== null) {
        window.clearTimeout(genieTimerRef.current);
      }
      genieIdRef.current += 1;
      setTransicao({
        caminho: criarCaminhoGenie(botao),
        identificador: genieIdRef.current,
        largura: window.innerWidth,
        altura: window.innerHeight,
      });
      genieTimerRef.current = window.setTimeout(() => {
        setTransicao(null);
        genieTimerRef.current = null;
      }, 190);
    }

    item.aoClicar();
  }

  // Base 3D fina e discreta (prateleira ~44% mais baixa que a versão anterior)
  const larguraLinha = count * baseSize + Math.max(0, count - 1) * gap;
  const shelfPadX = Math.round(baseSize * 0.22);
  const shelfTotalWidth = larguraLinha + shelfPadX * 2;
  const shelfHeight = Math.round(baseSize * 0.38);
  const shelfThickness = Math.round(baseSize * 0.1);
  const shelfFrontDeck = Math.round(baseSize * 0.16);
  const shelfRadius = Math.round(shelfHeight * 0.56);
  const iconsBottomOffset = shelfThickness + shelfFrontDeck;
  const reflectionStartTop = shelfHeight - shelfFrontDeck;
  const tooltipBottom =
    Math.round(
      baseSize * Math.max(1.22, configEfetiva.magnification) +
        configEfetiva.maxLift,
    ) + 10;

  const stageVars = {
    "--dock-pad-x": `${shelfPadX}px`,
    "--dock-shelf-offset": `${iconsBottomOffset}px`,
  } as CSSProperties;

  return (
    <>
      {transicao && (
        <svg
          key={transicao.identificador}
          aria-hidden="true"
          className="share-dock-genie print:hidden"
          viewBox={`0 0 ${transicao.largura} ${transicao.altura}`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--app-info-solid)"
                stopOpacity="0"
              />
              <stop
                offset="100%"
                stopColor="var(--app-info-solid)"
                stopOpacity="0.34"
              />
            </linearGradient>
          </defs>
          <path
            d={transicao.caminho}
            pathLength={100}
            fill={`url(#${gradientId})`}
            stroke="var(--app-info-solid)"
            strokeOpacity="0.30"
            strokeWidth="1.5"
            className="share-dock-genie-path"
          />
        </svg>
      )}

      <nav
        aria-label={ariaLabel ?? "Menu rápido financeiro"}
        className={`share-dock share-dock--${variante} print:hidden`}
      >
        <div
          className="share-dock-stage"
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetDock}
          style={stageVars}
        >
          {/* Prateleira 3D fina e discreta */}
          <div
            aria-hidden="true"
            className="share-dock-shelf"
            style={{
              width: `${shelfTotalWidth}px`,
              height: `${shelfHeight + shelfThickness}px`,
            }}
          >
            <div
              className="share-dock-slab"
              style={{
                height: `${shelfHeight + shelfThickness}px`,
                borderRadius: `${shelfRadius}px`,
              }}
            >
              {configEfetiva.reflectionOpacity > 0 && (
                <ReflexosPrateleira
                  itens={itens}
                  baseSize={baseSize}
                  gap={gap}
                  larguraLinha={larguraLinha}
                  topoReflexo={reflectionStartTop}
                  opacidade={configEfetiva.reflectionOpacity}
                />
              )}

              <div className="share-dock-pillar share-dock-pillar--left" />
              <div className="share-dock-pillar share-dock-pillar--right" />
            </div>

            <div
              className="share-dock-deck-rim"
              style={{
                height: `${shelfHeight}px`,
                borderRadius: `${shelfRadius}px`,
              }}
            />

            <div
              className="share-dock-specular-lip"
              style={{ top: `${shelfHeight - 1}px` }}
            />
          </div>

          {/* Linha de ícones coloridos 3D */}
          <div
            ref={rowRef}
            className="share-dock-row"
            style={{
              width: `${larguraLinha}px`,
              gap: `${gap}px`,
            }}
          >
            {itens.map((item, index) => {
              const configuracao = IconesDock[item.id];
              const paletaVars = estiloPaleta(item.cor, index, configuracao?.paleta);

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    slotRefs.current[index] = el;
                  }}
                  data-active={item.ativo ? "true" : "false"}
                  className="share-dock-slot"
                  style={{
                    ...paletaVars,
                    width: `${baseSize}px`,
                    height: `${baseSize}px`,
                    zIndex: 3,
                  }}
                >
                  <span
                    role="tooltip"
                    className="share-dock-tooltip"
                    style={{ bottom: `${tooltipBottom}px` }}
                  >
                    {item.rotulo}
                  </span>

                  <button
                    ref={(el) => {
                      buttonRefs.current[index] = el;
                    }}
                    type="button"
                    aria-label={
                      item.aviso
                        ? `${item.rotulo}, ${item.aviso} pendências`
                        : item.rotulo
                    }
                    aria-pressed={item.ativo}
                    data-area={item.id}
                    title={item.rotulo}
                    onFocus={() => handleFocus(index)}
                    onBlur={resetDock}
                    onClick={(evento) =>
                      selecionar(item, index, evento.currentTarget)
                    }
                    className="share-dock-button"
                  >
                    <span
                      ref={(el) => {
                        visualRefs.current[index] = el;
                      }}
                      className="share-dock-visual"
                    >
                      <span
                        className="share-dock-squircle"
                        data-active={item.ativo ? "true" : "false"}
                      >
                        {configuracao?.icone ?? item.icone}
                      </span>
                      {!!item.aviso && (
                        <span className="share-dock-badge" aria-hidden="true">
                          {item.aviso}
                        </span>
                      )}
                    </span>
                  </button>

                  {item.rotuloMobile && (
                    <span
                      className="share-dock-mobile-label"
                      data-active={item.ativo ? "true" : "false"}
                      aria-hidden="true"
                    >
                      {item.rotuloMobile}
                    </span>
                  )}

                  <span
                    aria-hidden="true"
                    className="share-dock-indicator"
                    data-active={item.ativo ? "true" : "false"}
                    style={{
                      bottom: `-${Math.max(5, Math.round(shelfFrontDeck * 0.78))}px`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}