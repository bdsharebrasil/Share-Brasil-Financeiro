import { BaixaCustoEmprestimoDialog } from "./BaixaCustoEmprestimoDialog";
import { TransientNotice } from "@/components/ui/transient-notice";
import { StatusPagamentoCotista, LegendaPagamentosCotista } from "./StatusPagamentoCotista";
import { statusPagamentoCotista } from "@/lib/status-pagamento-cotista";
import { userFacingMessage } from "@/lib/errors";
import { tryParseReaisToCentavos } from "@/lib/money";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BedDouble, BusFront, ChevronDown, ChevronRight, ChevronUp, ChevronsUpDown, Columns2, Eye, EyeOff, FileDown, Filter, Fuel, List, MoreHorizontal, Paperclip, Printer, ReceiptText, Search, Utensils, X } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pdf } from "@react-pdf/renderer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SlidingTabs, SlidingTabsList, SlidingTabsTab } from "@/components/ui/animated-sliding-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BackTop } from "@/components/ui/back-top";
import { useScrollViewport } from "@/lib/hooks/use-scroll-viewport";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buscarDetalhesDiario, type CotistaAeronave, type DiarioLancamento } from "@/lib/colaborador-api";
import { buscarRelatorioGeralCotista, carregarDocumentoFinanceiro, editarLancamento, formatarCentavos, formatarData, formatarMoeda } from "@/lib/financeiro-share-api";
import type { DashboardCotista, RelatorioGeralCotista } from "@/lib/financeiro-share-api";
import {
  documentoDoLancamento,
  documentosDoLancamento,
  nomeFornecedorLancamento,
  nomePagadoresDoLancamento,
  numerosDocumentosDoLancamento,
  pagadoresDoLancamento,
  rateioDoCotista,
  tipoRateioLancamento,
  type OpcaoFornecedorLancamento,
} from "@/lib/financeiro-cotista-lancamentos";
import {
  compacto,
  obj,
  fmt,
  horas,
  horasAtribuidas,
  money,
  montarBalanco,
  norm,
  participanteDoCotista,
  projetarCustos,
  voosDoCotistaComFallback,
  type DashboardBalanco,
} from "@/lib/balanco-aeronave";
import { classificarNaturezaCusto } from "../../../shared/natureza-custo";
import { rotuloMesCotista } from "@/lib/financeiro-cotista-periodo";
import { calcularIndicadoresViagemCombustivel, calcularMediasCategoriasViagem } from "@/lib/indicadores-despesas-cotista";
import { calcularAcertoContasCotistas } from "@/lib/acerto-contas-cotistas";
import TransactionList from "@/components/animata/list/transaction-list";
import { AcertoContasCotistasResumo } from "./AcertoContasCotistasResumo";
import { CartaoWidget, GradeWidgetsCotista, LinhaWidget } from "./WidgetsCotista";
import { CuriosidadesVooCotista } from "./CuriosidadesVooCotista";
import { DarBaixaCotistaDialog } from "./DarBaixaCotistaDialog";
import { podeDarBaixa as podeDarBaixaRegra } from "@/lib/regras-baixa";
import { PagamentosLancamentoCotista } from "./PagamentosLancamentoCotista";
import { ControleZoomTabela, useZoomTabela } from "@/components/financeiro-share/ControleZoomTabela";
import { BalancoClientePdf } from "./BalancoClientePdf";
import { PreviaBalancoPdf, type ArquivoBalancoPdf } from "./PreviaBalancoPdf";

type Props = {
  dashboard: DashboardCotista | null;
  baseAeronave?: string | null;
  carregando: boolean;
  erro: string | null;
  cotistas: CotistaAeronave[];
  fornecedores: OpcaoFornecedorLancamento[];
  mesesSelecionados: string[];
  cotistaId?: string;
  filtrosAbas?: ReactNode;
  permiteBaixaShare?: boolean;
  permiteEditarLancamentos?: boolean;
  aoAtualizar?: () => Promise<void>;
};

type Aba = "balanco" | "acerto" | "lancamentos" | "diario" | "periodo-voo";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "balanco", nome: "Resumo Geral" },
  { id: "acerto", nome: "Acerto entre cotistas" },
  { id: "lancamentos", nome: "Centro de Custo" },
  { id: "diario", nome: "Diário de bordo" },
  { id: "periodo-voo", nome: "Seu período em voo" },
];

const TIPOS_DATA = [
  { id: "vencimento", nome: "Vencimento" },
  { id: "pagamento", nome: "Pagamento" },
  { id: "emissao", nome: "Emissão" },
] as const;
type TipoData = (typeof TIPOS_DATA)[number]["id"];
const dataDoLancamento = (item: LancamentoDoBalanco, tipo: TipoData) => {
  if (tipo === "vencimento") return item.prazo;
  if (tipo === "pagamento") return item.dataPagamento;
  return item.dataEmissao || item.data;
};

const MESES_PROJECAO = Array.from({ length: 45 }, (_, index) => index + 1);
const COLUNAS_LANCAMENTOS = {
  acoes: { largura: 84, minimo: 84 },
  data: { largura: 132, minimo: 120 },
  doc: { largura: 110, minimo: 88 },
  descricao: { largura: 240, minimo: 150 },
  favorecido: { largura: 170, minimo: 130 },
  categoria: { largura: 140, minimo: 110 },
  tipoRateio: { largura: 130, minimo: 115 },
  valorTotal: { largura: 120, minimo: 115 },
  pagoPor: { largura: 150, minimo: 120 },
  situacao: { largura: 180, minimo: 160 },
} as const;
const COLUNA_COTISTA = { largura: 150, minimo: 120 };
const COR_CUSTOS = "var(--app-info)";
const LARGURA_MINIMA_COLUNA_EXCEL = 64;
const LARGURA_MAXIMA_COLUNA_EXCEL = 720;
const COLUNAS_EXCEL = {
  categoria: [
    { chave: "categoria", rotulo: "Categoria", largura: 260, minimo: 140 },
    { chave: "emprestimos", rotulo: "Voos de empréstimo", largura: 200, minimo: 110 },
    { chave: "valor", rotulo: "Valor", largura: 170, minimo: 120 },
    { chave: "percentual", rotulo: "%", largura: 90, minimo: 72 },
    { chave: "participacao", rotulo: "Participação", largura: 220, minimo: 140 },
  ],
  custosMensais: [
    { chave: "mes", rotulo: "Mês", largura: 150, minimo: 100 },
    { chave: "fixos", rotulo: "Fixos", largura: 140, minimo: 100 },
    { chave: "variaveis", rotulo: "Variáveis", largura: 140, minimo: 100 },
    { chave: "semNatureza", rotulo: "Sem natureza", largura: 150, minimo: 110 },
    { chave: "emprestimos", rotulo: "Voos de empréstimo", largura: 200, minimo: 110 },
    { chave: "total", rotulo: "Total", largura: 160, minimo: 120 },
  ],
  usoMensal: [
    { chave: "mes", rotulo: "Mês", largura: 150, minimo: 100 },
    { chave: "etapas", rotulo: "Etapas", largura: 110, minimo: 84 },
    { chave: "horasVoo", rotulo: "H. voo", largura: 120, minimo: 90 },
    { chave: "horasAtribuidas", rotulo: "H. totais atribuídas", largura: 180, minimo: 130 },
    { chave: "distancia", rotulo: "Distância (NM)", largura: 150, minimo: 110 },
    { chave: "diasVoo", rotulo: "Dias com voo", largura: 140, minimo: 100 },
    { chave: "custoHora", rotulo: "Custo/h", largura: 140, minimo: 100 },
  ],
  sensibilidade: [
    { chave: "horasVoadas", rotulo: "H. voadas", largura: 130, minimo: 96 },
    { chave: "custoFixoHora", rotulo: "Custo fixo/h", largura: 150, minimo: 110 },
    { chave: "custoVariavelHora", rotulo: "Custo variável/h", largura: 170, minimo: 120 },
    { chave: "custoExtraHora", rotulo: "Custo extra/h", largura: 160, minimo: 120 },
    { chave: "custoPorHora", rotulo: "Custo por hora", largura: 170, minimo: 120 },
    { chave: "custoMensal", rotulo: "Custo mensal estimado", largura: 210, minimo: 140 },
  ],
  diario: [
    { chave: "expandir", rotulo: "Detalhes", largura: 42, minimo: 36 },
    { chave: "data", rotulo: "Data", largura: 110, minimo: 96 },
    { chave: "aeronave", rotulo: "Aeronave", largura: 100, minimo: 80 },
    { chave: "etapa", rotulo: "Etapa", largura: 190, minimo: 140 },
    { chave: "partidaCorte", rotulo: "Partida/corte Z", largura: 135, minimo: 110 },
    { chave: "bloco", rotulo: "Bloco", largura: 90, minimo: 72 },
    { chave: "celula", rotulo: "TT célula", largura: 115, minimo: 90 },
    { chave: "combustivel", rotulo: "Comb. (L)", largura: 115, minimo: 90 },
    { chave: "pic", rotulo: "PIC", largura: 180, minimo: 130 },
  ],
  emprestimoCustos: [
    { chave: "competencia", rotulo: "Competência", largura: 140, minimo: 110 },
    { chave: "dataVoo", rotulo: "Data do voo", largura: 170, minimo: 120 },
    { chave: "reciboDespesa", rotulo: "Recibo / Despesa", largura: 220, minimo: 140 },
    { chave: "tomador", rotulo: "Tomador", largura: 180, minimo: 120 },
    { chave: "custo", rotulo: "Custo", largura: 140, minimo: 100 },
    { chave: "status", rotulo: "Status", largura: 140, minimo: 100 },
  ],
  emprestimoVoos: [
    { chave: "data", rotulo: "Data", largura: 120, minimo: 96 },
    { chave: "voo", rotulo: "Voo", largura: 120, minimo: 96 },
    { chave: "trechoLocal", rotulo: "Trecho / Local", largura: 220, minimo: 140 },
    { chave: "tomador", rotulo: "Tomador", largura: 180, minimo: 120 },
    { chave: "emprestador", rotulo: "Emprestador", largura: 180, minimo: 120 },
    { chave: "litros", rotulo: "Litros", largura: 120, minimo: 96 },
    { chave: "valor", rotulo: "Valor", largura: 140, minimo: 100 },
    { chave: "status", rotulo: "Status", largura: 160, minimo: 110 },
  ],
} as const;
type TabelaExcelId = keyof typeof COLUNAS_EXCEL;

function iconeCategoriaViagem(nome: string): ReactNode {
  const categoria = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleUpperCase("pt-BR");
  if (categoria.includes("HOSPED") || categoria.includes("HOTEL")) return <BedDouble aria-hidden />;
  if (categoria.includes("ALIMENT") || categoria.includes("REFEIC")) return <Utensils aria-hidden />;
  if (categoria.includes("COMBUST") || categoria.includes("ABASTEC")) return <Fuel aria-hidden />;
  if (categoria.includes("TRANSPORT") || categoria.includes("TAXI")) return <BusFront aria-hidden />;
  return <ReceiptText aria-hidden />;
}

function TooltipValorIsolado({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ value?: unknown }>;
}) {
  if (!active || !payload?.length) return null;
  const valor = Number(payload[0].value);
  if (!Number.isFinite(valor)) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-semibold text-popover-foreground shadow-md">
      {money(valor)}
    </div>
  );
}

