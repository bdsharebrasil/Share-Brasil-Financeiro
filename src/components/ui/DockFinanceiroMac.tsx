"use client";

import { useCallback, useMemo, useRef, type ReactNode } from "react";
import {
  type MotionValue,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import {
  GenieMenu,
  type GenieApi,
  type GenieItem,
} from "@/components/genie-menu"; // ajuste o caminho

export type ItemDock = {
  id: string;
  rotulo: string;
  icone: ReactNode;
  /** Classes de cor do ícone (ex.: "text-emerald-400"), igual ao dock antigo. */
  cor: string;
  /** O que aparece dentro da janela que abre a partir deste ícone. */
  conteudo: ReactNode;
  /** Gradiente [topo, base] da barra de título da janela. */
  corBarra?: [string, string];
};

const BARRA_PADRAO: [string, string] = ["#1e293b", "#0f172a"];

function DockItemMac({
  mouseX,
  item,
  api,
}: {
  mouseX: MotionValue<number>;
  item: ItemDock;
  api: GenieApi;
}) {
  const gatilho = api.getTriggerProps(item.id);
  const { ref: gatilhoRef, ...gatilhoProps } = gatilho;
  const estado = gatilho["data-genie-state"];
  const ativo = estado === "active";
  const minimizado = estado === "minimized";

  const ref = useRef<HTMLButtonElement | null>(null);
  const setRef = useCallback(
    (el: HTMLButtonElement | null) => {
      ref.current = el;
      gatilhoRef(el);
    },
    [gatilhoRef],
  );

  const distancia = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const tamanhoSync = useTransform(distancia, [-110, 0, 110], [42, 60, 42]);
  const tamanho = useSpring(tamanhoSync, {
    mass: 0.1,
    stiffness: 170,
    damping: 13,
  });

  return (
    <div className="group relative flex flex-col items-center">
      {/* Tooltip estilo macOS */}
      <span
        role="tooltip"
        className="
          pointer-events-none absolute -top-10 z-50
          whitespace-nowrap rounded-lg
          border border-slate-600/80 bg-slate-800
          px-3 py-1.5 text-[11px] font-medium text-slate-100
          opacity-0 shadow-lg transition-all duration-150
          group-hover:opacity-100 group-focus-within:opacity-100
        "
      >
        {item.rotulo}
      </span>

      {/* Botão do Dock: o spread liga o botão ao efeito genie */}
      <motion.button
        ref={setRef}
        type="button"
        {...(gatilhoProps as object)}
        aria-label={item.rotulo}
        aria-pressed={ativo}
        style={{ width: tamanho, height: tamanho }}
        whileTap={{ scale: 0.94 }}
        className={`
          relative isolate flex aspect-square
          items-center justify-center
          overflow-hidden rounded-xl border
          transition-colors duration-200 shadow-sm

          before:pointer-events-none before:absolute before:inset-0
          before:rounded-[inherit] before:bg-current
          before:transition-opacity before:duration-200 before:content-['']

          disabled:cursor-default

          ${item.cor}

          ${
            ativo
              ? "border-sky-400/60 ring-1 ring-sky-400/40 before:opacity-[0.28] shadow-md"
              : "border-white/20 before:opacity-[0.16] hover:before:opacity-[0.24] hover:border-white/35"
          }

          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60
        `}
      >
        <span className="relative z-10 flex items-center justify-center">
          {item.icone}
        </span>
      </motion.button>

      {/* Indicador: azul = aberto, cinza = minimizado (como no macOS) */}
      <span
        aria-hidden="true"
        className={`
          mt-1.5 h-1 w-1 rounded-full transition-all duration-200
          ${
            ativo
              ? "bg-sky-400 opacity-100"
              : minimizado
                ? "bg-slate-400 opacity-100"
                : "opacity-0"
          }
        `}
      />
    </div>
  );
}

export function DockFinanceiroMac({
  itens,
  tamanhoJanela = { width: 880, height: 560 },
}: {
  itens: ItemDock[];
  /** Tamanho base das janelas. Elas se reduzem sozinhas em telas menores. */
  tamanhoJanela?: { width: number; height: number };
}) {
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);

  const itensGenie = useMemo<GenieItem[]>(
    () =>
      itens.map((i) => ({
        id: i.id,
        title: i.rotulo,
        content: i.conteudo,
        titleBar: i.corBarra ?? BARRA_PADRAO,
      })),
    [itens],
  );

  return (
    <GenieMenu
      items={itensGenie}
      windowSize={tamanhoJanela}
      // área reservada: dock embaixo (bottom-4 + 66px + folga)
      insets={{ top: 24, bottom: 104, left: 16, right: 16 }}
      // Camada fixa na tela, sem bloquear a página; só a janela e o dock recebem clique.
      className="fixed inset-0 z-40 isolate pointer-events-none print:hidden [&_[role=dialog]]:pointer-events-auto"
    >
      {(api) => (
        <nav
          aria-label="Menu rápido financeiro"
          className="absolute bottom-4 left-1/2 -translate-x-1/2"
        >
          <motion.div
            onMouseMove={(e) => mouseX.set(e.clientX)}
            onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
            className="
              flex h-[66px] items-end gap-2.5 rounded-2xl
              border border-slate-600/80
              bg-gradient-to-b from-slate-800/95 to-slate-900/95
              px-3.5 pb-2 shadow-xl shadow-black/30 backdrop-blur-lg
            "
          >
            {itens.map((item) => (
              <DockItemMac key={item.id} mouseX={mouseX} item={item} api={api} />
            ))}
          </motion.div>
        </nav>
      )}
    </GenieMenu>
  );
}

/*
USO (no lugar do dock antigo):

<DockFinanceiroMac
  itens={[
    { id: "receber", rotulo: "A receber", icone: <ArrowDownLeft />, cor: "text-emerald-400", conteudo: <ContasAReceber /> },
    { id: "pagar",   rotulo: "A pagar",   icone: <ArrowUpRight />,  cor: "text-rose-400",    conteudo: <ContasAPagar /> },
  ]}
/>
*/
