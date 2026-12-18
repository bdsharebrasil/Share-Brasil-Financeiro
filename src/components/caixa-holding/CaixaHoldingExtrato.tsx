import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from "react";
import { Check, ChevronRight, ChevronsUpDown, Columns2, Eye, EyeOff, Filter, List, MoreVertical, Pencil, Printer } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { opcoesPeriodicidade } from "@/data/opcoes";
import { ControleZoomTabela, useZoomTabela } from "@/components/financeiro-share/ControleZoomTabela";
import { ESTILOS_FINANCEIRO } from "@/components/financeiro-share/estilos-tabela-financeira";
import { useOrdemColunas } from "@/components/financeiro-share/ordem-colunas";
import { formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { CaixaHoldingDetalhes } from "./CaixaHoldingDetalhes";
import { clienteDoMovimento, contaDoMovimento, documentoDoMovimento, datasDoMovimento, ROTULO_DATA, type FiltroFluxoHolding, type LinhaCaixaHolding, type ModoData } from "./movimentos";

const ESTILOS_TABELA = `
.caixa-holding-tabela.erp-financeiro { padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
.caixa-holding-tabela .erp-toolbar-esquerda { margin-top: 17px; margin-bottom: 17px; padding-left: 9px; padding-right: 9px; }
.caixa-holding-tabela .erp-toolbar-direita { padding-left: 9px; padding-right: 9px; }
`;

export type ChaveColunaCaixaHolding =
  | "data" | "socio" | "periodicidade" | "documento" | "descricao" | "categoria"
  | "fluxo" | "favorecido" | "contaBancaria" | "situacao" | "valor";
type Coluna = { chave: ChaveColunaCaixaHolding; rotulo: string; largura: number };
export type OrdenacaoCaixaHolding = { chave: ChaveColunaCaixaHolding; crescente: boolean };

const COLUNAS: Coluna[] = [
  { chave: "data", rotulo: "Emissão", largura: 126 },
  { chave: "socio", rotulo: "Cliente", largura: 150 },
  { chave: "periodicidade", rotulo: "Periodicidade", largura: 120 },
  { chave: "documento", rotulo: "DOC", largura: 106 },
  { chave: "descricao", rotulo: "Descrição", largura: 220 },
  { chave: "categoria", rotulo: "Categoria", largura: 150 },
  { chave: "fluxo", rotulo: "Fluxo", largura: 92 },
  { chave: "favorecido", rotulo: "Favorecido / fornecedor", largura: 170 },
  { chave: "contaBancaria", rotulo: "Conta", largura: 118 },
  { chave: "situacao", rotulo: "Status", largura: 112 },
  { chave: "valor", rotulo: "Valor", largura: 114 },
];

const ORDEM_PADRAO_COLUNAS: ChaveColunaCaixaHolding[] = [
  "fluxo", "data", "socio", "valor", "descricao", "favorecido", "situacao", "categoria", "contaBancaria", "periodicidade", "documento",
];

type Props = {
  somenteLeitura?: boolean;
  linhas: LinhaCaixaHolding[];
  modoData: ModoData;
  marcados: string[];
  totalCentavos: number;
  quantidadeTotal: number;
  ordenacao: OrdenacaoCaixaHolding;
  filtroFluxo: FiltroFluxoHolding;
  mostrarFiltroFluxo: boolean;
  toolbarInicio: ReactNode;
  painelFiltros: ReactNode;
  filtrosAtivos: number;
  aoMudarModoData: (modo: ModoData) => void;
  aoMudarFiltroFluxo: (filtro: FiltroFluxoHolding) => void;
  aoOrdenar: (chave: ChaveColunaCaixaHolding) => void;
  aoMarcar: (id: string, marcado: boolean) => void;
  aoEditar: (linha: LinhaCaixaHolding) => void;
  aoBaixar: (linha: LinhaCaixaHolding) => void;
  aoExportarPdf: () => void;
};



function favorecidoDoMovimento(linha: LinhaCaixaHolding) {
  const { movimento } = linha;
  return movimento.fornecedor_nome || movimento.holding_nome || movimento.socio_nome || "—";
}

function classeStatus(linha: LinhaCaixaHolding) {
  if (linha.cancelado) return "erp-status-cancelado";
  if (linha.efetivado) return "erp-status-sucesso";
  if (linha.situacao === "Atrasado") return "erp-status-atrasado";
  return "erp-status-pendente";
}

export function CaixaHoldingExtrato({
  somenteLeitura = false, linhas, modoData, marcados, totalCentavos, quantidadeTotal, ordenacao, filtroFluxo, mostrarFiltroFluxo, toolbarInicio, painelFiltros, filtrosAtivos, aoMudarModoData, aoMudarFiltroFluxo, aoOrdenar, aoMarcar, aoEditar, aoBaixar, aoExportarPdf,
}: Props) {
  const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set());
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [larguras, setLarguras] = useState<Partial<Record<ChaveColunaCaixaHolding, number>>>({});
  const [ordemColunas, setOrdemColunas] = useOrdemColunas<ChaveColunaCaixaHolding>("caixa-holding-colunas-ordem", ORDEM_PADRAO_COLUNAS);
  const [colunasOcultas, setColunasOcultas] = useState<ChaveColunaCaixaHolding[]>([]);
  const [menuColunasAberto, setMenuColunasAberto] = useState(false);
  const [colunaArrastada, setColunaArrastada] = useState<ChaveColunaCaixaHolding | null>(null);
  const [arrastandoTabela, setArrastandoTabela] = useState(false);
  const arrastoHorizontalRef = useRef<{ pointerId: number; x: number; scrollLeft: number; moveu: boolean } | null>(null);
  const suprimirCliqueRef = useRef(false);
  const pararResizeRef = useRef<(() => void) | null>(null);
  const { zoom, alterar: alterarZoom, definir: definirZoom } = useZoomTabela("caixa-holding-lancamentos-zoom");
  const todasExpandidas = linhas.length > 0 && linhas.every((linha) => expandidos.has(linha.movimento.id));
  const alternarLinha = (id: string) => setExpandidos((atuais) => {
    const proximo = new Set(atuais);
    if (!proximo.delete(id)) proximo.add(id);
    return proximo;
  });
  const alternarTodas = () => setExpandidos(todasExpandidas ? new Set() : new Set(linhas.map((linha) => linha.movimento.id)));
  const selecionaveis = linhas.filter((linha) => !linha.legado && !linha.cancelado && !linha.efetivado);

  useEffect(() => () => pararResizeRef.current?.(), []);

  const colunasExibidas = useMemo(() => {
    const porChave = new Map(COLUNAS.map((coluna) => [coluna.chave, coluna]));
    return ordemColunas.flatMap((chave) => porChave.get(chave) ?? [])
      .filter((coluna) => !colunasOcultas.includes(coluna.chave));
  }, [ordemColunas, colunasOcultas]);

  function alternarColuna(chave: ChaveColunaCaixaHolding) {
    setColunasOcultas((atuais) => atuais.includes(chave)
      ? atuais.filter((item) => item !== chave)
      : colunasExibidas.length > 1 ? [...atuais, chave] : atuais);
  }

  function moverColuna(origem: ChaveColunaCaixaHolding, destino: ChaveColunaCaixaHolding) {
    if (origem === destino) return;
    const restantes = ordemColunas.filter((chave) => chave !== origem);
    const indiceDestino = restantes.indexOf(destino);
    const inserirDepois = ordemColunas.indexOf(origem) < ordemColunas.indexOf(destino);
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
        return <td key={chave} className="erp-td-data">
          {datasDoMovimento(linha, modoData).map(formatarData).join(" · ") || "—"}
        </td>;
      case "socio":
        return <td key={chave} className="truncate" title={clienteDoMovimento(linha) || undefined}>{clienteDoMovimento(linha) || "—"}</td>;
      case "periodicidade": {
        const label = opcoesPeriodicidade.find((opcao) => opcao.id === movimento.periodicidade)?.label ?? movimento.periodicidade ?? "—";
        return <td key={chave} className="uppercase">{label}</td>;
      }
      case "documento":
        return <td key={chave} className="erp-documento" title={documentoDoMovimento(linha)}>{documentoDoMovimento(linha)}</td>;
      case "descricao":
        return <td key={chave} title={movimento.descricao || undefined}><span className="erp-descricao">{movimento.descricao || "Movimento sem descrição"}</span></td>;
      case "categoria":
        return <td key={chave} title={movimento.categoria_nome || undefined}>{movimento.categoria_nome || "—"}</td>;
      case "fluxo":
        return <td key={chave}><span className={linha.entrada ? "erp-status erp-status-sucesso" : "erp-status erp-status-atrasado"}>{linha.entrada ? "ENTRADA" : "SAÍDA"}</span></td>;
      case "favorecido":
        return <td key={chave} title={favorecidoDoMovimento(linha)}>{favorecidoDoMovimento(linha)}</td>;
      case "contaBancaria":
        return <td key={chave} title="Origem do pagamento">{contaDoMovimento(linha)}</td>;
      case "situacao":
        return <td key={chave}><span className={`erp-status ${classeStatus(linha)}`}>{linha.situacao}</span></td>;
      case "valor":
        return <td key={chave} className="erp-valor">{formatarCentavos(movimento.valor_centavos)}</td>;
    }
  };

  return (
    <div className="min-w-0">
      <div className="erp-financeiro caixa-holding-tabela">
        <style>{ESTILOS_FINANCEIRO}</style>
        <style>{ESTILOS_TABELA}</style>
        <div className="erp-toolbar" role="group" aria-label="Ações dos lançamentos">
          <div className="erp-toolbar-esquerda">
            {toolbarInicio}
            <button type="button" className={`erp-btn ${mostrarFiltros ? "erp-btn-ativo" : ""}`} aria-expanded={mostrarFiltros}
              aria-controls="caixa-holding-filtros" onClick={() => setMostrarFiltros((atual) => !atual)}>
              <Filter size={14} aria-hidden="true" />Filtrar{filtrosAtivos > 0 && <span className="erp-contador">{filtrosAtivos}</span>}
            </button>
            <button type="button" className="erp-btn erp-btn-sutis" disabled={!linhas.length} onClick={alternarTodas} title={todasExpandidas ? "Recolher todas" : "Expandir todas"}>
              <List size={14} aria-hidden="true" />{todasExpandidas ? "Recolher" : "Expandir"}
            </button>
            <button type="button" className="erp-btn erp-btn-sutis" title="Restaurar colunas"
              onClick={() => { setLarguras({}); setOrdemColunas([]); setColunasOcultas([]); }}>
              <Columns2 size={14} aria-hidden="true" />Restaurar
            </button>
          </div>
          <div className="erp-toolbar-direita">
            <ControleZoomTabela zoom={zoom} alterar={alterarZoom} restaurar={() => definirZoom(100)} />
            <div className="erp-colunas-ancora">
              <button type="button" className={`erp-btn ${menuColunasAberto ? "erp-btn-ativo" : ""}`} aria-expanded={menuColunasAberto} aria-controls="caixa-holding-colunas"
                onClick={() => setMenuColunasAberto((aberto) => !aberto)}>
                <List size={14} aria-hidden="true" />Colunas
              </button>
              {menuColunasAberto && <div className="erp-colunas-lista" id="caixa-holding-colunas" role="listbox" aria-multiselectable="true" aria-label="Exibir ou ocultar colunas">
                {COLUNAS.map((coluna) => {
                  const visivel = !colunasOcultas.includes(coluna.chave);
                  return <button key={coluna.chave} type="button" role="option" aria-selected={visivel}
                    disabled={visivel && colunasExibidas.length === 1}
                    onClick={() => alternarColuna(coluna.chave)}>
                    <span className="erp-coluna-rotulo">{coluna.chave === "data" ? ROTULO_DATA[modoData] : coluna.rotulo}</span>
                    <span className="erp-coluna-olho" aria-hidden="true">{visivel ? <Eye size={14} /> : <EyeOff size={14} />}</span>
                  </button>;
                })}
              </div>}
            </div>
            <button type="button" className="erp-btn erp-btn-imprimir" disabled={!linhas.length} onClick={aoExportarPdf}>
              <Printer size={14} aria-hidden="true" />Imprimir
            </button>
          </div>
        </div>
        {mostrarFiltros && <div className="erp-filtros" id="caixa-holding-filtros">{painelFiltros}</div>}
        <div role="region" aria-label="Tabela de lançamentos da holding; arraste para rolar horizontalmente" tabIndex={0}
          className={cn("erp-tabela-container max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", arrastandoTabela && "erp-arrastando")}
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
          <table className="erp-tabela min-w-[1450px]" style={{ zoom: zoom / 100 }}>
            <caption className="sr-only">{somenteLeitura ? "Movimentos bancários da holding" : "Lançamentos do movimento Holding"}</caption>
            <colgroup>
            <col style={{ width: 82 }} />
              {colunasExibidas.map((coluna) => <col key={coluna.chave} style={{ width: larguras[coluna.chave] ?? (coluna.chave === "data" && modoData === "ambas" ? 190 : coluna.largura) }} />)}
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="erp-th-acoes">
                  {!somenteLeitura && <input type="checkbox" aria-label="Selecionar movimentos pendentes desta página"
                    checked={selecionaveis.length > 0 && selecionaveis.every((linha) => marcados.includes(linha.movimento.id))}
                    disabled={!selecionaveis.length}
                    onChange={(evento) => selecionaveis.forEach((linha) => aoMarcar(linha.movimento.id, evento.target.checked))}
                    className="h-3.5 w-3.5 accent-primary" />}
                </th>
                {colunasExibidas.map((coluna) => <th key={coluna.chave} scope="col"
                  aria-sort={ordenacao.chave === coluna.chave ? ordenacao.crescente ? "ascending" : "descending" : "none"}
                  onDragOver={(evento) => { if (colunaArrastada) evento.preventDefault(); }}
                  onDrop={(evento) => { evento.preventDefault(); if (colunaArrastada) moverColuna(colunaArrastada, coluna.chave); setColunaArrastada(null); }}
                  className={colunaArrastada === coluna.chave ? "erp-th-arrastada" : undefined}>
                  <div className="flex h-9 items-center gap-1">
                    {coluna.chave === "data" && <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" className={cn("erp-status-filtro-trigger shrink-0", modoData !== "emissao" && "erp-status-filtro-ativo")}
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
                    {coluna.chave === "fluxo" && mostrarFiltroFluxo && <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" className={cn("erp-status-filtro-trigger shrink-0", filtroFluxo !== "todos" && "erp-status-filtro-ativo")}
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
                    <button type="button" {...propsArrasto(coluna.chave)} onClick={() => aoOrdenar(coluna.chave)} className="erp-ordenar min-w-0 flex-1">
                      <span className="truncate">{coluna.chave === "data" ? ROTULO_DATA[modoData] : coluna.rotulo}</span>
                      <ChevronsUpDown size={11} aria-hidden="true" />
                    </button>
                  </div>
                  <span className="erp-redimensionar" onPointerDown={(evento) => iniciarResize(evento, coluna.chave)} aria-hidden="true" title="Arraste para ajustar a coluna" />
                </th>)}
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha) => {
                const { movimento } = linha;
                const aberto = expandidos.has(movimento.id);
                const podeBaixar = !linha.legado && !linha.cancelado && !linha.efetivado;
                return <Fragment key={movimento.id}>
                  <tr className={cn("erp-linha", aberto && "erp-linha-aberta")} onClick={() => alternarLinha(movimento.id)}>
                    <td className="erp-td-acoes" onClick={(evento) => evento.stopPropagation()}>
                      <div className="erp-celula-selecao">
                        <button type="button" className="erp-expandir" aria-label={`${aberto ? "Recolher" : "Expandir"} ${movimento.descricao || "movimento"}`}
                          aria-expanded={aberto} onClick={() => alternarLinha(movimento.id)}>
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                        {!somenteLeitura && <>
                          <input type="checkbox" className="h-3.5 w-3.5 accent-primary" aria-label={`Selecionar ${movimento.descricao || "movimento"}`}
                            disabled={!podeBaixar} checked={marcados.includes(movimento.id)}
                            onChange={(evento) => aoMarcar(movimento.id, evento.target.checked)} />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className="erp-botao-menu" aria-label={`Ações de ${movimento.descricao || "movimento"}`} title="Ações do movimento">
                                <MoreVertical size={14} aria-hidden="true" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" onClick={(evento) => evento.stopPropagation()}>
                              <DropdownMenuItem onSelect={() => aoEditar(linha)}><Pencil size={14} />Editar</DropdownMenuItem>
                              {podeBaixar && <DropdownMenuItem onSelect={() => aoBaixar(linha)}><Check size={14} />{linha.entrada ? "Registrar recebimento" : "Dar baixa"}</DropdownMenuItem>}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </>}
                      </div>
                    </td>
                    {colunasExibidas.map((coluna) => exibirCelula(coluna.chave, linha))}
                  </tr>
                  {aberto && <tr className="erp-linha-detalhes"><td colSpan={colunasExibidas.length + 1}><CaixaHoldingDetalhes linha={linha} /></td></tr>}
                </Fragment>;
              })}
              {!linhas.length && <tr><td colSpan={colunasExibidas.length + 1} className="erp-estado">Nenhum movimento encontrado para os filtros selecionados.</td></tr>}
            </tbody>
            <tfoot>
              <tr><td colSpan={colunasExibidas.length + 1}>
                TOTAL LISTADO ({quantidadeTotal} {quantidadeTotal === 1 ? "item" : "itens"})
                <span className="erp-total-rodape float-right">{formatarCentavos(totalCentavos)}</span>
              </td></tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
