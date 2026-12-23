import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, PlaneTakeoff, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LancamentosTableConfigurada } from "@/components/diario/LancamentosTabela";
import type { Aba } from "@/components/diario/lancamentos-formatacao";
import { fecharDiarioFlutuante, publicarSelecaoDiarioFlutuante, useDiarioFlutuante, type SelecaoDiarioFlutuante } from "@/components/diario/diario-janela-flutuante-store";
import { buscarDetalhesDiario, type DiarioDetalhesResponse } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

type Geometria = { left: number; top: number; width: number; height: number };
type BordaRedimensionamento = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const CHAVE_GEOMETRIA = "diario-bordo-janela-flutuante";
const GEOMETRIA_PADRAO: Geometria = { left: 16, top: 96, width: 1100, height: 560 };
const LARGURA_MINIMA = 480;
const ALTURA_MINIMA = 240;
const BORDAS_REDIMENSIONAMENTO: Array<{ borda: BordaRedimensionamento; classe: string }> = [
  { borda: "n", classe: "inset-x-3 top-0 h-1.5 cursor-n-resize" },
  { borda: "s", classe: "inset-x-3 bottom-0 h-1.5 cursor-s-resize" },
  { borda: "e", classe: "inset-y-3 right-0 w-1.5 cursor-e-resize" },
  { borda: "w", classe: "inset-y-3 left-0 w-1.5 cursor-w-resize" },
  { borda: "ne", classe: "right-0 top-0 size-4 cursor-ne-resize" },
  { borda: "nw", classe: "left-0 top-0 size-4 cursor-nw-resize" },
  { borda: "se", classe: "bottom-0 right-0 size-4 cursor-se-resize" },
  { borda: "sw", classe: "bottom-0 left-0 size-4 cursor-sw-resize" },
];

function limitarGeometria(geometria: Geometria): Geometria {
  const width = Math.min(Math.max(geometria.width, Math.min(LARGURA_MINIMA, window.innerWidth)), window.innerWidth);
  const height = Math.min(Math.max(geometria.height, Math.min(ALTURA_MINIMA, window.innerHeight)), window.innerHeight);
  return {
    width,
    height,
    left: Math.max(0, Math.min(window.innerWidth - width, geometria.left)),
    top: Math.max(0, Math.min(window.innerHeight - height, geometria.top)),
  };
}

function lerGeometriaSalva(): Geometria {
  try {
    const salva = JSON.parse(window.localStorage.getItem(CHAVE_GEOMETRIA) || "null") as Partial<Geometria> | null;
    if (salva && [salva.left, salva.top, salva.width, salva.height].every((valor) => typeof valor === "number" && Number.isFinite(valor))) {
      return limitarGeometria(salva as Geometria);
    }
  } catch {
    // Geometria salva inválida volta para o padrão.
  }
  return limitarGeometria(GEOMETRIA_PADRAO);
}

export function JanelaDiarioFlutuante({ usuarioId }: { usuarioId?: string | null }) {
  const { aberta, selecao } = useDiarioFlutuante();
  if (!aberta || !selecao) return null;
  return <JanelaDiarioAberta key={selecao.aeronaveId} selecao={selecao} usuarioId={usuarioId} />;
}

