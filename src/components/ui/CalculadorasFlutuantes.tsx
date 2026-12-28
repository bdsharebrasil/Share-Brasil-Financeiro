import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftRight, Calculator, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConversorUnidades from "@/components/ui/ConversorUnidades";

type CalculadoraAberta = "simples" | "conversor" | null;
type Operacao = "+" | "−" | "×" | "÷";
const CHAVE_POSICAO = "calculadoras-flutuantes-posicao";
const TAMANHO_BOTAO = 56;

function limitarPosicao(left: number, top: number) {
  return {
    left: Math.max(0, Math.min(window.innerWidth - TAMANHO_BOTAO, left)),
    top: Math.max(0, Math.min(window.innerHeight - TAMANHO_BOTAO, top)),
  };
}

function lerPosicaoSalva() {
  const salva = window.localStorage.getItem(CHAVE_POSICAO);
  if (!salva) return null;

  const coordenadas = salva.split(",");
  if (coordenadas.length !== 2 || coordenadas.some((valor) => valor.trim() === "" || !Number.isFinite(Number(valor)))) {
    return null;
  }

  return limitarPosicao(Number(coordenadas[0]), Number(coordenadas[1]));
}

function calcular(a: number, operacao: Operacao, b: number) {
  const resultado =
    operacao === "+"
      ? a + b
      : operacao === "−"
        ? a - b
        : operacao === "×"
          ? a * b
          : b === 0
            ? Number.NaN
            : a / b;
  return Number.isFinite(resultado) ? resultado : null;
}

function formatarResultado(valor: number) {
  return Number(valor.toPrecision(12)).toString();
}

