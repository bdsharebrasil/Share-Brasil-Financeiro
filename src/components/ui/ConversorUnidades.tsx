"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

type CategoriaId =
  | "comprimento"
  | "massa"
  | "temperatura"
  | "volume"
  | "area"
  | "velocidade"
  | "tempo"
  | "dados";

type Unidade = {
  id: string;
  nome: string;
  simbolo: string;
  /** base = valor * f + o */
  f: number;
  o?: number;
};

type Categoria = {
  id: CategoriaId;
  rotulo: string;
  unidades: readonly Unidade[];
  deId: string;
  paraId: string;
};

type Par = { de: string; para: string };

type Precisao = { id: string; rotulo: string; casas: number | null };

/* ------------------------------------------------------------------ */
/* Dados                                                               */
/* ------------------------------------------------------------------ */

const CATEGORIAS: readonly Categoria[] = [
  {
    id: "comprimento",
    rotulo: "Comprimento",
    deId: "m",
    paraId: "ft",
    unidades: [
      { id: "mm", nome: "Milímetros", simbolo: "mm", f: 0.001 },
      { id: "cm", nome: "Centímetros", simbolo: "cm", f: 0.01 },
      { id: "m", nome: "Metros", simbolo: "m", f: 1 },
      { id: "km", nome: "Quilômetros", simbolo: "km", f: 1000 },
      { id: "in", nome: "Polegadas", simbolo: "in", f: 0.0254 },
      { id: "ft", nome: "Pés", simbolo: "ft", f: 0.3048 },
      { id: "yd", nome: "Jardas", simbolo: "yd", f: 0.9144 },
      { id: "mi", nome: "Milhas", simbolo: "mi", f: 1609.344 },
      { id: "nmi", nome: "Milhas náuticas", simbolo: "nmi", f: 1852 },
    ],
  },
  {
    id: "massa",
    rotulo: "Massa",
    deId: "kg",
    paraId: "lb",
    unidades: [
      { id: "mg", nome: "Miligramas", simbolo: "mg", f: 0.000001 },
      { id: "g", nome: "Gramas", simbolo: "g", f: 0.001 },
      { id: "kg", nome: "Quilogramas", simbolo: "kg", f: 1 },
      { id: "t", nome: "Toneladas", simbolo: "t", f: 1000 },
      { id: "oz", nome: "Onças", simbolo: "oz", f: 0.028349523125 },
      { id: "lb", nome: "Libras", simbolo: "lb", f: 0.45359237 },
      { id: "st", nome: "Stones", simbolo: "st", f: 6.35029318 },
      { id: "ton-us", nome: "Toneladas curtas (EUA)", simbolo: "ton", f: 907.18474 },
    ],
  },
  {
    id: "temperatura",
    rotulo: "Temperatura",
    deId: "c",
    paraId: "f",
    unidades: [
      { id: "c", nome: "Celsius", simbolo: "°C", f: 1, o: 0 },
      { id: "f", nome: "Fahrenheit", simbolo: "°F", f: 5 / 9, o: -160 / 9 },
      { id: "k", nome: "Kelvin", simbolo: "K", f: 1, o: -273.15 },
      { id: "r", nome: "Rankine", simbolo: "°R", f: 5 / 9, o: -273.15 },
    ],
  },
  {
    id: "volume",
    rotulo: "Volume",
    deId: "l",
    paraId: "gal-us",
    unidades: [
      { id: "ml", nome: "Mililitros", simbolo: "ml", f: 0.001 },
      { id: "l", nome: "Litros", simbolo: "L", f: 1 },
      { id: "m3", nome: "Metros cúbicos", simbolo: "m³", f: 1000 },
      { id: "tsp", nome: "Colheres de chá (EUA)", simbolo: "tsp", f: 0.00492892159375 },
      { id: "tbsp", nome: "Colheres de sopa (EUA)", simbolo: "tbsp", f: 0.01478676478125 },
      { id: "floz-us", nome: "Onças fluidas (EUA)", simbolo: "fl oz", f: 0.0295735295625 },
      { id: "cup", nome: "Xícaras (EUA)", simbolo: "cup", f: 0.2365882365 },
      { id: "pt-us", nome: "Pintas (EUA)", simbolo: "pt", f: 0.473176473 },
      { id: "gal-us", nome: "Galões (EUA)", simbolo: "gal", f: 3.785411784 },
      { id: "gal-uk", nome: "Galões (imperial)", simbolo: "gal UK", f: 4.54609 },
    ],
  },
  {
    id: "area",
    rotulo: "Área",
    deId: "m2",
    paraId: "ft2",
    unidades: [
      { id: "cm2", nome: "Centímetros quadrados", simbolo: "cm²", f: 0.0001 },
      { id: "m2", nome: "Metros quadrados", simbolo: "m²", f: 1 },
      { id: "ha", nome: "Hectares", simbolo: "ha", f: 10000 },
      { id: "km2", nome: "Quilômetros quadrados", simbolo: "km²", f: 1000000 },
      { id: "ft2", nome: "Pés quadrados", simbolo: "ft²", f: 0.09290304 },
      { id: "yd2", nome: "Jardas quadradas", simbolo: "yd²", f: 0.83612736 },
      { id: "acre", nome: "Acres", simbolo: "ac", f: 4046.8564224 },
      { id: "mi2", nome: "Milhas quadradas", simbolo: "mi²", f: 2589988.110336 },
    ],
  },
  {
    id: "velocidade",
    rotulo: "Velocidade",
    deId: "kmh",
    paraId: "kn",
    unidades: [
      { id: "ms", nome: "Metros por segundo", simbolo: "m/s", f: 1 },
      { id: "kmh", nome: "Quilômetros por hora", simbolo: "km/h", f: 1 / 3.6 },
      { id: "mph", nome: "Milhas por hora", simbolo: "mph", f: 0.44704 },
      { id: "fts", nome: "Pés por segundo", simbolo: "ft/s", f: 0.3048 },
      { id: "kn", nome: "Nós", simbolo: "kn", f: 0.5144444444444445 },
      { id: "mach", nome: "Mach (nível do mar, 15 °C)", simbolo: "Ma", f: 340.29 },
    ],
  },
  {
    id: "tempo",
    rotulo: "Tempo",
    deId: "h",
    paraId: "min",
    unidades: [
      { id: "ms", nome: "Milissegundos", simbolo: "ms", f: 0.001 },
      { id: "s", nome: "Segundos", simbolo: "s", f: 1 },
      { id: "min", nome: "Minutos", simbolo: "min", f: 60 },
      { id: "h", nome: "Horas", simbolo: "h", f: 3600 },
      { id: "d", nome: "Dias", simbolo: "d", f: 86400 },
      { id: "wk", nome: "Semanas", simbolo: "sem", f: 604800 },
      { id: "yr", nome: "Anos (juliano, 365,25 d)", simbolo: "ano", f: 31557600 },
    ],
  },
  {
    id: "dados",
    rotulo: "Dados",
    deId: "mb",
    paraId: "mib",
    unidades: [
      { id: "b", nome: "Bytes", simbolo: "B", f: 1 },
      { id: "kb", nome: "Quilobytes (10³)", simbolo: "kB", f: 1000 },
      { id: "kib", nome: "Kibibytes (2¹⁰)", simbolo: "KiB", f: 1024 },
      { id: "mb", nome: "Megabytes (10⁶)", simbolo: "MB", f: 1000000 },
      { id: "mib", nome: "Mebibytes (2²⁰)", simbolo: "MiB", f: 1048576 },
      { id: "gb", nome: "Gigabytes (10⁹)", simbolo: "GB", f: 1000000000 },
      { id: "gib", nome: "Gibibytes (2³⁰)", simbolo: "GiB", f: 1073741824 },
      { id: "tb", nome: "Terabytes (10¹²)", simbolo: "TB", f: 1000000000000 },
      { id: "tib", nome: "Tebibytes (2⁴⁰)", simbolo: "TiB", f: 1099511627776 },
    ],
  },
];