export function FechamentoBalancoReferencia({
  dashboard,
  baseAeronave,
  carregando,
  erro,
  cotistas,
  fornecedores,
  mesesSelecionados,
  cotistaId,
  filtrosAbas,
  permiteBaixaShare = false,
  permiteEditarLancamentos = false,
  aoAtualizar,
}: Props) {
  const { anchor: anchorBackTop, viewport: viewportBackTop } = useScrollViewport();
  const [aba, setAba] = useState<Aba>("balanco");
  const [horasProjetadas, setHorasProjetadas] = useState(10);
  const [fatorFixo, setFatorFixo] = useState(1);
  const [tipoData, setTipoData] = useState<TipoData>("emissao");
  const [categoria, setCategoria] = useState("");
  const [pagador, setPagador] = useState("");
  const [valorMinimo, setValorMinimo] = useState("");
  const [valorMaximo, setValorMaximo] = useState("");
  const [filtroDoc, setFiltroDoc] = useState("");
  const [filtroDescricao, setFiltroDescricao] = useState("");
  const [filtroFavorecido, setFiltroFavorecido] = useState("");
  const [filtroTipoRateio, setFiltroTipoRateio] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("");
  const [lancamentosExpandidos, setLancamentosExpandidos] = useState<Set<string>>(() => new Set());
  const [alvoBaixa, setAlvoBaixa] = useState<LancamentoDoBalanco | null>(null);
  const [alvoEdicao, setAlvoEdicao] = useState<EdicaoFechamento | null>(null);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [subMes, setSubMes] = useState<"custos" | "uso">("custos");
  const [subAbaPeriodoVoo, setSubAbaPeriodoVoo] = useState("resumo-voo");
  const [subAbaDiario, setSubAbaDiario] = useState<"voos" | "emprestimos">("voos");
  const [mesSemNaturezaAberto, setMesSemNaturezaAberto] = useState<string | null>(null);
  const [vooEmprestimoSelecionado, setVooEmprestimoSelecionado] = useState<Record<string, unknown> | null>(null);
  const [relatorioGeral, setRelatorioGeral] = useState<RelatorioGeralCotista | null>(null);
  const [dialogoPdfAberto, setDialogoPdfAberto] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [arquivoPdf, setArquivoPdf] = useState<ArquivoBalancoPdf | null>(null);
  const [participantesPdfSelecionados, setParticipantesPdfSelecionados] = useState<string[]>([]);
  const [lancamentosDiario, setLancamentosDiario] = useState<DiarioLancamento[]>([]);
  const [matriculaDiario, setMatriculaDiario] = useState("");
  const [carregandoDiario, setCarregandoDiario] = useState(false);
  const [erroDiario, setErroDiario] = useState<string | null>(null);
  const [voosDiarioExpandidos, setVoosDiarioExpandidos] = useState<Set<string>>(() => new Set());

  const [larguras, setLarguras] = useState<Record<string, number>>({});
  const [buscaLancamentos, setBuscaLancamentos] = useState("");
  const [filtrosLancamentosAbertos, setFiltrosLancamentosAbertos] = useState(false);
  const [colunasLancamentosOcultas, setColunasLancamentosOcultas] = useState<string[]>([]);
  const [menuColunasLancamentosAberto, setMenuColunasLancamentosAberto] = useState(false);
  const [arrastandoLancamentos, setArrastandoLancamentos] = useState(false);
  const { zoom: zoomLancamentos, alterar: alterarZoomLancamentos, definir: definirZoomLancamentos } = useZoomTabela("balanco-cotista-centro-custo-zoom");
  const scrollLancamentosRef = useRef<HTMLDivElement>(null);
  const limparGestoLancamentosRef = useRef<(() => void) | null>(null);
  const bloquearCliqueLancamentosRef = useRef(false);
  const [ordenacaoLancamentos, setOrdenacaoLancamentos] = useState<{
    chave: string;
    direcao: "asc" | "desc";
  } | null>(null);

  const d = dashboard as DashboardBalanco | null;
  const anoRelatorio = Number(mesesSelecionados[0]?.slice(0, 4));
  const aeronaveIdRelatorio = d?.balanco_operacional?.aeronaveId ?? "";
  useEffect(() => {
    let ativo = true;
    if (!aeronaveIdRelatorio || !Number.isInteger(anoRelatorio) || anoRelatorio < 2000) {
      setRelatorioGeral(null);
      return () => { ativo = false; };
    }
    void buscarRelatorioGeralCotista(aeronaveIdRelatorio, anoRelatorio)
      .then((resultado) => { if (ativo) setRelatorioGeral(resultado); })
      .catch(() => { if (ativo) setRelatorioGeral(null); });
    return () => { ativo = false; };
  }, [aeronaveIdRelatorio, anoRelatorio]);
  const b = useMemo(
    () => (d ? montarBalanco(d, cotistas, mesesSelecionados) : null),
    [d, cotistas, mesesSelecionados],
  );
  const mesesDoBalanco = b?.meses;
  useEffect(() => {
    if (aba !== "diario" || subAbaDiario !== "voos") return;
    if (!aeronaveIdRelatorio) {
      setLancamentosDiario([]);
      setMatriculaDiario("");
      setCarregandoDiario(false);
      setErroDiario("Não foi possível identificar a aeronave deste balanço.");
      return;
    }
    if (!mesesDoBalanco?.length) {
      setLancamentosDiario([]);
      setMatriculaDiario("");
      setCarregandoDiario(false);
      setErroDiario(null);
      return;
    }

    let ativo = true;
    setCarregandoDiario(true);
    setErroDiario(null);
    Promise.all(mesesDoBalanco.map((competencia) => {
      const [ano, mes] = competencia.split("-").map(Number);
      return buscarDetalhesDiario(aeronaveIdRelatorio, ano, mes);
    }))
      .then((respostas) => {
        if (!ativo) return;
        setLancamentosDiario(respostas.flatMap((resposta) => resposta.lancamentos || []));
        setMatriculaDiario(respostas.find((resposta) => resposta.aeronave?.matricula_registro)?.aeronave.matricula_registro || "");
        setVoosDiarioExpandidos(new Set());
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        setLancamentosDiario([]);
        setMatriculaDiario("");
        setErroDiario(userFacingMessage(falha, "Não foi possível carregar os detalhes do diário de bordo."));
      })
      .finally(() => {
        if (ativo) setCarregandoDiario(false);
      });
    return () => {
      ativo = false;
    };
  }, [aba, subAbaDiario, aeronaveIdRelatorio, mesesDoBalanco]);
  const mesesAcerto = b?.meses ?? mesesSelecionados;
  const acerto = useMemo(
    () => calcularAcertoContasCotistas(d?.balanco_fontes, mesesAcerto),
    [d?.balanco_fontes, mesesAcerto],
  );

  const cadastroCotista = cotistaId ? cotistas.find((item) => item.id === cotistaId) : undefined;
  const participante = b
    ? participanteDoCotista(b, cadastroCotista, cotistas) ??
      b.participantes.find((item) => item.id === cotistaId)
    : undefined;
  const total = participante?.custo ?? b?.total;
  const meses = participante?.mensal ?? b?.mensais ?? [];
  const totalHoras = participante ? participante.horas : b?.totalHoras ?? null;
  const competencias = b?.meses ?? [];
  const anoCompleto = competencias.length === 12 && competencias.every((mes, i) => mes === `${competencias[0].slice(0, 4)}-${String(i + 1).padStart(2, "0")}`);
  const periodo = anoCompleto ? `Ano inteiro · ${competencias[0].slice(0, 4)}` : competencias.length > 3
    ? `${competencias.length} meses selecionados`
    : competencias.map(rotuloMesCotista).join(" · ");
  const lancamentos = (d?.lancamentos ?? [])
    .filter(
      (item) =>
        b?.meses.includes((item.dataEmissao || item.data).slice(0, 7)) &&
        norm(item.fluxo) === "SAIDA" &&
        !["CANCELADO", "CANCELADA"].includes(norm(item.status)) &&
        (!cadastroCotista || Boolean(rateioDoCotista(item, cadastroCotista, cotistas))),
    )
    .slice()
    .sort(
      (a, z) =>
        compararDocumentos(numeroDocLancamento(a), numeroDocLancamento(z)) ||
        (a.dataEmissao || a.data).localeCompare(z.dataEmissao || z.data),
    );

  const categorias = [...new Set(lancamentos.map((item) => item.categoria || "Sem categoria"))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const pagadores = [...new Set(lancamentos.flatMap((item) => pagadoresDoLancamento(item, cotistas)))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const favorecidoDoLancamento = (item: LancamentoDoBalanco) => nomeFornecedorLancamento(item, fornecedores) || "Não informado";
  const favorecidos = [...new Set(lancamentos.map((item) => favorecidoDoLancamento(item)))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const tiposRateio = [...new Set(lancamentos.map((item) => tipoRateioLancamento(item)))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const situacoes = [...new Set(lancamentos.map((item) => statusPagamentoCotista(item).rotulo))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const minimoCentavos = valorMinimo === "" ? -Infinity : Math.round(Number(valorMinimo) * 100);
  const maximoCentavos = valorMaximo === "" ? Infinity : Math.round(Number(valorMaximo) * 100);

  const lancamentosFiltrados = lancamentos.filter((origem) => {
    const valorTotal = origem.valorTotalCentavos ?? origem.valorCentavos;
    const pagoPor = pagadoresDoLancamento(origem, cotistas);
    const termo = norm(buscaLancamentos.trim());
    const textoBusca = norm([
      numeroDocLancamento(origem),
      origem.descricao,
      nomeFornecedorLancamento(origem, fornecedores),
      origem.categoria,
      tipoRateioLancamento(origem),
      nomePagadoresDoLancamento(origem, cotistas),
      origem.status,
    ].filter(Boolean).join(" "));
    return (!termo || textoBusca.includes(termo)) &&
      (!categoria || (origem.categoria || "Sem categoria") === categoria) &&
      (!pagador || (pagador === "__sem_pagador__" ? !pagoPor.length : pagoPor.includes(pagador))) &&
      (!filtroDoc || norm(numeroDocLancamento(origem) || "").includes(norm(filtroDoc.trim()))) &&
      (!filtroDescricao || norm(origem.descricao || "").includes(norm(filtroDescricao.trim()))) &&
      (!filtroFavorecido || favorecidoDoLancamento(origem) === filtroFavorecido) &&
      (!filtroTipoRateio || tipoRateioLancamento(origem) === filtroTipoRateio) &&
      (!filtroSituacao || statusPagamentoCotista(origem).rotulo === filtroSituacao) &&
      valorTotal >= minimoCentavos && valorTotal <= maximoCentavos;
  });

  // No financeiro cotista, somente saídas vinculadas ao caixa Cliente são baixáveis.
  const pagamentoDiretoAberto = (item: LancamentoDoBalanco) => podeDarBaixaRegra(item, "FINANCEIRO_COTISTA");
  const podeEditarLancamento = (item: LancamentoDoBalanco) =>
    permiteEditarLancamentos &&
    !item.id.startsWith("emprestimo:") &&
    ["lancamentos", "rateio_despesas", "rateio_hold"].includes(norm(item.tipo).toLowerCase());
  const abrirEdicaoLancamento = (item: LancamentoDoBalanco) => {
    if (!podeEditarLancamento(item)) return;
    setAlvoEdicao({
      item,
      dataEmissao: (item.dataEmissao || item.data || "").slice(0, 10),
      dataVencimento: (item.prazo || "").slice(0, 10),
      descricao: item.descricao || "",
      valor: ((item.valorTotalCentavos ?? item.valorCentavos ?? 0) / 100).toFixed(2).replace(".", ","),
      observacoes: item.observacoes || "",
    });
  };
  const salvarEdicaoLancamento = async () => {
    if (!alvoEdicao || salvandoEdicao) return;
    if (!podeEditarLancamento(alvoEdicao.item)) {
      toast.error("Este registro não pode ser editado neste fechamento.");
      setAlvoEdicao(null);
      return;
    }
    const tipoOrigem = norm(alvoEdicao.item.tipo).toLowerCase();
    const valorCentavos = tryParseReaisToCentavos(alvoEdicao.valor);
    if (!alvoEdicao.descricao.trim()) {
      toast.error("Informe a descrição do lançamento.");
      return;
    }
    if (tipoOrigem === "lancamentos" && (valorCentavos === null || !Number.isInteger(valorCentavos) || valorCentavos <= 0)) {
      toast.error("Informe um valor total válido.");
      return;
    }
    setSalvandoEdicao(true);
    try {
      await editarLancamento(alvoEdicao.item.id, {
        data: alvoEdicao.dataEmissao || null,
        data_emissao: alvoEdicao.dataEmissao || null,
        data_vencimento: alvoEdicao.dataVencimento || null,
        descricao: alvoEdicao.descricao.trim(),
        observacoes: alvoEdicao.observacoes || null,
        ...(tipoOrigem === "lancamentos" && valorCentavos !== null ? { valor_centavos: valorCentavos } : {}),
      });
      setAlvoEdicao(null);
      await aoAtualizar?.();
      toast.success("Lançamento atualizado.");
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível editar o lançamento."));
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const projecao =
    total && b ? projetarCustos(total, totalHoras, b.meses.length, horasProjetadas, fatorFixo) : null;
  const cotistasDisponiveisPdf = b?.participantes.filter((item) => !cotistaId || item.id === participante?.id) ?? [];
  const cotistasTodosSelecionadosPdf = cotistasDisponiveisPdf.length > 0 &&
    cotistasDisponiveisPdf.every((item) => participantesPdfSelecionados.includes(item.id));
  const abrirConfiguracaoPdf = () => {
    if (!b) {
      toast.error("O balanço ainda não está disponível para gerar o PDF.");
      return;
    }
    setParticipantesPdfSelecionados(cotistasDisponiveisPdf.map((item) => item.id));
    setArquivoPdf(null);
    setDialogoPdfAberto(true);
  };
  const gerarPdfFechamento = async () => {
    if (!b || !d) {
      toast.error("O balanço ainda não está disponível para gerar o PDF.");
      return;
    }
    const participantesDoRelatorio = b.participantes.filter((item) =>
      participantesPdfSelecionados.includes(item.id) &&
      (!cotistaId || item.id === participante?.id),
    );
    if (!participantesDoRelatorio.length) {
      toast.error("Selecione ao menos um cotista para incluir no PDF.");
      return;
    }

    setGerandoPdf(true);
    try {
      const aeronavePdf = matriculaDiario ||
        b.aeronave;
      const documento = await pdf(
        <BalancoClientePdf
          balanco={b}
          dashboard={d}
          participantes={participantesDoRelatorio}
          aeronave={aeronavePdf}
          baseAeronave={baseAeronave}
          cotistas={cotistas}
          fornecedores={fornecedores}
          horasProjetadas={horasProjetadas}
          fatorFixo={fatorFixo}
          consolidado
          resultadoAcerto={acerto}
          relatorioGeral={relatorioGeral}
        />,
      ).toBlob();
      const identificador = aeronavePdf.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "aeronave";
      const periodoPdf = b.meses.length ? `${b.meses[0]}-${b.meses[b.meses.length - 1]}` : "periodo";
      setArquivoPdf({ blob: documento, nome: `balanco-${identificador}-${periodoPdf}.pdf` });
      toast.success("PDF gerado. Confira a prévia e exporte o arquivo.");
    } catch (falha) {
      toast.error(userFacingMessage(falha, "Não foi possível gerar o PDF do balanço."));
    } finally {
      setGerandoPdf(false);
    }
  };

  const voosDoParticipante = participante?.voos ?? [];
  const voosOperacionais = participante
    ? voosDoCotistaComFallback(
        voosDoParticipante,
        b?.voos ?? [],
        {
          clienteId: cadastroCotista?.cliente_id ?? null,
          socioId: cadastroCotista?.socio_id ?? null,
        },
        b?.meses ?? [],
      )
    : cotistaId
      ? []
      : (b?.voos ?? []).filter((voo) => b?.meses.includes(String(voo.data ?? "").slice(0, 7)));

  const voos = voosOperacionais
    .slice()
    .sort((a, z) => a.data.localeCompare(z.data) || (a.numeroSequencial ?? 0) - (z.numeroSequencial ?? 0));
  const lancamentosDiarioIndexados = useMemo(() => {
    const porId = new Map<string, DiarioLancamento>();
    const porDataSequencial = new Map<string, DiarioLancamento>();
    lancamentosDiario.forEach((lancamento) => {
      porId.set(lancamento.id, lancamento);
      porDataSequencial.set(`${lancamento.data_registro.slice(0, 10)}:${lancamento.numero_sequencial}`, lancamento);
    });
    return { porId, porDataSequencial };
  }, [lancamentosDiario]);
  const detalheDiarioDoVoo = (voo: VooBalanco) =>
    lancamentosDiarioIndexados.porId.get(voo.id) ??
    (voo.numeroSequencial == null
      ? undefined
      : lancamentosDiarioIndexados.porDataSequencial.get(`${voo.data.slice(0, 10)}:${voo.numeroSequencial}`));
  const matriculaDiarioExibida = matriculaDiario ||
    b?.aeronave ||
    "—";
  const voosParaCuriosidades = voos;
  const diarioDisponivel = Boolean(b?.fonteVoos || voosOperacionais.length);

  const custosEmprestimo = (dashboard?.custos_voos_emprestimo ?? []).filter(c=>b?.meses.includes(c.competencia.slice(0,7)));
  const emprestimosAeronave = (dashboard?.emprestimos_aeronave ?? [])
    .filter((voo) => b?.meses.includes(String(voo.data ?? "").slice(0, 7)))
    .filter((voo) => {
      if (!cotistaId) return true;
      if (!cadastroCotista) return false;
      const clienteTomador =
        Boolean(cadastroCotista.cliente_id) &&
        voo.tomador_cliente_id === cadastroCotista.cliente_id;
      const socioTomador =
        Boolean(cadastroCotista.socio_id) &&
        voo.tomador_socio_id === cadastroCotista.socio_id;
      return clienteTomador || socioTomador;
    })
    .sort((a, z) => (a.data ?? "").localeCompare(z.data ?? "") || a.id.localeCompare(z.id));

  const linhasSemNatureza = useMemo(() => {
    const idsAtribuidos = participante ? new Set(participante.lancamentos.map((item) => item.id)) : null;
    return (d?.lancamentos ?? [])
      .filter((item) => {
        const competencia = (item.dataEmissao || item.data || "").slice(0, 7);
        return competencia === mesSemNaturezaAberto &&
          norm(item.fluxo) === "SAIDA" &&
          !["CANCELADO", "CANCELADA"].includes(norm(item.status)) &&
          !item.vooEmprestimo &&
          classificarNaturezaCusto(obj(item)) === "naoClassificados" &&
          (!idsAtribuidos || idsAtribuidos.has(String(item.id)));
      })
      .map((item) => {
        const linha = participante?.lancamentos.find((origem) => origem.id === String(item.id));
        return { item, valor: linha?.suaParteCentavos ?? item.valorTotalCentavos ?? item.valorCentavos ?? 0 };
      });
  }, [d?.lancamentos, mesSemNaturezaAberto, participante]);

  if (carregando && !d)
    return (
      <div className="min-w-0 max-w-full space-y-4 print:space-y-2" role="status">
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Carregando fechamento…</div>
      </div>
    );
  if (erro)
    return (
      <TransientNotice status="error"><div className="min-w-0 max-w-full space-y-4 print:space-y-2" role="alert">
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Não foi possível carregar o balanço: {erro}</div>
      </div></TransientNotice>
    );
  if (!d || !b || !total || !b.meses.length)
    return (
      <div className="min-w-0 max-w-full space-y-4 print:space-y-2 print:shadow-none">
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Selecione a aeronave e os meses do fechamento.</div>
      </div>
    );
  if (d.balanco_escopo && d.balanco_escopo !== "aeronave")
    return (
      <div className="min-w-0 max-w-full space-y-4 print:space-y-2">
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">O fechamento precisa dos dados consolidados da aeronave.</div>
      </div>
    );

  const indicadoresDespesas = calcularIndicadoresViagemCombustivel(
    participante ? participante.lancamentos : b.participantes.flatMap((item) => item.lancamentos),
  );
  const mediasViagem = calcularMediasCategoriasViagem(participante ? participante.relatoriosViagem : cotistaId ? [] : b.relatoriosViagem);
  const custoPorCategoria = b.categorias
    .map((item) => ({
      nome: item.nome,
      valor: participante ? (item.cotistas.get(participante.id) ?? 0) : item.total,
      emprestimo: participante ? 0 : item.emprestimo,
    }))
    .filter((item) => item.valor > 0)
    .sort((a, z) => z.valor - a.valor);

  const dadosGraficoProjecao = MESES_PROJECAO.map((horasNoMes) => ({
    horas: horasNoMes,
    custoHora: projetarCustos(total, totalHoras, b.meses.length, horasNoMes, fatorFixo)?.custoHora ?? 0,
  }));

  const larguraDaColuna = (chave: string, padrao: number) => larguras[chave] ?? padrao;
  const larguraColunaExcel = (tabela: TabelaExcelId, coluna: (typeof COLUNAS_EXCEL)[TabelaExcelId][number]) =>
    larguraDaColuna(`excel:${tabela}:${coluna.chave}`, coluna.largura);
  const larguraTabelaExcel = (tabela: TabelaExcelId, chavesVisiveis?: readonly string[]) =>
    COLUNAS_EXCEL[tabela]
      .filter((coluna) => !chavesVisiveis || chavesVisiveis.includes(coluna.chave))
      .reduce((soma, coluna) => soma + larguraColunaExcel(tabela, coluna), 0);
  const limitarLarguraExcel = (valor: number, minimo: number) =>
    Math.min(LARGURA_MAXIMA_COLUNA_EXCEL, Math.max(Math.max(LARGURA_MINIMA_COLUNA_EXCEL, minimo), Math.round(valor)));
  const colunaLancamentosVisivel = (chave: string) => !colunasLancamentosOcultas.includes(chave);
  const colunasLancamentosDisponiveis = [
    { chave: "data", rotulo: "Data" },
    { chave: "doc", rotulo: "Doc" },
    { chave: "descricao", rotulo: "Descrição" },
    { chave: "favorecido", rotulo: "Favorecido" },
    { chave: "categoria", rotulo: "Categoria" },
    { chave: "tipoRateio", rotulo: "Tipo Rateio" },
    { chave: "valorTotal", rotulo: "Valor total" },
    { chave: "pagoPor", rotulo: "Pago por" },
    { chave: "situacao", rotulo: "Situação" },
    ...cotistas.map((cotista) => ({ chave: `cotista:${cotista.id}`, rotulo: cotista.nome })),
  ];
  const todasLancamentosExpandidas = lancamentosFiltrados.length > 0 &&
    lancamentosFiltrados.every((item) => lancamentosExpandidos.has(item.id));
  const alternarTodasLancamentosExpandidas = () => setLancamentosExpandidos((atuais) => {
    const proximos = new Set(atuais);
    if (todasLancamentosExpandidas) lancamentosFiltrados.forEach((item) => proximos.delete(item.id));
    else lancamentosFiltrados.forEach((item) => proximos.add(item.id));
    return proximos;
  });
  const restaurarTabelaLancamentos = () => {
    setLarguras({});
    setColunasLancamentosOcultas([]);
    setMenuColunasLancamentosAberto(false);
  };

  const larguraTabelaLancamentos =
    Object.entries(COLUNAS_LANCAMENTOS).filter(([id]) => colunaLancamentosVisivel(id)).reduce(
      (soma, [id, coluna]) => soma + larguraDaColuna(id, coluna.largura),
      0,
    ) +
    cotistas.filter((cotista) => colunaLancamentosVisivel(`cotista:${cotista.id}`)).reduce(
      (soma, cotista) => soma + larguraDaColuna(`cotista:${cotista.id}`, COLUNA_COTISTA.largura),
      0,
    );

  const valorParaOrdenacaoLancamento = (
    origem: (typeof lancamentos)[number],
    chave: string,
  ): string | number => {
    if (chave.startsWith("cotista:")) {
      const cotista = cotistas.find((item) => `cotista:${item.id}` === chave);
      if (!cotista) return 0;
      return rateioDoCotista(origem, cotista, cotistas)?.valorCentavos ?? 0;
    }
    switch (chave) {
      case "data":
        return dataDoLancamento(origem, tipoData)?.slice(0, 10) ?? "";
      case "doc":
        return numeroDocLancamento(origem) || "";
      case "descricao":
        return origem.descricao || "";
      case "favorecido":
        return nomeFornecedorLancamento(origem, fornecedores);
      case "categoria":
        return origem.categoria || "Sem categoria";
      case "tipoRateio":
        return tipoRateioLancamento(origem);
      case "valorTotal":
        return origem.valorTotalCentavos ?? origem.valorCentavos;
      case "pagoPor":
        return nomePagadoresDoLancamento(origem, cotistas);
      case "situacao":
        return statusPagamentoCotista(origem).rotulo;
      default:
        return "";
    }
  };

  const lancamentosExibidos = ordenacaoLancamentos
    ? [...lancamentosFiltrados].sort((a, z) => {
        const esquerda = valorParaOrdenacaoLancamento(a, ordenacaoLancamentos.chave);
        const direita = valorParaOrdenacaoLancamento(z, ordenacaoLancamentos.chave);
        if (ordenacaoLancamentos.chave === "data" && Boolean(esquerda) !== Boolean(direita)) return esquerda ? -1 : 1;
        const comparacao =
          typeof esquerda === "number" && typeof direita === "number"
            ? esquerda - direita
            : String(esquerda).localeCompare(String(direita), "pt-BR", {
                numeric: true,
                sensitivity: "base",
              });
        return ordenacaoLancamentos.direcao === "asc" ? comparacao : -comparacao;
      })
    : lancamentosFiltrados;
  const totalListadoLancamentos = lancamentosExibidos.reduce(
    (total, lancamento) => total + Number(lancamento.valorTotalCentavos ?? lancamento.valorCentavos ?? 0),
    0,
  );

  const iniciarRedimensionamentoLancamento = (
    chave: string,
    minimo: number,
    evento: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    if (!evento.isPrimary || evento.button !== 0) return;
    evento.preventDefault();
    evento.stopPropagation();
    limparGestoLancamentosRef.current?.();
    const inicioX = evento.clientX;
    const larguraInicial =
      evento.currentTarget.parentElement?.getBoundingClientRect().width ?? minimo;
    const cursorAnterior = document.body.style.cursor;
    const selecaoAnterior = document.body.style.userSelect;
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== evento.pointerId) return;
      setLarguras((atual) => ({
        ...atual,
        [chave]: limitarLarguraExcel(larguraInicial + e.clientX - inicioX, minimo),
      }));
    };
    const soltar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      window.removeEventListener("blur", soltar);
      document.body.style.cursor = cursorAnterior;
      document.body.style.userSelect = selecaoAnterior;
      limparGestoLancamentosRef.current = null;
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    limparGestoLancamentosRef.current = soltar;
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    window.addEventListener("blur", soltar);
  };

  const iniciarArrasteLancamentos = (evento: ReactPointerEvent<HTMLDivElement>) => {
    bloquearCliqueLancamentosRef.current = false;
    const viewport = scrollLancamentosRef.current;
    if (
      !viewport ||
      evento.pointerType !== "mouse" ||
      evento.button !== 0 ||
      (evento.target as HTMLElement).closest(
        "button,a,input,select,textarea,label,[role=checkbox],[role=separator],[role=menuitem]",
      )
    ) {
      return;
    }
    limparGestoLancamentosRef.current?.();
    const inicioX = evento.clientX;
    const inicioScroll = viewport.scrollLeft;
    const selecaoAnterior = document.body.style.userSelect;
    let moveu = false;
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== evento.pointerId) return;
      const delta = e.clientX - inicioX;
      if (!moveu && Math.abs(delta) < 5) return;
      moveu = true;
      bloquearCliqueLancamentosRef.current = true;
      setArrastandoLancamentos(true);
      document.body.style.userSelect = "none";
      e.preventDefault();
      viewport.scrollLeft = inicioScroll - delta;
    };
    const soltar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      window.removeEventListener("blur", soltar);
      document.body.style.userSelect = selecaoAnterior;
      setArrastandoLancamentos(false);
      window.setTimeout(() => {
        bloquearCliqueLancamentosRef.current = false;
      }, 0);
      limparGestoLancamentosRef.current = null;
    };
    limparGestoLancamentosRef.current = soltar;
    window.addEventListener("pointermove", mover, { passive: false });
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    window.addEventListener("blur", soltar);
  };

  const alternarOrdenacaoLancamento = (chave: string) =>
    setOrdenacaoLancamentos((atual) => {
      if (atual?.chave !== chave) return { chave, direcao: "asc" };
      return atual.direcao === "asc" ? { chave, direcao: "desc" } : null;
    });

  const renderizarOrdenacao = (chave: string, rotulo: string, subtitulo?: string, filtro?: ReactNode) => {
    const direcao = ordenacaoLancamentos?.chave === chave ? ordenacaoLancamentos.direcao : null;
    const Icone = direcao === "asc" ? ChevronUp : direcao === "desc" ? ChevronDown : ChevronsUpDown;
    return (
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-foreground hover:text-primary"
          data-active={direcao !== null}
          title={`Ordenar por ${rotulo}`}
          onClick={() => alternarOrdenacaoLancamento(chave)}
        >
          <span className="flex min-w-0 flex-col">
            <span>{rotulo}</span>
            {subtitulo && <small>{subtitulo}</small>}
          </span>
          <Icone size={12} className="shrink-0" aria-hidden="true" />
        </button>
        {filtro}
      </div>
    );
  };

  const renderizarRedimensionador = (chave: string, coluna: { largura: number; minimo: number }) => (
    <span
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={`Redimensionar coluna ${chave}`}
      aria-valuemin={Math.max(LARGURA_MINIMA_COLUNA_EXCEL, coluna.minimo)}
      aria-valuemax={LARGURA_MAXIMA_COLUNA_EXCEL}
      aria-valuenow={Math.round(larguraDaColuna(chave, coluna.largura))}
      aria-valuetext={`${Math.round(larguraDaColuna(chave, coluna.largura))} pixels. Use as setas para ajustar, Home para o mínimo e duplo clique para restaurar.`}
      title="Arraste para redimensionar · duplo clique restaura"
      className="fb-column-resizer absolute right-0 top-0 z-20 h-full w-2.5 cursor-col-resize touch-none select-none outline-none"
      onPointerDown={(evento) => iniciarRedimensionamentoLancamento(chave, coluna.minimo, evento)}
      onKeyDown={(evento) => ajustarLarguraPorTeclado(chave, coluna, evento)}
      onDoubleClick={() => setLarguras((atual) => ({ ...atual, [chave]: coluna.largura }))}
    />
  );

  const ajustarLarguraPorTeclado = (
    chaveCompleta: string,
    coluna: { largura: number; minimo: number },
    evento: ReactKeyboardEvent<HTMLSpanElement>,
  ) => {
    const atual = larguraDaColuna(chaveCompleta, coluna.largura);
    let proxima: number | null = null;
    if (evento.key === "ArrowLeft") proxima = atual - (evento.shiftKey ? 24 : 8);
    else if (evento.key === "ArrowRight") proxima = atual + (evento.shiftKey ? 24 : 8);
    else if (evento.key === "Home") proxima = Math.max(LARGURA_MINIMA_COLUNA_EXCEL, coluna.minimo);
    else if (evento.key === "End") proxima = LARGURA_MAXIMA_COLUNA_EXCEL;
    else if (evento.key === "Enter" || evento.key === " ") proxima = coluna.largura;
    if (proxima === null) return;
    evento.preventDefault();
    evento.stopPropagation();
    setLarguras((anterior) => ({ ...anterior, [chaveCompleta]: limitarLarguraExcel(proxima, coluna.minimo) }));
  };

  const renderizarRedimensionadorExcel = (
    tabela: TabelaExcelId,
    coluna: (typeof COLUNAS_EXCEL)[TabelaExcelId][number],
  ) => {
    const chaveCompleta = `excel:${tabela}:${coluna.chave}`;
    return (
      <span
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={`Redimensionar coluna ${coluna.rotulo}`}
        aria-valuemin={Math.max(LARGURA_MINIMA_COLUNA_EXCEL, coluna.minimo)}
        aria-valuemax={LARGURA_MAXIMA_COLUNA_EXCEL}
        aria-valuenow={Math.round(larguraColunaExcel(tabela, coluna))}
        aria-valuetext={`${Math.round(larguraColunaExcel(tabela, coluna))} pixels. Use as setas para ajustar, Home para o mínimo e duplo clique para restaurar.`}
        title="Arraste para redimensionar · duplo clique restaura"
        className="fb-column-resizer absolute right-0 top-0 z-20 h-full w-2.5 cursor-col-resize touch-none select-none outline-none"
        onPointerDown={(evento) => iniciarRedimensionamentoLancamento(chaveCompleta, coluna.minimo, evento)}
        onKeyDown={(evento) => ajustarLarguraPorTeclado(chaveCompleta, coluna, evento)}
        onDoubleClick={() => setLarguras((atual) => ({ ...atual, [chaveCompleta]: coluna.largura }))}
      />
    );
  };

  const renderizarColgroupExcel = (tabela: TabelaExcelId, chavesVisiveis?: readonly string[]) => (
    <colgroup>
      {COLUNAS_EXCEL[tabela]
        .filter((coluna) => !chavesVisiveis || chavesVisiveis.includes(coluna.chave))
        .map((coluna) => (
          <col key={coluna.chave} style={{ width: larguraColunaExcel(tabela, coluna) }} />
        ))}
    </colgroup>
  );

  const alternarDetalhes = (id: string) => setLancamentosExpandidos((atuais) => {
    const proximos = new Set(atuais);
    if (proximos.has(id)) proximos.delete(id);
    else proximos.add(id);
    return proximos;
  });

  return (
    <div className="min-w-0 max-w-full space-y-4 print:space-y-2">
      <header className="fb-page-header" data-secao={aba}>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 print:hidden">
          {filtrosAbas}
        </div>
        <Button
          type="button"
          variant="outline"
          className="fb-commandbar flex shrink-0 flex-wrap items-stretch justify-end ml-auto mt-2 mb-2 gap-2"
          onClick={abrirConfiguracaoPdf}
          disabled={!b}
        >
          <FileDown size={14} />
          Gerar PDF
        </Button>
        <span className="fb-commandbar" aria-hidden="true" />
      </header>
      {b.voosSemVinculo.length > 0 && (
        <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200" role="status">
          <strong>Atenção:</strong> {b.voosSemVinculo.length} voo(s) sem titular identificado entram
          no total da aeronave, mas precisam de vínculo no diário para compor as horas individuais.
        </p>
      )}

      <div className="overflow-x-auto pb-1 print:hidden" data-secao={aba}>
        <SlidingTabs
          className="w-max min-w-full"
          value={aba}
          onValueChange={(valor) => {
            const item = ABAS.find(({ id }) => id === valor);
            if (item) setAba(item.id);
          }}
        >
          <SlidingTabsList aria-label="Seções do fechamento" className="w-max min-w-full justify-start gap-1 rounded-xl border border-border bg-muted/40 p-1">
            {ABAS.map((item) => (
              <SlidingTabsTab
                key={item.id}
                value={item.id}
                id={`fb-tab-${item.id}`}
                aria-controls={`fb-panel-${item.id}`}
              >
                {item.nome}
              </SlidingTabsTab>
            ))}
          </SlidingTabsList>
        </SlidingTabs>
      </div>

      {aba === "balanco" && (
        <section
          id="fb-panel-balanco"
          role="tabpanel"
          aria-labelledby="fb-tab-balanco"
          className="min-w-0 space-y-4"
        >
          <Tabs defaultValue="mensal" className="w-full max-w-5xl space-y-3">
            <TabsList className="grid h-auto w-full max-w-md grid-cols-2 rounded-xl border border-border bg-muted/40 p-1" aria-label="Detalhamento de custos">
              <TabsTrigger value="mensal" className="rounded-lg px-4 py-2 text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
                Detalhamento mensal
              </TabsTrigger>
              <TabsTrigger value="categoria" className="rounded-lg px-4 py-2 text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
                Por categoria
              </TabsTrigger>
            </TabsList>
            <TabsContent value="mensal" className="mt-0">
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-bold text-foreground">
                {subMes === "custos"
                  ? "Detalhamento mensal de custos"
                  : "Utilização e médias operacionais por mês"}
              </h2>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1" role="group" aria-label="Alternar visão mensal">
                <button
                  type="button"
                  aria-pressed={subMes === "custos"}
                  onClick={() => setSubMes("custos")}
                  className={cn("rounded-md px-3 py-1 text-xs font-medium transition-colors", subMes === "custos" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  Custos
                </button>
                <button
                  type="button"
                  aria-pressed={subMes === "uso"}
                  onClick={() => setSubMes("uso")}
                  className={cn("rounded-md px-3 py-1 text-xs font-medium transition-colors", subMes === "uso" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  Utilização
                </button>
              </div>
            </div>

            {subMes === "custos" ? (
              <>
              <div className="hidden overflow-x-auto px-1 xl:block">
                <table
                  className="fb-excel-table text-xs"
                  style={{ width: larguraTabelaExcel("custosMensais", participante ? ["mes", "fixos", "variaveis", "semNatureza", "total"] : undefined) }}
                >
                  {renderizarColgroupExcel("custosMensais", participante ? ["mes", "fixos", "variaveis", "semNatureza", "total"] : undefined)}
                  <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Mês{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[0])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Fixos{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[1])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Variáveis{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[2])}</th>
                                            <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Sem natureza{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[3])}</th>
                      {!participante && <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Voos de empréstimo{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[4])}</th>}
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Total{renderizarRedimensionadorExcel("custosMensais", COLUNAS_EXCEL.custosMensais[5])}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {meses.map((mes) => (
                      <tr key={mes.mes}>
                        <td className="font-medium capitalize">{mes.nome}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(mes.fixos-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.fixos??0)))}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(mes.variaveis-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.variaveis??0)))}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                          <button type="button" className="rounded px-1.5 py-0.5 text-right underline decoration-dotted underline-offset-4 hover:bg-muted" onClick={() => setMesSemNaturezaAberto(mes.mes)} aria-label={`Ver despesas sem natureza de ${mes.nome}`}>
                            {money(mes.naoClassificados-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.naoClassificados??0)))}
                          </button>
                        </td>
                        {!participante && <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.total??0)}</td>}
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                          <b>{money(mes.total)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border bg-muted/30 font-semibold">
                    <tr>
                      <td className="whitespace-nowrap px-4 py-2.5">Total do período</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(total.fixos-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.fixos,0)))}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(total.variaveis-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.variaveis,0)))}</td>
                                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(total.naoClassificados-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.naoClassificados,0)))}</td>
                      {!participante && <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(b.totalEmprestimos)}</td>}
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(total.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="divide-y divide-border/60 xl:hidden">
                {meses.map((mes) => {
                  const emprestimoMes = b.mensais.find((item) => item.mes === mes.mes)?.emprestimo;
                  const fixos = mes.fixos - (participante ? 0 : (emprestimoMes?.fixos ?? 0));
                  const variaveis = mes.variaveis - (participante ? 0 : (emprestimoMes?.variaveis ?? 0));
                  const semNatureza = mes.naoClassificados - (participante ? 0 : (emprestimoMes?.naoClassificados ?? 0));
                  return (
                    <article key={mes.mes} className="p-3">
                      <h3 className="text-xs font-bold capitalize">{mes.nome}</h3>
                      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                        <div><dt className="text-muted-foreground">Fixos</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(fixos)}</dd></div>
                        <div><dt className="text-muted-foreground">Variáveis</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(variaveis)}</dd></div>
                        <div>
                          <dt className="text-muted-foreground">Sem natureza</dt>
                          <dd className="mt-0.5">
                            <button type="button" className="rounded underline decoration-dotted underline-offset-4" onClick={() => setMesSemNaturezaAberto(mes.mes)} aria-label={`Ver despesas sem natureza de ${mes.nome}`}>
                              {money(semNatureza)}
                            </button>
                          </dd>
                        </div>
                        {!participante && <div><dt className="text-muted-foreground">Voos de empréstimo</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(emprestimoMes?.total ?? 0)}</dd></div>}
                        <div className="col-span-2 flex items-center justify-between border-t border-border/50 pt-2 font-semibold">
                          <dt>Total</dt><dd className="font-mono tabular-nums">{money(mes.total)}</dd>
                        </div>
                      </dl>
                    </article>
                  );
                })}
                <div className="bg-muted/20 p-3">
                  <h3 className="text-xs font-bold">Total do período</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                    <div><dt className="text-muted-foreground">Fixos</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(total.fixos - (participante ? 0 : b.mensais.reduce((soma, item) => soma + item.emprestimo.fixos, 0)))}</dd></div>
                    <div><dt className="text-muted-foreground">Variáveis</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(total.variaveis - (participante ? 0 : b.mensais.reduce((soma, item) => soma + item.emprestimo.variaveis, 0)))}</dd></div>
                    <div><dt className="text-muted-foreground">Sem natureza</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(total.naoClassificados - (participante ? 0 : b.mensais.reduce((soma, item) => soma + item.emprestimo.naoClassificados, 0)))}</dd></div>
                    {!participante && <div><dt className="text-muted-foreground">Voos de empréstimo</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(b.totalEmprestimos)}</dd></div>}
                    <div className="col-span-2 flex items-center justify-between border-t border-border/50 pt-2 font-bold">
                      <dt>Total</dt><dd className="font-mono tabular-nums">{money(total.total)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
              </>
            ) : (
              <>
              <div className="hidden overflow-x-auto xl:block">
                <table className="fb-excel-table text-xs" style={{ width: larguraTabelaExcel("usoMensal") }}>
                  {renderizarColgroupExcel("usoMensal")}
                  <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Mês{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[0])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Etapas{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[1])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">H. voo{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[2])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">H. totais atribuídas{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[3])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Distância (NM){renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[4])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Dias com voo{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[5])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo/h{renderizarRedimensionadorExcel("usoMensal", COLUNAS_EXCEL.usoMensal[6])}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {meses.map((mes) => (
                      <tr key={mes.mes}>
                        <td className="font-medium capitalize">{mes.nome}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{fmt(mes.voos, 0)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{horas(mes.horasVoo)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{horas(mes.horas)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{fmt(mes.distanciaNm)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{fmt(mes.diasVoo, 0)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(mes.custoHora)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-border/60 xl:hidden">
                {meses.map((mes) => (
                  <article key={mes.mes} className="p-3">
                    <h3 className="text-xs font-bold capitalize">{mes.nome}</h3>
                    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                      <div><dt className="text-muted-foreground">Etapas</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{fmt(mes.voos, 0)}</dd></div>
                      <div><dt className="text-muted-foreground">Horas de voo</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{horas(mes.horasVoo)}</dd></div>
                      <div><dt className="text-muted-foreground">Horas atribuídas</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{horas(mes.horas)}</dd></div>
                      <div><dt className="text-muted-foreground">Distância (NM)</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{fmt(mes.distanciaNm)}</dd></div>
                      <div><dt className="text-muted-foreground">Dias com voo</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{fmt(mes.diasVoo, 0)}</dd></div>
                      <div><dt className="text-muted-foreground">Custo/hora</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(mes.custoHora)}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
              </>
            )}
          </section>
            </TabsContent>
            <TabsContent value="categoria" className="mt-0">
              <Card>
                <CardHeader className="border-b border-border px-4 py-3.5 sm:px-5">
                  <CardTitle className="text-sm">Detalhamento por categoria</CardTitle>
                  <CardDescription className="text-xs">
                    Distribuição dos custos por categoria no período selecionado.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {custoPorCategoria.length ? (
                    <>
                    <div className="hidden overflow-x-auto xl:block">
                      <table
                        className="fb-excel-table text-xs"
                        style={{ width: larguraTabelaExcel("categoria", participante ? ["categoria", "valor", "percentual", "participacao"] : undefined) }}
                      >
                        {renderizarColgroupExcel("categoria", participante ? ["categoria", "valor", "percentual", "participacao"] : undefined)}
                        <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Categoria{renderizarRedimensionadorExcel("categoria", COLUNAS_EXCEL.categoria[0])}</th>
                            {!participante && <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Voos de empréstimo{renderizarRedimensionadorExcel("categoria", COLUNAS_EXCEL.categoria[1])}</th>}
                            <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{participante ? "Valor atribuído" : "Valor total"}{renderizarRedimensionadorExcel("categoria", COLUNAS_EXCEL.categoria[2])}</th>
                            <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">%{renderizarRedimensionadorExcel("categoria", COLUNAS_EXCEL.categoria[3])}</th>
                            <th scope="col" className="relative whitespace-nowrap px-4 py-2.5" aria-label="Participação">Participação{renderizarRedimensionadorExcel("categoria", COLUNAS_EXCEL.categoria[4])}</th>
                          </tr>
                        </thead>
                        <tbody className="font-mono tabular-nums">
                          {custoPorCategoria.map((item) => {
                            const pct = total.total ? (item.valor / total.total) * 100 : 0;
                            return (
                              <tr key={item.nome}>
                                <td className="whitespace-nowrap px-4 py-2.5">{item.nome}</td>
                                {!participante && <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(item.emprestimo)}</td>}
                                <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(item.valor)}</td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(pct, 1)}%</td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                    <i className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="border-t border-border bg-muted/30 font-semibold">
                          <tr>
                            <td className="whitespace-nowrap px-4 py-2.5">Total geral</td>
                            {!participante && <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(b.totalEmprestimos)}</td>}
                            <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(total.total)}</td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right">100%</td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <div className="divide-y divide-border/60 xl:hidden">
                      {custoPorCategoria.map((item) => {
                        const pct = total.total ? (item.valor / total.total) * 100 : 0;
                        return (
                          <article key={item.nome} className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="text-xs font-semibold">{item.nome}</h3>
                              <span className="shrink-0 font-mono text-xs font-bold tabular-nums">{fmt(pct, 1)}%</span>
                            </div>
                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                              {!participante && <div><dt className="text-muted-foreground">Voos de empréstimo</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(item.emprestimo)}</dd></div>}
                              <div><dt className="text-muted-foreground">{participante ? "Valor atribuído" : "Valor total"}</dt><dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(item.valor)}</dd></div>
                            </dl>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-label={`${fmt(pct, 1)}% do total`}>
                              <i className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
                            </div>
                          </article>
                        );
                      })}
                      <div className="flex items-center justify-between bg-muted/20 p-3 text-xs font-bold">
                        <span>Total geral</span>
                        <span className="font-mono tabular-nums">{money(total.total)} · 100%</span>
                      </div>
                    </div>
                    </>
                  ) : (
                    <Vazio>Não há despesas classificadas no período.</Vazio>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
          <GradeWidgetsCotista
            rowHeight={190}
            widgets={[
              {
                id: "viagem",
                size: "lg",
                label: "Despesas de viagem",
                conteudo: (
                  <CartaoWidget
                    titulo="Indicadores de viagem"
                    meta={`${indicadoresDespesas.viagens.quantidade} despesa(s)`}
                  >
                    <div className="grid gap-1">
                      <span className="text-xs text-muted-foreground">Ticket médio despesa de viagem</span>
                      <strong className="text-[28px] font-semibold leading-tight tabular-nums text-foreground">{money(indicadoresDespesas.viagens.ticketMedioCentavos)}</strong>
                    </div>
                    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
                      {mediasViagem.categorias.length > 0 && (
                        <TransactionList
                          className="rounded-none border-0 bg-transparent shadow-none [&>div>div]:px-0"
                          transactions={mediasViagem.categorias.map((c) => ({
                            id: c.nome,
                            name: c.nome,
                            type: "Média por relatório",
                            amount: c.mediaCentavos / 100,
                            icon: iconeCategoriaViagem(c.nome),
                          }))}
                        />
                      )}
                      {mediasViagem.categorias.length === 0 && <small className="block text-[11px] leading-snug text-muted-foreground">{!b.fonteViagens ? "Fonte de relatórios indisponível." : "Nenhuma categoria detalhada no período selecionado."}</small>}
                      {mediasViagem.semDetalhamento > 0 && <small role="status" className="block text-[11px] leading-snug text-muted-foreground">{mediasViagem.semDetalhamento} relatório(s) sem detalhamento disponível, excluído(s) da média.</small>}
                    </div>
                  </CartaoWidget>
                ),
              },
              {
                id: "total",
                size: "wide",
                label: "Resumo do período",
                conteudo: (
                  <CartaoWidget titulo="Resumo do período" meta={`${lancamentos.length} itens`}>
                    <div>
                      <span className="text-xs text-muted-foreground">Total consolidado</span>
                      <strong className="block font-mono text-2xl font-bold tabular-nums text-primary">{money(total.total)}</strong>
                    </div>
                    <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <span className="rounded-full bg-primary" style={{ width: `${total.total > 0 ? (total.fixos / total.total) * 100 : 0}%` }} />
                      <span className="rounded-full bg-primary/45" style={{ width: `${total.total > 0 ? (total.variaveis / total.total) * 100 : 0}%` }} />
                    </div>
                    <dl className="mt-auto grid gap-1.5">
                      <LinhaWidget rotulo={<><i className="size-1.5 rounded-full bg-primary" />Custos fixos</>} valor={money(total.fixos)} />
                      <LinhaWidget rotulo={<><i className="size-1.5 rounded-full bg-primary/45" />Custos variáveis</>} valor={money(total.variaveis)} />
                      <LinhaWidget rotulo="Gastos sem empréstimo" valor={money(total.fixos + total.variaveis)} />
                      <LinhaWidget rotulo="Adicional de empréstimos" valor={money(total.extras)} />
                      <LinhaWidget rotulo="Total da aeronave" valor={money(b.total.total)} />
                    </dl>
                  </CartaoWidget>
                ),
              },
              {
                id: "combustivel",
                size: "sm",
                label: "Combustível",
                conteudo: (
                  <CartaoWidget titulo="Combustível" meta={indicadoresDespesas.combustivel.quantidade}>
                    <strong className="font-mono text-2xl font-bold tabular-nums text-foreground">{money(indicadoresDespesas.combustivel.totalCentavos)}</strong>
                    <dl className="mt-auto grid gap-1.5">
                      <LinhaWidget rotulo="Ticket médio" valor={money(indicadoresDespesas.combustivel.ticketMedioCentavos)} />
                      <LinhaWidget rotulo="Preço médio por litro" valor={b.precoMedioLitro == null ? "—" : `${money(b.precoMedioLitro)}/L`} />
                      <LinhaWidget
                        rotulo="Consumo por hora de voo"
                        valor={(participante ? participante.consumoHora : b.consumoHora) == null ? "—" : `${fmt(participante ? participante.consumoHora : b.consumoHora, 1)} L/h`}
                      />
                    </dl>
                  </CartaoWidget>
                ),
              },
            ]}
          />
          <div className="fb-grid fb-g2 fb-analysis" aria-hidden="true" />
          <div className="fb-legend" aria-hidden="true" />
          {relatorioGeral && anoCompleto && (
            <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label="Estatística geral e médias operacionais">
              <div className="border-b border-border px-4 py-3.5 sm:px-5">
                <h2 className="text-sm font-bold text-foreground">Estatística geral / Médias</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Fonte oficial do relatório geral de {relatorioGeral.ano}; divisor da média: 12 meses do ano. O índice segue a fórmula custo/h ÷ (valor médio/L × litros/hora).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="fb-excel-table min-w-[1180px] text-xs">
                  <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-2.5">Cliente / escopo</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Valor total</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Abastecimento (L)</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Distância (NM)</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Horas</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Pousos</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Ciclos</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">H/C</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Custo H</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Custo KM</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Valor médio/L</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Litros/hora</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Índice</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    <tr className="border-t border-border/70">
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold">Aeronave · {b.aeronave}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.total.total)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.abastecido_l)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.distancia_nm)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{horas(relatorioGeral.total.operacional.h_ttl)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.pousos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.pousos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.horas_por_ciclo, 2)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.custo_hora_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.custo_km_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.valor_litro_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.litros_por_hora)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.indice, 2)}</td>
                    </tr>
                  </tbody>
                  <tfoot className="border-t border-border bg-muted/30 font-semibold">
                    <tr>
                      <td className="whitespace-nowrap px-4 py-2.5">TOTAIS &amp; MÉDIAS</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.total.total)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.abastecido_l)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.distancia_nm)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{horas(relatorioGeral.total.operacional.h_ttl)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.pousos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.total.operacional.pousos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.horas_por_ciclo, 2)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.custo_hora_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.custo_km_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{money(relatorioGeral.medias.valor_litro_centavos)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.litros_por_hora)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">{fmt(relatorioGeral.medias.indice, 2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}
        </section>
      )}

      {aba === "acerto" && (
        <section id="fb-panel-acerto" role="tabpanel" aria-labelledby="fb-tab-acerto">
          <AcertoContasCotistasResumo
              fontes={d.balanco_fontes}
              erroFonte={d.balanco_detalhado_erro}
              mesesSelecionados={b.meses}
              resultado={acerto}
              aeronaveId={d.balanco_operacional?.aeronaveId}
            />
        </section>
      )}

      {aba === "lancamentos" && (
        <section id="fb-panel-lancamentos" role="tabpanel" aria-labelledby="fb-tab-lancamentos">
          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card" aria-label="Lançamentos do fechamento">
            <div className="fb-controles">
              <span>Lançamentos</span>
              <span>Total listado</span>
              <strong>{money(totalListadoLancamentos)}</strong>
            </div>
            <div className="flex flex-col gap-3 border-b border-border p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between print:hidden" role="group" aria-label="Ações da tabela de centro de custo">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 text-muted-foreground sm:max-w-xs">
                  <span className="sr-only">Buscar lançamento</span>
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Buscar lançamento..."
                    className="bg-transparent"
                    value={buscaLancamentos}
                    onChange={(evento) => setBuscaLancamentos(evento.target.value)}
                  />
                  {buscaLancamentos && (
                    <button type="button" aria-label="Limpar busca" onClick={() => setBuscaLancamentos("")}>
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                </label>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                  aria-expanded={filtrosLancamentosAbertos}
                  onClick={() => setFiltrosLancamentosAbertos((aberto) => !aberto)}
                >
                  <Filter size={14} aria-hidden="true" />
                  Filtrar
                  {(categoria || pagador || valorMinimo || valorMaximo || filtroDoc || filtroDescricao || filtroFavorecido || filtroTipoRateio || filtroSituacao || tipoData !== "emissao") && (
                    <span className="inline-grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">!</span>
                  )}
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                  disabled={!lancamentosFiltrados.length}
                  title={todasLancamentosExpandidas ? "Recolher todos os detalhes" : "Expandir todos os detalhes"}
                  onClick={alternarTodasLancamentosExpandidas}
                >
                  <List size={14} aria-hidden="true" />
                  {todasLancamentosExpandidas ? "Recolher" : "Expandir"}
                </button>
                <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50" title="Restaurar tabela" onClick={restaurarTabelaLancamentos}>
                  <Columns2 size={14} aria-hidden="true" /> Restaurar
                </button>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2 xl:justify-end">
                <ControleZoomTabela
                  zoom={zoomLancamentos}
                  alterar={alterarZoomLancamentos}
                  restaurar={() => definirZoomLancamentos(100)}
                />
                <div className="relative">
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                    aria-expanded={menuColunasLancamentosAberto}
                    aria-controls="fb-lancamentos-colunas"
                    onClick={() => setMenuColunasLancamentosAberto((aberto) => !aberto)}
                  >
                    <List size={14} aria-hidden="true" /> Colunas
                  </button>
                  {menuColunasLancamentosAberto && (
                    <div
                      id="fb-lancamentos-colunas"
                      className="absolute right-0 top-full z-30 mt-1 grid max-h-80 w-64 gap-1 overflow-y-auto rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg"
                      role="listbox"
                      aria-label="Exibir ou ocultar colunas"
                      aria-multiselectable="true"
                    >
                      {colunasLancamentosDisponiveis.map((coluna) => {
                        const visivel = colunaLancamentosVisivel(coluna.chave);
                        return (
                          <button
                            key={coluna.chave}
                            type="button"
                            role="option"
                            aria-selected={visivel}
                            onClick={() => setColunasLancamentosOcultas((atuais) =>
                              visivel
                                ? [...atuais, coluna.chave]
                                : atuais.filter((chave) => chave !== coluna.chave),
                            )}
                          >
                            <span>{coluna.rotulo}</span>
                            {visivel ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50" disabled={!b?.participantes.length} onClick={abrirConfiguracaoPdf}>
                  <Printer size={14} aria-hidden="true" /> Imprimir
                </button>
              </div>
            </div>
            {filtrosLancamentosAbertos && (
              <div className="grid grid-cols-1 gap-3 border-b border-border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-5 print:hidden">
                <label>
                  <span>Tipo de data</span>
                  <select value={tipoData} onChange={(evento) => setTipoData(evento.target.value as TipoData)}>
                    {TIPOS_DATA.map((tipo) => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}
                  </select>
                </label>
                <label>
                  <span>Categoria</span>
                  <select value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
                    <option value="">Todas as categorias</option>
                    {categorias.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span>Pago por</span>
                  <select value={pagador} onChange={(evento) => setPagador(evento.target.value)}>
                    <option value="">Todos os pagadores</option>
                    <option value="__sem_pagador__">Pagador não informado</option>
                    {pagadores.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span>Valor mínimo (R$)</span>
                  <input type="number" min="0" step="0.01" value={valorMinimo} onChange={(evento) => setValorMinimo(evento.target.value)} />
                </label>
                <label>
                  <span>Valor máximo (R$)</span>
                  <input type="number" min="0" step="0.01" value={valorMaximo} onChange={(evento) => setValorMaximo(evento.target.value)} />
                </label>
              </div>
            )}
            <div ref={anchorBackTop} className="relative">
            <div
              ref={scrollLancamentosRef}
              data-dragging={arrastandoLancamentos}
              className="max-w-full overflow-x-auto overscroll-x-contain"
              role="region"
              aria-label="Tabela de lançamentos do fechamento"
              tabIndex={0}
              onPointerDown={iniciarArrasteLancamentos}
              onClickCapture={(evento) => {
                if (bloquearCliqueLancamentosRef.current && evento.detail > 0) {
                  evento.preventDefault();
                  evento.stopPropagation();
                  bloquearCliqueLancamentosRef.current = false;
                }
              }}
            >
              <table className="fb-excel-table cotista-grid-table text-xs" style={{ width: larguraTabelaLancamentos }}>
                <colgroup>
                  {Object.entries(COLUNAS_LANCAMENTOS).map(([id, coluna]) =>
                    colunaLancamentosVisivel(id) ? (
                      <col key={id} style={{ width: larguraDaColuna(id, coluna.largura) }} />
                    ) : null,
                  )}
                  {cotistas.map((cotista) => (
                    <col
                      key={cotista.id}
                      style={{ width: colunaLancamentosVisivel(`cotista:${cotista.id}`) ? larguraDaColuna(`cotista:${cotista.id}`, COLUNA_COTISTA.largura) : 0 }}
                    />
                  ))}
                </colgroup>
                <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    {colunaLancamentosVisivel("acoes") && <th scope="col" className="relative px-2 py-2" aria-label="Detalhes e ações">{renderizarRedimensionador("acoes", COLUNAS_LANCAMENTOS.acoes)}</th>}
                    {colunaLancamentosVisivel("data") && <th scope="col" className="sticky left-0 z-10 bg-card relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("data", "Data", TIPOS_DATA.find((tipo) => tipo.id === tipoData)?.nome,
                        <FiltroColuna rotulo="Tipo de data" ativo={tipoData !== "emissao"}>
                          <select value={tipoData} aria-label="Tipo de data" onChange={(event) => setTipoData(event.target.value as TipoData)}>
                            {TIPOS_DATA.map((tipo) => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("data", COLUNAS_LANCAMENTOS.data)}
                    </th>}
                    {colunaLancamentosVisivel("doc") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("doc", "Doc", undefined,
                        <FiltroColuna rotulo="Filtrar por documento" ativo={Boolean(filtroDoc)}>
                          <Input type="search" aria-label="Filtrar por documento" placeholder="Número do documento" className="h-8 text-xs" value={filtroDoc} onChange={(event) => setFiltroDoc(event.target.value)} />
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("doc", COLUNAS_LANCAMENTOS.doc)}
                    </th>}
                    {colunaLancamentosVisivel("descricao") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("descricao", "Descrição", undefined,
                        <FiltroColuna rotulo="Filtrar por descrição" ativo={Boolean(filtroDescricao)}>
                          <Input type="search" aria-label="Filtrar por descrição" placeholder="Texto da descrição" className="h-8 text-xs" value={filtroDescricao} onChange={(event) => setFiltroDescricao(event.target.value)} />
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("descricao", COLUNAS_LANCAMENTOS.descricao)}
                    </th>}
                    {colunaLancamentosVisivel("favorecido") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("favorecido", "Favorecido", undefined,
                        <FiltroColuna rotulo="Filtrar por favorecido" ativo={Boolean(filtroFavorecido)}>
                          <select value={filtroFavorecido} aria-label="Filtrar por favorecido" onChange={(event) => setFiltroFavorecido(event.target.value)}>
                            <option value="">Todos os favorecidos</option>
                            {favorecidos.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("favorecido", COLUNAS_LANCAMENTOS.favorecido)}
                    </th>}
                    {colunaLancamentosVisivel("categoria") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("categoria", "Categoria", undefined,
                        <FiltroColuna rotulo="Filtrar por categoria" ativo={Boolean(categoria)}>
                          <select value={categoria} aria-label="Filtrar por categoria" onChange={(event) => setCategoria(event.target.value)}>
                            <option value="">Todas as categorias</option>
                            {categorias.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("categoria", COLUNAS_LANCAMENTOS.categoria)}
                    </th>}
                    {colunaLancamentosVisivel("tipoRateio") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("tipoRateio", "Tipo Rateio")}
                      <FiltroColuna rotulo="Filtrar por tipo de rateio" ativo={Boolean(filtroTipoRateio)}>
                        <select value={filtroTipoRateio} aria-label="Filtrar por tipo de rateio" onChange={(event) => setFiltroTipoRateio(event.target.value)}>
                          <option value="">Todos os tipos de rateio</option>
                          {tiposRateio.map((item) => <option key={item}>{item}</option>)}
                        </select>
                      </FiltroColuna>
                      {renderizarRedimensionador("tipoRateio", COLUNAS_LANCAMENTOS.tipoRateio)}
                    </th>}
                    {colunaLancamentosVisivel("valorTotal") && <th scope="col" className="relative text-right">
                      {renderizarOrdenacao("valorTotal", "Valor total", undefined,
                        <FiltroColuna rotulo="Filtrar por valor total" ativo={Boolean(valorMinimo || valorMaximo)}>
                          <div className="grid grid-cols-2 gap-2">
                            <label>Mínimo (R$)<input type="number" min="0" step="0.01" value={valorMinimo} onChange={(event) => setValorMinimo(event.target.value)} /></label>
                            <label>Máximo (R$)<input type="number" min="0" step="0.01" value={valorMaximo} onChange={(event) => setValorMaximo(event.target.value)} /></label>
                          </div>
                          {maximoCentavos < minimoCentavos && <TransientNotice status="error"><p role="alert">O máximo deve ser igual ou maior que o mínimo.</p></TransientNotice>}
                          <Button type="button" size="sm" variant="ghost" onClick={() => { setValorMinimo(""); setValorMaximo(""); }}>Limpar valores</Button>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("valorTotal", COLUNAS_LANCAMENTOS.valorTotal)}
                    </th>}
                    {colunaLancamentosVisivel("pagoPor") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("pagoPor", "Pago por", undefined,
                        <FiltroColuna rotulo="Filtrar por pagador" ativo={Boolean(pagador)}>
                          <select value={pagador} aria-label="Filtrar por pagador" onChange={(event) => setPagador(event.target.value)}>
                            <option value="">Todos os pagadores</option>
                            <option value="__sem_pagador__">Pagador não informado</option>
                            {pagadores.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("pagoPor", COLUNAS_LANCAMENTOS.pagoPor)}
                    </th>}
                    {colunaLancamentosVisivel("situacao") && <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">
                      {renderizarOrdenacao("situacao", "Situação", undefined,
                        <FiltroColuna rotulo="Filtrar por situação" ativo={Boolean(filtroSituacao)}>
                          <select value={filtroSituacao} aria-label="Filtrar por situação" onChange={(event) => setFiltroSituacao(event.target.value)}>
                            <option value="">Todas as situações</option>
                            {situacoes.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("situacao", COLUNAS_LANCAMENTOS.situacao)}
                    </th>}
                    {cotistas.filter((cotista) => colunaLancamentosVisivel(`cotista:${cotista.id}`)).map((cotista, indice) => (
                      <th
                        key={cotista.id}
                        scope="col"
                        className="relative border-l border-border px-3 py-2 text-right align-middle"
                      >
                        {renderizarOrdenacao(`cotista:${cotista.id}`, cotista.nome, "Rateio · % / valor")}
                        {renderizarRedimensionador(`cotista:${cotista.id}`, COLUNA_COTISTA)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {lancamentosExibidos.map((origem) => {
                    const expandido = lancamentosExpandidos.has(origem.id);
                    const detalhesId = `fb-lancamento-${origem.id}`;
                    const podeDarBaixa = pagamentoDiretoAberto(origem);
                    const baixaResponsabilidadeShare = origem.reembolsavel && !podeDarBaixa;
                    const podeEditar = podeEditarLancamento(origem);
                    return (
                      <Fragment key={origem.id}>
                        <tr className="transition-colors hover:bg-muted/30">
                          {colunaLancamentosVisivel("acoes") && <td className="px-2 py-2">
                            <div className="flex items-center gap-1">
                              <button type="button" className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-primary" aria-expanded={expandido}
                                aria-controls={expandido ? detalhesId : undefined}
                                aria-label={`${expandido ? "Recolher" : "Expandir"} detalhes de ${origem.descricao}`}
                                onClick={() => alternarDetalhes(origem.id)}>
                                {expandido ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </button>
                              {(podeDarBaixa || baixaResponsabilidadeShare || podeEditar) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button type="button" className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-primary" aria-label={`Ações de ${origem.descricao}`}><MoreHorizontal size={17} /></button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start">
                                    {origem.baixaDireta && podeDarBaixa && <DropdownMenuItem onSelect={() => setAlvoBaixa(origem)}>Dar baixa</DropdownMenuItem>}
                                    {baixaResponsabilidadeShare && <DropdownMenuItem disabled>Baixa Share</DropdownMenuItem>}
                                    {podeEditar && <DropdownMenuItem onSelect={() => abrirEdicaoLancamento(origem)}>Editar</DropdownMenuItem>}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          </td>}
                          {colunaLancamentosVisivel("data") && <td className="whitespace-nowrap font-mono">{formatarData(dataDoLancamento(origem, tipoData))}</td>}
                          {colunaLancamentosVisivel("doc") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className="block max-w-full truncate font-mono text-[11.5px]"
                              title={numeroDocLancamento(origem) || undefined}
                            >
                              {numeroDocLancamento(origem) || "—"}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("descricao") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className="block max-w-full truncate font-medium"
                              title={origem.descricao || undefined}
                            >
                              {origem.descricao || "—"}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("favorecido") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className="block max-w-full truncate"
                              title={nomeFornecedorLancamento(origem, fornecedores) || undefined}
                            >
                              {nomeFornecedorLancamento(origem, fornecedores) || "Não informado"}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("categoria") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className="block max-w-full truncate"
                              title={origem.categoria || undefined}
                            >
                              {origem.categoria || "Sem categoria"}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("tipoRateio") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span className="block max-w-full truncate text-[11.5px]">
                              {tipoRateioLancamento(origem)}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("valorTotal") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span className="block whitespace-nowrap text-right font-mono font-semibold tabular-nums text-foreground">
                              {formatarCentavos(origem.valorTotalCentavos ?? origem.valorCentavos)}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("pagoPor") && <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className="block max-w-full truncate"
                              title={nomePagadoresDoLancamento(origem, cotistas) || undefined}
                            >
                              {nomePagadoresDoLancamento(origem, cotistas)}
                            </span>
                          </td>}
                          {colunaLancamentosVisivel("situacao") && <td className="whitespace-nowrap px-4 py-2.5"><StatusPagamentoCotista lancamento={origem} /></td>}
                          {cotistas.filter((cotista) => colunaLancamentosVisivel(`cotista:${cotista.id}`)).map((cotista, indice) => {
                            const rateio = rateioDoCotista(origem, cotista, cotistas);
                            return (
                              <td
                                key={cotista.id}
                                className="border-l border-border px-3 py-2 text-right align-middle"
                              >
                                {rateio ? (
                                  <div className="flex flex-col items-end gap-0.5 text-right">
                                    <span className="text-[10px] text-muted-foreground">
                                      {rateio.percentual == null ? "—" : `${fmt(rateio.percentual)}%`}
                                    </span>
                                    <span className="whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-foreground">
                                      {money(rateio.valorCentavos)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                        {expandido && (
                          <tr id={detalhesId}>
                            <td colSpan={Object.keys(COLUNAS_LANCAMENTOS).filter(colunaLancamentosVisivel).length + cotistas.filter((cotista) => colunaLancamentosVisivel(`cotista:${cotista.id}`)).length} className="border-t border-border bg-muted/20 p-4">
                              <DetalhesLancamentoFechamento lancamento={origem} cotistas={cotistas} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <BackTop target={viewportBackTop} size="sm" threshold={0} absolute offset={4} />
            </div>
            {!lancamentosFiltrados.length && (
              <div className="px-4 py-12 text-center text-muted-foreground">
                Nenhum lançamento encontrado com esses filtros.
              </div>
            )}

            <LegendaPagamentosCotista />
            <footer className="border-t border-border p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {cotistas.map((cotista) => {
                  const totalRateado = lancamentosFiltrados.reduce(
                    (soma, item) =>
                      soma + (rateioDoCotista(item, cotista, cotistas)?.valorCentavos ?? 0),
                    0,
                  );
                  return (
                    <div key={cotista.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                      <span className="font-medium">{cotista.nome}</span>
                      <strong>{formatarCentavos(totalRateado)}</strong>
                    </div>
                  );
                })}
              </div>
            </footer>
          </section>
        </section>
      )}

      {aba === "periodo-voo" && <Tabs
        id="fb-panel-periodo-voo"
        role="tabpanel"
        aria-labelledby="fb-tab-periodo-voo"
        value={subAbaPeriodoVoo}
        onValueChange={setSubAbaPeriodoVoo}
      >
        <TabsList className="mb-4 flex w-fit max-w-full flex-wrap rounded-xl border border-border bg-muted/40 p-1" aria-label="Seu período em voo">
          <TabsTrigger value="resumo-voo">Resumo do período</TabsTrigger>
          <TabsTrigger value="custo-hora">Custo por hora</TabsTrigger>
        </TabsList>
        <TabsContent value="custo-hora" className="min-w-0 space-y-4">
          <KpisSeparados
            itens={[
              {
                titulo: "Custo/hora da aeronave no período",
                valor: money(b.custoHora),
                detalhe: `${horas(b.totalHoras)} totais · custo total da aeronave ÷ horas`,
              },
              {
                titulo: "Custo/hora do cotista selecionado",
                valor: money(participante?.custoHora ?? null),
                detalhe: participante
                  ? `${participante.nome} · ${horas(participante.horas)} de voo`
                  : "Selecione um cotista para ver o valor individual",
              },
            ]}
          />

          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
              <h2>Simulador de custo por hora — {participante?.nome ?? "aeronave"}</h2>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <div>
                <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="fb-horas">
                  <span>
                    Horas voadas no mês: <strong>{horasProjetadas} h</strong>
                  </span>
                  <input
                    className="w-full accent-primary"
                    id="fb-horas"
                    type="range"
                    min="1"
                    max="45"
                    value={horasProjetadas}
                    onChange={(event) => setHorasProjetadas(Number(event.target.value))}
                    disabled={!projecao}
                  />
                </label>
              </div>

              {projecao?.metodo === "natureza_custo" && (
                <div>
                  <label className="grid gap-2 text-sm font-medium text-foreground">
                    <span>Multiplicador do custo fixo mensal</span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      step="0.1"
                      value={fatorFixo}
                      onChange={(event) =>
                        setFatorFixo(Math.min(10, Math.max(1, Number(event.target.value) || 1)))
                      }
                      aria-label="Multiplicador do custo fixo mensal"
                    />
                  </label>
                </div>
              )}
            </div>

            <KpisSeparados
              className="mb-4"
              itens={[
                {
                  titulo: `Projeção por hora · ${horasProjetadas} h/mês`,
                  valor: projecao ? money(projecao.custoHora) : "—",
                  detalhe: participante ? `Cotista: ${participante.nome}` : "Aeronave completa",
                },
                {
                  titulo: "Parte fixa por hora",
                  valor: projecao ? money(projecao.fixoHora) : "—",
                  detalhe:
                    projecao?.metodo === "media_historica"
                      ? "Sem separação por natureza"
                      : `Base fixa: ${money(total.fixos / b.meses.length)}/mês × ${fmt(fatorFixo)}`,
                },
                {
                  titulo: "Variável + extras por hora",
                  valor:
                    projecao?.metodo === "natureza_custo"
                      ? money(projecao.variavelHora + projecao.extraHora)
                      : "—",
                  detalhe:
                    projecao?.metodo === "media_historica"
                      ? "Sem separação por natureza"
                      : "Da seleção usada na projeção",
                },
              ]}
            />

            {projecao ? (
              <div className="h-72 min-w-0 w-full px-3 sm:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dadosGraficoProjecao} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--fb-border)" />
                    <XAxis dataKey="horas" tickFormatter={(horasNoMes) => `${horasNoMes} h`} tick={{ fontSize: 10, fill: "var(--fb-muted)" }} />
                    <YAxis tickFormatter={compacto} width={56} tick={{ fontSize: 10, fill: "var(--fb-muted)" }} />
                    <Tooltip content={<TooltipValorIsolado />} />
                    <Line dataKey="custoHora" name="Custo por hora projetado" stroke={COR_CUSTOS} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Vazio>A projeção exige horas registradas e meses selecionados.</Vazio>
            )}

            {projecao && (
              <p className="mt-4 rounded-lg bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground" style={{ marginTop: 12 }}>
                {projecao.metodo === "natureza_custo"
                  ? "Use 1 para os custos registrados ou 2 para o cenário com base fixa em dobro; o ajuste altera somente a projeção. "
                  : "Estimativa pela média histórica: custo atribuído ÷ horas registradas; o custo mensal acompanha as horas simuladas. "}
                O método de rateio é preservado. Não é previsão de manutenção nem compromisso de
                custo.
              </p>
            )}
          </section>

          {projecao && (
            <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
              <h2>Tabela de sensibilidade por hora voada</h2>
              <div className="max-h-[32rem] overflow-auto">
                <table
                  className="fb-excel-table text-xs"
                  style={{ width: larguraTabelaExcel("sensibilidade", projecao.metodo === "natureza_custo" ? undefined : ["horasVoadas", "custoPorHora", "custoMensal"]) }}
                >
                  {renderizarColgroupExcel("sensibilidade", projecao.metodo === "natureza_custo" ? undefined : ["horasVoadas", "custoPorHora", "custoMensal"])}
                  <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">H. voadas{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[0])}</th>
                      {projecao.metodo === "natureza_custo" && (
                        <>
                          <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo fixo/h{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[1])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo variável/h{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[2])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo extra/h{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[3])}</th>
                        </>
                      )}
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo por hora{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[4])}</th>
                      <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo mensal estimado{renderizarRedimensionadorExcel("sensibilidade", COLUNAS_EXCEL.sensibilidade[5])}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {MESES_PROJECAO.map((h) => {
                      const item = projetarCustos(total, totalHoras, b.meses.length, h, fatorFixo);
                      return (
                        item && (
                          <tr key={h} className={h === horasProjetadas ? "bg-primary/10" : undefined}>
                            <td className="font-medium">{h} h</td>
                            {item.metodo === "natureza_custo" && (
                              <>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(item.fixoHora)}</td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(item.variavelHora)}</td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(item.extraHora)}</td>
                              </>
                            )}
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                              <b>{money(item.custoHora)}</b>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(item.custoMensal)}</td>
                          </tr>
                        )
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </TabsContent>
        <TabsContent value="resumo-voo">
          {voosParaCuriosidades.length || (totalHoras ?? 0) > 0 ? (
            <div className="bcp">
              <CuriosidadesVooCotista
                voos={voosParaCuriosidades}
                horas={totalHoras}
                periodo={periodo}
                ignorarAerodromos={baseAeronave ? [baseAeronave] : []}
              />
            </div>
          ) : (
            <Vazio>Não há dados de voo detalhados para os meses selecionados.</Vazio>
          )}
        </TabsContent>
      </Tabs>}

      {aba === "diario" && (
        <section
          id="fb-panel-diario"
          role="tabpanel"
          aria-labelledby="fb-tab-diario"
          className="min-w-0 space-y-4"
        >
          <div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1" role="group" aria-label="Diário de bordo e voos de empréstimo">
              <button
                type="button"
                id="fb-subtab-diario"
                aria-pressed={subAbaDiario === "voos"}
                onClick={() => setSubAbaDiario("voos")}
                className={cn("rounded-md px-3 py-1 text-xs font-medium transition-colors", subAbaDiario === "voos" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                Diário de bordo
              </button>
              <button
                type="button"
                id="fb-subtab-emprestimos"
                aria-pressed={subAbaDiario === "emprestimos"}
                onClick={() => setSubAbaDiario("emprestimos")}
                className={cn("rounded-md px-3 py-1 text-xs font-medium transition-colors", subAbaDiario === "emprestimos" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
              >
                Voos de empréstimo
              </button>
            </div>
          </div>

          {subAbaDiario === "voos" ? (
            <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <h2>Registros de voo</h2>
                <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
                  {voos.length} {voos.length === 1 ? "voo" : "voos"}
                </span>
              </div>
              {carregandoDiario && <p role="status" className="px-4 py-2 text-xs text-muted-foreground">Carregando os detalhes do diário de bordo...</p>}
              {erroDiario && <p role="alert" className="px-4 py-2 text-xs text-destructive">{erroDiario}</p>}
              {!carregandoDiario && !erroDiario && voos.length > 0 && lancamentosDiario.length === 0 && (
                <p className="px-4 py-2 text-xs text-muted-foreground">O serviço não retornou detalhes do diário; células, combustível podem não estar disponíveis.</p>
              )}
              {diarioDisponivel ? (
                voos.length ? (
                  <div className="overflow-x-auto">
                    <table
                      className="fb-excel-table text-xs"
                      style={{ width: larguraTabelaExcel("diario") }}
                    >
                      {renderizarColgroupExcel("diario")}
                      <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th scope="col" className="relative px-2 py-2.5" aria-label="Expandir detalhes">{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[0])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Data{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[1])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Aeronave{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[2])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Rota{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[3])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Part/corte Z{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[4])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Tempo Voo{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[5])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">TT célula{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[6])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">Comb. (L){renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[7])}</th>
                          <th scope="col" className="relative whitespace-nowrap px-3 py-2.5">PIC / CANAC{renderizarRedimensionadorExcel("diario", COLUNAS_EXCEL.diario[8])}</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono tabular-nums">
                        {voos.map((voo, index) => {
                          const detalhe = detalheDiarioDoVoo(voo);
                          const expandido = voosDiarioExpandidos.has(voo.id);
                          const partida = detalhe?.aerodromo_partida_icao || detalhe?.aerodromo_partida || voo.origem;
                          const chegada = detalhe?.aerodromo_chegada_icao || detalhe?.aerodromo_chegada || voo.destino;
                          const rota = partida && chegada ? `${partida} → ${chegada}` : detalhe?.trecho || voo.trecho || "—";
                          const horarioPartida = detalhe?.tempo_dep ?? voo.tempoDep;
                          const horarioCorte = detalhe?.tempo_cor ?? ("tempoCor" in voo ? voo.tempoCor ?? null : null);
                          const litrosCombustivel = detalhe?.litros_combustivel_inicio_voo ?? voo.consumoEstimadoLitros;
                          const nomePic = detalhe?.pic_nome_exibicao || detalhe?.pic_nome || voo.comandante || "—";
                          return (
                            <Fragment key={voo.id}>
                              <tr>
                                <td className="px-2 py-2">
                                  <button
                                    type="button"
                                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                                    aria-label={`${expandido ? "Recolher" : "Expandir"} detalhes do voo ${voo.numeroSequencial ?? index + 1}`}
                                    aria-expanded={expandido}
                                    onClick={() => setVoosDiarioExpandidos((atuais) => {
                                      const proximos = new Set(atuais);
                                      if (proximos.has(voo.id)) proximos.delete(voo.id);
                                      else proximos.add(voo.id);
                                      return proximos;
                                    })}
                                  >
                                    {expandido ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                  </button>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">{formatarData(voo.data)}</td>
                                <td className="whitespace-nowrap px-3 py-2.5 font-semibold">{detalhe?.matricula_registro || matriculaDiarioExibida}</td>
                                <td className="min-w-[190px] px-3 py-2.5">
                                  <span className="mr-1.5 inline-flex rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    {detalhe?.natureza_voo || (detalhe?.voo_emprestado || voo.emprestado ? "EMPRÉSTIMO" : "VOO")}
                                  </span>
                                  {rota}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">
                                  {horarioPartida || horarioCorte ? `${formatarHorarioDiario(horarioPartida)} / ${formatarHorarioDiario(horarioCorte)} Z` : "—"}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-primary">
                                  {formatarDuracaoDiario(detalhe?.tempo_voo ?? voo.horasVoo)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">
                                  {detalhe?.celula == null ? "—" : fmt(detalhe.celula, 2)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">
                                  {litrosCombustivel == null ? "—" : fmt(litrosCombustivel, 1)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">
                                  {nomePic}
                                </td>
                              </tr>
                              {expandido && (
                                <tr className="bg-muted/20">
                                  <td colSpan={9} className="px-5 py-3">
                                    {detalhe ? (
                                      <dl className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs sm:grid-cols-4">
                                        <div><dt className="text-muted-foreground">Acionamento / decolagem</dt><dd>{formatarHorarioDiario(detalhe.tempo_ac)} / {formatarHorarioDiario(detalhe.tempo_dep)} Z</dd></div>
                                        <div><dt className="text-muted-foreground">Pouso / corte</dt><dd>{formatarHorarioDiario(detalhe.tempo_pou)} / {formatarHorarioDiario(detalhe.tempo_cor)} Z</dd></div>
                                        <div><dt className="text-muted-foreground">Tempo total</dt><dd>{formatarDuracaoDiario(detalhe.tempo_total)}</dd></div>
                                        <div><dt className="text-muted-foreground">Célula</dt><dd>{detalhe.celula == null ? "—" : `${fmt(detalhe.celula, 2)} h`}</dd></div>
                                        <div><dt className="text-muted-foreground">Combustível inicial / abastecido</dt><dd>{fmt(detalhe.litros_combustivel_inicio_voo, 1)} L / {fmt(detalhe.litros_combustivel_abastecido, 1)} L</dd></div>
                                        <div><dt className="text-muted-foreground">SIC</dt><dd>{detalhe.sic_nome_exibicao || detalhe.sic_nome || "—"}</dd></div>
                                        <div><dt className="text-muted-foreground">Passageiros / pousos</dt><dd>{detalhe.passageiros} / {detalhe.pousos_total}</dd></div>
                                        <div><dt className="text-muted-foreground">Ocorrências</dt><dd>{detalhe.ocorrencias || "—"}</dd></div>
                                      </dl>
                                    ) : (
                                      <p className="text-xs text-muted-foreground">Não foi encontrado o lançamento detalhado correspondente a este voo.</p>
                                    )}
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Vazio>Nenhum voo registrado nos meses selecionados.</Vazio>
                )
              ) : (
                <Vazio>O diário de bordo não está disponível para esta consulta.</Vazio>
              )}
            </section>
          ) : (
            <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <div>
                  <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">Diário de bordo</span>
                  <h2>Voos de empréstimo</h2>
                </div>
              </header>

              {custosEmprestimo.length > 0 && <div className="overflow-x-auto"><table className="fb-excel-table text-xs" style={{ width: larguraTabelaExcel("emprestimoCustos") }}>{renderizarColgroupExcel("emprestimoCustos")}<thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Competência{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[0])}</th><th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Data do voo{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[1])}</th><th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Recibo / Despesa{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[2])}</th><th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Tomador{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[3])}</th><th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Custo{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[4])}</th><th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Status{renderizarRedimensionadorExcel("emprestimoCustos", COLUNAS_EXCEL.emprestimoCustos[5])}</th></tr></thead><tbody className="font-mono tabular-nums">{custosEmprestimo.map(c=><tr key={c.id}><td className="whitespace-nowrap px-4 py-2.5">{formatarData(c.competencia)}</td><td className="whitespace-nowrap px-4 py-2.5">{formatarData(c.data_voo_inicio)}{c.data_voo_fim!==c.data_voo_inicio? ' a '+formatarData(c.data_voo_fim):''}<small className="block text-muted-foreground">{c.trecho}</small></td><td className="whitespace-nowrap px-4 py-2.5">{c.numero_recibo}<small className="block">{c.descricao}</small></td><td className="whitespace-nowrap px-4 py-2.5">{c.tomador_nome}</td><td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">{money(c.valor_centavos)}</td><td className="whitespace-nowrap px-4 py-2.5">{c.status}</td></tr>)}</tbody></table></div>}
              {emprestimosAeronave.length ? (
                <div className="overflow-x-auto">
                  <table className="fb-excel-table text-xs" style={{ width: larguraTabelaExcel("emprestimoVoos") }}>
                    {renderizarColgroupExcel("emprestimoVoos")}
                    <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Data{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[0])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Voo{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[1])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Trecho / Local{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[2])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Tomador{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[3])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Emprestador{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[4])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Litros{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[5])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">Valor{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[6])}</th>
                        <th scope="col" className="relative whitespace-nowrap px-4 py-2.5">Status{renderizarRedimensionadorExcel("emprestimoVoos", COLUNAS_EXCEL.emprestimoVoos[7])}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums">
                      {emprestimosAeronave.map((voo) => (
                        <tr key={voo.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setVooEmprestimoSelecionado(voo)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setVooEmprestimoSelecionado(voo); } }}>
                          <td className="whitespace-nowrap px-4 py-2.5">{formatarData(voo.data)}</td>
                          <td className="whitespace-nowrap px-4 py-2.5">{voo.numero_voo || "—"}</td>
                          <td className="min-w-[140px]">
                            {voo.trecho || voo.local_icao || voo.local || "—"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">{voo.tomador_nome || "Não identificado"}</td>
                          <td className="whitespace-nowrap px-4 py-2.5">{voo.emprestador_nome || "Não identificado"}</td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                            {voo.litros == null ? "—" : fmt(voo.litros, 1)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                            {voo.valor_total == null ? "—" : formatarMoeda(voo.valor_total)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            {voo.status_reembolso ||
                              voo.status_lancamento ||
                              voo.status_abastecimento ||
                              "Não informado"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                !custosEmprestimo.length && <Vazio>Nenhum voo de empréstimo identificado para este cotista e período.</Vazio>
              )}
            </section>
          )}

          <p className="mt-4 rounded-lg bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
            O custo/hora usa o tempo total (acionamento até corte). Traslados e voos de teste são
            compartilhados igualmente entre cotistas ativos do cadastro atual; a duração da etapa é
            preservada e as horas atribuídas mostram a parcela de cada cotista. Voos emprestados
            pertencem ao tomador identificado, e registros sem vínculo de tomador não são atribuídos
            a um cotista específico.
          </p>
        </section>
      )}

      <Dialog open={Boolean(mesSemNaturezaAberto)} onOpenChange={(aberto) => { if (!aberto) setMesSemNaturezaAberto(null); }}>
        <DialogContent className="financeiro-cotista-tipografia max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Despesas sem natureza</DialogTitle>
            <DialogDescription>{mesSemNaturezaAberto ? `${rotuloMesCotista(mesSemNaturezaAberto)} · ${linhasSemNatureza.length} lançamento(s)` : ""}</DialogDescription>
          </DialogHeader>
          {linhasSemNatureza.length ? (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="fb-excel-table w-full text-xs">
                <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-3 py-2.5">Data</th><th className="px-3 py-2.5">Descrição</th><th className="px-3 py-2.5">Fornecedor</th><th className="px-3 py-2.5 text-right">Valor</th></tr></thead>
                <tbody className="font-mono tabular-nums">
                  {linhasSemNatureza.map(({ item, valor }) => <tr key={String(item.id)}><td className="whitespace-nowrap px-3 py-2.5">{formatarData((item.dataEmissao || item.data || "").slice(0, 10))}</td><td className="px-3 py-2.5 font-sans">{item.descricao || "—"}</td><td className="px-3 py-2.5 font-sans">{item.fornecedor || "—"}</td><td className="whitespace-nowrap px-3 py-2.5 text-right">{money(valor)}</td></tr>)}
                </tbody>
              </table>
            </div>
          ) : <Vazio>Não há lançamentos sem natureza para esta competência e filtro.</Vazio>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setMesSemNaturezaAberto(null)}>Fechar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(vooEmprestimoSelecionado)} onOpenChange={(aberto) => { if (!aberto) setVooEmprestimoSelecionado(null); }}>
        <DialogContent className="financeiro-cotista-tipografia max-w-lg">
          <DialogHeader><DialogTitle>Detalhes do voo de empréstimo</DialogTitle><DialogDescription>Informações do voo selecionado no fechamento.</DialogDescription></DialogHeader>
          {vooEmprestimoSelecionado && <dl className="grid gap-3 rounded-lg border border-border bg-muted/20 p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">Quem voou</dt><dd className="font-semibold">{String(vooEmprestimoSelecionado.tomador_nome || "Não identificado")}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Quem emprestou</dt><dd className="font-semibold">{String(vooEmprestimoSelecionado.emprestador_nome || "Não identificado")}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Quando</dt><dd className="font-semibold">{formatarData(String(vooEmprestimoSelecionado.data || ""))}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Voo</dt><dd className="font-semibold">{String(vooEmprestimoSelecionado.numero_voo || "—")}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Trecho / local</dt><dd className="font-semibold">{String(vooEmprestimoSelecionado.trecho || vooEmprestimoSelecionado.local_icao || vooEmprestimoSelecionado.local || "—")}</dd></div>
          </dl>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setVooEmprestimoSelecionado(null)}>Fechar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(alvoEdicao)} onOpenChange={(aberto) => { if (!aberto && !salvandoEdicao) setAlvoEdicao(null); }}>
        <DialogContent className="financeiro-cotista-tipografia max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar lançamento em aberto</DialogTitle>
            <DialogDescription>Atualize os dados do lançamento. A edição de valores fica disponível somente para registros financeiros principais; os rateios são preservados.</DialogDescription>
          </DialogHeader>
          {alvoEdicao && <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-emissao">Data de emissão</Label><Input id="fechamento-edicao-emissao" type="date" value={alvoEdicao.dataEmissao} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, dataEmissao: event.target.value } : atual)} /></div>
            <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-vencimento">Data de vencimento</Label><Input id="fechamento-edicao-vencimento" type="date" value={alvoEdicao.dataVencimento} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, dataVencimento: event.target.value } : atual)} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="fechamento-edicao-descricao">Descrição</Label><Input id="fechamento-edicao-descricao" value={alvoEdicao.descricao} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, descricao: event.target.value } : atual)} /></div>
            {norm(alvoEdicao.item.tipo).toLowerCase() === "lancamentos" && <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-valor">Valor total (R$)</Label><Input id="fechamento-edicao-valor" inputMode="decimal" value={alvoEdicao.valor} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, valor: event.target.value } : atual)} /></div>}
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="fechamento-edicao-observacoes">Observações</Label><Textarea id="fechamento-edicao-observacoes" rows={3} value={alvoEdicao.observacoes} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, observacoes: event.target.value } : atual)} /></div>
          </div>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={salvandoEdicao} onClick={() => setAlvoEdicao(null)}>Cancelar</Button>
            <Button type="button" disabled={salvandoEdicao} onClick={() => void salvarEdicaoLancamento()}>{salvandoEdicao ? "Salvando…" : "Salvar alterações"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogoPdfAberto} onOpenChange={(aberto) => {
        if (aberto) setDialogoPdfAberto(true);
        else if (!gerandoPdf) {
          setDialogoPdfAberto(false);
          setArquivoPdf(null);
        }
      }}>
        <DialogContent className="financeiro-cotista-tipografia max-h-[92dvh] w-[calc(100%-2rem)] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerar relatório do fechamento</DialogTitle>
            <DialogDescription>Escolha os cotistas que serão incluídos no PDF configurado do balanço.</DialogDescription>
          </DialogHeader>
          {arquivoPdf ? (
            <PreviaBalancoPdf arquivo={arquivoPdf} aoVoltar={() => setArquivoPdf(null)} />
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{participantesPdfSelecionados.length} cotista(s) selecionado(s)</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={gerandoPdf || !cotistasDisponiveisPdf.length}
                  onClick={() => setParticipantesPdfSelecionados(cotistasTodosSelecionadosPdf ? [] : cotistasDisponiveisPdf.map((item) => item.id))}
                >
                  {cotistasTodosSelecionadosPdf ? "Limpar seleção" : "Selecionar todos os cotistas"}
                </Button>
              </div>
              <div className="scroll-fino max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                {cotistasDisponiveisPdf.map((item) => (
                  <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted/60">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      aria-label={`Incluir ${item.nome} no PDF`}
                      checked={participantesPdfSelecionados.includes(item.id)}
                      disabled={gerandoPdf}
                      onChange={(evento) => setParticipantesPdfSelecionados((atuais) =>
                        evento.target.checked ? [...new Set([...atuais, item.id])] : atuais.filter((id) => id !== item.id),
                      )}
                    />
                    <span>{item.nome}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{item.quota == null ? "Cota não informada" : `${fmt(item.quota, 1)}%`}</span>
                  </label>
                ))}
                {!cotistasDisponiveisPdf.length && <p className="p-3 text-sm text-muted-foreground">Nenhum cotista disponível para este balanço.</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={gerandoPdf} onClick={() => setDialogoPdfAberto(false)}>Cancelar</Button>
                <Button type="button" disabled={gerandoPdf || !participantesPdfSelecionados.length} onClick={() => void gerarPdfFechamento()}>
                  <FileDown size={14} /> {gerandoPdf ? "Gerando PDF..." : "Gerar PDF"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {alvoBaixa?.id.startsWith('emprestimo:') && <BaixaCustoEmprestimoDialog key={alvoBaixa.id} item={alvoBaixa} onFechar={()=>setAlvoBaixa(null)} onConcluido={async()=>{await aoAtualizar?.();toast.success('Pagamento registrado.');}}/>}
      {alvoBaixa && (alvoBaixa.tipo === "rateio_despesas" || alvoBaixa.tipo === "rateio_hold") && (
        <DarBaixaCotistaDialog
          lancamento={alvoBaixa}
          fechamento={{ tabela: alvoBaixa.tipo, cotistas, cotistaId }}
          permiteBaixaShare={permiteBaixaShare}
          onFechar={() => setAlvoBaixa(null)}
          onConcluido={async () => {
            await aoAtualizar?.();
            toast.success("Pagamento registrado.");
          }}
        />
      )}

    </div>
  );
}

type KpiItem = { titulo: string; valor: string; detalhe?: string };

function KpisSeparados({ itens, className }: { itens: KpiItem[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 text-sm", className)}>
      {itens.map((item, indice) => (
        <Fragment key={item.titulo}>
          {indice > 0 && <Separator orientation="vertical" className="h-5" />}
          <span title={item.detalhe} className="whitespace-nowrap">
            <span className="text-muted-foreground">{item.titulo}</span>{" "}
            <strong className="font-semibold tabular-nums text-foreground">{item.valor}</strong>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">{children}</div>;
}

type LancamentoDoBalanco = DashboardBalanco["lancamentos"][number];
type EdicaoFechamento = {
  item: LancamentoDoBalanco;
  dataEmissao: string;
  dataVencimento: string;
  descricao: string;
  valor: string;
  observacoes: string;
};

function FiltroColuna({ rotulo, ativo, children }: { rotulo: string; ativo: boolean; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-primary" data-filtro-ativo={ativo} aria-label={rotulo} title={rotulo}>
          <Filter size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="financeiro-cotista-tipografia grid w-[min(260px,calc(100vw-24px))] gap-2 text-xs" align="start" aria-label={rotulo}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

type AnexoAberto = { nome: string; url: string };

function VisualizadorAnexoFechamento({ anexo, aoFechar }: { anexo: AnexoAberto | null; aoFechar: () => void }) {
  const [arquivo, setArquivo] = useState<{ url: string; tipo: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!anexo) return;
    const controller = new AbortController();
    let blobUrl: string | null = null;
    let ativo = true;
    setArquivo(null);
    setErro(null);
    carregarDocumentoFinanceiro(anexo.url, controller.signal)
      .then((blob) => {
        if (!ativo) return;
        const tipo = blob.type.split(";")[0].toLowerCase();
        if (!["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(tipo)) {
          throw new Error("Formato não compatível com a visualização na tela.");
        }
        blobUrl = URL.createObjectURL(blob);
        setArquivo({ url: blobUrl, tipo });
      })
      .catch((falha: unknown) => {
        if (ativo && !controller.signal.aborted) setErro(userFacingMessage(falha, "Não foi possível carregar o anexo."));
      });
    return () => {
      ativo = false;
      controller.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [anexo]);

  return (
    <Dialog open={Boolean(anexo)} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="financeiro-cotista-tipografia max-h-[92dvh] w-[calc(100%-2rem)] max-w-5xl overflow-hidden border-border bg-background p-0 text-foreground">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="text-sm">{anexo?.nome || "Anexo"}</DialogTitle>
          <DialogDescription className="text-xs">Visualização do anexo do lançamento.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[72dvh] min-h-[280px] items-center justify-center overflow-auto bg-card p-4">
          {erro ? (
            <div role="alert" className="space-y-3 text-center text-sm">
              <p>{erro}</p>
              {anexo && <a className="font-medium text-primary hover:underline" href={anexo.url} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>}
            </div>
          ) : !arquivo ? (
            <p role="status" className="text-sm text-muted-foreground">Carregando anexo…</p>
          ) : arquivo.tipo.startsWith("image/") ? (
            <img src={arquivo.url} alt={anexo?.nome} className="max-h-[68dvh] max-w-full rounded object-contain" onError={() => setErro("Não foi possível exibir a imagem.")} />
          ) : (
            <iframe title={anexo?.nome} src={arquivo.url} className="h-[68dvh] w-full rounded border border-border bg-white" />
          )}
        </div>
        {arquivo && (
          <div className="flex justify-end border-t border-border px-5 py-3">
            <Button asChild variant="outline" size="sm">
              <a href={arquivo.url} download={anexo?.nome || "anexo"}><FileDown size={14} /> Baixar</a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DetalhesLancamentoFechamento({ lancamento, cotistas }: {
  lancamento: LancamentoDoBalanco;
  cotistas: CotistaAeronave[];
}) {
  const documentos = documentosDoLancamento(lancamento, cotistas).flatMap((documento) => {
    try {
      const url = new URL(documento.url, window.location.origin);
      return documento.url && ["http:", "https:"].includes(url.protocol) ? [{ documento, url }] : [];
    } catch {
      return [];
    }
  });

  const [anexoAberto, setAnexoAberto] = useState<AnexoAberto | null>(null);

  const rotulos = [
    ...TIPOS_DATA.map(({ id, nome }) => [nome, formatarData(dataDoLancamento(lancamento, id))]),
    ["Situação", lancamento.status?.replace(/_/g, " ") || "—"],
    ["Observações", lancamento.observacoes || "—"],
  ];

  return (
    <div className="space-y-4 text-xs">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rotulos.map(([rotulo, valor]) => (
          <div key={rotulo} className={rotulo === "Observações" ? "col-span-full" : undefined}>
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd className="whitespace-pre-wrap break-words font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
      <PagamentosLancamentoCotista lancamento={lancamento} aoAbrirComprovante={(nome, endereco) => {
        try {
          const url = new URL(endereco, window.location.origin);
          if (!["http:", "https:"].includes(url.protocol)) return;
          setAnexoAberto({ nome, url: endereco });
        } catch {
          toast.error("Não foi possível abrir o comprovante.");
        }
      }} />
      <div className="mt-3 border-t border-border pt-3">
        <h3 className="mb-2 font-semibold">Anexos e documentos</h3>
        {documentos.length ? (
          <ul className="flex flex-wrap gap-2">
            {documentos.map(({ documento }) => {
              const nome = [documento.nome, documento.numero, documento.responsaveis.join(", ")].filter(Boolean).join(" · ");
              return (
                <li key={documento.url}>
                  <button type="button" className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs hover:bg-muted" onClick={() => setAnexoAberto({ nome: nome || documento.nome, url: documento.url })}>
                    <Paperclip size={13} />{nome}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-muted-foreground">Nenhum anexo vinculado.</p>}
      </div>
      <VisualizadorAnexoFechamento anexo={anexoAberto} aoFechar={() => setAnexoAberto(null)} />
    </div>
  );
}

function numeroDocLancamento(lancamento: LancamentoDoBalanco) {
  return numerosDocumentosDoLancamento(lancamento) || documentoDoLancamento(lancamento) || null;
}

function compararDocumentos(a: string | null, z: string | null) {
  if (!a || !z) return a ? -1 : z ? 1 : 0;
  return a.localeCompare(z, "pt-BR", { numeric: true });
}

type VooBalanco = NonNullable<DashboardBalanco["balanco_operacional"]>["voos"][number];

function formatarHorarioDiario(valor: string | null) {
  return valor ? valor.slice(0, 5) : "—";
}

function formatarDuracaoDiario(valor: number | null) {
  const minutos = Math.max(0, Math.round(Number(valor || 0) * 60));
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(
    2,
    "0",
  )}`;
}

function cotistaDoVoo(voo: VooBalanco, cotistas: CotistaAeronave[]) {
  const idsVinculados = voo.emprestado
    ? [voo.clienteTomadorId, voo.socioTomadorId]
    : [voo.clienteId, voo.socioId];
  const cotista = cotistas.find((item) =>
    [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].some((id) =>
      Boolean(id && idsVinculados.includes(id)),
    ),
  );
  return cotista?.nome || "Aeronave";
}

function destinoVoo(voo: VooBalanco, cotistas: CotistaAeronave[]) {
  if (voo.natureza === "TR - Traslado" || voo.natureza === "VT - Voo Teste") return voo.natureza;
  return cotistaDoVoo(voo, cotistas);
}
