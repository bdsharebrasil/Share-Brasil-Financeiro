
type ItemDock = {
  id: string;
  rotulo: string;
  icone: React.ReactNode;
  cor: string;
  ativo: boolean;
  aoClicar: () => void;
};

function DockItemMac({
  mouseX,
  item,
}: {
  mouseX: ReturnType<typeof useMotionValue<number>>;
  item: ItemDock;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  const distancia = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? {
      x: 0,
      width: 0,
    };

    return val - bounds.x - bounds.width / 2;
  });

  const tamanhoSync = useTransform(
    distancia,
    [-110, 0, 110],
    [42, 60, 42]
  );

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
          border border-slate-600/80
          bg-slate-800
          px-3 py-1.5
          text-[11px] font-medium text-slate-100
          opacity-0 shadow-lg
          transition-all duration-150
          group-hover:opacity-100
          group-focus-within:opacity-100
        "
      >
        {item.rotulo}
      </span>

      {/* Botão do Dock */}
      <motion.button
        ref={ref}
        type="button"
        aria-label={item.rotulo}
        aria-pressed={item.ativo}
        onClick={item.aoClicar}
        style={{
          width: tamanho,
          height: tamanho,
        }}
        whileTap={{ scale: 0.94 }}
        className={`
          relative isolate flex aspect-square
          items-center justify-center
          overflow-hidden rounded-xl border
          transition-colors duration-200
          shadow-sm

          before:pointer-events-none
          before:absolute before:inset-0
          before:rounded-[inherit]
          before:bg-current
          before:transition-opacity
          before:duration-200
          before:content-['']

          ${item.cor}

          ${
            item.ativo
              ? `
                border-sky-400/60
                ring-1 ring-sky-400/40
                before:opacity-[0.28]
                shadow-md
              `
              : `
                border-white/20
                before:opacity-[0.16]
                hover:before:opacity-[0.24]
                hover:border-white/35
              `
          }

          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-sky-400/60
        `}
      >
        <span className="relative z-10 flex items-center justify-center">
          {item.icone}
        </span>
      </motion.button>

      {/* Indicador do menu ativo */}
      <span
        aria-hidden="true"
        className={`
          mt-1.5 h-1 w-1 rounded-full
          transition-all duration-200
          ${
            item.ativo
              ? "bg-sky-400 opacity-100"
              : "opacity-0"
          }
        `}
      />
    </div>
  );
}

function DockFinanceiroMac({
  itens,
}: {
  itens: ItemDock[];
}) {
  const mouseX = useMotionValue(
    Number.POSITIVE_INFINITY
  );

  return (
    <nav
      aria-label="Menu rápido financeiro"
      className="
        fixed bottom-4 left-1/2 z-40
        -translate-x-1/2
        print:hidden
      "
    >
      <motion.div
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() =>
          mouseX.set(Number.POSITIVE_INFINITY)
        }
        className="
          flex h-[66px] items-end gap-2.5
          rounded-2xl

          border border-slate-600/80

          bg-gradient-to-b
          from-slate-800/95
          to-slate-900/95

          px-3.5 pb-2

          shadow-xl
          shadow-black/30

          backdrop-blur-lg
        "
      >
        {itens.map((item) => (
          <DockItemMac
            key={item.id}
            mouseX={mouseX}
            item={item}
          />
        ))}
      </motion.div>
    </nav>
  );
}