const PRECISOES: readonly Precisao[] = [
  { id: "auto", rotulo: "Auto", casas: null },
  { id: "0", rotulo: "0", casas: 0 },
  { id: "2", rotulo: "2", casas: 2 },
  { id: "4", rotulo: "4", casas: 4 },
  { id: "6", rotulo: "6", casas: 6 },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function categoriaPorId(id: CategoriaId): Categoria {
  for (const c of CATEGORIAS) if (c.id === id) return c;
  const primeira = CATEGORIAS[0];
  if (primeira === undefined) throw new Error("Nenhuma categoria definida");
  return primeira;
}

function unidadePorId(cat: Categoria, id: string): Unidade {
  for (const u of cat.unidades) if (u.id === id) return u;
  const primeira = cat.unidades[0];
  if (primeira === undefined) throw new Error(`Categoria ${cat.id} sem unidades`);
  return primeira;
}

/** Recebe número em string com ponto decimal e devolve no padrão pt-BR (1.234,56). */
function agrupar(texto: string): string {
  if (texto.includes("e") || texto.includes("E")) return texto.replace(".", ",");
  const negativo = texto.startsWith("-");
  const corpo = negativo ? texto.slice(1) : texto;
  const ponto = corpo.indexOf(".");
  const inteira = ponto === -1 ? corpo : corpo.slice(0, ponto);
  const fracao = ponto === -1 ? null : corpo.slice(ponto + 1);
  const agrupado = inteira.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const junto = fracao === null ? agrupado : `${agrupado},${fracao}`;
  return negativo ? `−${junto}` : junto;
}

function formatar(n: number, casas: number | null): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (casas === null) {
    const r = Number(n.toPrecision(10));
    if (r !== 0 && (Math.abs(r) >= 1e15 || Math.abs(r) < 1e-6)) {
      return r.toExponential(4).replace(".", ",");
    }
    return agrupar(String(r));
  }
  if (n !== 0 && (abs >= 1e15 || abs < 1e-6)) {
    return n.toExponential(casas).replace(".", ",");
  }
  return agrupar(n.toFixed(casas));
}

