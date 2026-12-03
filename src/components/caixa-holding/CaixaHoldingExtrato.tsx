import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from "react";
import { Check, ChevronRight, ChevronsUpDown, Columns2, Eye, EyeOff, Filter, List, MoreVertical, Pencil, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { opcoesPeriodicidade } from "@/data/opcoes";
import { useZoomTabela } from "@/components/financeiro-share/ControleZoomTabela";
import { formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { CaixaHoldingDetalhes } from "./CaixaHoldingDetalhes";
import { datasDoMovimento, ROTULO_DATA, type FiltroFluxoHolding, type LinhaCaixaHolding, type ModoData } from "./movimentos";

const ESTILOS_TABELA = `
.caixa-holding-tabela th {
  position: relative;
  height: 36px;
  padding: 0 10px;
  border-right: 1px solid var(--app-line);
  border-bottom: 1px solid var(--app-line);
  font-weight: 600;
  vertical-align: middle;
}
.caixa-holding-tabela th:last-child,
.caixa-holding-tabela .caixa-holding-linha > td:last-child { border-right: 0; }
.caixa-holding-tabela .caixa-holding-linha > td {
  height: 36px;
  padding: 5px 10px;
  border-right: 1px solid var(--app-line);
  border-bottom: 1px solid var(--app-line);
  font-size: 12.5px;
  vertical-align: middle;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.caixa-holding-tabela th.caixa-holding-acoes,
.caixa-holding-tabela .caixa-holding-linha > td.caixa-holding-acoes { padding: 0 6px; overflow: visible; }
`;

export type ChaveColunaCaixaHolding =
  | "data" | "socio" | "periodicidade" | "documento" | "aeronave" | "descricao" | "categoria"
  | "fluxo" | "favorecido" | "contaBancaria" | "situacao" | "valor";
type Coluna = { chave: ChaveColunaCaixaHolding; rotulo: string; largura: number };
export type OrdenacaoCaixaHolding = { chave: ChaveColunaCaixaHolding; crescente: boolean };

const COLUNAS: Coluna[] = [
  { chave: "data", rotulo: "Emissão", largura: 126 },
  { chave: "socio", rotulo: "Sócio", largura: 150 },
  { chave: "periodicidade", rotulo: "Periodicidade", largura: 120 },
  { chave: "documento", rotulo: "DOC", largura: 106 },
  { chave: "aeronave", rotulo: "Aeronave", largura: 94 },
  { chave: "descricao", rotulo: "Descrição", largura: 220 },
  { chave: "categoria", rotulo: "Categoria", largura: 150 },
  { chave: "fluxo", rotulo: "Fluxo", largura: 92 },
  { chave: "favorecido", rotulo: "Favorecido / fornecedor", largura: 170 },
  { chave: "contaBancaria", rotulo: "Conta", largura: 118 },
  { chave: "situacao", rotulo: "Status", largura: 112 },
  { chave: "valor", rotulo: "Valor", largura: 114 },
];

type Props = {
  linhas: LinhaCaixaHolding[];
  modoData: ModoData;
  marcados: string[];
  totalCentavos: number;
  quantidadeTotal: number;
  ordenacao: OrdenacaoCaixaHolding;
  filtroFluxo: FiltroFluxoHolding;
  barraFiltros: ReactNode;
  aoMudarModoData: (modo: ModoData) => void;
  aoMudarFiltroFluxo: (filtro: FiltroFluxoHolding) => void;
  aoOrdenar: (chave: ChaveColunaCaixaHolding) => void;
  aoMarcar: (id: string, marcado: boolean) => void;
  aoEditar: (linha: LinhaCaixaHolding) => void;
  aoBaixar: (linha: LinhaCaixaHolding) => void;
};

function documentoDoMovimento(linha: LinhaCaixaHolding) {
  const { movimento } = linha;
  return movimento.numero_doc || movimento.numero_nf || movimento.numero_recibo || movimento.numero_boleto || "—";
}

function favorecidoDoMovimento(linha: LinhaCaixaHolding) {
  const { movimento } = linha;
  return movimento.fornecedor_nome || movimento.holding_nome || movimento.socio_nome || "—";
}

function statusClass(linha: LinhaCaixaHolding) {
  if (linha.cancelado) return "border-slate-400/30 bg-slate-400/10 text-slate-500";
  if (linha.efetivado) return "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  if (linha.situacao === "Atrasado") return "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400";
  return "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400";
}

export function CaixaHoldingExtrato({
  linhas, modoData, marcados, totalCentavos, quantidadeTotal, ordenacao, filtroFluxo, barraFiltros, aoMudarModoData, aoMudarFiltroFluxo, aoOrdenar, aoMarcar, aoEditar, aoBaixar,
}: Props) {
  const [expandido, setExpandido] = useState<string | null>(null);
  const [larguras, setLarguras] = useState<Partial<Record<ChaveColunaCaixaHolding, number>>>({});
  const [ordemColunas, setOrdemColunas] = useState<ChaveColunaCaixaHolding[]>([]);
  const [colunasOcultas, setColunasOcultas] = useState<ChaveColunaCaixaHolding[]>([]);
  const [menuColunasAberto, setMenuColunasAberto] = useState(false);
  const [colunaArrastada, setColunaArrastada] = useState<ChaveColunaCaixaHolding | null>(null);
  const [arrastandoTabela, setArrastandoTabela] = useState(false);
  const arrastoHorizontalRef = useRef<{ pointerId: number; x: number; scrollLeft: number; moveu: boolean } | null>(null);
  const suprimirCliqueRef = useRef(false);
  const pararResizeRef = useRef<(() => void) | null>(null);
  const { zoom, alterar: alterarZoom, definir: definirZoom } = useZoomTabela("caixa-holding-lancamentos-zoom");
  const selecionaveis = linhas.filter((linha) => !linha.legado && !linha.cancelado && !linha.efetivado);

  useEffect(() => () => pararResizeRef.current?.(), []);

  const colunasExibidas = useMemo(() => {
    const porChave = new Map(COLUNAS.map((coluna) => [coluna.chave, coluna]));
    const ordenadas = ordemColunas.flatMap((chave) => porChave.get(chave) ?? []);
    return [...ordenadas, ...COLUNAS.filter((coluna) => !ordemColunas.includes(coluna.chave))]
      .filter((coluna) => !colunasOcultas.includes(coluna.chave));
  }, [ordemColunas, colunasOcultas]);

  function alternarColuna(chave: ChaveColunaCaixaHolding) {
    setColunasOcultas((atuais) => atuais.includes(chave)
      ? atuais.filter((item) => item !== chave)
      : colunasExibidas.length > 1 ? [...atuais, chave] : atuais);
  }

  function moverColuna(origem: ChaveColunaCaixaHolding, destino: ChaveColunaCaixaHolding) {
    if (origem === destino) return;
    const chaves = colunasExibidas.map((coluna) => coluna.chave);
    const restantes = chaves.filter((chave) => chave !== origem);
    const indiceDestino = restantes.indexOf(destino);
    const inserirDepois = chaves.indexOf(origem) < chaves.indexOf(destino);
    restantes.splice(inserirDepois ? indiceDestino + 1 : indiceDestino, 0, origem);
    setOrdemColunas(restantes);
  }

  function propsArrasto(chave: ChaveColunaCaixaHolding) {
    return {
      draggable: true,
      title: "Arraste para reordenar",
      onDragStart: (evento: DragEvent<HTMLButtonElement>) => {
        evento.dataTransfer.effectAllowed = "move";
        evento.dataTransfer.setData("text/plain", chave);
        setColunaArrastada(chave);
      },
      onDragEnd: () => setColunaArrastada(null),
    };
  }

  function iniciarResize(evento: PointerEvent<HTMLSpanElement>, chave: ChaveColunaCaixaHolding) {
    evento.preventDefault();
    evento.stopPropagation();
    const cabecalho = evento.currentTarget.closest("th");
    if (!cabecalho) return;
    pararResizeRef.current?.();
    const inicio = evento.clientX;
    const larguraInicial = cabecalho.getBoundingClientRect().width / (zoom / 100);
    const mover = (movimento: globalThis.PointerEvent) => {
      setLarguras((atuais) => ({ ...atuais, [chave]: Math.max(84, larguraInicial + (movimento.clientX - inicio) / (zoom / 100)) }));
    };
    const parar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", parar);
      window.removeEventListener("pointercancel", parar);
      pararResizeRef.current = null;
    };
    pararResizeRef.current = parar;
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", parar);
    window.addEventListener("pointercancel", parar);
  }

  const exibirCelula = (chave: ChaveColunaCaixaHolding, linha: LinhaCaixaHolding) => {
    const movimento = linha.movimento;
    switch (chave) {
      case "data":
        return <td key={chave} className="whitespace-nowrap text-muted-foreground tabular-nums">
          {datasDoMovimento(linha, modoData).map(formatarData).join(" · ") || "—"}
        </td>;
      case "socio":
        return <td key={chave} className="truncate" title={movimento.socio_nome || undefined}>{movimento.socio_nome || "—"}</td>;
      case "periodicidade": {
        const label = opcoesPeriodicidade.find((opcao) => opcao.id === movimento.periodicidade)?.label ?? movimento.periodicidade ?? "—";
        return <td key={chave} className="uppercase">{label}</td>;
      }
      case "documento":
        return <td key={chave} className="font-mono text-muted-foreground" title={documentoDoMovimento(linha)}>{documentoDoMovimento(linha)}</td>;
      case "aeronave":
        return <td key={chave} className="font-semibold">{movimento.aeronave || "—"}</td>;
      case "descricao":
        return <td key={chave} title={movimento.descricao || undefined}><span className="block truncate font-medium">{movimento.descricao || "Movimento sem descrição"}</span></td>;
      case "categoria":
        return <td key={chave} title={movimento.categoria_nome || undefined}>{movimento.categoria_nome || "—"}</td>;
      case "fluxo":
        return <td key={chave}><span className={cn("inline-flex rounded border px-2 py-1 text-[10px] font-bold", linha.entrada
          ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400")}>{linha.entrada ? "ENTRADA" : "SAÍDA"}</span></td>;
      case "favorecido":
        return <td key={chave} title={favorecidoDoMovimento(linha)}>{favorecidoDoMovimento(linha)}</td>;
      case "contaBancaria":
        return <td key={chave} title={movimento.conta_bancaria_nome || undefined}>{movimento.conta_bancaria_nome || (linha.pagoDireto ? "Conta do sócio" : "—")}</td>;
      case "situacao":
        return <td key={chave}><span className={cn("inline-flex max-w-full items-center rounded border px-2 py-1 text-[10px] font-bold uppercase", statusClass(linha))}>{linha.situacao}</span></td>;
      case "valor":
        return <td key={chave} className="text-right font-semibold tabular-nums">{formatarCentavos(movimento.valor_centavos)}</td>;
    }
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <div className="min-w-0 flex-1">{barraFiltros}</div>
        <div className="flex shrink-0 items-center gap-2">
        <div role="group" aria-label="Tamanho da tabela" className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Diminuir tabela" disabled={zoom <= 70} onClick={() => alterarZoom(-1)}><ZoomOut size={15} aria-hidden="true" /></Button>
          <Button type="button" variant="ghost" className="h-8 min-w-12 px-2 text-xs" aria-label="Restaurar tamanho padrão" title="Restaurar tamanho padrão" onClick={() => definirZoom(100)}>{zoom}%</Button>
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Aumentar tabela" disabled={zoom >= 150} onClick={() => alterarZoom(1)}><ZoomIn size={15} aria-hidden="true" /></Button>
        </div>
        <div className="relative">
          <Button type="button" variant="outline" size="sm" className="h-8" aria-expanded={menuColunasAberto} aria-controls="caixa-holding-colunas"
            onClick={() => setMenuColunasAberto((aberto) => !aberto)}><Columns2 size={14} aria-hidden="true" />Colunas</Button>
          {menuColunasAberto && <div id="caixa-holding-colunas" role="listbox" aria-label="Exibir ou ocultar colunas" aria-multiselectable="true"
            className="absolute right-0 top-[calc(100%+5px)] z-20 flex max-h-80 w-56 flex-col overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
            {COLUNAS.map((coluna) => {
              const visivel = !colunasOcultas.includes(coluna.chave);
              return <button key={coluna.chave} type="button" role="option" aria-selected={visivel}
                disabled={visivel && colunasExibidas.length === 1}
                className="flex min-h-8 items-center justify-between gap-2 rounded-sm px-2 text-left text-xs hover:bg-accent disabled:opacity-50"
                onClick={() => alternarColuna(coluna.chave)}>
                <span>{coluna.chave === "data" ? ROTULO_DATA[modoData] : coluna.rotulo}</span>
                {visivel ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
              </button>;
            })}
          </div>}
        </div>
        <Button type="button" variant="ghost" size="sm" className="h-8" title="Restaurar colunas"
          onClick={() => { setLarguras({}); setOrdemColunas([]); setColunasOcultas([]); }}>
          <List size={14} aria-hidden="true" />Restaurar
        </Button>
        </div>
      </div>

      <div role="region" aria-label="Tabela de lançamentos da holding; arraste para rolar horizontalmente" tabIndex={0}
        className={cn("max-w-full overflow-x-auto rounded-[7px] border border-[color:var(--app-line)] bg-[color:var(--app-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", arrastandoTabela ? "cursor-grabbing select-none" : "cursor-grab")}
        onPointerDown={(evento) => {
          if (evento.pointerType !== "mouse" || evento.button !== 0) return;
          const alvo = evento.target;
          if (alvo instanceof Element && alvo.closest("button, input, select, textarea, a, [role='button'], [title='Arraste para ajustar a coluna']")) return;
          suprimirCliqueRef.current = false;
          arrastoHorizontalRef.current = { pointerId: evento.pointerId, x: evento.clientX, scrollLeft: evento.currentTarget.scrollLeft, moveu: false };
        }}
        onPointerMove={(evento) => {
          const arrasto = arrastoHorizontalRef.current;
          if (!arrasto || arrasto.pointerId !== evento.pointerId) return;
          const deslocamento = evento.clientX - arrasto.x;
          if (!arrasto.moveu && Math.abs(deslocamento) < 5) return;
          if (!arrasto.moveu) {
            arrasto.moveu = true;
            evento.currentTarget.setPointerCapture(evento.pointerId);
            setArrastandoTabela(true);
          }
          evento.preventDefault();
          evento.currentTarget.scrollLeft = arrasto.scrollLeft - deslocamento;
        }}
        onPointerUp={(evento) => {
          const arrasto = arrastoHorizontalRef.current;
          if (!arrasto || arrasto.pointerId !== evento.pointerId) return;
          suprimirCliqueRef.current = arrasto.moveu;
          arrastoHorizontalRef.current = null;
          setArrastandoTabela(false);
        }}
        onPointerCancel={() => {
          arrastoHorizontalRef.current = null;
          setArrastandoTabela(false);
        }}
        onClickCapture={(evento) => {
          if (!suprimirCliqueRef.current) return;
          evento.preventDefault();
          evento.stopPropagation();
          suprimirCliqueRef.current = false;
        }}>
        <style>{ESTILOS_TABELA}</style>
        <table className="caixa-holding-tabela w-full min-w-[1450px] table-fixed border-collapse text-left text-xs" style={{ zoom: zoom / 100 }}>
          <caption className="sr-only">Lançamentos do movimento Holding</caption>
          <colgroup>
            <col style={{ width: 82 }} />
            {colunasExibidas.map((coluna) => <col key={coluna.chave} style={{ width: larguras[coluna.chave] ?? (coluna.chave === "data" && modoData === "ambas" ? 190 : coluna.largura) }} />)}
          </colgroup>
          <thead className="bg-[color:var(--erp-section-head)] text-[color:var(--erp-section-text)]">
            <tr>
              <th scope="col" className="caixa-holding-acoes text-center">
                <input type="checkbox" aria-label="Selecionar movimentos pendentes desta página"
                  checked={selecionaveis.length > 0 && selecionaveis.every((linha) => marcados.includes(linha.movimento.id))}
                  disabled={!selecionaveis.length}
                  onChange={(evento) => selecionaveis.forEach((linha) => aoMarcar(linha.movimento.id, evento.target.checked))}
                  className="h-3.5 w-3.5 accent-primary" />
              </th>
              {colunasExibidas.map((coluna) => <th key={coluna.chave} scope="col"
                aria-sort={ordenacao.chave === coluna.chave ? ordenacao.crescente ? "ascending" : "descending" : "none"}
                onDragOver={(evento) => { if (colunaArrastada) evento.preventDefault(); }}
                onDrop={(evento) => { evento.preventDefault(); if (colunaArrastada) moverColuna(colunaArrastada, coluna.chave); setColunaArrastada(null); }}
                className={colunaArrastada === coluna.chave ? "opacity-40" : undefined}>
                <div className="flex h-9 items-center gap-1">
                  {coluna.chave === "data" && <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className={cn("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground", modoData !== "emissao" && "text-primary")}
                        aria-label="Filtrar por data" title="Filtrar por data">
                        <Filter size={12} aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {(Object.entries(ROTULO_DATA) as [ModoData, string][]).map(([modo, rotulo]) => (
                        <DropdownMenuItem key={modo} onSelect={() => aoMudarModoData(modo)}>
                          {modoData === modo && <Check size={13} aria-hidden="true" />}
                          {rotulo}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>}
                  {coluna.chave === "fluxo" && <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className={cn("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground", filtroFluxo !== "todos" && "text-primary")}
                        aria-label="Filtrar por fluxo" title="Filtrar por fluxo">
                        <Filter size={12} aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {([
                        ["todos", "Todos os fluxos"],
                        ["entradas", "Somente entradas"],
                        ["saidas", "Somente saídas"],
                      ] as [FiltroFluxoHolding, string][]).map(([filtro, rotulo]) => (
                        <DropdownMenuItem key={filtro} onSelect={() => aoMudarFiltroFluxo(filtro)}>
                          {filtroFluxo === filtro && <Check size={13} aria-hidden="true" />}
                          {rotulo}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>}
                  <button type="button" {...propsArrasto(coluna.chave)} onClick={() => aoOrdenar(coluna.chave)}
                    className={cn("flex h-full min-w-0 flex-1 items-center justify-between gap-1 text-left text-[11.5px] font-semibold tracking-[.01em] text-foreground", coluna.chave === "valor" && "text-right")}>
                    <span className="truncate">{coluna.chave === "data" ? ROTULO_DATA[modoData] : coluna.rotulo}</span>
                    <ChevronsUpDown size={11} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </div>
                <span className="absolute -right-0.5 top-0 z-[1] h-full w-1.5 cursor-col-resize touch-none hover:bg-primary/40"
                  onPointerDown={(evento) => iniciarResize(evento, coluna.chave)} aria-hidden="true" title="Arraste para ajustar a coluna" />
              </th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => {
              const { movimento } = linha;
              const aberto = expandido === movimento.id;
              const podeBaixar = !linha.legado && !linha.cancelado && !linha.efetivado;
              return <Fragment key={movimento.id}>
                <tr className={cn("caixa-holding-linha h-9 cursor-pointer transition-colors odd:bg-[color:var(--app-surface)] even:bg-[color:var(--erp-row-even)] hover:bg-[color:var(--erp-row-hover)]", aberto && "bg-[color:var(--erp-row-hover)]")}
                  onClick={() => setExpandido(aberto ? null : movimento.id)}>
                  <td className="caixa-holding-acoes" onClick={(evento) => evento.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      <button type="button" className="inline-flex h-6 w-5 items-center justify-center text-muted-foreground" aria-label={`${aberto ? "Recolher" : "Expandir"} ${movimento.descricao || "movimento"}`}
                        aria-expanded={aberto} onClick={() => setExpandido(aberto ? null : movimento.id)}>
                        <ChevronRight size={14} className={cn("transition-transform", aberto && "rotate-90")} aria-hidden="true" />
                      </button>
                      <input type="checkbox" className="h-3.5 w-3.5 accent-primary" aria-label={`Selecionar ${movimento.descricao || "movimento"}`}
                        disabled={!podeBaixar} checked={marcados.includes(movimento.id)}
                        onChange={(evento) => aoMarcar(movimento.id, evento.target.checked)} />
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label={`Ações de ${movimento.descricao || "movimento"}`} title="Ações do movimento">
                            <MoreVertical size={14} aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" onClick={(evento) => evento.stopPropagation()}>
                          <DropdownMenuItem onSelect={() => aoEditar(linha)}><Pencil size={14} />Editar</DropdownMenuItem>
                          {podeBaixar && <DropdownMenuItem onSelect={() => aoBaixar(linha)}><Check size={14} />{linha.entrada ? "Registrar recebimento" : "Dar baixa"}</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                  {colunasExibidas.map((coluna) => exibirCelula(coluna.chave, linha))}
                </tr>
                {aberto && <tr className="bg-muted/30"><td colSpan={colunasExibidas.length + 1} className="p-0"><CaixaHoldingDetalhes linha={linha} /></td></tr>}
              </Fragment>;
            })}
            {!linhas.length && <tr><td colSpan={colunasExibidas.length + 1} className="p-9 text-center text-muted-foreground">Nenhum movimento encontrado para os filtros selecionados.</td></tr>}
          </tbody>
          <tfoot className="bg-[color:var(--app-soft)] font-bold text-muted-foreground">
            <tr><td colSpan={colunasExibidas.length + 1} className="border-t border-[color:var(--app-line)] px-[10px] py-1 text-[11px] tracking-[.03em]">
              TOTAL LISTADO ({quantidadeTotal} {quantidadeTotal === 1 ? "item" : "itens"})
              <span className="float-right text-[13px] tabular-nums text-foreground">{formatarCentavos(totalCentavos)}</span>
            </td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
