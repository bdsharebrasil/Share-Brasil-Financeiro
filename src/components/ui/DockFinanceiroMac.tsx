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
      {/* Tooltip estilo macOS acima do ícone */}
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-md border border-white/15 bg-slate-900/95 px-2.5 py-1 text-[11px] font-medium text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
      >
        {item.rotulo}
      </span>

      <motion.button
        ref={ref}
        type="button"
        aria-label={item.rotulo}
        aria-pressed={item.ativo}
        onClick={item.aoClicar}
        style={{ width: tamanho, height: tamanho }}
        className={`flex aspect-square items-center justify-center rounded-xl border transition-colors ${item.cor} ${
          item.ativo
            ? "ring-2 ring-sky-400/80 shadow-lg"
            : "border-white/15 hover:border-white/30"
        }`}
      >
        {item.icone}
      </motion.button>

      {/* Pontinho indicador de menu ativo (estilo macOS) */}
      <span
        aria-hidden="true"
        className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
          item.ativo ? "bg-sky-400 opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function DockFinanceiroMac({ itens }: { itens: ItemDock[] }) {
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);

  return (
    <nav
      aria-label="Menu rápido financeiro"
      className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 print:hidden"
    >
      <motion.div
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
        className="flex h-[62px] items-end gap-2.5 rounded-2xl border border-slate-700/70 bg-slate-900/80 px-3 pb-2 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
      >
        {itens.map((item) => (
          <DockItemMac key={item.id} mouseX={mouseX} item={item} />
        ))}
      </motion.div>
    </nav>
  );
}