/** Texto simples (sem separador de milhar) para a área de transferência. */
function textoPuro(n: number, casas: number | null): string {
  if (!Number.isFinite(n)) return "";
  const s = casas === null ? String(Number(n.toPrecision(10))) : n.toFixed(casas);
  return s.replace(".", ",");
}

/** resultado = valor * k + c */
function coeficientes(de: Unidade, para: Unidade): { k: number; c: number } {
  const o1 = de.o ?? 0;
  const o2 = para.o ?? 0;
  return { k: de.f / para.f, c: (o1 - o2) / para.f };
}

function converter(valor: number, de: Unidade, para: Unidade): number {
  const { k, c } = coeficientes(de, para);
  return valor * k + c;
}

function formula(de: Unidade, para: Unidade): string {
  const { k, c } = coeficientes(de, para);
  const cabeca =
    k === 1
      ? `${para.simbolo} = ${de.simbolo}`
      : `${para.simbolo} = ${de.simbolo} × ${formatar(k, null)}`;
  if (c === 0) return cabeca;
  const sinal = c > 0 ? "+" : "−";
  return `${cabeca} ${sinal} ${formatar(Math.abs(c), null)}`;
}

/* ------------------------------------------------------------------ */
/* Ícones                                                              */
/* ------------------------------------------------------------------ */

