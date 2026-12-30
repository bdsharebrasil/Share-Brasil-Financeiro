import { BaixaCustoEmprestimoDialog } from "./BaixaCustoEmprestimoDialog";
import { consultarConciliacaoBaixaDireta, confirmarConciliacaoBaixaDireta, type PreviaConciliacaoBaixaDireta } from "@/lib/financeiro-share-api";
import { ControleZoomTabela, useZoomTabela } from "@/components/financeiro-share/ControleZoomTabela";
import { userFacingMessage } from "@/lib/errors";
import { allocateCentavos, tryParseReaisToCentavos } from "@/lib/money";
import "./lancamentos-cotista-table.css";
import "./financeiro-cotista-painel.css";
import { DarBaixaCotistaDialog } from "./DarBaixaCotistaDialog";
import { podeDarBaixa as podeDarBaixaRegra } from "@/lib/regras-baixa";
import { PagamentosLancamentoCotista } from "./PagamentosLancamentoCotista";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  CircleAlert,
  CircleCheck,
  Clock3,
  Coins,
  Eye,
  EyeOff,
  Filter,
  FileDown,
  List,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { avisarAtualizacaoFinanceiro } from "@/lib/baixa-conciliada-api";
import { Button } from "@/components/ui/button";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { IconeAnexo } from "@/components/financeiro-share/IconeAnexo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  editarLancamento,
  carregarDocumentoFinanceiro,
  excluirLancamento,
  excluirLancamentosEmLote,
  formatarCentavos,
  formatarData,
  type LancamentoEconomico,
} from "@/lib/financeiro-share-api";
import {
  documentoDoLancamento,
  documentosDoLancamento,
  cotistaPagouLancamento,
  nomeFornecedorLancamento,
  nomePagadoresDoLancamento,
  numerosDocumentosDoLancamento,
  opcaoFornecedorLancamento,
  rateioDoCotista,
  valorPagoLancamento,
} from "@/lib/financeiro-cotista-lancamentos";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { mesAtualLocal, rotuloMesCotista } from "@/lib/financeiro-cotista-periodo";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { pdfLegadoSharePublico, tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import AnexosDinamicosField, { anexoTipoLabel, type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { consultarAnexosCotista, salvarAnexosCotista, type ContextoAnexosCotista, type AnexoCotistaEditavel } from "@/lib/financeiro-share-api";
import { DeleteButton } from "@/components/motion/delete-button";
import { BackTop } from "@/components/ui/back-top";
import { useScrollViewport } from "@/lib/hooks/use-scroll-viewport";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

const LIMITE_DOCUMENTO_FINANCEIRO = 20 * 1024 * 1024;
const ACEITOS_DOCUMENTOS_FINANCEIROS = "application/pdf,image/jpeg,image/png,image/apng,image/gif,image/webp,image/avif,image/bmp,image/svg+xml,image/x-icon,.pdf,.jpg,.jpeg,.png,.apng,.gif,.webp,.avif,.bmp,.svg,.ico";

export function deslocarMes(competencia: string, deslocamento: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const data = new Date(ano, mes - 1 + deslocamento, 1, 12);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

const MESES_CURTOS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
] as const;

export function SeletorMesesCotista({
  mesesSelecionados,
  aoAlternar,
  aoSelecionarMes,
  aoSelecionarMesAtual,
  aoSelecionarAno,
}: {
  mesesSelecionados: string[];
  aoAlternar: (mes: string) => void;
  aoSelecionarMes: (mes: string) => void;
  aoSelecionarMesAtual: () => void;
  aoSelecionarAno: (ano: number) => void;
}) {
  const mesAtual = mesAtualLocal();
  const mesReferencia = mesesSelecionados[mesesSelecionados.length - 1] || mesAtual;
  const [ano, setAno] = useState(Number(mesReferencia.slice(0, 4)));
  const [aberto, setAberto] = useState(false);
  const anoSelecionado = Number(mesReferencia.slice(0, 4));
  const anoInteiro = mesesSelecionados.length === 12 && Array.from({ length: 12 }, (_, i) => `${anoSelecionado}-${String(i + 1).padStart(2, "0")}`).every(mes => mesesSelecionados.includes(mes));
  const rotulo = anoInteiro ? `Ano inteiro · ${anoSelecionado}` : mesesSelecionados.length === 0 ? "Nenhum mês" : mesesSelecionados.length > 1 ? `${mesesSelecionados.length} meses` : mesReferencia === mesAtual ? "Mês atual" : "Selecionar período";

  useEffect(() => {
    setAno(Number(mesReferencia.slice(0, 4)));
  }, [mesReferencia]);

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button type="button" className="fc-btn" aria-expanded={aberto}>
          {rotulo} <ChevronDown size={13} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="financeiro-cotista-tipografia fc-meses-popover w-[280px] border-border bg-popover p-3 text-popover-foreground">
        <label className="mb-3 block space-y-1 text-xs font-medium text-muted-foreground">
          Ir para uma competência
          <DateInput
            aria-label="Selecionar mês do Financeiro Cotista"
            value={`${mesReferencia}-01`}
            onChange={(event) => {
              const valor = event.currentTarget.value;
              if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) aoSelecionarMes(valor.slice(0, 7));
            }}
            className="h-9 text-xs"
          />
        </label>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="fc-btn fc-btn-icone"
              aria-label="Ano anterior"
              onClick={() => setAno((valor) => Math.max(1900, valor - 1))}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <strong className="min-w-12 text-center text-sm tabular-nums">{ano}</strong>
            <button
              type="button"
              className="fc-btn fc-btn-icone"
              aria-label="Próximo ano"
              onClick={() => setAno((valor) => Math.min(9999, valor + 1))}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button type="button" className="fc-btn" onClick={() => { aoSelecionarMesAtual(); setAberto(false); }}>Mês atual</button>
          <button type="button" className="fc-btn fc-btn-primaria" onClick={() => { aoSelecionarAno(ano); setAberto(false); }}>Ano inteiro</button>
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={`Meses de ${ano}`}>
          {MESES_CURTOS.map((mes, indice) => {
            const competencia = `${ano}-${String(indice + 1).padStart(2, "0")}`;
            const selecionado = mesesSelecionados.includes(competencia);
            return (
              <button
                key={competencia}
                type="button"
                aria-pressed={selecionado}
                onClick={() => aoAlternar(competencia)}
                className="fc-mes-opcao"
              >
                {mes}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-foreground">Selecione um ou mais meses</span>
          <button type="button" className="fc-btn" onClick={() => setAberto(false)}>Concluir</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const STATUS_LANCAMENTO = [
  { value: "EM_ABERTO", label: "Em aberto", Icon: Clock3 },
  { value: "PAGO", label: "Pago", Icon: CircleCheck },
  { value: "PAGO_DIRETAMENTE", label: "Pago diretamente", Icon: CircleCheck },
  { value: "EM_ATRASO", label: "Em atraso", Icon: CircleAlert },
  { value: "ESTORNO", label: "Estorno", Icon: Undo2 },
  { value: "SAIDA", label: "Saída", Icon: ReceiptText },
  { value: "AGUARDANDO_REEMBOLSO", label: "Aguardando reembolso", Icon: Clock3 },
  { value: "REEMBOLSADO", label: "Reembolsado", Icon: Undo2 },
  { value: "CANCELADO", label: "Cancelado", Icon: X },
] as const;

function normalizarStatus(status: string | null | undefined): string {
  return (status ?? "").trim().toUpperCase();
}

function statusLancamento(status: string | null | undefined) {
  const value = normalizarStatus(status);
  return (
    STATUS_LANCAMENTO.find((opcao) => opcao.value === value) ?? {
      value,
      label: value ? value.replace(/_/g, " ") : "Não informado",
      Icon: CircleAlert,
    }
  );
}

function normalizarBusca(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function contextoHoldingLancamento(item: LancamentoEconomico, cotistasAeronave: CotistaAeronave[]) {
  if (!item.holdingId && item.caixa !== "HOLD" && item.caixa !== "HOLDING" && item.tipo !== "rateio_hold") return null;
  const holdingId = item.holdingId ?? cotistasAeronave.find((cotista) => cotista.socio_id === item.participanteId)?.holding_id ?? null;
  const socios = cotistasAeronave
    .filter((cotista) => cotista.eh_holding && holdingId && cotista.holding_id === holdingId)
    .map((cotista) => cotista.nome.trim())
    .filter(Boolean);
  const socioMovimento = item.participanteNome?.trim();
  const nomes = [...new Set(socios.length ? socios : socioMovimento ? [socioMovimento] : [])];
  const aeronave = item.aeronaveNome || item.aeronaveMatricula || "Aeronave não identificada";
  return `Aeronave: ${aeronave} · Sócios: ${nomes.join(", ") || "não identificados"}`;
}

function rotuloCategoriaLancamento(item: LancamentoEconomico) {
  const doBackend = String(item.categoriaExibicao ?? "").trim();
  if (doBackend) return doBackend;
  const categoria = String(item.categoria ?? "").trim() || "Sem categoria";
  const comparacao = normalizarBusca(categoria).trim().toUpperCase().replace(/\s+/g, " ");
  const subcategoria = (item.subcategorias ?? []).map((valor) => String(valor ?? "").trim()).find(Boolean);
  if (!subcategoria) return categoria;
  if (comparacao === "ASSINATURAS" || comparacao === "ASSINATURA") return `ASSINATURAS/${subcategoria}`;
  if (comparacao.includes("HANGAR")) return subcategoria;
  return categoria;
}

function hojeLocal() {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function pagamentoQuitado(status: string | null | undefined) {
  return ["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO", "RECEBIDO", "CONFIRMADO", "LIQUIDADO"].includes(
    normalizarStatus(status),
  );
}

function lancamentoAtrasado(item: LancamentoEconomico) {
  const status = normalizarStatus(item.status);
  if (["CANCELADO", "ESTORNO"].includes(status) || pagamentoQuitado(status)) return false;
  if (["EM_ATRASO", "ATRASADO", "ATRASADA"].includes(status)) return true;
  const vencimento = String(item.prazo ?? "").slice(0, 10);
  return valorPagoLancamento(item) < item.valorCentavos && /^\d{4}-\d{2}-\d{2}$/.test(vencimento) && vencimento < hojeLocal();
}

function tomStatusLancamento(item: LancamentoEconomico): "pago" | "aberto" | "atrasado" | "neutro" {
  const status = normalizarStatus(item.status);
  if (["CANCELADO", "ESTORNO", "SAIDA"].includes(status)) return "neutro";
  if (lancamentoAtrasado(item)) return "atrasado";
  if (pagamentoQuitado(status) && valorPagoLancamento(item) >= item.valorCentavos) return "pago";
  if (["EM_ABERTO", "AGUARDANDO_REEMBOLSO", "PENDENTE"].includes(status) || valorPagoLancamento(item) < item.valorCentavos) {
    return "aberto";
  }
  return "neutro";
}

function rotuloStatusLancamento(item: LancamentoEconomico) {
  const status = normalizarStatus(item.status);
  if (status === "PAGO_DIRETAMENTE") return "Pago";
  if (status === "EM_ABERTO" && lancamentoAtrasado(item)) return "Em atraso";
  return statusLancamento(item.status).label;
}

type ParteCotista = {
  cotistaId: string;
  valorCentavos: number;
  pagoCentavos: number;
  faltaCentavos: number;
  percentual: number;
};

function partesDoLancamento(
  item: LancamentoEconomico,
  cotistas: CotistaAeronave[],
): Map<string, ParteCotista> {
  const partes = new Map<string, ParteCotista>();
  const total = Math.max(0, item.valorCentavos);
  const pagoTotal = valorPagoLancamento(item);
  const semRateio = !(item.rateios ?? []).length;
  const temParticipante = Boolean(item.participanteId || item.participanteNome);
  const usarSociedade = semRateio && !temParticipante;
  const valoresFallback = usarSociedade
    ? allocateCentavos(total, cotistas.map((cotista) => Number(cotista.percentual_sociedade) || 0))
    : [];

  cotistas.forEach((cotista, indice) => {
    const rateio = rateioDoCotista(item, cotista, cotistas);
    let valor = rateio?.valorCentavos;
    if (valor == null) {
      if (!usarSociedade) return;
      valor = valoresFallback[indice] ?? 0;
    }
    const percentualRateio = Number(rateio?.percentual);
    const percentual = Number.isFinite(percentualRateio) && percentualRateio > 0
      ? percentualRateio
      : Number(cotista.percentual_sociedade) || 0;
    let pago = total > 0 ? Math.round(valor * Math.min(1, pagoTotal / total)) : 0;
    if (rateio && cotistaPagouLancamento(item, cotista, rateio)) pago = valor;
    pago = Math.min(valor, Math.max(0, pago));
    const falta = Math.max(0, valor - pago);
    if (valor > 0 || pago > 0) {
      partes.set(cotista.id, {
        cotistaId: cotista.id,
        valorCentavos: valor,
        pagoCentavos: pago,
        faltaCentavos: falta,
        percentual,
      });
    }
  });

  return partes;
}

export type OpcaoEdicao = { id: string; label: string };
type CampoDocumentoLancamento =
  | "documento_numero"
  | "numero_doc"
  | "numero_nf"
  | "numero_recibo"
  | "numero_demonstrativo"
  | "documento";

const TIPOS_RATEIO_EDICAO: OpcaoEdicao[] = [
  { id: "FIXO", label: "FIXO" },
  { id: "VARIAVEL POR VOO", label: "VARIAVEL POR VOO" },
  { id: "VARIAVEL POR HORA", label: "VARIAVEL POR HORA" },
  { id: "VARIAVEL POR USO", label: "VARIAVEL POR USO" },
  { id: "EXTRA", label: "EXTRA" },
];

function DetalhesLancamento({
  lancamento,
  cotistasAeronave,
  partes,
  cotistaFiltroId,
  fornecedoresEdicao,
  aoAbrirDocumento,
}: {
  lancamento: LancamentoEconomico;
  cotistasAeronave: CotistaAeronave[];
  partes: Map<string, ParteCotista>;
  cotistaFiltroId: string | null;
  fornecedoresEdicao: OpcaoEdicao[];
  aoAbrirDocumento: (nome: string, url: string) => void;
}) {
  const documentos = documentosDoLancamento(lancamento, cotistasAeronave).filter((documento) =>
    Boolean(documento.url),
  );
  const rateios = cotistasAeronave
    .map((cotista) => ({ cotista, parte: partes.get(cotista.id) }))
    .filter((linha): linha is { cotista: CotistaAeronave; parte: ParteCotista } =>
      Boolean(linha.parte),
    );

  return (
    <div className="fc-detalhe">
      <div className="fc-detalhe-grade">
        <div className="fc-detalhe-campo">
          <span>Categoria</span>
          <strong>{rotuloCategoriaLancamento(lancamento)}</strong>
        </div>
        <div className="fc-detalhe-campo">
          <span>Fornecedor</span>
          <strong>{nomeFornecedorLancamento(lancamento, fornecedoresEdicao) || "—"}</strong>
        </div>
        <div className="fc-detalhe-campo">
          <span>Documentos</span>
          <strong>{numerosDocumentosDoLancamento(lancamento) || "—"}</strong>
        </div>
        <div className="fc-detalhe-campo">
          <span>Pago por</span>
          <strong>{nomePagadoresDoLancamento(lancamento, cotistasAeronave)}</strong>
        </div>
        {contextoHoldingLancamento(lancamento, cotistasAeronave) && (
          <div className="fc-detalhe-campo">
            <span>Aeronave e sócios</span>
            <strong>{contextoHoldingLancamento(lancamento, cotistasAeronave)}</strong>
          </div>
        )}
        <div className="fc-detalhe-campo">
          <span>Registrado por</span>
          <strong>{lancamento.registradoPor || "—"}</strong>
        </div>
        {lancamento.observacoes && (
          <div className="fc-detalhe-campo">
            <span>Observações</span>
            <strong>{lancamento.observacoes}</strong>
          </div>
        )}
      </div>

      <section className="fc-detalhe-secao" aria-label="Rateio do lançamento">
        <h4>Rateio entre cotistas</h4>
        {rateios.length ? (
          <table className="fc-detalhe-rateio">
            <thead>
              <tr>
                <th scope="col">Cotista</th>
                <th scope="col">Percentual</th>
                <th scope="col">Valor</th>
                <th scope="col">Pago</th>
                <th scope="col">Falta</th>
              </tr>
            </thead>
            <tbody>
              {rateios.map(({ cotista, parte }) => (
                <tr key={cotista.id} data-destaque={cotista.id === cotistaFiltroId}>
                  <td>{cotista.nome}</td>
                  <td>
                    {Number(parte.percentual).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
                  </td>
                  <td>{formatarCentavos(parte.valorCentavos)}</td>
                  <td>{formatarCentavos(parte.pagoCentavos)}</td>
                  <td>{parte.faltaCentavos > 0 ? formatarCentavos(parte.faltaCentavos) : "Quitado"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="fc-detalhe-vazio">Sem rateio informado para este lançamento.</p>
        )}
      </section>

      <section className="fc-detalhe-secao" aria-label="Documentos do lançamento">
        <h4>Anexos e documentos ({documentos.length})</h4>
        {documentos.length ? (
          <ul className="fc-detalhe-docs">
            {documentos.map((documento) => {
              const titulo = documento.nome || "Documento";
              const responsaveis = documento.responsaveis.join(", ");
              const rotulo = `${responsaveis ? `${responsaveis} · ` : ""}${titulo}${
                documento.numero ? ` · ${documento.numero}` : ""
              }`;
              return (
                <li key={documento.url}>
                  <button type="button" onClick={() => aoAbrirDocumento(rotulo, documento.url)}>
                    <IconeAnexo nome={titulo} />
                    <span>
                      <strong>{titulo}</strong>
                      <small>
                        {[responsaveis, documento.numero].filter(Boolean).join(" · ") ||
                          "Documento do lançamento"}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="fc-detalhe-vazio">Nenhum documento vinculado a este lançamento.</p>
        )}
      </section>

      <PagamentosLancamentoCotista lancamento={lancamento} aoAbrirComprovante={aoAbrirDocumento} />
    </div>
  );
}

export function LancamentosDespesaCotista({
  lancamentos,
  cotistasAeronave,
  aoAtualizar,
  aoAtualizarFornecedores,
  mesesSelecionados,
  fornecedoresEdicao,
  categoriasClienteEdicao,
  carregando = false,
  somenteLeitura = false,
  permiteBaixaShare = false,
}: {
  lancamentos: LancamentoEconomico[];
  cotistasAeronave: CotistaAeronave[];
  aoAtualizar: () => Promise<void>;
  aoAtualizarFornecedores: () => void;
  mesesSelecionados: string[];
  fornecedoresEdicao: OpcaoEdicao[];
  categoriasClienteEdicao: OpcaoEdicao[];
  carregando?: boolean;
  somenteLeitura?: boolean;
  permiteBaixaShare?: boolean;
}) {
  const { anchor: anchorBackTop, viewport: viewportBackTop } = useScrollViewport();
  const [baixaSelecionada, setBaixaSelecionada] = useState<LancamentoEconomico | null>(null);
  const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set());
  const [documentoAberto, setDocumentoAberto] = useState<{ nome: string; url: string } | null>(
    null,
  );

  const [arquivoVisualizado, setArquivoVisualizado] = useState<{ origem: string; url: string; tipo: string; direto?: boolean } | null>(null);
  const [erroVisualizacao, setErroVisualizacao] = useState<string | null>(null);
  const [tentativaVisualizacao, setTentativaVisualizacao] = useState(0);
  useEffect(() => {
    setArquivoVisualizado(null);
    setErroVisualizacao(null);
    if (!documentoAberto) return;
    const pdfLegado = pdfLegadoSharePublico(documentoAberto.url);
    if (pdfLegado) {
      setArquivoVisualizado({ origem: documentoAberto.url, url: pdfLegado, tipo: "application/pdf", direto: true });
      return;
    }
    const controller = new AbortController();
    let objectUrl: string | undefined;
    const origem = documentoAberto.url;
    carregarDocumentoFinanceiro(origem, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return;
        const tipo = blob.type.split(";")[0].toLowerCase();
        if (tipo !== "application/pdf" && !tipo.startsWith("image/")) {
          throw new Error("O endereço não retornou um PDF ou imagem válido.");
        }
        objectUrl = URL.createObjectURL(blob);
        setArquivoVisualizado({ origem, url: objectUrl, tipo });
      })
      .catch(error => {
        if (!controller.signal.aborted) setErroVisualizacao(userFacingMessage(error, "Não foi possível carregar o documento. Confira o anexo vinculado."));
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentoAberto, tentativaVisualizacao]);
  const arquivoAtual = arquivoVisualizado?.origem === documentoAberto?.url ? arquivoVisualizado : null;

  const [cotistaFiltroId, setCotistaFiltroId] = useState<string | null>(null);
  const { zoom, alterar: alterarZoom, definir: definirZoom } = useZoomTabela("financeiro-cotista-lancamentos-zoom");
  const [buscaTabela, setBuscaTabela] = useState("");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [fornecedorFiltro, setFornecedorFiltro] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("");
  const [colunasOcultas, setColunasOcultas] = useState<string[]>([]);
  const [menuColunasAberto, setMenuColunasAberto] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());
  const [confirmarExclusaoLote, setConfirmarExclusaoLote] = useState(false);
  const [excluindoLote, setExcluindoLote] = useState(false);
  const [erroExclusaoLote, setErroExclusaoLote] = useState<string | null>(null);
  const caixaSelecionarTodas = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCotistaFiltroId((atual) =>
      atual && cotistasAeronave.some((cotista) => cotista.id === atual) ? atual : null,
    );
  }, [cotistasAeronave]);

  useEffect(() => {
    setExpandidos(new Set());
  }, [lancamentos, cotistasAeronave]);

  useEffect(() => {
    setSelecionados((atuais) => {
      const ids = new Set(lancamentos.map((item) => item.id));
      const proximo = new Set([...atuais].filter((id) => ids.has(id)));
      return proximo.size === atuais.size ? atuais : proximo;
    });
  }, [lancamentos]);

  // Estados de Edição / Exclusão
  type AcaoDespesa = { tipo: "editar" | "excluir"; item: LancamentoEconomico };
  type EdicaoLancamento = {
    dataEmissao: string;
    dataVencimento: string;
    campoDocumento: CampoDocumentoLancamento;
    documentoNumero: string;
    descricao: string;
    fornecedor: string;
    fornecedorId: string;
    categoria: string;
    categoriaId: string;
    status: string;
    tipoRateio: string;
    valorTotal: string;
    valorPago: string;
    pagoPor: string;
    observacoes: string;
    rateios: Record<string, { percentual: string; valor: string; pagoPor: string }>;
  };

  const [acao, setAcao] = useState<AcaoDespesa | null>(null);
  const [edicaoLancamento, setEdicaoLancamento] = useState<EdicaoLancamento | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [anexosNovos, setAnexosNovos] = useState<AnexoLinha[]>([]);
  type AnexoEmEdicao = AnexoCotistaEditavel & { excluir: boolean; arquivo: File | null };
  const [contextoAnexos, setContextoAnexos] = useState<ContextoAnexosCotista | null>(null);
  const [anexosExistentes, setAnexosExistentes] = useState<AnexoEmEdicao[]>([]);
  const [carregandoAnexos, setCarregandoAnexos] = useState(false);
  const [erroAnexos, setErroAnexos] = useState<string | null>(null);
  const idEdicaoAnexos = acao?.tipo === "editar" ? acao.item.id : null;
  useEffect(() => {
    let ativo = true;
    setContextoAnexos(null); setAnexosExistentes([]); setErroAnexos(null);
    if (!idEdicaoAnexos) { setCarregandoAnexos(false); return; }
    setCarregandoAnexos(true);
    consultarAnexosCotista(idEdicaoAnexos).then(contexto => {
      if (!ativo) return;
      setContextoAnexos(contexto);
      setAnexosExistentes(contexto.anexos.map(a => ({ ...a, excluir: false, arquivo: null })));
    }).catch(error => {
      if (ativo) setErroAnexos(userFacingMessage(error, "Não foi possível carregar os anexos. Reabra a edição."));
    }).finally(() => { if (ativo) setCarregandoAnexos(false); });
    return () => { ativo = false; };
  }, [idEdicaoAnexos]);
  const alterarAnexoExistente = (url: string, patch: Partial<AnexoEmEdicao>) =>
    setAnexosExistentes(atual => atual.map(a => a.url === url ? { ...a, ...patch } : a));
  const anexosAlterados = anexosExistentes.filter(a => a.excluir || a.arquivo || a.numero !== contextoAnexos?.anexos.find(original => original.url === a.url)?.numero);
  const processandoRef = useRef(false);
  const edicaoOriginalRef = useRef<EdicaoLancamento | null>(null);
  const [previaConciliacao, setPreviaConciliacao] = useState<PreviaConciliacaoBaixaDireta | null>(null);
  const [motivoConciliacao, setMotivoConciliacao] = useState("");
  const [conferiuComprovante, setConferiuComprovante] = useState(false);
  const nomeConciliacao = (id: string) => cotistasAeronave.find(c => c.id === id || c.cotista_ids?.includes(id))?.nome ?? id;
  const valoresIguais = (a: EdicaoLancamento | null, b: EdicaoLancamento | null) => JSON.stringify(a) === JSON.stringify(b);
  const consultarOuConfirmarConciliacao = async (confirmar: boolean) => {
    if (!acao || acao.tipo !== "editar" || processandoRef.current) return;
    if (!valoresIguais(edicaoOriginalRef.current, edicaoLancamento) || anexosNovos.some(a=>a.file) || anexosAlterados.length) {
      setErroAcao("Salve ou descarte as alterações do formulário antes de conferir o histórico."); return;
    }
    if (confirmar && (!previaConciliacao || !conferiuComprovante || motivoConciliacao.trim().length < 5)) return;
    processandoRef.current = true; setProcessando(true); setErroAcao(null);
    try {
      if (!confirmar) { setPreviaConciliacao(await consultarConciliacaoBaixaDireta(acao.item.id)); return; }
      await confirmarConciliacaoBaixaDireta(acao.item.id, previaConciliacao!, motivoConciliacao.trim());
      setPreviaConciliacao(null); setConferiuComprovante(false);
      await aoAtualizar(); avisarAtualizacaoFinanceiro();
      toast.success("Histórico de baixas conciliado.");
      setAcao(null); setEdicaoLancamento(null);
    } catch (error) {
      setErroAcao(userFacingMessage(error, "Não foi possível conciliar automaticamente. Confira os pagamentos na origem."));
    } finally { processandoRef.current = false; setProcessando(false); }
  };

  const idDestinoAnexo = (item: LancamentoEconomico): string | null => {
    const origem = String(item.tipo ?? "").trim().toLowerCase();
    // O dashboard exibe cada rateio como uma linha independente e agrega seus
    // documentos pela própria chave do rateio; preservar esse vínculo.
    if (origem === "rateio_despesas") return item.rateios?.find((rateio) => rateio.id)?.id?.trim() || item.id?.trim() || null;
    if (origem === "rateio_hold") return item.id?.trim() || null;
    const extensao = item as LancamentoEconomico & {
      lancamentoId?: string | null;
      lancamento_id?: string | null;
      parentId?: string | null;
      parent_id?: string | null;
    };
    const explicito = [extensao.lancamentoId, extensao.lancamento_id, extensao.parentId, extensao.parent_id]
      .find((id): id is string => typeof id === "string" && Boolean(id.trim()));
    if (explicito) return explicito.trim();
    // Algumas linhas Cotista usam o próprio ID do rateio. Nesse caso não é seguro
    // anexar usando item.id: só aceitamos uma identidade pai explícita.
    if (item.rateios?.some((rateio) => rateio.id === item.id)) return null;
    return item.id?.trim() || null;
  };

  // Regra Financeiro Cotista: apenas lançamentos de SAÍDA
  const despesas = useMemo(
    () => lancamentos.filter((item) => item.fluxo === "SAIDA"),
    [lancamentos],
  );

  const partesPorLancamento = useMemo(() => {
    const mapa = new Map<string, Map<string, ParteCotista>>();
    for (const item of despesas) mapa.set(item.id, partesDoLancamento(item, cotistasAeronave));
    return mapa;
  }, [despesas, cotistasAeronave]);

  const resumo = useMemo(() => {
    let total = 0;
    let pago = 0;
    let atrasado = 0;
    for (const item of despesas) {
      total += Math.max(0, item.valorCentavos);
      const pagoItem = Math.min(item.valorCentavos, Math.max(0, valorPagoLancamento(item)));
      pago += pagoItem;
      const emAberto = Math.max(0, item.valorCentavos - pagoItem);
      if (emAberto > 0 && lancamentoAtrasado(item)) atrasado += emAberto;
    }
    const abertoTotal = Math.max(0, total - pago);
    return { total, pago, atrasado, emAberto: Math.max(0, abertoTotal - atrasado) };
  }, [despesas]);

  const resumoCotistas = useMemo(
    () =>
      cotistasAeronave.map((cotista) => {
        let total = 0;
        let pago = 0;
        for (const item of despesas) {
          const parte = partesPorLancamento.get(item.id)?.get(cotista.id);
          if (!parte) continue;
          total += parte.valorCentavos;
          pago += parte.pagoCentavos;
        }
        const falta = Math.max(0, total - pago);
        return {
          cotista,
          total,
          pago,
          falta,
          percentualPago: total > 0 ? Math.min(100, Math.round((pago / total) * 100)) : 0,
        };
      }),
    [cotistasAeronave, despesas, partesPorLancamento],
  );

  const cotistaFiltro = useMemo(
    () => cotistasAeronave.find((cotista) => cotista.id === cotistaFiltroId) ?? null,
    [cotistasAeronave, cotistaFiltroId],
  );

  const filtradas = useMemo(() => {
    const ordenadas = [...despesas].sort((a, b) =>
      String(a.dataEmissao || a.data).localeCompare(String(b.dataEmissao || b.data)),
    );
    const termo = normalizarBusca(buscaTabela.trim());
    return ordenadas.filter((item) => {
      if (cotistaFiltro) {
        const parte = partesPorLancamento.get(item.id)?.get(cotistaFiltro.id);
        if (!parte || (parte.valorCentavos <= 0 && parte.pagoCentavos <= 0)) return false;
      }
      if (categoriaFiltro && rotuloCategoriaLancamento(item) !== categoriaFiltro) return false;
      if (fornecedorFiltro && nomeFornecedorLancamento(item, fornecedoresEdicao) !== fornecedorFiltro) return false;
      if (statusFiltro && statusLancamento(item.status).value !== statusFiltro) return false;
      if (!termo) return true;
      const texto = normalizarBusca([
        item.descricao,
        rotuloCategoriaLancamento(item),
        item.categoria,
        nomeFornecedorLancamento(item, fornecedoresEdicao),
        documentoDoLancamento(item),
        statusLancamento(item.status).label,
      ].filter(Boolean).join(" "));
      return texto.includes(termo);
    });
  }, [despesas, cotistaFiltro, partesPorLancamento, buscaTabela, categoriaFiltro, fornecedorFiltro, statusFiltro, fornecedoresEdicao]);

  const idsFiltrados = useMemo(() => filtradas.map((item) => item.id), [filtradas]);
  const todosSelecionados = idsFiltrados.length > 0 && idsFiltrados.every((id) => selecionados.has(id));
  const algunsSelecionados = selecionados.size > 0 && !todosSelecionados;
  useEffect(() => {
    if (caixaSelecionarTodas.current) caixaSelecionarTodas.current.indeterminate = algunsSelecionados;
  }, [algunsSelecionados]);
  const alternarSelecionado = (id: string, marcar: boolean) => setSelecionados((atuais) => {
    const proximo = new Set(atuais);
    if (marcar) proximo.add(id); else proximo.delete(id);
    return proximo;
  });
  const alternarSelecionarTodas = (marcar: boolean) => setSelecionados((atuais) => {
    const proximo = new Set(atuais);
    for (const id of idsFiltrados) { if (marcar) proximo.add(id); else proximo.delete(id); }
    return proximo;
  });
  const excluirSelecionados = async () => {
    if (!selecionados.size || excluindoLote) return;
    setExcluindoLote(true);
    setErroExclusaoLote(null);
    try {
      const resultado = await excluirLancamentosEmLote([...selecionados]);
      const partes = [`${resultado.excluidos.length} lançamento(s) excluído(s)`];
      if (resultado.reembolsos > 0) partes.push(`${resultado.reembolsos} reembolso(s)`);
      if (resultado.caixaShare?.length) partes.push(`${resultado.caixaShare.length} movimento(s) do Caixa Share`);
      toast.success(partes.join(" · ") + ".");
      setSelecionados(new Set());
      setConfirmarExclusaoLote(false);
      await aoAtualizar();
      avisarAtualizacaoFinanceiro();
    } catch (error) {
      setErroExclusaoLote(userFacingMessage(error, "Não foi possível excluir os lançamentos selecionados."));
    } finally {
      setExcluindoLote(false);
    }
  };

  const totalDaParte = useMemo(
    () =>
      cotistaFiltro
        ? filtradas.reduce(
            (total, item) =>
              total + (partesPorLancamento.get(item.id)?.get(cotistaFiltro.id)?.valorCentavos ?? 0),
            0,
          )
        : 0,
    [cotistaFiltro, filtradas, partesPorLancamento],
  );

  const valorDaLinha = (item: LancamentoEconomico) =>
    cotistaFiltro
      ? partesPorLancamento.get(item.id)?.get(cotistaFiltro.id)?.valorCentavos ?? 0
      : item.valorCentavos;

  const colunasTabela = [
    { chave: "data", rotulo: "Data" },
    { chave: "descricao", rotulo: "Descrição" },
    { chave: "categoria", rotulo: "Categoria" },
    { chave: "fornecedor", rotulo: "Fornecedor" },
    { chave: "valor", rotulo: "Valor" },
    { chave: "status", rotulo: "Status" },
  ] as const;
  const colunaVisivel = (chave: string) => !colunasOcultas.includes(chave);
  const filtrosAtivos = [categoriaFiltro, fornecedorFiltro, statusFiltro].filter(Boolean).length;
  const todasExpandidas = filtradas.length > 0 && filtradas.every((item) => expandidos.has(item.id));

  const alternarTodasExpandidas = () => {
    setExpandidos((atuais) => {
      const proximos = new Set(atuais);
      if (todasExpandidas) filtradas.forEach((item) => proximos.delete(item.id));
      else filtradas.forEach((item) => proximos.add(item.id));
      return proximos;
    });
  };

  const restaurarTabela = () => {
    setColunasOcultas([]);
    setMenuColunasAberto(false);
  };

  const alternarExpandido = (id: string) =>
    setExpandidos((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });

  const formatarDataCurta = (valor: string | null | undefined) =>
    formatarData(valor).replace(/\/\d{4}$/, "");

  const mesReferencia = mesesSelecionados[mesesSelecionados.length - 1] || mesAtualLocal();
  const rotuloPeriodo = rotuloMesCotista(mesReferencia);


  const larguraTabela = "100%";



  // Edição / Exclusão handlers (idênticos ao fluxo existente)
  const atualizarEdicao = (campo: keyof Omit<EdicaoLancamento, "rateios">, valor: string) =>
    setEdicaoLancamento((atual) => (atual ? { ...atual, [campo]: valor } : atual));

  const atualizarRateioEdicao = (
    cotistaId: string,
    campo: keyof EdicaoLancamento["rateios"][string],
    valor: string,
  ) =>
    setEdicaoLancamento((atual) =>
      atual
        ? {
            ...atual,
            rateios: {
              ...atual.rateios,
              [cotistaId]: {
                ...atual.rateios[cotistaId],
                [campo]: valor,
              },
            },
          }
        : atual,
    );

  // Cotistas baixam saídas vinculadas ao caixa Cliente; reembolsos continuam no fluxo Share.
  const podeDarBaixa = (item: LancamentoEconomico) => podeDarBaixaRegra(item, "FINANCEIRO_COTISTA");

  const abrirAcao = (tipo: AcaoDespesa["tipo"], item: LancamentoEconomico) => {
    setAnexosNovos([]);
    setPreviaConciliacao(null); setMotivoConciliacao(""); setConferiuComprovante(false);
    const dinheiroInput = (centavos: number | null | undefined) =>
      (Number(centavos || 0) / 100).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

    const idDoPagador = (pagador: string | null | undefined) => {
      const cotista = cotistasAeronave.find((participante) =>
        [
          participante.id,
          participante.cliente_id,
          participante.socio_id,
          ...(participante.cotista_ids ?? []),
        ].includes(pagador || ""),
      );
      return cotista?.id || cotistasAeronave.find(c => normalizarBusca(c.nome) === normalizarBusca(pagador || ""))?.id || pagador || "";
    };

    const camposDocumento: Array<[CampoDocumentoLancamento, string | null | undefined]> = [
      ["documento_numero", item.documentoNumero],
      ["numero_nf", item.numeroNf],
      ["numero_recibo", item.numeroRecibo],
      ["numero_demonstrativo", item.numeroDemonstrativo],
      ["numero_doc", item.numeroDoc],
      ["documento", item.documento],
    ];
    const campoDocumento =
      camposDocumento.find(([, valor]) => Boolean(valor))?.[0] ?? "documento_numero";

    const itemComIds = item as LancamentoEconomico & {
      fornecedorId?: string | null;
      fornecedor_id?: string | null;
      categoriaId?: string | null;
      categoria_id?: string | null;
    };

    const tipoOriginal = normalizarBusca(
      String(item.tipoRateio || item.tipo || "").replace(/[_/]+/g, " "),
    );
    const tipoRateio = tipoOriginal.includes("fixo")
      ? "FIXO"
      : tipoOriginal.includes("extra")
        ? "EXTRA"
        : tipoOriginal.includes("hora")
          ? "VARIAVEL POR HORA"
          : tipoOriginal.includes("uso")
            ? "VARIAVEL POR USO"
            : tipoOriginal.includes("voo")
            ? "VARIAVEL POR VOO"
            : "";

    const edicaoInicial: EdicaoLancamento | null =
      tipo === "editar"
        ? {
            dataEmissao: (item.dataEmissao || item.data || "").slice(0, 10),
            dataVencimento: (item.prazo || "").slice(0, 10),
            campoDocumento,
            documentoNumero: documentoDoLancamento(item) || "",
            descricao: item.descricao || "",
            fornecedor: nomeFornecedorLancamento(item, fornecedoresEdicao),
            fornecedorId:
              itemComIds.fornecedorId ||
              itemComIds.fornecedor_id ||
              opcaoFornecedorLancamento(item, fornecedoresEdicao)?.id ||
              fornecedoresEdicao.find(
                (f) =>
                  normalizarBusca(f.label) ===
                  normalizarBusca(nomeFornecedorLancamento(item, fornecedoresEdicao)),
              )?.id ||
              "",
            categoria: item.categoria || "",
            categoriaId:
              itemComIds.categoriaId ||
              itemComIds.categoria_id ||
              categoriasClienteEdicao.find(
                (c) => normalizarBusca(c.label) === normalizarBusca(item.categoria || ""),
              )?.id ||
              "",
            status: item.status || "EM_ABERTO",
            tipoRateio,
            valorTotal: dinheiroInput(item.valorCentavos),
            valorPago: dinheiroInput(valorPagoLancamento(item)),
            pagoPor: idDoPagador(item.pagoPor),
            observacoes: item.observacoes || "",
            rateios: Object.fromEntries(
              cotistasAeronave.map((cotista) => {
                const rateio = rateioDoCotista(
                  item,
                  cotista,
                  cotistasAeronave,
                ) as (typeof item.rateios)[number] | null;
                return [
                  cotista.id,
                  {
                    percentual: rateio?.percentual == null ? "" : String(rateio.percentual),
                    valor:
                      rateio?.valorCentavos == null ? "" : dinheiroInput(rateio.valorCentavos),
                    pagoPor: idDoPagador(rateio?.pagoPor),
                  },
                ];
              }),
            ),
          }
        : null;
    edicaoOriginalRef.current = edicaoInicial;
    setEdicaoLancamento(edicaoInicial);
    setErroAcao(null);
    setAcao({ tipo, item });
    if (tipo === "editar") aoAtualizarFornecedores();
  };

  const confirmarAcao = async () => {
    if (!acao || processandoRef.current) return;
    if (acao.tipo === "editar" && anexosNovos.some((anexo) => anexo.uploading)) {
      setErroAcao("Aguarde o término do envio dos anexos antes de salvar.");
      return;
    }
    if (acao.tipo === "editar") {
      if (!contextoAnexos || carregandoAnexos || erroAnexos) {
        setErroAcao("Carregue os documentos antes de salvar. Reabra a edição se necessário.");
        return;
      }
      if (!edicaoLancamento?.descricao.trim()) {
        setErroAcao("Informe a descrição do lançamento.");
        return;
      }
      if (!edicaoLancamento.valorTotal.trim()) {
        setErroAcao("Informe o valor total do lançamento.");
        return;
      }
      const valorTotalCentavos = tryParseReaisToCentavos(edicaoLancamento.valorTotal);
      if (valorTotalCentavos === null || valorTotalCentavos <= 0) {
        setErroAcao("Informe um valor total válido.");
        return;
      }
    }
    processandoRef.current = true;
    setProcessando(true);
    setErroAcao(null);
    try {
      if (acao.tipo === "editar" && edicaoLancamento) {
        const rateiosEditados = cotistasAeronave.flatMap((cotista) => {
          const valores = edicaoLancamento.rateios[cotista.id];
          if (!valores) return [];
          const original = rateioDoCotista(
            acao.item,
            cotista,
            cotistasAeronave,
          ) as (typeof acao.item.rateios)[number] | null;
          if (
            !original &&
            !valores.percentual.trim() &&
            !valores.valor.trim() &&
            !valores.pagoPor.trim()
          ) {
            return [];
          }
          const percentualTexto = valores.percentual.trim().replace(",", ".");
          const percentual = percentualTexto ? Number(percentualTexto) : 0;
          if (!Number.isFinite(percentual) || percentual < 0 || percentual > 100) {
            throw new Error(`Percentual inválido para ${cotista.nome}.`);
          }
          const valorCentavos = valores.valor.trim() ? tryParseReaisToCentavos(valores.valor) : 0;
          if (valorCentavos === null) {
            throw new Error(`Valor inválido para o rateio de ${cotista.nome}.`);
          }
          return [
            {
              ...(original || {}),
              cotista_id: cotista.id,
              socio_id: cotista.socio_id || undefined,
              percentual,
              valor_centavos: valorCentavos,
              pago_por: valores.pagoPor || null,
            },
          ];
        });

        const rateiosSemCotistaCorrespondente = acao.item.rateios
          .filter(
            (rateio) =>
              !cotistasAeronave.some(
                (cotista) => rateioDoCotista(acao.item, cotista, cotistasAeronave) === rateio,
              ),
          )
          .map((rateio) => ({
            ...rateio,
            cotista_id: rateio.cotistaId || rateio.cotista,
            valor_centavos: rateio.valorCentavos,
            pago_por: rateio.pagoPor || null,
          }));

        const camposDocumento = {
          [edicaoLancamento.campoDocumento]: edicaoLancamento.documentoNumero.trim() || null,
        };

        const fornecedorSelecionado = fornecedoresEdicao.find(
          (fornecedor) =>
            fornecedor.id === edicaoLancamento.fornecedorId ||
            fornecedor.id.endsWith(`:${edicaoLancamento.fornecedorId}`),
        );
        const fornecedorIdPersistido = fornecedorSelecionado
          ? fornecedorSelecionado.id.slice(fornecedorSelecionado.id.indexOf(":") + 1)
          : edicaoLancamento.fornecedorId;

        const pendentes = anexosNovos.filter((anexo) => anexo.file && !anexo.url);
        const precisaUpload = pendentes.length > 0 || anexosAlterados.some(a => !a.excluir && a.arquivo);
        const idDocumento = precisaUpload ? idDestinoAnexo(acao.item) : null;
        if (precisaUpload && !idDocumento) {
          throw new Error("Não foi possível validar o registro do lançamento para vincular os anexos.");
        }
        for (const anexo of pendentes) {
          if (!anexo.file || !tipoAnexoLancamentoPermitido(anexo.file) || anexo.file.size > LIMITE_DOCUMENTO_FINANCEIRO) {
            throw new Error(`Arquivo inválido: ${anexo.file?.name || "anexo"}. Selecione um PDF ou imagem compatível de até 20 MB.`);
          }
        }

        const original = edicaoOriginalRef.current;
        const mudou = <K extends keyof EdicaoLancamento,>(campo: K) => !original || JSON.stringify(original[campo]) !== JSON.stringify(edicaoLancamento[campo]);
        const payload: Record<string, unknown> = {};
        if (mudou("dataEmissao")) payload.data_emissao = edicaoLancamento.dataEmissao || null;
        if (mudou("dataVencimento")) payload.data_vencimento = edicaoLancamento.dataVencimento || null;
        if (mudou("descricao")) payload.descricao = edicaoLancamento.descricao.trim();
        if (mudou("observacoes")) payload.observacoes = edicaoLancamento.observacoes || null;
        if (mudou("campoDocumento") || mudou("documentoNumero")) Object.assign(payload, camposDocumento);
        if (mudou("fornecedorId") || mudou("fornecedor")) Object.assign(payload, { fornecedor: edicaoLancamento.fornecedor || null, fornecedor_id: fornecedorIdPersistido || null });
        if (mudou("categoriaId") || mudou("categoria")) Object.assign(payload, { categoria: edicaoLancamento.categoria || null, categoria_id: edicaoLancamento.categoriaId || null });
        if (mudou("tipoRateio")) payload.tipo_rateio = edicaoLancamento.tipoRateio.replace(/\s+/g, "_") || null;
        if (mudou("status")) payload.status = edicaoLancamento.status;
        if (mudou("valorTotal")) {
          const valorCentavos = tryParseReaisToCentavos(edicaoLancamento.valorTotal);
          if (valorCentavos === null || valorCentavos <= 0) throw new Error("Informe um valor total válido.");
          payload.valor_centavos = valorCentavos;
        }
        if (mudou("valorPago")) {
          const valorPagoCentavos = edicaoLancamento.valorPago.trim()
            ? tryParseReaisToCentavos(edicaoLancamento.valorPago)
            : 0;
          if (valorPagoCentavos === null) throw new Error("Informe um valor pago válido.");
          payload.valor_pago_centavos = valorPagoCentavos;
        }
        if (mudou("pagoPor")) payload.pago_por = edicaoLancamento.pagoPor || null;
        if (mudou("rateios")) payload.rateios = [...rateiosEditados, ...rateiosSemCotistaCorrespondente];
        if (!Object.keys(payload).length && !pendentes.length && !anexosAlterados.length) {
          await aoAtualizar();
          toast.info("Nenhuma alteração nos dados. Para corrigir pagamentos, use Conferir histórico de baixas.");
          return;
        }
        const alteracoes = await Promise.all(anexosAlterados.map(async anexo => {
          let novo_url: string | undefined;
          if (!anexo.excluir && anexo.arquivo) {
            const arquivo = anexo.arquivo;
            if (!tipoAnexoLancamentoPermitido(arquivo) || !arquivo.size || arquivo.size > LIMITE_DOCUMENTO_FINANCEIRO) {
              throw new Error("Selecione um PDF ou imagem compatível de até 20 MB.");
            }
            novo_url = (await enviarAnexoDocumentoSaida(arquivo, arquivo.name, {
              origem: "lancamento", documentoId: idDocumento!,
            })).url;
          }
          return { url: anexo.url, numero: anexo.numero?.trim() || null, excluir: anexo.excluir, novo_url };
        }));
        const novos = await Promise.all(pendentes.map(async anexo => {
          const arquivo = anexo.file!;
          const enviado = await enviarAnexoDocumentoSaida(arquivo, arquivo.name, {
            origem: "lancamento", documentoId: idDocumento!,
          });
          return { nome: anexoTipoLabel(anexo.tipo), url: enviado.url, tipo: anexo.tipo, numero: anexo.numero.trim() || null };
        }));
        if (Object.keys(payload).length) {
          await editarLancamento(acao.item.id, payload);
          edicaoOriginalRef.current = edicaoLancamento;
        }
        if (alteracoes.length || novos.length) {
          if (!contextoAnexos) throw new Error("Reabra a edição para carregar os anexos.");
          await salvarAnexosCotista(acao.item.id, { versao: contextoAnexos.versao, alteracoes, novos });
          setAnexosNovos([]);
          setAnexosExistentes([]);
          setContextoAnexos(null);
        }
      }
      if (acao.tipo === "excluir") {
        await excluirLancamento(acao.item.id);
      }
      await aoAtualizar();
      avisarAtualizacaoFinanceiro();
      toast.success(acao.tipo === "editar" ? "Lançamento atualizado." : "Despesa excluída.");
      setAcao(null);
      setEdicaoLancamento(null);
      setAnexosNovos([]);
    } catch (error) {
      const mensagem =
        userFacingMessage(error, "Não foi possível concluir a operação.");
      setErroAcao(mensagem);
      toast.error(mensagem);
    } finally {
      processandoRef.current = false;
      setProcessando(false);
    }
  };











  const seloStatus = (item: LancamentoEconomico) => (
    <span className="fc-status" data-tom={tomStatusLancamento(item)}>
      {rotuloStatusLancamento(item)}
    </span>
  );

  const acoesDaLinha = (item: LancamentoEconomico, aberto: boolean, compacto = false) => (
    <div className="fc-celula-acoes">
      {!somenteLeitura && (
        <>
          <button
            type="button"
            className="fc-acao"
            aria-label={
              item.reembolsavel && !podeDarBaixa(item)
                ? "Baixa Share"
                : `Dar baixa em ${item.descricao}`
            }
            title={item.reembolsavel && !podeDarBaixa(item) ? "Baixa Share" : "Dar baixa"}
            disabled={!podeDarBaixa(item)}
            onClick={() => setBaixaSelecionada(item)}
          >
            <Coins size={15} aria-hidden="true" />
            <span className="sr-only">
              {item.reembolsavel && !podeDarBaixa(item) ? "Baixa Share" : "Dar baixa"}
            </span>
          </button>
          <button
            type="button"
            className="fc-acao"
            aria-label={`Anexos de ${item.descricao}`}
            aria-expanded={aberto}
            title="Anexos"
            onClick={() => alternarExpandido(item.id)}
          >
            <Paperclip size={15} aria-hidden="true" />
          </button>
        </>
      )}
      {somenteLeitura && (
        <button
          type="button"
          className="fc-acao"
          aria-label={`Anexos de ${item.descricao}`}
          aria-expanded={aberto}
          title="Anexos"
          onClick={() => alternarExpandido(item.id)}
        >
          <Paperclip size={15} aria-hidden="true" />
        </button>
      )}
      {!somenteLeitura && !compacto && (
        <>
          <button
            type="button"
            className="fc-acao"
            aria-label={`Editar ${item.descricao}`}
            title="Editar"
            disabled={item.id.startsWith("emprestimo:")}
            onClick={() => abrirAcao("editar", item)}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="fc-acao"
            aria-label={`Excluir ${item.descricao}`}
            title="Excluir"
            disabled={item.id.startsWith("emprestimo:")}
            onClick={() => abrirAcao("excluir", item)}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </>
      )}
      {!somenteLeitura && compacto && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="fc-acao"
              aria-label={`Mais ações de ${item.descricao}`}
              title="Mais ações"
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={item.id.startsWith('emprestimo:')} onSelect={() => abrirAcao("editar", item)}>
              <Pencil size={14} className="mr-2" /> Editar
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={item.id.startsWith("emprestimo:")}
              onSelect={() => abrirAcao("excluir", item)}
            >
              <Trash2 size={14} className="mr-2" /> Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );


  return (
    <section className="cotista-ledger-shell fc-lancamentos" aria-label="Lançamentos mensais">
      {carregando ? (
        <div className="fc-esqueleto" aria-busy="true">
          <div className="fc-esqueleto-bloco fc-esqueleto-grade" aria-hidden="true">
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
          </div>
          <div className="fc-esqueleto-bloco" aria-hidden="true">
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
          </div>
          <div className="fc-esqueleto-bloco" aria-hidden="true">
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
            <span className="fc-esqueleto-barra" />
          </div>
          <span role="status" className="sr-only">Carregando lançamentos…</span>
        </div>
      ) : !despesas.length ? (
        <>
          <div className="fc-resumo" role="group" aria-label="Resumo do período">
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Total de despesas</span>
              <strong className="fc-resumo-valor">{formatarCentavos(0)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Pago</span>
              <strong className="fc-resumo-valor" data-tom="pago">{formatarCentavos(0)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Em aberto</span>
              <strong className="fc-resumo-valor" data-tom="aberto">{formatarCentavos(0)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Atrasado</span>
              <strong className="fc-resumo-valor" data-tom="atrasado">{formatarCentavos(0)}</strong>
            </div>
          </div>
          <div className="fc-estado">
            <ReceiptText size={22} aria-hidden="true" />
            <h3>Nenhum lançamento em {rotuloPeriodo}</h3>
            <p>
              Não há despesas lançadas neste período.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="fc-resumo" role="group" aria-label="Resumo do período">
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Total de despesas</span>
              <strong className="fc-resumo-valor">{formatarCentavos(resumo.total)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Pago</span>
              <strong className="fc-resumo-valor" data-tom="pago">{formatarCentavos(resumo.pago)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Em aberto</span>
              <strong className="fc-resumo-valor" data-tom="aberto">{formatarCentavos(resumo.emAberto)}</strong>
            </div>
            <div className="fc-resumo-item">
              <span className="fc-resumo-rotulo">Atrasado</span>
              <strong className="fc-resumo-valor" data-tom="atrasado">{formatarCentavos(resumo.atrasado)}</strong>
            </div>
          </div>

          {resumoCotistas.length > 0 && (
            <section className="fc-rateio" aria-label="Rateio por cotista">
              <header className="fc-rateio-cabecalho">
                <div>
                  <h3>Rateio por cotista</h3>
                  <p>Clique em um cotista para ver apenas a parte dele nos lançamentos.</p>
                </div>
              </header>
              <div className="fc-cotista-lista">
                {resumoCotistas.map(({ cotista, total, falta, percentualPago }) => (
                  <button
                    key={cotista.id}
                    type="button"
                    className="fc-cotista-linha"
                    aria-pressed={cotistaFiltroId === cotista.id}
                    onClick={() =>
                      setCotistaFiltroId((atual) => (atual === cotista.id ? null : cotista.id))
                    }
                  >
                    <span className="fc-cotista-nome">{cotista.nome}</span>
                    <span className="fc-cotista-percentual">
                      {Number(cotista.percentual_sociedade).toLocaleString("pt-BR", {
                        maximumFractionDigits: 2,
                      })}
                      %
                    </span>
                    <span className="fc-cotista-progresso">
                      <span className="fc-barra" aria-hidden="true">
                        <span style={{ width: `${percentualPago}%` }} />
                      </span>
                      <span className="fc-cotista-pago">{percentualPago}% pago</span>
                    </span>
                    <span className="fc-cotista-falta">
                      {total === 0 ? (
                        "Sem lançamentos"
                      ) : falta > 0 ? (
                        <>
                          Falta <strong>{formatarCentavos(falta)}</strong>
                        </>
                      ) : (
                        <strong data-quitado="true">Quitado</strong>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="fc-tabela-cartao" aria-label="Lançamentos do período">
            <header className="fc-tabela-cabecalho">
              <div>
                <h3>Lançamentos</h3>
                <p>
                  {filtradas.length} {filtradas.length === 1 ? "lançamento" : "lançamentos"} em{" "}
                  {rotuloPeriodo}
                </p>
              </div>
            </header>

            <div className="fc-table-toolbar" role="group" aria-label="Ações da tabela de lançamentos">
              <div className="fc-table-toolbar-left">
                <label className="fc-table-search">
                  <span className="sr-only">Buscar lançamento</span>
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Buscar lançamento..."
                    value={buscaTabela}
                    onChange={(evento) => setBuscaTabela(evento.target.value)}
                  />
                  {buscaTabela && (
                    <button type="button" aria-label="Limpar busca" onClick={() => setBuscaTabela("")}>
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                </label>
                <button
                  type="button"
                  className="fc-btn"
                  aria-expanded={filtrosAbertos}
                  onClick={() => setFiltrosAbertos((aberto) => !aberto)}
                >
                  <Filter size={14} aria-hidden="true" />
                  Filtrar
                  {filtrosAtivos > 0 && <span className="fc-table-count">{filtrosAtivos}</span>}
                </button>
                <button
                  type="button"
                  className="fc-btn"
                  disabled={!filtradas.length}
                  title={todasExpandidas ? "Recolher todos os detalhes" : "Expandir todos os detalhes"}
                  onClick={alternarTodasExpandidas}
                >
                  <List size={14} aria-hidden="true" />
                  {todasExpandidas ? "Recolher" : "Expandir"}
                </button>
                <button type="button" className="fc-btn" title="Restaurar tabela" onClick={restaurarTabela}>
                  <Columns2 size={14} aria-hidden="true" />
                  Restaurar
                </button>
              </div>
              <div className="fc-table-toolbar-right">
                <ControleZoomTabela zoom={zoom} alterar={alterarZoom} restaurar={() => definirZoom(100)} />
                <div className="fc-table-columns">
                  <button
                    type="button"
                    className="fc-btn"
                    aria-expanded={menuColunasAberto}
                    aria-controls="cotista-lancamentos-colunas"
                    onClick={() => setMenuColunasAberto((aberto) => !aberto)}
                  >
                    <List size={14} aria-hidden="true" /> Colunas
                  </button>
                  {menuColunasAberto && (
                    <div
                      className="fc-table-columns-menu"
                      id="cotista-lancamentos-colunas"
                      role="listbox"
                      aria-label="Exibir ou ocultar colunas"
                      aria-multiselectable="true"
                    >
                      {colunasTabela.map((coluna) => {
                        const visivel = colunaVisivel(coluna.chave);
                        return (
                          <button
                            key={coluna.chave}
                            type="button"
                            role="option"
                            aria-selected={visivel}
                            onClick={() => setColunasOcultas((atuais) =>
                              visivel
                                ? [...atuais, coluna.chave]
                                : atuais.filter((chave) => chave !== coluna.chave),
                            )}
                          >
                            {coluna.rotulo}
                            {visivel ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button type="button" className="fc-btn" disabled={!filtradas.length} onClick={() => window.print()}>
                  <Printer size={14} aria-hidden="true" /> Imprimir
                </button>
              </div>
            </div>
            {!somenteLeitura && selecionados.size > 0 && (
              <div className="fc-selecao-lote" role="status" aria-live="polite">
                <span className="fc-selecao-contagem">
                  {selecionados.size === 1 ? "1 lançamento selecionado" : `${selecionados.size} lançamentos selecionados`}
                </span>
                <div className="fc-selecao-acoes">
                  <button type="button" className="fc-btn" onClick={() => setSelecionados(new Set())} disabled={excluindoLote}>
                    Limpar seleção
                  </button>
                  <button
                    type="button"
                    className="fc-btn fc-btn-perigo"
                    onClick={() => { setErroExclusaoLote(null); setConfirmarExclusaoLote(true); }}
                    disabled={excluindoLote}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Excluir selecionados
                  </button>
                </div>
              </div>
            )}
            {filtrosAbertos && (
              <div className="fc-table-filter-panel">
                <label>
                  <span>Categoria</span>
                  <select value={categoriaFiltro} onChange={(evento) => setCategoriaFiltro(evento.target.value)}>
                    <option value="">Todas as categorias</option>
                    {[...new Set(despesas.map((item) => rotuloCategoriaLancamento(item)))]
                      .sort((a, b) => a.localeCompare(b, "pt-BR"))
                      .map((categoria) => <option key={categoria} value={categoria}>{categoria}</option>)}
                  </select>
                </label>
                <label>
                  <span>Fornecedor</span>
                  <select value={fornecedorFiltro} onChange={(evento) => setFornecedorFiltro(evento.target.value)}>
                    <option value="">Todos os fornecedores</option>
                    {[...new Set(despesas.map((item) => nomeFornecedorLancamento(item, fornecedoresEdicao)).filter(Boolean))]
                      .sort((a, b) => a.localeCompare(b, "pt-BR"))
                      .map((fornecedor) => <option key={fornecedor} value={fornecedor}>{fornecedor}</option>)}
                  </select>
                </label>
                <label>
                  <span>Status</span>
                  <select value={statusFiltro} onChange={(evento) => setStatusFiltro(evento.target.value)}>
                    <option value="">Todos os status</option>
                    {[...new Map(despesas.map((item) => {
                      const status = statusLancamento(item.status);
                      return [status.value, status] as const;
                    })).values()]
                      .filter((status) => Boolean(status.value))
                      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
                      .map((status) => <option key={status.value || "sem-status"} value={status.value}>{status.label}</option>)}
                  </select>
                </label>
                {filtrosAtivos > 0 && (
                  <button type="button" className="fc-btn" onClick={() => {
                    setCategoriaFiltro("");
                    setFornecedorFiltro("");
                    setStatusFiltro("");
                  }}>
                    Limpar filtros
                  </button>
                )}
              </div>
            )}

            {cotistaFiltro && (
              <div className="fc-filtro-ativo">
                Mostrando a parte de <strong>{cotistaFiltro.nome}</strong> · total{" "}
                {formatarCentavos(totalDaParte)}
                <button
                  type="button"
                  className="fc-link"
                  onClick={() => setCotistaFiltroId(null)}
                >
                  Limpar filtro
                </button>
              </div>
            )}
            {filtradas.length ? (
              <>
                <div ref={anchorBackTop} className="relative">
                <div
                  className="erp-tabela-container cotista-table-viewport"
                  role="region"
                  aria-label="Tabela de lançamentos mensais"
                  tabIndex={0}
                >
                  <table className="erp-tabela cotista-grid-table" style={{ width: larguraTabela, zoom: zoom / 100 }}>
                    <colgroup>
                      {!somenteLeitura && <col style={{ width: 36 }} />}
                      {colunaVisivel("data") && <col style={{ width: 112 }} />}
                      {colunaVisivel("descricao") && <col />}
                      {colunaVisivel("categoria") && <col style={{ width: 148 }} />}
                      {colunaVisivel("fornecedor") && <col style={{ width: 168 }} />}
                      {colunaVisivel("valor") && <col style={{ width: 144 }} />}
                      {colunaVisivel("status") && <col style={{ width: 132 }} />}
                      <col style={{ width: 152 }} />
                    </colgroup>
                    <thead>
                      <tr>
                        {!somenteLeitura && <th scope="col" className="fc-col-selecionar">
                          <input
                            ref={caixaSelecionarTodas}
                            type="checkbox"
                            aria-label={todosSelecionados ? "Desmarcar todos os lançamentos" : "Selecionar todos os lançamentos"}
                            checked={todosSelecionados}
                            onChange={(evento) => alternarSelecionarTodas(evento.target.checked)}
                          />
                        </th>}
                        {colunaVisivel("data") && <th scope="col">Data</th>}
                        {colunaVisivel("descricao") && <th scope="col">Descrição</th>}
                        {colunaVisivel("categoria") && <th scope="col">Categoria</th>}
                        {colunaVisivel("fornecedor") && <th scope="col">Fornecedor</th>}
                        {colunaVisivel("valor") && <th scope="col" className="fc-col-valor">Valor</th>}
                        {colunaVisivel("status") && <th scope="col">Status</th>}
                        <th scope="col" className="fc-col-acoes">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtradas.map((item) => {
                        const aberto = expandidos.has(item.id);
                        const fornecedor = nomeFornecedorLancamento(item, fornecedoresEdicao) || "—";
                        return (
                          <Fragment key={item.id}>
                            <tr className="fc-linha" data-expanded={aberto} data-selecionado={selecionados.has(item.id)}>
                              {!somenteLeitura && <td className="fc-col-selecionar">
                                <input
                                  type="checkbox"
                                  aria-label={`Selecionar ${item.descricao || "lançamento"}`}
                                  checked={selecionados.has(item.id)}
                                  onClick={(evento) => evento.stopPropagation()}
                                  onChange={(evento) => alternarSelecionado(item.id, evento.target.checked)}
                                />
                              </td>}
                              {colunaVisivel("data") && <td>
                                <div className="fc-celula-data">
                                  <button
                                    type="button"
                                    className="fc-expandir"
                                    aria-label={
                                      aberto
                                        ? `Recolher detalhes de ${item.descricao}`
                                        : `Expandir detalhes de ${item.descricao}`
                                    }
                                    aria-expanded={aberto}
                                    onClick={() => alternarExpandido(item.id)}
                                  >
                                    <ChevronRight size={14} aria-hidden="true" />
                                  </button>
                                  <span>{formatarDataCurta(item.dataEmissao || item.data)}</span>
                                </div>
                              </td>}
                              {colunaVisivel("descricao") && <td>
                                <span className="fc-celula-descricao" title={item.descricao}>
                                  {item.descricao || "—"}
                                </span>
                                {contextoHoldingLancamento(item, cotistasAeronave) && <small className="block truncate text-xs text-muted-foreground" title={contextoHoldingLancamento(item, cotistasAeronave) || undefined}>
                                  {contextoHoldingLancamento(item, cotistasAeronave)}
                                </small>}
                              </td>}
                              {colunaVisivel("categoria") && <td>
                                <span
                                  className="fc-celula-categoria"
                                  title={[rotuloCategoriaLancamento(item), item.categoria || "Sem categoria", ...(item.subcategorias ?? [])].filter(Boolean).join(" · ")}
                                >
                                  {rotuloCategoriaLancamento(item)}
                                </span>
                              </td>}
                              {colunaVisivel("fornecedor") && <td>
                                <span className="fc-celula-fornecedor" title={fornecedor}>
                                  {fornecedor}
                                </span>
                              </td>}
                              {colunaVisivel("valor") && <td className="fc-celula-valor">
                                {formatarCentavos(valorDaLinha(item))}
                                {cotistaFiltro && (
                                  <small>de {formatarCentavos(item.valorCentavos)}</small>
                                )}
                              </td>}
                              {colunaVisivel("status") && <td>{seloStatus(item)}</td>}
                              <td>{acoesDaLinha(item, aberto)}</td>
                            </tr>
                            {aberto && (
                              <tr className="fc-linha-detalhe">
                                <td colSpan={7 - colunasOcultas.length + (somenteLeitura ? 0 : 1)}>
                                  <DetalhesLancamento
                                    lancamento={item}
                                    cotistasAeronave={cotistasAeronave}
                                    partes={partesPorLancamento.get(item.id) ?? new Map()}
                                    cotistaFiltroId={cotistaFiltroId}
                                    fornecedoresEdicao={fornecedoresEdicao}
                                    aoAbrirDocumento={(nome, url) =>
                                      setDocumentoAberto({ nome, url })
                                    }
                                  />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <BackTop target={viewportBackTop} size="sm" threshold={0} absolute offset={4} className="max-[820px]:hidden" />
                </div>
                <ul className="fc-lista-mobile">
                  {filtradas.map((item) => {
                    const aberto = expandidos.has(item.id);
                    const fornecedor = nomeFornecedorLancamento(item, fornecedoresEdicao) || "—";
                    return (
                      <li key={item.id} className="fc-item-mobile" data-selecionado={selecionados.has(item.id)}>
                        {!somenteLeitura && (
                          <label className="fc-item-selecionar">
                            <input
                              type="checkbox"
                              aria-label={`Selecionar ${item.descricao || "lançamento"}`}
                              checked={selecionados.has(item.id)}
                              onChange={(evento) => alternarSelecionado(item.id, evento.target.checked)}
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          className="fc-item-resumo"
                          aria-expanded={aberto}
                          onClick={() => alternarExpandido(item.id)}
                        >
                          <span className="fc-item-descricao">{item.descricao || "—"}</span>
                          <span className="fc-item-valor">
                            {formatarCentavos(valorDaLinha(item))}
                          </span>
                          {contextoHoldingLancamento(item, cotistasAeronave) && <span className="fc-item-meta">{contextoHoldingLancamento(item, cotistasAeronave)}</span>}
                          <span className="fc-item-linha">
                            <span>{formatarDataCurta(item.dataEmissao || item.data)}</span>
                            {seloStatus(item)}
                            <ChevronRight size={14} className="fc-item-seta" aria-hidden="true" />
                          </span>
                          <span className="fc-item-meta">
                            {[rotuloCategoriaLancamento(item), fornecedor].join(" · ")}
                          </span>
                        </button>
                        <div className="fc-item-acoes">{acoesDaLinha(item, aberto, true)}</div>
                        {aberto && (
                          <div className="fc-item-detalhe">
                            <DetalhesLancamento
                              lancamento={item}
                              cotistasAeronave={cotistasAeronave}
                              partes={partesPorLancamento.get(item.id) ?? new Map()}
                              cotistaFiltroId={cotistaFiltroId}
                              fornecedoresEdicao={fornecedoresEdicao}
                              aoAbrirDocumento={(nome, url) => setDocumentoAberto({ nome, url })}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <div className="fc-vazio-filtro">
                <p>
                  Nenhum lançamento com rateio para {cotistaFiltro?.nome ?? "o filtro"} neste
                  período.
                </p>
                <button
                  type="button"
                  className="fc-btn"
                  onClick={() => setCotistaFiltroId(null)}
                >
                  Limpar filtro
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal de Baixa */}
      {baixaSelecionada?.id.startsWith('emprestimo:') ? <BaixaCustoEmprestimoDialog key={baixaSelecionada.id} item={baixaSelecionada} onFechar={()=>setBaixaSelecionada(null)} onConcluido={async()=>{await aoAtualizar();toast.success('Pagamento registrado.');}}/> : <DarBaixaCotistaDialog
        lancamento={baixaSelecionada}
        permiteBaixaShare={permiteBaixaShare}
        onFechar={() => setBaixaSelecionada(null)}
        onConcluido={async () => {
          await aoAtualizar();
          toast.success("Pagamento registrado.");
        }}
      />}

      {/* Confirmação de exclusão em lote */}
      <Dialog open={confirmarExclusaoLote} onOpenChange={(open) => { if (!open && !excluindoLote) setConfirmarExclusaoLote(false); }}>
        <DialogContent className="financeiro-cotista-tipografia max-w-lg rounded-2xl border-border bg-background p-6 text-foreground">
          <DialogHeader>
            <DialogTitle>Excluir {selecionados.size === 1 ? "1 lançamento" : `${selecionados.size} lançamentos`}?</DialogTitle>
            <DialogDescription className="text-muted-foreground dark:text-slate-400">
              Esta ação é definitiva e apaga os registros do banco de dados.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground dark:text-slate-300">
              <li>Rateios por cotista, contas a pagar e a receber e histórico de baixas.</li>
              <li>Se o lançamento for reembolso, a saída e a entrada correspondentes no Caixa Share também serão excluídas.</li>
              <li>Não é possível desfazer.</li>
            </ul>
            {erroExclusaoLote && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-red-700 dark:text-red-200">{erroExclusaoLote}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmarExclusaoLote(false)} disabled={excluindoLote}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={() => void excluirSelecionados()} disabled={excluindoLote}>
              {excluindoLote ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Trash2 size={14} className="mr-1.5" />}
              {excluindoLote ? "Excluindo..." : "Excluir definitivamente"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Edição / Exclusão */}
      <Dialog
        open={Boolean(acao)}
        onOpenChange={(open) => {
          if (!open && !processandoRef.current) {
            setAcao(null);
            setEdicaoLancamento(null);
            setAnexosNovos([]);
          }
        }}
      >
        <DialogContent className="financeiro-cotista-tipografia max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border-border bg-background p-6 text-foreground">
          <DialogHeader>
            <DialogTitle>
              {acao?.tipo === "editar" ? "Editar lançamento" : "Excluir despesa?"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground dark:text-slate-400">
              {acao?.tipo === "editar"
                ? "Atualize os dados do lançamento e os valores rateados por cotista."
                : "A despesa será removida do fluxo financeiro. Confirme para continuar."}
            </DialogDescription>
          </DialogHeader>

          {acao && (
            <div className="space-y-4">
              {acao.tipo === "editar" && edicaoLancamento ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setAcao({ tipo: "excluir", item: acao.item })}
                    >
                      <Trash2 size={14} className="mr-1.5" /> Excluir
                    </Button>
                  </div>

                  {acao.item.rateios.length > 1 && ["PAGO", "PAGO_DIRETAMENTE"].includes(normalizarStatus(acao.item.status)) && !acao.item.reembolsavel && (
                    <section className="space-y-3 rounded-lg border border-border bg-card p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><strong className="text-sm">Histórico de baixas</strong><p className="text-xs text-muted-foreground">Confira se o pagamento integral foi registrado mais de uma vez.</p></div>
                        <Button type="button" size="sm" variant="outline" disabled={processando} onClick={() => void consultarOuConfirmarConciliacao(false)}>Conferir histórico de baixas</Button>
                      </div>
                      {previaConciliacao && <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2 text-sm"><span>Histórico atual: <strong>{formatarCentavos(previaConciliacao.historicoCentavos)}</strong></span><span>Pagamento real a confirmar: <strong>{formatarCentavos(previaConciliacao.totalCentavos)}</strong></span></div>
                        <p className="text-xs text-muted-foreground">Pagador: {nomeConciliacao(previaConciliacao.pagadorId)} · {previaConciliacao.dataPagamento}</p>
                        <div className="divide-y divide-border">{previaConciliacao.parcelas.map(p=><div key={p.id} className="flex justify-between gap-2 py-2 text-sm"><span>{nomeConciliacao(p.cotistaId)}</span><span>{formatarCentavos(p.historicoCentavos)} → <strong>{formatarCentavos(p.valorCentavos)}</strong></span></div>)}</div>
                        <Label htmlFor="motivo-conciliacao-direta">Motivo da correção</Label>
                        <Input id="motivo-conciliacao-direta" value={motivoConciliacao} onChange={e=>setMotivoConciliacao(e.target.value)} placeholder="Ex.: baixa integral duplicada conforme comprovante" disabled={processando}/>
                        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={conferiuComprovante} onChange={e=>setConferiuComprovante(e.target.checked)} disabled={processando}/> Confirmei no comprovante que houve apenas um pagamento integral e que o pagador está correto.</label>
                        <Button type="button" disabled={processando || !conferiuComprovante || motivoConciliacao.trim().length < 5} onClick={()=>void consultarOuConfirmarConciliacao(true)}>Conciliar histórico de baixas</Button>
                      </div>}
                    </section>
                  )}
                  <section className="space-y-3">
                    <h3 className="border-b border-slate-800 pb-2 text-sm font-semibold">
                      Dados do lançamento
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label>Data de emissão</Label>
                        <Input
                          type="date"
                          value={edicaoLancamento.dataEmissao}
                          onChange={(e) => atualizarEdicao("dataEmissao", e.target.value)}
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Data de vencimento</Label>
                        <Input
                          type="date"
                          value={edicaoLancamento.dataVencimento}
                          onChange={(e) => atualizarEdicao("dataVencimento", e.target.value)}
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Número do documento</Label>
                        <Input
                          value={edicaoLancamento.documentoNumero}
                          onChange={(e) => atualizarEdicao("documentoNumero", e.target.value)}
                          disabled={processando || carregandoAnexos || Boolean(contextoAnexos?.anexos.length)}
                        />
                        {Boolean(contextoAnexos?.anexos.length) && <p className="text-xs text-muted-foreground">Edite os números individualmente nos documentos abaixo.</p>}
                      </div>
                      <div className="space-y-1.5 sm:col-span-3">
                        <Label>Favorecido</Label>
                        <SearchableCombobox
                          items={fornecedoresEdicao}
                          value={
                            fornecedoresEdicao.find(
                              (f) =>
                                f.id === edicaoLancamento.fornecedorId ||
                                f.id.endsWith(`:${edicaoLancamento.fornecedorId}`),
                            )?.id || edicaoLancamento.fornecedor
                          }
                          onChange={(id, label) => {
                            const cadastrado = fornecedoresEdicao.some((f) => f.id === id);
                            atualizarEdicao("fornecedorId", cadastrado ? id : "");
                            atualizarEdicao("fornecedor", label);
                          }}
                          placeholder="Selecione ou digite o favorecido"
                          searchPlaceholder="Buscar fornecedor..."
                          emptyMessage="Nenhum fornecedor encontrado."
                          allowFreeText
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-3">
                        <Label>Descrição</Label>
                        <Textarea
                          rows={3}
                          value={edicaoLancamento.descricao}
                          onChange={(e) => atualizarEdicao("descricao", e.target.value)}
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Categoria</Label>
                        <SearchableCombobox
                          items={categoriasClienteEdicao}
                          value={
                            categoriasClienteEdicao.some(
                              (c) => c.id === edicaoLancamento.categoriaId,
                            )
                              ? edicaoLancamento.categoriaId
                              : edicaoLancamento.categoria
                          }
                          onChange={(id, label) => {
                            const cadastrada = categoriasClienteEdicao.some((c) => c.id === id);
                            atualizarEdicao("categoriaId", cadastrada ? id : "");
                            atualizarEdicao("categoria", label);
                          }}
                          placeholder="Categoria"
                          searchPlaceholder="Buscar categoria..."
                          emptyMessage="Nenhuma categoria encontrada."
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Situação</Label>
                        <Select
                          value={edicaoLancamento.status}
                          onValueChange={(v) => atualizarEdicao("status", v)}
                          disabled={processando}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_LANCAMENTO.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Tipo de rateio</Label>
                        <SearchableCombobox
                          items={TIPOS_RATEIO_EDICAO}
                          value={edicaoLancamento.tipoRateio}
                          onChange={(v) => atualizarEdicao("tipoRateio", v)}
                          placeholder="Tipo de rateio"
                          searchPlaceholder="Buscar..."
                          emptyMessage="Nenhum tipo."
                          disabled={processando}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="border-b border-slate-800 pb-2 text-sm font-semibold">
                      Valores e pagador
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label>Valor total (R$)</Label>
                        <Input
                          inputMode="decimal"
                          value={edicaoLancamento.valorTotal}
                          onChange={(e) => atualizarEdicao("valorTotal", e.target.value)}
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Valor pago (R$)</Label>
                        <Input
                          inputMode="decimal"
                          value={edicaoLancamento.valorPago}
                          onChange={(e) => atualizarEdicao("valorPago", e.target.value)}
                          disabled={processando}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Pago por</Label>
                        <Select
                          value={edicaoLancamento.pagoPor || "__nenhum__"}
                          onValueChange={(v) =>
                            atualizarEdicao("pagoPor", v === "__nenhum__" ? "" : v)
                          }
                          disabled={processando}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__nenhum__">Não informado</SelectItem>
                            {cotistasAeronave.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.nome}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="border-b border-slate-800 pb-2 text-sm font-semibold">
                      Rateio por cotista
                    </h3>
                    <div className="space-y-2.5">
                      {cotistasAeronave.map((cotista) => {
                        const rateio = edicaoLancamento.rateios[cotista.id] || {
                          percentual: "",
                          valor: "",
                          pagoPor: "",
                        };
                        return (
                          <div
                            key={cotista.id}
                            className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-3"
                          >
                            <div className="space-y-1">
                              <Label className="text-xs">{cotista.nome} (%)</Label>
                              <Input
                                inputMode="decimal"
                                value={rateio.percentual}
                                onChange={(e) =>
                                  atualizarRateioEdicao(cotista.id, "percentual", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Valor rateado (R$)</Label>
                              <Input
                                inputMode="decimal"
                                value={rateio.valor}
                                onChange={(e) =>
                                  atualizarRateioEdicao(cotista.id, "valor", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Pago por</Label>
                              <Select
                                value={rateio.pagoPor || "__nenhum__"}
                                onValueChange={(v) =>
                                  atualizarRateioEdicao(
                                    cotista.id,
                                    "pagoPor",
                                    v === "__nenhum__" ? "" : v,
                                  )
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Não informado" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__nenhum__">Não informado</SelectItem>
                                  {cotistasAeronave.map((p) => (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.nome}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <div className="space-y-1.5">
                    <Label>Observações</Label>
                    <Textarea
                      rows={2}
                      value={edicaoLancamento.observacoes}
                      onChange={(e) => atualizarEdicao("observacoes", e.target.value)}
                      disabled={processando}
                    />
                  </div>
                  <section className="space-y-3 border-t border-border pt-4" aria-label="Documentos e anexos">
                    <h3 className="text-sm font-semibold">Documentos vinculados</h3>
                    <p className="text-xs text-muted-foreground">Altere o número, substitua o arquivo ou marque a exclusão. As alterações são aplicadas ao salvar, inclusive nas referências compartilhadas do mesmo documento.</p>
                    {carregandoAnexos && <p className="text-sm text-muted-foreground">Carregando documentos...</p>}
                    {erroAnexos && <p role="alert" className="text-sm text-destructive">{erroAnexos}</p>}
                    {contextoAnexos && !anexosExistentes.length && <p className="text-sm text-muted-foreground">Nenhum documento vinculado.</p>}
                    {anexosExistentes.map(anexo => (
                      <div key={anexo.url} className="space-y-2 rounded-lg border border-border bg-card p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{anexo.nome}</p>
                            {anexo.compartilhado && <p className="text-xs text-muted-foreground">Documento compartilhado no lançamento</p>}
                          </div>
                          {anexo.excluir ? <Button type="button" size="sm" variant="outline" disabled={processando} onClick={() => alterarAnexoExistente(anexo.url, { excluir: false })}>Desfazer exclusão</Button> :
                            <DeleteButton disabled={processando} onDelete={() => alterarAnexoExistente(anexo.url, { excluir: true })} labels={{ delete: "Excluir anexo", confirm: "Confirmar exclusão", cancel: "Cancelar", deleting: "Excluindo", deleted: "Marcado para exclusão" }} />}
                        </div>
                        {anexo.excluir ? <p className="text-xs text-destructive">Será desvinculado ao salvar.</p> : <>
                          <Label>Número do documento</Label>
                          <Input value={anexo.numero ?? ""} disabled={processando} onChange={e => alterarAnexoExistente(anexo.url, { numero: e.target.value || null })} placeholder="Nº do documento" />
                          <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" size="sm" variant="outline" disabled={processando} onClick={() => setDocumentoAberto({ nome: anexo.nome, url: anexo.url })}><Eye className="mr-1 h-3.5 w-3.5" /> Visualizar arquivo</Button>
                            <label className="cursor-pointer rounded-md border border-border px-3 py-2 text-xs font-medium">
                              Substituir arquivo
                              <input type="file" className="sr-only" accept={ACEITOS_DOCUMENTOS_FINANCEIROS} disabled={processando} onChange={e => {
                                const arquivo = e.target.files?.[0];
                                if (arquivo && tipoAnexoLancamentoPermitido(arquivo) && arquivo.size > 0 && arquivo.size <= LIMITE_DOCUMENTO_FINANCEIRO) alterarAnexoExistente(anexo.url, { arquivo });
                                else if (arquivo) toast.error("Selecione um PDF ou imagem compatível de até 20 MB.");
                                e.target.value = "";
                              }} />
                            </label>
                            {anexo.arquivo && <><span className="break-all text-xs text-muted-foreground">{anexo.arquivo.name}</span><Button type="button" size="sm" variant="ghost" disabled={processando} onClick={() => alterarAnexoExistente(anexo.url, { arquivo: null })}>Cancelar substituição</Button></>}
                          </div>
                        </>}
                      </div>
                    ))}
                    <fieldset disabled={processando || carregandoAnexos || !contextoAnexos} className="min-w-0 space-y-2">
                    <AnexosDinamicosField
                      anexos={anexosNovos}
                      onChange={setAnexosNovos}
                      heading="Adicionar documentos ao lançamento"
                      accept={ACEITOS_DOCUMENTOS_FINANCEIROS}
                      maxSizeMb={20}
                      uploadFile={async (arquivo) => {
                        if (!tipoAnexoLancamentoPermitido(arquivo) || arquivo.size > LIMITE_DOCUMENTO_FINANCEIRO) {
                          throw new Error("Selecione um PDF ou imagem compatível de até 20 MB.");
                        }
                        // A seleção não faz requisição; o envio ocorre somente ao salvar.
                        return "";
                      }}
                    />
                    {anexosNovos.length > 0 && <p className="text-xs text-muted-foreground dark:text-slate-400">
                      {anexosNovos.filter((anexo) => anexo.file && !anexo.url).length} anexo(s) pendente(s); serão enviados ao salvar.
                    </p>}
                    </fieldset>
                  </section>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-card p-4">
                  <p className="text-sm">{acao.item.descricao}</p>
                  <p className="mt-2 font-mono text-lg font-semibold">
                    {formatarCentavos(acao.item.valorCentavos)}
                  </p>
                </div>
              )}

              {erroAcao && <p className="text-xs text-rose-700 dark:text-rose-400">{erroAcao}</p>}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={processando}
              onClick={() => {
                setAcao(null);
                setEdicaoLancamento(null);
                setAnexosNovos([]);
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant={acao?.tipo === "excluir" ? "destructive" : "default"}
              disabled={processando || Boolean(acao?.tipo === "editar" && (carregandoAnexos || !contextoAnexos || anexosNovos.some((anexo) => anexo.uploading)))}
              onClick={() => void confirmarAcao()}
            >
              {processando && <Loader2 size={14} className="mr-2 animate-spin" />}
              {acao?.tipo === "editar" ? "Salvar alterações" : "Excluir despesa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Visualização de Anexo: nunca navega diretamente para a URL do lançamento. */}
      <Dialog open={Boolean(documentoAberto)} onOpenChange={(o) => !o && setDocumentoAberto(null)}>
        <DialogContent className="financeiro-cotista-tipografia max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-hidden border-border bg-background p-0 text-foreground">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="text-sm">{documentoAberto?.nome || "Documento"}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Anexo vinculado ao lançamento selecionado.
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[65dvh] min-h-[260px] items-center justify-center overflow-auto bg-card p-4">
            {erroVisualizacao ? (
              <div role="alert" className="space-y-3 text-center text-sm">
                <p>{erroVisualizacao}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => { setErroVisualizacao(null); setTentativaVisualizacao(value => value + 1); }}>Tentar novamente</Button>
              </div>
            ) : !arquivoAtual ? (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={16} className="animate-spin" /> Carregando documento…</p>
            ) : arquivoAtual.tipo.startsWith("image/") ? (
              <img src={arquivoAtual.url} alt={documentoAberto?.nome || "Documento"} className="max-h-[60dvh] max-w-full rounded object-contain" onError={() => setErroVisualizacao("Não foi possível exibir a imagem.")} />
            ) : (
              <iframe title={documentoAberto?.nome || "Documento em PDF"} src={arquivoAtual.url} className="h-[60dvh] w-full rounded border border-border bg-white" />
            )}
          </div>
          {arquivoAtual && !erroVisualizacao && (
            <div className="flex justify-end border-t border-border px-5 py-3">
              <Button asChild variant="outline" size="sm">
                <a href={arquivoAtual.url} download={arquivoAtual.direto ? undefined : `${documentoAberto?.nome || "Documento"}.${arquivoAtual.tipo === "application/pdf" ? "pdf" : arquivoAtual.tipo.split("/")[1].replace("svg+xml", "svg").replace("x-icon", "ico")}`} target={arquivoAtual.direto ? "_blank" : undefined} rel={arquivoAtual.direto ? "noopener noreferrer" : undefined}><FileDown size={14} /> {arquivoAtual.direto ? "Abrir PDF original" : "Baixar arquivo"}</a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
