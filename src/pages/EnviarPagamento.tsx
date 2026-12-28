import { TransientNotice } from "@/components/ui/transient-notice";
import { Input as InputCalendario } from "@/components/ui/input";
import { errorCode, userFacingMessage } from "@/lib/errors";
import { anexosFinanceiros, type AnexoFinanceiro } from "@/lib/documentos-financeiros";
import { carregarDocumentoFinanceiro } from "@/lib/financeiro-share-api";
import { AnimatedStepPanel } from "@/components/envio-pagamento/AnimatedStepper";
import { anexosDoCotista as filtrarAnexosDoCotista, anexosSelecionadosDoCotista, cotistasDoEnvio } from "@/components/envio-pagamento/email-cotista";
import "@/components/envio-pagamento/envio-pagamento.css";
import { SeletorCotistaEmail } from "@/components/envio-pagamento/SeletorCotistaEmail";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  FileText,
  HandCoins,
  History,
  Mail,
  Paperclip,
  Plus,
  Send,
  TriangleAlert,
  Users,
  WalletCards,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedBadge, type AnimatedBadgeStatus } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { IndicadorPagina } from "@/components/dashboard/ComponentesDashboard";
import { EnviarEmailClienteDialog, type AnexoEmail } from "@/components/dashboard/financeiro/EnviarEmailClienteDialog";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { useFornecedores } from "@/hooks/useFornecedores";
import { HistoricoEnvios } from "@/components/envio-pagamento/historico/HistoricoEnvios";
import { usePaginaHistorico } from "@/components/envio-pagamento/historico/usePaginaHistorico";
import AnexosDinamicosField, { type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import {
  registrarEmailEnvioPagamento,
  converterEnvioPagamento,
  buscarCentralEmail,
  buscarEnviosPagamento,
  buscarMinhaAssinatura,
  buscarOpcoesEnvioPagamento,
  buscarOpcoesAnexosEnvioPagamento,
  buscarCotistasAeronave,
  buscarOpcoesRecibos,
  criarEnvioPagamento,
  criarContatoShare,
  criarFornecedorCombustivel,
  enviarAnexoEnvioPagamento,
  buscarRascunhosEnvioPagamento,
  buscarRascunhoEnvioPagamento,
  excluirRascunhoEnvioPagamento,
  salvarRascunhoEnvioPagamento,
  type RascunhoEnvioPagamento,
  type AssinaturaEmail,
  type ContatoEmail,
  type EnvioPagamento,
  type OpcaoEnvioPagamento,
  type OpcoesAnexosEnvioPagamento,
  type CotistaAeronave,
  buscarDespesasOrigemEnvio,
  type OrigemDespesaEnvio,
  type DespesaOrigemEnvio,
  type RecebedorRecibo,
} from "@/lib/colaborador-api";
import { allocateCentavos, parseReaisToCentavos } from "@/lib/money";
import { opcoesPeriodicidade, opcoesRateio } from "@/data/opcoes";
import type { Periodicidade, TipoRateio } from "@/types/financeiro";
import { sugerirPeriodicidadeCategoria } from "@/lib/categoria-periodicidade";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type TipoEnvio = EnvioPagamento["tipo"];
const camposSubcategoria = ["subcategoria_1", "subcategoria_2", "subcategoria_3", "subcategoria_4"] as const;
type Categoria =
  | "FOLHA DE PAGAMENTO"
  | "DESPESAS EMPRESA"
  | "DESPESAS EMPRESA-BANCO"
  | "DESPESAS PARTICULARES"
  | "IMPOSTOS"
  | "RECEITAS OPERACIONAIS"
  | "CAIXA CLIENTE"
  | "DESPESAS REEMBOLSÁVEIS"
  | "REEMBOLSOS ENTRADAS";
type Formulario = {
  descricao: string;
  valor: string;
  data_despesa: string;
  vencimento: string;
  periodicidade: Periodicidade | "";
  fornecedor: string;
  cliente_id: string;
  socio_id: string;
  cotista_ids: string[];
  fornecedor_id: string;
  categoria_id: string;
  categoria_nome: string;
  email_solicitado: boolean;
  aeronave_id: string;
  numero_voo: string;
  solicitacao_voo_id?: string;
  solicitacao_relatorio_id?: string;
  origem_tipo?: "ABASTECIMENTO" | "RECIBO" | "RELATORIO_VIAGEM" | "";
  origem_id?: string;
  centro_custo: string;
  subcategoria_1: string;
  subcategoria_2: string;
  subcategoria_3: string;
  subcategoria_4: string;
  tipo_rateio: TipoRateio;
  rateio_linhas: Array<{ cotista_id: string; percentual: string; valor_centavos?: number }>;
  observacoes: string;
  grupo_categoria: Categoria;
  tipo_despesa: "fixo" | "variável";
  pago_por: string;
  colaborador_id: string;
  anexos: AnexoLinha[];
};
type OpcaoEnvio = {
  tipo: TipoEnvio;
  titulo: string;
  resumo: string;
  detalhe?: string;
  pagador: string;
  destino: string;
  regra: string;
  icon: typeof WalletCards;
  cor: string;
};
type ArquivoPersistidoEmail = { key: string; url: string; filename: string; content_type: string; cotista_id?: string };
type RateioDuplicado = {
  id: string;
  tabela: string;
  data_vencimento?: string | null;
  categoria_nome?: string | null;
  valor_total_centavos?: number;
  documento_url?: string | null;
  numero_nf?: string | null;
  numero_recibo?: string | null;
  numero_boleto?: string | null;
  numero_demonstrativo?: string | null;
  numero_voo?: string | null;
  url_nf?: string | null;
  url_recibo?: string | null;
  url_boleto?: string | null;
  url_demonstrativo?: string | null;
  url_doc?: string | null;
};
type DespesaDuplicada = Record<string, unknown> & {
  origem: "envio_despesas" | "lancamentos";
  id: string;
  campo_coincidente?: string | null;
  numero_coincidente?: string | null;
  clientes?: string[];
  descricao?: string;
  status?: string;
  criado_em?: string;
  valor?: number;
  valor_centavos?: number;
  aeronave_id?: string;
  matricula_registro?: string;
  data_despesa?: string;
  data_emissao?: string;
};
type FonteAnexo = {
  id: string;
  numero_recibo?: string | null;
  numero_relatorio?: string | null;
  numero_voo?: string | null;
  trecho?: string | null;
  data?: string | null;
  local?: string | null;
  fornecedor?: string | null;
  fornecedor_id?: string | null;
  cotista_nome?: string | null;
  matricula_registro?: string | null;
  anexo_id?: string | null;
  arquivo_url?: string | null;
  quantidade_anexos?: number | null;
  nome_arquivo?: string | null;
  comanda_url?: string | null;
  nota_url?: string | null;
  boleto_url?: string | null;
  numero_comanda?: string | null;
  numero_nf?: string | null;
};
type DadosRascunhoEnvio = {
  form?: Formulario;
  envioId?: string | null;
  enviosPorCotista?: Record<string, string>;
  cotistasEmail?: CotistaAeronave[];
  anexosEnvioEmail?: AnexoLinha[];
  vincularAeronave?: boolean | null;
  modoNumeroVooCliente?: "com_voo" | "sem_voo" | null;
  modoConclusao?: "programar" | "programar_email";
  origemDespesa?: OrigemDespesaEnvio | "";
  vincularDespesaExistente?: boolean;
  envioConvertido?: boolean;
  assunto?: string;
  corpoEmail?: string;
  destinatario?: string;
  nomeDestinatario?: string;
  anexosSelecionados?: string[];
  anexosPorCotista?: Record<string, string[]>;
  arquivosPersistidos?: ArquivoPersistidoEmail[];
  emailsPorCotista?: Record<string, string>;
  rascunhosEmailPorCotista?: Record<string, { assunto: string; mensagem: string }>;
  statusEmailCotista?: Record<string, string>;
};

const etapasFluxo = [
  { id: "modo", titulo: "Tipo Solicitação" },
  { id: "vinculacao", titulo: "Aeronave e rateio" },
  { id: "despesa", titulo: "Dados da despesa" },
  { id: "revisao", titulo: "Revisão e envio" },
] as const;

function anexoAplicaAoCotista(anexo: AnexoLinha, cotistaId: string) {
  return filtrarAnexosDoCotista([anexo], cotistaId).length > 0;
}

// Data local (evita virar o dia seguinte à noite por causa do UTC)
const hoje = () => new Date().toLocaleDateString("en-CA");
const numerosDocumento = (anexos: readonly AnexoLinha[]) => {
  const colunas: Record<string, string> = {
    nf: "numero_nf",
    nota: "numero_nf",
    nota_fiscal: "numero_nf",
    recibo: "numero_recibo",
    boleto: "numero_boleto",
    doc: "numero_doc",
    documento: "numero_doc",
    comanda: "numero_doc",
    comprovante: "numero_doc",
    outro: "numero_doc",
    demonstrativo: "numero_demonstrativo",
  };
  return anexos.reduce<Record<string, string>>((resultado, anexo) => {
    const coluna = colunas[anexo.tipo.toLocaleLowerCase("pt-BR")];
    const numero = anexo.numero.trim();
    if (coluna && numero && !resultado[coluna]) resultado[coluna] = numero;
    return resultado;
  }, {});
};
const inicial: Formulario = {
  descricao: "",
  valor: "",
  data_despesa: hoje(),
  vencimento: "",
  periodicidade: "ÚNICO",
  fornecedor: "",
  cliente_id: "",
  socio_id: "",
  cotista_ids: [],
  fornecedor_id: "",
  categoria_id: "",
  categoria_nome: "",
  email_solicitado: false,
  aeronave_id: "",
  numero_voo: "",
  solicitacao_voo_id: "",
  solicitacao_relatorio_id: "",
  origem_tipo: "",
  origem_id: "",
  centro_custo: "",
  subcategoria_1: "",
  subcategoria_2: "",
  subcategoria_3: "",
  subcategoria_4: "",
  tipo_rateio: "FIXO",
  rateio_linhas: [],
  observacoes: "",
  grupo_categoria: "DESPESAS EMPRESA",
  tipo_despesa: "variável",
  pago_por: "",
  colaborador_id: "",
  anexos: [],
};

const opcoesPeriodicidadeEnvio = opcoesPeriodicidade.map((opcao) => ({ ...opcao, label: opcao.label.toUpperCase() }));

const opcoes: OpcaoEnvio[] = [
  {
    tipo: "share",
    titulo: "Envio de pagamento para o caixa Share",
    resumo: "Caixa Share",
    detalhe: "Despesa da própria Share (luz, compras, administrativo).",
    pagador: "Share Brasil",
    destino: "Caixa Share",
    regra: "Não gera rateio",
    icon: WalletCards,
    cor: "!text-[var(--app-warning)] [&_rect]:!stroke-[var(--app-warning)] [&_path]:!stroke-[var(--app-warning)]",
  },
  {
    tipo: "reembolso",
    titulo: "Envio despesa cliente com reembolso",
    resumo: "Share antecipa",
    detalhe: "A Share paga adiantado e cobra o reembolso.",
    pagador: "Share Brasil",
    destino: "Caixa Share + rateio",
    regra: "Cliente reembolsa depois",
    icon: HandCoins,
    cor: "!text-[var(--app-info)]",
  },
  {
    tipo: "cliente",
    titulo: "Envio cliente direto",
    resumo: "Cliente paga direto",
    detalhe: "Despesa paga pelo caixa do cliente.",
    pagador: "Cliente / sócio",
    destino: "Caixa Cliente + rateio",
    regra: "Pago diretamente",
    icon: Users,
    cor: "!text-[var(--app-action)]",
  },
];
const normalizarStatus = (status?: string | null) => String(status || "").toLowerCase();
const statusChaveConvertido = (status?: string | null) => normalizarStatus(status) === "convertido";
const idsEnviosPorCotista = (mapa: Record<string, EnvioPagamento>) =>
  Object.fromEntries(Object.entries(mapa).map(([cotistaId, envio]) => [cotistaId, envio.id]));

function dataBr(valor?: string | null) {
  return valor ? new Date(`${valor.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : "—";
}

function diaMesAbastecimento(valor?: string | null) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor ?? "").trim());
  return partes ? `${partes[3]}.${partes[2]}` : "";
}

function descricaoAbastecimento(fonte: Partial<FonteAnexo>, matriculaFallback?: string, cotistaFallback?: string) {
  const local = fonte.local?.trim() || fonte.trecho?.split(/\s+X\s+/i)[0]?.trim() || "";
  const identificacao = [
    ["ABASTECIMENTO", local, diaMesAbastecimento(fonte.data)].filter(Boolean).join(" "),
    fonte.matricula_registro?.trim() || matriculaFallback?.trim() || "",
    fonte.cotista_nome?.trim() || cotistaFallback?.trim() || "",
  ]
    .filter(Boolean)
    .join(" - ");
  return identificacao.toLocaleUpperCase("pt-BR");
}

function normalizarNomeCategoria(valor?: string | null) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleUpperCase("pt-BR")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function quantidadeAnexosFonte(item: FonteAnexo, origem: "recibos" | "relatorios" | "abastecimentos") {
  if (origem === "abastecimentos") return [item.comanda_url, item.nota_url, item.boleto_url].filter(Boolean).length;
  const quantidadeInformada = Number(item.quantidade_anexos || 0);
  if (quantidadeInformada > 0) return quantidadeInformada;
  return Number(Boolean(item.anexo_id && item.arquivo_url));
}

function formatarValor(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor);
}

function lerArrayPersistido(valor: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(valor)) return valor.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  if (typeof valor !== "string" || !valor.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(valor);
    return Array.isArray(parsed) ? parsed.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object")) : [];
  } catch {
    return [];
  }
}

function converterValor(valor: string) {
  return parseReaisToCentavos(valor) / 100;
}

function normalizarTipoRateio(valor: unknown): TipoRateio {
  const texto = String(valor ?? "").trim();
  const informado = (texto || "FIXO").toUpperCase().replace(/[\s-]+/g, "_");
  const normalizado = informado === "EXTRA" ? "VOO_EMPRESTIMO" : informado;
  const opcao = opcoesRateio.find((item) => item.id === normalizado);
  if (!opcao) throw new Error("O tipo de rateio salvo não é reconhecido. Revise o envio antes de continuar.");
  return opcao.id;
}

function rateioProporcional(cotistaIds: string[], cotistas: CotistaAeronave[]) {
  const percentuais = cotistaIds.map((id) => Number(cotistas.find((cotista) => cotista.id === id)?.percentual_sociedade || 0));
  const somaSociedade = percentuais.reduce((total, percentual) => total + percentual, 0);
  return cotistaIds.map((cotistaId, index) => ({
    cotista_id: cotistaId,
    percentual:
      somaSociedade > 0
        ? String((percentuais[index] / somaSociedade) * 100)
        : String(100 / (cotistaIds.length || 1)),
  }));
}

export default function EnviarPagamento({
  apenasCaixaShare = false,
  aoAbrirHistorico,
  aoFecharHistorico,
}: {
  apenasCaixaShare?: boolean;
  aoAbrirHistorico?: () => void;
  aoFecharHistorico?: () => void;
}) {
  const { data: fornecedores = [], refetch: refetchFornecedores } = useFornecedores({ includeHotels: true });
  const [tipo, setTipo] = useState<TipoEnvio | null>(null);
  const [form, setForm] = useState<Formulario>(inicial);
  const [envios, setEnvios] = useState<EnvioPagamento[]>([]);
  const [dadosOpcoes, setDadosOpcoes] = useState<OpcaoEnvioPagamento>({
    fornecedores: [],
    fornecedores_combustivel: [],
    aeronaves: [],
    voos: [],
    categorias: [],
    categorias_cliente: [],
  });
  const [cotistas, setCotistas] = useState<CotistaAeronave[]>([]);
  const [perfisColaboradores, setPerfisColaboradores] = useState<RecebedorRecibo[]>([]);
  const [origemDespesa, setOrigemDespesa] = useState<OrigemDespesaEnvio | "">("");
  const [vincularDespesaExistente, setVincularDespesaExistente] = useState(false);
  const [despesasOrigem, setDespesasOrigem] = useState<DespesaOrigemEnvio[]>([]);
  const [carregandoOrigem, setCarregandoOrigem] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [rascunhos, setRascunhos] = useState<RascunhoEnvioPagamento[]>([]);
  const [rascunhoId, setRascunhoId] = useState<string | null>(null);
  const [chaveRascunho, setChaveRascunho] = useState<string | null>(null);
  const [statusSalvamento, setStatusSalvamento] = useState<"ocioso" | "salvando" | "salvo" | "erro">("ocioso");
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [restaurandoRascunho, setRestaurandoRascunho] = useState(false);
  const [envioEmRestauracaoId, setEnvioEmRestauracaoId] = useState<string | null>(null);
  const [rascunhoConcluido, setRascunhoConcluido] = useState(false);
  const [convertendoEnvioId, setConvertendoEnvioId] = useState<string | null>(null);
  const [rascunhoParaExcluir, setRascunhoParaExcluir] = useState<RascunhoEnvioPagamento | null>(null);
  const [etapa, setEtapa] = useState(0);
  const [modoConclusao, setModoConclusao] = useState<"programar" | "programar_email">("programar");
  const [vincularAeronave, setVincularAeronave] = useState<boolean | null>(null);
  const [modoNumeroVooCliente, setModoNumeroVooCliente] = useState<"com_voo" | "sem_voo" | null>(null);
  const opcoesVisiveis = apenasCaixaShare ? opcoes.filter((opcao) => opcao.tipo !== "cliente") : opcoes;
  const fornecedoresItems = useMemo(() => fornecedores.map((fornecedor) => ({ id: fornecedor.id, label: fornecedor.nome })), [fornecedores]);
  const fornecedorSelecionadoId = fornecedores.find((fornecedor) => fornecedor.id.endsWith(`:${form.fornecedor_id}`))?.id || form.fornecedor;
  const { historico, abrirHistorico, fecharHistorico } = usePaginaHistorico();
  const [erroHistorico, setErroHistorico] = useState("");
  const [abrindoHistorico, setAbrindoHistorico] = useState(false);
  const [excluindoRascunhoId, setExcluindoRascunhoId] = useState<string | null>(null);
  const rascunhosVisiveis = useMemo(
    () =>
      rascunhos.filter(
        (item) =>
          !["CONCLUIDO", "CANCELADO", "EXCLUIDO"].includes(item.status.toUpperCase()) &&
          (!apenasCaixaShare || item.tipo_envio !== "cliente"),
      ),
    [rascunhos, apenasCaixaShare],
  );
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [duplicataPagamento, setDuplicataPagamento] = useState<DespesaDuplicada | null>(null);
  const [anexoDuplicado, setAnexoDuplicado] = useState<AnexoFinanceiro | null>(null);
  const [arquivoAnexoDuplicado, setArquivoAnexoDuplicado] = useState<{ url: string; tipo: string } | null>(null);
  const [carregandoAnexoDuplicado, setCarregandoAnexoDuplicado] = useState(false);
  const [erroAnexoDuplicado, setErroAnexoDuplicado] = useState("");
  const [tentativaAnexoDuplicado, setTentativaAnexoDuplicado] = useState(0);
  const anexosDuplicata = useMemo(
    () =>
      duplicataPagamento
        ? anexosFinanceiros({
            ...duplicataPagamento,
            documentoUrl:
              duplicataPagamento.documentoUrl ??
              duplicataPagamento.documento_url ??
              duplicataPagamento.pdf_url ??
              duplicataPagamento.arquivo_url,
            anexos:
              duplicataPagamento.anexos ??
              duplicataPagamento.anexos_json ??
              duplicataPagamento.documentos ??
              duplicataPagamento.arquivos,
          })
        : [],
    [duplicataPagamento],
  );

  useEffect(() => {
    if (!anexoDuplicado) {
      setArquivoAnexoDuplicado(null);
      setCarregandoAnexoDuplicado(false);
      setErroAnexoDuplicado("");
      return;
    }

    const controller = new AbortController();
    let urlObjeto: string | null = null;
    setArquivoAnexoDuplicado(null);
    setCarregandoAnexoDuplicado(true);
    setErroAnexoDuplicado("");
    void carregarDocumentoFinanceiro(anexoDuplicado.url, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        urlObjeto = URL.createObjectURL(blob);
        setArquivoAnexoDuplicado({ url: urlObjeto, tipo: blob.type.split(";")[0].toLowerCase() });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErroAnexoDuplicado(userFacingMessage(cause, "Não foi possível carregar o anexo. Confira o documento vinculado."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregandoAnexoDuplicado(false);
      });

    return () => {
      controller.abort();
      if (urlObjeto) URL.revokeObjectURL(urlObjeto);
    };
  }, [anexoDuplicado, tentativaAnexoDuplicado]);

  const [aviso, setAviso] = useState<{ id: number; status: AnimatedBadgeStatus; texto: string } | null>(null);
  const avisoTimerRef = useRef<number | undefined>(undefined);
  const reduzirMovimento = useReducedMotion();
  const avisar = (status: AnimatedBadgeStatus, texto: string) => {
    window.clearTimeout(avisoTimerRef.current);
    setAviso({ id: Date.now(), status, texto });
    avisoTimerRef.current = window.setTimeout(() => setAviso(null), 5000);
  };
  const anexos = form.anexos;
  const [fontesAnexos, setFontesAnexos] = useState<OpcoesAnexosEnvioPagamento>({ recibos: [], relatorios: [], abastecimentos: [] });
  const [dialogoAnexos, setDialogoAnexos] = useState(false);
  const [origemAnexo, setOrigemAnexo] = useState<"recibos" | "relatorios" | "abastecimentos">("recibos");
  const [dialogoFornecedor, setDialogoFornecedor] = useState(false);
  const [salvandoFornecedor, setSalvandoFornecedor] = useState(false);
  const [buscaAnexo, setBuscaAnexo] = useState("");
  const prefillAbastecimentoRef = useRef(false);

  const [envioRecemCriado, setEnvioRecemCriado] = useState<EnvioPagamento | null>(null);
  const [envioConvertido, setEnvioConvertido] = useState(false);
  const [modalEmail, setModalEmail] = useState(false);
  const [rateiosDuplicados, setRateiosDuplicados] = useState<RateioDuplicado[]>([]);
  const [contatos, setContatos] = useState<ContatoEmail[]>([]);
  const [assinaturaEmail, setAssinaturaEmail] = useState<AssinaturaEmail | null>(null);
  const [destinatario, setDestinatario] = useState("");
  const [nomeDestinatario, setNomeDestinatario] = useState("");
  const [assunto, setAssunto] = useState("");
  const [corpoEmail, setCorpoEmail] = useState("");
  const [anexosSelecionados, setAnexosSelecionados] = useState<string[]>([]);
  const [anexosPorCotista, setAnexosPorCotista] = useState<Record<string, string[]>>({});
  const [arquivosPersistidos, setArquivosPersistidos] = useState<ArquivoPersistidoEmail[]>([]);
  const [anexosEnvioEmail, setAnexosEnvioEmail] = useState<AnexoLinha[]>([]);
  const [cotistasEmail, setCotistasEmail] = useState<CotistaAeronave[]>([]);
  const [emailsPorCotista, setEmailsPorCotista] = useState<Record<string, string>>({});
  const [rascunhosEmailPorCotista, setRascunhosEmailPorCotista] = useState<Record<string, { assunto: string; mensagem: string }>>({});
  const [emailsEnviados, setEmailsEnviados] = useState<string[]>([]);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const [preparandoCotistaId, setPreparandoCotistaId] = useState<string | null>(null);
  const preparandoCotistaRef = useRef(false);
  const finalizandoEmailRef = useRef(false);
  const emailsConfirmadosRef = useRef(new Map<string, Record<string, string>>());
  const rascunhosFinalizadosRef = useRef(new Set<string>());
  const enviosConvertidosRef = useRef(new Set<string>());
  const enviosConvertidosIdsRef = useRef(new Set<string>());
  const [enviosPorCotista, setEnviosPorCotista] = useState<Record<string, EnvioPagamento>>({});
  const [cotistaEmailAberto, setCotistaEmailAberto] = useState<string | null>(null);
  const [erroEmail, setErroEmail] = useState("");
  const [sucessoEmail, setSucessoEmail] = useState("");
  const [carregandoEmail, setCarregandoEmail] = useState(false);
  const [statusEmailCotista, setStatusEmailCotista] = useState<Record<string, string>>({});
  const chaveRascunhoRef = useRef<string | null>(null);
  const filaSalvamento = useRef<Promise<void>>(Promise.resolve());
  const rascunhosExcluidosRef = useRef(new Set<string>());

  const carregarOpcoes = useCallback(async () => {
    try {
      const [dadosFinanceiros, fontes, recibos] = await Promise.all([
        buscarOpcoesEnvioPagamento(),
        buscarOpcoesAnexosEnvioPagamento(),
        buscarOpcoesRecibos(),
      ]);
      setDadosOpcoes(dadosFinanceiros);
      setFontesAnexos(fontes);
      setPerfisColaboradores(recibos.recebedores.filter((perfil) => perfil.origem === "user_profiles"));
    } catch {
      setErro("Não foi possível carregar as opções financeiras.");
    }
  }, []);

  const carregarCotistas = useCallback(async (aeronaveId: string) => {
    if (!aeronaveId) {
      setCotistas([]);
      return;
    }
    try {
      const dados = await buscarCotistasAeronave(aeronaveId);
      setCotistas(dados.cotistas);
    } catch {
      setErro("Não foi possível carregar os cotistas da aeronave.");
    }
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroHistorico("");
    try {
      const [respostas, rascunhosResposta] = await Promise.all([
        apenasCaixaShare ? Promise.all([buscarEnviosPagamento("share"), buscarEnviosPagamento("reembolso")]) : Promise.all([buscarEnviosPagamento()]),
        buscarRascunhosEnvioPagamento(),
      ]);
      setEnvios(respostas.flatMap((resposta) => resposta.envios).sort((a, b) => (b.criado_em || "").localeCompare(a.criado_em || "")));
      setRascunhos(rascunhosResposta.rascunhos);
    } catch {
      setErroHistorico("Não foi possível carregar os envios de pagamento. Tente novamente.");
      setErro("Não foi possível carregar os envios de pagamento.");
    } finally {
      setCarregando(false);
    }
  }, [apenasCaixaShare]);

  const garantirIdentidadeRascunho = () => {
    const id = rascunhoId || crypto.randomUUID();
    const chave = chaveRascunhoRef.current || chaveRascunho || crypto.randomUUID();
    chaveRascunhoRef.current = chave;
    if (!rascunhoId) setRascunhoId(id);
    if (!chaveRascunho) setChaveRascunho(chave);
    return { id, chave };
  };

  const construirDadosRascunho = (formAtual = form) => ({
    form: {
      ...formAtual,
      anexos: formAtual.anexos.map(({ file: _file, uploading: _uploading, uploadError: _uploadError, ...anexo }) => anexo),
    },
    vincularAeronave,
    modoNumeroVooCliente,
    modoConclusao,
    origemDespesa,
    vincularDespesaExistente,
    envioId: envioRecemCriado?.id || null,
    enviosPorCotista: idsEnviosPorCotista(enviosPorCotista),
    envioConvertido,
    assunto,
    corpoEmail,
    destinatario,
    nomeDestinatario,
    anexosSelecionados,
    anexosPorCotista,
    anexosEnvioEmail: anexosEnvioEmail.map(({ file: _file, uploading: _uploading, uploadError: _uploadError, ...anexo }) => anexo),
    arquivosPersistidos,
    cotistasEmail,
    emailsPorCotista,
    rascunhosEmailPorCotista,
    statusEmailCotista,
  });

  const persistirRascunho = async (
    opcoes: { dados?: Record<string, unknown>; envioId?: string | null; status?: string; etapa?: number } = {},
  ) => {
    const tipoRascunho = tipo || envioRecemCriado?.tipo;
    if (!tipoRascunho) return;
    const { id, chave } = garantirIdentidadeRascunho();
    if (rascunhosExcluidosRef.current.has(id)) return;
    const cotistasDestinatarios = (opcoes.dados?.cotistasEmail as CotistaAeronave[] | undefined) ?? cotistasEmail;
    const anexosDestinatarios = (opcoes.dados?.anexosEnvioEmail as AnexoLinha[] | undefined) ?? anexosEnvioEmail;
    const dadosCapturados = opcoes.dados ?? construirDadosRascunho();
    const statusRascunho =
      opcoes.status ??
      (rascunhoConcluido ? "CONCLUIDO" : envioRecemCriado && envioRecemCriado.tipo !== "share" ? "EMAIL_PENDENTE" : "PREENCHIMENTO");
    setStatusSalvamento("salvando");
    const gravacao = filaSalvamento.current.then(async () => {
      if (rascunhosExcluidosRef.current.has(id)) return null;
      return salvarRascunhoEnvioPagamento({
        id,
        tipo_envio: tipoRascunho,
        etapa_atual: opcoes.etapa ?? etapa,
        dados: {
          ...dadosCapturados,
          envioConvertido: Boolean(dadosCapturados.envioConvertido || enviosConvertidosRef.current.has(id)),
          statusEmailCotista: {
            ...((dadosCapturados.statusEmailCotista as Record<string, string>) || {}),
            ...emailsConfirmadosRef.current.get(id),
          },
        },
        idempotency_key: chave,
        envio_id: opcoes.envioId === undefined ? envioRecemCriado?.id || null : opcoes.envioId,
        status: rascunhosFinalizadosRef.current.has(id) ? "CONCLUIDO" : statusRascunho,
        destinatarios: cotistasDestinatarios
          .filter((cotista) => tipoRascunho !== "cliente" || anexosDestinatarios.some((anexo) => anexoAplicaAoCotista(anexo, cotista.id)))
          .map((cotista) => cotista.id),
      });
    });
    filaSalvamento.current = gravacao.then(() => undefined, () => undefined);
    try {
      const resultado = await gravacao;
      if (!resultado) return;
      setStatusSalvamento("salvo");
      setSalvoEm(resultado.atualizado_em);
      setRascunhos((atuais) => {
        if (opcoes.status === "CONCLUIDO" || rascunhosFinalizadosRef.current.has(id)) {
          return atuais.filter((rascunho) => rascunho.id !== id);
        }
        const existente = atuais.find((rascunho) => rascunho.id === id);
        const atualizado: RascunhoEnvioPagamento = {
          id,
          tipo_envio: tipoRascunho,
          etapa_atual: opcoes.etapa ?? etapa,
          dados_json: JSON.stringify(opcoes.dados ?? construirDadosRascunho()),
          idempotency_key: chave,
          envio_id: opcoes.envioId === undefined ? envioRecemCriado?.id || null : opcoes.envioId,
          status: statusRascunho,
          atualizado_em: resultado.atualizado_em,
        };
        return [atualizado, ...atuais.filter((rascunho) => rascunho.id !== id && rascunho.status !== "CONCLUIDO")].map((rascunho) =>
          existente?.id === rascunho.id ? atualizado : rascunho,
        );
      });
    } catch (cause) {
      setStatusSalvamento("erro");
      throw cause;
    }
  };

  const abrirPaginaHistorico = async (focarId?: string) => {
    if (abrindoHistorico || salvando || enviandoEmail || restaurandoRascunho) return;
    setAbrindoHistorico(true);
    try {
      if ((tipo || envioRecemCriado) && !rascunhoConcluido) await persistirRascunho();
      await filaSalvamento.current;
      if (focarId) abrirHistorico(focarId);
      else if (aoAbrirHistorico) aoAbrirHistorico();
      else abrirHistorico();
      void carregar();
    } catch {
      avisar("danger", "Não foi possível salvar o preenchimento atual. Tente abrir o histórico novamente.");
    } finally {
      setAbrindoHistorico(false);
    }
  };

  const atualizarStatusLocal = (id: string, status: string) =>
    setEnvios((atual) => atual.map((envio) => (envio.id === id ? ({ ...envio, status } as EnvioPagamento) : envio)));

  const envioDoCotista = (cotistaId: string) => enviosPorCotista[cotistaId] ?? envioRecemCriado;
  const enviosDoRascunho = () => {
    const lista = Object.values(enviosPorCotista);
    if (!lista.length) return envioRecemCriado ? [envioRecemCriado] : [];
    return lista.filter((envio, indice) => lista.findIndex((item) => item.id === envio.id) === indice);
  };
  const envioEstaConvertido = (envio: EnvioPagamento) =>
    enviosConvertidosIdsRef.current.has(envio.id) || Boolean(envio.lancamento_id) || statusChaveConvertido(envio.status);
  const converterEnvio = async (envio: EnvioPagamento) => {
    if (envioEstaConvertido(envio)) return;
    await converterEnvioPagamento(envio.id);
    enviosConvertidosIdsRef.current.add(envio.id);
    atualizarStatusLocal(envio.id, "CONVERTIDO");
  };

  const visualizarAnexoVinculado = useCallback((url: string, nome?: string) => {
    setAnexoDuplicado({ nome: nome || "Documento vinculado", url });
  }, []);

  const concluirProgramacaoSemEmail = async () => {
    if (
      !envioRecemCriado ||
      (!["cliente", "reembolso"].includes(envioRecemCriado.tipo) && !envioRecemCriado.solicitacao_relatorio_id) ||
      salvando ||
      envioConvertido
    ) {
      return;
    }
    setSalvando(true);
    setErro("");
    setMensagem("");
    try {
      await converterEnvio(envioRecemCriado);
      const envioAtualizado = {
        ...envioRecemCriado,
        status: "CONVERTIDO",
        lancamento_id: envioRecemCriado.lancamento_id || envioRecemCriado.id,
      };
      setEnvioRecemCriado(envioAtualizado);
      setEnvioConvertido(true);
      setRascunhoConcluido(true);
      setModoConclusao("programar");
      if (rascunhoId) {
        await persistirRascunho({
          etapa: totalEtapas,
          envioId: envioRecemCriado.id,
          status: "CONCLUIDO",
          dados: { ...construirDadosRascunho(), envioConvertido: true },
        });
      }
      await carregar();
      avisar("success", "Programação financeira concluída. E-mail não enviado.");
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível concluir a programação financeira."));
    } finally {
      setSalvando(false);
    }
  };

  const abrirEnvioEmailPendente = async () => {
    if (!envioRecemCriado || envioRecemCriado.tipo === "share" || envioRecemCriado.solicitacao_relatorio_id || salvando || enviandoEmail) {
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      if (!rascunhoId) {
        await persistirRascunho({
          etapa: totalEtapas,
          envioId: envioRecemCriado.id,
          status: "EMAIL_PENDENTE",
          dados: { ...construirDadosRascunho(), envioId: envioRecemCriado.id },
        });
      }
      setModoConclusao("programar_email");
      setModalEmail(true);
      if (!contatos.length) void carregarContatosEmail();
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível preparar o envio do e-mail."));
    } finally {
      setSalvando(false);
    }
  };

  const recuperarConversao = async (envio: EnvioPagamento) => {
    setConvertendoEnvioId(envio.id);
    try {
      await converterEnvioPagamento(envio.id);
      await carregar();
      avisar("success", "Rateio da despesa do cliente criado.");
    } catch (cause) {
      avisar("danger", userFacingMessage(cause, "Não foi possível criar o rateio da despesa."));
    } finally {
      setConvertendoEnvioId(null);
    }
  };

  const carregarContatosEmail = async () => {
    setCarregandoEmail(true);
    setErroEmail("");
    try {
      const [dados, assinatura] = await Promise.all([buscarCentralEmail(), buscarMinhaAssinatura()]);
      setContatos(dados.contatos);
      setAssinaturaEmail(assinatura);
    } catch {
      setErroEmail("Não foi possível carregar os contatos de e-mail.");
    } finally {
      setCarregandoEmail(false);
    }
  };

  useEffect(() => {
    void carregar();
    void carregarOpcoes();
  }, [carregar, carregarOpcoes]);
  const historicoAnteriorRef = useRef(historico);
  useEffect(() => {
    if (!historico) {
      historicoAnteriorRef.current = false;
      return;
    }
    if (!historicoAnteriorRef.current) void carregar();
    historicoAnteriorRef.current = true;
    const atualizarVisivel = () => {
      if (document.visibilityState === "visible") void carregar();
    };
    const intervalo = window.setInterval(atualizarVisivel, 30_000);
    document.addEventListener("visibilitychange", atualizarVisivel);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", atualizarVisivel);
    };
  }, [carregar, historico]);

  const salvarAoSairRef = useRef<() => void>(() => undefined);
  salvarAoSairRef.current = () => {
    if ((!tipo && !envioRecemCriado) || rascunhoConcluido || restaurandoRascunho) return;
    void persistirRascunho().catch(() => avisar("danger", "Não foi possível salvar o rascunho."));
  };
  useEffect(() => () => salvarAoSairRef.current(), []);

  useEffect(() => {
    void carregarCotistas(form.aeronave_id);
  }, [carregarCotistas, form.aeronave_id]);

  // Hidratação única a partir da URL; a ref impede repetir a busca ao atualizar estados do formulário.
  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    if (typeof window === "undefined" || prefillAbastecimentoRef.current || !dadosOpcoes.aeronaves.length) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("origem_tipo") !== "ABASTECIMENTO") return;
    const origemId = params.get("origem_id") || "";
    const aeronaveId = params.get("aeronave_id") || "";
    if (!origemId || !aeronaveId) return;
    prefillAbastecimentoRef.current = true;

    const numeroVoo = params.get("numero_voo") || "";
    const cotistaRefs = [params.get("cotista_ref") || "", ...(params.get("cotista_ids") || "").split(",")].filter(Boolean);
    setTipo("cliente");
    setEtapa(1);
    setModoNumeroVooCliente(numeroVoo ? "com_voo" : "sem_voo");
    setVincularAeronave(true);
    setVincularDespesaExistente(true);
    setOrigemDespesa("ABASTECIMENTO");
    setForm((atual) => ({ ...atual, aeronave_id: aeronaveId, numero_voo: numeroVoo, origem_tipo: "", origem_id: "" }));

    void (async () => {
      try {
        const [cotistasResposta, despesasResposta] = await Promise.all([
          buscarCotistasAeronave(aeronaveId),
          buscarDespesasOrigemEnvio(aeronaveId, numeroVoo || undefined, "ABASTECIMENTO"),
        ]);
        let registros = despesasResposta.registros;
        if (!registros.some((item) => item.id === origemId) && numeroVoo) {
          registros = (await buscarDespesasOrigemEnvio(aeronaveId, undefined, "ABASTECIMENTO")).registros;
        }
        const selecionados = cotistasResposta.cotistas
          .filter((cotista) => cotistaRefs.includes(cotista.id) || cotistaRefs.includes(cotista.cliente_id || "") || cotistaRefs.includes(cotista.socio_id || ""))
          .map((cotista) => cotista.id);
        setCotistas(cotistasResposta.cotistas);
        setForm((atual) => ({
          ...atual,
          aeronave_id: aeronaveId,
          numero_voo: numeroVoo,
          cotista_ids: selecionados,
          rateio_linhas: rateioProporcional(selecionados, cotistasResposta.cotistas),
        }));
        setOrigemDespesa("ABASTECIMENTO");
        setDespesasOrigem(registros);
        if (!registros.some((item) => item.id === origemId)) {
          avisar("danger", "Não foi possível localizar este abastecimento para preencher o pagamento.");
          return;
        }
        selecionarDespesaOrigem(origemId, registros, "ABASTECIMENTO", "cliente");
      } catch (cause) {
        avisar("danger", userFacingMessage(cause, "Não foi possível carregar os dados do abastecimento."));
      }
    })();
  }, [dadosOpcoes.aeronaves.length]);
  /* eslint-enable react-hooks/exhaustive-deps */

  const selecionada = opcoes.find((opcao) => opcao.tipo === tipo) ?? null;
  const valorInformado = converterValor(form.valor);
  const valorCentavos = parseReaisToCentavos(form.valor);
  const uploadsPendentes = form.anexos.some((anexo) => anexo.uploading);
  const exigeCliente = tipo !== null && tipo !== "share";
  const vinculoRelatorio = tipo === "reembolso" && Boolean(form.solicitacao_relatorio_id);
  const vooRelatorio = dadosOpcoes.voos.find((v) =>
    v.aeronave_id === form.aeronave_id &&
    (form.solicitacao_voo_id
      ? v.solicitacao_voo_id === form.solicitacao_voo_id
      : v.numero_voo === form.numero_voo),
  );
  const vooEmprestimo = vooRelatorio?.voo_emprestado === true || vooRelatorio?.voo_emprestado === 1;
  const cotistaTomadorEmprestimo: CotistaAeronave | null =
    vooEmprestimo && vooRelatorio?.cotista_tomador_id
      ? {
          id: vooRelatorio.cotista_tomador_id,
          aeronave_id: vooRelatorio.aeronave_id || form.aeronave_id,
          cliente_id: vooRelatorio.tomador_cliente_id || null,
          socio_id: vooRelatorio.tomador_socio_id || null,
          percentual_sociedade: 0,
          nome: vooRelatorio.tomador_nome || "Tomador do voo",
          email: vooRelatorio.tomador_email || undefined,
          holding_id: null,
          eh_holding: vooRelatorio.tomador_socio_id ? 1 : 0,
        }
      : null;
  const cotistasParaRateio =
    cotistaTomadorEmprestimo && !cotistas.some((cotista) => cotista.id === cotistaTomadorEmprestimo.id)
      ? [...cotistas, cotistaTomadorEmprestimo]
      : cotistas;
  const cotistaRelatorio =
    vooRelatorio?.solicitacao_relatorio_id && vooRelatorio.cliente_id && !vooRelatorio.socio_id
      ? cotistas.find((c) => !c.eh_holding && c.cliente_id === vooRelatorio.cliente_id)
      : undefined;
  const categoriaViagemShare = dadosOpcoes.categorias.find(
    (c) => c.id === "64fb90ae-dc29-4468-a2b3-1578f5c9bd06" && String(c.tipo || "").toUpperCase() === "SAIDA",
  );
  const marcarRelatorio = (marcado: boolean) => {
    if (
      marcado &&
      (!cotistaRelatorio || !vooRelatorio?.solicitacao_relatorio_id || vooRelatorio.relatorio_fechado || !categoriaViagemShare)
    ) {
      return;
    }
    setModoConclusao("programar");
    setVincularDespesaExistente(false);
    setOrigemDespesa("");
    setDespesasOrigem([]);
    setForm((atual) => ({
      ...atual,
      solicitacao_relatorio_id: marcado ? vooRelatorio?.solicitacao_relatorio_id || "" : "",
      cotista_ids: marcado && cotistaRelatorio ? [cotistaRelatorio.id] : atual.cotista_ids,
      rateio_linhas: marcado && cotistaRelatorio ? [{ cotista_id: cotistaRelatorio.id, percentual: "100" }] : atual.rateio_linhas,
      origem_tipo: "",
      origem_id: "",
      tipo_rateio: marcado ? "FIXO" : atual.tipo_rateio,
      categoria_id: marcado ? categoriaViagemShare?.id || "" : "",
      categoria_nome: marcado ? categoriaViagemShare?.nome || "" : "",
      grupo_categoria: marcado ? ((categoriaViagemShare?.grupo_categoria || "DESPESAS REEMBOLSÁVEIS") as Categoria) : atual.grupo_categoria,
      pago_por: marcado ? "share" : atual.pago_por,
      subcategoria_1: "",
      subcategoria_2: "",
      subcategoria_3: "",
      subcategoria_4: "",
      anexos: atual.anexos.map((a) => ({ ...a, cotista_id: marcado ? undefined : a.cotista_id })),
    }));
  };
  const cotistasSelecionados = cotistasParaRateio.filter((c) => form.cotista_ids.includes(c.id));
  const categoriaSelecionada = dadosOpcoes.categorias_cliente.find((categoria) => categoria.id === form.categoria_id);
  const categoriaShareSelecionada = dadosOpcoes.categorias.find((categoria) => categoria.id === form.categoria_id);
  const subcategorias = camposSubcategoria.flatMap((campo) => {
    const nome = categoriaSelecionada?.[campo]?.trim();
    return nome ? [{ campo, nome }] : [];
  });
  const subcategoriaObrigatoria = tipo !== "share" && !vinculoRelatorio && subcategorias.length > 0;
  const periodicidadeExigeEscolha =
    tipo !== "share" && !vinculoRelatorio && sugerirPeriodicidadeCategoria(categoriaSelecionada?.nome).exigeEscolha;
  const temSubcategoriaSelecionada = camposSubcategoria.some((campo) => Boolean(form[campo]));
  const anexosEncontrados = useMemo(() => {
    const registros: FonteAnexo[] =
      origemAnexo === "recibos"
        ? fontesAnexos.recibos
        : origemAnexo === "relatorios"
          ? fontesAnexos.relatorios
          : fontesAnexos.abastecimentos;
    const termo = buscaAnexo.trim().toLowerCase();
    const textoBusca = (item: FonteAnexo) =>
      origemAnexo === "abastecimentos"
        ? [
            item.numero_voo,
            item.trecho,
            item.cotista_nome,
            item.data,
            dataBr(item.data),
            item.local,
            item.matricula_registro,
            item.fornecedor,
            item.numero_comanda && `comanda ${item.numero_comanda}`,
            item.numero_nf && `nf ${item.numero_nf}`,
            item.numero_nf && `n.f. ${item.numero_nf}`,
            item.numero_nf && `nota fiscal ${item.numero_nf}`,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
        : JSON.stringify(item).toLowerCase();
    return registros
      .filter((item) => quantidadeAnexosFonte(item, origemAnexo) > 0)
      .filter((item) => !termo || textoBusca(item).includes(termo));
  }, [buscaAnexo, fontesAnexos, origemAnexo]);
  const exigeDadosAeronave = exigeCliente || (tipo === "share" && vincularAeronave === true);
  const totalEtapas = 3;
  const tituloEtapa =
    etapa === 0
      ? "Modo da solicitação"
      : etapa === 1
        ? tipo === "share" && !exigeDadosAeronave
          ? "Vinculação da aeronave"
          : tipo === "cliente"
            ? "Aeronave, cotistas e valor"
            : "Aeronave, voo e rateio"
        : etapa === 2
          ? "Dados da despesa"
          : "Revisão e envio";
  const alterar = (campo: keyof Formulario, valor: string | boolean) => setForm((atual) => ({ ...atual, [campo]: valor }));
  const selecionarCategoriaCliente = (id: string, label: string) => {
    const sugestao = sugerirPeriodicidadeCategoria(label);
    setForm((atual) => ({
      ...atual,
      categoria_id: id,
      categoria_nome: label,
      centro_custo: "",
      subcategoria_1: "",
      subcategoria_2: "",
      subcategoria_3: "",
      subcategoria_4: "",
      periodicidade: sugestao.periodicidade ?? (sugestao.exigeEscolha ? "" : atual.periodicidade || "ÚNICO"),
    }));
  };
  const alterarPercentual = (cotistaId: string, bruto: string) =>
    setForm((atual) => {
      const percentual = bruto.replace(",", ".");
      const linhas = atual.cotista_ids.map((id) =>
        id === cotistaId
          ? { cotista_id: id, percentual }
          : atual.rateio_linhas.find((linha) => linha.cotista_id === id) || { cotista_id: id, percentual: "0" },
      );
      return { ...atual, rateio_linhas: linhas };
    });

  const atualizarSelecaoCotistas = (id: string) =>
    setForm((atual) => {
      const todosSelecionados = atual.cotista_ids.length === cotistas.length && cotistas.length > 0;
      const ids =
        id === "__todos__"
          ? todosSelecionados
            ? []
            : cotistas.map((cotista) => cotista.id)
          : atual.cotista_ids.includes(id)
            ? atual.cotista_ids.filter((cotistaId) => cotistaId !== id)
            : [...atual.cotista_ids, id];
      const linhas = rateioProporcional(ids, cotistas);
      return { ...atual, cotista_ids: ids, rateio_linhas: linhas };
    });

  const montarRateioLinhas = () => {
    const linhas = form.rateio_linhas
      .map((linha) => ({
        cotista_id: linha.cotista_id,
        percentual: Number(linha.percentual) || 0,
        percentual_sociedade: Number(cotistasParaRateio.find((cotista) => cotista.id === linha.cotista_id)?.percentual_sociedade || 0),
      }))
      .filter((linha) => linha.percentual > 0);
    return allocateCentavos(
      valorCentavos,
      linhas.map((linha) => linha.percentual),
    ).map((valor, index) => ({
      ...linhas[index],
      valor_centavos: valor,
      fornecedor_id: form.fornecedor_id || null,
      ...(form.origem_tipo && form.origem_id
        ? { origem_tipo: form.origem_tipo, origem_id: form.origem_id }
        : {}),
    }));
  };
  const linhasAlocadas = montarRateioLinhas();

  const validarRateio = () => {
    if (!exigeCliente) return true;
    if (!form.aeronave_id) return false;
    if (
      vinculoRelatorio &&
      (vooRelatorio?.relatorio_fechado ||
        !categoriaViagemShare ||
        !cotistaRelatorio ||
        form.solicitacao_relatorio_id !== vooRelatorio?.solicitacao_relatorio_id ||
        form.cotista_ids.length !== 1 ||
        form.cotista_ids[0] !== cotistaRelatorio.id)
    ) {
      return false;
    }
    if (vooEmprestimo || form.tipo_rateio === "VOO_EMPRESTIMO") {
      const linha = montarRateioLinhas()[0];
      return Boolean(
        tipo === "cliente" &&
        vooEmprestimo &&
        form.tipo_rateio === "VOO_EMPRESTIMO" &&
        vooRelatorio?.cotista_tomador_id &&
        (vooRelatorio.cedente_cliente_id || vooRelatorio.cedente_socio_id) &&
        form.solicitacao_voo_id === vooRelatorio.solicitacao_voo_id &&
        form.cotista_ids.length === 1 &&
        form.cotista_ids[0] === vooRelatorio.cotista_tomador_id &&
        form.rateio_linhas.length === 1 &&
        Math.abs(Number(form.rateio_linhas[0].percentual) - 100) < 0.01 &&
        linha?.cotista_id === vooRelatorio.cotista_tomador_id &&
        linha.valor_centavos === valorCentavos
      );
    }
    const idsValidos = new Set(cotistasParaRateio.map((cotista) => cotista.id));
    const linhas = montarRateioLinhas();
    const percentuaisInformados = form.rateio_linhas.map((linha) => Number(linha.percentual));
    const percentual = percentuaisInformados.reduce((total, item) => total + (Number.isFinite(item) ? item : 0), 0);
    const somaSociedade = linhas.reduce((total, linha) => total + linha.percentual_sociedade, 0);
    const rateioFixoValido =
      form.tipo_rateio !== "FIXO" ||
      form.cotista_ids.length === 1 ||
      somaSociedade <= 0 ||
      linhas.every((linha) => Math.abs(linha.percentual - (linha.percentual_sociedade / somaSociedade) * 100) < 0.01);
    const valor = linhas.reduce((total, linha) => total + linha.valor_centavos, 0);
    const anexosValidos = tipo !== "cliente" || form.anexos.every((anexo) => !anexo.cotista_id || idsValidos.has(anexo.cotista_id));
    const percentuaisValidos = percentuaisInformados.every((item) => Number.isFinite(item) && item >= 0 && item <= 100);
    return (
      linhas.length > 0 &&
      linhas.every((linha) => idsValidos.has(linha.cotista_id)) &&
      percentuaisValidos &&
      anexosValidos &&
      rateioFixoValido &&
      Math.abs(percentual - 100) < 0.01 &&
      valor === valorCentavos
    );
  };

  const montarCorpoEmail = (envio: EnvioPagamento) => {
    const linhas = [
      `Descrição: ${envio.descricao}`,
      `Valor: ${formatarValor(Number(envio.valor))}`,
      `Data da despesa: ${dataBr(envio.data_despesa)}`,
      envio.vencimento ? `Vencimento: ${dataBr(envio.vencimento)}` : "",
      envio.fornecedor ? `Fornecedor: ${envio.fornecedor}` : "",
      envio.cliente_id ? `Cliente: ${envio.cliente_id}` : "",
      envio.aeronave_id ? `Aeronave: ${envio.aeronave_id}` : "",
      envio.observacoes ? `Observações: ${envio.observacoes}` : "",
    ].filter(Boolean);
    return `Prezado(a),\n\nSegue solicitação de pagamento:\n\n${linhas.join("\n")}\n\nAtenciosamente,\nShare Brasil`;
  };

  const salvarNovoFornecedor = async (tipoFornecedor: "agenda" | "combustivel") => {
    const nome = form.fornecedor.trim();
    if (!nome || salvandoFornecedor) return;
    setSalvandoFornecedor(true);
    try {
      const resposta =
        tipoFornecedor === "agenda"
          ? await criarContatoShare({ nome, razao_social: nome, categoria_tipo: "FORNECEDOR" })
          : await criarFornecedorCombustivel(nome);
      const itemBruto = "item" in resposta ? resposta.item : resposta;
      const item = typeof itemBruto === "object" && itemBruto !== null && !Array.isArray(itemBruto) ? (itemBruto as Record<string, unknown>) : {};
      const id = String(item.id ?? "");
      const nomeFornecedor = String(item.apelido || item.nome_completo || item.nome_fornecedor || item.nome || nome);
      setForm((atual) => ({ ...atual, fornecedor_id: id, fornecedor: nomeFornecedor }));
      void refetchFornecedores();
      avisar("success", tipoFornecedor === "agenda" ? "Fornecedor registrado na agenda." : "Fornecedor de combustível salvo com sucesso.");
      setDialogoFornecedor(false);
    } catch (error) {
      avisar("danger", userFacingMessage(error, "Erro ao salvar fornecedor."));
    } finally {
      setSalvandoFornecedor(false);
    }
  };

  const marcarModo = (novoTipo: TipoEnvio) => {
    setErro("");
    setMensagem("");
    if (tipo === novoTipo) {
      setTipo(null);
      setModoNumeroVooCliente(null);
      return;
    }
    setModoNumeroVooCliente(null);
    setModoConclusao("programar");
    setTipo(novoTipo);
    const novoId = crypto.randomUUID();
    const novaChave = crypto.randomUUID();
    setRascunhoId(novoId);
    setChaveRascunho(novaChave);
    chaveRascunhoRef.current = novaChave;
    setStatusSalvamento("ocioso");
    setSalvoEm(null);
    setRascunhoConcluido(false);
    setVincularAeronave(novoTipo === "share" ? null : true);
    setForm({
      ...inicial,
      data_despesa: hoje(),
      grupo_categoria:
        novoTipo === "cliente" ? "CAIXA CLIENTE" : novoTipo === "reembolso" ? "DESPESAS REEMBOLSÁVEIS" : "DESPESAS EMPRESA",
    });
  };

  const continuarRascunho = async (resumo: RascunhoEnvioPagamento) => {
    setRestaurandoRascunho(true);
    try {
      const { rascunho, destinatarios } = await buscarRascunhoEnvioPagamento(resumo.id);
      const dados = JSON.parse(rascunho.dados_json || "{}") as DadosRascunhoEnvio;
      const formSalvo = dados.form;
      if (!formSalvo) throw new Error("O formulário salvo está incompleto.");
      const envioId = String(dados.envioId || rascunho.envio_id || "") || null;
      const idsPorCotista = (dados.enviosPorCotista || {}) as Record<string, string>;
      let envioSalvo: EnvioPagamento | null = null;
      const enviosSalvos: Record<string, EnvioPagamento> = {};
      if (envioId || Object.keys(idsPorCotista).length) {
        const resposta = await buscarEnviosPagamento();
        const porId = new Map<string, EnvioPagamento>(resposta.envios.map((envio) => [envio.id, envio] as const));
        for (const [cotistaId, id] of Object.entries(idsPorCotista)) {
          const encontrado = porId.get(id);
          if (!encontrado) throw new Error("Uma das solicitações vinculadas ao rascunho não foi encontrada.");
          enviosSalvos[cotistaId] = encontrado;
        }
        envioSalvo = envioId ? porId.get(envioId) || null : null;
        if (envioId && !envioSalvo) throw new Error("A solicitação vinculada ao rascunho não foi encontrada.");
      }
      const idsSelecionados = new Set<string>(formSalvo.cotista_ids || []);
      const cotistasSalvos = (dados.cotistasEmail || []).filter((cotista) => !idsSelecionados.size || idsSelecionados.has(cotista.id));
      const cotistasDaAeronave = formSalvo.aeronave_id
        ? (await buscarCotistasAeronave(formSalvo.aeronave_id).catch(() => null))?.cotistas
        : undefined;
      const anexosSalvos: AnexoLinha[] = (dados.anexosEnvioEmail || []).map((anexo) => ({ ...anexo, file: null, uploading: false }));
      const titularPorId = new Map((formSalvo.anexos || []).map((anexo) => [anexo.id, anexo.cotista_id]));
      for (const anexo of anexosSalvos) {
        if (!anexo.cotista_id && titularPorId.get(anexo.id)) anexo.cotista_id = titularPorId.get(anexo.id);
      }
      setTipo(rascunho.tipo_envio);
      setEtapa(rascunho.etapa_atual);
      setForm({
        ...formSalvo,
        tipo_rateio: normalizarTipoRateio(formSalvo.tipo_rateio),
        anexos: (formSalvo.anexos || []).map((anexo) => ({ ...anexo, file: null, uploading: false })),
      });
      setVincularAeronave(dados.vincularAeronave ?? null);
      setModoNumeroVooCliente(dados.modoNumeroVooCliente ?? null);
      setModoConclusao(dados.modoConclusao ?? (dados.envioId || rascunho.envio_id ? "programar_email" : "programar"));
      setOrigemDespesa(dados.origemDespesa || "");
      setVincularDespesaExistente(dados.vincularDespesaExistente ?? Boolean(dados.origemDespesa));
      setEnvioRecemCriado(envioSalvo ? { ...envioSalvo, tipo: rascunho.tipo_envio } : null);
      setEnviosPorCotista(
        Object.fromEntries(Object.entries(enviosSalvos).map(([cotistaId, envio]) => [cotistaId, { ...envio, tipo: rascunho.tipo_envio }])),
      );
      setEnvioConvertido(Boolean(dados.envioConvertido || String(envioSalvo?.status).toUpperCase() === "CONVERTIDO"));
      setAssunto(dados.assunto || "");
      setCorpoEmail(dados.corpoEmail || "");
      setDestinatario(dados.destinatario || "");
      setNomeDestinatario(dados.nomeDestinatario || "");
      setAnexosSelecionados(dados.anexosSelecionados || []);
      setAnexosPorCotista(dados.anexosPorCotista || {});
      setAnexosEnvioEmail(anexosSalvos);
      setArquivosPersistidos(dados.arquivosPersistidos || []);
      setCotistasEmail(cotistasSalvos);
      setCotistas(cotistasDaAeronave ?? cotistasSalvos);
      setEmailsPorCotista(dados.emailsPorCotista || {});
      setRascunhosEmailPorCotista(dados.rascunhosEmailPorCotista || {});
      const statusRestaurados: Record<string, string> = {
        ...dados.statusEmailCotista,
        ...Object.fromEntries(destinatarios.map((destinatarioItem) => [destinatarioItem.cotista_id, destinatarioItem.status])),
      };
      emailsConfirmadosRef.current.set(
        rascunho.id,
        Object.fromEntries(Object.entries(statusRestaurados).filter(([, status]) => status === "ENVIADO")),
      );
      if (dados.envioConvertido || String(envioSalvo?.status).toUpperCase() === "CONVERTIDO") enviosConvertidosRef.current.add(rascunho.id);
      if (rascunho.status === "CONCLUIDO") rascunhosFinalizadosRef.current.add(rascunho.id);
      setStatusEmailCotista(statusRestaurados);
      setEmailsEnviados(Object.entries(statusRestaurados).filter(([, status]) => status === "ENVIADO").map(([id]) => id));
      setRascunhoConcluido(rascunho.status === "CONCLUIDO");
      setRascunhoId(rascunho.id);
      setChaveRascunho(rascunho.idempotency_key);
      chaveRascunhoRef.current = rascunho.idempotency_key;
      setSalvoEm(rascunho.atualizado_em);
      setStatusSalvamento("salvo");
      setErro("");
      setMensagem("");
      setVincularDespesaExistente(false);
      setOrigemDespesa("");
      setDespesasOrigem([]);
      setModalEmail(false);
      fecharHistorico();
    } catch (cause) {
      avisar("danger", userFacingMessage(cause, "Não foi possível abrir o rascunho."));
    } finally {
      setRestaurandoRascunho(false);
    }
  };

  const excluirRascunho = async (rascunho: RascunhoEnvioPagamento) => {
    if (excluindoRascunhoId) return;
    setExcluindoRascunhoId(rascunho.id);
    rascunhosExcluidosRef.current.add(rascunho.id);
    try {
      await filaSalvamento.current;
      await excluirRascunhoEnvioPagamento(rascunho.id);
      setRascunhos((atuais) => atuais.filter((item) => item.id !== rascunho.id));
      if (rascunhoId === rascunho.id) {
        setTipo(null);
        setEnvioRecemCriado(null);
        setEnviosPorCotista({});
        setEnvioConvertido(false);
        setModalEmail(false);
        setRascunhoId(null);
        setChaveRascunho(null);
        chaveRascunhoRef.current = null;
        setRascunhoConcluido(false);
        setStatusSalvamento("ocioso");
      }
      setRascunhoParaExcluir(null);
      avisar("success", "Rascunho excluído.");
    } catch (cause) {
      rascunhosExcluidosRef.current.delete(rascunho.id);
      avisar("danger", userFacingMessage(cause, "Não foi possível excluir o rascunho."));
    } finally {
      setExcluindoRascunhoId(null);
    }
  };

  const retomarEnvioHistorico = async (envio: EnvioPagamento, abrirEmail = false) => {
    if (envio.solicitacao_relatorio_id && abrirEmail) {
      avisar("info", "O reembolso será enviado pelo relatório de viagem.");
      return;
    }
    if (envioEmRestauracaoId) return;
    setEnvioEmRestauracaoId(envio.id);
    try {
      const { rascunhos: rascunhosAtuais } = await buscarRascunhosEnvioPagamento();
      setRascunhos(rascunhosAtuais);
      const rascunho = rascunhosAtuais.find((item) => item.envio_id === envio.id && item.status.toUpperCase() !== "CONCLUIDO");
      if (rascunho) {
        await continuarRascunho(rascunho);
        if (abrirEmail) {
          setModoConclusao("programar_email");
          setModalEmail(true);
          if (!contatos.length) void carregarContatosEmail();
        }
        return;
      }

      const registro = envio as EnvioPagamento & Record<string, unknown>;
      const rateioSalvo = lerArrayPersistido(registro.rateio_linhas_json ?? registro.rateio_linhas);
      const anexosSalvos = lerArrayPersistido(registro.anexos_json ?? registro.anexos);
      const cotistaIds = rateioSalvo.map((linha) => String(linha.cotista_id || "")).filter(Boolean);
      if (!cotistaIds.length && registro.cotista_id) cotistaIds.push(String(registro.cotista_id));
      const anexosRestaurados: AnexoLinha[] = anexosSalvos.map((anexo, index) => ({
        id: String(anexo.id || `anexo-${envio.id}-${index}`),
        tipo: String(anexo.tipo || "outro") as AnexoLinha["tipo"],
        numero: String(anexo.numero || ""),
        url: typeof anexo.url === "string" ? anexo.url : null,
        storage_key: typeof anexo.storage_key === "string" ? anexo.storage_key : undefined,
        file: null,
        cotista_id: typeof anexo.cotista_id === "string" ? anexo.cotista_id : cotistaIds.length === 1 ? cotistaIds[0] : undefined,
        uploading: false,
      }));
      const valor = Number(envio.valor || 0);
      const dataDespesa = String(envio.data_despesa || hoje()).slice(0, 10);
      const formRestaurado: Formulario = {
        ...inicial,
        descricao: String(envio.descricao || ""),
        valor: Number.isFinite(valor) ? valor.toFixed(2).replace(".", ",") : "",
        data_despesa: dataDespesa,
        vencimento: String(envio.data_vencimento || envio.vencimento || "").slice(0, 10),
        periodicidade: String(envio.periodicidade || "ÚNICO") as Formulario["periodicidade"],
        fornecedor: String(envio.fornecedor || ""),
        cliente_id: String(registro.cliente_id || ""),
        socio_id: String(registro.socio_id || ""),
        cotista_ids: cotistaIds,
        fornecedor_id: String(envio.fornecedor_id || ""),
        categoria_id: String(envio.categoria_id || registro.categoria_cliente_id || ""),
        categoria_nome: String(envio.categoria_nome || ""),
        aeronave_id: String(envio.aeronave_id || ""),
        numero_voo: String(envio.numero_voo || ""),
        solicitacao_voo_id: String(envio.solicitacao_voo_id || ""),
        solicitacao_relatorio_id: envio.solicitacao_relatorio_id || "",
        centro_custo: String(envio.centro_custo || ""),
        subcategoria_1: String(registro.subcategoria_1 || ""),
        subcategoria_2: String(registro.subcategoria_2 || ""),
        subcategoria_3: String(registro.subcategoria_3 || ""),
        subcategoria_4: String(registro.subcategoria_4 || ""),
        tipo_rateio: normalizarTipoRateio(registro.tipo_rateio),
        rateio_linhas: rateioSalvo.map((linha) => ({
          cotista_id: String(linha.cotista_id || ""),
          percentual: String(Number(linha.percentual || 0)),
          valor_centavos: Number(linha.valor_centavos || 0),
        })),
        observacoes: String(envio.observacoes || ""),
        grupo_categoria: String(
          envio.grupo_categoria ||
            (envio.tipo === "cliente" ? "CAIXA CLIENTE" : envio.tipo === "reembolso" ? "DESPESAS REEMBOLSÁVEIS" : "DESPESAS EMPRESA"),
        ) as Categoria,
        tipo_despesa: envio.tipo_despesa === "fixo" ? "fixo" : "variável",
        pago_por: String(envio.pago_por || ""),
        anexos: anexosRestaurados,
      };

      setTipo(envio.tipo);
      setEtapa(Math.min(1, totalEtapas));
      setForm(formRestaurado);
      setVincularAeronave(Boolean(formRestaurado.aeronave_id));
      setModoNumeroVooCliente(envio.tipo === "cliente" ? (formRestaurado.numero_voo ? "com_voo" : "sem_voo") : null);
      setModoConclusao("programar_email");
      setOrigemDespesa("");
      setEnvioRecemCriado(envio);
      setEnviosPorCotista({});
      setEnvioConvertido(Boolean(envio.lancamento_id) || statusChaveConvertido(envio.status));
      setRascunhoId(null);
      setChaveRascunho(null);
      chaveRascunhoRef.current = null;
      setRascunhoConcluido(false);
      setModalEmail(false);
      setAssunto(`Solicitação de pagamento — ${envio.descricao}`);
      setCorpoEmail(montarCorpoEmail(envio));
      setArquivosPersistidos([]);
      setAnexosEnvioEmail(anexosRestaurados);
      setAnexosPorCotista({});
      setAnexosSelecionados(anexosRestaurados.map((anexo) => anexo.id));
      setCotistasEmail([]);
      setEmailsPorCotista({});
      setRascunhosEmailPorCotista({});
      setStatusEmailCotista({});
      setEmailsEnviados([]);
      setCotistas([]);
      setErro("");
      setMensagem("Dados do envio selecionado restaurados. Revise as etapas antes de continuar.");
      let cotistasEmailRestaurados: CotistaAeronave[] = [];
      let emailsRestaurados: Record<string, string> = {};
      let mensagensEmailRestauradas: Record<string, { assunto: string; mensagem: string }> = {};
      const anexosDoEmailRestaurados = anexosRestaurados;
      if (formRestaurado.aeronave_id) {
        const respostaCotistas = await buscarCotistasAeronave(formRestaurado.aeronave_id);
        setCotistas(respostaCotistas.cotistas);
        const idsSelecionados = new Set(cotistaIds);
        const cotistasSelecionadosSalvos = cotistasDoEnvio(respostaCotistas.cotistas, [...idsSelecionados]);
        cotistasEmailRestaurados = cotistasSelecionadosSalvos;
        emailsRestaurados = Object.fromEntries(cotistasSelecionadosSalvos.map((cotista) => [cotista.id, cotista.email || ""]));
        mensagensEmailRestauradas = Object.fromEntries(
          cotistasSelecionadosSalvos.map((cotista) => [
            cotista.id,
            {
              assunto: `Solicitação de pagamento — ${envio.descricao} — ${cotista.nome}`,
              mensagem: `Olá, ${cotista.nome}.\n\nEncaminho os documentos referentes à despesa “${envio.descricao}”.\n\nAtenciosamente, Share Brasil`,
            },
          ]),
        );
        setAnexosEnvioEmail(anexosDoEmailRestaurados);
        setCotistasEmail(cotistasSelecionadosSalvos);
        setEmailsPorCotista(emailsRestaurados);
        setRascunhosEmailPorCotista(mensagensEmailRestauradas);
      }
      if (abrirEmail) {
        const id = crypto.randomUUID();
        const chave = crypto.randomUUID();
        const dados = {
          form: {
            ...formRestaurado,
            anexos: formRestaurado.anexos.map(({ file: _file, uploading: _uploading, uploadError: _uploadError, ...anexo }) => anexo),
          },
          vincularAeronave: Boolean(formRestaurado.aeronave_id),
          modoNumeroVooCliente: envio.tipo === "cliente" ? (formRestaurado.numero_voo ? "com_voo" : "sem_voo") : null,
          modoConclusao: "programar_email",
          origemDespesa: "",
          vincularDespesaExistente: false,
          envioId: envio.id,
          enviosPorCotista: {},
          envioConvertido: Boolean(envio.lancamento_id) || statusChaveConvertido(envio.status),
          assunto: `Solicitação de pagamento — ${envio.descricao}`,
          corpoEmail: montarCorpoEmail(envio),
          destinatario: "",
          nomeDestinatario: "",
          anexosSelecionados: anexosRestaurados.map((anexo) => anexo.id),
          anexosPorCotista: {},
          arquivosPersistidos: [],
          anexosEnvioEmail: anexosDoEmailRestaurados.map(({ file: _file, uploading: _uploading, uploadError: _uploadError, ...anexo }) => anexo),
          cotistasEmail: cotistasEmailRestaurados,
          emailsPorCotista: emailsRestaurados,
          rascunhosEmailPorCotista: mensagensEmailRestauradas,
          statusEmailCotista: {},
        };
        const resposta = await salvarRascunhoEnvioPagamento({
          id,
          tipo_envio: envio.tipo,
          etapa_atual: totalEtapas,
          dados,
          idempotency_key: chave,
          envio_id: envio.id,
          status: "EMAIL_PENDENTE",
          destinatarios: cotistasEmailRestaurados
            .filter((cotista) => envio.tipo !== "cliente" || anexosDoEmailRestaurados.some((anexo) => anexoAplicaAoCotista(anexo, cotista.id)))
            .map((cotista) => cotista.id),
        });
        setRascunhoId(id);
        setChaveRascunho(chave);
        chaveRascunhoRef.current = chave;
        setStatusSalvamento("salvo");
        setSalvoEm(resposta.atualizado_em);
        setRascunhos((atuais) => [
          {
            id,
            tipo_envio: envio.tipo,
            etapa_atual: totalEtapas,
            dados_json: JSON.stringify(dados),
            idempotency_key: chave,
            envio_id: envio.id,
            status: "EMAIL_PENDENTE",
            atualizado_em: resposta.atualizado_em,
          },
          ...atuais.filter((rascunho) => rascunho.id !== id),
        ]);
        setAnexosEnvioEmail(anexosDoEmailRestaurados);
        setModoConclusao("programar_email");
        setModalEmail(true);
        if (!contatos.length) void carregarContatosEmail();
      }
      fecharHistorico();
      avisar("success", abrirEmail ? "Envio de e-mail aberto." : "Envio pendente aberto com os dados salvos.");
    } catch (cause) {
      avisar("danger", userFacingMessage(cause, "Não foi possível retomar o envio pendente."));
    } finally {
      setEnvioEmRestauracaoId(null);
    }
  };

  const trocarModo = () => {
    setEtapa(0);
    setTipo(null);
    setModoNumeroVooCliente(null);
    setVincularAeronave(null);
    setVincularDespesaExistente(false);
    setOrigemDespesa("");
    setDespesasOrigem([]);
    setForm((atual) => ({ ...atual, origem_tipo: "", origem_id: "" }));
    setErro("");
  };

  const selecionarVoo = (numeroVoo: string) => {
    setOrigemDespesa("");
    setDespesasOrigem([]);
    const voo = dadosOpcoes.voos.find((item) => item.numero_voo === numeroVoo);
    setForm((atual) => {
      const aeronaveMudou = Boolean(voo?.aeronave_id && voo.aeronave_id !== atual.aeronave_id);
      return {
        ...atual,
        numero_voo: numeroVoo,
        solicitacao_voo_id: "",
        aeronave_id: voo?.aeronave_id || atual.aeronave_id,
        origem_tipo: "",
        origem_id: "",
        cotista_ids: aeronaveMudou ? [] : atual.cotista_ids,
        rateio_linhas: aeronaveMudou ? [] : atual.rateio_linhas,
      };
    });
  };

  const selecionarAeronaveCliente = (aeronaveId: string) => {
    setOrigemDespesa("");
    setDespesasOrigem([]);
    setCotistas([]);
    setModoNumeroVooCliente(null);
    setForm((atual) => ({
      ...atual,
      aeronave_id: aeronaveId,
      numero_voo: "",
      solicitacao_voo_id: "",
      solicitacao_relatorio_id: "",
      origem_tipo: "",
      origem_id: "",
      cotista_ids: [],
      rateio_linhas: [],
      valor: "",
      fornecedor: "",
      fornecedor_id: "",
      categoria_id: "",
      categoria_nome: "",
      anexos: [],
    }));
  };

  const selecionarModoNumeroVooCliente = (modo: "com_voo" | "sem_voo") => {
    setModoNumeroVooCliente(modo);
    setOrigemDespesa("");
    setDespesasOrigem([]);
    setForm((atual) => ({
      ...atual,
      numero_voo: "",
      solicitacao_voo_id: "",
      solicitacao_relatorio_id: "",
      origem_tipo: "",
      origem_id: "",
      cotista_ids: [],
      rateio_linhas: [],
      anexos: [],
    }));
    if (modo === "sem_voo" && form.aeronave_id) void carregarCotistas(form.aeronave_id);
    else setCotistas([]);
  };

  const selecionarVooCliente = async (numeroVoo: string) => {
    setOrigemDespesa("");
    setDespesasOrigem([]);
    const voo = dadosOpcoes.voos.find((item) =>
      item.aeronave_id === form.aeronave_id &&
      (item.solicitacao_voo_id === numeroVoo || item.numero_voo === numeroVoo),
    );
    const emprestado = voo?.voo_emprestado === true || voo?.voo_emprestado === 1;
    setForm((atual) => ({
      ...atual,
      numero_voo: voo?.numero_voo || numeroVoo,
      solicitacao_voo_id: voo?.solicitacao_voo_id || "",
      solicitacao_relatorio_id: "",
      origem_tipo: "",
      origem_id: "",
      tipo_rateio: emprestado ? "VOO_EMPRESTIMO" : atual.tipo_rateio === "VOO_EMPRESTIMO" ? "FIXO" : atual.tipo_rateio,
      cotista_ids: emprestado && voo?.cotista_tomador_id ? [voo.cotista_tomador_id] : [],
      rateio_linhas: emprestado && voo?.cotista_tomador_id
        ? [{ cotista_id: voo.cotista_tomador_id, percentual: "100" }]
        : [],
      valor: "",
      fornecedor: "",
      fornecedor_id: "",
      categoria_id: "",
      categoria_nome: "",
      anexos: [],
    }));
    if (!numeroVoo || !form.aeronave_id) return;
    try {
      const resposta = await buscarCotistasAeronave(form.aeronave_id);
      setCotistas(resposta.cotistas);
    } catch {
      setErro("Não foi possível carregar os cotistas da aeronave.");
    }
  };

  const encontrarCategoriaCombustivel = () =>
    tipo === "share"
      ? dadosOpcoes.categorias.find((categoria) => {
          const nome = normalizarNomeCategoria(categoria.nome);
          const grupo = normalizarNomeCategoria(categoria.grupo_categoria);
          return nome.includes("COMBUST") || nome.includes("ABASTEC") || grupo.includes("COMBUST") || grupo.includes("ABASTEC");
        })
      : dadosOpcoes.categorias_cliente.find((categoria) => {
          const nome = normalizarNomeCategoria(categoria.nome);
          return nome.includes("COMBUST") || nome.includes("ABASTEC");
        });
  const encontrarGrupoCategoria = (categoriaId: string) =>
    tipo === "share" ? dadosOpcoes.categorias.find((categoria) => categoria.id === categoriaId)?.grupo_categoria : undefined;

  const selecionarOrigemDespesa = async (origem: OrigemDespesaEnvio | "") => {
    setOrigemDespesa(origem);
    setDespesasOrigem([]);
    setForm((atual) => ({ ...atual, origem_tipo: "", origem_id: "" }));
    if (!origem || !form.aeronave_id) return;
    setCarregandoOrigem(true);
    try {
      const resposta = await buscarDespesasOrigemEnvio(form.aeronave_id, form.numero_voo || undefined, origem);
      setDespesasOrigem(resposta.registros);
      if (!resposta.registros.length) {
        avisar("info", `Não há despesas dessa origem para ${form.numero_voo ? "este voo e " : ""}esta aeronave.`);
      }
    } catch (cause) {
      avisar("danger", userFacingMessage(cause, "Não foi possível buscar as despesas da origem."));
    } finally {
      setCarregandoOrigem(false);
    }
  };

  const selecionarDespesaOrigem = (
    id: string,
    registrosDisponiveis: DespesaOrigemEnvio[] = despesasOrigem,
    origemSelecionada: OrigemDespesaEnvio | "" = origemDespesa,
    tipoSelecionado: TipoEnvio | null = tipo,
  ) => {
    const item = registrosDisponiveis.find((despesa) => despesa.id === id);
    if (!item) return;
    const abastecimentoSelecionado = origemSelecionada === "ABASTECIMENTO";
    const fonteAbastecimento = abastecimentoSelecionado
      ? fontesAnexos.abastecimentos.find((fonte) => fonte.id === item.id)
      : undefined;
    const dataAbastecimento = abastecimentoSelecionado
      ? item.data_despesa?.slice(0, 10) || fonteAbastecimento?.data?.slice(0, 10) || ""
      : "";
    const aeronaveDaOrigem = dadosOpcoes.aeronaves.find((aeronave) => aeronave.id === item.aeronave_id);
    const cotistaDaOrigem = cotistasSelecionados.length === 1 ? cotistasSelecionados[0].nome : "";
    const descricaoDaOrigem = abastecimentoSelecionado
      ? descricaoAbastecimento(
          {
            local: item.local || fonteAbastecimento?.local,
            trecho: item.trecho || fonteAbastecimento?.trecho,
            data: dataAbastecimento || fonteAbastecimento?.data,
            matricula_registro: item.matricula_registro || fonteAbastecimento?.matricula_registro || aeronaveDaOrigem?.matricula_registro,
            cotista_nome: item.cotista_nome || fonteAbastecimento?.cotista_nome || cotistaDaOrigem,
          },
          aeronaveDaOrigem?.matricula_registro,
          cotistaDaOrigem,
        )
      : "";
    const urls: Array<{ key: keyof DespesaOrigemEnvio; tipo: AnexoLinha["tipo"]; numero?: string | null }> = [
      { key: "url_demonstrativo", tipo: "demonstrativo" },
      { key: "url_nf", tipo: "nf", numero: item.numero_nf },
      { key: "url_recibo", tipo: "recibo", numero: item.numero_recibo },
      { key: "url_boleto", tipo: "boleto" },
      { key: "url_doc", tipo: "outro" },
      { key: "comanda_url", tipo: "comanda", numero: item.numero_comanda },
      { key: "nota_url", tipo: "nf", numero: item.numero_nf },
      { key: "boleto_url", tipo: "boleto" },
      { key: "pdf_url", tipo: "demonstrativo", numero: item.numero_relatorio },
    ];
    const documentosPrincipais: AnexoLinha[] = urls.flatMap(({ key, tipo: anexoTipo, numero }) => {
      const url = item[key];
      return typeof url === "string" && url ? [{ id: crypto.randomUUID(), tipo: anexoTipo, numero: numero || "", url, file: null }] : [];
    });
    const documentosRateio: AnexoLinha[] = (item.anexos_rateio || []).flatMap((anexo) => [
      { url: anexo.comanda_url, tipo: "comanda" as const, numero: anexo.numero_comanda, cotista_id: anexo.cotista_id },
      { url: anexo.nota_url, tipo: "nf" as const, numero: anexo.numero_nf, cotista_id: anexo.cotista_id },
      { url: anexo.boleto_url, tipo: "boleto" as const, numero: "", cotista_id: anexo.cotista_id },
    ].flatMap((documento) => typeof documento.url === "string" && documento.url
      ? [{ id: crypto.randomUUID(), tipo: documento.tipo, numero: documento.numero || "", url: documento.url, file: null, cotista_id: documento.cotista_id }]
      : []));
    const documentos = [...documentosPrincipais, ...documentosRateio].filter((documento, index, todos) =>
      todos.findIndex((itemAnexo) => itemAnexo.url === documento.url && itemAnexo.cotista_id === documento.cotista_id) === index,
    );
    const categoriaCombustivel = abastecimentoSelecionado ? encontrarCategoriaCombustivel() : undefined;
    const categoriaExistente =
      tipoSelecionado === "share" && abastecimentoSelecionado
        ? undefined
        : dadosOpcoes.categorias_cliente.find(
            (opcao) => normalizarNomeCategoria(opcao.nome) === normalizarNomeCategoria(item.grupo_categoria || item.categoria_nome),
          );
    const categoria = categoriaCombustivel || categoriaExistente;
    const grupoCategoriaCombustivel = categoriaCombustivel ? encontrarGrupoCategoria(categoriaCombustivel.id) : undefined;
    const gruposValidos: Categoria[] = [
      "FOLHA DE PAGAMENTO",
      "DESPESAS EMPRESA",
      "DESPESAS EMPRESA-BANCO",
      "DESPESAS PARTICULARES",
      "IMPOSTOS",
      "RECEITAS OPERACIONAIS",
      "CAIXA CLIENTE",
      "DESPESAS REEMBOLSÁVEIS",
      "REEMBOLSOS ENTRADAS",
    ];
    const origemTipo = origemSelecionada === "ABASTECIMENTO" ? "ABASTECIMENTO" : origemSelecionada === "RECIBOS" ? "RECIBO" : "RELATORIO_VIAGEM";
    setForm((atual) => ({
      ...atual,
      origem_tipo: origemTipo,
      origem_id: item.id,
      descricao: String(
        descricaoDaOrigem ||
          item.descricao ||
          item.numero_recibo ||
          item.numero_relatorio ||
          (origemSelecionada === "ABASTECIMENTO" ? "Abastecimento" : origemSelecionada === "RECIBOS" ? "Recibo" : "Despesa de viagem"),
      ),
      valor: item.valor == null ? atual.valor : Number(item.valor).toFixed(2).replace(".", ","),
      data_despesa: dataAbastecimento || item.data_despesa?.slice(0, 10) || atual.data_despesa,
      vencimento: dataAbastecimento || atual.vencimento,
      periodicidade: abastecimentoSelecionado ? "EVENTUAL" : atual.periodicidade,
      fornecedor: item.fornecedor || atual.fornecedor,
      fornecedor_id: item.fornecedor_id || fonteAbastecimento?.fornecedor_id || "",
      categoria_id: categoria?.id || atual.categoria_id,
      categoria_nome: categoria?.nome || item.categoria_nome || atual.categoria_nome,
      grupo_categoria: grupoCategoriaCombustivel
        ? (grupoCategoriaCombustivel as Categoria)
        : gruposValidos.includes(item.grupo_categoria as Categoria)
          ? (item.grupo_categoria as Categoria)
          : atual.grupo_categoria,
      anexos: documentos.length ? documentos : atual.anexos,
    }));
    if (abastecimentoSelecionado && !categoria) {
      avisar("danger", "Não encontrei a categoria Combustíveis nas opções disponíveis.");
    }
  };

  const podeAvancar = () => {
    if (etapa === 0) return Boolean(tipo);
    if (etapa === 1) {
      const dadosDeRateioValidos =
        !exigeDadosAeronave || Boolean(form.aeronave_id && form.cotista_ids.length && (tipo === "share" || validarRateio()));
      const valorDiretoValido = (tipo !== "cliente" && tipo !== "reembolso") || valorInformado > 0;
      const modoVooValido = (tipo !== "cliente" && tipo !== "reembolso") || Boolean(modoNumeroVooCliente);
      return (tipo !== "share" || vincularAeronave !== null) && dadosDeRateioValidos && valorDiretoValido && modoVooValido;
    }
    if (etapa === 2) {
      return Boolean(
        form.descricao.trim() &&
          valorInformado > 0 &&
          Boolean(vinculoRelatorio ? categoriaViagemShare?.id : form.categoria_id) &&
          (!subcategoriaObrigatoria || temSubcategoriaSelecionada) &&
          (!periodicidadeExigeEscolha || form.periodicidade) &&
          (tipo === "share" || vinculoRelatorio ? Boolean(form.vencimento) : true),
      );
    }
    return (
      valorInformado > 0 &&
      validarRateio() &&
      (!subcategoriaObrigatoria || temSubcategoriaSelecionada) &&
      (!periodicidadeExigeEscolha || form.periodicidade)
    );
  };

  const proxima = async () => {
    setErro("");
    if (!podeAvancar()) {
      setErro(
        etapa === 0
          ? "Marque um modo de solicitação para continuar."
          : etapa === 1
            ? tipo === "share" && vincularAeronave === null
              ? "Informe se deseja vincular uma aeronave à despesa."
              : (tipo === "cliente" || tipo === "reembolso") && !modoNumeroVooCliente
                ? "Selecione se a despesa terá número de voo."
                : tipo === "cliente" && form.aeronave_id && form.cotista_ids.length && valorInformado <= 0
                  ? "Informe o valor da despesa depois de selecionar a aeronave e os cotistas."
                  : "Selecione a aeronave e pelo menos um cotista."
            : etapa === 2 && subcategoriaObrigatoria && !temSubcategoriaSelecionada
              ? "Selecione a subcategoria da categoria do cliente."
              : etapa === 2 && periodicidadeExigeEscolha && !form.periodicidade
                ? "Selecione a periodicidade para esta categoria."
                : etapa === 2 && form.descricao.trim() && valorInformado > 0 && !form.categoria_id
                  ? "Selecione o grupo categoria da despesa."
                  : "Informe descrição e valor da despesa.",
      );
      return;
    }
    const proximaEtapa = Math.min(totalEtapas, etapa + 1);
    setEtapa(proximaEtapa);
    if (tipo) await persistirRascunho({ etapa: proximaEtapa }).catch(() => avisar("danger", "Não foi possível salvar o rascunho."));
  };

  const anterior = async () => {
    setErro("");
    const etapaAnterior = Math.max(0, etapa - 1);
    setEtapa(etapaAnterior);
    if (tipo) await persistirRascunho({ etapa: etapaAnterior }).catch(() => avisar("danger", "Não foi possível salvar o rascunho."));
  };

  const enviar = async () => {
    if (envioRecemCriado) {
      if (envioRecemCriado.solicitacao_relatorio_id) {
        await concluirProgramacaoSemEmail();
        return;
      }
      if (envioRecemCriado.tipo === "share") {
        avisar("info", "Esta solicitação já foi registrada e permanece pendente de aprovação. Nenhum novo envio foi criado.");
        return;
      }
      setModalEmail(true);
      if (!contatos.length) void carregarContatosEmail();
      return;
    }
    if (!tipo || !podeAvancar()) {
      setErro(
        !form.categoria_id
          ? "Selecione o grupo categoria da despesa antes de programar."
          : "Revise os campos obrigatórios antes de criar o lançamento. Anexos sem cotista selecionado serão compartilhados com todos os cotistas da aeronave.",
      );
      return;
    }
    if (form.anexos.some((anexo) => !anexo.url && !anexo.storage_key && !anexo.uploading)) {
      setErro("Envie ou remova os anexos sem arquivo antes de programar a despesa.");
      return;
    }
    if (uploadsPendentes) {
      setErro("Aguarde a conclusão do envio de todos os anexos antes de programar a despesa.");
      return;
    }
    setSalvando(true);
    setErro("");
    const criados: Record<string, EnvioPagamento> = { ...enviosPorCotista };
    const cotistasComAnexoExclusivo = [...new Set(form.anexos.map((anexo) => anexo.cotista_id).filter((id): id is string => Boolean(id)))];
    const cotistaPagadorReembolso =
      tipo === "reembolso" && !vinculoRelatorio
        ? cotistasComAnexoExclusivo.length === 1
          ? cotistasComAnexoExclusivo[0]
          : cotistasSelecionados.length === 1
            ? cotistasSelecionados[0].id
            : null
        : null;
    // Pagamento único programado no envio de cliente: um único cotista com
    // anexo exclusivo paga a despesa rateada. É apenas pré-preenchimento da
    // baixa e pode ser ajustado no momento do pagamento.
    const cotistaPagadorProgramadoCliente =
      tipo === "cliente" && !vinculoRelatorio && cotistasComAnexoExclusivo.length === 1
        ? cotistasComAnexoExclusivo[0]
        : null;
    if (tipo === "reembolso" && !vinculoRelatorio && !cotistaPagadorReembolso) {
      setErro("Selecione os documentos exclusivos do cotista que fará o pagamento. O reembolso será enviado uma única vez pelo valor integral.");
      setSalvando(false);
      return;
    }
    const cotistasParaCriar =
      tipo === "share"
        ? []
        : cotistasSelecionados.filter(
            (cotista) =>
              linhasAlocadas.some((linha) => linha.cotista_id === cotista.id) &&
              (tipo !== "reembolso" || cotista.id === cotistaPagadorReembolso),
          );
    const progressoLote: Record<string, string> = Object.fromEntries(
      cotistasParaCriar.map((cotista) => [cotista.id, criados[cotista.id] ? "CRIADO" : "PENDENTE"]),
    );
    const persistirProgressoLote = () =>
      persistirRascunho({
        etapa: totalEtapas,
        status: "PREENCHIMENTO",
        dados: { ...construirDadosRascunho(), enviosPorCotista: idsEnviosPorCotista(criados), progressoLote: { ...progressoLote } },
      });
    try {
      const { id: _idRascunho, chave: idempotency_key } = garantirIdentidadeRascunho();
      await persistirProgressoLote();
      const payload =
        tipo === "share"
          ? {
              idempotency_key,
              tipo,
              descricao: form.descricao,
              valor_centavos: valorCentavos,
              data_despesa: form.data_despesa,
              data_vencimento: form.vencimento,
              fornecedor: form.fornecedor,
              fornecedor_id: form.fornecedor_id || null,
              categoria_id: form.categoria_id,
              categoria_cliente_id: null,
              colaborador_id: form.colaborador_id || null,
              categoria_nome: form.categoria_nome,
              grupo_categoria: categoriaShareSelecionada?.grupo_categoria || form.grupo_categoria,
              periodicidade: form.periodicidade,
              aeronave_id: form.aeronave_id,
              ...(form.cotista_ids.length === 1 ? { cotista_id: form.cotista_ids[0] } : {}),
              numero_voo: form.numero_voo,
              observacoes: form.observacoes,
              pago_por: form.pago_por || "share",
              ...numerosDocumento(form.anexos),
              anexos: form.anexos.map(({ id, tipo: anexoTipo, numero, url, storage_key, cotista_id }) => ({
                id,
                tipo: anexoTipo,
                numero,
                url,
                storage_key,
                cotista_id,
              })),
            }
          : {
              idempotency_key,
              tipo,
              descricao: form.descricao,
              valor_centavos: valorCentavos,
              data_despesa: form.data_despesa,
              data_vencimento: form.vencimento,
              cliente_id: "",
              socio_id: "",
              aeronave_id: form.aeronave_id,
              ...(form.cotista_ids.length === 1 ? { cotista_id: form.cotista_ids[0] } : {}),
              numero_voo: form.numero_voo || null,
              solicitacao_voo_id: form.solicitacao_voo_id || null,
              solicitacao_relatorio_id: vinculoRelatorio ? form.solicitacao_relatorio_id : null,
              ...(form.origem_tipo && form.origem_id ? { origem_tipo: form.origem_tipo, origem_id: form.origem_id } : {}),
              observacoes: form.observacoes,
              fornecedor: form.fornecedor,
              fornecedor_id: form.fornecedor_id || null,
              categoria_id: vinculoRelatorio ? categoriaViagemShare?.id : form.categoria_id,
              categoria_cliente_id: tipo === "cliente" ? form.categoria_id : undefined,
              categoria_nome: vinculoRelatorio ? categoriaViagemShare?.nome : form.categoria_nome,
              tipo_caixa: tipo === "cliente" ? "CLIENTE" : "SHARE",
              gera_rateio: exigeCliente,
              pago_diretamente: false,
              grupo_categoria: form.grupo_categoria,
              tipo_despesa: form.tipo_despesa,
              pago_por:
                tipo === "cliente"
                  ? cotistaPagadorProgramadoCliente
                  : tipo === "reembolso" && cotistaPagadorReembolso
                    ? cotistaPagadorReembolso
                    : form.pago_por || "share",
              cotista_pagador_id:
                tipo === "cliente"
                  ? cotistaPagadorProgramadoCliente
                  : tipo === "reembolso"
                    ? cotistaPagadorReembolso
                    : null,
              periodicidade: form.periodicidade,
              ...numerosDocumento(form.anexos),
              anexos: form.anexos.map(({ id, tipo: anexoTipo, numero, url, storage_key, cotista_id }) => ({
                id,
                tipo: anexoTipo,
                numero,
                url,
                storage_key,
                cotista_id,
              })),
              tipo_rateio: form.tipo_rateio,
              subcategoria_1: form.subcategoria_1,
              subcategoria_2: form.subcategoria_2,
              subcategoria_3: form.subcategoria_3,
              subcategoria_4: form.subcategoria_4,
              rateio_linhas: montarRateioLinhas(),
            };
      const payloadDoCotista = (cotistaId: string) => {
        const linha = linhasAlocadas.find((item) => item.cotista_id === cotistaId)!;
        const anexosDoCotista = filtrarAnexosDoCotista(payload.anexos, cotistaId);
        return {
          ...payload,
          idempotency_key: `${idempotency_key}:${cotistaId}`,
          valor_centavos: tipo === "reembolso" ? valorCentavos : linha.valor_centavos,
          cotista_id: cotistaId,
          rateio_linhas:
            tipo === "reembolso"
              ? linhasAlocadas.map((rateio) => ({ ...rateio, percentual_uso: Number(rateio.percentual) }))
              : [{ ...linha, percentual: 100, percentual_uso: Number(linha.percentual) }],
          anexos: vinculoRelatorio
            ? payload.anexos.map((anexo: { cotista_id?: string }) => {
                const { cotista_id: _cotista, ...compartilhado } = anexo;
                return compartilhado;
              })
            : anexosDoCotista,
          ...numerosDocumento(
            vinculoRelatorio ? form.anexos : form.anexos.filter((anexo) => !anexo.cotista_id || anexo.cotista_id === cotistaId),
          ),
        };
      };
      let registros: EnvioPagamento[];
      if (tipo === "share") {
        const registroShare = await criarEnvioPagamento(payload);
        setEnvios((atual) => [registroShare, ...atual]);
        registros = [registroShare];
      } else if (tipo === "cliente" && !vinculoRelatorio) {
        // Uma despesa de cliente rateada é UMA solicitação com o valor total e
        // todas as linhas de rateio. Na conversão, os rateios compartilham o
        // mesmo lançamento, então o Financeiro Cotista mostra uma linha só
        // (com % e valor de cada cotista no detalhe) e a baixa é única.
        // Os anexos por cotista são preservados no envio para o e-mail.
        const chaveEnvioUnico = cotistaPagadorProgramadoCliente ?? cotistasParaCriar[0]?.id;
        const jaCriado = chaveEnvioUnico ? criados[chaveEnvioUnico] : undefined;
        const registroUnico: EnvioPagamento = jaCriado ?? { ...(await criarEnvioPagamento(payload)), tipo };
        if (chaveEnvioUnico) {
          criados[chaveEnvioUnico] = registroUnico;
          cotistasParaCriar.forEach((cotista) => {
            criados[cotista.id] = registroUnico;
            progressoLote[cotista.id] = "CRIADO";
          });
          setEnviosPorCotista({ ...criados });
        }
        setEnvios((atual) => (jaCriado ? atual : [registroUnico, ...atual]));
        await persistirProgressoLote();
        registros = [registroUnico];
      } else {
        for (const cotista of cotistasParaCriar) {
          if (criados[cotista.id]) continue;
          const criado: EnvioPagamento = { ...(await criarEnvioPagamento(payloadDoCotista(cotista.id))), tipo };
          criados[cotista.id] = criado;
          progressoLote[cotista.id] = "CRIADO";
          setEnviosPorCotista({ ...criados });
          setEnvios((atual) => [criado, ...atual]);
          await persistirProgressoLote();
        }
        registros = cotistasParaCriar.map((cotista) => criados[cotista.id]);
      }
      if ((modoConclusao === "programar" && (tipo === "cliente" || tipo === "reembolso")) || vinculoRelatorio) {
        if (tipo === "cliente" && !vinculoRelatorio) {
          // Envio único: converte uma só vez; todos os cotistas compartilham o registro.
          for (const envio of registros.filter(Boolean)) {
            await converterEnvio(envio);
            cotistasParaCriar.forEach((cotista) => {
              if (criados[cotista.id]?.id === envio.id) progressoLote[cotista.id] = "CONVERTIDO";
            });
            await persistirProgressoLote();
          }
        } else {
          for (const cotista of cotistasParaCriar) {
            const envio = criados[cotista.id];
            if (!envio) continue;
            await converterEnvio(envio);
            progressoLote[cotista.id] = "CONVERTIDO";
            await persistirProgressoLote();
          }
        }
      }
      const registro = registros[0];
      setMensagem(
        vinculoRelatorio
          ? "Pagamento programado. A despesa será incluída no relatório após a baixa."
          : exigeCliente
            ? "Solicitação registrada. Revise os destinatários e anexos por cotista."
            : "Lançamento criado corretamente em movimentações.",
      );

      if (exigeCliente && modoConclusao === "programar_email" && !vinculoRelatorio) {
        const documentosEmail = form.anexos;
        const cotistasParaEmail = cotistasParaCriar.filter(
          (cotista) => tipo !== "cliente" || documentosEmail.some((anexo) => anexoAplicaAoCotista(anexo, cotista.id)),
        );
        const emails = Object.fromEntries(
          cotistasParaEmail.map((cotista) => [
            cotista.id,
            cotista.email || contatos.find((contato) => contato.cliente_id === cotista.cliente_id)?.email || "",
          ]),
        );
        const rascunhosEmail = Object.fromEntries(
          cotistasParaEmail.map((cotista) => [
            cotista.id,
            {
              assunto: `Documentos da despesa — ${form.descricao} — ${cotista.nome}`,
              mensagem: `Olá, ${cotista.nome}.\n\nEncaminho os documentos referentes à despesa “${form.descricao}”.\n\nAtenciosamente,\n${assinaturaEmail?.nome || "Share Brasil"}`,
            },
          ]),
        );
        setEnvioRecemCriado({ ...registro, tipo });
        setEnvioConvertido(false);
        setAssunto(`Solicitação de pagamento — ${registro.descricao}`);
        setCorpoEmail(montarCorpoEmail({ ...registro, valor: valorInformado }));
        setAnexosSelecionados(form.anexos.map((anexo) => anexo.id).filter(Boolean));
        setAnexosEnvioEmail(documentosEmail);
        setAnexosPorCotista({});
        setCotistasEmail(cotistasParaEmail);
        setEmailsPorCotista(emails);
        setRascunhosEmailPorCotista(rascunhosEmail);
        setEmailsEnviados([]);
        setStatusEmailCotista({});
        setDestinatario("");
        setNomeDestinatario("");
        const contatoInicial = contatos.find((c) => c.cliente_id === registro.cliente_id);
        if (contatoInicial) {
          setDestinatario(contatoInicial.email);
          setNomeDestinatario(contatoInicial.nome);
        }
        setModalEmail(true);
        if (contatos.length === 0) void carregarContatosEmail();
        await persistirRascunho({
          etapa: totalEtapas,
          envioId: registro.id,
          status: "EMAIL_PENDENTE",
          dados: {
            ...construirDadosRascunho(),
            envioId: registro.id,
            enviosPorCotista: idsEnviosPorCotista(criados),
            assunto: `Solicitação de pagamento — ${registro.descricao}`,
            corpoEmail: montarCorpoEmail({ ...registro, valor: valorInformado }),
            anexosPorCotista: {},
            anexosSelecionados: form.anexos.map((anexo) => anexo.id).filter(Boolean),
            anexosEnvioEmail: documentosEmail.map(({ file: _file, uploading: _uploading, uploadError: _uploadError, ...anexo }) => anexo),
            cotistasEmail: cotistasParaEmail,
            emailsPorCotista: emails,
            rascunhosEmailPorCotista: rascunhosEmail,
            statusEmailCotista: {},
          },
        });
      } else {
        await persistirRascunho({ etapa: totalEtapas, envioId: registro.id, status: "CONCLUIDO" });
        setEnvioRecemCriado(null);
        setEnviosPorCotista({});
      }

      setTipo(null);
      setEtapa(0);
    } catch (cause) {
      const dadosErro = (cause as Error & { responseData?: Record<string, unknown> }).responseData;
      if (errorCode(cause) === "despesa_duplicada" && dadosErro?.duplicata && typeof dadosErro.duplicata === "object") {
        setDuplicataPagamento(dadosErro.duplicata as DespesaDuplicada);
        return;
      }
      const duplicados = (cause as Error & { rateiosDuplicados?: RateioDuplicado[] }).rateiosDuplicados;
      if (duplicados?.length) {
        setRateiosDuplicados(duplicados);
        return;
      }
      const criadosNaTentativa = cotistasParaCriar.filter((cotista) => criados[cotista.id]).length;
      const mensagemErro = userFacingMessage(cause, "Não foi possível criar o lançamento.");
      const mensagemComProgresso =
        mensagemErro +
        (tipo === "cliente" && !vinculoRelatorio
          ? ""
          : criadosNaTentativa > 0
          ? ` ${criadosNaTentativa} de ${cotistasParaCriar.length} lançamentos foram criados. Clique em Programar para criar os restantes.`
          : "");
      setErro(mensagemComProgresso);
      if (errorCode(cause) === "despesa_origem_ja_enviada") avisar("danger", mensagemErro);
    } finally {
      setSalvando(false);
    }
  };

  const fecharModalEmail = () => {
    setModalEmail(false);
    setErroEmail("");
    setSucessoEmail("");
  };

  const selecionarFonteAnexo = (fonte: FonteAnexo) => {
    const cotistaIdPadrao = !vinculoRelatorio && cotistasSelecionados.length === 1 ? cotistasSelecionados[0].id : undefined;
    const abastecimentoSelecionado = origemAnexo === "abastecimentos";
    const origemTipoFonte = origemAnexo === "abastecimentos"
      ? "ABASTECIMENTO"
      : origemAnexo === "recibos"
        ? "RECIBO"
        : "RELATORIO_VIAGEM";
    const categoriaCombustivel = abastecimentoSelecionado ? encontrarCategoriaCombustivel() : undefined;
    const grupoCategoriaCombustivel = categoriaCombustivel ? encontrarGrupoCategoria(categoriaCombustivel.id) : undefined;
    const aeronaveSelecionada = dadosOpcoes.aeronaves.find((aeronave) => aeronave.id === form.aeronave_id);
    const cotistaSelecionado = cotistasSelecionados.find((cotista) => cotista.id === cotistaIdPadrao);
    const descricaoDaFonte = abastecimentoSelecionado
      ? descricaoAbastecimento(fonte, aeronaveSelecionada?.matricula_registro, cotistaSelecionado?.nome)
      : "";
    const dataAbastecimento = abastecimentoSelecionado ? fonte.data?.slice(0, 10) || "" : "";
    const novos: AnexoLinha[] =
      origemAnexo === "recibos"
        ? fonte.anexo_id && fonte.arquivo_url
          ? [{ id: `recibo:${fonte.anexo_id}`, tipo: "recibo", numero: fonte.numero_recibo || "", url: fonte.arquivo_url, file: null, cotista_id: cotistaIdPadrao }]
          : []
        : origemAnexo === "relatorios"
          ? fonte.anexo_id && fonte.arquivo_url
            ? [
                {
                  id: `relatorio_pdf:${fonte.anexo_id}`,
                  tipo: "demonstrativo",
                  numero: fonte.numero_relatorio || "",
                  url: fonte.arquivo_url,
                  file: null,
                  cotista_id: cotistaIdPadrao,
                },
              ]
            : []
          : (["comanda", "nota", "boleto"] as const)
              .filter((chave) => Boolean(chave === "comanda" ? fonte.comanda_url : chave === "nota" ? fonte.nota_url : fonte.boleto_url))
              .map((chave) => {
                const tipoAnexo: AnexoLinha["tipo"] = chave === "nota" ? "nf" : chave;
                const url = chave === "comanda" ? fonte.comanda_url : chave === "nota" ? fonte.nota_url : fonte.boleto_url;
                return {
                  id: `abastecimento:${fonte.id}:${chave}`,
                  tipo: tipoAnexo,
                  numero: chave === "comanda" ? fonte.numero_comanda || "" : chave === "nota" ? fonte.numero_nf || "" : "",
                  url: url ?? "",
                  file: null,
                  cotista_id: cotistaIdPadrao,
                };
              });
    setForm((atual) => ({
      ...atual,
      origem_tipo: origemTipoFonte,
      origem_id: fonte.id,
      ...(abastecimentoSelecionado
        ? {
            descricao: descricaoDaFonte,
            data_despesa: dataAbastecimento || atual.data_despesa,
            vencimento: dataAbastecimento || atual.vencimento,
            fornecedor: fonte.fornecedor || atual.fornecedor,
            fornecedor_id: fonte.fornecedor_id || "",
            periodicidade: "EVENTUAL" as Periodicidade,
            ...(categoriaCombustivel
              ? {
                  categoria_id: categoriaCombustivel.id,
                  categoria_nome: categoriaCombustivel.nome,
                  ...(grupoCategoriaCombustivel ? { grupo_categoria: grupoCategoriaCombustivel as Categoria } : {}),
                }
              : {}),
          }
        : {}),
      anexos: [...atual.anexos.filter((anexo) => !novos.some((novo) => novo.id === anexo.id)), ...novos],
    }));
    if (abastecimentoSelecionado && !categoriaCombustivel) {
      avisar("danger", "Não encontrei a categoria Combustíveis nas opções disponíveis.");
    }
    setDialogoAnexos(false);
    setBuscaAnexo("");
  };

  const abrirEnvioCotista = async (cotistaId: string) => {
    if (preparandoCotistaRef.current || emailsEnviados.includes(cotistaId) || statusEmailCotista[cotistaId] === "ENVIADO") return;
    if (!cotistasEmail.some((cotista) => cotista.id === cotistaId)) return;
    preparandoCotistaRef.current = true;
    setPreparandoCotistaId(cotistaId);
    setEnviandoEmail(true);
    setErroEmail("");
    setSucessoEmail("");
    try {
      const envioAlvo = envioDoCotista(cotistaId);
      if (envioAlvo?.tipo === "cliente") await converterEnvio(envioAlvo);
      setCotistaEmailAberto(cotistaId);
    } catch (cause) {
      setErroEmail(userFacingMessage(cause, "Não foi possível preparar o envio."));
    } finally {
      preparandoCotistaRef.current = false;
      setPreparandoCotistaId(null);
      setEnviandoEmail(false);
    }
  };

  const concluirEnvioCotista = async (cotistaId?: string) => {
    if (finalizandoEmailRef.current || !envioRecemCriado || !rascunhoId) return;
    const idRascunhoAtual = rascunhoId;
    const statusConfirmados = {
      ...statusEmailCotista,
      ...emailsConfirmadosRef.current.get(idRascunhoAtual),
      ...(cotistaId ? { [cotistaId]: "ENVIADO" } : {}),
    };
    emailsConfirmadosRef.current.set(idRascunhoAtual, statusConfirmados);
    setEmailsEnviados(Object.keys(statusConfirmados).filter((id) => statusConfirmados[id] === "ENVIADO"));
    setStatusEmailCotista(statusConfirmados);
    const selecionados = cotistasDoEnvio(cotistasEmail, form.cotista_ids).filter(
      (c) =>
        envioRecemCriado.tipo !== "cliente" ||
        anexosSelecionadosDoCotista(anexosEnvioEmail, c.id, anexosSelecionados, anexosPorCotista).length > 0,
    );
    const todosConcluidos = selecionados.length > 0 && selecionados.every((c) => statusConfirmados[c.id] === "ENVIADO");
    finalizandoEmailRef.current = true;
    setEnviandoEmail(true);
    setErroEmail("");
    try {
      await persistirRascunho({
        status: "EMAIL_PENDENTE",
        envioId: envioRecemCriado.id,
        dados: { ...construirDadosRascunho(), cotistasEmail: selecionados, statusEmailCotista: statusConfirmados },
      });
      if (!todosConcluidos) {
        setSucessoEmail("E-mail enviado. Ainda há destinatários selecionados pendentes.");
        return;
      }
      for (const envio of enviosDoRascunho()) {
        await registrarEmailEnvioPagamento(envio.id);
        await converterEnvio(envio);
      }
      enviosConvertidosRef.current.add(idRascunhoAtual);
      setEnvioConvertido(true);
      rascunhosFinalizadosRef.current.add(idRascunhoAtual);
      await persistirRascunho({
        status: "CONCLUIDO",
        envioId: envioRecemCriado.id,
        dados: { ...construirDadosRascunho(), cotistasEmail: selecionados, envioConvertido: true, statusEmailCotista: statusConfirmados },
      });
      setRascunhoConcluido(true);
      setRascunhos((atuais) => atuais.filter((r) => r.id !== idRascunhoAtual));
      avisar("success", "Envio concluído para todos os cotistas selecionados.");
      fecharModalEmail();
    } catch (cause) {
      const msg = `O e-mail já foi enviado. Use “Concluir registro do envio” para atualizar o registro sem reenviar: ${userFacingMessage(cause, "erro desconhecido")}`;
      setErroEmail(msg);
      avisar("warning", msg);
    } finally {
      finalizandoEmailRef.current = false;
      setEnviandoEmail(false);
    }
  };

  const destinatariosSelecionadosEmail = cotistasDoEnvio(cotistasEmail, form.cotista_ids);
  const destinatariosObrigatorios = destinatariosSelecionadosEmail.filter(
    (c) =>
      envioRecemCriado?.tipo !== "cliente" ||
      anexosSelecionadosDoCotista(anexosEnvioEmail, c.id, anexosSelecionados, anexosPorCotista).length > 0,
  );
  const todosEmailsConfirmados =
    destinatariosObrigatorios.length > 0 &&
    destinatariosObrigatorios.every((c) => emailsEnviados.includes(c.id) || statusEmailCotista[c.id] === "ENVIADO");

  const cotistaEmailDialogo = cotistasEmail.find((cotista) => cotista.id === cotistaEmailAberto) ?? null;
  const envioEmailAtual = cotistaEmailDialogo ? envioDoCotista(cotistaEmailDialogo.id) : envioRecemCriado;
  const anexosCotistaEmailDialogo: AnexoEmail[] = cotistaEmailDialogo
    ? anexosSelecionadosDoCotista(anexosEnvioEmail, cotistaEmailDialogo.id, anexosSelecionados, anexosPorCotista).map((anexo) => ({
        id: anexo.id,
        label: anexo.file?.name || anexo.numero || anexo.tipo,
      }))
    : [];
  const prepararArquivosAnexoEmail = async (ids: string[]) =>
    Promise.all(
      ids.map(async (id) => {
        const anexo = anexosEnvioEmail.find((item) => item.id === id);
        if (!anexo) throw new Error("Um dos documentos selecionados não está mais disponível.");
        if (anexo.file) return anexo.file;
        if (!anexo.url) throw new Error(`O documento ${anexo.numero || anexo.tipo} não possui arquivo vinculado.`);
        const blob = await carregarDocumentoFinanceiro(anexo.url);
        const filename = anexo.url.split(/[?#]/, 1)[0].split("/").pop() || `${anexo.tipo}.pdf`;
        return new File([blob], filename, { type: blob.type });
      }),
    );

  const aeronaveSelecionada = dadosOpcoes.aeronaves.find((a) => a.id === form.aeronave_id);
  const somaPercentuaisRateio = form.rateio_linhas.reduce((s, l) => s + Number(l.percentual || 0), 0);

  return (
    <div className={`despesas-theme envio-pagamento route-enter min-w-0 w-full ${historico ? "" : "bg-background py-6 lg:py-10"}`}>
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[10000] flex justify-center px-4">
        <AnimatePresence mode="wait">
          {aviso && (
            <motion.div
              key={aviso.id}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: reduzirMovimento ? 0 : -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduzirMovimento ? 0 : -8 }}
              transition={{ duration: 0.2 }}
            >
              <AnimatedBadge status={aviso.status} className="h-auto max-w-lg whitespace-normal rounded-xl py-1.5 text-left shadow-lg">
                {aviso.texto}
              </AnimatedBadge>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {!historico && (
        <section className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 rounded-3xl bg-muted p-3 sm:p-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {statusSalvamento !== "ocioso" && (
                  <AnimatedBadge
                    status="neutral"
                    size="sm"
                    showIcon={false}
                    className="rounded-full border-transparent bg-secondary px-2.5 py-0.5 text-xs font-normal text-secondary-foreground hover:bg-secondary/80"
                  >
                    {statusSalvamento === "salvando"
                      ? "Salvando…"
                      : salvoEm
                        ? `Salvo às ${new Date(salvoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                        : statusSalvamento === "erro"
                          ? "Falha ao salvar"
                          : "Rascunho"}
                  </AnimatedBadge>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void abrirPaginaHistorico()}
                  disabled={abrindoHistorico || salvando || enviandoEmail}
                >
                  <History className="size-4" />
                  <span className="hidden sm:inline">Histórico</span>
                </Button>
              </div>
            </div>

            {modoConclusao === "programar_email" && envioRecemCriado && envioRecemCriado.tipo !== "share" && (
              <section className="envio-continuar-email rounded-2xl bg-card p-4" aria-label="Envio de e-mail da solicitação">
                <div>
                  <strong>Documentos prontos para envio</strong>
                  <p>
                    {envioRecemCriado.descricao} · Escolha o cotista e revise a prévia antes de enviar.
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">Use as ações no rodapé para concluir a programação ou seguir com o e-mail.</p>
              </section>
            )}

            {/* KPI Banner */}
            <div className="flex flex-col items-start gap-4 rounded-2xl bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <AnimatedBadge
                    status="neutral"
                    size="sm"
                    showIcon={false}
                    className="rounded-full bg-teal-400/10 px-2.5 py-0.5 text-xs font-medium text-teal-400 hover:bg-teal-400/10"
                  >
                    {selecionada?.resumo ?? "Novo envio"}
                  </AnimatedBadge>
                  <span className="text-xs text-muted-foreground">
                    Etapa {etapa + 1} de {totalEtapas + 1} · {tituloEtapa}
                  </span>
                </div>
                <p className="truncate text-xl font-semibold text-foreground sm:text-2xl">
                  {form.descricao.trim() || selecionada?.titulo || "Selecione o modo da solicitação"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {aeronaveSelecionada
                    ? `${aeronaveSelecionada.matricula_registro} · ${aeronaveSelecionada.modelo}${form.numero_voo ? ` · Voo ${form.numero_voo}` : ""}`
                    : "Sem aeronave vinculada"}
                </p>
              </div>
              <div className="flex flex-col items-start gap-0.5 sm:items-end">
                <span className="text-xs font-medium text-muted-foreground">Valor da despesa</span>
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {formatarValor(valorInformado)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {exigeCliente ? `${cotistasSelecionados.length} cotista(s)` : "Caixa Share"}
                </span>
              </div>
            </div>

            {/* Jornada / Stepper */}
            <div className="flex flex-col gap-4 rounded-2xl bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">Fluxo de envio</p>
                {tipo && etapa > 0 && (
                  <Button type="button" variant="ghost" size="sm" onClick={trocarModo}>
                    Trocar modo
                  </Button>
                )}
              </div>

              {/* Desktop horizontal */}
              <div className="hidden items-start justify-between md:flex">
                {etapasFluxo.map((step, index) => {
                  const tituloStep = index === 1 && tipo === "share" ? "Aeronave" : step.titulo;
                  const concluido = index < etapa;
                  const ativo = index === etapa;
                  const leftActive = index > 0 && index <= etapa;
                  const rightActive = index < etapasFluxo.length - 1 && index < etapa;
                  return (
                    <div key={step.id} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex w-full items-center gap-2">
                        <div className={`h-px flex-1 ${index === 0 ? "bg-transparent" : leftActive ? "bg-[var(--app-action)]" : "bg-border"}`} />
                        <div
                          className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                            concluido || ativo
                              ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {index + 1}
                        </div>
                        <div
                          className={`h-px flex-1 ${
                            index === etapasFluxo.length - 1
                              ? "bg-transparent"
                              : rightActive
                                ? "bg-[var(--app-action)]"
                                : "bg-border"
                          }`}
                        />
                      </div>
                      <p className={`text-xs font-medium ${ativo ? "text-foreground" : "text-muted-foreground"}`}>{tituloStep}</p>
                    </div>
                  );
                })}
              </div>

              {/* Mobile vertical */}
              <div className="flex flex-col md:hidden">
                {etapasFluxo.map((step, index) => {
                  const tituloStep = index === 1 && tipo === "share" ? "Aeronave" : step.titulo;
                  const concluido = index < etapa;
                  const ativo = index === etapa;
                  const lineActive = index < etapa;
                  const isLast = index === etapasFluxo.length - 1;
                  return (
                    <div key={step.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                            concluido || ativo
                              ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {index + 1}
                        </div>
                        {!isLast && <div className={`my-1 w-px flex-1 ${lineActive ? "bg-[var(--app-action)]" : "bg-border"}`} />}
                      </div>
                      <div className="pb-4 pt-1">
                        <p className={`text-xs font-medium ${ativo ? "text-foreground" : "text-muted-foreground"}`}>{tituloStep}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Split principal */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
              {/* Coluna principal */}
              <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-2xl bg-card p-5">
                <AnimatedStepPanel etapa={etapa} titulo={etapa === 0 ? undefined : tituloEtapa}>
                  {etapa === 0 && (
                    <div className="flex flex-col gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[.16em] text-muted-foreground dark:!text-[rgba(163,199,253,1)]">
                          Modo da solicitação <sup className="text-primary">*</sup>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Marque um modo. Para trocar, clique na opção ativa para desmarcá-la primeiro.
                        </p>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {opcoesVisiveis.map((opcao) => {
                          const ativo = tipo === opcao.tipo;
                          const Icon = opcao.icon;
                          return (
                            <button
                              type="button"
                              key={opcao.tipo}
                              onClick={() => marcarModo(opcao.tipo)}
                              aria-pressed={ativo}
                              data-tipo={opcao.tipo}
                              className={`envio-modo relative flex h-full w-full items-start gap-2 rounded-xl border px-3 py-3 pr-10 text-left transition-[background-color,border-color,box-shadow] ${
                                ativo
                                  ? ""
                                  : "border-border bg-background/60 hover:border-primary/35 hover:bg-muted/40"
                              }`}
                            >
                              <span
                                className={`envio-modo-radio mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  ativo ? "" : "border-muted-foreground/50"
                                }`}
                              >
                                {ativo && <span className="envio-modo-radio-dot h-2 w-2 rounded-full" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2 text-[12.5px] font-bold text-foreground">{opcao.titulo}</span>
                                {opcao.detalhe && <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">{opcao.detalhe}</span>}
                              </span>
                              <Icon size={16} aria-hidden="true" className={`absolute right-3 top-3 ${ativo ? opcao.cor : "text-muted-foreground"}`} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {etapa > 0 && selecionada && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-primary/30 bg-primary/[.07] px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-primary">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                            {selecionada.titulo}
                          </span>
                          <button type="button" onClick={trocarModo} className="text-[11px] font-bold text-foreground underline-offset-4 hover:underline">
                            Trocar modo
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{selecionada.detalhe}</p>
                      </div>

                      {etapa === 1 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {tipo === "share" && (
                            <div className="rounded-xl border border-primary/25 bg-primary/[.05] p-3.5 sm:col-span-2">
                              <p className="text-[12px] font-bold text-foreground">Deseja vincular uma aeronave nessa despesa?</p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {([true, false] as const).map((opcao) => (
                                  <button
                                    key={String(opcao)}
                                    type="button"
                                    onClick={() => {
                                      setVincularAeronave(opcao);
                                      if (!opcao) {
                                        setForm((atual) => ({ ...atual, aeronave_id: "", cotista_ids: [], rateio_linhas: [], numero_voo: "" }));
                                        setCotistas([]);
                                      }
                                    }}
                                    className={`rounded-lg border px-4 py-2 text-[11px] font-bold transition-colors ${
                                      vincularAeronave === opcao
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border bg-background hover:border-primary/50"
                                    }`}
                                  >
                                    {opcao ? "Sim, vincular" : "Não, seguir sem aeronave"}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {exigeDadosAeronave && (
                            <>
                              {tipo === "cliente" || tipo === "reembolso" ? (
                                <>
                                  <Campo label="Aeronave" obrigatorio>
                                    <SearchableCombobox
                                      items={dadosOpcoes.aeronaves.map((a) => ({ id: a.id, label: `${a.matricula_registro} · ${a.modelo}` }))}
                                      value={form.aeronave_id}
                                      onChange={selecionarAeronaveCliente}
                                      placeholder="Selecione a aeronave"
                                      searchPlaceholder="Buscar matrícula ou modelo"
                                      emptyMessage="Nenhuma aeronave encontrada."
                                    />
                                  </Campo>
                                  <Campo label="Vínculo com voo" obrigatorio>
                                    <div className="flex flex-wrap gap-2">
                                      {(
                                        [
                                          ["com_voo", "Com número de voo"],
                                          ["sem_voo", "Sem número de voo"],
                                        ] as const
                                      ).map(([modo, titulo]) => (
                                        <button
                                          key={modo}
                                          type="button"
                                          aria-pressed={modoNumeroVooCliente === modo}
                                          onClick={() => selecionarModoNumeroVooCliente(modo)}
                                          className={`rounded-lg border px-3 py-2 text-[11px] font-bold transition-colors ${
                                            modoNumeroVooCliente === modo
                                              ? "border-primary bg-primary text-primary-foreground"
                                              : "border-border bg-background hover:border-primary/50"
                                          }`}
                                        >
                                          {titulo}
                                        </button>
                                      ))}
                                    </div>
                                  </Campo>
                                  {modoNumeroVooCliente === "com_voo" && (
                                    <Campo label="Número do voo" obrigatorio>
                                      <SearchableCombobox
                                        items={dadosOpcoes.voos
                                          .filter((voo) => voo.aeronave_id === form.aeronave_id)
                                          .map((voo) => {
                                            const aeronave = dadosOpcoes.aeronaves.find((item) => item.id === voo.aeronave_id);
                                            const rota = [voo.origem, voo.destino].filter(Boolean).join(" → ");
                                            const data = dataBr(voo.ultima_data);
                                            return {
                                              id: voo.solicitacao_voo_id || voo.numero_voo,
                                              label: [voo.numero_voo, aeronave?.matricula_registro, rota, data !== "—" ? data : ""]
                                                .filter(Boolean)
                                                .join("  "),
                                            };
                                          })}
                                        value={
                                          form.solicitacao_voo_id ||
                                          dadosOpcoes.voos.find((voo) => voo.aeronave_id === form.aeronave_id && voo.numero_voo === form.numero_voo)?.solicitacao_voo_id ||
                                          form.numero_voo
                                        }
                                        onChange={selecionarVooCliente}
                                        placeholder="Selecione o voo"
                                        searchPlaceholder="Buscar número do voo, rota ou data"
                                        emptyMessage="Nenhum voo para esta aeronave."
                                        disabled={!form.aeronave_id}
                                      />
                                    </Campo>
                                  )}
                                  {tipo === "reembolso" && modoNumeroVooCliente === "com_voo" && form.numero_voo && (
                                    <label className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3 text-sm sm:col-span-2">
                                      <input
                                        type="checkbox"
                                        className="mt-1 h-4 w-4 accent-primary"
                                        checked={vinculoRelatorio}
                                        disabled={
                                          !vinculoRelatorio &&
                                          (!cotistaRelatorio || Boolean(vooRelatorio?.relatorio_fechado) || !categoriaViagemShare)
                                        }
                                        onChange={(e) => marcarRelatorio(e.target.checked)}
                                      />
                                      <span>
                                        <strong className="block">Incluir no relatório de despesa de viagem</strong>
                                        <span className="text-xs text-muted-foreground">
                                          {vooRelatorio?.relatorio_fechado
                                            ? "O relatório deste voo já foi finalizado ou enviado. Não é possível incluir novas despesas automaticamente."
                                            : !categoriaViagemShare
                                              ? "Categoria de viagem Share não cadastrada."
                                              : cotistaRelatorio
                                                ? "A Share paga agora. O reembolso será cobrado somente no relatório do voo."
                                                : "Disponível quando o voo possui cotista identificado, fora de holding."}
                                        </span>
                                      </span>
                                    </label>
                                  )}
                                  {vinculoRelatorio && (
                                    <p className="text-xs text-muted-foreground sm:col-span-2">
                                      Cotista do voo: {cotistaRelatorio?.nome} · Valor integral, sem cobrança avulsa.
                                    </p>
                                  )}
                                  {modoNumeroVooCliente === "com_voo" && form.numero_voo && !vinculoRelatorio && (
                                    vooEmprestimo ? (
                                      <div role="status" className="rounded-xl border border-primary/25 bg-primary/[.05] p-3 sm:col-span-2">
                                        <p className="text-xs font-bold">VOO DE EMPRÉSTIMO · cobrança integral do tomador</p>
                                        <p className="mt-1 text-[11px] text-muted-foreground">
                                          Tomador: {vooRelatorio?.tomador_nome || "não identificado"} · Cedente: {vooRelatorio?.cedente_nome || "não identificado"}
                                        </p>
                                        {tipo !== "cliente" && (
                                          <p className="mt-1 text-[11px] font-semibold text-rose-500">
                                            Registre despesas de voo emprestado no modo de envio para cliente.
                                          </p>
                                        )}
                                        {!vooRelatorio?.cotista_tomador_id && (
                                          <p className="mt-1 text-[11px] font-semibold text-rose-500">
                                            O tomador não possui um vínculo ativo de cotista; cadastre o vínculo antes de enviar.
                                          </p>
                                        )}
                                        {!vooRelatorio?.cedente_cliente_id && !vooRelatorio?.cedente_socio_id && (
                                          <p className="mt-1 text-[11px] font-semibold text-rose-500">
                                            A reserva não identifica quem cedeu a aeronave.
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                    <Campo label="Cotista(s) da aeronave" obrigatorio>
                                      <SearchableCombobox
                                        items={[
                                          { id: "__todos__", label: "Todos os cotistas — ratear proporcionalmente" },
                                          ...cotistas.map((c) => ({
                                            id: c.id,
                                            label: `${c.nome} · ${Number(c.percentual_sociedade || 0).toFixed(2)}%${c.eh_holding ? " · Holding" : ""}`,
                                          })),
                                        ]}
                                        value={
                                          form.cotista_ids.length === cotistas.length && cotistas.length
                                            ? "__todos__"
                                            : form.cotista_ids.length
                                              ? "__selecionados__"
                                              : ""
                                        }
                                        selectedLabel={form.cotista_ids.length ? `${form.cotista_ids.length} cotista(s) selecionado(s)` : undefined}
                                        selectedValues={[
                                          ...form.cotista_ids,
                                          ...(form.cotista_ids.length === cotistas.length && cotistas.length ? ["__todos__"] : []),
                                        ]}
                                        onChange={atualizarSelecaoCotistas}
                                        placeholder="Selecione cotistas (adicione ou remova)"
                                        searchPlaceholder="Buscar cotista"
                                        disabled={!form.aeronave_id || !cotistas.length}
                                        emptyMessage="Nenhum cotista vinculado a esta aeronave."
                                      />
                                    </Campo>
                                    )
                                  )}
                                  {modoNumeroVooCliente === "sem_voo" && (
                                    <Campo label="Cotista(s) da aeronave" obrigatorio>
                                      <SearchableCombobox
                                        items={[
                                          { id: "__todos__", label: "Todos os cotistas — ratear proporcionalmente" },
                                          ...cotistas.map((c) => ({
                                            id: c.id,
                                            label: `${c.nome} · ${Number(c.percentual_sociedade || 0).toFixed(2)}%${c.eh_holding ? " · Holding" : ""}`,
                                          })),
                                        ]}
                                        value={
                                          form.cotista_ids.length === cotistas.length && cotistas.length
                                            ? "__todos__"
                                            : form.cotista_ids.length
                                              ? "__selecionados__"
                                              : ""
                                        }
                                        selectedLabel={form.cotista_ids.length ? `${form.cotista_ids.length} cotista(s) selecionado(s)` : undefined}
                                        selectedValues={[
                                          ...form.cotista_ids,
                                          ...(form.cotista_ids.length === cotistas.length && cotistas.length ? ["__todos__"] : []),
                                        ]}
                                        onChange={atualizarSelecaoCotistas}
                                        placeholder="Selecione um cotista ou todos"
                                        searchPlaceholder="Buscar cotista"
                                        disabled={!form.aeronave_id || !cotistas.length}
                                        emptyMessage="Nenhum cotista vinculado a esta aeronave."
                                      />
                                    </Campo>
                                  )}
                                </>
                              ) : (
                                <>
                                  <Campo label="Número do voo" rotuloClassName="px-[6px]">
                                    <SearchableCombobox
                                      items={dadosOpcoes.voos.map((voo) => ({ id: voo.numero_voo, label: voo.numero_voo }))}
                                      value={form.numero_voo}
                                      onChange={(id) => selecionarVoo(id)}
                                      placeholder="Selecione ou busque o voo"
                                      searchPlaceholder="Buscar número do voo"
                                      emptyMessage="Nenhum voo encontrado em solicitações de reserva."
                                      allowFreeText
                                    />
                                  </Campo>
                                  <Campo label="Aeronave" obrigatorio>
                                    <SearchableCombobox
                                      items={dadosOpcoes.aeronaves.map((a) => ({ id: a.id, label: `${a.matricula_registro} · ${a.modelo}` }))}
                                      value={form.aeronave_id}
                                      onChange={(id) => {
                                        setOrigemDespesa("");
                                        setDespesasOrigem([]);
                                        setForm((f) => ({ ...f, aeronave_id: id, origem_tipo: "", origem_id: "", cotista_ids: [], rateio_linhas: [] }));
                                      }}
                                      placeholder="Selecione a aeronave"
                                      searchPlaceholder="Buscar matrícula ou modelo"
                                      emptyMessage="Nenhuma aeronave encontrada."
                                    />
                                  </Campo>
                                  <Campo label="Cotista(s) da aeronave" obrigatorio>
                                    <SearchableCombobox
                                      items={[
                                        { id: "__todos__", label: "Todos os cotistas — ratear proporcionalmente" },
                                        ...cotistas.map((c) => ({
                                          id: c.id,
                                          label: `${c.nome} · ${Number(c.percentual_sociedade || 0).toFixed(2)}%${c.eh_holding ? " · Holding" : ""}`,
                                        })),
                                      ]}
                                      value={
                                        form.cotista_ids.length === cotistas.length && cotistas.length
                                          ? "__todos__"
                                          : form.cotista_ids.length
                                            ? "__selecionados__"
                                            : ""
                                      }
                                      selectedLabel={form.cotista_ids.length ? `${form.cotista_ids.length} cotista(s) selecionado(s)` : undefined}
                                      selectedValues={[
                                        ...form.cotista_ids,
                                        ...(form.cotista_ids.length === cotistas.length && cotistas.length ? ["__todos__"] : []),
                                      ]}
                                      onChange={atualizarSelecaoCotistas}
                                      placeholder="Selecione cotistas (adicione mais de um)"
                                      searchPlaceholder="Buscar cotista"
                                      emptyMessage="Nenhum cotista vinculado a esta aeronave."
                                      disabled={!form.aeronave_id}
                                    />
                                  </Campo>
                                </>
                              )}

                              {form.cotista_ids.length > 0 && !vinculoRelatorio && (
                                <>
                                  <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[11px] font-semibold text-foreground sm:col-span-2">
                                    <input
                                      type="checkbox"
                                      checked={vincularDespesaExistente}
                                      onChange={(event) => {
                                        const marcado = event.target.checked;
                                        setVincularDespesaExistente(marcado);
                                        if (!marcado) {
                                          setOrigemDespesa("");
                                          setDespesasOrigem([]);
                                          setForm((atual) => ({ ...atual, origem_tipo: "", origem_id: "" }));
                                        }
                                      }}
                                      className="h-4 w-4 accent-primary"
                                    />
                                    Deseja vincular uma despesa existente?
                                  </label>
                                  {vincularDespesaExistente && (
                                    <Campo label="Origem da despesa" className="sm:col-span-2">
                                      <SearchableCombobox
                                        items={[
                                          { id: "ABASTECIMENTO", label: "ABASTECIMENTOS" },
                                          { id: "RECIBOS", label: "RECIBOS" },
                                          { id: "RELATORIOS DE VIAGEM", label: "RELATÓRIO DE VIAGEM" },
                                        ]}
                                        value={origemDespesa}
                                        onChange={(id) => void selecionarOrigemDespesa(id as OrigemDespesaEnvio | "")}
                                        placeholder="Selecione a origem da despesa"
                                        searchPlaceholder="Buscar recibos, abastecimentos ou relatório"
                                      />
                                    </Campo>
                                  )}
                                  {vincularDespesaExistente && origemDespesa && (
                                    <Campo label="Despesa encontrada" className="sm:col-span-2">
                                      <SearchableCombobox
                                        items={despesasOrigem.map((item) => ({
                                          id: item.id,
                                          label: [
                                            item.descricao || item.numero_recibo || item.numero_relatorio || origemDespesa,
                                            item.numero_voo ? `Voo ${item.numero_voo}` : "",
                                            item.data_despesa ? dataBr(item.data_despesa) : "",
                                            item.valor != null ? formatarValor(Number(item.valor)) : "",
                                            item.fornecedor,
                                          ]
                                            .filter(Boolean)
                                            .join(" · "),
                                        }))}
                                        value={form.origem_id || ""}
                                        onChange={(id) => selecionarDespesaOrigem(id)}
                                        placeholder={carregandoOrigem ? "Buscando despesas…" : "Selecione uma despesa para preencher o formulário"}
                                        searchPlaceholder="Buscar por descrição, data ou valor"
                                        emptyMessage="Nenhuma despesa encontrada para esta aeronave."
                                        disabled={carregandoOrigem || !despesasOrigem.length}
                                      />
                                    </Campo>
                                  )}
                                </>
                              )}

                              {(tipo === "cliente" || tipo === "reembolso") && (
                                <Campo label="Valor da despesa" obrigatorio>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={form.valor}
                                    onChange={(e) => alterar("valor", e.target.value)}
                                    placeholder="0,00"
                                    className="campo font-mono tabular-nums"
                                  />
                                </Campo>
                              )}
                              {tipo !== "share" && !vinculoRelatorio && vooEmprestimo ? (
                                <div role="status" className="rounded-xl border border-primary/25 bg-primary/[.05] p-3 sm:col-span-2">
                                  <p className="text-xs font-bold">Tipo de rateio: VOO DE EMPRÉSTIMO</p>
                                  <p className="mt-1 text-[11px] text-muted-foreground">
                                    O valor será atribuído somente a {vooRelatorio?.tomador_nome || "quem solicitou o voo"}, sem divisão entre os cotistas da aeronave cedida.
                                  </p>
                                </div>
                              ) : tipo !== "share" && !vinculoRelatorio && (
                                <Campo label="Tipo de rateio" obrigatorio>
                                  <SearchableCombobox
                                    items={opcoesRateio.map(({ id, label }) => ({ id, label }))}
                                    value={form.tipo_rateio}
                                    onChange={(id) => {
                                      const tipoRateio = normalizarTipoRateio(id);
                                      setForm((atual) => ({
                                        ...atual,
                                        tipo_rateio: tipoRateio,
                                        rateio_linhas: rateioProporcional(atual.cotista_ids, cotistas),
                                      }));
                                    }}
                                    placeholder="Selecione o tipo de rateio"
                                    searchPlaceholder="Buscar tipo de rateio"
                                  />
                                </Campo>
                              )}
                              {tipo !== "share" && !vinculoRelatorio && cotistasSelecionados.length > 0 && (
                                <div className="rounded-xl border border-primary/25 bg-primary/[.05] p-4 sm:col-span-2">
                                  <p className="text-[11px] font-bold uppercase tracking-[.12em] text-foreground">
                                    Rateio da despesa · {formatarValor(valorInformado)}
                                  </p>
                                  <div className="mt-3 space-y-2">
                                    {cotistasSelecionados.map((cotista) => {
                                      const linha = form.rateio_linhas.find((item) => item.cotista_id === cotista.id);
                                      return (
                                        <div
                                          key={cotista.id}
                                          className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_110px_auto_auto]"
                                        >
                                          <span className="truncate text-xs">{cotista.nome}</span>
                                          <Input
                                            value={linha?.percentual ?? "0"}
                                            inputMode="decimal"
                                            readOnly={form.tipo_rateio === "FIXO" || form.tipo_rateio === "VOO_EMPRESTIMO"}
                                            onChange={(e) => alterarPercentual(cotista.id, e.target.value)}
                                            className="h-9 text-right tabular-nums"
                                            placeholder="%"
                                          />
                                          <span className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                                            {formatarValor((linhasAlocadas.find((item) => item.cotista_id === cotista.id)?.valor_centavos ?? 0) / 100)}
                                          </span>
                                          {form.tipo_rateio !== "VOO_EMPRESTIMO" && <button
                                            type="button"
                                            className="text-right text-xs text-rose-500 sm:text-left"
                                            onClick={() => atualizarSelecaoCotistas(cotista.id)}
                                            aria-label={`Retirar ${cotista.nome} do rateio`}
                                          >
                                            Retirar
                                          </button>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <p
                                    className={`mt-2 text-right text-[11px] font-bold ${
                                      Math.abs(somaPercentuaisRateio - 100) < 0.01 ? "text-emerald-500" : "text-amber-500"
                                    }`}
                                  >
                                    Total: {somaPercentuaisRateio.toFixed(2)}%
                                  </p>
                                  {Math.abs(somaPercentuaisRateio - 100) >= 0.01 && (
                                    <p className="mt-1 text-right text-[10px] text-amber-600">Ajuste os percentuais para totalizar 100%.</p>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {etapa === 2 && (
                        <div className="space-y-3">
                          {tipo === "cliente" && (
                            <div role="status" className="rounded-xl border border-primary/25 bg-primary/[.05] p-4">
                              <p className="text-[11px] font-bold uppercase tracking-[.12em] text-foreground">Resumo do rateio direto</p>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                Aeronave, cotistas e valor foram informados na etapa anterior. A divisão segue os percentuais definidos.
                              </p>
                              <p className="mt-2 text-xs font-semibold">
                                Aeronave: {aeronaveSelecionada?.matricula_registro || "Selecionada"}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {cotistasSelecionados.map((cotista) => {
                                  const linha = form.rateio_linhas.find((item) => item.cotista_id === cotista.id);
                                  return (
                                    <span
                                      key={cotista.id}
                                      className="rounded-md border border-border/70 bg-background/60 px-2 py-1 text-[10px] text-muted-foreground"
                                    >
                                      {cotista.nome} · {Number(linha?.percentual || 0).toFixed(2)}%
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          <div className="grid gap-3 sm:grid-cols-2">
                            <Campo label="Descrição da despesa" obrigatorio className="sm:col-span-2">
                              <input
                                value={form.descricao}
                                onChange={(e) => alterar("descricao", e.target.value)}
                                placeholder="Ex.: manutenção, imposto, combustível"
                                className="campo"
                              />
                            </Campo>
                            {tipo === "share" && (
                              <Campo label="Valor da despesa" obrigatorio>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={form.valor}
                                  onChange={(e) => alterar("valor", e.target.value)}
                                  placeholder="0,00"
                                  className="campo font-mono tabular-nums"
                                />
                              </Campo>
                            )}
                            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                              <Campo label="Data de emissão" obrigatorio>
                                <InputCalendario
                                  type="date"
                                  value={form.data_despesa}
                                  onChange={(e) => alterar("data_despesa", e.target.value)}
                                  className="campo"
                                />
                              </Campo>
                              <Campo label="Vencimento" obrigatorio={tipo === "share" || vinculoRelatorio}>
                                <InputCalendario
                                  type="date"
                                  value={form.vencimento}
                                  onChange={(e) => alterar("vencimento", e.target.value)}
                                  className="campo"
                                />
                              </Campo>
                            </div>
                            <Campo label="Fornecedor">
                              <div className="flex items-center gap-2">
                                <SearchableCombobox
                                  items={fornecedoresItems}
                                  value={fornecedorSelecionadoId}
                                  onChange={(id, label) => {
                                    const fornecedor = fornecedores.find((item) => item.id === id);
                                    setForm((atual) => ({
                                      ...atual,
                                      fornecedor_id: fornecedor ? id.slice(fornecedor.origem.length + 1) : "",
                                      fornecedor: label,
                                    }));
                                  }}
                                  placeholder="Selecione ou digite o fornecedor"
                                  searchPlaceholder="Buscar fornecedor"
                                  emptyMessage="Nenhum fornecedor correspondente encontrado."
                                  allowFreeText
                                />
                                {Boolean(form.fornecedor.trim()) && !form.fornecedor_id && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-9 w-9 shrink-0 rounded-lg"
                                    onClick={() => setDialogoFornecedor(true)}
                                    aria-label="Adicionar fornecedor ao cadastro"
                                    title="Adicionar fornecedor ao cadastro"
                                  >
                                    {salvandoFornecedor ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                                  </Button>
                                )}
                              </div>
                            </Campo>
                            {tipo === "cliente" && (
                              <Campo label="Grupo categoria" obrigatorio>
                                <SearchableCombobox
                                  items={dadosOpcoes.categorias_cliente.map((c) => ({ id: c.id, label: c.nome }))}
                                  value={form.categoria_id}
                                  onChange={selecionarCategoriaCliente}
                                  placeholder="Selecione o grupo categoria"
                                  searchPlaceholder="Buscar grupo categoria"
                                  emptyMessage="Nenhum grupo categoria encontrado."
                                />
                              </Campo>
                            )}
                            {vinculoRelatorio && (
                              <Campo label="Categoria da despesa Share">
                                <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 text-sm font-semibold text-foreground">
                                  {categoriaViagemShare?.nome || "Categoria de viagem indisponível"}
                                </div>
                              </Campo>
                            )}
                            {tipo === "reembolso" && !vinculoRelatorio && (
                              <Campo label="Grupo categoria" obrigatorio>
                                <SearchableCombobox
                                  items={dadosOpcoes.categorias_cliente.map((c) => ({ id: c.id, label: c.nome }))}
                                  value={form.categoria_id}
                                  onChange={selecionarCategoriaCliente}
                                  placeholder="Selecione o grupo categoria"
                                  searchPlaceholder="Buscar grupo categoria"
                                  emptyMessage="Nenhum grupo categoria encontrado."
                                />
                              </Campo>
                            )}
                            {tipo === "share" && (
                              <>
                                <Campo label="Grupo categoria" obrigatorio>
                                  <SearchableCombobox
                                    items={dadosOpcoes.categorias.map((c) => ({
                                      id: c.id,
                                      label: c.grupo_categoria ? `${c.grupo_categoria} · ${c.nome}` : c.nome,
                                    }))}
                                    value={form.categoria_id}
                                    onChange={(id) => {
                                      const categoria = dadosOpcoes.categorias.find((item) => item.id === id);
                                      setForm((atual) => ({
                                        ...atual,
                                        categoria_id: id,
                                        categoria_nome: categoria?.nome || "",
                                        grupo_categoria: (categoria?.grupo_categoria || "DESPESAS EMPRESA") as Categoria,
                                      }));
                                    }}
                                    placeholder="Selecione a categoria"
                                    searchPlaceholder="Buscar categoria"
                                    emptyMessage="Nenhuma categoria Share encontrada."
                                  />
                                </Campo>
                                <Campo label="Colaborador a reembolsar">
                                  <SearchableCombobox
                                    items={perfisColaboradores.map((perfil) => ({
                                      id: perfil.id.replace(/^perfil:/, ""),
                                      label: `${perfil.nome}${perfil.email ? ` · ${perfil.email}` : ""}`,
                                    }))}
                                    value={form.colaborador_id}
                                    onChange={(id) => alterar("colaborador_id", id)}
                                    placeholder="Opcional — selecione um colaborador"
                                    searchPlaceholder="Buscar colaborador"
                                    emptyMessage="Nenhum perfil encontrado."
                                    clearable
                                  />
                                </Campo>
                                {form.colaborador_id && (
                                  <p className="text-xs text-muted-foreground sm:col-span-2">
                                    O colaborador ficará associado à despesa e ao respectivo pagamento.
                                  </p>
                                )}
                              </>
                            )}
                            {subcategoriaObrigatoria && (
                              <Campo label="Subcategoria" obrigatorio>
                                <SearchableCombobox
                                  items={subcategorias.map(({ campo, nome }) => ({ id: campo, label: nome }))}
                                  value={camposSubcategoria.find((campo) => Boolean(form[campo])) || ""}
                                  onChange={(id) =>
                                    setForm((atual) => ({
                                      ...atual,
                                      subcategoria_1: id === "subcategoria_1" ? categoriaSelecionada?.subcategoria_1 || "" : "",
                                      subcategoria_2: id === "subcategoria_2" ? categoriaSelecionada?.subcategoria_2 || "" : "",
                                      subcategoria_3: id === "subcategoria_3" ? categoriaSelecionada?.subcategoria_3 || "" : "",
                                      subcategoria_4: id === "subcategoria_4" ? categoriaSelecionada?.subcategoria_4 || "" : "",
                                    }))
                                  }
                                  placeholder="Selecione a subcategoria"
                                  searchPlaceholder="Buscar subcategoria"
                                />
                              </Campo>
                            )}
                            {tipo !== "share" && (
                              <Campo label="Periodicidade" obrigatorio={periodicidadeExigeEscolha}>
                                <SearchableCombobox
                                  items={opcoesPeriodicidadeEnvio}
                                  value={form.periodicidade}
                                  onChange={(id) => alterar("periodicidade", id as Periodicidade)}
                                  placeholder="Selecione a periodicidade"
                                  searchPlaceholder="Buscar periodicidade"
                                />
                              </Campo>
                            )}
                          </div>
                        </div>
                      )}

                      {etapa === totalEtapas && (
                        <div className="space-y-3">
                          {vinculoRelatorio && (
                            <p className="rounded-xl border border-border bg-background/60 p-3 text-sm">
                              Será programada uma única despesa Share. Após a baixa, o relatório do voo receberá o lançamento automaticamente. Nenhum e-mail de cobrança avulsa será enviado.
                            </p>
                          )}
                          {exigeCliente && !vinculoRelatorio && (
                            <fieldset className="envio-bloco space-y-2 rounded-xl border border-border/70 bg-background/40 p-3.5">
                              <legend className="px-1 text-[11px] font-semibold">Após programar</legend>
                              <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                                <input
                                  type="radio"
                                  name="modo-conclusao-envio"
                                  value="programar"
                                  checked={modoConclusao === "programar"}
                                  onChange={() => setModoConclusao("programar")}
                                  className="mt-0.5 accent-primary"
                                />
                                <span>
                                  <strong className="block">Somente programar pagamento</strong>
                                  <span className="text-muted-foreground">Criar um lançamento por cotista, sem abrir ou enviar e-mail.</span>
                                </span>
                              </label>
                              <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                                <input
                                  type="radio"
                                  name="modo-conclusao-envio"
                                  value="programar_email"
                                  checked={modoConclusao === "programar_email"}
                                  onChange={() => setModoConclusao("programar_email")}
                                  className="mt-0.5 accent-primary"
                                />
                                <span>
                                  <strong className="block">Programar e enviar por email</strong>
                                  <span className="text-muted-foreground">Após criar os lançamentos, revisar destinatários e documentos.</span>
                                </span>
                              </label>
                            </fieldset>
                          )}
                          <Campo label="Observações">
                            <textarea
                              value={form.observacoes}
                              onChange={(e) => alterar("observacoes", e.target.value)}
                              placeholder="Informações para o financeiro, rateio ou reembolso..."
                              className="campo min-h-24 resize-y"
                            />
                          </Campo>
                          <div className="envio-bloco min-w-0 space-y-4 rounded-xl border border-border/70 bg-background/40 p-3.5">
                            <div>
                              {anexos.length > 0 && <p className="mt-2 text-[10px] text-emerald-500">{anexos.length} anexo(s) vinculado(s).</p>}
                            </div>
                            <AnexosDinamicosField
                              filaAnimada
                              anexos={anexos}
                              onChange={(next) => setForm((atual) => ({ ...atual, anexos: next }))}
                              cotistas={
                                !vinculoRelatorio && (tipo === "cliente" || tipo === "reembolso")
                                  ? cotistasSelecionados.map((cotista) => ({ id: cotista.id, label: `${cotista.nome} · ${cotista.id.slice(0, 8)}` }))
                                  : []
                              }
                              uploadFile={async (arquivo, anexoId) => enviarAnexoEnvioPagamento(arquivo, anexoId)}
                              onView={visualizarAnexoVinculado}
                              loadPreview={carregarDocumentoFinanceiro}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </AnimatedStepPanel>

                {erro && (
                  <TransientNotice status="error">
                    <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-[11px] text-red-600 dark:text-red-200">
                      {erro}
                    </div>
                  </TransientNotice>
                )}
                {mensagem && !erro && (
                  <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-[11px] text-emerald-700 dark:text-emerald-200">
                    {mensagem}
                  </div>
                )}

                <Separator />

                {/* Footer de navegação */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {etapa > 0 && (
                      <Button type="button" variant="ghost" onClick={anterior} disabled={salvando} className="gap-2">
                        <ArrowLeft className="size-4" /> Voltar
                      </Button>
                    )}
                  </div>

                  {etapa < totalEtapas ? (
                    <Button type="button" onClick={proxima} disabled={salvando || (etapa === 0 && !tipo)} className="gap-2">
                      Continuar <ArrowRight className="size-4" />
                    </Button>
                  ) : envioRecemCriado && envioRecemCriado.tipo !== "share" ? (
                    envioConvertido && rascunhoConcluido ? (
                      <p role="status" className="text-xs font-semibold text-emerald-600">
                        Programação concluída · E-mail {todosEmailsConfirmados ? "enviado" : "não enviado"}
                      </p>
                    ) : (
                      <div className="flex flex-wrap justify-end gap-2">
                        {(envioRecemCriado.tipo === "cliente" || envioRecemCriado.solicitacao_relatorio_id) && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void concluirProgramacaoSemEmail()}
                            disabled={salvando || enviandoEmail || envioConvertido}
                            className="gap-2"
                          >
                            {salvando ? <Loader2 size={14} className="animate-spin" /> : <Send className="size-4" />}
                            {envioConvertido ? "Programação concluída" : "Concluir somente programação"}
                          </Button>
                        )}
                        {!envioRecemCriado.solicitacao_relatorio_id && (
                          <Button
                            type="button"
                            onClick={() => {
                              if (todosEmailsConfirmados) {
                                void concluirEnvioCotista();
                                return;
                              }
                              void abrirEnvioEmailPendente();
                            }}
                            disabled={salvando || enviandoEmail || rascunhoConcluido}
                            className="gap-2"
                          >
                            <Mail className="size-4" />
                            {rascunhoConcluido
                              ? "Envio concluído"
                              : enviandoEmail
                                ? "Concluindo registro…"
                                : todosEmailsConfirmados
                                  ? "Concluir registro do envio"
                                  : "Enviar e-mail"}
                          </Button>
                        )}
                      </div>
                    )
                  ) : !envioRecemCriado || envioRecemCriado.tipo === "share" ? (
                    <Button
                      type="button"
                      onClick={enviar}
                      disabled={salvando || uploadsPendentes || envioRecemCriado?.tipo === "share"}
                      className="gap-2"
                    >
                      {salvando ? <Loader2 size={14} className="animate-spin" /> : <Send className="size-4" />}
                      {envioRecemCriado?.tipo === "share"
                        ? "Aguardando aprovação"
                        : envioRecemCriado
                          ? "Enviar e-mail"
                          : tipo === "share"
                            ? "Criar lançamento"
                            : "Programar pagamento"}
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Rail lateral */}
              <aside className="flex flex-col gap-3 lg:w-80 lg:shrink-0">
                <div className="flex flex-col gap-2 rounded-2xl bg-card p-5">
                  <p className="text-sm font-medium text-muted-foreground">Resumo do pagamento</p>
                  <Resumo label="Natureza" valor={selecionada?.resumo ?? "—"} />
                  <Resumo label="Pagador" valor={selecionada?.pagador ?? "—"} />
                  <Resumo label="Destino" valor={vinculoRelatorio ? "Caixa Share → relatório" : selecionada?.destino ?? "—"} />
                  <Resumo label="Categoria" valor={vinculoRelatorio ? categoriaViagemShare?.nome || "RELATORIO DE VIAGEM" : form.grupo_categoria} />
                  <Resumo label="Emissão" valor={dataBr(form.data_despesa)} />
                  <Resumo label="Vencimento" valor={dataBr(form.vencimento)} />
                  <Resumo label="Periodicidade" valor={form.periodicidade ? form.periodicidade.toUpperCase() : "—"} />
                  <Resumo label="Anexos" valor={`${anexos.length} documento(s)`} />
                  <Resumo
                    label="Rateio"
                    valor={
                      vinculoRelatorio
                        ? "No fechamento do relatório"
                        : exigeCliente
                          ? `${cotistasSelecionados.length} cotista(s)`
                          : "Não se aplica"
                    }
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setDialogoAnexos(true)}
                    className="flex items-center justify-between rounded-xl bg-background p-3.5 text-left transition-colors hover:bg-background/80"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                      <span className="rounded-lg bg-sky-500/10 p-2 text-sky-500">
                        <Paperclip className="size-4" />
                      </span>
                      Vincular anexos
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </div>
              </aside>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-center py-1">
              <p className="text-center text-xs text-muted-foreground/70">
                Os rascunhos são salvos automaticamente e os envios ficam disponíveis no{" "}
                <button
                  type="button"
                  onClick={() => void abrirPaginaHistorico()}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  histórico de pagamentos
                </button>
                .
              </p>
            </div>
          </div>
        </section>
      )}

      {historico && (
        <HistoricoEnvios
          envios={envios}
          focarId={typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("pagamentoId")}
          rascunhos={rascunhosVisiveis}
          aeronaves={dadosOpcoes.aeronaves}
          carregando={carregando}
          erro={erroHistorico}
          onVoltar={() => {
            if (aoFecharHistorico) aoFecharHistorico();
            else fecharHistorico();
          }}
          onAtualizar={carregar}
          excluindoRascunhoId={excluindoRascunhoId}
          rotuloTipo={(tipoItem) => opcoes.find((opcao) => opcao.tipo === tipoItem)?.resumo ?? ""}
          restauracaoId={envioEmRestauracaoId}
          conversaoId={convertendoEnvioId}
          restaurandoRascunho={restaurandoRascunho}
          onAbrirPendente={retomarEnvioHistorico}
          onEnviarEmailPendente={(envio) => retomarEnvioHistorico(envio, true)}
          onRecuperarConversao={recuperarConversao}
          onContinuarRascunho={continuarRascunho}
          onExcluirRascunho={setRascunhoParaExcluir}
        />
      )}

      <Dialog open={rascunhoParaExcluir !== null} onOpenChange={(open) => { if (!open && !excluindoRascunhoId) setRascunhoParaExcluir(null); }}>
        <DialogContent
          className="w-[calc(100%_-_2rem)] max-w-md"
          onEscapeKeyDown={(event) => { if (excluindoRascunhoId) event.preventDefault(); }}
          onPointerDownOutside={(event) => { if (excluindoRascunhoId) event.preventDefault(); }}
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Excluir rascunho?</DialogTitle>
            <DialogDescription className="text-[11px]">Essa ação não pode ser desfeita.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={Boolean(excluindoRascunhoId)} onClick={() => setRascunhoParaExcluir(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(excluindoRascunhoId)}
              onClick={() => rascunhoParaExcluir && void excluirRascunho(rascunhoParaExcluir)}
            >
              {excluindoRascunhoId ? <Loader2 size={14} className="mr-2 animate-spin" /> : null}
              {excluindoRascunhoId ? "Excluindo…" : "Excluir"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogoAnexos} onOpenChange={setDialogoAnexos}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Vincular anexo dos arquivos</DialogTitle>

          </DialogHeader>
          <div className="space-y-4">
            <select
              value={origemAnexo}
              onChange={(event) => {
                setOrigemAnexo(event.target.value as typeof origemAnexo);
                setBuscaAnexo("");
              }}
              aria-label="Origem do arquivo"
              className="campo"
            >
              <option value="recibos">RECIBOS</option>
              <option value="relatorios">RELATÓRIO DE VIAGEM</option>
              <option value="abastecimentos">ABASTECIMENTOS</option>
            </select>
            <Input
              value={buscaAnexo}
              onChange={(event) => setBuscaAnexo(event.target.value)}
              placeholder={
                origemAnexo === "abastecimentos"
                  ? "Buscar por voo, trecho, cotista, data, comanda ou nota fiscal"
                  : origemAnexo === "relatorios"
                    ? "Buscar por número do voo ou número do relatório"
                    : "Buscar por número do recibo"
              }
              className="campo"
            />
            <div key={origemAnexo} className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
              {anexosEncontrados.map((item) => {
                const texto =
                  origemAnexo === "abastecimentos"
                    ? descricaoAbastecimento(item)
                    : origemAnexo === "relatorios"
                      ? `RELATORIO DESPESA DE VIAGEM VOO ${item.numero_voo || "—"} ${item.numero_relatorio || "—"} ${item.matricula_registro || ""}`
                      : `RECIBO ${item.numero_recibo || "—"}`;
                const quantidade = quantidadeAnexosFonte(item, origemAnexo);
                const temAnexo = quantidade > 0;
                const tiposAnexos =
                  origemAnexo === "abastecimentos"
                    ? [item.comanda_url && "Comanda", item.nota_url && "N.F.", item.boleto_url && "Boleto"].filter(Boolean).join(", ")
                    : item.nome_arquivo || "arquivo";
                const numerosDocumento =
                  origemAnexo === "abastecimentos"
                    ? [
                        item.numero_comanda && `Comanda ${item.numero_comanda}`,
                        item.numero_nf && `N.F. ${item.numero_nf}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "";
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!temAnexo}
                    onClick={() => selecionarFonteAnexo(item)}
                    className="flex w-full items-center justify-between gap-3 rounded border border-border p-3 text-left text-[11px] hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{texto}</span>
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        {temAnexo ? `${quantidade} anexo(s) disponível(is) · ${tiposAnexos}` : "Nenhum anexo disponível"}
                      </span>
                      {numerosDocumento && (
                        <span className="mt-1 block text-[10px] font-semibold text-foreground">
                          {numerosDocumento}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-primary">Selecionar</span>
                  </button>
                );
              })}
              {!anexosEncontrados.length && <p className="py-8 text-center text-xs text-muted-foreground">Nenhum documento encontrado.</p>}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogoFornecedor} onOpenChange={(open) => { if (!salvandoFornecedor) setDialogoFornecedor(open); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Adicionar fornecedor</DialogTitle>
            <DialogDescription className="text-[11px]">
              Deseja adicionar "{form.fornecedor.trim()}" — fornecedor favorito ou fornecedor de combustível?
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button type="button" variant="outline" disabled={salvandoFornecedor} onClick={() => void salvarNovoFornecedor("agenda")}>
              Fornecedor da agenda
            </Button>
            <Button type="button" variant="outline" disabled={salvandoFornecedor} onClick={() => void salvarNovoFornecedor("combustivel")}>
              Fornecedor de combustível
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={rateiosDuplicados.length > 0} onOpenChange={(open) => { if (!open) setRateiosDuplicados([]); }}>
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Despesa já consta no rateio</DialogTitle>
            <DialogDescription>
              Encontramos lançamento(s) com a mesma data de vencimento, categoria, valor total e números de documento/voo. O envio foi bloqueado para evitar duplicidade; confira os registros abaixo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {rateiosDuplicados.map((rateio) => {
              const imagens = [
                rateio.documento_url,
                rateio.url_nf,
                rateio.url_recibo,
                rateio.url_boleto,
                rateio.url_demonstrativo,
                rateio.url_doc,
              ].filter((url, index, all): url is string => Boolean(url) && all.indexOf(url) === index);
              return (
                <section key={`${rateio.tabela}-${rateio.id}`} className="rounded-lg border border-border p-3 text-sm">
                  <p className="font-semibold">
                    {rateio.categoria_nome || "Rateio"} · {formatarValor(Number(rateio.valor_total_centavos || 0) / 100)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {rateio.tabela} · vencimento {dataBr(rateio.data_vencimento)} · documento{" "}
                    {rateio.numero_nf || rateio.numero_recibo || rateio.numero_boleto || rateio.numero_demonstrativo || "—"} · voo{" "}
                    {rateio.numero_voo || "—"}
                  </p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-primary">Ver lançamento e abrir resumo</summary>
                    <div className="mt-2 break-all text-xs">
                      ID: {rateio.id}
                      {imagens.length > 0 && (
                        <ul className="mt-2 list-inside list-disc">
                          {imagens.map((url) => (
                            <li key={url}>
                              <a href={url} target="_blank" rel="noreferrer" className="text-primary underline">
                                {/\.(?:png|jpe?g|webp|gif)(?:[?#]|$)/i.test(url) && (
                                  <img
                                    src={url}
                                    alt="Imagem do comprovante"
                                    className="my-2 max-h-40 max-w-full rounded border border-border object-contain"
                                  />
                                )}
                                Abrir comprovante/imagem
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                </section>
              );
            })}
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={() => setRateiosDuplicados([])}>
              Fechar — envio cancelado
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <SeletorCotistaEmail
        open={modalEmail && cotistaEmailDialogo === null}
        onOpenChange={(aberto) => { if (!aberto) fecharModalEmail(); }}
        carregando={carregandoEmail}
        preparandoId={preparandoCotistaId}
        erro={erroEmail}
        sucesso={sucessoEmail}
        destinatarios={destinatariosSelecionadosEmail.map((cotista) => {
          const quantidade = anexosEnvioEmail.filter((anexo) => anexoAplicaAoCotista(anexo, cotista.id)).length;
          return {
            id: cotista.id,
            nome: cotista.nome,
            email: emailsPorCotista[cotista.id] ?? cotista.email ?? "",
            anexos: quantidade,
            enviado: emailsEnviados.includes(cotista.id) || statusEmailCotista[cotista.id] === "ENVIADO",
            indisponivel: envioRecemCriado?.tipo === "cliente" && quantidade === 0,
          };
        })}
        onSelecionar={(id) => void abrirEnvioCotista(id)}
        onConcluir={() => void concluirEnvioCotista()}
        concluindo={enviandoEmail}
      />

      <EnviarEmailClienteDialog
        open={cotistaEmailDialogo !== null}
        onOpenChange={(aberto) => { if (!aberto) setCotistaEmailAberto(null); }}
        onSent={() => { if (cotistaEmailDialogo) void concluirEnvioCotista(cotistaEmailDialogo.id); }}
        destinatarioInicial={
          cotistaEmailDialogo
            ? emailsPorCotista[cotistaEmailDialogo.id] ?? cotistaEmailDialogo.email ?? (cotistasEmail.length === 1 ? destinatario : "")
            : ""
        }
        assuntoSugerido={cotistaEmailDialogo ? rascunhosEmailPorCotista[cotistaEmailDialogo.id]?.assunto ?? assunto : ""}
        mensagemSugerida={cotistaEmailDialogo ? rascunhosEmailPorCotista[cotistaEmailDialogo.id]?.mensagem ?? corpoEmail : ""}
        key={cotistaEmailAberto || "email-fechado"}
        anexos={anexosCotistaEmailDialogo}
        anexosDisponiveis={
          cotistaEmailDialogo
            ? anexosEnvioEmail
                .filter((anexo) => anexoAplicaAoCotista(anexo, cotistaEmailDialogo.id))
                .map((anexo) => ({ id: anexo.id, label: anexo.file?.name || anexo.numero || anexo.tipo }))
            : []
        }
        exigirAnexo={envioRecemCriado?.tipo === "cliente"}
        onAnexosChange={(ids) => {
          if (!cotistaEmailDialogo) return;
          setAnexosPorCotista((atuais) => ({ ...atuais, [cotistaEmailDialogo.id]: ids }));
        }}
        onDraftChange={(rascunho) => {
          if (!cotistaEmailDialogo) return;
          const id = cotistaEmailDialogo.id;
          const emails = { ...emailsPorCotista, [id]: rascunho.destinatario };
          const textos = { ...rascunhosEmailPorCotista, [id]: { assunto: rascunho.assunto, mensagem: rascunho.mensagem } };
          setEmailsPorCotista(emails);
          setRascunhosEmailPorCotista(textos);
          void persistirRascunho({ dados: { ...construirDadosRascunho(), emailsPorCotista: emails, rascunhosEmailPorCotista: textos } }).catch(
            () => avisar("danger", "Não foi possível salvar a revisão do e-mail."),
          );
        }}
        prepararArquivosAnexo={prepararArquivosAnexoEmail}
        referencias={envioEmailAtual ? [`envio_despesa:${envioEmailAtual.id}`] : []}
        envioExtra={
          cotistaEmailDialogo
            ? {
                rascunho_id: rascunhoId || undefined,
                cotista_id: cotistaEmailDialogo.id,
                idempotency_key: rascunhoId && (chaveRascunhoRef.current || chaveRascunho) ? `email:${rascunhoId}:${cotistaEmailDialogo.id}` : undefined,
                nome_destinatario: cotistaEmailDialogo.nome,
                arquivos_persistidos: arquivosPersistidos
                  .filter((arquivo) => !arquivo.cotista_id || arquivo.cotista_id === cotistaEmailDialogo.id)
                  .map(({ key, filename, content_type }) => ({ key, filename, content_type })),
              }
            : {}
        }
      />

      <AlertDialog
        open={Boolean(duplicataPagamento)}
        onOpenChange={(open) => {
          if (!open) {
            setDuplicataPagamento(null);
            setAnexoDuplicado(null);
          }
        }}
      >
        <AlertDialogContent className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-[0_24px_70px_rgba(15,23,42,0.22)] dark:border-white/10 dark:bg-[#15171c] dark:text-slate-100">
          <AlertDialogHeader className="space-y-0 border-b border-slate-200 p-5 text-left dark:border-white/10 sm:p-6">
            <div
              role="alert"
              className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-400/20 dark:bg-amber-400/[.07] dark:text-amber-100"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-300/10 dark:text-amber-300">
                <TriangleAlert className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-[.14em] text-amber-700 dark:text-amber-300">Envio bloqueado</span>
                <AlertDialogTitle className="text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                  Despesa já existente
                </AlertDialogTitle>
                <AlertDialogDescription className="text-sm leading-relaxed text-amber-900/80 dark:text-amber-100/75">
                  Encontramos um registro correspondente. O envio foi bloqueado para evitar duplicidade.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          {duplicataPagamento && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Detalhes do registro</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Confira as informações da despesa que já está cadastrada.</p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    {duplicataPagamento.numero_coincidente ? "Número coincidente" : "Critério de bloqueio"}
                  </span>
                  <p className="break-words text-sm font-medium text-slate-900 dark:text-slate-100">
                    {duplicataPagamento.numero_coincidente
                      ? `${
                          (
                            {
                              numero_nf: "NF",
                              numero_recibo: "Recibo",
                              numero_boleto: "Boleto",
                              numero_doc: "Documento",
                              numero_demonstrativo: "Demonstrativo",
                            } as Record<string, string>
                          )[duplicataPagamento.campo_coincidente || ""] || "Documento"
                        } ${duplicataPagamento.numero_coincidente}`
                      : "Valor + data da despesa + cotista"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">Registro</span>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {duplicataPagamento.origem === "envio_despesas" ? "Solicitação de pagamento" : "Lançamento financeiro"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035] sm:col-span-2">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    Descrição
                  </span>
                  <p className="break-words text-sm font-medium text-slate-900 dark:text-slate-100">{duplicataPagamento.descricao || "—"}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">Valor</span>
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    {formatarValor(Number(duplicataPagamento.valor_centavos ?? Number(duplicataPagamento.valor ?? 0) * 100) / 100)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    Cliente(s) / cotista(s)
                  </span>
                  <p className="break-words text-sm font-medium text-slate-900 dark:text-slate-100">
                    {duplicataPagamento.clientes?.join(", ") || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    Aeronave
                  </span>
                  <p className="break-words text-sm font-medium text-slate-900 dark:text-slate-100">
                    {String(duplicataPagamento.matricula_registro || duplicataPagamento.aeronave_matricula || duplicataPagamento.aeronave_id || "—")}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    Data da despesa
                  </span>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {dataBr(String(duplicataPagamento.data_despesa || duplicataPagamento.data_emissao || ""))}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">Status</span>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{String(duplicataPagamento.status || "—")}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[.035]">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[.12em] text-slate-500 dark:text-slate-400">
                    Criada em
                  </span>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {dataBr(String(duplicataPagamento.criado_em || ""))}
                  </p>
                </div>
              </div>
              <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/[.025]">
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Paperclip className="size-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    Anexos da despesa
                  </h3>
                  {anexosDuplicata.length > 0 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/[.08] dark:text-slate-300">
                      {anexosDuplicata.length}
                    </span>
                  )}
                </div>
                {anexosDuplicata.length ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {anexosDuplicata.map((anexo) => (
                      <button
                        key={anexo.url}
                        type="button"
                        onClick={() => setAnexoDuplicado(anexo)}
                        className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-white/10 dark:bg-white/[.04] dark:hover:border-white/20 dark:hover:bg-white/[.07]"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-slate-600 shadow-sm dark:bg-white/[.08] dark:text-slate-300">
                          <FileText className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800 dark:text-slate-200">{anexo.nome}</span>
                        <ExternalLink className="size-3.5 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-white/[.03] dark:text-slate-400">
                    Nenhum anexo disponível para este registro.
                  </p>
                )}
              </section>
            </div>
          )}
          <AlertDialogFooter className="flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[.025] sm:flex-row sm:px-6">
            <Button
              type="button"
              variant="outline"
              className="border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/[.04] dark:text-slate-200 dark:hover:bg-white/[.08]"
              onClick={() => setDuplicataPagamento(null)}
            >
              Fechar
            </Button>
            {duplicataPagamento && (
              <Button
                type="button"
                onClick={() => {
                  const duplicata = duplicataPagamento;
                  setDuplicataPagamento(null);
                  if (duplicata.origem === "envio_despesas") void abrirPaginaHistorico(duplicata.id);
                  else window.location.assign(`/?modulo=saida&contaPagarId=${encodeURIComponent(duplicata.id)}`);
                }}
                className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                Ver solicitação/lançamento
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(anexoDuplicado)} onOpenChange={(open) => { if (!open) setAnexoDuplicado(null); }}>
        <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-[0_24px_70px_rgba(15,23,42,0.22)] dark:border-white/10 dark:bg-[#15171c] dark:text-slate-100">
          <DialogHeader className="border-b border-slate-200 p-5 text-left dark:border-white/10 sm:p-6">
            <DialogTitle className="break-words text-base font-semibold text-slate-950 dark:text-white">
              {anexoDuplicado?.nome || "Anexo da despesa"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Visualização autenticada do documento da despesa existente.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-[280px] flex-1 overflow-auto bg-slate-100 p-3 dark:bg-black/20 sm:p-5">
            {carregandoAnexoDuplicado ? (
              <div role="status" className="flex min-h-[280px] items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <Loader2 size={20} className="animate-spin" />
                Carregando documento...
              </div>
            ) : erroAnexoDuplicado ? (
              <div role="alert" className="mx-auto flex min-h-[280px] max-w-md flex-col items-center justify-center gap-3 text-center">
                <TriangleAlert className="size-8 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <p className="text-sm text-slate-700 dark:text-slate-300">{erroAnexoDuplicado}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-slate-300 bg-white dark:border-white/15 dark:bg-white/[.05]"
                  onClick={() => setTentativaAnexoDuplicado((tentativa) => tentativa + 1)}
                >
                  Tentar novamente
                </Button>
              </div>
            ) : arquivoAnexoDuplicado ? (
              arquivoAnexoDuplicado.tipo.startsWith("image/") ? (
                <img
                  src={arquivoAnexoDuplicado.url}
                  alt={anexoDuplicado?.nome || "Anexo da despesa"}
                  className="mx-auto max-h-[68dvh] max-w-full rounded-lg object-contain shadow-sm"
                />
              ) : (
                <iframe
                  title={anexoDuplicado?.nome || "Documento PDF"}
                  src={arquivoAnexoDuplicado.url}
                  className="h-[68dvh] min-h-[280px] w-full rounded-lg border border-slate-200 bg-white dark:border-white/10"
                />
              )
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#15171c] sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="truncate text-xs text-slate-500 dark:text-slate-400">{anexoDuplicado?.nome || "Anexo"}</span>
            <div className="flex justify-end gap-2">
              {arquivoAnexoDuplicado && (
                <Button
                  asChild
                  type="button"
                  variant="outline"
                  className="border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/[.04] dark:text-slate-200 dark:hover:bg-white/[.08]"
                >
                  <a href={arquivoAnexoDuplicado.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" />
                    Abrir em nova aba
                  </a>
                </Button>
              )}
              <Button
                type="button"
                onClick={() => setAnexoDuplicado(null)}
                className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                Fechar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Campo({
  label,
  obrigatorio,
  className = "",
  rotuloClassName = "",
  children,
}: {
  label: string;
  obrigatorio?: boolean;
  className?: string;
  rotuloClassName?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className={`mb-1.5 block text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground ${rotuloClassName}`}>
        {label}
        {obrigatorio && <sup className="ml-1 text-primary">*</sup>}
      </span>
      {children}
    </label>
  );
}

function Resumo({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border/60 py-2 text-[11px] first:border-t-0 first:pt-0">
      <span className="text-muted-foreground">{label}</span>
      <strong className="text-right text-foreground">{valor || "—"}</strong>
    </div>
  );
}