function IconeCategoria({ id }: { id: CategoriaId }) {
  const comum = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "comprimento":
      return (
        <svg {...comum}>
          <path d="M3 8.5h18v7H3z" />
          <path d="M7 8.5v3M11 8.5v4M15 8.5v3M19 8.5v4" />
        </svg>
      );
    case "massa":
      return (
        <svg {...comum}>
          <path d="M12 4.5v2.5" />
          <path d="M5 7h14" />
          <path d="M6.5 7L3.5 14a3 3 0 006 0L6.5 7z" />
          <path d="M17.5 7l-3 7a3 3 0 006 0l-3-7z" />
          <path d="M9.5 20h5" />
        </svg>
      );
    case "temperatura":
      return (
        <svg {...comum}>
          <path d="M10 13.5V5a2 2 0 114 0v8.5a4.5 4.5 0 11-4 0z" />
          <path d="M12 9v6" />
        </svg>
      );
    case "volume":
      return (
        <svg {...comum}>
          <path d="M6 3h12l-1.5 17.2a1 1 0 01-1 .8H8.5a1 1 0 01-1-.8L6 3z" />
          <path d="M6.8 11h10.4" />
        </svg>
      );
    case "area":
      return (
        <svg {...comum}>
          <path d="M4 4h16v16H4z" />
          <path d="M4 12h16M12 4v16" />
        </svg>
      );
    case "velocidade":
      return (
        <svg {...comum}>
          <path d="M4 18a8 8 0 1116 0" />
          <path d="M12 18l4.5-5" />
        </svg>
      );
    case "tempo":
      return (
        <svg {...comum}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case "dados":
      return (
        <svg {...comum}>
          <ellipse cx="12" cy="6" rx="7.5" ry="3" />
          <path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
          <path d="M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6" />
        </svg>
      );
  }
}