function CalculadoraSimples() {
  const [visor, setVisor] = useState("0");
  const [pendente, setPendente] = useState<{ valor: number; operacao: Operacao } | null>(null);
  const [aguardandoValor, setAguardandoValor] = useState(false);
  const [erro, setErro] = useState("");
  const [modo, setModo] = useState<"simples" | "cientifica">("simples");
  const [angulo, setAngulo] = useState<"graus" | "radianos">("graus");

  const digitar = (digito: string) => {
    setErro("");
    setVisor((atual) => {
      if (aguardandoValor) return digito === "." ? "0." : digito;
      if (digito === "." && atual.includes(".")) return atual;
      return atual === "0" && digito !== "." ? digito : atual + digito;
    });
    setAguardandoValor(false);
  };

  const selecionarOperacao = (operacao: Operacao) => {
    const valorAtual = Number(visor);
    if (pendente && !aguardandoValor) {
      const resultado = calcular(pendente.valor, pendente.operacao, valorAtual);
      if (resultado === null) {
        setErro("Não é possível dividir por zero.");
        setVisor("0");
        setPendente(null);
        setAguardandoValor(true);
        return;
      }
      setVisor(formatarResultado(resultado));
      setPendente({ valor: resultado, operacao });
    } else {
      setPendente({ valor: valorAtual, operacao });
    }
    setErro("");
    setAguardandoValor(true);
  };

  const calcularResultado = () => {
    if (!pendente) return;
    const resultado = calcular(pendente.valor, pendente.operacao, Number(visor));
    if (resultado === null) {
      setErro("Não é possível dividir por zero.");
      setVisor("0");
    } else {
      setErro("");
      setVisor(formatarResultado(resultado));
    }
    setPendente(null);
    setAguardandoValor(true);
  };

  const limpar = () => {
    setVisor("0");
    setPendente(null);
    setAguardandoValor(false);
    setErro("");
  };

  const aplicarFuncao = (funcao: (valor: number) => number, mensagemErro: string) => {
    const atual = Number(visor);
    const resultado = funcao(atual);
    if (!Number.isFinite(resultado)) {
      setErro(mensagemErro);
      setVisor("0");
      setAguardandoValor(true);
      return;
    }
    setErro("");
    setVisor(formatarResultado(resultado));
    setAguardandoValor(true);
  };

  const calcularPorcentagem = () => {
    const atual = Number(visor);
    let resultado = atual / 100;
    if (pendente && !aguardandoValor) {
      if (pendente.operacao === "+" || pendente.operacao === "−") {
        resultado = pendente.valor * atual / 100;
      }
    }
    setErro("");
    setVisor(formatarResultado(resultado));
    setAguardandoValor(true);
  };

  const aplicarTrigonometria = (tipo: "sin" | "cos" | "tan") => {
    aplicarFuncao((valor) => {
      const radianos = angulo === "graus" ? valor * Math.PI / 180 : valor;
      if (tipo === "sin") return Math.sin(radianos);
      if (tipo === "cos") return Math.cos(radianos);
      return Math.tan(radianos);
    }, "Não foi possível calcular esta função trigonométrica.");
  };

  const botoes: Array<{ rotulo: string; acao: () => void; classe?: string; descricao?: string }> = [
    { rotulo: "AC", acao: limpar, classe: "text-amber-600 dark:text-amber-300" },
    ...(["÷", "×", "−"] as const).map((operacao) => ({
      rotulo: operacao,
      descricao: operacao === "÷" ? "Dividir" : operacao === "×" ? "Multiplicar" : "Subtrair",
      acao: () => selecionarOperacao(operacao),
      classe: "text-primary",
    })),
    ...(["7", "8", "9"] as const).map((digito) => ({ rotulo: digito, acao: () => digitar(digito) })),
    { rotulo: "+", descricao: "Somar", acao: () => selecionarOperacao("+"), classe: "text-primary" },
    ...(["4", "5", "6"] as const).map((digito) => ({ rotulo: digito, acao: () => digitar(digito) })),
    { rotulo: "=", acao: calcularResultado, classe: "row-span-2 bg-primary text-primary-foreground hover:bg-primary/90" },
    ...(["1", "2", "3"] as const).map((digito) => ({ rotulo: digito, acao: () => digitar(digito) })),
    { rotulo: "0", acao: () => digitar("0"), classe: "col-span-2" },
    { rotulo: ".", acao: () => digitar(".") },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex w-fit rounded-lg border border-border bg-muted/40 p-1" role="tablist" aria-label="Modo da calculadora">
          <button type="button" role="tab" aria-selected={modo === "simples"} onClick={() => setModo("simples")} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${modo === "simples" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            Simples
          </button>
          <button type="button" role="tab" aria-selected={modo === "cientifica"} onClick={() => setModo("cientifica")} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${modo === "cientifica" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            Científica
          </button>
        </div>
        {modo === "cientifica" && (
          <button type="button" onClick={() => setAngulo((atual) => atual === "graus" ? "radianos" : "graus")} className="rounded-md border border-border px-2 py-1.5 text-[10px] font-bold text-muted-foreground">
            {angulo === "graus" ? "GRAUS" : "RAD"}
          </button>
        )}
      </div>
      <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-right">
        <output aria-live="polite" className="block min-h-8 break-all font-mono text-2xl font-semibold tabular-nums">
          {visor}
        </output>
        {erro && <p role="alert" className="mt-1 text-xs text-destructive">{erro}</p>}
      </div>
      {modo === "cientifica" && (
        <div className="grid grid-cols-4 gap-2">
          {[
            { rotulo: "sin", acao: () => aplicarTrigonometria("sin") },
            { rotulo: "cos", acao: () => aplicarTrigonometria("cos") },
            { rotulo: "tan", acao: () => aplicarTrigonometria("tan") },
            { rotulo: "π", acao: () => { setVisor(formatarResultado(Math.PI)); setAguardandoValor(false); } },
            { rotulo: "√", acao: () => aplicarFuncao((valor) => valor < 0 ? Number.NaN : Math.sqrt(valor), "Não existe raiz real negativa.") },
            { rotulo: "x²", acao: () => aplicarFuncao((valor) => valor * valor, "Não foi possível calcular o quadrado.") },
            { rotulo: "1/x", acao: () => aplicarFuncao((valor) => valor === 0 ? Number.NaN : 1 / valor, "Não é possível dividir por zero.") },
            { rotulo: "%", acao: calcularPorcentagem, classe: "text-primary" },
            { rotulo: "ln", acao: () => aplicarFuncao((valor) => valor <= 0 ? Number.NaN : Math.log(valor), "Informe um valor maior que zero.") },
            { rotulo: "log", acao: () => aplicarFuncao((valor) => valor <= 0 ? Number.NaN : Math.log10(valor), "Informe um valor maior que zero.") },
            { rotulo: "±", acao: () => setVisor((atual) => atual === "0" ? atual : formatarResultado(-Number(atual))) },
            { rotulo: "e", acao: () => { setVisor(formatarResultado(Math.E)); setAguardandoValor(false); } },
          ].map((botao) => (
            <Button key={botao.rotulo} type="button" variant="outline" onClick={botao.acao} className={`h-10 text-xs font-semibold ${botao.classe || ""}`}>
              {botao.rotulo}
            </Button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {botoes.map((botao, indice) => (
          <Button
            key={`${botao.rotulo}-${indice}`}
            type="button"
            variant="outline"
            aria-label={botao.descricao || botao.rotulo}
            onClick={botao.acao}
            className={`h-12 text-base font-semibold ${botao.classe || ""}`}
          >
            {botao.rotulo}
          </Button>
        ))}
      </div>
    </div>
  );
}

function JanelaCalculadora({ tipo, onFechar }: { tipo: CalculadoraAberta; onFechar: () => void }) {
  const [posicao, setPosicao] = useState<{ left: number; top: number } | null>(null);
  const janelaRef = useRef<HTMLDivElement>(null);
  const arrasteRef = useRef<{ pointerId: number; deslocamentoX: number; deslocamentoY: number } | null>(null);

  const limitarJanela = (left: number, top: number) => {
    const janela = janelaRef.current;
    return {
      left: Math.max(0, Math.min(window.innerWidth - (janela?.offsetWidth ?? 0), left)),
      top: Math.max(0, Math.min(window.innerHeight - (janela?.offsetHeight ?? 0), top)),
    };
  };

  useEffect(() => {
    const janela = janelaRef.current;
    if (!janela) return;
    janela.focus({ preventScroll: true });
    const ajustar = () => setPosicao((atual) => atual && limitarJanela(atual.left, atual.top));
    const observador = new ResizeObserver(ajustar);
    observador.observe(janela);
    window.addEventListener("resize", ajustar);
    return () => {
      observador.disconnect();
      window.removeEventListener("resize", ajustar);
    };
  }, [tipo]);

  if (!tipo) return null;

  const titulo = tipo === "conversor" ? "Conversor de unidades" : "Calculadora";

  const iniciarArraste = (evento: PointerEvent<HTMLDivElement>) => {
    const janela = janelaRef.current;
    if (!janela || evento.button !== 0 || (evento.target as Element).closest("button")) return;
    const retangulo = janela.getBoundingClientRect();
    arrasteRef.current = {
      pointerId: evento.pointerId,
      deslocamentoX: evento.clientX - retangulo.left,
      deslocamentoY: evento.clientY - retangulo.top,
    };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const mover = (evento: PointerEvent<HTMLDivElement>) => {
    const arraste = arrasteRef.current;
    if (!arraste || arraste.pointerId !== evento.pointerId) return;
    setPosicao(limitarJanela(evento.clientX - arraste.deslocamentoX, evento.clientY - arraste.deslocamentoY));
  };

  const finalizarArraste = () => {
    arrasteRef.current = null;
  };

  return (
    <div
      ref={janelaRef}
      role="dialog"
      aria-label={titulo}
      tabIndex={-1}
      onKeyDown={(evento) => {
        // Esc fecha primeiro o menu do conversor, se estiver aberto.
        if (evento.key === "Escape" && !evento.currentTarget.querySelector('[role="menu"]')) onFechar();
      }}
      style={posicao ?? { right: 16, bottom: 96 }}
      className={`fixed z-40 flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl outline-none ${tipo === "conversor" ? "w-[min(24rem,calc(100vw-2rem))]" : "w-[min(22rem,calc(100vw-2rem))]"}`}
    >
      <div
        onPointerDown={iniciarArraste}
        onPointerMove={mover}
        onPointerUp={finalizarArraste}
        onPointerCancel={finalizarArraste}
        className="flex shrink-0 cursor-grab touch-none select-none items-center justify-between gap-2 border-b border-border bg-muted/60 py-1.5 pl-4 pr-1.5 active:cursor-grabbing"
      >
        <span className="text-sm font-semibold">{titulo}</span>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar calculadora" onClick={onFechar} className="h-8 w-8">
          <X size={16} />
        </Button>
      </div>
      <div className="scroll-fino min-h-0 overflow-y-auto overscroll-contain p-3">
        {tipo === "conversor" ? <ConversorUnidades /> : <CalculadoraSimples />}
      </div>
    </div>
  );
}

export function CalculadorasFlutuantes() {
  const [menuAberto, setMenuAberto] = useState(false);
  const [calculadoraAberta, setCalculadoraAberta] = useState<CalculadoraAberta>(null);
  const [posicao, setPosicao] = useState<{ left: number; top: number } | null>(lerPosicaoSalva);
  const arrasteRef = useRef<{ pointerId: number; startX: number; startY: number; left: number; top: number } | null>(null);
  const arrastouRef = useRef(false);

  useEffect(() => {
    if (posicao) window.localStorage.setItem(CHAVE_POSICAO, `${posicao.left},${posicao.top}`);
  }, [posicao]);

  useEffect(() => {
    const ajustarPosicao = () => {
      setPosicao((atual) => atual ? limitarPosicao(atual.left, atual.top) : atual);
    };
    window.addEventListener("resize", ajustarPosicao);
    return () => window.removeEventListener("resize", ajustarPosicao);
  }, []);

  const iniciarArraste = (evento: PointerEvent<HTMLButtonElement>) => {
    if (evento.button !== 0) return;
    const retangulo = evento.currentTarget.getBoundingClientRect();
    arrastouRef.current = false;
    arrasteRef.current = {
      pointerId: evento.pointerId,
      startX: evento.clientX,
      startY: evento.clientY,
      left: retangulo.left,
      top: retangulo.top,
    };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const moverBotao = (evento: PointerEvent<HTMLButtonElement>) => {
    const arraste = arrasteRef.current;
    if (!arraste || arraste.pointerId !== evento.pointerId) return;

    const deslocamentoX = evento.clientX - arraste.startX;
    const deslocamentoY = evento.clientY - arraste.startY;
    if (!arrastouRef.current && Math.hypot(deslocamentoX, deslocamentoY) < 5) return;

    arrastouRef.current = true;
    setPosicao(limitarPosicao(arraste.left + deslocamentoX, arraste.top + deslocamentoY));
  };

  const finalizarArraste = (evento: PointerEvent<HTMLButtonElement>) => {
    if (arrasteRef.current?.pointerId === evento.pointerId) arrasteRef.current = null;
  };
  const menuAbaixo = posicao !== null && posicao.top < 150;
  const alinharMenuDireita = posicao === null || posicao.left > window.innerWidth / 2;

  return (
    createPortal(
      <>
      <div
        className="fixed z-40 h-14 w-14"
        style={posicao ? { left: posicao.left, top: posicao.top } : { right: 28, bottom: 28 }}
      >
        {menuAberto && (
          <div
            role="group"
            aria-label="Calculadoras"
            className={`absolute flex flex-col gap-2 whitespace-nowrap ${menuAbaixo ? "top-full pt-3" : "bottom-full pb-3"} ${alinharMenuDireita ? "right-0 items-end" : "left-0 items-start"}`}
          >
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setMenuAberto(false);
                setCalculadoraAberta("simples");
              }}
              className="h-11 gap-2 rounded-full border-border bg-card px-4 text-sm shadow-lg"
            >
              <Calculator size={16} /> Calculadora simples
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setMenuAberto(false);
                setCalculadoraAberta("conversor");
              }}
              className="h-11 gap-2 rounded-full border-border bg-card px-4 text-sm shadow-lg"
            >
              <ArrowLeftRight size={16} /> Conversor de unidades
            </Button>
          </div>
        )}
        <Button
          type="button"
          size="icon"
          aria-label={menuAberto ? "Fechar menu de calculadoras" : "Abrir menu de calculadoras"}
          aria-expanded={menuAberto}
          title="Arraste para reposicionar"
          onPointerDown={iniciarArraste}
          onPointerMove={moverBotao}
          onPointerUp={finalizarArraste}
          onPointerCancel={finalizarArraste}
          onClick={() => setMenuAberto((aberto) => !aberto)}
          onClickCapture={(evento) => {
            if (arrastouRef.current) {
              evento.preventDefault();
              evento.stopPropagation();
              arrastouRef.current = false;
            }
          }}
          style={{ width: 56, height: 56, borderRadius: "50%" }}
          className="!h-14 !w-14 !min-h-0 !min-w-0 !rounded-full aspect-square shrink-0 touch-none cursor-grab bg-slate-700 text-white shadow-xl shadow-slate-900/25 transition-transform hover:bg-slate-600 active:cursor-grabbing"
        >
          {menuAberto ? <X size={23} /> : <Plus size={25} />}
        </Button>
      </div>

      <JanelaCalculadora tipo={calculadoraAberta} onFechar={() => setCalculadoraAberta(null)} />
      </>,
      document.body,
    )
  );
}
