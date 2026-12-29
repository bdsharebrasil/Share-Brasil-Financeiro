import { TransientNotice } from "@/components/ui/transient-notice";
import { BackTop } from "@/components/ui/back-top";
import { useScrollViewport } from "@/lib/hooks/use-scroll-viewport";
import { situacaoVisivelNoCaixa } from "@/lib/visibilidade-caixa";
import { ReembolsosVinculados } from "./ReembolsosVinculados";
import type { ReembolsoVinculado } from "@/lib/status-pagamento-cotista";
import { ESTILOS_FINANCEIRO } from "./estilos-tabela-financeira";
export { ESTILOS_FINANCEIRO } from "./estilos-tabela-financeira";
import { userFacingMessage } from "@/lib/errors";
import { useOrdemColunas } from "./ordem-colunas";
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Columns2,
  Eye,
  EyeOff,
  FileBarChart2,
  Filter,
  Layers,
  List,
  MoreVertical,
  Pencil,
  Plus,
  Printer,
  RotateCw,
  Search,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { anexosFinanceiros, arquivoShareHospedadoPublicamente, rotaProxyDocumentoPublico } from "@/lib/documentos-financeiros";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DateInput } from "@/components/ui/date-input";
import { API_BASE } from "@/lib/api";
import { buscarAeronavesShare } from "@/lib/colaborador-api";
import { IconeAnexo } from "./IconeAnexo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import {
  buscarLancamentosComContasBancarias,
  buscarCaixaEmpresa,
  buscarRegistroLancamento,
  buscarVinculosReembolso,
  buscarMovimentosHolding,
  buscarOpcoesFinanceiroShare,
  carregarDocumentoFinanceiro,
  darBaixaContaAPagar,
  darBaixaContaAReceber,
  darBaixaFinanceiroShare,
  agendarDataPagamentoDespesaShare,
  excluirLancamento,
  formatarData,
  formatarMoeda,
  type CategoriaCaixaShare,
  type ContaBancaria,
  type MovimentoHoldingPendente,
} from "@/lib/financeiro-share-api";
import { comoContaAPagar, useContasAPagar } from "@/hooks/useContasAPagar";
import { useContasAReceber } from "@/hooks/useContasAReceber";
import { ehEntradaReembolsoShare as ehEntradaReembolsoShareRegra, ehReembolso as ehReembolsoRegra, normalizarGrupoReembolsoEntrada, podeDarBaixa as podeDarBaixaRegra, type ItemBaixa } from "@/lib/regras-baixa";
import type { ContaAPagar, ContaAReceber, Lancamento, TipoDocumento } from "./tipos";
import {
  linhasDeContasAPagar,
  linhasDeContasAReceber,
  linhasDeLancamentosEntradaShareNaoRepresentadas,
  linhasDeMovimentosHoldingNoCaixaShare,
  movimentoImpactaCaixaShare,
  type FluxoLinha,
  type LinhaConta,
  type SituacaoLinha,
  enriquecerSaidaComReembolso,
} from "./linhas-contas";
import { ModalMovimentoHolding } from "@/components/caixa-holding/ModalMovimentoHolding";
import { ModalContaAPagar } from "./ModalContaAPagar";
import { ModalContaAReceber } from "./ModalContaAReceber";
import { NovoLancamentoShareDialog, type LancamentoEdicao } from "./NovoLancamentoShareDialog";
import { NovaSaidaDialog, type TipoNovaSaida } from "./NovaSaidaDialog";
import { AbaSolicitacoesPagamento } from "./AbaSolicitacoesPagamento";
import { EspelhoLancamentosCotista } from "./EspelhoLancamentosCotista";
import { RelatorioMensalCaixaShare } from "./RelatorioMensalCaixaShare";
import { ControleZoomTabela, useZoomTabela } from "./ControleZoomTabela";
import { CampoPagoPor } from "./CampoPagoPor";
import { opcoesPeriodicidade } from "@/data/opcoes";
import { TabsBtn, TabsProvider } from "@/components/ui/animated-tabs";
import { DockFinanceiroMac, type ItemDockFinanceiro } from "@/components/ui/DockFinanceiroMac";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

/** Campos opcionais: conecte aos nomes reais do seu backend via obterDetalhes. */
export type DetalhesLancamento = {
  observacoes?: string;
  anexos?: Array<{ nome: string; url: string; numero?: string | null }>;
};

type AnexoLancamento = { nome: string; href: string; numero?: string | null };

export type SegmentoCaixaShare = "TODOS" | "EMPRESA" | "PARTICULAR" | "IMPOSTOS" | "REEMBOLSOS" | "FOLHA";

type Props = {
  fluxo: FluxoLinha | "TODOS";
  mostrarDock?: boolean;
  tituloPersonalizado?: string;
  segmentoFixo?: SegmentoCaixaShare;
  ocultarSolicitacoesSaida?: boolean;
  filtroInicial?: { situacao?: SituacaoLinha; inicio?: string; fim?: string };
  contaPagarInicialId?: string;
  abaInicial?: "lancamentos" | "solicitacoes";
  podeAgendarPagamento?: boolean;
  obterDetalhes?: (linha: LinhaConta) => DetalhesLancamento;
  espelhoCotista?: boolean;
};

type ChaveColuna =
  | "documento" | "aeronave" | "descricao" | "categoria" | "fluxo" | "periodicidade" | "favorecido"
  | "fornecedor" | "contaBancaria" | "data" | "situacao" | "valor";
type Coluna = { chave: ChaveColuna; rotulo: string; largura?: number };
const ORDEM_PADRAO_COLUNAS: ChaveColuna[] = [
  "fluxo", "data", "aeronave", "valor", "descricao", "favorecido", "fornecedor", "situacao", "categoria", "contaBancaria", "periodicidade", "documento",
];
type FiltroSituacao = "TODAS" | "EM_ABERTO" | "PAGO" | "EM_ATRASO" | "RECEBIDO" | "AGUARDANDO_REEMBOLSO" | "REEMBOLSADO" | "CANCELADO";
type FiltroColuna = "contaBancaria" | "documento" | "data";
type ModoData = "EMISSAO" | "VENCIMENTO" | "PAGAMENTO" | "AMBAS";
const TIPOS_DOCUMENTO: TipoDocumento[] = ["RECIBO", "RELATORIO VIAGEM", "DEMONSTRATIVO", "NOTA FISCAL", "COMANDA", "BOLETO"];
const ROTULOS_MODO_DATA: Record<ModoData, string> = { EMISSAO: "DATA EMISSÃO", VENCIMENTO: "VENCIMENTO", PAGAMENTO: "PAGAMENTO", AMBAS: "EMISSÃO + VENCIMENTO" };
function tipoDocumento(linha: LinhaConta): TipoDocumento | null {
  return linha.raw.tipoDocumento ?? null;
}

function ehColunaFiltravel(chave: ChaveColuna): chave is FiltroColuna {
  return chave === "contaBancaria" || chave === "documento" || chave === "data";
}

const TITULOS_FILTRO_COLUNA: Record<FiltroColuna, string> = {
  contaBancaria: "conta", documento: "tipo de documento", data: "data",
};

const STATUS_FILTRO: Array<{ valor: Exclude<FiltroSituacao, "TODAS">; rotulo: string }> = [
  { valor: "EM_ABERTO", rotulo: "EM ABERTO" },
  { valor: "PAGO", rotulo: "PAGO" },
  { valor: "EM_ATRASO", rotulo: "EM ATRASO" },
  { valor: "RECEBIDO", rotulo: "RECEBIDO" },
  { valor: "AGUARDANDO_REEMBOLSO", rotulo: "AGUARDANDO REEMBOLSO" },
  { valor: "REEMBOLSADO", rotulo: "REEMBOLSADO" },
  { valor: "CANCELADO", rotulo: "CANCELADO" },
];

const rotuloStatus = (status: Exclude<FiltroSituacao, "TODAS">) =>
  status.replace(/_/g, " ");

function situacaoFiltroInicial(situacao?: SituacaoLinha): FiltroSituacao {
  if (situacao === "PENDENTE") return "EM_ABERTO";
  if (situacao === "ATRASADO") return "EM_ATRASO";
  return situacao ?? "TODAS";
}

function statusParaFiltro(linha: LinhaConta): Exclude<FiltroSituacao, "TODAS"> {
  if (linha.situacao === "ATRASADO") return "EM_ATRASO";
  if (linha.statusOriginal === "PENDENTE") return "EM_ABERTO";
  return linha.statusOriginal as Exclude<FiltroSituacao, "TODAS">;
}

const ROTULOS: Record<string, string> = {
  EM_ABERTO: "EM ABERTO",
  PENDENTE: "EM ABERTO",
  PAGO: "PAGO",
  ATRASADO: "EM ATRASO",
  EM_ATRASO: "EM ATRASO",
  RECEBIDO: "RECEBIDO",
  AGUARDANDO_REEMBOLSO: "AGUARDANDO REEMBOLSO",
  REEMBOLSADO: "REEMBOLSADO",
  CANCELADO: "CANCELADO",
};
const TONS: Record<string, string> = {
  PAGO: "sucesso", RECEBIDO: "sucesso", REEMBOLSADO: "sucesso",
  EM_ABERTO: "pendente", EM_ATRASO: "atrasado",
  AGUARDANDO_REEMBOLSO: "aguardando", CANCELADO: "cancelado",
};