function Seta({ className = "" }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6 9.5l6 6 6-6" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Constantes de estilo                                                */
/* ------------------------------------------------------------------ */

const PARES_INICIAIS: Record<CategoriaId, Par> = CATEGORIAS.reduce(
  (acc, c) => {
    acc[c.id] = { de: c.deId, para: c.paraId };
    return acc;
  },
  {} as Record<CategoriaId, Par>,
);

const REGEX_NUMERO = /^-?\d*([.,]\d*)?$/;

const FOCO =
  "outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950";

const CLASSE_SELECT =
  "w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm font-medium text-slate-900 transition-colors hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white/20 " +
  FOCO;

/* ------------------------------------------------------------------ */
/* Componente                                                          */
/* ------------------------------------------------------------------ */

export type ConversorUnidadesProps = {
  /** Categoria exibida ao montar o componente. */
  categoriaInicial?: CategoriaId;
  /** Classes extras para o container externo. */
  className?: string;
};

export default function ConversorUnidades({
  categoriaInicial = "comprimento",
  className = "",
}: ConversorUnidadesProps) {
  const idBase = useId();
  const idValor = `${idBase}-valor`;
  const idFormula = `${idBase}-formula`;
  const idMenu = `${idBase}-menu`;

  const [categoriaId, setCategoriaId] = useState<CategoriaId>(categoriaInicial);
  const [pares, setPares] = useState<Record<CategoriaId, Par>>(PARES_INICIAIS);
  const [valor, setValor] = useState<string>("1");
  const [precisaoId, setPrecisaoId] = useState<string>("auto");
  const [giros, setGiros] = useState<number>(0);
  const [copiado, setCopiado] = useState<boolean>(false);
  const [menuAberto, setMenuAberto] = useState<boolean>(false);

  const containerMenuRef = useRef<HTMLDivElement | null>(null);
  const botaoMenuRef = useRef<HTMLButtonElement | null>(null);
  const timerCopia = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerCopia.current !== null) window.clearTimeout(timerCopia.current);
    };
  }, []);

  /* Fecha o menu ao clicar fora ou apertar Esc */
  useEffect(() => {
    if (!menuAberto) return;
    const aoClicar = (e: MouseEvent) => {
      const alvo = e.target;
      if (
        alvo instanceof Node &&
        containerMenuRef.current !== null &&
        !containerMenuRef.current.contains(alvo)
      ) {
        setMenuAberto(false);
      }
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuAberto(false);
        botaoMenuRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [menuAberto]);

  const categoria = useMemo(() => categoriaPorId(categoriaId), [categoriaId]);
  const par = pares[categoriaId];
  const unidadeDe = useMemo(() => unidadePorId(categoria, par.de), [categoria, par.de]);
  const unidadePara = useMemo(() => unidadePorId(categoria, par.para), [categoria, par.para]);

  const casas = useMemo(() => {
    for (const p of PRECISOES) if (p.id === precisaoId) return p.casas;
    return null;
  }, [precisaoId]);

  const numero = useMemo(() => {
    if (valor === "" || valor === "-" || valor === "." || valor === "," || valor === "-." || valor === "-,") {
      return null;
    }
    const v = Number.parseFloat(valor.replace(",", "."));
    return Number.isFinite(v) ? v : null;
  }, [valor]);

  const resultado = numero === null ? null : converter(numero, unidadeDe, unidadePara);
  const resultadoTexto = resultado === null ? "—" : formatar(resultado, casas);
  const resultadoPuro = resultado === null ? "" : textoPuro(resultado, casas);

  const definirPar = useCallback(
    (proximo: Partial<Par>) => {
      setPares((prev) => ({ ...prev, [categoriaId]: { ...prev[categoriaId], ...proximo } }));
      setCopiado(false);
    },
    [categoriaId],
  );

  const aoMudarValor = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    if (v === "" || REGEX_NUMERO.test(v)) {
      setValor(v);
      setCopiado(false);
    }
  }, []);

  const inverter = useCallback(() => {
    setPares((prev) => {
      const atual = prev[categoriaId];
      return { ...prev, [categoriaId]: { de: atual.para, para: atual.de } };
    });
    setGiros((g) => g + 1);
    setCopiado(false);
  }, [categoriaId]);

  const escolherCategoria = useCallback((id: CategoriaId) => {
    setCategoriaId(id);
    setMenuAberto(false);
    setCopiado(false);
    botaoMenuRef.current?.focus();
  }, []);

  const copiarResultado = useCallback(() => {
    if (resultadoPuro === "") return;
    const escrever = async (): Promise<void> => {
      try {
        await navigator.clipboard.writeText(resultadoPuro);
        setCopiado(true);
        if (timerCopia.current !== null) window.clearTimeout(timerCopia.current);
        timerCopia.current = window.setTimeout(() => setCopiado(false), 1600);
      } catch {
        setCopiado(false);
      }
    };
    void escrever();
  }, [resultadoPuro]);

  const tamanhoFonte =
    resultadoTexto.length > 16
      ? "text-xl"
      : resultadoTexto.length > 11
        ? "text-2xl"
        : "text-3xl";

  return (
    <div
      className={`w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-50 ${className}`}
    >
      <style>{`
        @keyframes conversor-pop {
          0%   { transform: translateY(3px); opacity: 0.4; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes conversor-menu {
          0%   { transform: translateY(-4px) scale(0.98); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        .conversor-pop  { animation: conversor-pop 200ms cubic-bezier(0.22, 1, 0.36, 1); }
        .conversor-menu { animation: conversor-menu 150ms cubic-bezier(0.22, 1, 0.36, 1); }
        @media (prefers-reduced-motion: reduce) {
          .conversor-pop, .conversor-menu { animation: none !important; }
          .conversor-giro { transition: none !important; }
        }
      `}</style>

      {/* Botão de tipo de conversão */}
      <div ref={containerMenuRef} className="relative">
        <button
          ref={botaoMenuRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuAberto}
          aria-controls={idMenu}
          onClick={() => setMenuAberto((a) => !a)}
          className={`flex w-full items-center justify-between gap-3 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white ${FOCO}`}
        >
          <span className="flex items-center gap-2">
            <IconeCategoria id={categoria.id} />
            {categoria.rotulo}
          </span>
          <Seta
            className={`transition-transform duration-200 ${menuAberto ? "rotate-180" : ""}`}
          />
        </button>

        {menuAberto ? (
          <div
            id={idMenu}
            role="menu"
            aria-label="Tipo de conversão"
            className="conversor-menu absolute left-0 right-0 top-full z-20 mt-2 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-zinc-900"
          >
            {CATEGORIAS.map((c) => {
              const ativa = c.id === categoriaId;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={ativa}
                  onClick={() => escolherCategoria(c.id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${FOCO} ${
                    ativa
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  }`}
                >
                  <IconeCategoria id={c.id} />
                  {c.rotulo}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* De */}
      <div className="mt-4">
        <label htmlFor={idValor} className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-zinc-500">
          De
        </label>
        <input
          id={idValor}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={valor}
          onChange={aoMudarValor}
          placeholder="0"
          aria-describedby={idFormula}
          className={`w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-lg font-semibold tabular-nums text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-600 dark:hover:border-white/20 ${FOCO}`}
        />
        <div className="relative mt-2">
          <select
            aria-label="Converter da unidade"
            value={par.de}
            onChange={(e) => definirPar({ de: e.target.value })}
            className={CLASSE_SELECT}
          >
            {categoria.unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome} ({u.simbolo})
              </option>
            ))}
          </select>
          <Seta className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
        </div>
      </div>

      {/* Inverter */}
      <div className="my-3 flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
        <button
          type="button"
          onClick={inverter}
          aria-label={`Inverter unidades — mostrar ${unidadePara.nome} em ${unidadeDe.nome}`}
          className={`flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${FOCO}`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="conversor-giro transition-transform duration-300"
            style={{ transform: `rotate(${giros * 180}deg)` }}
          >
            <path d="M7 4v13" />
            <path d="M4 7l3-3 3 3" />
            <path d="M17 20V7" />
            <path d="M14 17l3 3 3-3" />
          </svg>
        </button>
        <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
      </div>

      {/* Para */}
      <div>
        <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-zinc-500">Para</p>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 dark:border-indigo-400/25 dark:bg-indigo-500/10">
          <output
            htmlFor={idValor}
            aria-live="polite"
            className="block truncate font-semibold tabular-nums text-indigo-700 dark:text-indigo-200"
          >
            <span key={resultadoTexto} className={`${tamanhoFonte} conversor-pop inline-block`}>
              {resultadoTexto}
            </span>
          </output>
        </div>
        <div className="relative mt-2">
          <select
            aria-label="Converter para a unidade"
            value={par.para}
            onChange={(e) => definirPar({ para: e.target.value })}
            className={CLASSE_SELECT}
          >
            {categoria.unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome} ({u.simbolo})
              </option>
            ))}
          </select>
          <Seta className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
        </div>
      </div>

      {/* Fórmula + controles */}
      <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-white/10">
        <p id={idFormula} className="font-mono text-xs text-slate-500 dark:text-zinc-500">
          {formula(unidadeDe, unidadePara)}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset className="flex items-center gap-1.5">
            <legend className="sr-only">Casas decimais</legend>
            <span aria-hidden="true" className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-500">
              Casas
            </span>
            {PRECISOES.map((p) => (
              <label key={p.id} className="relative cursor-pointer">
                <input
                  type="radio"
                  name={`${idBase}-precisao`}
                  value={p.id}
                  checked={precisaoId === p.id}
                  onChange={() => {
                    setPrecisaoId(p.id);
                    setCopiado(false);
                  }}
                  className="peer sr-only"
                />
                <span className="flex h-7 items-center justify-center rounded-lg px-2.5 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 transition-colors hover:text-slate-900 peer-checked:bg-slate-900 peer-checked:text-white peer-checked:ring-slate-900 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:text-zinc-400 dark:ring-white/10 dark:hover:text-zinc-100 dark:peer-checked:bg-zinc-100 dark:peer-checked:text-zinc-950 dark:peer-checked:ring-zinc-100 dark:peer-focus-visible:ring-offset-zinc-950">
                  {p.rotulo}
                </span>
              </label>
            ))}
          </fieldset>

          <button
            type="button"
            onClick={copiarResultado}
            disabled={resultadoPuro === ""}
            className={`flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white ${FOCO}`}
          >
            {copiado ? (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4.5 12.5l5 5 10-11" />
              </svg>
            ) : (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" />
              </svg>
            )}
            {copiado ? "Copiado" : "Copiar"}
          </button>
          <span aria-live="polite" className="sr-only">
            {copiado ? "Resultado copiado para a área de transferência" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}

export { ConversorUnidades };
