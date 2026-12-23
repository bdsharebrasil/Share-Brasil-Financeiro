import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, PlaneTakeoff, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LancamentosTableConfigurada } from "@/components/diario/LancamentosTabela";
import type { Aba } from "@/components/diario/lancamentos-formatacao";
import { fecharDiarioFlutuante, useDiarioFlutuante, type SelecaoDiarioFlutuante } from "@/components/diario/diario-janela-flutuante-store";
import { buscarDetalhesDiario, type DiarioDetalhesResponse } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

type Geometria = { left: number; top: number; width: number; height: number };

const CHAVE_GEOMETRIA = "diario-bordo-janela-flutuante";
const GEOMETRIA_PADRAO: Geometria = { left: 16, top: 96, width: 1100, height: 560 };
const LARGURA_MINIMA = 480;
const ALTURA_MINIMA = 240;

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
  return <JanelaDiarioAberta key={`${selecao.aeronaveId}-${selecao.ano}-${selecao.mes}`} selecao={selecao} usuarioId={usuarioId} />;
}

function JanelaDiarioAberta({ selecao, usuarioId }: { selecao: SelecaoDiarioFlutuante; usuarioId?: string | null }) {
  const { aeronaveId, matricula, ano, mes } = selecao;
  const [geometria, setGeometria] = useState(lerGeometriaSalva);
  const [minimizada, setMinimizada] = useState(false);
  const [detalhes, setDetalhes] = useState<DiarioDetalhesResponse | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [aba, setAba] = useState<Aba>("todos");
  const [modoCelula, setModoCelula] = useState<"ttotal" | "tvoo">("ttotal");
  const [expandidos, setExpandidos] = useState<string[]>([]);
  const janelaRef = useRef<HTMLDivElement>(null);
  const arrasteRef = useRef<{ pointerId: number; deslocamentoX: number; deslocamentoY: number } | null>(null);
  const redimensionamentoRef = useRef<{ pointerId: number; inicioX: number; inicioY: number; largura: number; altura: number } | null>(null);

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

  const iniciarRedimensionamento = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.button !== 0) return;
    redimensionamentoRef.current = {
      pointerId: evento.pointerId,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      largura: geometria.width,
      altura: geometria.height,
    };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const redimensionar = (evento: PointerEvent<HTMLDivElement>) => {
    const redimensionamento = redimensionamentoRef.current;
    if (!redimensionamento || redimensionamento.pointerId !== evento.pointerId) return;
    setGeometria((atual) =>
      limitarGeometria({
        ...atual,
        width: redimensionamento.largura + evento.clientX - redimensionamento.inicioX,
        height: redimensionamento.altura + evento.clientY - redimensionamento.inicioY,
      }),
    );
  };

  const finalizarRedimensionamento = () => {
    redimensionamentoRef.current = null;
  };

  return createPortal(
    <div
      ref={janelaRef}
      role="dialog"
      aria-label="Diário de bordo em janela flutuante"
      style={{ left: geometria.left, top: geometria.top, width: geometria.width, height: minimizada ? undefined : geometria.height }}
      className="fixed z-40 flex max-w-[100vw] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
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
          <span className="truncate text-xs tabular-nums text-muted-foreground">
            {matricula} · {String(mes).padStart(2, "0")}/{ano}
          </span>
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
            aria-label={minimizada ? "Expandir janela" : "Minimizar janela"}
            aria-expanded={!minimizada}
            onClick={() => setMinimizada((atual) => !atual)}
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
          <div
            aria-hidden="true"
            onPointerDown={iniciarRedimensionamento}
            onPointerMove={redimensionar}
            onPointerUp={finalizarRedimensionamento}
            onPointerCancel={finalizarRedimensionamento}
            className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize touch-none"
          />
        </>
      )}
    </div>,
    document.body,
  );
}