function mesAtualIso() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}
function nomeMes(mes: string, formato: "long" | "short" = "long") {
  return new Date(`${mes}-01T12:00:00`).toLocaleDateString("pt-BR", { month: formato });
}
function rotuloMes(mes: string) {
  const nome = nomeMes(mes);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} ${mes.slice(0, 4)}`;
}
function ehEspelhoFolha(linha: LinhaConta) {
  return String(linha.raw.lancamentoId ?? linha.id).startsWith("folha:");
}
function itemBaixaDaLinha(linha: LinhaConta): ItemBaixa {
  const raw = linha.raw as unknown as Record<string, unknown>;
  return {
    tipo: String(raw.tipo ?? raw.origemTipo ?? raw.origem_tipo ?? ""),
    caixa: String(raw.tipoCaixa ?? raw.tipo_caixa ?? linha.caixa),
    grupoCategoria: String(raw.grupoCategoria ?? raw.grupo_categoria ?? linha.grupoCategoria ?? ""),
    categoria: String(raw.categoria ?? raw.categoriaNome ?? linha.categoria ?? ""),
    cotistaId: String(raw.cotistaId ?? raw.cotista_id ?? "") || null,
    reembolsavel: raw.reembolsavel as ItemBaixa["reembolsavel"],
    reembolsoShare: raw.reembolsoShare as ItemBaixa["reembolsoShare"],
    reembolsosShare: raw.reembolsosShare as readonly unknown[] | undefined,
    naturezaBaixa: String(raw.naturezaBaixa ?? raw.natureza_baixa ?? ""),
    temContaAReceber: raw.temContaAReceber as ItemBaixa["temContaAReceber"]
      ?? raw.tem_conta_areceber as ItemBaixa["tem_conta_areceber"],
    contaReceberId: String(raw.contaReceberId ?? raw.conta_receber_id ?? "") || null,
    status: String(linha.statusOriginal || raw.status || ""),
    baixaDireta: raw.baixaDireta as ItemBaixa["baixaDireta"],
    baixaShare: raw.baixaShare as ItemBaixa["baixaShare"] ?? raw.baixa_share as ItemBaixa["baixaShare"],
  };
}
function podeBaixar(linha: LinhaConta) {
  if (ehEspelhoFolha(linha) || linha.situacao === "PAGO" || linha.situacao === "CANCELADO") return false;
  if (linha.caixa === "HOLDING" && !Boolean((linha.raw as ContaAPagar).movimentoHoldingId)) return false;
  // Recebimentos continuam seguindo seu fluxo próprio; esta regra restringe as saídas.
  if (fluxoRelatorio(linha) === "ENTRADA") return true;
  return podeDarBaixaRegra(itemBaixaDaLinha(linha), "CAIXA_SHARE");
}
function ehLancamentoDireto(conta: ContaAPagar) {
  return conta.fonteLancamento === true && (conta.lancamentoId ?? conta.id) === conta.id;
}
function ehReembolso(linha: LinhaConta) {
  return ehReembolsoRegra(itemBaixaDaLinha(linha));
}
function ehEntradaReembolsoShare(linha: LinhaConta) {
  const item = itemBaixaDaLinha(linha);
  return ehEntradaReembolsoShareRegra({
    ...item,
    fluxo: linha.fluxo,
    caixa: linha.caixa,
    grupoCategoria: linha.grupoCategoria ?? item.grupoCategoria,
  });
}
function ehEmAberto(linha: LinhaConta) {
  return linha.situacao === "PENDENTE" || linha.situacao === "ATRASADO";
}
function fluxoRelatorio(linha: LinhaConta): "ENTRADA" | "SAIDA" {
  return linha.fluxo === "ENTRADA" || linha.fluxo === "ENTRADA REEMBOLSO" || linha.fluxo === "RECEITA" ? "ENTRADA" : "SAIDA";
}
function grupoNormalizado(linha: LinhaConta): string {
  const raw = linha.raw as unknown as Record<string, unknown>;
  return [linha.grupoCategoria, raw.grupoCategoria, raw.grupo_categoria, raw.grupo]
    .find((grupo): grupo is string => typeof grupo === "string" && Boolean(grupo.trim()))
    ?.trim().toLocaleUpperCase("pt-BR") ?? "";
}
function ehImposto(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return grupo.includes("IMPOSTO") || /\b(IMPOSTO|DARF|ISS|PIS|COFINS|CSLL|IRPJ|IRRF|INSS|FGTS|SIMPLES|TRIBUTO)\b/.test(categoria);
}
function ehParticular(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  return grupo === "PARTICULAR" || grupo.includes("PARTICULAR");
}
function ehFolha(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return grupo.includes("FOLHA") || categoria.includes("SALARIO") || categoria.includes("SALÁRIO") || categoria.includes("FERIAS") || categoria.includes("FÉRIAS");
}
function correspondeAoSegmentoCaixa(linha: LinhaConta, filtro: string) {
  if (filtro === "TODOS") return true;
  const grupo = grupoNormalizado(linha);
  if (filtro === "EMPRESA") return grupo === "DESPESAS EMPRESA" || (grupo.includes("EMPRESA") && !ehParticular(linha));
  if (filtro === "PARTICULAR") return ehParticular(linha);
  if (filtro === "IMPOSTOS") return ehImposto(linha);
  if (filtro === "FOLHA") return ehFolha(linha);
  if (filtro === "OUTRAS_ENTRADAS") return grupo === "OUTRAS ENTRADAS";
  if (filtro === "REEMBOLSOS") return ehReembolso(linha) || grupo.includes("REEMBOLS");
  if (filtro === "SHARE") return linha.caixa === "SHARE" || (linha.fluxo === "SAIDA" && ehReembolso(linha));
  return linha.caixa === filtro;
}
function correspondeAoFluxo(linha: LinhaConta, filtro: "TODOS" | FluxoLinha) {
  if (filtro === "TODOS") return true;
  if (filtro === "SAIDA REEMBOLSO") return linha.fluxo === "SAIDA" && ehReembolso(linha);
  if (filtro === "ENTRADA REEMBOLSO") return linha.fluxo === "ENTRADA" && ehReembolso(linha);
  return linha.fluxo === filtro;
}
function contaAPagarDaLinha(linha: LinhaConta, contas: ContaAPagar[]) {
  const raw = linha.raw as ContaAPagar;
  const lancamentoId = raw.lancamentoId || linha.id;
  const exata = contas.find((conta) => conta.id === linha.id);
  if (exata && !ehLancamentoDireto(exata)) return exata;
  return contas.find((conta) => conta.id !== lancamentoId && conta.lancamentoId === lancamentoId)
    ?? exata
    ?? raw;
}
function dataOuTraco(valor?: string | null) {
  return valor ? formatarData(valor.slice(0, 10)) : "—";
}
function lerTexto(raw: Record<string, unknown>, ...chaves: string[]) {
  const valor = chaves.map((chave) => raw[chave]).find((item) => item !== undefined && item !== null && item !== "");
  return typeof valor === "string" || typeof valor === "number" ? String(valor).trim() || null : null;
}
function edicaoDoRegistro(registro: Record<string, unknown>): LancamentoEdicao {
  const texto = (...chaves: string[]) => lerTexto(registro, ...chaves);
  const valorOriginal = (chave: string) => (typeof registro[chave] === "string" ? registro[chave] as string : null);
  return {
    id: String(registro.id),
    descricao: valorOriginal("descricao"),
    fluxo: texto("fluxo"),
    categoriaId: texto("categoria_share_id", "categoria_id"),
    categoria: texto("categoria_nome"),
    grupoCategoria: texto("grupo_categoria"),
    valorCentavos: Number(registro.valor_centavos ?? 0),
    data: texto("data_emissao"),
    prazo: texto("data_vencimento"),
    periodicidade: texto("periodicidade")?.toUpperCase() as LancamentoEdicao["periodicidade"],
    fornecedorId: texto("fornecedores_favoritos_id", "fornecedor_id"),
    fornecedor: valorOriginal("fornecedor_nome"),
    numeroDoc: texto("numero_doc"),
    observacoes: valorOriginal("observacoes"),
    categoriaClienteId: texto("categoria_cliente_id"),
    dataPagamento: texto("data_pagamento"),
    contaBancariaId: texto("conta_bancaria_id"),
    contaBancariaRotulo: texto("banco_pagamento_nome"),
    formaPagamento: texto("forma_pagamento"),
    comprovanteUrl: texto("comprovante_url"),
    pagoPor: valorOriginal("pago_por"),
    status: texto("status"),
    anexos: anexosFinanceiros(registro),
  };
}

function dataBaixaLinha(linha: LinhaConta) {
  const raw = linha.raw as unknown as Record<string, unknown>;
  const pagamento = lerTexto(raw, "dataPagamento", "data_pagamento");
  const recebimento = lerTexto(raw, "dataRecebimento", "data_recebimento");
  return (fluxoRelatorio(linha) === "ENTRADA" ? recebimento || pagamento : pagamento || recebimento) ?? "";
}
function datasDaLinhaNoModo(linha: LinhaConta, modo: ModoData): string[] {
  if (modo === "VENCIMENTO") return [linha.dataVencimento || ""];
  if (modo === "PAGAMENTO") return [dataBaixaLinha(linha)];
  if (modo === "AMBAS") return [linha.dataLancamento || "", linha.dataVencimento || ""];
  return [linha.dataLancamento || ""];
}
function dataParaOrdenacao(linha: LinhaConta, modo: ModoData): string {
  return modo === "AMBAS" ? linha.dataLancamento || "" : datasDaLinhaNoModo(linha, modo)[0] || "";
}
function urlSegura(valor: string) {
  try {
    const valorLimpo = valor.trim();
    const chaveConhecida = Boolean(rotaProxyDocumentoPublico(valorLimpo));
    const resolvido = valorLimpo.startsWith("/") ? `${API_BASE}${valorLimpo}`
      : chaveConhecida && !/^https?:\/\//i.test(valorLimpo) ? `${API_BASE}/${valorLimpo.replace(/^\/+/, "")}` : valorLimpo;
    const url = new URL(resolvido, window.location.href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function reunirAnexos(linha: LinhaConta, dados: DetalhesLancamento = {}): AnexoLancamento[] {
  const raw = linha.raw as unknown as Record<string, unknown>;
  const candidatos = [...anexosFinanceiros(raw), ...(dados.anexos ?? [])];
  const urlsVistas = new Set<string>();
  return candidatos.flatMap(({ nome, url, numero }) => {
    if (typeof url !== "string") return [];
    const href = urlSegura(url);
    if (!href || urlsVistas.has(href)) return [];
    urlsVistas.add(href);
    return [{ nome: nome || "Anexo", href, numero }];
  });
}

function Checkbox({
  marcado, parcial = false, desabilitado = false, rotulo, aoMudar,
}: {
  marcado: boolean;
  parcial?: boolean;
  desabilitado?: boolean;
  rotulo: string;
  aoMudar: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = parcial; }, [parcial]);
  return (
    <label className="erp-checkbox">
      <input ref={ref} type="checkbox" checked={marcado} disabled={desabilitado}
        aria-label={rotulo} onChange={aoMudar} />
      <span aria-hidden="true">{parcial ? <span className="erp-checkbox-traco" /> : <Check size={11} strokeWidth={3} />}</span>
    </label>
  );
}

function VisualizadorAnexo({ titulo, href, mime, aoFechar }: { titulo: string; href: string; mime: string; aoFechar: () => void }) {
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) aoFechar(); }}>
      <DialogContent
        className="flex h-[88vh] max-w-5xl flex-col gap-3 p-4"
        onPointerDown={(evento) => evento.stopPropagation()}
        onClick={(evento) => evento.stopPropagation()}
      >
        <DialogTitle className="truncate text-base">{titulo}</DialogTitle>
        <DialogDescription className="sr-only">Visualização do anexo do lançamento</DialogDescription>
        <div className="min-h-0 flex-1 overflow-hidden rounded-md bg-muted">
          {mime.startsWith("image/") ? <img src={href} alt={titulo} className="mx-auto h-full object-contain" />
            : mime === "application/pdf" ? <iframe src={href} title={titulo} className="h-full w-full border-0" />
              : <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                Este arquivo não pode ser exibido aqui.
                <a href={href} target="_blank" rel="noopener noreferrer" className="underline">Abrir em nova aba</a>
              </div>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CartaoAnexo({ anexo }: { anexo: AnexoLancamento }) {
  const [recurso, setRecurso] = useState<{ url: string; mime: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [visualizando, setVisualizando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setCarregando(true);
    setFalha(false);
    setRecurso(null);
    const arquivoPublico = arquivoShareHospedadoPublicamente(anexo.href);
    if (arquivoPublico) {
      setRecurso({ url: arquivoPublico.url, mime: arquivoPublico.tipo });
      setCarregando(false);
      return () => controller.abort();
    }
    void carregarDocumentoFinanceiro(anexo.href, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      const mime = blob.type.toLowerCase().split(";")[0];
      setRecurso({ url: objectUrl, mime });
    }).catch(() => {
      if (!controller.signal.aborted) setFalha(true);
    }).finally(() => {
      if (!controller.signal.aborted) setCarregando(false);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [anexo.href, tentativa]);

  const href = recurso?.url;
  const titulo = anexo.nome || "Anexo";
  const nomeCompleto = `${titulo}${anexo.numero ? ` · ${anexo.numero}` : ""}`;
  const mime = recurso?.mime ?? "";

  return (
    <article className="erp-anexo-card">
      {href ? <button type="button" className="erp-anexo-link" aria-label={`Abrir ${nomeCompleto}`} title={nomeCompleto} onClick={() => setVisualizando(true)}>
        <IconeAnexo nome={titulo} />
        <span className="erp-anexo-nome">{nomeCompleto}</span>
      </button> : <div className="erp-anexo-indisponivel" aria-live="polite" title={nomeCompleto}>
        <IconeAnexo nome={titulo} />
        <span className="erp-anexo-nome">{nomeCompleto}</span>
        {falha
          ? <button type="button" className="erp-anexo-tentar" aria-label={`Tentar novamente: ${titulo}`} title="Tentar novamente" onClick={() => setTentativa((valor) => valor + 1)}><RotateCw size={16} aria-hidden="true" /></button>
          : <Loader2 size={16} className="animate-spin" aria-label={carregando ? "Carregando anexo" : "Preparando anexo"} />}
      </div>}
      {visualizando && href && <VisualizadorAnexo titulo={titulo} href={href} mime={mime} aoFechar={() => setVisualizando(false)} />}
    </article>
  );
}

function Detalhes({ linha, dados }: { linha: LinhaConta; dados: DetalhesLancamento }) {
  const anexos = reunirAnexos(linha, dados);
  const raw = linha.raw as unknown as Record<string, unknown>;
  const numeroRecibo = lerTexto(raw, "numeroRecibo", "numero_recibo") ?? anexos.find((anexo) => anexo.nome === "Recibo")?.numero ?? null;
  const numeroDemonstrativo = lerTexto(raw, "numeroDemonstrativo", "numero_demonstrativo") ?? anexos.find((anexo) => anexo.nome === "Demonstrativo")?.numero ?? null;
  const numeroDocumento = lerTexto(raw, "numeroDoc", "numero_doc", "numeroNf", "numero_nf") ?? linha.documento;
  return (
    <div className="erp-detalhes">
      <dl className="erp-detalhes-campos">
        <div><dt>Categoria</dt><dd>{linha.categoria || "—"}</dd></div>
        <div><dt>Vencimento</dt><dd>{dataOuTraco(linha.dataVencimento)}</dd></div>
        <div><dt>{fluxoRelatorio(linha) === "ENTRADA" ? "Data de recebimento" : "Data de pagamento"}</dt><dd>{dataOuTraco(dataBaixaLinha(linha))}</dd></div>
        <div><dt>Favorecido</dt><dd>{linha.favorecidoPessoa || linha.favorecido || "—"}</dd></div>
        {fluxoRelatorio(linha) === "SAIDA" && <CampoPagoPor
          despesaCliente={lerTexto(raw, "tipoCaixa", "tipo_caixa")?.toUpperCase() === "CLIENTE"}
          pagoPor={lerTexto(raw, "pagoPor", "pago_por")}
          registradoPor={lerTexto(raw, "registradoPor", "registrado_por")}
          aeronaveId={linha.aeronaveId}
        />}
        <div><dt>Periodicidade</dt><dd>{opcoesPeriodicidade.find((opcao) => opcao.id === linha.periodicidade)?.label ?? linha.periodicidade ?? "—"}</dd></div>
        <div><dt>Nº do documento</dt><dd>{numeroDocumento || "—"}</dd></div>
        <div><dt>Nº do recibo</dt><dd>{numeroRecibo || "—"}</dd></div>
        <div><dt>Nº do demonstrativo</dt><dd>{numeroDemonstrativo || "—"}</dd></div>
        <div className="erp-detalhes-obs-wrap"><dt>Observações</dt><dd className="erp-observacoes">{dados.observacoes || linha.raw.observacoes || "—"}</dd></div>
        {linha.raw.valorEfetivoBaixaCentavos != null && linha.raw.valorEfetivoBaixaCentavos !== Math.round(linha.raw.valor * 100) && <>
          <div><dt>Valor original</dt><dd>{formatarMoeda(linha.raw.valor)}</dd></div>
          <div><dt>Valor efetivo</dt><dd>{formatarMoeda(linha.raw.valorEfetivoBaixaCentavos / 100)}</dd></div>
          <div><dt>Divergência</dt><dd>{formatarMoeda((linha.raw.valorEfetivoBaixaCentavos - Math.round(linha.raw.valor * 100)) / 100)}</dd></div>
          <div className="erp-detalhes-obs-wrap"><dt>Motivo da divergência</dt><dd className="erp-observacoes">{linha.raw.motivoDivergenciaBaixa || "—"}</dd></div>
        </>}
        {linha.raw.observacoesBaixa && <div className="erp-detalhes-obs-wrap"><dt>Observações da baixa</dt><dd className="erp-observacoes">{linha.raw.observacoesBaixa}</dd></div>}
      </dl>
      <section className="erp-anexos" aria-label="Anexos do lançamento">
        <header className="erp-anexos-cabecalho"><strong>Anexos e documentos</strong><span>{anexos.length} {anexos.length === 1 ? "arquivo" : "arquivos"}</span></header>
        {anexos.length ? <div className="erp-anexos-grade">{anexos.map((anexo) => <CartaoAnexo key={anexo.href} anexo={anexo} />)}</div>
          : <p className="erp-anexos-vazio">Nenhum anexo vinculado a este lançamento.</p>}
      </section>
    </div>
  );
}

function celulaLancamento(chave: ChaveColuna, linha: LinhaConta, modoData: ModoData) {
  switch (chave) {
    case "data": {
      const textoData = modoData === "AMBAS"
        ? `${dataOuTraco(linha.dataLancamento)} · ${dataOuTraco(linha.dataVencimento)}`
        : dataOuTraco(datasDaLinhaNoModo(linha, modoData)[0]);
      const tituloData = `Emissão: ${dataOuTraco(linha.dataLancamento)} · Vencimento: ${dataOuTraco(linha.dataVencimento)} · ${fluxoRelatorio(linha) === "ENTRADA" ? "Recebimento" : "Pagamento"}: ${dataOuTraco(dataBaixaLinha(linha))}`;
      return <td key={chave} className="erp-td-data" title={tituloData}>{textoData}</td>;
    }
    case "documento":
      return <td key={chave} className="erp-documento" title={linha.documento || undefined}>{linha.documento || "—"}</td>;
    case "aeronave":
      return <td key={chave} className="erp-aeronave" title={linha.aeronave || undefined}>{linha.aeronave || "—"}</td>;
    case "descricao": {
      const tituloDesc = linha.categoria ? `${linha.descricao} (${linha.categoria})` : linha.descricao;
      return <td key={chave} title={tituloDesc}><span className="erp-descricao">{linha.descricao}</span></td>;
    }
    case "categoria": {
      const textoCat = linha.categoria && linha.categoria !== "—"
        ? (linha.grupoCategoria ? `${linha.categoria} · ${linha.grupoCategoria}` : linha.categoria)
        : (linha.grupoCategoria || "—");
      return <td key={chave} title={textoCat}>{linha.categoria || "—"}</td>;
    }
    case "fluxo":
      return <td key={chave}><span className={`erp-status erp-status-${fluxoRelatorio(linha) === "ENTRADA" ? "entrada" : "atrasado"}`}>{fluxoRelatorio(linha) === "ENTRADA" ? "ENTRADA" : "SAÍDA"}</span></td>;
    case "periodicidade": {
      const rotulo = opcoesPeriodicidade.find((opcao) => opcao.id === linha.periodicidade)?.label ?? linha.periodicidade ?? "—";
      return <td key={chave}>{rotulo.toLocaleUpperCase("pt-BR")}</td>;
    }
    case "favorecido": {
      const nomeFav = linha.favorecido && linha.favorecido !== "—" ? linha.favorecido : linha.fornecedor || "—";
      return <td key={chave} title={nomeFav}>{nomeFav}</td>;
    }
    case "fornecedor":
      return <td key={chave} title={linha.fornecedor || undefined}>{linha.fornecedor || "—"}</td>;
    case "contaBancaria":
      return <td key={chave} title={linha.contaBancaria || undefined}>{linha.contaBancaria || "—"}</td>;
    case "situacao":
      return <td key={chave}><span className={`erp-status erp-status-${TONS[statusParaFiltro(linha)] ?? "cancelado"}`}>{ROTULOS[statusParaFiltro(linha)] ?? rotuloStatus(statusParaFiltro(linha))}</span></td>;
    case "valor":
      return <td key={chave} className="erp-valor">{formatarMoeda(linha.valor)}</td>;
  }
}

function BotaoNovoLancamento({ aoClicar, rotulo = "Novo" }: { aoClicar: () => void; rotulo?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [sobre, setSobre] = useState(false);
  const [focado, setFocado] = useState(false);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const x = useSpring(mouseX, { stiffness: 260, damping: 26 });
  const y = useSpring(mouseY, { stiffness: 260, damping: 26 });
  const brilho = useMotionTemplate`radial-gradient(100px circle at ${x}px ${y}px, #656fe288, #00000026)`;

  function moverMouse(e: ReactMouseEvent<HTMLButtonElement>) {
    if (!ref.current || focado) return;
    const retangulo = ref.current.getBoundingClientRect();
    mouseX.set(e.clientX - retangulo.left);
    mouseY.set(e.clientY - retangulo.top);
  }

  return (
    <button
      ref={ref}
      type="button"
      className="erp-btn erp-btn-primario erp-btn-novo"
      onClick={aoClicar}
      onMouseMove={moverMouse}
      onMouseEnter={() => setSobre(true)}
      onMouseLeave={() => setSobre(false)}
      onFocus={() => setFocado(true)}
      onBlur={() => setFocado(false)}
    >
      <motion.span
        className="erp-btn-novo-brilho"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: sobre || focado ? 1 : 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        style={{ background: brilho }}
      />
      <Plus size={15} aria-hidden="true" />
      <span className="erp-btn-novo-texto">{rotulo}</span>
    </button>
  );
}