function JanelaDiarioAberta({ selecao, usuarioId }: { selecao: SelecaoDiarioFlutuante; usuarioId?: string | null }) {
  const { aeronaveId, matricula, ano, mes } = selecao;
  const [geometria, setGeometria] = useState(lerGeometriaSalva);
  const [minimizada, setMinimizada] = useState(false);
  const [maximizada, setMaximizada] = useState(false);
  const [detalhes, setDetalhes] = useState<DiarioDetalhesResponse | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [aba, setAba] = useState<Aba>("todos");
  const [modoCelula, setModoCelula] = useState<"ttotal" | "tvoo">("ttotal");
  const [expandidos, setExpandidos] = useState<string[]>([]);
  const janelaRef = useRef<HTMLDivElement>(null);
  const arrasteRef = useRef<{ pointerId: number; deslocamentoX: number; deslocamentoY: number } | null>(null);
  const redimensionamentoRef = useRef<{ pointerId: number; inicioX: number; inicioY: number; geometria: Geometria; borda: BordaRedimensionamento } | null>(null);

  useEffect(() => {
    window.localStorage.setItem(CHAVE_GEOMETRIA, JSON.stringify(geometria));
  }, [geometria]);

  useEffect(() => {
    const ajustar = () => setGeometria((atual) => limitarGeometria(atual));
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, []);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    setDetalhes(null);
    buscarDetalhesDiario(aeronaveId, ano, mes)
      .then((resposta) => {
        if (ativo) setDetalhes(resposta);
      })
      .catch((causa) => {
        if (ativo) setErro(userFacingMessage(causa, "Não foi possível carregar os lançamentos."));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [aeronaveId, ano, mes, recarga]);

  const alterarMes = (deslocamento: number) => {
    const proximo = new Date(ano, mes - 1 + deslocamento, 1);
    publicarSelecaoDiarioFlutuante({
      ...selecao,
      ano: proximo.getFullYear(),
      mes: proximo.getMonth() + 1,
    });
  };

  const iniciarArraste = (evento: PointerEvent<HTMLDivElement>) => {
    const janela = janelaRef.current;
    if (maximizada || !janela || evento.button !== 0 || (evento.target as Element).closest("button")) return;
    const retangulo = janela.getBoundingClientRect();
    arrasteRef.current = {
      pointerId: evento.pointerId,
      deslocamentoX: evento.clientX - retangulo.left,
      deslocamentoY: evento.clientY - retangulo.top,
    };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const moverArraste = (evento: PointerEvent<HTMLDivElement>) => {
    const arraste = arrasteRef.current;
    if (!arraste || arraste.pointerId !== evento.pointerId) return;
    setGeometria((atual) =>
      limitarGeometria({ ...atual, left: evento.clientX - arraste.deslocamentoX, top: evento.clientY - arraste.deslocamentoY }),
    );
  };

  const finalizarArraste = () => {
    arrasteRef.current = null;
  };

  const iniciarRedimensionamento = (evento: PointerEvent<HTMLDivElement>, borda: BordaRedimensionamento) => {
    if (evento.button !== 0) return;
    evento.preventDefault();
    redimensionamentoRef.current = {
      pointerId: evento.pointerId,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      geometria,
      borda,
    };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const redimensionar = (evento: PointerEvent<HTMLDivElement>) => {
    const redimensionamento = redimensionamentoRef.current;
    if (!redimensionamento || redimensionamento.pointerId !== evento.pointerId) return;
    const { geometria: inicial, borda } = redimensionamento;
    const dx = evento.clientX - redimensionamento.inicioX;
    const dy = evento.clientY - redimensionamento.inicioY;
    const direita = inicial.left + inicial.width;
    const base = inicial.top + inicial.height;
    const minimoLargura = Math.min(LARGURA_MINIMA, window.innerWidth);
    const minimoAltura = Math.min(ALTURA_MINIMA, window.innerHeight);
    let left = inicial.left;
    let top = inicial.top;
    let width = inicial.width;
    let height = inicial.height;

    if (borda.includes("e")) width = Math.min(Math.max(inicial.width + dx, minimoLargura), window.innerWidth - inicial.left);
    if (borda.includes("w")) {
      width = Math.min(Math.max(inicial.width - dx, minimoLargura), direita);
      left = direita - width;
    }
    if (borda.includes("s")) height = Math.min(Math.max(inicial.height + dy, minimoAltura), window.innerHeight - inicial.top);
    if (borda.includes("n")) {
      height = Math.min(Math.max(inicial.height - dy, minimoAltura), base);
      top = base - height;
    }

    setGeometria({ left, top, width, height });
  };

  const finalizarRedimensionamento = () => {
    redimensionamentoRef.current = null;
  };

  return createPortal(
    <div
      ref={janelaRef}
      role="dialog"
      aria-label="Diário de bordo em janela flutuante"
      style={maximizada
        ? { inset: 0, width: "100vw", height: "100vh" }
        : { left: geometria.left, top: geometria.top, width: geometria.width, height: minimizada ? undefined : geometria.height }}
      className="fixed z-50 flex max-w-[100vw] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
    >
      <div
        onPointerDown={iniciarArraste}
        onPointerMove={moverArraste}
        onPointerUp={finalizarArraste}
        onPointerCancel={finalizarArraste}
        className="flex shrink-0 cursor-grab touch-none select-none items-center justify-between gap-2 border-b border-border bg-muted/60 py-1.5 pl-4 pr-1.5 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2">
          <PlaneTakeoff size={14} className="shrink-0 text-primary" />
          <span className="truncate text-sm font-semibold">Diário de bordo</span>
          <span className="truncate text-xs text-muted-foreground">{matricula}</span>
          <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/70 bg-background/70">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Mês anterior"
              title="Mês anterior"
              disabled={carregando}
              onClick={() => alterarMes(-1)}
              className="h-7 w-7"
            >
              <ChevronLeft size={15} />
            </Button>
            <span aria-live="polite" className="min-w-[7.5rem] text-center text-xs font-semibold capitalize tabular-nums">
              {new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long" })} {ano}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Próximo mês"
              title="Próximo mês"
              disabled={carregando}
              onClick={() => alterarMes(1)}
              className="h-7 w-7"
            >
              <ChevronRight size={15} />
            </Button>
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Atualizar lançamentos"
            title="Atualizar lançamentos"
            disabled={carregando}
            onClick={() => setRecarga((atual) => atual + 1)}
            className="h-8 w-8"
          >
            <RefreshCw size={14} className={carregando ? "animate-spin" : ""} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={maximizada ? "Restaurar janela" : "Maximizar janela"}
            title={maximizada ? "Restaurar janela" : "Maximizar janela"}
            onClick={() => {
              setMinimizada(false);
              setMaximizada((atual) => !atual);
            }}
            className="h-8 w-8"
          >
            <img
              src="https://cdn.builder.io/api/v1/image/assets%2F0681677547244a3f93f11506253543db%2Fdc6a4990509f4f5e9f9034cb567f0710?format=webp&width=800&height=1200"
              alt=""
              aria-hidden="true"
              className="h-3.5 w-3.5 object-contain"
            />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={minimizada ? "Expandir janela" : "Minimizar janela"}
            aria-expanded={!minimizada}
            onClick={() => {
              setMaximizada(false);
              setMinimizada((atual) => !atual);
            }}
            className="h-8 w-8"
          >
            {minimizada ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fechar janela e devolver a tabela ao diário"
            title="Fechar"
            onClick={fecharDiarioFlutuante}
            className="h-8 w-8"
          >
            <X size={16} />
          </Button>
        </div>
      </div>
      {!minimizada && (
        <>
          <div className="scroll-fino min-h-0 flex-1 overflow-auto overscroll-contain p-3">
            {erro && <p role="alert" className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{erro}</p>}
            {detalhes ? (
              <LancamentosTableConfigurada
                usuarioId={usuarioId}
                aba={aba}
                setAba={setAba}
                modoCelula={modoCelula}
                setModoCelula={setModoCelula}
                lancamentos={detalhes.lancamentos}
                closed={Boolean(detalhes.diario_mes?.fechado)}
                expandidos={expandidos}
                setExpandidos={setExpandidos}
                somenteLeitura
              />
            ) : carregando ? (
              <div className="space-y-2">
                <div className="skeleton h-10 rounded-lg" />
                <div className="skeleton h-40 rounded-lg" />
              </div>
            ) : null}
          </div>
          {!maximizada && !minimizada && BORDAS_REDIMENSIONAMENTO.map(({ borda, classe }) => (
            <div
              key={borda}
              aria-hidden="true"
              onPointerDown={(evento) => iniciarRedimensionamento(evento, borda)}
              onPointerMove={redimensionar}
              onPointerUp={finalizarRedimensionamento}
              onPointerCancel={finalizarRedimensionamento}
              className={`absolute z-20 touch-none rounded-sm bg-transparent transition-colors hover:bg-primary/50 ${classe}`}
            />
          ))}
        </>
      )}
    </div>,
    document.body,
  );
}