export function LancamentosUnificados({ fluxo, mostrarDock = false, tituloPersonalizado, segmentoFixo, ocultarSolicitacoesSaida, filtroInicial, contaPagarInicialId, abaInicial = "lancamentos", podeAgendarPagamento = false, obterDetalhes, espelhoCotista }: Props) {
  const { anchor: anchorBackTop, viewport: viewportBackTop } = useScrollViewport();
  const [revisaoSaidasShare, setRevisaoSaidasShare] = useState(0);
  const [lancamentosSaidasShareMes, setLancamentosSaidasShareMes] = useState<Lancamento[]>([]);
  const [carregandoSaidasShareMes, setCarregandoSaidasShareMes] = useState(false);
  const [erroSaidasShareMes, setErroSaidasShareMes] = useState<string | null>(null);
  const pagar = useContasAPagar({ incluirLancamentos: true, incluirReembolsos: true });
  const receber = useContasAReceber();
  const ehEntrada = fluxo === "ENTRADA";
  const ehTodos = fluxo === "TODOS";
  const fluxosFiltro: FluxoLinha[] = fluxo === "TODOS" ? ["ENTRADA", "SAIDA"] : ehEntrada ? ["ENTRADA", "ENTRADA REEMBOLSO"] : ["SAIDA", "SAIDA REEMBOLSO"];
  const titulo = tituloPersonalizado ?? (fluxo === "TODOS" ? "CAIXA SHARE · ENTRADAS e SAÍDAS" : `${ehEntrada ? "REGISTRAR ENTRADA" : "REGISTRAR SAÍDA"}`);
  const [vinculosReembolso, setVinculosReembolso] = useState<ReembolsoVinculado[]>([]);
  const [erroVinculos, setErroVinculos] = useState<string | null>(null);
  const [erroLancamentosShareDiretos, setErroLancamentosShareDiretos] = useState<string | null>(null);
  const [agruparReembolsos, setAgruparReembolsos] = useState(false);
  const [lancamentosShareDiretos, setLancamentosShareDiretos] = useState<Lancamento[]>([]);
  const [movimentosHoldingShare, setMovimentosHoldingShare] = useState<MovimentoHoldingPendente[]>([]);
  const carregarAuxiliaresShare = useCallback(async () => {
    try {
      let diretosPromise = Promise.resolve([] as Lancamento[]);
      if (ehTodos || ehEntrada) {
        diretosPromise = buscarLancamentosComContasBancarias()
          .then((lancamentos) => {
            setErroLancamentosShareDiretos(null);
            return lancamentos;
          })
          .catch((error) => {
            setErroLancamentosShareDiretos(userFacingMessage(error, "Não foi possível carregar as entradas diretas do Caixa Share."));
            return [] as Lancamento[];
          });
      } else {
        setErroLancamentosShareDiretos(null);
      }
      const [movimentos, diretos, vinculos] = await Promise.all([
        buscarMovimentosHolding().catch(() => [] as MovimentoHoldingPendente[]),
        diretosPromise,
        buscarVinculosReembolso().then(r => { setErroVinculos(null); return r; }).catch(() => { setErroVinculos("Não foi possível conferir os vínculos dos reembolsos. Atualize para tentar novamente."); return [] as ReembolsoVinculado[]; }),
      ]);
      setVinculosReembolso(vinculos);
      setMovimentosHoldingShare(movimentos);
      setLancamentosShareDiretos(diretos);
    } catch {
      // Silencioso: os hooks principais exibem erros primários.
    }
  }, [ehTodos, ehEntrada]);
  useEffect(() => {
    void carregarAuxiliaresShare();
  }, [carregarAuxiliaresShare]);
  const recarregarTudo = useCallback(async () => {
    if (ehTodos) {
      pagar.recarregar();
      receber.recarregar();
      await carregarAuxiliaresShare();
      return;
    }
    if (ehEntrada) {
      receber.recarregar();
      await carregarAuxiliaresShare();
    } else {
      pagar.recarregar();
      setRevisaoSaidasShare((atual) => atual + 1);
      await carregarAuxiliaresShare();
    }
  }, [ehTodos, ehEntrada, pagar, receber, carregarAuxiliaresShare]);
  const carregando = ehTodos ? (pagar.carregando || receber.carregando) : ehEntrada ? receber.carregando : pagar.carregando || carregandoSaidasShareMes;
  const erro = ehTodos ? (pagar.erro || receber.erro) : ehEntrada ? receber.erro : pagar.erro || erroSaidasShareMes;
  const recarregar = recarregarTudo;
  const id = useId().replace(/:/g, "");
  const periodoRef = useRef<HTMLDivElement>(null);
  const botaoPeriodoRef = useRef<HTMLButtonElement>(null);
  const dialogoPeriodoRef = useRef<HTMLDivElement>(null);
  const statusFiltroRef = useRef<HTMLDivElement>(null);
  const colunasMenuRef = useRef<HTMLDivElement>(null);
  const stopDragRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef(false);
  const pararResizeRef = useRef<(() => void) | null>(null);
  const [arrastandoTabela, setArrastandoTabela] = useState(false);
  const { zoom, alterar: alterarZoom, definir: definirZoom } = useZoomTabela("erp-lancamentos-zoom");

  const [categorias, setCategorias] = useState<CategoriaCaixaShare[]>([]);
  const [contasBancarias, setContasBancarias] = useState<ContaBancaria[]>([]);
  const [fornecedores, setFornecedores] = useState<Array<{ id: string; nome: string; cidade?: string | null; origem: string }>>([]);
  const [matriculasAeronaves, setMatriculasAeronaves] = useState<Record<string, string>>({});

  const gruposPorCategoria = useMemo(() => {
    const porId = new Map<string, string>();
    const porNome = new Map<string, string>();
    for (const cat of categorias) {
      const bruta = cat as CategoriaCaixaShare & { grupoCategoria?: string | null; grupo_categoria?: string | null };
      const grupo = String(bruta.grupo ?? bruta.grupoCategoria ?? bruta.grupo_categoria ?? "").trim();
      if (!grupo) continue;
      if (cat.id) porId.set(cat.id, grupo);
      if (cat.nome) porNome.set(cat.nome.trim().toUpperCase(), grupo);
    }
    return { porId, porNome };
  }, [categorias]);

  const enriquecerLinha = useCallback((linha: LinhaConta): LinhaConta => {
    const raw = linha.raw as unknown as Record<string, unknown>;
    const catId = String(raw.categoriaId ?? raw.categoria_id ?? raw.categoria_share_id ?? "");
    const grupoResolvido =
      linha.grupoCategoria ||
      (catId ? gruposPorCategoria.porId.get(catId) : undefined) ||
      gruposPorCategoria.porNome.get(String(linha.categoria ?? "").trim().toUpperCase()) ||
      null;
    return {
      ...linha,
      valor: ["PAGO", "RECEBIDO", "REEMBOLSADO"].includes(String(raw.status).toUpperCase()) && raw.valorEfetivoBaixaCentavos != null ? Number(raw.valorEfetivoBaixaCentavos) / 100 : linha.valor,
      grupoCategoria: normalizarGrupoReembolsoEntrada(grupoResolvido, linha.fluxo) || null,
      aeronave: linha.aeronave || (linha.aeronaveId ? matriculasAeronaves[linha.aeronaveId] : null) || null,
    };
  }, [gruposPorCategoria, matriculasAeronaves]);

  const todasLinhasShareUnificadas = useMemo(() => {
    const entradasReceber = linhasDeContasAReceber(receber.contas);
    const entradasDiretas = linhasDeLancamentosEntradaShareNaoRepresentadas(
      lancamentosShareDiretos,
      receber.contas,
      vinculosReembolso,
    );
    const saidasPagar = linhasDeContasAPagar(pagar.contas);
    const movimentosShare = linhasDeMovimentosHoldingNoCaixaShare(
      movimentosHoldingShare.filter((movimento) =>
        movimentoImpactaCaixaShare(movimento)
        && !pagar.contas.some((conta) => conta.movimentoHoldingId === movimento.id)),
    );
    return [...entradasReceber, ...entradasDiretas, ...saidasPagar, ...movimentosShare].map(enriquecerLinha);
  }, [receber.contas, lancamentosShareDiretos, vinculosReembolso, pagar.contas, movimentosHoldingShare, enriquecerLinha]);

  const [lancamentosExcluidos, setLancamentosExcluidos] = useState<string[]>([]);
  const [modoData, setModoData] = useState<ModoData>(() => filtroInicial?.inicio || filtroInicial?.fim ? "VENCIMENTO" : "EMISSAO");
  const contasSaidasShare = useMemo(() => {
    if (fluxo !== "SAIDA" || modoData !== "EMISSAO" || filtroInicial?.inicio || filtroInicial?.fim) return pagar.contas;

    const contasPorLancamento = new Map<string, ContaAPagar>();
    for (const conta of pagar.contas) {
      contasPorLancamento.set(conta.id, conta);
      if (conta.lancamentoId) contasPorLancamento.set(conta.lancamentoId, conta);
    }

    const idsLancamentosDoCaixa = new Set(lancamentosSaidasShareMes.map((lancamento) => lancamento.id));
    const contasLegadas = pagar.contas.filter((conta) =>
      !idsLancamentosDoCaixa.has(conta.id) && !idsLancamentosDoCaixa.has(conta.lancamentoId ?? ""),
    );
    const saidasDoCaixa = lancamentosSaidasShareMes.map((lancamento) => {
      const conta = comoContaAPagar(lancamento);
      const vinculada = contasPorLancamento.get(lancamento.id);
      return vinculada
        ? {
          ...conta,
          ...vinculada,
          dataEmissao: vinculada.dataEmissao || conta.dataEmissao,
          fluxo: conta.fluxo,
          lancamentoId: vinculada.lancamentoId || conta.lancamentoId,
        }
        : conta;
    });
    return [...contasLegadas, ...saidasDoCaixa];
  }, [fluxo, modoData, filtroInicial?.inicio, filtroInicial?.fim, pagar.contas, lancamentosSaidasShareMes]);
  const lancamentos = useMemo(() => {
    const base = ehTodos
      ? todasLinhasShareUnificadas
      : ehEntrada
        ? [
          ...linhasDeContasAReceber(receber.contas),
          ...linhasDeLancamentosEntradaShareNaoRepresentadas(
            lancamentosShareDiretos,
            receber.contas,
            vinculosReembolso,
          ),
        ].map(enriquecerLinha)
        : [
          ...linhasDeContasAPagar(contasSaidasShare),
            ...linhasDeMovimentosHoldingNoCaixaShare(movimentosHoldingShare.filter((movimento) =>
              movimentoImpactaCaixaShare(movimento) && String(movimento.fluxo).toUpperCase() === "SAIDA"
              && !pagar.contas.some((conta) => conta.movimentoHoldingId === movimento.id))),
          ].map(enriquecerLinha);
    const visiveis = base.filter((linha) => !lancamentosExcluidos.includes(linha.raw.lancamentoId ?? ""));
    return segmentoFixo && segmentoFixo !== "TODOS"
      ? visiveis.filter((linha) => correspondeAoSegmentoCaixa(linha, segmentoFixo))
      : visiveis;
  }, [ehTodos, ehEntrada, todasLinhasShareUnificadas, receber.contas, lancamentosShareDiretos, vinculosReembolso, pagar.contas, contasSaidasShare, movimentosHoldingShare, enriquecerLinha, segmentoFixo, lancamentosExcluidos]);
  const [busca, setBusca] = useState("");
  const [relatorioMensalAberto, setRelatorioMensalAberto] = useState(false);
  const [espelhoCotistaAberto, setEspelhoCotistaAberto] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [situacaoFiltro, setSituacaoFiltro] = useState<FiltroSituacao>(situacaoFiltroInicial(filtroInicial?.situacao));
  const [statusFiltroAberto, setStatusFiltroAberto] = useState(false);
  const [caixaFiltro, setCaixaFiltro] = useState("TODOS");
  const [fluxoFiltro, setFluxoFiltro] = useState<"TODOS" | FluxoLinha>("TODOS");
  const [totalFiltro, setTotalFiltro] = useState<"A_RECEBER" | "A_PAGAR" | null>(null);
  const [mes, setMes] = useState(mesAtualIso);
  const [mesesSelecionados, setMesesSelecionados] = useState<string[]>(() => [mesAtualIso()]);
  const [todosOsMeses, setTodosOsMeses] = useState(fluxo === "SAIDA");
  const [seletorMesAberto, setSeletorMesAberto] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(0);
  const [ordenacao, setOrdenacao] = useState<{ chave: ChaveColuna; crescente: boolean }>({ chave: "data", crescente: true });
  const [larguras, setLarguras] = useState<Partial<Record<ChaveColuna, number>>>({});
  const [ordemColunas, setOrdemColunas] = useOrdemColunas<ChaveColuna>("erp-share-colunas-ordem", ORDEM_PADRAO_COLUNAS);
  const [colunaArrastada, setColunaArrastada] = useState<ChaveColuna | null>(null);
  const [colunasOcultas, setColunasOcultas] = useState<ChaveColuna[]>([]);
  const [menuColunasAberto, setMenuColunasAberto] = useState(false);
  const [colunaFiltroAberta, setColunaFiltroAberta] = useState<ChaveColuna | null>(null);
  const [contaFiltro, setContaFiltro] = useState<string | null>(null);
  const [docFiltro, setDocFiltro] = useState<TipoDocumento | null>(null);
  useEffect(() => {
    if (fluxo !== "SAIDA" || modoData !== "EMISSAO" || filtroInicial?.inicio || filtroInicial?.fim) {
      setLancamentosSaidasShareMes([]);
      setErroSaidasShareMes(null);
      setCarregandoSaidasShareMes(false);
      return;
    }

    let ativo = true;
    setCarregandoSaidasShareMes(true);
    setErroSaidasShareMes(null);
    const consultas = todosOsMeses
      ? [buscarCaixaEmpresa({ caixa: "SHARE", fluxo: "SAIDA" })]
      : mesesSelecionados.map((competencia) => buscarCaixaEmpresa({ caixa: "SHARE", fluxo: "SAIDA", competencia }));
    void Promise.all(consultas).then((grupos) => {
      if (ativo) setLancamentosSaidasShareMes(grupos.flat());
    }).catch((error) => {
      if (ativo) setErroSaidasShareMes(userFacingMessage(error, "Não foi possível carregar as saídas do Caixa Share."));
    }).finally(() => {
      if (ativo) setCarregandoSaidasShareMes(false);
    });

    return () => { ativo = false; };
  }, [fluxo, modoData, filtroInicial?.inicio, filtroInicial?.fim, mesesSelecionados, todosOsMeses, revisaoSaidasShare]);
  const [novo, setNovo] = useState(false);
  const [buscarEntradaAberta, setBuscarEntradaAberta] = useState(false);
  const [escolhaEntradaAberta, setEscolhaEntradaAberta] = useState(false);
  const [novaEntradaAvulsa, setNovaEntradaAvulsa] = useState(false);
  const [buscaEntrada, setBuscaEntrada] = useState("");
  const [tipoEntradaBusca, setTipoEntradaBusca] = useState("TODOS");
  const pendenciasEntrada = useMemo(() => {
    const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    const termo = normalizar(buscaEntrada.trim());
    return linhasDeContasAReceber(receber.contas).map(enriquecerLinha)
      .filter(linha => {
        if (!podeBaixar(linha) || !["PENDENTE", "ATRASADO"].includes(linha.situacao)) return false;
        const tipo = grupoNormalizado(linha) === "OUTRAS ENTRADAS" ? "AVULSA" : normalizar([linha.fluxo, linha.categoria, linha.grupoCategoria].filter(Boolean).join(" ")).includes("ESTORNO")
          ? "ESTORNO" : ehReembolso(linha) || linha.fluxo === "ENTRADA REEMBOLSO" ? "REEMBOLSO" : "RECEITA";
        if (tipoEntradaBusca !== "TODOS" && tipo !== tipoEntradaBusca) return false;
        return normalizar([linha.descricao, linha.documento, linha.favorecido, linha.categoria, linha.aeronave, linha.id, linha.raw.lancamentoId].filter(Boolean).join(" ")).includes(termo);
      });
  }, [receber.contas, enriquecerLinha, buscaEntrada, tipoEntradaBusca]);
  function abrirBuscaEntrada() {
    setBuscaEntrada("");
    setTipoEntradaBusca("TODOS");
    setBuscarEntradaAberta(true);
    receber.recarregar();
  }
  const [escolhaNovaSaidaAberta, setEscolhaNovaSaidaAberta] = useState(false);
  const [novaSaidaTipo, setNovaSaidaTipo] = useState<TipoNovaSaida | null>(null);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [expandidos, setExpandidos] = useState<string[]>([]);
  const [gruposRecolhidos, setGruposRecolhidos] = useState<string[]>([]);
  const [contaBaixa, setContaBaixa] = useState<LinhaConta | null>(null);
  const contaNotificadaProcessada = useRef<string | null>(null);
  const [loteBaixa, setLoteBaixa] = useState<{ total: number; fila: LinhaConta[] } | null>(null);
  const [lancamentoEditando, setLancamentoEditando] = useState<LancamentoEdicao | null>(null);
  const contaBaixaReal = useMemo(
    () => contaBaixa
      ? enriquecerSaidaComReembolso(contaAPagarDaLinha(contaBaixa, pagar.contas), vinculosReembolso, receber.contas)
      : null,
    [contaBaixa, pagar.contas, vinculosReembolso, receber.contas],
  );
  const entradaReembolsoBaixa = useMemo(() => {
    if (!contaBaixa || !ehEntradaReembolsoShare(contaBaixa)) return null;
    const raw = contaBaixa.raw as ContaAReceber & Record<string, unknown>;
    const idsEntrada = new Set([
      contaBaixa.id,
      String(raw.lancamentoId ?? raw.lancamento_id ?? ""),
      String(raw.contaReceberId ?? raw.conta_receber_id ?? ""),
    ].filter(Boolean));
    const reembolsos = vinculosReembolso.filter((reembolso) =>
      idsEntrada.has(String(reembolso.conta_receber_id ?? ""))
      || idsEntrada.has(String(reembolso.entrada_id ?? "")),
    );
    const idsSaida = new Set(reembolsos.flatMap((reembolso) => [
      ...(reembolso.saida_ids ?? []),
      reembolso.lancamento_origem_id,
      reembolso.lancamento_cliente_id,
    ].filter((id): id is string => Boolean(id))));
    const idsSaidaPaga = new Set(reembolsos
      .filter((reembolso) =>
        reembolso.saida_paga === true
        || ["PAGO", "QUITADO", "BAIXADO"].includes(String(reembolso.status_saida ?? "").toUpperCase()),
      )
      .flatMap((reembolso) => [
        ...(reembolso.saida_ids ?? []),
        reembolso.lancamento_origem_id,
        reembolso.lancamento_cliente_id,
      ].filter((id): id is string => Boolean(id))));
    const anexosOrigem = pagar.contas
      .filter((despesa) => idsSaida.has(despesa.id) || idsSaida.has(despesa.lancamentoId ?? ""))
      .filter((despesa) =>
        idsSaidaPaga.has(despesa.id)
        || idsSaidaPaga.has(despesa.lancamentoId ?? "")
        || ["PAGO", "QUITADO", "BAIXADO"].includes(String(despesa.status).toUpperCase()),
      )
      .flatMap((despesa) => anexosFinanceiros(despesa).map((anexo) => ({
        ...anexo,
        nome: `Despesa Share · ${anexo.nome}`,
      })));
    const urlsExistentes = new Set(anexosFinanceiros(raw).map((anexo) => anexo.url));
    return {
      ...raw,
      anexos: [
        ...anexosFinanceiros(raw),
        ...anexosOrigem.filter((anexo) => !urlsExistentes.has(anexo.url)),
      ],
    } as ContaAReceber;
  }, [contaBaixa, vinculosReembolso, pagar.contas]);
  useEffect(() => {
    if (!contaPagarInicialId || fluxo !== "SAIDA" || pagar.carregando || carregandoSaidasShareMes) return;
    if (contaNotificadaProcessada.current === contaPagarInicialId) return;

    const linha = lancamentos.find((item) => item.id === contaPagarInicialId);
    contaNotificadaProcessada.current = contaPagarInicialId;
    if (!linha || !podeBaixar(linha)) {
      toast.error("A despesa notificada não está mais disponível para pagamento.");
      return;
    }
    setContaBaixa(linha);
  }, [contaPagarInicialId, fluxo, pagar.carregando, carregandoSaidasShareMes, lancamentos]);
  const [movimentoEditando, setMovimentoEditando] = useState<MovimentoHoldingPendente | null>(null);
  const movimentoDaLinha = (linha: LinhaConta) => movimentosHoldingShare.find(m => m.id === (linha.raw as ContaAPagar).movimentoHoldingId);
  const movimentoBaixa = contaBaixa ? movimentoDaLinha(contaBaixa) : undefined;
  const recebivelHolding = movimentoBaixa?.receita_share_lancamento_id
    ? receber.contas.find(c => c.lancamentoId === movimentoBaixa.receita_share_lancamento_id)
    : undefined;
  const [menuLinhaId, setMenuLinhaId] = useState<string | null>(null);
  const [exclusaoPendente, setExclusaoPendente] = useState<{ linha: LinhaConta; lancamentoId: string }[] | null>(null);
  const [abaSaida, setAbaSaida] = useState<"lancamentos" | "solicitacoes">(abaInicial);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState(0);

  const atualizarSolicitacoesPendentes = useCallback((quantidade: number) => {
    setSolicitacoesPendentes(quantidade);
    if (quantidade === 0 && abaInicial !== "solicitacoes") setAbaSaida("lancamentos");
  }, [abaInicial]);

  useEffect(() => {
    let ativo = true;
    void buscarOpcoesFinanceiroShare().then((opcoes) => {
      if (ativo) { setCategorias(opcoes.categorias); setContasBancarias(opcoes.contas_bancarias); setFornecedores(opcoes.fornecedores ?? []); }
    }).catch(() => {
      if (ativo) toast.error("Não foi possível carregar as opções financeiras. Tente novamente.");
    });
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    let ativo = true;
    void Promise.all([
      buscarAeronavesShare("ativa").catch(() => ({ aeronaves: [] })),
      buscarAeronavesShare("inativa").catch(() => ({ aeronaves: [] })),
    ]).then(([ativas, inativas]) => {
      if (!ativo) return;
      setMatriculasAeronaves(Object.fromEntries(
        [...ativas.aeronaves, ...inativas.aeronaves].map((aeronave) => [aeronave.id, aeronave.matricula_registro]),
      ));
    });
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    setSelecionados([]);
    setExpandidos([]);
    setContaBaixa(null);
    setLoteBaixa(null);
    setNovo(false);
    setBuscarEntradaAberta(false);
    setLarguras({});
    setColunasOcultas([]);
  }, [fluxo]);

  useEffect(() => { setSituacaoFiltro(situacaoFiltroInicial(filtroInicial?.situacao)); }, [filtroInicial?.situacao]);
  useEffect(() => {
    setPagina(1);
  }, [busca, situacaoFiltro, caixaFiltro, fluxoFiltro, totalFiltro, mesesSelecionados, todosOsMeses, modoData,
    porPagina, fluxo, filtroInicial?.inicio, filtroInicial?.fim]);
  useEffect(() => () => { pararResizeRef.current?.(); stopDragRef.current?.(); }, []);

  useEffect(() => {
    if (!seletorMesAberto) return;
    const fecharFora = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !periodoRef.current?.contains(evento.target)) setSeletorMesAberto(false);
    };
    const fecharEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") { setSeletorMesAberto(false); botaoPeriodoRef.current?.focus(); }
    };
    dialogoPeriodoRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEscape);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEscape);
    };
  }, [seletorMesAberto]);

  useEffect(() => {
    if (!menuColunasAberto) return;
    const fecharFora = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !colunasMenuRef.current?.contains(evento.target)) setMenuColunasAberto(false);
    };
    const fecharEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setMenuColunasAberto(false);
    };
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEscape);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEscape);
    };
  }, [menuColunasAberto]);

  useEffect(() => {
    if (!statusFiltroAberto) return;
    const fecharFora = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !statusFiltroRef.current?.contains(evento.target)) {
        setStatusFiltroAberto(false);
      }
    };
    const fecharEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setStatusFiltroAberto(false);
    };
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEscape);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEscape);
    };
  }, [statusFiltroAberto]);

  useEffect(() => {
    if (!colunaFiltroAberta) return;
    const fecharFora = (evento: PointerEvent) => {
      if (evento.target instanceof Element && evento.target.closest(".erp-coluna-filtro-anchor")) return;
      setColunaFiltroAberta(null);
    };
    const fecharEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setColunaFiltroAberta(null);
    };
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEscape);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEscape);
    };
  }, [colunaFiltroAberta]);

  const contasDisponiveis = useMemo(
    () => [...new Set(lancamentos.map((linha) => linha.contaBancaria).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [lancamentos],
  );

  function filtroColunaAtivo(chave: FiltroColuna) {
    if (chave === "contaBancaria") return contaFiltro !== null;
    if (chave === "documento") return docFiltro !== null;
    return modoData !== "EMISSAO";
  }

  function opcoesFiltroColuna(chave: FiltroColuna): Array<{ rotulo: string; ativo: boolean; aplicar: () => void }> {
    if (chave === "contaBancaria") return [
      { rotulo: "Todas as contas", ativo: contaFiltro === null, aplicar: () => setContaFiltro(null) },
      ...contasDisponiveis.map((conta) => ({ rotulo: conta, ativo: contaFiltro === conta, aplicar: () => setContaFiltro(conta) })),
    ];
    if (chave === "documento") return [
      { rotulo: "Todos os tipos", ativo: docFiltro === null, aplicar: () => setDocFiltro(null) },
      ...TIPOS_DOCUMENTO.map((tipo) => ({ rotulo: tipo, ativo: docFiltro === tipo, aplicar: () => setDocFiltro(tipo) })),
    ];
    return (Object.keys(ROTULOS_MODO_DATA) as ModoData[]).map((modo) => ({
      rotulo: ROTULOS_MODO_DATA[modo], ativo: modoData === modo, aplicar: () => setModoData(modo),
    }));
  }

  const colunas = useMemo<Coluna[]>(() => [
    { chave: "data", rotulo: ROTULOS_MODO_DATA[modoData], largura: modoData === "AMBAS" ? 150 : 126 },
    { chave: "periodicidade", rotulo: "Periodicidade", largura: 120 },
    { chave: "documento", rotulo: "DOC", largura: 106 },
    ...(segmentoFixo !== "PARTICULAR" ? [{ chave: "aeronave" as const, rotulo: "Aeronave", largura: 94 }] : []),
    { chave: "descricao", rotulo: "Descrição", largura: 220 },
    ...((ehTodos || segmentoFixo) ? [{ chave: "categoria" as const, rotulo: "Categoria", largura: 150 }] : []),
    ...((ehTodos) ? [{ chave: "fluxo" as const, rotulo: "Fluxo", largura: 92 }] : []),
    ...(ehEntrada
      ? [{ chave: "favorecido" as const, rotulo: "Favorecido", largura: 170 }]
      : (ehTodos)
        ? [{ chave: "favorecido" as const, rotulo: "Favorecido / fornecedor", largura: 170 }]
        : [{ chave: "fornecedor" as const, rotulo: "Fornecedor", largura: 165 }]),
    { chave: "contaBancaria", rotulo: "Conta", largura: 118 },
    { chave: "situacao", rotulo: "Status", largura: 112 },
    { chave: "valor", rotulo: "Valor", largura: 114 },
  ], [ehEntrada, ehTodos, segmentoFixo, modoData]);

  const colunasExibidas = useMemo<Coluna[]>(() => {
    const porChave = new Map<ChaveColuna, Coluna>(colunas.map((coluna) => [coluna.chave, coluna]));
    const ordenadas = ordemColunas.flatMap((chave) => porChave.get(chave) ?? []);
    return [...ordenadas, ...colunas.filter((coluna) => !ordemColunas.includes(coluna.chave))]
      .filter((coluna) => !colunasOcultas.includes(coluna.chave));
  }, [colunas, ordemColunas, colunasOcultas]);

  function moverColuna(origem: ChaveColuna, destino: ChaveColuna) {
    if (origem === destino) return;
    const restantes = ordemColunas.filter((chave) => chave !== origem);
    const indiceDestino = restantes.indexOf(destino);
    const inserirDepois = ordemColunas.indexOf(origem) < ordemColunas.indexOf(destino);
    restantes.splice(inserirDepois ? indiceDestino + 1 : indiceDestino, 0, origem);
    setOrdemColunas(restantes);
  }

  function arrastoColuna(chave: ChaveColuna) {
    return {
      draggable: true,
      title: "Arraste para reordenar",
      onDragStart: (evento: ReactDragEvent<HTMLButtonElement>) => {
        evento.dataTransfer.effectAllowed = "move";
        evento.dataTransfer.setData("text/plain", chave);
        setColunaArrastada(chave);
      },
      onDragEnd: () => setColunaArrastada(null),
    };
  }

  function destinoColuna(chave: ChaveColuna) {
    return {
      onDragOver: (evento: ReactDragEvent<HTMLTableCellElement>) => {
        if (colunaArrastada) evento.preventDefault();
      },
      onDrop: (evento: ReactDragEvent<HTMLTableCellElement>) => {
        evento.preventDefault();
        if (colunaArrastada) moverColuna(colunaArrastada, chave);
        setColunaArrastada(null);
      },
    };
  }

  const temPeriodoInicial = Boolean(filtroInicial?.inicio || filtroInicial?.fim);
  const filtrados = useMemo(() => {
    const textoBusca = busca.trim().toLocaleLowerCase("pt-BR");
    return lancamentos.filter((linha) => {
      const datasDoModo = datasDaLinhaNoModo(linha, modoData);
      if (temPeriodoInicial) {
        const inicio = filtroInicial?.inicio?.slice(0, 10);
        const fim = filtroInicial?.fim?.slice(0, 10);
        const dentro = datasDoModo.some((data) => {
          const valor = (data || "").slice(0, 10);
          return Boolean(valor) && (!inicio || valor >= inicio) && (!fim || valor <= fim);
        });
        if (!dentro) return false;
      } else if (!todosOsMeses) {
        const dentro = datasDoModo.some((data) => mesesSelecionados.includes((data || "").slice(0, 7)));
        if (!dentro) return false;
      }
      if (!situacaoVisivelNoCaixa(statusParaFiltro(linha), situacaoFiltro)) return false;
      if (!correspondeAoSegmentoCaixa(linha, caixaFiltro)) return false;
      if (!correspondeAoFluxo(linha, fluxoFiltro)) return false;
      if (totalFiltro !== null && !(ehEmAberto(linha) && fluxoRelatorio(linha) === (totalFiltro === "A_RECEBER" ? "ENTRADA" : "SAIDA"))) return false;
      if (contaFiltro !== null && linha.contaBancaria !== contaFiltro) return false;
      if (docFiltro !== null && tipoDocumento(linha) !== docFiltro) return false;
      const texto = [linha.documento, ...(linha.raw.numerosDocumento ?? []), linha.descricao, linha.categoria, linha.favorecido,
      linha.favorecidoPessoa, linha.fornecedor, linha.aeronave, linha.contaBancaria, linha.fluxo].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
      return texto.includes(textoBusca);
    }).sort((a, b) => {
      const chave = ordenacao.chave;
      const comparacao = chave === "valor" ? a.valor - b.valor
        : String(chave === "data" ? dataParaOrdenacao(a, modoData) : a[chave] ?? "").localeCompare(
          String(chave === "data" ? dataParaOrdenacao(b, modoData) : b[chave] ?? ""), "pt-BR", { numeric: true });
      return ordenacao.crescente ? comparacao : -comparacao;
    });
  }, [lancamentos, busca, situacaoFiltro, caixaFiltro, fluxoFiltro, totalFiltro, mesesSelecionados, todosOsMeses,
    filtroInicial?.inicio, filtroInicial?.fim, temPeriodoInicial, ordenacao, modoData, contaFiltro, docFiltro]);

  const selecao = useMemo(() => new Set(selecionados), [selecionados]);
  const expansao = useMemo(() => new Set(expandidos), [expandidos]);
  const selecionadosVisiveis = filtrados.filter((linha) => selecao.has(linha.id));
  const baixaveisSelecionados = selecionadosVisiveis.filter(podeBaixar);
  const excluiveisSelecionados = selecionadosVisiveis.flatMap((linha) => !ehEspelhoFolha(linha) && linha.raw.lancamentoId && linha.caixa !== "HOLDING" ? [{ linha, lancamentoId: linha.raw.lancamentoId }] : []);
  const progressoBaixa = loteBaixa && loteBaixa.total > 1 ? `Lançamento ${loteBaixa.total - loteBaixa.fila.length} de ${loteBaixa.total}` : undefined;
  const totalListado = filtrados.reduce((soma, linha) => soma + linha.valor, 0);
  const paginas = porPagina === 0 ? 1 : Math.max(1, Math.ceil(filtrados.length / porPagina));
  const paginaAtual = Math.max(1, Math.min(pagina, paginas));
  const linhas = porPagina === 0 ? filtrados : filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
  const todasSelecionadas = linhas.length > 0 && linhas.every((linha) => selecao.has(linha.id));
  const algumasSelecionadas = linhas.some((linha) => selecao.has(linha.id));
  const todasExpandidas = linhas.length > 0 && linhas.every((linha) => expansao.has(linha.id));
  const itensRelatorio = selecionadosVisiveis.length ? selecionadosVisiveis : filtrados;
  const totalRelatorio = itensRelatorio.reduce((soma, linha) => soma + linha.valor, 0);
  const totaisFluxoVisiveis = useMemo(() => itensRelatorio.reduce((acc, linha) => {
    if (statusParaFiltro(linha) === "CANCELADO") return acc;
    if (fluxoRelatorio(linha) === "ENTRADA") {
      if (linha.situacao === "PAGO") acc.entradas += linha.valor;
      else if (ehEmAberto(linha)) acc.aReceber += linha.valor;
    } else {
      acc.saidas += linha.valor;
      if (ehEmAberto(linha)) acc.aPagar += linha.valor;
    }
    return acc;
  }, { entradas: 0, saidas: 0, aReceber: 0, aPagar: 0 }), [itensRelatorio]);
  const anoSeletor = Number(mes.slice(0, 4));
  const mesesDoAno = Array.from({ length: 12 }, (_, indice) => `${anoSeletor}-${String(indice + 1).padStart(2, "0")}`);
  const periodo = temPeriodoInicial
    ? `${filtroInicial?.inicio ? dataOuTraco(filtroInicial.inicio) : "Início"} a ${filtroInicial?.fim ? dataOuTraco(filtroInicial.fim) : "hoje"}`
    : todosOsMeses ? "Todas as datas" : mesesSelecionados.length === 1 ? rotuloMes(mesesSelecionados[0]) : `${mesesSelecionados.length} meses selecionados`;
  const periodoImpressao = temPeriodoInicial || todosOsMeses ? periodo : [...mesesSelecionados].sort().map(rotuloMes).join(", ");
  const filtrosAtivos = Number(situacaoFiltro !== "TODAS")
    + Number(caixaFiltro !== "TODOS") + Number(fluxoFiltro !== "TODOS") + Number(totalFiltro !== null)
    + Number(contaFiltro !== null) + Number(docFiltro !== null) + Number(modoData !== "EMISSAO");

  const itensDock = useMemo<ItemDockFinanceiro[]>(() => {
    const lista: ItemDockFinanceiro[] = [
      {
        id: "todos",
        rotulo: "Todos os Lançamentos",
        icone: <Layers size={20} />,

        ativo: fluxoFiltro === "TODOS" && caixaFiltro === "TODOS",
        aoClicar: () => {
          setEspelhoCotistaAberto(false);
          setFluxoFiltro("TODOS");
          setCaixaFiltro("TODOS");
          setTotalFiltro(null);
        },
      },
      {
        id: "entrada",
        rotulo: "Entradas",
        icone: <ArrowUpCircle size={20} />,

        ativo: fluxoFiltro === "ENTRADA" && caixaFiltro === "TODOS",
        aoClicar: () => {
          setEspelhoCotistaAberto(false);
          setFluxoFiltro("ENTRADA");
          setCaixaFiltro("TODOS");
          setTotalFiltro(null);
        },
      },
      {
        id: "saida",
        rotulo: "Saídas",
        icone: <ArrowDownCircle size={20} />,

        ativo: fluxoFiltro === "SAIDA" && caixaFiltro === "TODOS",
        aoClicar: () => {
          setEspelhoCotistaAberto(false);
          setFluxoFiltro("SAIDA");
          setCaixaFiltro("TODOS");
          setTotalFiltro(null);
        },
      },
    ];

    if (!segmentoFixo) {
      lista.push({
        id: "particulares",
        rotulo: "Despesas Particulares",
        icone: <User size={20} />,

        ativo: caixaFiltro === "PARTICULAR",
        aoClicar: () => {
          setEspelhoCotistaAberto(false);
          setCaixaFiltro((atual) => (atual === "PARTICULAR" ? "TODOS" : "PARTICULAR"));
          setFluxoFiltro("TODOS");
          setTotalFiltro(null);
        },
      });
    }

    if (espelhoCotista) {
      lista.push({
        id: "financeiro-cotista",
        rotulo: "Financeiro Cotista",
        icone: <Wallet size={20} />,

        ativo: espelhoCotistaAberto,
        aoClicar: () => setEspelhoCotistaAberto((atual) => !atual),
      });
    }

    return lista;
  }, [fluxoFiltro, caixaFiltro, segmentoFixo, espelhoCotista, espelhoCotistaAberto]);

  useEffect(() => { setPagina((atual) => Math.min(atual, paginas)); }, [paginas]);

  function alternarColuna(chave: ChaveColuna) {
    setColunasOcultas((atuais) => atuais.includes(chave) ? atuais.filter((item) => item !== chave) : [...atuais, chave]);
  }

  function alternarSelecao(idLinha: string) {
    setSelecionados((atuais) => atuais.includes(idLinha) ? atuais.filter((item) => item !== idLinha) : [...atuais, idLinha]);
  }
  function alternarPagina() {
    const ids = new Set(linhas.map((linha) => linha.id));
    setSelecionados((atuais) => todasSelecionadas ? atuais.filter((item) => !ids.has(item)) : [...new Set([...atuais, ...ids])]);
  }
  function alternarExpansao(idLinha: string) {
    setExpandidos((atuais) => atuais.includes(idLinha) ? atuais.filter((item) => item !== idLinha) : [...atuais, idLinha]);
  }
  function alternarGrupo(grupo: string) {
    setGruposRecolhidos((atuais) => atuais.includes(grupo) ? atuais.filter((item) => item !== grupo) : [...atuais, grupo]);
  }
  function alternarTodas() {
    const ids = new Set(linhas.map((linha) => linha.id));
    setExpandidos((atuais) => todasExpandidas ? atuais.filter((item) => !ids.has(item)) : [...new Set([...atuais, ...ids])]);
  }
  function mudarMes(delta: number) {
    const data = new Date(`${mes}-01T12:00:00`);
    data.setMonth(data.getMonth() + delta);
    const proximo = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
    setMes(proximo); setMesesSelecionados([proximo]); setTodosOsMeses(false); setPagina(1);
  }
  function selecionarMesPeloCalendario(valor: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return;
    const competencia = valor.slice(0, 7);
    setMes(competencia); setMesesSelecionados([competencia]); setTodosOsMeses(false); setPagina(1);
  }
  function alternarMes(valor: string) {
    setMes(valor);
    setTodosOsMeses(false);
    setMesesSelecionados((atuais) => atuais.includes(valor)
      ? atuais.length > 1 ? atuais.filter((item) => item !== valor) : atuais
      : [...atuais, valor]);
  }
  function irParaMesAtual() {
    const atual = mesAtualIso();
    setMes(atual); setMesesSelecionados([atual]); setTodosOsMeses(false); setSeletorMesAberto(false); setPagina(1);
    botaoPeriodoRef.current?.focus();
  }
  function irParaTodasDatas() {
    setTodosOsMeses(true); setSeletorMesAberto(false); setPagina(1);
    botaoPeriodoRef.current?.focus();
  }
  function limparFiltros() {
    setBusca(""); setSituacaoFiltro("TODAS"); setCaixaFiltro("TODOS"); setFluxoFiltro("TODOS"); setTotalFiltro(null);
    setContaFiltro(null); setDocFiltro(null); setModoData("EMISSAO");
  }
  function excluirLinha(linha: LinhaConta) {
    if (ehEspelhoFolha(linha)) return;
    const lancamentoId = linha.raw.lancamentoId;
    if (!lancamentoId) return;
    setMenuLinhaId(null);
    setExclusaoPendente([{ linha, lancamentoId }]);
  }

  function excluirSelecionados() {
    setExclusaoPendente(excluiveisSelecionados);
  }

  async function confirmarExclusao() {
    const alvos = exclusaoPendente ?? [];
    setExclusaoPendente(null);
    let excluidos = 0;
    try {
      for (const { linha, lancamentoId } of alvos) {
        await excluirLancamento(lancamentoId);
        excluidos += 1;
        setLancamentosExcluidos((atuais) => [...atuais, lancamentoId]);
        setSelecionados((atuais) => atuais.filter((item) => item !== linha.id));
      }
      toast.success(`${excluidos} ${excluidos === 1 ? "lançamento excluído" : "lançamentos excluídos"}.`);
    } catch (erro) {
      const mensagem = userFacingMessage(erro, "Não foi possível excluir o lançamento.");
      toast.error(excluidos ? `${excluidos} de ${alvos.length} excluídos. ${mensagem}` : mensagem);
    } finally {
      await recarregar();
    }
  }

  function iniciarBaixaEmLote() {
    const [primeiro, ...restante] = baixaveisSelecionados;
    if (!primeiro) return;
    setLoteBaixa({ total: baixaveisSelecionados.length, fila: restante });
    setContaBaixa(primeiro);
  }
  function fecharBaixa() {
    setContaBaixa(null);
    setLoteBaixa(null);
  }
  function concluirBaixa() {
    const [proximo, ...restante] = loteBaixa?.fila ?? [];
    if (proximo && loteBaixa) {
      setLoteBaixa({ total: loteBaixa.total, fila: restante });
      setContaBaixa(proximo);
    } else {
      fecharBaixa();
    }
  }

  async function editarLinha(linha: LinhaConta) {
    if (ehEspelhoFolha(linha)) return;
    const movimento = movimentoDaLinha(linha);
    if (movimento) { setMenuLinhaId(null); setMovimentoEditando(movimento); return; }
    const raw = linha.raw as unknown as Record<string, unknown>;
    const id = String(raw.lancamentoId ?? linha.id ?? "");
    if (!id) return;
    setMenuLinhaId(null);
    try {
      const registro = await buscarRegistroLancamento(id);
      if (!registro) { toast.error("Este lançamento não foi encontrado no banco de dados."); return; }
      setLancamentoEditando(edicaoDoRegistro(registro));
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível carregar o lançamento para edição."));
    }
  }

  function iniciarResize(evento: ReactPointerEvent<HTMLSpanElement>, chave: ChaveColuna) {
    evento.preventDefault(); evento.stopPropagation();
    const cabecalho = evento.currentTarget.closest("th");
    if (!cabecalho) return;
    pararResizeRef.current?.();
    const inicio = evento.clientX;
    const escala = zoom / 100;
    const larguraInicial = cabecalho.getBoundingClientRect().width / escala;
    const mover = (e: PointerEvent) => setLarguras((atuais) => ({ ...atuais, [chave]: Math.max(84, larguraInicial + (e.clientX - inicio) / escala) }));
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

  function iniciarArrasteTabela(evento: ReactPointerEvent<HTMLDivElement>) {
    if (!evento.isPrimary || evento.button !== 0 || evento.pointerType === "touch") return;
    if (evento.target instanceof Element && evento.target.closest("button, a, input, select, textarea, .erp-redimensionar")) return;

    stopDragRef.current?.();
    const container = evento.currentTarget;
    const inicioX = evento.clientX;
    const scrollInicial = container.scrollLeft;
    const ponteiroId = evento.pointerId;
    let arrastou = false;

    const mover = (movimento: PointerEvent) => {
      if (movimento.pointerId !== ponteiroId) return;
      const deslocamento = movimento.clientX - inicioX;
      if (!arrastou && Math.abs(deslocamento) > 5) {
        arrastou = true;
        setArrastandoTabela(true);
      }
      if (arrastou) {
        movimento.preventDefault();
        container.scrollLeft = scrollInicial - deslocamento;
      }
    };
    const parar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", parar);
      window.removeEventListener("pointercancel", parar);
      if (arrastou) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 0);
      }
      setArrastandoTabela(false);
      stopDragRef.current = null;
    };

    stopDragRef.current = parar;
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", parar);
    window.addEventListener("pointercancel", parar);
  }

  return (
    <section className={`erp-financeiro ${ehEntrada ? "erp-entrada" : ehTodos ? "erp-todos" : "erp-saida"}`} aria-label={titulo}>
      <style>{ESTILOS_FINANCEIRO}</style>
      {!ehEntrada && !ehTodos && !ocultarSolicitacoesSaida && <nav className="erp-abas" aria-label="Registro de saída">
        <TabsProvider defaultValue="lancamentos" value={abaSaida} onValueChange={(valor) => setAbaSaida(valor as "lancamentos" | "solicitacoes")}>
          <TabsBtn value="lancamentos" className="inline-flex items-center gap-[7px] min-h-[30px] px-3 rounded-[5px] text-[11.5px] font-semibold text-[color:var(--erp-muted)] hover:text-[color:var(--erp-text)] data-[active=true]:text-[color:var(--erp-text)]">Lançamentos</TabsBtn>
          {(solicitacoesPendentes > 0 || abaSaida === "solicitacoes") && <TabsBtn value="solicitacoes" className="inline-flex items-center gap-[7px] min-h-[30px] px-3 rounded-[5px] text-[11.5px] font-semibold text-[color:var(--erp-muted)] hover:text-[color:var(--erp-text)] data-[active=true]:text-[color:var(--erp-text)]">Solicitações de pagamento {solicitacoesPendentes > 0 && <span className="min-w-[18px] rounded-[9px] bg-[#e11d48] px-[5px] py-px text-center text-[10px] text-white">{solicitacoesPendentes}</span>}</TabsBtn>}
        </TabsProvider>
      </nav>}
      {!ehEntrada && !ehTodos && !ocultarSolicitacoesSaida && <div style={{ display: abaSaida === "solicitacoes" ? "block" : "none" }}>
        <AbaSolicitacoesPagamento contasBancarias={contasBancarias} aoAlterarQuantidade={atualizarSolicitacoesPendentes} />
      </div>}
      {espelhoCotista && espelhoCotistaAberto ? (
        <EspelhoLancamentosCotista />
      ) : (ehEntrada || ehTodos || ocultarSolicitacoesSaida || abaSaida === "lancamentos") && !relatorioMensalAberto && <div className="erp-tela">
        <header className="erp-cabecalho">
          <div className="erp-cabecalho-esquerda">
            <BotaoNovoLancamento rotulo={ehEntrada ? "Registrar entrada" : "Novo registro"} aoClicar={() => ((ehEntrada || ehTodos) ? setEscolhaEntradaAberta(true) : fluxo === "SAIDA" ? setEscolhaNovaSaidaAberta(true) : setNovo(true))} />
            <button type="button" className="erp-btn [--borda-relatorios:rgba(74,144,226,1)] dark:[--borda-relatorios:#038177]" style={{ borderColor: "var(--borda-relatorios)" }} onClick={() => setRelatorioMensalAberto(true)}>
              <FileBarChart2 size={15} aria-hidden="true" />
              Relatórios Mensais
            </button>
          </div>
            <div className="erp-cabecalho-direita">
              {ehTodos ? (
                <div className="erp-resumo-grupo">
                  <div className="erp-resumo erp-resumo-entrada">
                    <span>ENTRADA</span>
                    <strong>{carregando ? "—" : formatarMoeda(totaisFluxoVisiveis.entradas)}</strong>
                  </div>
                  <button type="button" className="erp-resumo erp-resumo-botao erp-resumo-receber" aria-pressed={totalFiltro === "A_RECEBER"}
                    title="Mostrar somente o que tem a receber em aberto"
                    onClick={() => setTotalFiltro(totalFiltro === "A_RECEBER" ? null : "A_RECEBER")}>
                    <span>A RECEBER</span>
                    <strong>{carregando ? "—" : formatarMoeda(totaisFluxoVisiveis.aReceber)}</strong>
                  </button>
                  <div className="erp-resumo erp-resumo-saida-borda">
                    <span>Saídas</span>
                    <strong>{carregando ? "—" : formatarMoeda(totaisFluxoVisiveis.saidas)}</strong>
                  </div>
                  <button type="button" className="erp-resumo erp-resumo-saida erp-resumo-botao" aria-pressed={totalFiltro === "A_PAGAR"}
                    title="Mostrar somente as despesas em aberto para pagar"
                    onClick={() => setTotalFiltro(totalFiltro === "A_PAGAR" ? null : "A_PAGAR")}>
                    <span>A PAGAR</span>
                    <strong>{carregando ? "—" : formatarMoeda(totaisFluxoVisiveis.aPagar)}</strong>
                  </button>
                  <div className="erp-resumo erp-resumo-saldo">
                    <span>Saldo</span>
                    <strong>{carregando ? "—" : formatarMoeda(totaisFluxoVisiveis.entradas - totaisFluxoVisiveis.saidas)}</strong>
                  </div>
                </div>
              ) : (
                <div className="erp-resumo">
                  <span>{selecionadosVisiveis.length ? "Total selecionado" : "Total listado"}</span>
                  <strong>{carregando ? "—" : formatarMoeda(totalRelatorio)}</strong>
                </div>
              )}
            </div>
        </header>

        <div className="erp-toolbar" role="group" aria-label="Ações dos lançamentos">
          <div className="erp-toolbar-esquerda">
            <label className="erp-busca-inline">
              <span className="erp-sr-only">Buscar lançamento</span>
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                placeholder="Buscar lançamento..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
              {busca && (
                <button type="button" className="erp-busca-limpar" aria-label="Limpar busca" onClick={() => setBusca("")}>
                  <X size={12} />
                </button>
              )}
            </label>
            <div className="erp-periodo" ref={periodoRef}>
              {!temPeriodoInicial && <button type="button" ref={botaoPeriodoRef} className="erp-btn erp-btn-periodo" aria-expanded={seletorMesAberto}
                aria-haspopup="dialog" aria-controls={`${id}-meses`} onClick={() => setSeletorMesAberto((atual) => !atual)}>
                {todosOsMeses ? "Todas as datas" : "Mês Atual"}<ChevronDown size={12} aria-hidden="true" />
              </button>}
              <div className="erp-navegacao-mes">
                {!temPeriodoInicial && <button type="button" className="erp-btn erp-btn-icone" aria-label="Mês anterior" onClick={() => mudarMes(-1)}><ChevronLeft size={15} /></button>}
                {!temPeriodoInicial ? (
                  <DateInput
                    aria-label="Competência do Financeiro Share"
                    value={`${mes}-01`}
                    onChange={(event) => selecionarMesPeloCalendario(event.currentTarget.value)}
                    className="h-8 w-[170px] text-xs"
                  />
                ) : <span className="erp-rotulo-periodo">{periodo}</span>}
                {!temPeriodoInicial && <button type="button" className="erp-btn erp-btn-icone" aria-label="Próximo mês" onClick={() => mudarMes(1)}><ChevronRight size={15} /></button>}
              </div>
              {seletorMesAberto && !temPeriodoInicial && (
                <div id={`${id}-meses`} ref={dialogoPeriodoRef} className="erp-seletor-mes" role="dialog" aria-label="Selecionar meses">
                  <div className="erp-seletor-cabecalho">
                    <button type="button" className="erp-btn erp-btn-icone" aria-label="Ano anterior" onClick={() => setMes(`${anoSeletor - 1}-${mes.slice(5)}`)}><ChevronLeft size={15} /></button>
                    <strong>{anoSeletor}</strong>
                    <button type="button" className="erp-btn erp-btn-icone" aria-label="Próximo ano" onClick={() => setMes(`${anoSeletor + 1}-${mes.slice(5)}`)}><ChevronRight size={15} /></button>
                  </div>
                  <div className="erp-meses">{mesesDoAno.map((valor) => (
                    <button type="button" key={valor} aria-pressed={mesesSelecionados.includes(valor)} onClick={() => alternarMes(valor)}>{nomeMes(valor, "short").replace(".", "")}</button>
                  ))}</div>
                  <div className="erp-seletor-rodape"><span>Selecione um ou mais meses.</span><div className="erp-seletor-acoes">{fluxo === "SAIDA" && <button type="button" className="erp-btn" onClick={irParaTodasDatas}>Todas as datas</button>}<button type="button" className="erp-btn" onClick={irParaMesAtual}>Mês atual</button></div></div>
                </div>
              )}
            </div>
            <button type="button" className={`erp-btn ${mostrarFiltros ? "erp-btn-ativo" : ""}`} aria-expanded={mostrarFiltros}
              aria-controls={`${id}-filtros`} onClick={() => setMostrarFiltros((atual) => !atual)}>
              <Filter size={14} aria-hidden="true" />Filtrar{filtrosAtivos > 0 && <span className="erp-contador">{filtrosAtivos}</span>}
            </button>
            <button type="button" className="erp-btn erp-btn-sutis" disabled={carregando || !linhas.length} onClick={alternarTodas} title={todasExpandidas ? "Recolher todas" : "Expandir todas"}>
              <List size={14} aria-hidden="true" />{todasExpandidas ? "Recolher" : "Expandir"}
            </button>
            <button type="button" className="erp-btn erp-btn-sutis" onClick={() => { setLarguras({}); setOrdemColunas([]); setColunasOcultas([]); }} title="Restaurar colunas">
              <Columns2 size={14} aria-hidden="true" />Restaurar
            </button>
          </div>

          <div className="erp-toolbar-direita">
            <ControleZoomTabela zoom={zoom} alterar={alterarZoom} restaurar={() => definirZoom(100)} />
            <div className="erp-colunas-ancora" ref={colunasMenuRef}>
              <button type="button" className={`erp-btn ${menuColunasAberto ? "erp-btn-ativo" : ""}`} aria-expanded={menuColunasAberto} aria-controls={`${id}-colunas`}
                onClick={() => setMenuColunasAberto((atual) => !atual)}>
                <List size={14} aria-hidden="true" />Colunas
              </button>
              {menuColunasAberto && (
                <div className="erp-colunas-lista" id={`${id}-colunas`} role="listbox" aria-multiselectable="true" aria-label="Exibir/ocultar colunas">
                  {colunas.map((coluna) => {
                    const visivel = !colunasOcultas.includes(coluna.chave);
                    return (
                      <button
                        type="button"
                        key={coluna.chave}
                        role="option"
                        aria-selected={visivel}
                        disabled={visivel && colunasExibidas.length === 1}
                        onClick={() => alternarColuna(coluna.chave)}
                      >
                        <span className="erp-coluna-rotulo">{coluna.rotulo}</span>
                        <span className="erp-coluna-olho" aria-hidden="true">
                          {visivel ? <Eye size={14} /> : <EyeOff size={14} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <button type="button" className="erp-btn erp-btn-imprimir" disabled={carregando || !filtrados.length} onClick={() => window.print()}>
              <Printer size={14} aria-hidden="true" />Imprimir
            </button>
          </div>
        </div>

        {mostrarFiltros && (
          <div className="erp-filtros" id={`${id}-filtros`}>
            {!segmentoFixo && (
              <label className="erp-filtro-caixa">
                <span className="erp-sr-only">Caixa</span>
                <select value={caixaFiltro} onChange={(e) => setCaixaFiltro(e.target.value)}>
                  <option value="TODOS">Todos os grupos / caixas</option>
                  <option value="EMPRESA">Despesas empresa</option>
                  <option value="IMPOSTOS">Impostos e tributos</option>
                  <option value="PARTICULAR">Despesas particulares</option>
                  <option value="FOLHA">Folha de pagamento</option>
                  <option value="REEMBOLSOS">Reembolsos</option>
                  <option value="OUTRAS_ENTRADAS">Outras entradas</option>
                  <option value="SHARE">Somente Share</option>
                </select>
              </label>
            )}
            <label className="erp-filtro-fluxo">
              <span className="erp-sr-only">Fluxo</span>
              <select value={fluxoFiltro} onChange={(e) => setFluxoFiltro(e.target.value as "TODOS" | FluxoLinha)}>
                <option value="TODOS">Todos os fluxos</option>
                {fluxosFiltro.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <button type="button" className="erp-btn erp-btn-sutis" onClick={limparFiltros}>
              <X size={14} aria-hidden="true" />Limpar filtros
            </button>
          </div>
        )}

        {selecionadosVisiveis.length > 1 && (
          <div className="erp-barra-selecao" role="region" aria-label="Ações para os lançamentos selecionados">
            <span>{selecionadosVisiveis.length} selecionados</span>
            <button type="button" className="erp-btn erp-btn-primario" disabled={!baixaveisSelecionados.length} onClick={iniciarBaixaEmLote}>
              DAR BAIXA ({baixaveisSelecionados.length})
            </button>
            <button type="button" className="erp-btn erp-btn-perigo" disabled={!excluiveisSelecionados.length} onClick={excluirSelecionados}>
              <Trash2 size={14} aria-hidden="true" />EXCLUIR ({excluiveisSelecionados.length})
            </button>
          </div>
        )}
        {erro && <TransientNotice status="error"><div className="erp-erro" role="alert"><span>{String(erro)}</span><button type="button" className="erp-btn" onClick={() => void recarregar()}>Tentar novamente</button></div></TransientNotice>}
        {erroLancamentosShareDiretos && <TransientNotice status="error"><div className="erp-erro" role="alert"><span>{erroLancamentosShareDiretos}</span><button type="button" className="erp-btn" onClick={() => void carregarAuxiliaresShare()}>Tentar novamente</button></div></TransientNotice>}

        <div ref={anchorBackTop} className={`relative ${ehTodos ? "mt-[1px] mb-[1px] py-[13px]" : ""}`}>
        <div
          className={`erp-tabela-container ${arrastandoTabela ? "erp-arrastando" : ""}`}
          role="region"
          aria-label="Tabela de lançamentos; arraste para rolar horizontalmente"
          tabIndex={0}
          aria-busy={carregando}
          onPointerDown={iniciarArrasteTabela}
          onClickCapture={(evento) => {
            if (suppressClickRef.current) {
              evento.preventDefault();
              evento.stopPropagation();
              suppressClickRef.current = false;
            }
          }}
        >
          <table className="erp-tabela" style={{ zoom: zoom / 100 }}>
            <caption className="erp-sr-only">{titulo} — {periodo}</caption>
            <colgroup>
              <col style={{ width: 82 }} />
              {colunasExibidas.map((coluna) => (
                <col key={coluna.chave} style={{ width: larguras[coluna.chave] ?? coluna.largura }} />
              ))}
            </colgroup>
            <thead><tr>
              <th scope="col" className="erp-th-acoes">
                <div className="erp-celula-selecao">
                  <Checkbox marcado={todasSelecionadas} parcial={algumasSelecionadas && !todasSelecionadas}
                    desabilitado={carregando || !linhas.length} rotulo="Selecionar todos desta página" aoMudar={alternarPagina} />
                </div>
              </th>
              {colunasExibidas.map((coluna) => <th scope="col" key={coluna.chave} {...destinoColuna(coluna.chave)}
                className={[coluna.chave === "situacao" ? "erp-th-status" : "", colunaArrastada === coluna.chave ? "erp-th-arrastada" : ""].filter(Boolean).join(" ") || undefined}
                aria-sort={ordenacao.chave === coluna.chave ? ordenacao.crescente ? "ascending" : "descending" : "none"}>
                {coluna.chave === "situacao" ? (
                  <div className="erp-status-th-conteudo">
                    <div className="erp-status-filtro-anchor" ref={statusFiltroRef}>
                      <button
                        type="button"
                        className={`erp-status-filtro-trigger ${situacaoFiltro !== "TODAS" ? "erp-status-filtro-ativo" : ""}`}
                        aria-label="Filtrar por status"
                        title="Filtrar por status"
                        aria-haspopup="dialog"
                        aria-expanded={statusFiltroAberto}
                        onClick={() => setStatusFiltroAberto((aberto) => !aberto)}
                      >
                        <Filter size={12} aria-hidden="true" />
                      </button>
                      {statusFiltroAberto && (
                        <div className="erp-status-filtro-menu" role="dialog" aria-label="Filtrar por status">
                          <button type="button" aria-pressed={situacaoFiltro === "TODAS"} onClick={() => { setSituacaoFiltro("TODAS"); setStatusFiltroAberto(false); }}>Todos os status</button>
                          {STATUS_FILTRO.filter(({ valor }) => !ehEntrada || valor !== "PAGO").map(({ valor, rotulo }) => (
                            <button key={valor} type="button" aria-pressed={situacaoFiltro === valor} onClick={() => { setSituacaoFiltro(valor); setStatusFiltroAberto(false); }}>
                              {rotulo}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" {...arrastoColuna(coluna.chave)} className="erp-ordenar" onClick={() => setOrdenacao((atual) => ({ chave: coluna.chave, crescente: atual.chave === coluna.chave ? !atual.crescente : true }))}>
                      <span>{coluna.rotulo}</span><ChevronsUpDown size={11} aria-hidden="true" />
                    </button>
                  </div>
                ) : ehColunaFiltravel(coluna.chave) ? (
                  <div className="erp-status-th-conteudo">
                    <div className="erp-status-filtro-anchor erp-coluna-filtro-anchor">
                      <button
                        type="button"
                        className={`erp-status-filtro-trigger ${filtroColunaAtivo(coluna.chave) ? "erp-status-filtro-ativo" : ""}`}
                        aria-label={`Filtrar por ${TITULOS_FILTRO_COLUNA[coluna.chave]}`}
                        title={`Filtrar por ${TITULOS_FILTRO_COLUNA[coluna.chave]}`}
                        aria-haspopup="dialog"
                        aria-expanded={colunaFiltroAberta === coluna.chave}
                        onClick={() => setColunaFiltroAberta((atual) => (atual === coluna.chave ? null : coluna.chave))}
                      >
                        <Filter size={12} aria-hidden="true" />
                      </button>
                      {colunaFiltroAberta === coluna.chave && (
                        <div className="erp-status-filtro-menu" role="dialog" aria-label={`Filtrar por ${TITULOS_FILTRO_COLUNA[coluna.chave]}`}>
                          {opcoesFiltroColuna(coluna.chave).map((opcao) => (
                            <button key={opcao.rotulo} type="button" aria-pressed={opcao.ativo} onClick={() => { opcao.aplicar(); setColunaFiltroAberta(null); }}>
                              {opcao.rotulo}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" {...arrastoColuna(coluna.chave)} className="erp-ordenar" onClick={() => setOrdenacao((atual) => ({ chave: coluna.chave, crescente: atual.chave === coluna.chave ? !atual.crescente : true }))}>
                      <span>{coluna.rotulo}</span><ChevronsUpDown size={11} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button type="button" {...arrastoColuna(coluna.chave)} className={`erp-ordenar ${coluna.chave === "valor" ? "erp-ordenar-direita" : ""}`} onClick={() => setOrdenacao((atual) => ({ chave: coluna.chave, crescente: atual.chave === coluna.chave ? !atual.crescente : true }))}>
                    <span>{coluna.rotulo}</span><ChevronsUpDown size={11} aria-hidden="true" />
                  </button>
                )}
                <span className="erp-redimensionar" onPointerDown={(e) => iniciarResize(e, coluna.chave)} aria-hidden="true" title="Arraste para ajustar a coluna" />
              </th>)}
            </tr></thead>
            <tbody>
              {carregando ? <tr><td colSpan={colunasExibidas.length + 1} className="erp-estado"><Loader2 size={16} className="erp-girando" aria-hidden="true" />Carregando lançamentos...</td></tr>
                : linhas.length ? (() => {
                  const grupos = new Map<string, LinhaConta[]>();
                  for (const item of linhas) {
                    const grupo = grupoNormalizado(item) || "SEM GRUPO";
                    const itens = grupos.get(grupo) ?? [];
                    itens.push(item);
                    grupos.set(grupo, itens);
                  }
                  return Array.from(grupos.entries()).flatMap(([grupo, itens]) => [
                    <tr key={`grupo-categoria-${grupo}`} className="border-y border-primary/20 bg-primary/[.07]">
                      <th colSpan={colunasExibidas.length + 1} scope="rowgroup" className="p-0">
                        <button type="button" onClick={() => alternarGrupo(grupo)} aria-expanded={!gruposRecolhidos.includes(grupo)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[10px] font-black uppercase tracking-wider text-primary">
                          <ChevronDown size={12} aria-hidden="true" className={`transition-transform ${gruposRecolhidos.includes(grupo) ? "-rotate-90" : ""}`} />
                          <span>{grupo} <span className="ml-1 font-medium text-muted-foreground">({itens.length})</span></span>
                        </button>
                      </th>
                    </tr>,
                    ...(gruposRecolhidos.includes(grupo) ? [] : itens.map((linha) => {
                  const aberta = expansao.has(linha.id);
                  const indiceLinha = lancamentos.findIndex((item) => item.id === linha.id);
                  const detalheId = `${id}-detalhes-${indiceLinha}`;
                  const dadosDetalhe = aberta ? obterDetalhes?.(linha) ?? {} : {};
                  return <Fragment key={linha.id}>
                    <tr className={`erp-linha ${selecao.has(linha.id) ? "erp-linha-selecionada" : ""} ${aberta ? "erp-linha-aberta" : ""}`}
                      onClick={() => alternarExpansao(linha.id)}>
                      <td className="erp-td-acoes" onClick={(e) => e.stopPropagation()}><div className="erp-celula-selecao">
                        <button type="button" className="erp-expandir" aria-label={`${aberta ? "Recolher" : "Expandir"} ${linha.descricao}`}
                          aria-expanded={aberta} aria-controls={aberta ? detalheId : undefined} onClick={() => alternarExpansao(linha.id)}>
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                        <Checkbox marcado={selecao.has(linha.id)} rotulo={`Selecionar ${linha.descricao}`} aoMudar={() => alternarSelecao(linha.id)} />
                        <DropdownMenu open={menuLinhaId === linha.id} onOpenChange={(aberto) => setMenuLinhaId(aberto ? linha.id : null)} modal={false}>
                          <DropdownMenuTrigger asChild><button type="button" className="erp-botao-menu" aria-label={`Ações de ${linha.descricao}`}><MoreVertical size={14} aria-hidden="true" /></button></DropdownMenuTrigger>
                          <DropdownMenuContent align="start" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuItem disabled={ehEspelhoFolha(linha)} onSelect={() => editarLinha(linha)}><Pencil size={14} /> Editar</DropdownMenuItem>
                            {ehEspelhoFolha(linha) && <DropdownMenuItem disabled>Gerencie na Folha de Pagamento</DropdownMenuItem>}
                            <DropdownMenuItem disabled={!podeBaixar(linha)} onSelect={() => setContaBaixa(linha)}>Dar baixa</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" disabled={ehEspelhoFolha(linha) || !linha.raw.lancamentoId} onSelect={() => excluirLinha(linha)}>Excluir</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div></td>
                      {colunasExibidas.map((coluna) => celulaLancamento(coluna.chave, linha, modoData))}
                    </tr>
                    {aberta && <tr className="erp-linha-detalhes"><td colSpan={colunasExibidas.length + 1}>
                      <div id={detalheId}><Detalhes linha={linha} dados={dadosDetalhe} />
                        <ReembolsosVinculados reembolsos={vinculosReembolso.filter(r => [...(r.saida_ids ?? []), r.lancamento_origem_id, r.lancamento_cliente_id, r.entrada_id].includes(linha.raw.lancamentoId || "") || linha.id === r.conta_receber_id)} />
                      </div>
                    </td></tr>}
                  </Fragment>;
                    })),
                  ]);
                })() : <tr><td colSpan={colunasExibidas.length + 1} className="erp-estado">Nenhum lançamento encontrado para os filtros.</td></tr>}
            </tbody>
            <tfoot><tr><td colSpan={colunasExibidas.length}>TOTAL LISTADO ({filtrados.length} {filtrados.length === 1 ? "item" : "itens"})</td>
              <td className="erp-total-rodape">{carregando ? "—" : formatarMoeda(totalListado)}</td></tr></tfoot>
          </table>
        </div>
        <BackTop target={viewportBackTop} size="sm" threshold={0} absolute offset={4} />
        </div>

        {ehTodos && <div className="space-y-3 border-t border-border p-3">
          <button type="button" className="erp-btn" aria-expanded={agruparReembolsos} onClick={() => setAgruparReembolsos(v => !v)}>
            <Layers size={14} /> {agruparReembolsos ? "Recolher" : "Agrupar"} reembolsos vinculados
          </button>
          {erroVinculos && <TransientNotice status="error"><p role="alert" className="text-xs text-destructive">{erroVinculos}</p></TransientNotice>}
          {agruparReembolsos && <ReembolsosVinculados reembolsos={vinculosReembolso.filter(r => filtrados.some(l =>
            [...(r.saida_ids ?? []), r.lancamento_origem_id, r.lancamento_cliente_id, r.entrada_id].includes(l.raw.lancamentoId || "") || l.id === r.conta_receber_id))} />}
        </div>}
        <footer className="erp-rodape">
          <div className="erp-rodape-info">
            <span>{selecionadosVisiveis.length} {selecionadosVisiveis.length === 1 ? "selecionado" : "selecionados"}</span>
            <span className="erp-barra" aria-hidden="true">|</span>
            <span>
              {filtrados.length
                ? porPagina === 0 ? `Exibindo todos os ${filtrados.length} registros` : `Exibindo ${(paginaAtual - 1) * porPagina + 1} a ${Math.min(paginaAtual * porPagina, filtrados.length)} de ${filtrados.length} registros`
                : "0 registros"}
            </span>
          </div>
          <div className="erp-paginacao" aria-label="Paginação">
            <span>Página {paginaAtual} de {paginas}</span>
            <div className="erp-paginacao-controles">
              <button type="button" className="erp-pagina-btn" aria-label="Primeira página" disabled={paginaAtual <= 1} onClick={() => setPagina(1)}>
                <ChevronsLeft size={14} />
              </button>
              <button type="button" className="erp-pagina-btn" aria-label="Página anterior" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)}>
                <ChevronLeft size={14} />
              </button>
              <button type="button" className="erp-pagina-btn" aria-label="Próxima página" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginaAtual + 1)}>
                <ChevronRight size={14} />
              </button>
              <button type="button" className="erp-pagina-btn" aria-label="Última página" disabled={paginaAtual >= paginas} onClick={() => setPagina(paginas)}>
                <ChevronsRight size={14} />
              </button>
            </div>
            <label className="erp-por-pagina">
              <span className="erp-sr-only">Linhas por página</span>
              <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))}>
                <option value={0}>Todos</option>
                {[10, 25, 50, 100].map((quantidade) => <option key={quantidade} value={quantidade}>{quantidade}</option>)}
              </select>
              <ChevronDown size={11} aria-hidden="true" />
            </label>
          </div>
        </footer>
      </div>}

      <div className="erp-relatorio-impressao">
        <h1>{titulo}</h1><p>Período: {periodoImpressao}</p><p>Emitido em {new Date().toLocaleString("pt-BR")}</p>
        <table><thead><tr>{colunas.map((coluna) => <th key={coluna.chave} className={coluna.chave === "valor" ? "erp-direita" : undefined}>{coluna.rotulo}</th>)}</tr></thead>
          <tbody>{itensRelatorio.map((linha) => <tr key={`${linha.caixa}:${linha.id}:${linha.fluxo}`}>
            {colunas.map((coluna) => {
              switch (coluna.chave) {
                case "data": return <td key={coluna.chave}>{dataOuTraco(linha.dataLancamento)}</td>;
                case "periodicidade": return <td key={coluna.chave}>{opcoesPeriodicidade.find((o) => o.id === linha.periodicidade)?.label ?? linha.periodicidade ?? "—"}</td>;
                case "documento": return <td key={coluna.chave}>{linha.documento || "—"}</td>;
                case "aeronave": return <td key={coluna.chave}>{linha.aeronave || "—"}</td>;
                case "descricao": return <td key={coluna.chave}>{linha.descricao}</td>;
                case "categoria": return <td key={coluna.chave}>{linha.grupoCategoria ? `${linha.categoria} (${linha.grupoCategoria})` : (linha.categoria || "—")}</td>;
                case "fluxo": return <td key={coluna.chave}>{fluxoRelatorio(linha) === "ENTRADA" ? "ENTRADA" : "SAÍDA"}</td>;
                case "favorecido": return <td key={coluna.chave}>{linha.favorecido && linha.favorecido !== "—" ? linha.favorecido : linha.fornecedor || "—"}</td>;
                case "fornecedor": return <td key={coluna.chave}>{linha.fornecedor || "—"}</td>;
                case "contaBancaria": return <td key={coluna.chave}>{linha.contaBancaria || "—"}</td>;
                case "situacao": return <td key={coluna.chave}>{ROTULOS[statusParaFiltro(linha)] ?? rotuloStatus(statusParaFiltro(linha))}</td>;
                case "valor": return <td key={coluna.chave} className="erp-direita">{formatarMoeda(linha.valor)}</td>;
              }
            })}
          </tr>)}</tbody>
          <tfoot><tr><td colSpan={colunas.length - 1}>{selecionadosVisiveis.length ? "Total selecionado" : "Total listado"} ({itensRelatorio.length} {itensRelatorio.length === 1 ? "item" : "itens"})</td><td className="erp-direita">{formatarMoeda(totalRelatorio)}</td></tr></tfoot>
        </table>
      </div>

      {relatorioMensalAberto && (
        <RelatorioMensalCaixaShare
          mesInicial={mes}
          segmentoFixo={segmentoFixo}
          aoVoltar={() => setRelatorioMensalAberto(false)}
        />
      )}

      {movimentoEditando && <ModalMovimentoHolding key={`editar:${movimentoEditando.id}`} movimento={movimentoEditando} modo="editar" caixaOrigem="SHARE" aoFechar={() => setMovimentoEditando(null)} aoSalvar={async () => { await recarregar(); setMovimentoEditando(null); }} />}
      {movimentoBaixa && !movimentoBaixa.receita_share_lancamento_id && <ModalMovimentoHolding key={`baixa:${movimentoBaixa.id}:SHARE`} movimento={movimentoBaixa} modo="baixa" caixaOrigem="SHARE" aoFechar={fecharBaixa} aoSalvar={async () => { concluirBaixa(); await recarregar(); }} />}
      <AlertDialog open={Boolean(exclusaoPendente)} onOpenChange={(aberto) => { if (!aberto) setExclusaoPendente(null); }}>
        <AlertDialogContent className="max-w-md gap-0 overflow-hidden p-0">
          <div className="flex gap-4 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <Trash2 size={18} aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <AlertDialogTitle>
                {exclusaoPendente && exclusaoPendente.length > 1 ? `Excluir ${exclusaoPendente.length} lançamentos?` : "Excluir lançamento?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {exclusaoPendente && exclusaoPendente.length > 1
                  ? "Os lançamentos selecionados serão removidos. Esta ação não pode ser desfeita."
                  : <>O lançamento <span className="font-medium text-foreground">{exclusaoPendente?.[0]?.linha.descricao}</span> será removido. Esta ação não pode ser desfeita.</>}
              </AlertDialogDescription>
            </div>
          </div>
          <AlertDialogFooter className="gap-2 border-t bg-muted/40 px-6 py-4">
            <AlertDialogCancel className="mt-0">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void confirmarExclusao()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {movimentoBaixa && recebivelHolding && <ModalContaAReceber key={`receita-holding:${recebivelHolding.id}`} conta={recebivelHolding} aberto onFechar={fecharBaixa} contasBancarias={contasBancarias} progresso={progressoBaixa}
        onConfirmar={async dados => { await darBaixaContaAReceber(recebivelHolding.id, dados); concluirBaixa(); await recarregar(); toast.success("Pagamento da holding e recebimento da Share conciliados."); }} />}
      {movimentoBaixa?.receita_share_lancamento_id && !recebivelHolding && <Dialog open onOpenChange={aberto => { if (!aberto) fecharBaixa(); }}><DialogContent><DialogTitle>Recebimento vinculado</DialogTitle><DialogDescription>Não foi possível carregar a conta a receber desta operação. Atualize a lista ou abra a nota em Recibos e NFs Saída para registrar o recebimento.</DialogDescription><button type="button" className="erp-btn" onClick={fecharBaixa}>Fechar</button></DialogContent></Dialog>}
      <Dialog open={escolhaNovaSaidaAberta} onOpenChange={setEscolhaNovaSaidaAberta}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Nova saída</DialogTitle>
            <DialogDescription>Escolha o tipo de saída que deseja registrar.</DialogDescription>
          </DialogHeader>
          <div className="my-[5px] grid gap-[21px] py-[9px]">
            <button
              type="button"
              className="erp-btn"
              style={{
                backgroundColor: "rgba(249, 115, 22, 0)",
                borderColor: "rgb(249, 115, 22)",
                borderWidth: 1,
                borderRadius: 16,
                overflow: "hidden",
                marginLeft: 80,
                marginRight: 80,
                padding: "5px 21px",
                color: "rgba(143, 94, 9, 1)",
                fontWeight: 600,
                textShadow: "0 0 1px rgba(107, 69, 7, 1)",
                boxShadow: "1px 1px 3px 0 rgba(0, 0, 0, 1)",
              }}
              onClick={() => { setEscolhaNovaSaidaAberta(false); setNovaSaidaTipo("EMPRESA"); }}
            >
              REGISTRAR DESPESA EMPRESA
            </button>
            <button
              type="button"
              className="erp-btn"
              style={{
                backgroundColor: "rgba(208, 2, 27, 0)",
                borderColor: "rgb(208, 2, 27)",
                borderWidth: 1,
                borderRadius: 16,
                overflow: "hidden",
                marginLeft: 80,
                marginRight: 80,
                padding: "5px 21px",
                color: "rgba(208, 2, 27, 1)",
                fontWeight: 600,
                textShadow: "0 0 1px rgba(48, 2, 2, 1)",
                boxShadow: "1px 1px 0 0 rgba(77, 14, 14, 1)",
              }}
              onClick={() => { setEscolhaNovaSaidaAberta(false); setNovaSaidaTipo("CLIENTE"); }}
            >
              REGISTRAR DESPESA CLIENTE
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {novaSaidaTipo && (
        <NovaSaidaDialog
          tipo={novaSaidaTipo}
          aoFechar={() => setNovaSaidaTipo(null)}
          aoCriar={() => void recarregar()}
          categorias={categorias}
          fornecedores={fornecedores}
          contasBancarias={contasBancarias}
        />
      )}
      <Dialog open={escolhaEntradaAberta} onOpenChange={setEscolhaEntradaAberta}>
        <DialogContent className="max-w-md rounded-2xl border-border bg-card">
          <DialogHeader><DialogTitle>{ehTodos ? "Novo registro" : "Registrar entrada"}</DialogTitle><DialogDescription>{ehTodos ? "Escolha o tipo de registro que deseja criar ou baixar." : "Escolha como registrar o recebimento."}</DialogDescription></DialogHeader>
          <div className="grid gap-3">
            {ehTodos && (
              <button type="button" className="rounded-xl border border-border bg-background p-4 text-left hover:bg-muted focus-visible:outline-primary" onClick={() => { setEscolhaEntradaAberta(false); setNovaEntradaAvulsa(false); setNovo(true); }}>
                <strong className="block text-sm">Nova saída</strong><span className="mt-1 block text-xs text-muted-foreground">Registre uma despesa ou outro pagamento do Caixa Share.</span>
              </button>
            )}
            <button type="button" className="rounded-xl border border-border bg-background p-4 text-left hover:bg-muted focus-visible:outline-primary" onClick={()=>{setEscolhaEntradaAberta(false); abrirBuscaEntrada();}}>
              <strong className="block text-sm">Baixar entrada existente</strong><span className="mt-1 block text-xs text-muted-foreground">Receitas, reembolsos e outras entradas já programadas.</span>
            </button>
            <button type="button" className="rounded-xl border border-border bg-background p-4 text-left hover:bg-muted focus-visible:outline-primary" onClick={()=>{setEscolhaEntradaAberta(false);setNovaEntradaAvulsa(true);setNovo(true);}}>
              <strong className="block text-sm">Nova entrada avulsa</strong><span className="mt-1 block text-xs text-muted-foreground">Tarifa de boleto e outros recebimentos exclusivos do Caixa Share, sem rateio do cliente.</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={buscarEntradaAberta} onOpenChange={setBuscarEntradaAberta}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-2xl border-border bg-card p-4 text-foreground sm:p-6">
          <DialogHeader>
            <DialogTitle>Registrar entrada</DialogTitle>
            <DialogDescription>Selecione uma conta a receber em aberto para registrar a baixa. Nenhum novo lançamento será criado.</DialogDescription>
          </DialogHeader>
          <div className="-my-[12px] grid gap-[53px] py-0 sm:grid-cols-[1fr_180px]">
            <label className="-mx-[4px] my-[11px] space-y-1 p-[1px] text-xs font-semibold text-muted-foreground">
              Buscar lançamento
              <div className="relative mx-[20px] my-[15px] px-0">
                <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
                <input autoFocus value={buscaEntrada} onChange={e => setBuscaEntrada(e.target.value)} placeholder="Descrição, documento, pagador, aeronave..." className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground" />
              </div>
            </label>
            <label className="my-[13px] py-0 space-y-1 text-xs font-semibold text-muted-foreground">
              Fluxo
              <select value={tipoEntradaBusca} onChange={e => setTipoEntradaBusca(e.target.value)} className="mx-[2px] my-[14px] h-10 w-full rounded-xl border border-input bg-background px-[20px] text-sm text-foreground">
                <option value="TODOS">Todos</option>
                <option value="RECEITA">Receita</option>
                <option value="REEMBOLSO">Entrada reembolso</option>
                <option value="ESTORNO">Estorno</option>
                <option value="AVULSA">Outras entradas</option>
              </select>
            </label>
          </div>
          <div className="max-h-[50dvh] space-y-2 overflow-y-auto" aria-live="polite">
            {receber.carregando ? <p className="p-4 text-sm text-muted-foreground">Carregando recebimentos...</p>
              : receber.erro ? <div className="p-4 text-sm text-muted-foreground">{receber.erro}<button type="button" className="ml-2 underline" onClick={receber.recarregar}>Tentar novamente</button></div>
              : pendenciasEntrada.length === 0 ? <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Nenhum lançamento em aberto encontrado. Cadastre a cobrança no módulo de origem ou crie uma nova entrada avulsa.</p>
              : pendenciasEntrada.map(linha => (
                <button key={linha.id} type="button" onClick={() => { setBuscarEntradaAberta(false); setLoteBaixa(null); setContaBaixa(linha); }} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-left hover:bg-muted focus-visible:outline-primary">
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-sm font-semibold">{linha.descricao}</div>
                    <div className="break-words text-xs text-muted-foreground">{[linha.documento, linha.favorecido, linha.categoria, linha.aeronave].filter(Boolean).join(" · ")}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{linha.dataVencimento ? formatarData(linha.dataVencimento) : "Sem vencimento"} · {linha.situacao}</div>
                  </div>
                  <div className="text-right"><div className="text-sm font-semibold tabular-nums">{formatarMoeda(linha.valor)}</div><div className="text-xs text-primary">Selecionar para baixa</div></div>
                </button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      <NovoLancamentoShareDialog aberto={novo || Boolean(lancamentoEditando)} aoFechar={() => { setNovo(false); setNovaEntradaAvulsa(false); setLancamentoEditando(null); }} categorias={categorias}
        fornecedores={fornecedores} contasBancarias={contasBancarias} lancamentoInicial={lancamentoEditando ?? undefined}
        aoCriar={() => void recarregar()} somenteDespesa={!lancamentoEditando && fluxo === "SAIDA"} somenteEntrada={!lancamentoEditando && (ehEntrada || novaEntradaAvulsa)} fluxoInicial={ehEntrada || novaEntradaAvulsa ? "entrada" : "saida"} />
      {contaBaixa && !movimentoBaixa && fluxoRelatorio(contaBaixa) === "ENTRADA" && !ehEntradaReembolsoShare(contaBaixa) && Boolean((contaBaixa.raw as ContaAReceber).rateios?.length || !(contaBaixa.raw as unknown as Record<string, unknown>).fonteLancamento) && (
        <ModalContaAReceber conta={contaBaixa.raw as ContaAReceber} aberto onFechar={fecharBaixa} contasBancarias={contasBancarias}
          progresso={progressoBaixa}
          onConfirmar={async (dados) => {
            await darBaixaContaAReceber(contaBaixa.id, dados);
            setSelecionados((atuais) => atuais.filter((item) => item !== contaBaixa.id));
            concluirBaixa();
            await recarregar(); toast.success("Baixa registrada.");
          }} />
      )}
      {contaBaixa && !movimentoBaixa && fluxoRelatorio(contaBaixa) === "ENTRADA" && (ehEntradaReembolsoShare(contaBaixa) || (!(contaBaixa.raw as ContaAReceber).rateios?.length && Boolean((contaBaixa.raw as unknown as Record<string, unknown>).fonteLancamento))) && (
        <ModalContaAPagar
          key={contaBaixa.id}
          direcao="ENTRADA"
          conta={{
            ...((entradaReembolsoBaixa ?? contaBaixa.raw) as unknown as ContaAPagar),
            id: contaBaixa.id,
            lancamentoId: (contaBaixa.raw as unknown as ContaAPagar).lancamentoId ?? contaBaixa.id,
            fonteLancamento: Boolean((contaBaixa.raw as unknown as Record<string, unknown>).fonteLancamento),
          }}
          entradaReembolsoShare={ehEntradaReembolsoShare(contaBaixa)}
          aberto
          onFechar={fecharBaixa}
          contasBancarias={contasBancarias}
          progresso={progressoBaixa}
          onConfirmar={async (dados) => {
            const raw = contaBaixa.raw as ContaAReceber & Record<string, unknown>;
            if (Boolean(raw.fonteLancamento)) {
              await darBaixaFinanceiroShare({ id: (raw.lancamentoId as string | null) || contaBaixa.id, fluxo: "recebimento", dados });
            } else {
              const rateioPorId = new Map((raw.rateios ?? []).map((rateio) => [rateio.id, rateio]));
              type LinhaBaixaConta = NonNullable<NonNullable<Parameters<typeof darBaixaContaAReceber>[1]["rateioLinhas"]>[number]>;
              const tipoDe = (rateio: LinhaBaixaConta): "COTISTA" | "SHARE" | "HOLDING" =>
                rateio.tipoPagador === "SHARE" || rateio.tipoPagador === "HOLDING" ? rateio.tipoPagador : "COTISTA";
              const pagadorDe = (rateio: LinhaBaixaConta) =>
                rateio.pagoPorId || rateio.cotistaId || String(rateioPorId.get(rateio.id)?.cotista_id ?? "");
              const linhas = (dados.rateioLinhas ?? [])
                .filter((rateio) => Number(rateio.percentual || 0) > 0 && rateio.pagarAgora !== false);
              // Cobertura: cada linha recebe no máximo o seu valor rateado; o excedente
              // pago por um cotista cobre as linhas zeradas (ex.: Estância paga tudo, outro fica 0).
              const coberturas = linhas.map((rateio) => {
                const rateado = Number(rateio.valorCentavos || 0);
                const pago = Number(rateio.valorPagoRealCentavos ?? 0);
                return { rateio, rateado, pago, alocacoes: [{ pagador: pagadorDe(rateio), tipo: tipoDe(rateio), valor: Math.max(0, Math.min(pago, rateado)) }] };
              });
              const sobras = coberturas.map((c) => Math.max(0, c.pago - c.rateado));
              for (const c of coberturas) {
                let falta = c.rateado - c.alocacoes.reduce((s, a) => s + a.valor, 0);
                for (let i = 0; i < coberturas.length && falta > 0; i += 1) {
                  if (i === coberturas.indexOf(c) || sobras[i] <= 0) continue;
                  const abate = Math.min(falta, sobras[i]);
                  sobras[i] -= abate;
                  falta -= abate;
                  const doador = coberturas[i];
                  c.alocacoes.push({ pagador: pagadorDe(doador.rateio), tipo: tipoDe(doador.rateio), valor: abate });
                }
              }
              const porPagador = new Map<string, { idempotency_key: string; data_pagamento: string; conta_bancaria_id?: string; comprovante_url: string | null; forma_pagamento?: string; observacoes: string | null; tipo_pagador: "COTISTA" | "SHARE" | "HOLDING"; pagador_cotista_id?: string; pagador_holding_id?: string; valor_centavos: number; rateios: Array<{ rateio_id: string; valor_centavos: number }> }>();
              for (const { rateio, alocacoes } of coberturas) {
                for (const alocacao of alocacoes) {
                  if (alocacao.valor <= 0) continue;
                  const chave = `${alocacao.tipo}:${alocacao.pagador}`;
                  let pagamento = porPagador.get(chave);
                  if (!pagamento) {
                    pagamento = {
                      idempotency_key: crypto.randomUUID(),
                      data_pagamento: rateio.dataPagamento || dados.dataPagamento,
                      conta_bancaria_id: dados.contaBancariaId,
                      comprovante_url: rateio.comprovanteUrl || dados.comprovantePagamentoUrl || null,
                      forma_pagamento: rateio.formaPagamento || dados.formaPagamento,
                      observacoes: dados.observacoes || null,
                      tipo_pagador: alocacao.tipo,
                      ...(alocacao.tipo === "HOLDING"
                        ? { pagador_holding_id: alocacao.pagador }
                        : alocacao.tipo === "COTISTA"
                          ? { pagador_cotista_id: alocacao.pagador }
                          : {}),
                      valor_centavos: 0,
                      rateios: [],
                    };
                    porPagador.set(chave, pagamento);
                  }
                  pagamento.valor_centavos += alocacao.valor;
                  pagamento.rateios.push({ rateio_id: rateio.id, valor_centavos: alocacao.valor });
                }
              }
              const pagamentos = [...porPagador.values()];
              if (!pagamentos.length || pagamentos.some((pagamento) => pagamento.valor_centavos <= 0 || pagamento.rateios.some((item) => !item.rateio_id))) {
                throw new Error("Informe o cotista e o valor recebido em cada rateio.");
              }
              await darBaixaContaAReceber(contaBaixa.id, {
                dataRecebimento: dados.dataPagamento,
                bancoRecebimento: dados.contaBancariaId,
                formaPagamento: dados.formaPagamento,
                comprovanteRecebimentoUrl: dados.comprovantePagamentoUrl,
                observacoes: dados.observacoes,
                tipoRateio: dados.tipoRateio,
                descricao: dados.descricao?.trim() || undefined,
                dataEmissao: dados.dataEmissao,
                dataVencimento: dados.dataVencimento,
                rateioLinhas: linhas.map((rateio) => ({
                  id: rateio.id,
                  cotistaId: rateio.cotistaId || "",
                  percentual: Number(rateio.percentual),
                  valorCentavos: Number(rateio.valorCentavos || 0),
                  pagoPorId: rateio.pagoPorId || null,
                })),
                pagamentos,
              });
            }
            setSelecionados((atuais) => atuais.filter((item) => item !== contaBaixa.id));
            concluirBaixa();
            await recarregar();
            toast.success("Recebimento registrado.");
          }}
        />
      )}
      {contaBaixa && !movimentoBaixa && contaBaixaReal && fluxoRelatorio(contaBaixa) === "SAIDA" && <ModalContaAPagar key={contaBaixaReal.id} conta={contaBaixaReal} aberto onFechar={fecharBaixa} contasBancarias={contasBancarias}
        progresso={progressoBaixa}
        onAgendarPagamento={podeAgendarPagamento && !ehLancamentoDireto(contaBaixaReal) ? async (dataVencimento) => {
          await agendarDataPagamentoDespesaShare(contaBaixaReal.id, dataVencimento);
          await pagar.recarregar();
          toast.success("Data de pagamento atualizada. A despesa continua em aberto.");
        } : undefined}
        onConfirmar={async (dados) => {
          const conta = contaBaixaReal;
          if (ehLancamentoDireto(conta)) {
            await darBaixaFinanceiroShare({ id: conta.lancamentoId || conta.id, fluxo: "pagamento", dados });
          } else {
            await darBaixaContaAPagar(conta.id, dados);
          }
          setSelecionados((atuais) => atuais.filter((item) => item !== contaBaixa.id));
          concluirBaixa();
          await recarregar(); toast.success("Baixa registrada.");
        }} />}

      {mostrarDock && <DockFinanceiroMac itens={itensDock} />}
    </section>
  );
}

// CSS isolado por prefixo com estética dark slate compacta e padronizada.
