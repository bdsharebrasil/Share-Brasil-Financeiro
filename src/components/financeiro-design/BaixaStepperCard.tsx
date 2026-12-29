import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CreditCard,
  FileText,
  Landmark,
  Paperclip,
  Pencil,
  Plane,
  Plus,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { BaixaDocumentos } from "@/components/financeiro-design/BaixaDocumentos";
import { opcoesPeriodicidade, opcoesRateio } from "@/data/opcoes";
import type { VarianteBaixa } from "@/lib/regras-baixa";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SearchableCombobox, type ComboboxItem } from "@/components/ui/searchableCombobox";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import { userFacingMessage } from "@/lib/errors";

export type FlipCotista = {
  id: string;
  nome: string;
  cotistaId?: string | null;
  socioId?: string | null;
  percentual: number;
  valorCentavos: number;
  valorPagoRealCentavos?: number;
  valorPagoRealEditado?: boolean;
  pagoPor?: string | null;
  pagoPorId?: string | null;
  tipoPagador?: "COTISTA" | "HOLDING" | "SHARE";
  dataPagamento?: string | null;
  formaPagamento?: string | null;
  comprovanteUrl?: string | null;
  pagarAgora?: boolean;
  saldoPendente?: boolean;
  /** Data já informada no lançamento do cotista (rateio.data_pagamento). Quando
   *  presente, a etapa de pagamento não repete o campo de data. */
  dataInformadaCotista?: boolean;
};

export type FlipPagador = { id: string; nome: string; tipo: "COTISTA" | "HOLDING" | "SHARE" };

export type FlipAnexo = {
  nome: string;
  url?: string | null;
  numero?: string | null;
  tipo?: string | null;
};

export type FlipConta = {
  id: string;
  descricao?: string | null;
  valor?: number | null;
  valorCentavos?: number | null;
  valorEfetivoBaixaCentavos?: number | null;
  motivoDivergenciaBaixa?: string | null;
  dataEmissao?: string | null;
  dataVencimento?: string | null;
  dataPagamento?: string | null;
  aeronave?: string | null;
  aeronaveId?: string | null;
  aeronaveMatricula?: string | null;
  matriculaRegistro?: string | null;
  direcionadaPara?: string | null;
  cotistaNome?: string | null;
  cotistaId?: string | null;
  colaboradorId?: string | null;
  fornecedor?: string | null;
  fornecedorId?: string | null;
  categoriaNome?: string | null;
  categoriaId?: string | null;
  subcategoria?: string | null;
  periodicidade?: string | null;
  tipoRateio?: string | null;
  anexos?: FlipAnexo[];
  rateios?: FlipCotista[];
  direcionadaParaId?: string | null;
  tipoCaixa?: string | null;
  naturezaBaixa?: "PAGAMENTO_DIRETO" | "RECEBIMENTO_SHARE" | "DESPESA_SHARE" | null;
  rotuloNaturezaBaixa?: string | null;
  temContaAReceber?: boolean | number | string | null;
  bancoPagamento?: string | null;
  contaBancariaId?: string | null;
  formaPagamento?: string | null;
  comprovantePagamentoUrl?: string | null;
  observacoes?: string | null;
};

export type FlipBaixaForm = {
  descricao: string;
  direcionadaPara: string;
  direcionadaParaId: string;
  direcionadaParaTipo?: "COTISTA" | "CLIENTE";
  dataEmissao: string;
  dataVencimento: string;
  aeronaveMatricula: string;
  aeronaveId?: string;
  fornecedor: string;
  fornecedorId?: string;
  categoriaNome: string;
  categoriaId?: string;
  subcategoria: string;
  periodicidade: string;
  tipoRateio: string;
  dataPagamento: string;
  valorEfetivoBaixaCentavos: number;
  motivoDivergenciaBaixa?: string;
  anexos: FlipAnexo[];
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovanteUrl?: string;
  observacoes?: string;
  rateios: FlipCotista[];
  pagoPor?: string;
  /** true quando um único cotista paga 100% da despesa rateada em um só pagamento. */
  pagamentoUnico?: boolean;
  pagadorUnicoId?: string | null;
  pagadorUnicoTipo?: "COTISTA" | "HOLDING" | "SHARE" | null;
  /** true quando a despesa não tinha rateio salvo e ele deve ser criado na baixa. */
  criarRateio?: boolean;
};

interface BaixaStepperCardProps {
  conta: FlipConta;
  /** Variante explícita para evitar inferência de rateio pela descrição do caixa. */
  variante?: VarianteBaixa;
  /** Identifica os grupos de despesa exclusivos da Share, que usam destaque amarelo. */
  despesaSoShare?: boolean;
  /** Realça entradas de reembolso sem alterar o comportamento da baixa. */
  destaqueReembolso?: boolean;
  entradaCaixaShare?: boolean;
  permitirMultiplosAnexos?: boolean;
  exigirCotistaCadastrado?: boolean;
  permitirRemoverCotistaRateio?: boolean;
  cotistasCarregando?: boolean;
  catalogosEdicao?: {
    clientes: ComboboxItem[];
    aeronaves: ComboboxItem[];
    categorias: ComboboxItem[];
    subcategorias: ComboboxItem[];
    fornecedores: ComboboxItem[];
  };
  rotuloBaixa?: string;
  onSalvar: (dados: FlipBaixaForm) => Promise<void>;
  onComprovante?: (arquivo: File) => Promise<string | undefined>;
  onComprovanteIndividual?: (rateioId: string, arquivo: File) => Promise<string | undefined>;
  onAnexo?: (arquivo: File) => Promise<string | undefined>;
  contasBancarias?: Array<{
    id: string;
    banco?: string | null;
    numero_conta?: string | null;
    nome?: string | null;
    ativo?: boolean | number | null;
  }>;
  cotistasDisponiveis?: Array<{ id: string; nome: string; socioId?: string | null }>;
  pagadoresDisponiveis?: FlipPagador[];
  pagamentoPorRateio?: boolean;
  exigirContaBancaria?: boolean;
  onAgendarPagamento?: (dataVencimento: string) => Promise<void>;
  comprovanteMaxSizeMb?: number;
  anexosEditaveis?: boolean;
  disabled?: boolean;
  tituloBotao?: string;
}

type CampoDadosDespesa =
  | "descricao"
  | "direcionadaPara"
  | "aeronaveMatricula"
  | "dataEmissao"
  | "dataVencimento"
  | "categoriaNome"
  | "subcategoria"
  | "fornecedor"
  | "periodicidade";

const hoje = () => new Date().toISOString().slice(0, 10);
const formatarDataInput = (v?: string | null) => (v ? v.slice(0, 10) : "");
const formatarDataBR = (v?: string | null) => {
  if (!v) return "Não informada";
  const [ano, mes, dia] = v.slice(0, 10).split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : v;
};
const moeda = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formatarPercentualTexto = (valor: number) => String(valor).replace(".", ",");
const textoPercentualPill = (valor: unknown) => {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "0%";
  const arredondado = Math.round(numero * 100) / 100;
  return `${String(arredondado).replace(".", ",")}%`;
};
const parseDecimalBR = (texto: string): number | null => {
  const limpo = texto.replace(/R\$/gi, "").replace(/\s+/g, "").trim();
  if (!limpo) return 0;
  let normalizado = limpo;
  if (limpo.includes(",")) {
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(limpo)) {
    normalizado = limpo.replace(/\./g, "");
  }
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalizado)) return null;
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : null;
};
const paraCentavos = (texto: string) => {
  const num = parseDecimalBR(texto);
  return num === null ? 0 : Math.round(num * 100);
};
const paraTexto = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

const calcularCentavos = (conta: FlipConta) =>
  Number.isFinite(conta.valorCentavos)
    ? Number(conta.valorCentavos)
    : Math.round(Number(conta.valor || 0) * 100);

function percentuaisAposEdicao(rateios: FlipCotista[], idAlvo: string, percentual: number) {
  const pendentes = rateios.filter((rateio) => rateio.saldoPendente !== false);
  const fixos = rateios.filter((rateio) => rateio.saldoPendente === false);
  const percentualFixo = fixos.reduce((soma, rateio) => soma + Number(rateio.percentual || 0), 0);
  const limite = Math.max(0, Math.round((100 - percentualFixo) * 100));
  const alvo = pendentes.find((rateio) => rateio.id === idAlvo);
  const percentuais = new Map(rateios.map((rateio) => [rateio.id, Number(rateio.percentual || 0)]));
  if (!alvo) return percentuais;

  let percentualAlvo = Math.min(limite, Math.max(0, Math.round(percentual * 100)));
  const outros = pendentes.filter((rateio) => rateio.id !== idAlvo);
  let redistribuir = outros.filter((rateio) => Number(rateio.percentual || 0) > 0);
  if (!redistribuir.length && percentualAlvo < limite) redistribuir = outros.slice(0, 1);
  if (!redistribuir.length) percentualAlvo = limite;

  percentuais.set(idAlvo, percentualAlvo / 100);
  const restante = limite - percentualAlvo;
  const pesoTotal = redistribuir.reduce((soma, rateio) => soma + Number(rateio.percentual || 0), 0);
  let distribuido = 0;
  redistribuir.forEach((rateio, index) => {
    const pontos = index === redistribuir.length - 1
      ? restante - distribuido
      : pesoTotal > 0
        ? Math.floor(restante * Number(rateio.percentual || 0) / pesoTotal)
        : restante;
    percentuais.set(rateio.id, pontos / 100);
    distribuido += pontos;
  });
  outros
    .filter((rateio) => !redistribuir.some((item) => item.id === rateio.id))
    .forEach((rateio) => percentuais.set(rateio.id, 0));
  return percentuais;
}

function percentuaisAposRemocao(rateios: FlipCotista[]) {
  const pendentes = rateios.filter((rateio) => rateio.saldoPendente !== false);
  const fixos = rateios.filter((rateio) => rateio.saldoPendente === false);
  const limite = Math.max(
    0,
    Math.round((100 - fixos.reduce((soma, rateio) => soma + Number(rateio.percentual || 0), 0)) * 100),
  );
  const ativos = pendentes.filter((rateio) => Number(rateio.percentual || 0) > 0);
  const redistribuir = ativos.length ? ativos : pendentes.slice(0, 1);
  const pesoTotal = ativos.reduce((soma, rateio) => soma + Number(rateio.percentual || 0), 0);
  const percentuais = new Map(rateios.map((rateio) => [rateio.id, Number(rateio.percentual || 0)]));
  let distribuido = 0;
  redistribuir.forEach((rateio, index) => {
    const pontos = index === redistribuir.length - 1
      ? limite - distribuido
      : pesoTotal > 0
        ? Math.floor(limite * Number(rateio.percentual || 0) / pesoTotal)
        : limite;
    percentuais.set(rateio.id, pontos / 100);
    distribuido += pontos;
  });
  pendentes
    .filter((rateio) => !redistribuir.some((item) => item.id === rateio.id))
    .forEach((rateio) => percentuais.set(rateio.id, 0));
  return percentuais;
}

function recalcularValoresRateio(
  rateios: FlipCotista[],
  totalCentavos: number,
  percentuais: Map<string, number>,
) {
  const fixos = rateios.filter((rateio) => rateio.saldoPendente === false);
  const pendentes = rateios.filter((rateio) => rateio.saldoPendente !== false);
  const ativos = pendentes.filter((rateio) => Number(percentuais.get(rateio.id) || 0) > 0);
  const percentualTotal = ativos.reduce((soma, rateio) => soma + Number(percentuais.get(rateio.id) || 0), 0);
  const totalRestante = Math.max(
    0,
    totalCentavos - fixos.reduce((soma, rateio) => soma + Number(rateio.valorCentavos || 0), 0),
  );
  let restante = totalRestante;

  return rateios.map((rateio) => {
    if (rateio.saldoPendente === false) return rateio;
    const percentual = Number(percentuais.get(rateio.id) || 0);
    if (percentual <= 0 || !percentualTotal) return { ...rateio, percentual: 0, valorCentavos: 0 };
    const indiceAtivo = ativos.findIndex((item) => item.id === rateio.id);
    const valorCentavos = indiceAtivo === ativos.length - 1
      ? restante
      : Math.floor(totalRestante * percentual / percentualTotal);
    restante -= valorCentavos;
    return { ...rateio, percentual, valorCentavos };
  });
}

const pareceId = (valor?: string | null) => {
  if (!valor) return true;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(valor.trim()) || /^\d+$/.test(valor.trim());
};

function normalizarTipoRateio(valor?: string | null) {
  const informado = String(valor || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  const normalizado = informado === "EXTRA" ? "VOO_EMPRESTIMO" : informado;
  return opcoesRateio.find((opcao) => opcao.id === normalizado)?.id || "";
}

function valorOpcaoAtual(opcoes: ComboboxItem[] | undefined, id?: string | null, label?: string | null) {
  if (!opcoes?.length) return "";
  const porId = opcoes.find((item) => item.id === id || (id && item.id.endsWith(`:${id}`)));
  if (porId) return porId.id;
  const nome = String(label ?? "").trim().toLocaleLowerCase("pt-BR");
  return opcoes.find((item) => item.label.replace(/ · (Cotista|Cliente|favorito|combustivel|agenda)$/i, "").trim().toLocaleLowerCase("pt-BR") === nome)?.id ?? "";
}

function opcoesFormaPagamento(pagamentoPorRateio: boolean) {
  if (pagamentoPorRateio) {
    return [
      { value: "PIX", label: "PIX" },
      { value: "TED", label: "TED / DOC" },
      { value: "CHEQUE", label: "CHEQUE" },
      { value: "BOLETO", label: "BOLETO" },
      { value: "DINHEIRO", label: "DINHEIRO" },
      { value: "CARTAO", label: "CARTAO" },
      { value: "DEBITO_AUTOMATICO", label: "DÉBITO AUTOMÁTICO" },
    ];
  }
  return [
    { value: "PIX", label: "PIX" },
    { value: "TED", label: "TED / DOC" },
    { value: "BOLETO", label: "BOLETO" },
    { value: "CARTAO", label: "CARTÃO" },
    { value: "CHEQUE", label: "CHEQUE" },
    { value: "DINHEIRO", label: "DINHEIRO" },
    { value: "DEBITO_AUTOMATICO", label: "DÉBITO AUTOMÁTICO" },
  ];
}

function rotuloForma(valor?: string | null) {
  const norm = String(valor || "").trim().toUpperCase();
  const mapa: Record<string, string> = {
    PIX: "PIX",
    TED: "TED / DOC",
    CHEQUE: "CHEQUE",
    BOLETO: "BOLETO",
    CARTAO: "CARTÃO",
    DINHEIRO: "DINHEIRO",
    DEBITO_AUTOMATICO: "DÉBITO AUTOMÁTICO",
  };
  return mapa[norm] || valor || "Não informada";
}

const inp =
  "h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-ring/30";
const inpCompact =
  "h-8 rounded-lg border border-border bg-background px-1.5 text-[11px] tabular-nums text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-ring/30";
const sel =
  "h-8 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-ring/30 disabled:opacity-50";
const selCompact =
  "h-8 w-full min-w-0 rounded-lg border border-border bg-background px-1.5 text-[11px] text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-ring/30 disabled:opacity-50";

export function BaixaStepperCard({
  conta,
  variante,
  despesaSoShare = false,
  destaqueReembolso = false,
  entradaCaixaShare = false,
  permitirMultiplosAnexos = false,
  exigirCotistaCadastrado = false,
  permitirRemoverCotistaRateio = false,
  cotistasCarregando = false,
  catalogosEdicao,
  rotuloBaixa,
  onSalvar,
  onComprovante,
  onComprovanteIndividual,
  onAnexo,
  contasBancarias = [],
  cotistasDisponiveis = [],
  pagadoresDisponiveis = [],
  pagamentoPorRateio = false,
  exigirContaBancaria = false,
  onAgendarPagamento,
  comprovanteMaxSizeMb = 20,
  anexosEditaveis = true,
  disabled = false,
  tituloBotao = "Confirmar baixa",
}: BaixaStepperCardProps) {
  // Mesma regra de borda do flip: cor por tipo de baixa.
  const corBorda = destaqueReembolso
    ? "#4ade80"
    : despesaSoShare
      ? "#facc15"
      : variante === "DESPESA_SHARE"
        ? "#fb923c"
        : variante === "REEMBOLSO_SHARE"
          ? "#4ade80"
          : variante === "PAGAMENTO_DIRETO_COTISTA"
            ? "#60a5fa"
            : undefined;
  const estiloBorda = corBorda
    ? { borderColor: corBorda, borderWidth: destaqueReembolso ? "2px" : "1px", borderStyle: "solid" as const }
    : undefined;
  const naoCriarRateio = variante === "DESPESA_SHARE" || variante === "REEMBOLSO_SHARE";
  const ehDespesaShare = variante === "DESPESA_SHARE";
  const pagadorUnicoNaEntrada = entradaCaixaShare && exigirCotistaCadastrado && !pagamentoPorRateio;
  const totalInicial = calcularCentavos(conta);

  const [etapa, setEtapa] = useState(1);
  const [campoEditando, setCampoEditando] = useState<CampoDadosDespesa | null>(null);
  const [valorCampoEditado, setValorCampoEditado] = useState("");
  const [editandoAnexos, setEditandoAnexos] = useState(false);
  const [anexandoArquivos, setAnexandoArquivos] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [recibo, setRecibo] = useState<{ data: string; forma: string; valor: string } | null>(null);
  const anexosInputRef = useRef<HTMLInputElement | null>(null);

  const [descricao, setDescricao] = useState(conta.descricao || "");
  const [direcionadaPara, setDirecionadaPara] = useState(conta.direcionadaPara || conta.cotistaNome || "");
  const [direcionadaParaId, setDirecionadaParaId] = useState(conta.direcionadaParaId || "");
  const destinoEhColaborador = Boolean(conta.colaboradorId);
  const rotuloDestino = destinoEhColaborador ? "Colaborador" : "Cliente";
  const [dataEmissao, setDataEmissao] = useState(formatarDataInput(conta.dataEmissao));
  const [dataVencimento, setDataVencimento] = useState(formatarDataInput(conta.dataVencimento));
  const [aeronaveMatricula, setAeronaveMatricula] = useState(() => {
    if (conta.matriculaRegistro || conta.aeronaveMatricula) {
      return conta.matriculaRegistro || conta.aeronaveMatricula || "";
    }
    if (conta.aeronave && !pareceId(conta.aeronave)) return conta.aeronave;
    return "";
  });
  const [aeronaveId, setAeronaveId] = useState(conta.aeronaveId || "");
  const [fornecedor, setFornecedor] = useState(conta.fornecedor || "");
  const [fornecedorId, setFornecedorId] = useState(conta.fornecedorId || "");
  const [categoriaNome, setCategoriaNome] = useState(conta.categoriaNome || "");
  const [categoriaId, setCategoriaId] = useState(conta.categoriaId || "");
  const [subcategoria, setSubcategoria] = useState(conta.subcategoria || "");
  const [periodicidade, setPeriodicidade] = useState(conta.periodicidade || "");
  const [tipoRateio, setTipoRateio] = useState(() => normalizarTipoRateio(conta.tipoRateio));
  const [anexos, setAnexos] = useState<FlipAnexo[]>(conta.anexos || []);

  const formaPadrao = conta.formaPagamento || "PIX";
  const [dataPagamento, setDataPagamento] = useState(formatarDataInput(conta.dataPagamento) || hoje());
  const [valor, setValor] = useState(paraTexto(totalInicial));
  const [valorEfetivo, setValorEfetivo] = useState(
    paraTexto(conta.valorEfetivoBaixaCentavos ?? totalInicial),
  );
  const [valorEfetivoEditado, setValorEfetivoEditado] = useState(
    conta.valorEfetivoBaixaCentavos != null && conta.valorEfetivoBaixaCentavos !== totalInicial,
  );
  const [motivoDivergencia, setMotivoDivergencia] = useState(conta.motivoDivergenciaBaixa || "");
  const [bancoPagamento] = useState(conta.bancoPagamento || "");
  const [contaBancariaId, setContaBancariaId] = useState(conta.contaBancariaId || "");
  const [formaPagamento, setFormaPagamento] = useState(formaPadrao);
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl || "");
  const [quemPagouNome, setQuemPagouNome] = useState(
    () => conta.rateios?.find((r) => Number(r.percentual || 0) > 0)?.pagoPor || (exigirCotistaCadastrado ? conta.cotistaNome || "" : ""),
  );
  const [quemPagouId, setQuemPagouId] = useState<string | null>(
    () => conta.rateios?.find((r) => Number(r.percentual || 0) > 0)?.pagoPorId || (exigirCotistaCadastrado ? conta.cotistaId || null : null),
  );
  const [quemPagouTipo, setQuemPagouTipo] = useState<FlipPagador["tipo"] | null>(
    () => conta.rateios?.find((r) => Number(r.percentual || 0) > 0)?.tipoPagador || (exigirCotistaCadastrado && conta.cotistaId ? "COTISTA" : null),
  );
  // Pagamento único: um cotista paga 100% da despesa rateada em uma vez.
  // Ativado quando todas as linhas pendentes já apontam para o mesmo pagador.
  const [pagamentoUnicoAtivo, setPagamentoUnicoAtivo] = useState<boolean>(() => {
    if (!pagamentoPorRateio || ehDespesaShare) return false;
    const pendentes = (conta.rateios || []).filter(
      (r) => Number(r.percentual || 0) > 0 && r.saldoPendente !== false && r.pagarAgora !== false,
    );
    if (pendentes.length < 2) return false;
    const ids = new Set(pendentes.map((r) => r.pagoPorId || ""));
    return ids.size === 1 && [...ids][0] !== "";
  });
  const [pagadorUnicoId, setPagadorUnicoId] = useState<string | null>(
    () => conta.rateios?.find((r) => Number(r.percentual || 0) > 0)?.pagoPorId || (exigirCotistaCadastrado ? conta.cotistaId || null : null),
  );
  const [pagadorUnicoTipo, setPagadorUnicoTipo] = useState<FlipPagador["tipo"] | null>(
    () => conta.rateios?.find((r) => Number(r.percentual || 0) > 0)?.tipoPagador || (exigirCotistaCadastrado && conta.cotistaId ? "COTISTA" : null),
  );
  const [observacoes, setObservacoes] = useState(
    exigirCotistaCadastrado ? "" : conta.observacoes || "",
  );
  const [dataNovoVencimento, setDataNovoVencimento] = useState(
    formatarDataInput(conta.dataVencimento) || hoje(),
  );
  const [agendando, setAgendando] = useState(false);
  const [erroAgendamento, setErroAgendamento] = useState<string | null>(null);

  const semRateioOriginal = !naoCriarRateio && !(conta.rateios && conta.rateios.length);
  const [rateios, setRateios] = useState<FlipCotista[]>(() => {
    if (ehDespesaShare) return [];
    if (conta.rateios?.length) {
      const unico = conta.rateios.length === 1;
      return conta.rateios.map((r, index) => {
        const bruto = r as FlipCotista & Record<string, unknown>;
        const valorRateado = Number(bruto.valorCentavos ?? bruto.valor_rateado_centavos ?? 0);
        const valorPagoReal = bruto.valorPagoRealCentavos ?? bruto.valor_pago_real_centavos;
        const pagadorConta = pagadorUnicoNaEntrada && r.saldoPendente !== false && conta.cotistaId
          ? { id: conta.cotistaId, nome: conta.cotistaNome || "" }
          : undefined;
        return {
          ...r,
          id: String(bruto.id || `rateio-${index + 1}`),
          nome: String(bruto.nome ?? bruto.cotista_nome ?? ""),
          cotistaId: typeof bruto.cotistaId === "string"
            ? bruto.cotistaId
            : typeof bruto.cotista_id === "string"
              ? bruto.cotista_id
              : null,
          socioId: typeof bruto.socioId === "string"
            ? bruto.socioId
            : typeof bruto.socio_id === "string"
              ? bruto.socio_id
              : null,
          percentual: Number(bruto.percentual ?? bruto.percentual_sociedade ?? bruto.percentual_uso ?? 0),
          valorCentavos: valorRateado,
          dataPagamento:
            formatarDataInput(r.dataPagamento) ||
            formatarDataInput(conta.dataPagamento) ||
            (unico ? hoje() : ""),
          formaPagamento: r.formaPagamento || formaPadrao,
          ...(pagadorConta ? {
            pagoPor: pagadorConta.nome,
            pagoPorId: pagadorConta.id,
            tipoPagador: "COTISTA" as const,
          } : {}),
          pagarAgora: r.pagarAgora ?? true,
          valorPagoRealCentavos: valorPagoReal == null ? 0 : Number(valorPagoReal),
          valorPagoRealEditado: valorPagoReal != null,
        };
      });
    }
    if (variante === "REEMBOLSO_SHARE") return [];
    const cotistaInicialId = exigirCotistaCadastrado ? conta.cotistaId || null : null;
    return [
      {
        id: `novo-${Date.now()}`,
        nome: cotistaInicialId ? conta.cotistaNome || "" : "",
        cotistaId: cotistaInicialId,
        percentual: 100,
        valorCentavos: totalInicial,
        valorPagoRealCentavos: totalInicial,
        valorPagoRealEditado: false,
        pagoPor: cotistaInicialId ? conta.cotistaNome || "" : "",
        pagoPorId: cotistaInicialId,
        tipoPagador: cotistaInicialId ? "COTISTA" as const : undefined,
        dataPagamento: formatarDataInput(conta.dataPagamento) || hoje(),
        formaPagamento: formaPadrao,
        comprovanteUrl: null,
      },
    ];
  });

  const formasLista = useMemo(() => {
    const base = opcoesFormaPagamento(pagamentoPorRateio);
    if (formaPagamento && !base.some((f) => f.value === formaPagamento)) {
      return [...base, { value: formaPagamento, label: rotuloForma(formaPagamento) }];
    }
    return base;
  }, [pagamentoPorRateio, formaPagamento]);

  const tipoCaixaNorm = (conta.tipoCaixa || "").toLowerCase();
  const ehHolding = variante ? variante === "HOLDING" : tipoCaixaNorm.includes("holding");
  const pagadoresDisponiveisFiltrados = ehHolding
    ? pagadoresDisponiveis
    : pagadoresDisponiveis.filter((pagador) => pagador.tipo !== "HOLDING");
  const ehReembolsoShare = variante
    ? variante === "REEMBOLSO_SHARE"
    : tipoCaixaNorm.includes("reembolso") || tipoCaixaNorm.includes("share");
  const pagadorHolding = rateios.some(
    (r) => r.pagarAgora !== false && r.percentual > 0 && r.tipoPagador === "HOLDING",
  );
  const pagadorShare = rateios.some(
    (r) => r.pagarAgora !== false && r.percentual > 0 && r.tipoPagador === "SHARE",
  );
  const exigirDadosBancarios =
    exigirContaBancaria || ehHolding || ehReembolsoShare || ehDespesaShare || pagadorHolding || pagadorShare;
  const requerConta =
    exigirContaBancaria ||
    ehHolding ||
    ehDespesaShare ||
    rateios.some(
      (r) =>
        r.pagarAgora !== false &&
        r.percentual > 0 &&
        (r.tipoPagador === "SHARE" || r.tipoPagador === "HOLDING"),
    );

  const valorCentavos = paraCentavos(valor);
  const valorPagoRateioCentavos = rateios.reduce(
    (soma, rateio) =>
      Number(rateio.percentual || 0) > 0
        ? soma + Number(rateio.valorPagoRealCentavos ?? rateio.valorCentavos ?? 0)
        : soma,
    0,
  );
  const valorEfetivoBaixaCentavos = exigirCotistaCadastrado
    ? valorPagoRateioCentavos
    : paraCentavos(valorEfetivo);
  const diferencaCentavos = valorEfetivoBaixaCentavos - valorCentavos;
  const valorEfetivoValido =
    Number.isSafeInteger(valorEfetivoBaixaCentavos) && valorEfetivoBaixaCentavos > 0;
  const valoresPagosRateioValidos = rateios
    .filter((rateio) => Number(rateio.percentual || 0) > 0)
    .every((rateio) => Number.isSafeInteger(rateio.valorPagoRealCentavos) && Number(rateio.valorPagoRealCentavos) >= 0);
  const contasAtivas = contasBancarias.filter((i) => i.ativo !== false && i.ativo !== 0);

  const somaPercentual = useMemo(
    () => rateios.reduce((s, r) => s + Number(r.percentual || 0), 0),
    [rateios],
  );
  const somaRateio = useMemo(
    () => rateios.reduce((s, r) => s + Number(r.valorCentavos || 0), 0),
    [rateios],
  );
  const participantes = rateios.filter((r) => Number(r.percentual || 0) > 0);
  const unicoResponsavel = participantes.length === 1 && Number(participantes[0].percentual) >= 99.95;
  const comprovantePorLinha = !pagadorUnicoNaEntrada && !ehDespesaShare && (pagamentoPorRateio || !unicoResponsavel);
  const rateioFechado = Math.abs(somaPercentual - 100) < 0.05;

  // ====== Edição inline (lápis) ======
  const iniciarEdicaoCampo = (campo: CampoDadosDespesa, valorAtual: string) => {
    if (disabled) return;
    setCampoEditando(campo);
    setValorCampoEditado(valorAtual);
  };

  const cancelarEdicaoCampo = () => {
    setCampoEditando(null);
    setValorCampoEditado("");
  };

  const aplicarEdicaoCampo = () => {
    if (!campoEditando) return;
    switch (campoEditando) {
      case "descricao":
        setDescricao(valorCampoEditado);
        break;
      case "direcionadaPara":
        if (!destinoEhColaborador && catalogosEdicao?.clientes.length) {
          const cliente = catalogosEdicao.clientes.find((item) => item.id === valorCampoEditado);
          setDirecionadaParaId(cliente?.id || "");
          setDirecionadaPara(cliente?.label.replace(/ · (Cotista|Cliente)$/, "") || "");
        } else {
          setDirecionadaPara(valorCampoEditado);
        }
        break;
      case "aeronaveMatricula": {
        const aeronave = catalogosEdicao?.aeronaves.find((item) => item.id === valorCampoEditado);
        setAeronaveId(aeronave?.id || "");
        setAeronaveMatricula(aeronave?.label.toUpperCase() || valorCampoEditado.toUpperCase());
        break;
      }
      case "dataEmissao":
        setDataEmissao(valorCampoEditado);
        break;
      case "dataVencimento":
        setDataVencimento(valorCampoEditado);
        break;
      case "categoriaNome": {
        const categoria = catalogosEdicao?.categorias.find((item) => item.id === valorCampoEditado);
        setCategoriaId(categoria?.id.split(":").slice(1).join(":") || "");
        setCategoriaNome(categoria?.label.replace(/ · Cliente$/, "") || valorCampoEditado);
        break;
      }
      case "subcategoria":
        setSubcategoria(valorCampoEditado);
        break;
      case "fornecedor": {
        const fornecedorSelecionado = catalogosEdicao?.fornecedores.find((item) => item.id === valorCampoEditado);
        setFornecedorId(fornecedorSelecionado?.id.split(":").slice(1).join(":") || "");
        setFornecedor(fornecedorSelecionado?.label.replace(/ · (favorito|combustivel|agenda)$/i, "") || valorCampoEditado);
        break;
      }
      case "periodicidade":
        setPeriodicidade(valorCampoEditado);
        break;
    }
    cancelarEdicaoCampo();
  };

  const aoTeclarCampo = (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      aplicarEdicaoCampo();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelarEdicaoCampo();
    }
  };

  const atualizarCampoRateio = (
    id: string,
    campo: keyof FlipCotista,
    novoValor: string | number | boolean | null,
  ) => setRateios((l) => l.map((i) => (i.id === id ? { ...i, [campo]: novoValor } : i)));

  const alterarDataLinha = (id: string, novaData: string) => {
    atualizarCampoRateio(id, "dataPagamento", novaData);
    if (!pagamentoPorRateio && (unicoResponsavel || participantes[0]?.id === id)) {
      setDataPagamento(novaData);
    }
  };

  const alterarFormaLinha = (id: string, novaForma: string) => {
    atualizarCampoRateio(id, "formaPagamento", novaForma);
    if (!pagamentoPorRateio && (unicoResponsavel || participantes[0]?.id === id)) {
      setFormaPagamento(novaForma);
    }
  };

  const alterarPercentual = (id: string, texto: string) => {
    const pct = parseDecimalBR(texto);
    if (pct === null) return;
    // Edição livre por linha: NÃO redistribui os demais cotistas. Antes,
    // digitar 33,33 em um campo jogava 66,67 no segundo e zerava o terceiro.
    // A soma só precisa fechar em 100% ao salvar (validado no diálogo);
    // o botão "Dividir igualmente" abaixo facilita o rateio igualitário.
    const v = Math.round((valorCentavos * pct) / 100);
    setRateios((l) => l.map((i) => (i.id === id
      ? {
          ...i,
          percentual: pct,
          valorCentavos: v,
          valorPagoRealCentavos: i.valorPagoRealEditado ? i.valorPagoRealCentavos : v,
        }
      : i)));
  };

  const alterarValorRateio = (id: string, texto: string) => {
    const reais = parseDecimalBR(texto);
    if (reais === null) return;
    const centavos = Math.round(reais * 100);
    const pct = valorCentavos > 0 ? Number(((centavos / valorCentavos) * 100).toFixed(2)) : 0;
    // Mesma regra da edição de percentual: só a linha editada muda.
    setRateios((l) =>
      l.map((i) => (i.id === id
        ? {
            ...i,
            valorCentavos: centavos,
            percentual: pct,
            valorPagoRealCentavos: i.valorPagoRealEditado ? i.valorPagoRealCentavos : centavos,
          }
        : i)),
    );
  };

  /** Divide o total igualmente entre as linhas pendentes do rateio
   *  (ex.: 3 cotistas → 33,33 / 33,33 / 33,34), ajustando os centavos na
   *  última linha pendente para a soma fechar exatamente no total. */
  const dividirRateioIgualmente = () => {
    setRateios((l) => {
      const pendentes = l.filter((i) => i.saldoPendente !== false);
      if (!pendentes.length) return l;
      const fixos = l.filter((i) => i.saldoPendente === false);
      const totalFixoCentavos = fixos.reduce((soma, i) => soma + Number(i.valorCentavos || 0), 0);
      const restanteCentavos = Math.max(0, valorCentavos - totalFixoCentavos);
      const base = Math.floor(restanteCentavos / pendentes.length);
      const ultimoId = pendentes[pendentes.length - 1].id;
      let distribuido = 0;
      return l.map((i) => {
        if (i.saldoPendente === false) return i;
        const valorLinha = i.id === ultimoId
          ? restanteCentavos - distribuido
          : base;
        distribuido += valorLinha;
        const percentualLinha = valorCentavos > 0
          ? Number(((valorLinha / valorCentavos) * 100).toFixed(2))
          : 0;
        return {
          ...i,
          valorCentavos: valorLinha,
          percentual: percentualLinha,
          valorPagoRealCentavos: i.valorPagoRealEditado ? i.valorPagoRealCentavos : valorLinha,
        };
      });
    });
  };

  const alterarValorPagoReal = (id: string, texto: string) => {
    const reais = parseDecimalBR(texto);
    if (reais === null) return;
    setRateios((l) =>
      l.map((i) =>
        i.id === id
          ? { ...i, valorPagoRealCentavos: Math.round(reais * 100), valorPagoRealEditado: true }
          : i,
      ),
    );
  };

  /** "Quem pagou" da etapa de pagamento: grava na linha principal do rateio (quando há) e no campo geral. */
  const alterarQuemPagouGeral = (pagador?: FlipPagador | null, nomeLivre?: string) => {
    const nome = pagador?.nome || nomeLivre || "";
    setQuemPagouNome(nome);
    setQuemPagouId(pagador?.id || null);
    setQuemPagouTipo(pagador?.tipo || null);
    if (participantes.length) {
      const idPrincipal = participantes[0].id;
      setRateios((l) =>
        l.map((i) =>
          i.id === idPrincipal
            ? {
                ...i,
                pagoPor: nome || null,
                pagoPorId: pagador?.id || null,
                tipoPagador: pagador?.tipo || i.tipoPagador,
              }
            : i,
        ),
      );
    }
  };

  /** Pagamento único: o mesmo cotista passa a ser o pagador de todas as
   *  linhas pendentes. O rateio econômico não muda; só o desembolso é
   *  concentrado nele (o backend grava o total na linha dele e 0 nas demais). */
  const alterarPagadorUnico = (pagador: FlipPagador | null) => {
    setPagadorUnicoId(pagador?.id || null);
    setPagadorUnicoTipo(pagador?.tipo || null);
    setQuemPagouNome(pagador?.nome || "");
    setQuemPagouId(pagador?.id || null);
    setQuemPagouTipo(pagador?.tipo || null);
    if (!pagador) return;
    setRateios((l) =>
      l.map((i) =>
        i.saldoPendente === false
          ? i
          : {
              ...i,
              tipoPagador: pagador.tipo,
              pagoPorId: pagador.id,
              pagoPor: pagador.nome,
              pagarAgora: true,
            },
      ),
    );
  };

  const alterarDataEntradaUnica = (data: string) => {
    setDataPagamento(data);
    setRateios((l) => l.map((i) => i.saldoPendente === false ? i : { ...i, dataPagamento: data, dataInformadaCotista: false }));
  };

  const alterarFormaEntradaUnica = (forma: string) => {
    setFormaPagamento(forma);
    setRateios((l) => l.map((i) => i.saldoPendente === false ? i : { ...i, formaPagamento: forma }));
  };

  /** Ao ativar o pagamento único, reaplica o pagador já escolhido em todas
   *  as linhas pendentes, sem precisar selecionar "Pago por" linha a linha. */
  const ativarPagamentoUnico = (pagadorIdAtual: string | null, pagadorTipoAtual: FlipPagador["tipo"] | null) => {
    setPagamentoUnicoAtivo(true);
    if (!pagadorIdAtual) return;
    const pagador = pagadoresDisponiveisFiltrados.find(
      (p) => p.id === pagadorIdAtual && p.tipo === (pagadorTipoAtual || "COTISTA"),
    );
    if (pagador) alterarPagadorUnico(pagador);
  };

  const alterarValorTotal = (texto: string) => {
    setValor(texto);
    const novoTotal = paraCentavos(texto);
    if (!valorEfetivoEditado) setValorEfetivo(paraTexto(novoTotal));
    setRateios((l) =>
      l.map((i) => {
        const valorRateado = Math.round((novoTotal * Number(i.percentual || 0)) / 100);
        return {
          ...i,
          valorCentavos: valorRateado,
          valorPagoRealCentavos: i.valorPagoRealEditado ? i.valorPagoRealCentavos : valorRateado,
        };
      }),
    );
  };

  const definirCemPorCento = (idAlvo: string) => {
    setRateios((l) =>
      l.map((i) => {
        if (i.id !== idAlvo) {
          return {
            ...i,
            percentual: 0,
            valorCentavos: 0,
            valorPagoRealCentavos: 0,
            valorPagoRealEditado: false,
            pagoPor: "",
            pagoPorId: null,
            dataPagamento: "",
            pagarAgora: false,
          };
        }
        const cotista = pagadoresDisponiveis.find(
          (pagador) => pagador.tipo === "COTISTA" && pagador.id === i.cotistaId,
        );
        return {
          ...i,
          percentual: 100,
          valorCentavos,
          valorPagoRealCentavos: valorCentavos,
          valorPagoRealEditado: false,
          tipoPagador: "COTISTA" as const,
          pagoPorId: cotista?.id || i.cotistaId || null,
          pagoPor: cotista?.nome || i.nome,
          dataPagamento: i.dataPagamento || dataPagamento || hoje(),
          formaPagamento: i.formaPagamento || formaPagamento,
          pagarAgora: true,
        };
      }),
    );
    setTipoRateio("VOO_EMPRESTIMO");
  };

  const adicionarCotistaRateio = () => {
    const novoId = `novo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const restantePct = Math.max(0, Number((100 - somaPercentual).toFixed(2)));
    const restanteCentavos = Math.max(0, valorCentavos - somaRateio);
    setRateios((l) => [
      ...l,
      {
        id: novoId,
        nome: "",
        percentual: l.length === 0 ? 100 : restantePct,
        valorCentavos: l.length === 0 ? valorCentavos : restanteCentavos,
        valorPagoRealCentavos: l.length === 0 ? valorCentavos : restanteCentavos,
        valorPagoRealEditado: false,
        pagoPor: "",
        dataPagamento: dataPagamento || hoje(),
        formaPagamento,
        comprovanteUrl: null,
      },
    ]);
  };

  const removerCotistaRateio = (id: string) => setRateios((atuais) => {
    const restantes = atuais.filter((item) => item.id !== id);
    if (!permitirRemoverCotistaRateio) return restantes;
    return recalcularValoresRateio(
      restantes,
      valorCentavos,
      percentuaisAposRemocao(restantes),
    );
  });

  const uploadComprovanteIndividual = (id: string, file: File | null) => {
    if (!file || !onComprovanteIndividual) return;
    void onComprovanteIndividual(id, file).then((url) => {
      if (url) atualizarCampoRateio(id, "comprovanteUrl", url);
    });
  };

  const anexarMultiplosArquivos = async (arquivos: File[]) => {
    if (!arquivos.length || !onAnexo) return;
    setAnexandoArquivos(true);
    try {
      for (const arquivo of arquivos) {
        const url = await onAnexo(arquivo);
        if (!url) continue;
        setAnexos((atuais) =>
          atuais.some((anexo) => anexo.url === url)
            ? atuais
            : [...atuais, { nome: arquivo.name, url, tipo: arquivo.type }],
        );
      }
    } finally {
      setAnexandoArquivos(false);
    }
  };

  const rateioIncompleto = rateios.some(
    (r) => Number(r.percentual || 0) > 0 && !(r.cotistaId || r.nome.trim()),
  );

  const bloqueadoParaSalvar =
    disabled ||
    agendando ||
    anexandoArquivos ||
    salvando ||
    valorCentavos <= 0 ||
    rateioIncompleto ||
    (exigirCotistaCadastrado && !rateioFechado) ||
    (exigirCotistaCadastrado && !valoresPagosRateioValidos) ||
    (exigirCotistaCadastrado && valorPagoRateioCentavos !== valorCentavos) ||
    (pagamentoPorRateio &&
      pagamentoUnicoAtivo &&
      (!pagadorUnicoId ||
        !pagadoresDisponiveisFiltrados.some(
          (p) => p.id === pagadorUnicoId && p.tipo === (pagadorUnicoTipo || "COTISTA"),
        ))) ||
    (!pagamentoPorRateio &&
      (!valorEfetivoValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim()))) ||
    (requerConta && contasBancarias.length > 0 && !contaBancariaId);

  const salvar = async () => {
    if (bloqueadoParaSalvar) return;
    setErroSalvar(null);
    setSalvando(true);

    const linhaPrincipal = participantes[0];
    const linhaPagadora = participantes.find(
      (r) => r.pagarAgora !== false && r.saldoPendente !== false,
    );
    const dataFinal = pagamentoPorRateio
      ? linhaPagadora?.dataPagamento || hoje()
      : linhaPrincipal?.dataPagamento || dataPagamento || hoje();
    const formaFinal = pagamentoPorRateio
      ? linhaPagadora?.formaPagamento || formaPagamento
      : linhaPrincipal?.formaPagamento || formaPagamento;
    const valorFinal = pagamentoPorRateio ? valorCentavos : valorEfetivoBaixaCentavos;
    const divergencia = valorEfetivoBaixaCentavos !== valorCentavos;

    try {
      await onSalvar({
        descricao,
        direcionadaPara,
        direcionadaParaId,
        direcionadaParaTipo: !destinoEhColaborador
          ? direcionadaParaId.startsWith("cliente:")
            ? "CLIENTE"
            : "COTISTA"
          : undefined,
        dataEmissao,
        dataVencimento,
        aeronaveMatricula,
        aeronaveId,
        fornecedor,
        fornecedorId,
        categoriaNome,
        categoriaId,
        subcategoria,
        periodicidade,
        tipoRateio: ehDespesaShare ? "" : tipoRateio,
        dataPagamento: dataFinal,
        valorEfetivoBaixaCentavos: valorFinal,
        motivoDivergenciaBaixa:
          !pagamentoPorRateio && divergencia ? motivoDivergencia.trim() : undefined,
        anexos,
        bancoPagamento,
        contaBancariaId,
        formaPagamento: formaFinal,
        comprovanteUrl: comprovanteUrl || undefined,
        observacoes: exigirCotistaCadastrado ? undefined : observacoes || undefined,
        rateios: ehDespesaShare ? [] : rateios,
        pagoPor: linhaPrincipal?.pagoPor || quemPagouNome.trim() || undefined,
        pagamentoUnico: pagamentoPorRateio ? pagamentoUnicoAtivo : undefined,
        pagadorUnicoId: pagamentoPorRateio && pagamentoUnicoAtivo ? pagadorUnicoId : undefined,
        pagadorUnicoTipo:
          pagamentoPorRateio && pagamentoUnicoAtivo
            ? pagadorUnicoTipo || undefined
            : undefined,
        criarRateio: !naoCriarRateio && semRateioOriginal && rateios.length > 0,
      });
      setRecibo({
        data: formatarDataBR(dataFinal),
        forma: rotuloForma(formaFinal),
        valor: moeda(valorFinal),
      });
    } catch (error) {
      setErroSalvar(userFacingMessage(error, "Não foi possível confirmar a baixa."));
    } finally {
      setSalvando(false);
    }
  };

  const agendarPagamento = async () => {
    if (!onAgendarPagamento) return;
    const dataValida = new Date(`${dataNovoVencimento}T12:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dataNovoVencimento) ||
      !Number.isFinite(dataValida.getTime()) ||
      dataValida.toISOString().slice(0, 10) !== dataNovoVencimento
    ) {
      setErroAgendamento("Informe uma data prevista válida.");
      return;
    }
    if (dataNovoVencimento === formatarDataInput(conta.dataVencimento)) {
      setErroAgendamento("Escolha uma data diferente do vencimento atual.");
      return;
    }
    setAgendando(true);
    setErroAgendamento(null);
    try {
      await onAgendarPagamento(dataNovoVencimento);
    } catch (error) {
      setErroAgendamento(userFacingMessage(error, "Não foi possível agendar o pagamento."));
    } finally {
      setAgendando(false);
    }
  };

  const rotuloTipo =
    rotuloBaixa ??
    (entradaCaixaShare
      ? "Entrada Caixa Share"
      : ehDespesaShare
        ? "Despesa Share"
        : ehHolding
          ? "Despesa da Holding"
          : ehReembolsoShare
            ? "Reembolso Share"
            : "Pagamento Direto");

  const wizardSteps = [
    { id: 1, title: entradaCaixaShare ? "Recebimento" : "Despesa", description: entradaCaixaShare ? "Confira os dados da entrada" : "Dados da despesa e anexos", icone: FileText },
    { id: 2, title: "Pagamento", description: "Rateio, quem pagou e a data", icone: CreditCard },
  ];

  const irParaEtapa = (novaEtapa: number) => {
    if (campoEditando) aplicarEdicaoCampo();
    setEtapa(Math.min(wizardSteps.length, Math.max(1, novaEtapa)));
  };
  const etapaAtual = wizardSteps[etapa - 1];
  // Data já informada no lançamento do cotista: quando todas as parcelas a
  // baixar têm dataInformadaCotista, a etapa de pagamento não repete o campo.
  const linhasBaixaAgora = rateios.filter((r) => Number(r.percentual || 0) > 0 && r.pagarAgora !== false && r.saldoPendente !== false);
  const dataJaInformada = pagamentoPorRateio && linhasBaixaAgora.length > 0 && linhasBaixaAgora.every((r) => r.dataInformadaCotista);

  return (
    <section
      className="mx-auto flex w-full max-w-[464px] flex-col gap-6 rounded-2xl border bg-card px-[7px] py-6 text-card-foreground shadow-sm"
      style={estiloBorda}
      aria-label={entradaCaixaShare ? "Cartão de recebimento do Caixa Share" : "Cartão de baixa de pagamento"}
    >
      {/* Input compartilhado: montado fora das etapas para os botões de anexos das etapas 2/3 funcionarem. */}
      {permitirMultiplosAnexos && onAnexo && etapa !== 1 ? (
        <input
          ref={anexosInputRef}
          type="file"
          hidden
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const arquivos = Array.from(event.currentTarget.files || []);
            event.currentTarget.value = "";
            void anexarMultiplosArquivos(arquivos);
          }}
        />
      ) : null}

      <div className="relative">
        <div className="mb-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-muted-foreground">{rotuloTipo}</p>
            <h2 className="mt-1 text-2xl font-bold leading-tight tracking-tight text-foreground">
              {entradaCaixaShare ? "Dados do recebimento" : etapa === 1 ? "Dados da despesa" : "Pagamento da baixa"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {etapaAtual?.description}
              {etapa === 1 && !entradaCaixaShare ? " · Use o lápis para editar os campos" : ""}
            </p>
          </div>
          <strong className="shrink-0 text-xl font-bold tabular-nums text-foreground">{moeda(valorCentavos)}</strong>
        </div>

        <div className="my-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-muted-foreground">
              Etapa {etapa} de {wizardSteps.length}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {Math.round((etapa / wizardSteps.length) * 100)}%
            </span>
          </div>
          <span
            role="progressbar"
            aria-label="Progresso da baixa"
            aria-valuemin={1}
            aria-valuemax={wizardSteps.length}
            aria-valuenow={etapa}
            className="block h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <span
              className="block h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(etapa / wizardSteps.length) * 100}%` }}
            />
          </span>
          <ol className="flex items-start">
            {wizardSteps.map((passo, indice) => {
              const ativo = passo.id === etapa;
              const concluido = passo.id < etapa;
              const Icone = passo.icone;
              return (
                <li key={passo.id} className="flex min-w-0 flex-1 items-start">
                  <button
                    type="button"
                    onClick={() => irParaEtapa(passo.id)}
                    disabled={disabled}
                    aria-current={ativo ? "step" : undefined}
                    aria-label={`Etapa ${passo.id}: ${passo.title}`}
                    className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-2 rounded-xl px-1 py-1 text-center text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  >
                    <span
                      className={`flex size-10 items-center justify-center rounded-xl border transition-colors ${
                        ativo
                          ? "border-foreground/50 bg-muted text-foreground"
                          : concluido
                            ? "border-primary/60 bg-primary/15 text-primary"
                            : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {concluido ? <Check className="size-4" aria-hidden="true" /> : <Icone className="size-4" aria-hidden="true" />}
                    </span>
                    <span className={`truncate font-medium ${ativo ? "text-foreground" : "text-muted-foreground"}`}>{passo.title}</span>
                  </button>
                  {indice < wizardSteps.length - 1 ? (
                    <span
                      className={`mt-6 h-px w-4 shrink-0 ${concluido ? "bg-primary/50" : "bg-border"}`}
                      aria-hidden="true"
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>

        {recibo && (
          <div className="mb-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm leading-relaxed" role="status">
            <p className="mb-2 font-semibold text-emerald-700 dark:text-emerald-200">
              {entradaCaixaShare ? "Recebimento registrado com sucesso." : "Baixa registrada com sucesso."}
            </p>
            <dl className="grid gap-2 border-t border-border pt-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Valor</dt>
                <dd className="font-semibold tabular-nums text-foreground">{recibo.valor}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Data</dt>
                <dd className="font-medium text-foreground">{recibo.data}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Forma</dt>
                <dd className="font-medium text-foreground">{recibo.forma}</dd>
              </div>
              {aeronaveMatricula && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Aeronave</dt>
                  <dd className="font-medium text-foreground">{aeronaveMatricula}</dd>
                </div>
              )}
            </dl>
            <button
              type="button"
              onClick={() => setRecibo(null)}
              className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300/80 underline-offset-4 transition hover:text-emerald-700 dark:text-emerald-200 hover:underline"
            >
              Revisar baixa
            </button>
          </div>
        )}

        {/* ============ ETAPA 1: DADOS DA DESPESA + ANEXOS ============ */}
        {etapa === 1 && (
          <div className="space-y-3">
            <CampoEditavel
              label="Descrição"
              value={rotuloFinanceiro(descricao || "Despesa sem descrição")}
              quebrarLinha
              editando={campoEditando === "descricao"}
              aoEditar={() => iniciarEdicaoCampo("descricao", descricao)}
              aoCancelar={cancelarEdicaoCampo}
              aoSalvar={aplicarEdicaoCampo}
              desabilitado={disabled}
              editor={
                <Input
                  autoFocus
                  className={inp}
                  value={valorCampoEditado}
                  onChange={(event) => setValorCampoEditado(event.target.value)}
                  onKeyDown={aoTeclarCampo}
                  disabled={disabled}
                />
              }
            />

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <CampoEditavel
                label={rotuloDestino}
                value={direcionadaPara || "Não informado"}
                editando={campoEditando === "direcionadaPara"}
                aoEditar={() =>
                  iniciarEdicaoCampo(
                    "direcionadaPara",
                    destinoEhColaborador
                      ? direcionadaPara
                      : valorOpcaoAtual(catalogosEdicao?.clientes, direcionadaParaId, direcionadaPara),
                  )
                }
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  !destinoEhColaborador ? (
                    <SearchableCombobox
                      items={catalogosEdicao?.clientes ?? []}
                      value={valorCampoEditado}
                      onChange={setValorCampoEditado}
                      placeholder="Selecione o cliente"
                      searchPlaceholder="Buscar cotista ou cliente..."
                      emptyMessage="Nenhum cotista ou cliente encontrado."
                      disabled={disabled || !catalogosEdicao?.clientes.length}
                      wrapSelectedLabel
                      wrapItemLabels
                      className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                    />
                  ) : (
                    <Input
                      autoFocus
                      className={inp}
                      value={valorCampoEditado}
                      onChange={(event) => setValorCampoEditado(event.target.value)}
                      onKeyDown={aoTeclarCampo}
                      disabled={disabled}
                    />
                  )
                }
              />
              <CampoEditavel
                label="Aeronave"
                value={aeronaveMatricula || "Não informada"}
                icon={<Plane size={11} />}
                editando={campoEditando === "aeronaveMatricula"}
                aoEditar={() => iniciarEdicaoCampo("aeronaveMatricula", valorOpcaoAtual(catalogosEdicao?.aeronaves, aeronaveId, aeronaveMatricula))}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <SearchableCombobox
                    items={catalogosEdicao?.aeronaves ?? []}
                    value={valorCampoEditado}
                    onChange={setValorCampoEditado}
                    placeholder="Selecione a aeronave"
                    searchPlaceholder="Buscar aeronave..."
                    emptyMessage="Nenhuma aeronave encontrada."
                    disabled={disabled || !catalogosEdicao?.aeronaves.length}
                    className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                  />
                }
              />
              <CampoEditavel
                label="Emissão"
                value={formatarDataBR(dataEmissao)}
                icon={<CalendarDays size={11} />}
                editando={campoEditando === "dataEmissao"}
                aoEditar={() => iniciarEdicaoCampo("dataEmissao", formatarDataInput(dataEmissao))}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <Input
                    autoFocus
                    type="date"
                    className={inp}
                    value={valorCampoEditado}
                    onChange={(event) => setValorCampoEditado(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={aoTeclarCampo}
                    disabled={disabled}
                  />
                }
              />
              <CampoEditavel
                label="Vencimento"
                value={formatarDataBR(dataVencimento)}
                icon={<CalendarDays size={11} />}
                editando={campoEditando === "dataVencimento"}
                aoEditar={() => iniciarEdicaoCampo("dataVencimento", formatarDataInput(dataVencimento))}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <Input
                    autoFocus
                    type="date"
                    className={inp}
                    value={valorCampoEditado}
                    onChange={(event) => setValorCampoEditado(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={aoTeclarCampo}
                    disabled={disabled}
                  />
                }
              />
              <CampoEditavel
                label="Categoria"
                value={categoriaNome || "Sem categoria"}
                editando={campoEditando === "categoriaNome"}
                aoEditar={() => iniciarEdicaoCampo("categoriaNome", valorOpcaoAtual(catalogosEdicao?.categorias, categoriaId, categoriaNome))}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <SearchableCombobox
                    items={catalogosEdicao?.categorias ?? []}
                    value={valorCampoEditado}
                    onChange={setValorCampoEditado}
                    placeholder="Selecione a categoria"
                    searchPlaceholder="Buscar categoria..."
                    emptyMessage="Nenhuma categoria encontrada."
                    disabled={disabled || !catalogosEdicao?.categorias.length}
                    wrapSelectedLabel
                    wrapItemLabels
                    className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                  />
                }
              />
              <CampoEditavel
                label="Subcategoria"
                value={subcategoria || "Não informada"}
                editando={campoEditando === "subcategoria"}
                aoEditar={() => iniciarEdicaoCampo("subcategoria", subcategoria)}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <SearchableCombobox
                    items={catalogosEdicao?.subcategorias ?? []}
                    value={valorCampoEditado}
                    onChange={setValorCampoEditado}
                    placeholder="Selecione a subcategoria"
                    searchPlaceholder="Buscar subcategoria..."
                    emptyMessage="Nenhuma subcategoria encontrada."
                    disabled={disabled || !catalogosEdicao?.subcategorias.length}
                    wrapSelectedLabel
                    wrapItemLabels
                    className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                  />
                }
              />
              <CampoEditavel
                label="Fornecedor"
                value={rotuloFinanceiro(fornecedor || "Não informado")}
                icon={<Store size={11} />}
                editando={campoEditando === "fornecedor"}
                aoEditar={() => iniciarEdicaoCampo("fornecedor", valorOpcaoAtual(catalogosEdicao?.fornecedores, fornecedorId, fornecedor))}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <SearchableCombobox
                    items={catalogosEdicao?.fornecedores ?? []}
                    value={valorCampoEditado}
                    onChange={setValorCampoEditado}
                    placeholder="Selecione o fornecedor"
                    searchPlaceholder="Buscar fornecedor..."
                    emptyMessage="Nenhum fornecedor encontrado."
                    disabled={disabled || !catalogosEdicao?.fornecedores.length}
                    wrapSelectedLabel
                    wrapItemLabels
                    className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                  />
                }
              />
              <CampoEditavel
                label="Periodicidade"
                value={periodicidade || "Não informada"}
                editando={campoEditando === "periodicidade"}
                aoEditar={() => iniciarEdicaoCampo("periodicidade", periodicidade)}
                aoCancelar={cancelarEdicaoCampo}
                aoSalvar={aplicarEdicaoCampo}
                desabilitado={disabled}
                editor={
                  <SearchableCombobox
                    items={opcoesPeriodicidade}
                    value={valorCampoEditado}
                    onChange={setValorCampoEditado}
                    placeholder="Selecione a periodicidade"
                    searchPlaceholder="Buscar periodicidade..."
                    emptyMessage="Nenhuma periodicidade encontrada."
                    disabled={disabled}
                    wrapSelectedLabel
                    wrapItemLabels
                    className="h-8 min-h-8 border-border bg-background text-xs text-foreground"
                  />
                }
              />
            </div>

            <div className="mt-4 rounded-2xl border border-border bg-background p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-muted-foreground">
                  <Paperclip size={11} /> Anexos da despesa
                </p>
                <div className="flex items-center gap-1.5">
                  {permitirMultiplosAnexos && onAnexo && (
                    <input
                      ref={anexosInputRef}
                      type="file"
                      hidden
                      multiple
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const arquivos = Array.from(event.currentTarget.files || []);
                        event.currentTarget.value = "";
                        void anexarMultiplosArquivos(arquivos);
                      }}
                    />
                  )}
                  {anexosEditaveis && (
                    <button
                      type="button"
                      onClick={() => setEditandoAnexos((atual) => !atual)}
                      disabled={disabled}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:bg-muted/50 disabled:opacity-50"
                      aria-label={editandoAnexos ? "Concluir edição dos anexos" : "Editar anexos"}
                    >
                      {editandoAnexos ? <Check size={11} /> : <Pencil size={11} />}
                      {editandoAnexos ? "Concluir" : "Editar"}
                    </button>
                  )}
                </div>
              </div>
              {editandoAnexos && anexosEditaveis ? (
                anexos.length ? (
                  <div className="space-y-1.5">
                    {anexos.map((anexo, index) => (
                      <div
                        key={`${anexo.url || anexo.nome}-${index}`}
                        className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-1.5"
                      >
                        <span className="truncate text-xs text-muted-foreground">{anexo.nome}</span>
                        <Input
                          aria-label={`Número do anexo ${index + 1}`}
                          placeholder="Número"
                          className={inp}
                          value={anexo.numero || ""}
                          onChange={(e) =>
                            setAnexos((l) =>
                              l.map((it, i) => (i === index ? { ...it, numero: e.target.value } : it)),
                            )
                          }
                          disabled={disabled}
                        />
                        <button
                          type="button"
                          aria-label={`Remover anexo ${anexo.nome}`}
                          onClick={() => setAnexos((l) => l.filter((_, i) => i !== index))}
                          disabled={disabled}
                          className="rounded-lg border border-border p-1.5 text-muted-foreground transition hover:bg-red-500/20 hover:text-red-700 dark:text-red-200"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Nenhum anexo informado.</p>
                )
              ) : anexos.length ? (
                <div className="space-y-1">
                  <BaixaDocumentos
                    documentos={anexos.filter((a): a is FlipAnexo & { url: string } => Boolean(a.url))}
                    disabled={disabled}
                  />
                  {anexos.some((a) => a.numero) && (
                    <p className="text-[11px] text-muted-foreground">
                      Nº: {anexos.filter((a) => a.numero).map((a) => `${a.nome} ${a.numero}`).join(" · ")}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum anexo informado.</p>
              )}
            </div>

            {!exigirCotistaCadastrado && (
              <div className="mt-3.5 flex items-baseline justify-between border-t border-border pt-3">
                <span className="text-xs font-medium text-muted-foreground">{entradaCaixaShare ? "Total da entrada" : "Total"}</span>
                <strong className="text-xl font-bold tracking-tight tabular-nums text-foreground">
                  {moeda(valorCentavos)}
                </strong>
              </div>
            )}
          </div>
        )}

        {/* ============ DESPESA: COTISTAS E RATEIO ============ */}
        {etapa === 2 && (
          <div>
            <h3 className="line-clamp-2 text-base font-semibold leading-snug text-foreground" title={rotuloFinanceiro(descricao || "Despesa")}>
              {rotuloFinanceiro(descricao || "Despesa")}
            </h3>

            {!ehDespesaShare && !exigirCotistaCadastrado && (
              <div className="mt-4 space-y-3 rounded-2xl border border-border bg-background p-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Total</span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">{moeda(valorCentavos)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Rateado</span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">{moeda(somaRateio)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Percentual</span>
                    <strong className={`text-sm font-bold tabular-nums ${rateioFechado ? "text-emerald-600 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300"}`}>
                      {somaPercentual.toFixed(2)}%
                    </strong>
                  </div>
                </div>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted/50"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(100, Math.max(0, somaPercentual)))}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${rateioFechado ? "bg-emerald-400" : "bg-amber-300"}`}
                    style={{ width: `${Math.min(100, Math.max(0, somaPercentual))}%` }}
                  />
                </div>
              </div>
            )}

            {exigirCotistaCadastrado && (
              <div className="mt-4 space-y-3 rounded-2xl border border-border bg-background p-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Total</span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">{moeda(valorCentavos)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Recebido</span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">{moeda(valorPagoRateioCentavos)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Percentual</span>
                    <strong className={`text-sm font-bold tabular-nums ${rateioFechado ? "text-emerald-600 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300"}`}>
                      {somaPercentual.toFixed(2)}%
                    </strong>
                  </div>
                </div>
                {valorPagoRateioCentavos !== valorCentavos && (
                  <p className="text-center text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Faltam {moeda(Math.abs(valorCentavos - valorPagoRateioCentavos))} para fechar o recebimento.
                  </p>
                )}
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted/50"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(100, Math.max(0, somaPercentual)))}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${rateioFechado ? "bg-emerald-400" : "bg-amber-300"}`}
                    style={{ width: `${Math.min(100, Math.max(0, somaPercentual))}%` }}
                  />
                </div>
              </div>
            )}

            <div className={`mt-2.5 grid grid-cols-1 gap-2 ${ehDespesaShare || exigirCotistaCadastrado ? "" : "min-[380px]:grid-cols-[minmax(112px,0.62fr)_minmax(0,1.5fr)]"}`}>
              {!exigirCotistaCadastrado && (
                <Campo label="Valor total (R$)">
                  <Input
                    inputMode="decimal"
                    className={`${inp} tabular-nums`}
                    value={valor}
                    onChange={(e) => alterarValorTotal(e.target.value)}
                    disabled={disabled}
                  />
                </Campo>
              )}
              {!ehDespesaShare && (
                <Campo label="Tipo de rateio">
                  <select
                    className={`${sel} text-[11px]`}
                    value={tipoRateio}
                    onChange={(e) => setTipoRateio(e.target.value)}
                    disabled={disabled}
                  >
                    <option value="" className="bg-background">Selecione</option>
                    {opcoesRateio.map((opcao) => (
                      <option key={opcao.id} value={opcao.id} className="bg-background">
                        {opcao.label}
                      </option>
                    ))}
                  </select>
                </Campo>
              )}
            </div>

            {!ehDespesaShare && (
              <div className="relative mt-3 overflow-visible rounded-2xl border border-border bg-muted/50 px-1.5 pb-2.5 pt-2.5">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">
                      Cotistas e rateio
                    </span>
                    <span className="rounded-full bg-muted/50 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-muted-foreground">
                      {rateios.length}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {rateios.filter((r) => r.saldoPendente !== false).length >= 2 && (
                      <button
                        type="button"
                        onClick={dividirRateioIgualmente}
                        disabled={disabled}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground transition hover:bg-muted/50 disabled:opacity-50"
                        title="Divide o total igualmente entre os cotistas do rateio"
                      >
                        Dividir igualmente
                      </button>
                    )}
                    {!naoCriarRateio && (!cotistasDisponiveis.length || rateios.length < cotistasDisponiveis.length) && (
                      <button
                        type="button"
                        onClick={adicionarCotistaRateio}
                        disabled={disabled}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground transition hover:bg-muted/50 disabled:opacity-50"
                      >
                        <Plus size={11} /> Adicionar
                      </button>
                    )}
                  </div>
                </div>

                {semRateioOriginal && (
                  <p className="mx-1 mb-2 rounded-xl border border-amber-300/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-100">
                    Esta despesa não tem rateio salvo. Preencha abaixo: ele será criado ao confirmar a baixa.
                  </p>
                )}

                <div className="space-y-2 pb-1">
                  {rateios.map((r) => {
                    return (
                      <div key={r.id} className="rounded-xl border border-border bg-background p-2">
                        <div className="flex items-center gap-1.5">
                          {cotistasDisponiveis.length > 0 || exigirCotistaCadastrado ? (
                            <select
                              className={`${selCompact} flex-1 font-semibold`}
                              value={r.cotistaId || ""}
                              onChange={(e) => {
                                const c = cotistasDisponiveis.find((i) => i.id === e.target.value);
                                setRateios((l) =>
                                  l.map((it) =>
                                    it.id === r.id
                                      ? {
                                          ...it,
                                          cotistaId: c?.id || null,
                                          socioId: c?.socioId || null,
                                          nome: c?.nome || "",
                                          pagoPorId: c?.id || null,
                                          tipoPagador: "COTISTA" as const,
                                          pagoPor: c?.nome || "",
                                        }
                                      : it,
                                  ),
                                );
                              }}
                              disabled={disabled || cotistasCarregando || cotistasDisponiveis.length === 0}
                            >
                              <option value="" className="bg-background">
                                {cotistasCarregando
                                  ? "Carregando cotistas..."
                                  : cotistasDisponiveis.length
                                    ? "Selecione o cotista"
                                    : "Nenhum cotista disponível"}
                              </option>
                              {cotistasDisponiveis.map((c) => (
                                <option key={c.id} value={c.id} className="bg-background">
                                  {c.nome}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Input
                              className={`${inpCompact} flex-1 font-semibold`}
                              placeholder="Nome do cotista"
                              value={r.nome}
                              onChange={(e) => atualizarCampoRateio(r.id, "nome", e.target.value)}
                              disabled={disabled}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => definirCemPorCento(r.id)}
                            disabled={disabled}
                            className="shrink-0 rounded-full border border-border bg-muted/50 px-2 py-1 text-[10px] font-bold text-muted-foreground transition hover:border-amber-300/40 hover:bg-amber-400/15 hover:text-amber-700 dark:text-amber-200 disabled:opacity-40"
                            title={`Percentual atual ${textoPercentualPill(r.percentual)}. Clique para dar 100% a este cotista (os demais ficam com 0).`}
                            aria-label={`Percentual de ${r.nome || "cotista"}: ${textoPercentualPill(r.percentual)}. Definir 100%`}
                          >
                            {textoPercentualPill(r.percentual)}
                          </button>
                          {(!pagamentoPorRateio || permitirRemoverCotistaRateio) && (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                removerCotistaRateio(r.id);
                              }}
                              disabled={disabled || (permitirRemoverCotistaRateio && (r.saldoPendente === false || rateios.filter((x) => x.saldoPendente !== false).length <= 1))}
                              className="shrink-0 rounded-full p-1 text-muted-foreground transition hover:bg-red-500/20 hover:text-red-700 dark:text-red-300 disabled:cursor-not-allowed disabled:opacity-30"
                              title={permitirRemoverCotistaRateio ? "Remover cotista do rateio" : "Remover cotista"}
                              aria-label={`Remover ${r.nome || "cotista"} do rateio`}
                            >
                              {permitirRemoverCotistaRateio ? <X size={13} /> : <Trash2 size={13} />}
                            </button>
                          )}
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          <Campo label="Percentual (%)">
                            <InputRateio
                              valorNumerico={r.percentual}
                              formatar={formatarPercentualTexto}
                              className={inpCompact}
                              onValorChange={(texto) => alterarPercentual(r.id, texto)}
                              disabled={disabled || (permitirRemoverCotistaRateio && r.saldoPendente === false)}
                            />
                          </Campo>
                          <Campo label={exigirCotistaCadastrado ? "Valor rateado (R$)" : "Valor individual (R$)"}>
                            <InputRateio
                              valorNumerico={r.valorCentavos}
                              formatar={paraTexto}
                              className={inpCompact}
                              onValorChange={(texto) => alterarValorRateio(r.id, texto)}
                              disabled={disabled || (permitirRemoverCotistaRateio && r.saldoPendente === false)}
                            />
                          </Campo>
                          {exigirCotistaCadastrado && (
                            <Campo label="Valor pago (R$)">
                              <div className="flex items-center gap-1">
                                <InputRateio
                                  valorNumerico={r.valorPagoRealCentavos ?? 0}
                                  formatar={paraTexto}
                                  className={`${inpCompact} flex-1`}
                                  onValorChange={(texto) => alterarValorPagoReal(r.id, texto)}
                                  disabled={disabled}
                                />
                                {r.id === rateios[0]?.id && permitirMultiplosAnexos && onAnexo && (
                                  <button
                                    type="button"
                                    onClick={() => anexosInputRef.current?.click()}
                                    disabled={disabled || anexandoArquivos}
                                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-300/30 bg-emerald-500/10 px-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-100 transition hover:bg-emerald-500/20 disabled:opacity-50"
                                    aria-label={anexandoArquivos ? "Enviando anexos" : "Anexar documentos ao lançamento"}
                                  >
                                    <Paperclip size={11} />
                                    {anexandoArquivos ? "Enviando..." : "Adicionar arquivos"}
                                  </button>
                                )}
                              </div>
                            </Campo>
                          )}
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {ehDespesaShare && (
              <p className="mt-3 rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-[11px] text-muted-foreground">
                Despesa da Share: sem rateio por cotista. Informe data, forma e valor na etapa de pagamento.
              </p>
            )}
          </div>
        )}

        {/* ============ ETAPA 2: PAGAMENTO ============ */}
        {etapa === 2 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-foreground">
              {entradaCaixaShare ? "Pagamento e recebimento" : "Pagamento da baixa"}
            </h3>
            {pagadorUnicoNaEntrada && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                <h4 className="text-xs font-semibold text-foreground">Dados deste recebimento</h4>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                  <Campo label="Quem pagou">
                    {pagadoresDisponiveisFiltrados.length ? (
                      <select
                        className={selCompact}
                        value={pagadorUnicoId ? `${pagadorUnicoTipo || "COTISTA"}:${pagadorUnicoId}` : ""}
                        onChange={(e) => {
                          const [tipo, pid] = e.target.value.split(":");
                          const pagador = pagadoresDisponiveisFiltrados.find((item) => item.tipo === tipo && item.id === pid);
                          alterarPagadorUnico(pagador || null);
                        }}
                        disabled={disabled || cotistasCarregando}
                      >
                        <option value="" className="bg-background">Selecione quem pagou</option>
                        {pagadoresDisponiveisFiltrados.map((pagador) => (
                          <option key={`${pagador.tipo}:${pagador.id}`} value={`${pagador.tipo}:${pagador.id}`} className="bg-background">
                            {pagador.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input className={inpCompact} value={quemPagouNome} placeholder="Quem pagou" disabled={disabled || cotistasCarregando} />
                    )}
                  </Campo>
                  <Campo label="Data">
                    <Input type="date" className={inpCompact} value={dataPagamento} onChange={(e) => alterarDataEntradaUnica(e.target.value)} disabled={disabled} />
                  </Campo>
                  <Campo label="Forma">
                    <select className={selCompact} value={formaPagamento} onChange={(e) => alterarFormaEntradaUnica(e.target.value)} disabled={disabled}>
                      {formasLista.map((opcao) => <option key={opcao.value} value={opcao.value} className="bg-background">{opcao.label}</option>)}
                    </select>
                  </Campo>
                </div>
                <div className="flex items-center gap-2">
                  <UploadIcone
                    titulo="Comprovante do recebimento"
                    rotulo="Comprovante"
                    anexado={Boolean(comprovanteUrl)}
                    maxMb={comprovanteMaxSizeMb}
                    disabled={disabled || !onComprovante}
                    onFile={(arquivo) => {
                      if (arquivo && onComprovante) void onComprovante(arquivo).then((url) => url && setComprovanteUrl(url));
                    }}
                  />
                  <span className="text-[11px] text-muted-foreground">
                    {comprovanteUrl ? "Comprovante anexado." : "O pagador, a data e a forma se aplicam a todas as cotas pendentes."}
                  </span>
                </div>
              </div>
            )}
            {pagamentoPorRateio &&
              !ehDespesaShare &&
              rateios.filter((r) => Number(r.percentual || 0) > 0 && r.saldoPendente !== false).length >= 2 && (
                <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                  <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                    <input
                      type="checkbox"
                      className="accent-emerald-400"
                      checked={pagamentoUnicoAtivo}
                      onChange={(e) => {
                        const ativo = e.target.checked;
                        if (ativo) {
                          // Reaplica o pagador em TODAS as linhas de uma vez.
                          ativarPagamentoUnico(pagadorUnicoId, pagadorUnicoTipo);
                        } else {
                          setPagamentoUnicoAtivo(false);
                        }
                      }}
                      disabled={disabled}
                    />
                    Um único cotista paga 100% desta despesa
                  </label>
                  {pagamentoUnicoAtivo && (
                    <div className="space-y-2">
                      <Campo label="Pagamento da baixa 100% para">
                        {pagadoresDisponiveisFiltrados.length ? (
                          <select
                            className={selCompact}
                            value={
                              pagadorUnicoId
                                ? `${pagadorUnicoTipo || "COTISTA"}:${pagadorUnicoId}`
                                : ""
                            }
                            onChange={(e) => {
                              const [tipo, pid] = e.target.value.split(":");
                              const p = pagadoresDisponiveisFiltrados.find(
                                (i) => i.tipo === tipo && i.id === pid,
                              );
                              // Selecionar aqui já atualiza o "Pago por" de todas as linhas.
                              alterarPagadorUnico(p || null);
                            }}
                            disabled={disabled}
                          >
                            <option value="" className="bg-background">Selecione quem paga 100%</option>
                            {pagadoresDisponiveisFiltrados.map((p) => (
                              <option
                                key={`${p.tipo}:${p.id}`}
                                value={`${p.tipo}:${p.id}`}
                                className="bg-background"
                              >
                                {p.nome}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            className={inpCompact}
                            placeholder="Quem paga 100%"
                            value=""
                            disabled
                          />
                        )}
                      </Campo>
                      <p className="text-[11px] text-muted-foreground">
                        O rateio continua {moeda(valorCentavos)} entre os cotistas, mas o pagamento
                        de uma vez fica concentrado no pagador selecionado. Nas demais cotas, o
                        valor pago real fica R$ 0,00 e o “pago por” aponta para ele.
                      </p>
                    </div>
                  )}
                </div>
              )}
            {!ehDespesaShare && rateios.some((r) => Number(r.percentual || 0) > 0) && (
              <div className="space-y-2">
                {rateios.filter((r) => Number(r.percentual || 0) > 0).map((r) => {
                  const mostrarLinhaPagamento = r.pagarAgora !== false && r.saldoPendente !== false;
                  return (
                    <div key={r.id} className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-sm font-semibold text-foreground">{r.nome || "Cotista"}</span>
                        <span className="flex shrink-0 items-center gap-2 text-xs font-medium tabular-nums text-muted-foreground">
                          {moeda(r.valorCentavos)}
                          {mostrarLinhaPagamento && comprovantePorLinha && (
                            <UploadIcone
                              titulo="Comprovante deste pagamento"
                              anexado={Boolean(r.comprovanteUrl)}
                              maxMb={comprovanteMaxSizeMb}
                              disabled={disabled || !onComprovanteIndividual}
                              onFile={(f) => uploadComprovanteIndividual(r.id, f)}
                            />
                          )}
                        </span>
                      </div>
                          <div className="mt-2 space-y-2 border-t border-border pt-2">
                            {pagamentoPorRateio && (
                              <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                                <input
                                  type="checkbox"
                                  className="accent-emerald-400"
                                  checked={r.pagarAgora !== false}
                                  onChange={(e) =>
                                    atualizarCampoRateio(r.id, "pagarAgora", e.target.checked)
                                  }
                                  disabled={disabled || r.saldoPendente === false}
                                />
                                Dar baixa nesta parte agora
                              </label>
                            )}

                            {r.saldoPendente === false && (
                              <div className="space-y-1 rounded-lg border border-border bg-background p-2 text-[11px] text-muted-foreground">
                                <p>Pago por: {r.pagoPor || "Não informado"}</p>
                                <p>
                                  Data: {formatarDataBR(r.dataPagamento)} · Forma:{" "}
                                  {rotuloForma(r.formaPagamento || formaPagamento)}
                                </p>
                                {r.comprovanteUrl && (
                                  <BaixaDocumentos
                                    documentos={[
                                      { nome: "Comprovante de pagamento", url: r.comprovanteUrl },
                                    ]}
                                    disabled={disabled}
                                  />
                                )}
                              </div>
                            )}

                            {mostrarLinhaPagamento && !pagadorUnicoNaEntrada && (
                              <div className="grid grid-cols-1 gap-1.5 min-[380px]:grid-cols-[minmax(0,1fr)_132px_108px]">
                                <Campo label="Pago por">
                                  {pagamentoUnicoAtivo ? (
                                    <p className="flex h-8 items-center rounded-lg border border-border bg-muted/50 px-2 text-[11px] text-muted-foreground">
                                      {r.pagoPor || pagadoresDisponiveisFiltrados.find(
                                        (p) => p.id === pagadorUnicoId,
                                      )?.nome || "Selecione o pagador único acima"}
                                    </p>
                                  ) : pagadoresDisponiveisFiltrados.length ? (
                                    <select
                                      className={selCompact}
                                      value={
                                        r.pagoPorId
                                          ? `${r.tipoPagador || "COTISTA"}:${r.pagoPorId}`
                                          : ""
                                      }
                                      onChange={(e) => {
                                        const [tipo, pid] = e.target.value.split(":");
                                        const p = pagadoresDisponiveisFiltrados.find(
                                          (i) => i.tipo === tipo && i.id === pid,
                                        );
                                        if (r.id === participantes[0]?.id) {
                                          setQuemPagouNome(p?.nome || "");
                                          setQuemPagouId(p?.id || null);
                                          setQuemPagouTipo(p?.tipo || null);
                                        }
                                        setRateios((l) =>
                                          l.map((it) =>
                                            it.id === r.id
                                              ? {
                                                  ...it,
                                                  tipoPagador: (p?.tipo || "COTISTA") as FlipCotista["tipoPagador"],
                                                  pagoPorId: p?.id || null,
                                                  pagoPor: p?.nome || "",
                                                }
                                              : it,
                                          ),
                                        );
                                      }}
                                      disabled={disabled}
                                    >
                                      <option value="" className="bg-background">Quem pagou</option>
                                      {pagadoresDisponiveisFiltrados.map((p) => (
                                        <option
                                          key={`${p.tipo}:${p.id}`}
                                          value={`${p.tipo}:${p.id}`}
                                          className="bg-background"
                                        >
                                          {p.nome}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <Input
                                      className={inpCompact}
                                      placeholder="Quem pagou"
                                      value={r.pagoPor || ""}
                                      onChange={(e) =>
                                        atualizarCampoRateio(r.id, "pagoPor", e.target.value)
                                      }
                                      disabled={disabled}
                                    />
                                  )}
                                </Campo>

                                <Campo label="Data">
                                  {r.dataInformadaCotista ? (
                                    <p className="flex h-8 items-center rounded-lg border border-border bg-muted/50 px-2 text-[11px] text-muted-foreground" title="Data já informada no lançamento do cotista">
                                      {formatarDataBR(r.dataPagamento)} <span className="ml-1 text-muted-foreground">(do cotista)</span>
                                    </p>
                                  ) : (
                                    <Input
                                      type="date"
                                      className={inpCompact}
                                      value={formatarDataInput(r.dataPagamento)}
                                      onChange={(e) => alterarDataLinha(r.id, e.target.value)}
                                      onClick={(e) => e.stopPropagation()}
                                      disabled={disabled}
                                    />
                                  )}
                                </Campo>

                                <Campo label="Forma">
                                  <select
                                    className={selCompact}
                                    value={r.formaPagamento || formaPagamento}
                                    onChange={(e) => alterarFormaLinha(r.id, e.target.value)}
                                    disabled={disabled}
                                  >
                                    {formasLista.map((opcao) => (
                                      <option
                                        key={opcao.value}
                                        value={opcao.value}
                                        className="bg-background"
                                      >
                                        {opcao.label}
                                      </option>
                                    ))}
                                  </select>
                                </Campo>
                              </div>
                            )}
                          </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!pagamentoPorRateio && !exigirCotistaCadastrado && (
              <div className="space-y-1.5">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Campo label="Valor efetivo (R$)">
                      <Input
                        inputMode="decimal"
                        className={`${inp} tabular-nums`}
                        value={valorEfetivo}
                        onChange={(e) => {
                          setValorEfetivo(e.target.value);
                          setValorEfetivoEditado(true);
                        }}
                        disabled={disabled}
                      />
                    </Campo>
                  </div>
                  <span
                    className={`mb-1 shrink-0 rounded-full border px-2 py-1 text-[10px] font-semibold tabular-nums ${
                      diferencaCentavos === 0
                        ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-amber-300/35 bg-amber-500/15 text-amber-700 dark:text-amber-200"
                    }`}
                  >
                    {diferencaCentavos === 0
                      ? "Confere"
                      : `${diferencaCentavos > 0 ? "+" : "−"} ${moeda(Math.abs(diferencaCentavos))}`}
                  </span>
                </div>
                {diferencaCentavos !== 0 && (
                  <Textarea
                    className="border-border bg-background text-xs text-foreground placeholder:text-muted-foreground/70"
                    value={motivoDivergencia}
                    onChange={(e) => setMotivoDivergencia(e.target.value)}
                    disabled={disabled}
                    rows={2}
                    placeholder="Motivo da divergência (obrigatório)"
                  />
                )}
              </div>
            )}

            {exigirDadosBancarios && (
              <div className="rounded-2xl border border-amber-300/25 bg-amber-500/[.08] p-2.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-amber-700 dark:text-amber-200">
                  <Landmark size={12} />
                  {ehDespesaShare
                    ? "Conta Share do pagamento"
                    : ehHolding || pagadorHolding
                      ? "Dados bancários da Holding"
                      : ehReembolsoShare || pagadorShare
                        ? "Conta para Reembolso Share"
                        : "Dados bancários"}
                </p>
                <Campo label="Conta bancária">
                  <select
                    className={sel}
                    value={contaBancariaId}
                    onChange={(e) => setContaBancariaId(e.target.value)}
                    disabled={disabled}
                  >
                    <option value="" className="bg-background">Selecione</option>
                    {contasAtivas.map((cb) => (
                      <option key={cb.id} value={cb.id} className="bg-background">
                        {[cb.nome || cb.banco, cb.numero_conta].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
            )}

            {ehDespesaShare ? (
              <div className="rounded-2xl border border-border bg-muted/50 p-2.5">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">
                  Pagamento da despesa Share
                </p>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                  <Campo label="Data do pagamento">
                    <Input
                      type="date"
                      className={inp}
                      value={dataPagamento}
                      onChange={(e) => setDataPagamento(e.target.value)}
                      disabled={disabled}
                    />
                  </Campo>
                  <Campo label="Forma de pagamento">
                    <select
                      className={sel}
                      value={formaPagamento}
                      onChange={(e) => setFormaPagamento(e.target.value)}
                      disabled={disabled}
                    >
                      {formasLista.map((f) => (
                        <option key={f.value} value={f.value} className="bg-background">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo label="Quem pagou">
                    {pagadoresDisponiveisFiltrados.length ? (
                      <select
                        className={sel}
                        value={quemPagouId ? `${quemPagouTipo || "COTISTA"}:${quemPagouId}` : ""}
                        onChange={(e) => {
                          const [tipo, pid] = e.target.value.split(":");
                          const p = pagadoresDisponiveisFiltrados.find(
                            (i) => i.tipo === tipo && i.id === pid,
                          );
                          alterarQuemPagouGeral(p || null);
                        }}
                        disabled={disabled}
                      >
                        <option value="" className="bg-background">Quem pagou</option>
                        {pagadoresDisponiveisFiltrados.map((p) => (
                          <option key={`${p.tipo}:${p.id}`} value={`${p.tipo}:${p.id}`} className="bg-background">
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className={inp}
                        placeholder="Quem pagou"
                        value={quemPagouNome}
                        onChange={(e) => alterarQuemPagouGeral(null, e.target.value)}
                        disabled={disabled}
                      />
                    )}
                  </Campo>
                </div>
                <div className="mt-2 flex items-end gap-2">
                  <UploadIcone
                    titulo="Comprovante de pagamento"
                    rotulo="Comprovante"
                    anexado={Boolean(comprovanteUrl)}
                    maxMb={comprovanteMaxSizeMb}
                    disabled={disabled || !onComprovante}
                    onFile={(f) => {
                      if (f && onComprovante) {
                        void onComprovante(f).then((url) => url && setComprovanteUrl(url));
                      }
                    }}
                  />
                  <span className="pb-1 text-[11px] text-muted-foreground">
                    {comprovanteUrl ? "Comprovante anexado." : "Anexe o comprovante do pagamento."}
                  </span>
                </div>
              </div>
            ) : !pagamentoPorRateio && (
              <div className="rounded-2xl border border-border bg-muted/50 p-2.5">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">
                  Dados do pagamento
                </p>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                  {!dataJaInformada && (
                    <Campo label="Data do pagamento">
                      <Input
                        type="date"
                        className={inp}
                        value={dataPagamento}
                        onChange={(e) => setDataPagamento(e.target.value)}
                        disabled={disabled}
                      />
                    </Campo>
                  )}
                  <Campo label="Forma de pagamento">
                    <select
                      className={sel}
                      value={formaPagamento}
                      onChange={(e) => setFormaPagamento(e.target.value)}
                      disabled={disabled}
                    >
                      {formasLista.map((f) => (
                        <option key={f.value} value={f.value} className="bg-background">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo label="Quem pagou">
                    {pagadoresDisponiveisFiltrados.length ? (
                      <select
                        className={sel}
                        value={
                          quemPagouId
                            ? `${quemPagouTipo || participantes[0]?.tipoPagador || "COTISTA"}:${quemPagouId}`
                            : participantes[0]?.pagoPorId
                              ? `${participantes[0].tipoPagador || "COTISTA"}:${participantes[0].pagoPorId}`
                              : ""
                        }
                        onChange={(e) => {
                          const [tipo, pid] = e.target.value.split(":");
                          const p = pagadoresDisponiveisFiltrados.find(
                            (i) => i.tipo === tipo && i.id === pid,
                          );
                          alterarQuemPagouGeral(p || null);
                        }}
                        disabled={disabled}
                      >
                        <option value="" className="bg-background">Quem pagou</option>
                        {pagadoresDisponiveisFiltrados.map((p) => (
                          <option key={`${p.tipo}:${p.id}`} value={`${p.tipo}:${p.id}`} className="bg-background">
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className={inp}
                        placeholder="Quem pagou"
                        value={participantes[0]?.pagoPor || quemPagouNome}
                        onChange={(e) => alterarQuemPagouGeral(null, e.target.value)}
                        disabled={disabled}
                      />
                    )}
                  </Campo>
                </div>
                <div className="mt-2 flex items-end gap-2">
                  <UploadIcone
                    titulo="Comprovante de pagamento"
                    rotulo="Comprovante"
                    anexado={Boolean(comprovanteUrl)}
                    maxMb={comprovanteMaxSizeMb}
                    disabled={disabled || !onComprovante}
                    onFile={(f) => {
                      if (f && onComprovante) {
                        void onComprovante(f).then((url) => url && setComprovanteUrl(url));
                      }
                    }}
                  />
                  <span className="pb-1 text-[11px] text-muted-foreground">
                    {comprovanteUrl ? "Comprovante anexado." : "Anexe o comprovante do pagamento."}
                  </span>
                </div>
              </div>
            )}

            {!exigirCotistaCadastrado && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Label className="text-[10px] font-medium text-muted-foreground">Observações</Label>
                  <Textarea
                    className="mt-0.5 min-h-[36px] rounded-xl border-border bg-background text-xs text-foreground placeholder:text-muted-foreground/70"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    disabled={disabled}
                    rows={1}
                  />
                </div>
                {permitirMultiplosAnexos && onAnexo && (
                  <button
                    type="button"
                    onClick={() => anexosInputRef.current?.click()}
                    disabled={disabled || anexandoArquivos}
                    className="mb-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-100 transition hover:bg-emerald-500/20 disabled:opacity-50"
                    aria-label={anexandoArquivos ? "Enviando anexos" : "Anexar documentos ao lançamento"}
                  >
                    <Paperclip size={11} />
                    {anexandoArquivos ? "Enviando..." : "Adicionar arquivos"}
                  </button>
                )}
              </div>
            )}

            {onAgendarPagamento && (
              <div className="rounded-2xl border border-border bg-background p-2.5">
                <p className="text-[11px] font-semibold text-muted-foreground">Não vai pagar hoje?</p>
                <div className="mt-1.5 flex items-end gap-2">
                  <div className="flex-1">
                    <Campo label="Nova data prevista">
                      <Input
                        type="date"
                        min={hoje()}
                        className={inp}
                        value={dataNovoVencimento}
                        onChange={(e) => setDataNovoVencimento(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        disabled={disabled || agendando}
                      />
                    </Campo>
                  </div>
                  <button
                    type="button"
                    onClick={() => void agendarPagamento()}
                    disabled={disabled || agendando || !dataNovoVencimento}
                    className="h-8 shrink-0 rounded-full border border-border bg-muted/50 px-3 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted/50 disabled:opacity-50"
                  >
                    {agendando ? "Salvando..." : "Agendar"}
                  </button>
                </div>
                {erroAgendamento && (
                  <p role="alert" className="mt-1.5 text-[11px] text-red-700 dark:text-red-300">
                    {erroAgendamento}
                  </p>
                )}
              </div>
            )}

            {exigirCotistaCadastrado && diferencaCentavos !== 0 && (
              <div className="rounded-xl border border-border bg-background p-2.5">
                <p className="text-[11px] text-amber-700 dark:text-amber-200">
                  A soma dos valores pagos difere do valor do lançamento.
                </p>
                <Textarea
                  aria-label="Motivo da divergência"
                  className="mt-2 border-border bg-background text-xs text-foreground placeholder:text-muted-foreground/70"
                  value={motivoDivergencia}
                  onChange={(event) => setMotivoDivergencia(event.target.value)}
                  disabled={disabled}
                  rows={2}
                  placeholder="Motivo da divergência (obrigatório)"
                />
              </div>
            )}

            {erroSalvar && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-200"
              >
                {erroSalvar}
              </p>
            )}

            <div className="border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {entradaCaixaShare ? "Total do recebimento" : "Total da baixa"}
                </span>
                <strong className="text-lg font-bold tabular-nums text-foreground">
                  {moeda(pagamentoPorRateio ? valorCentavos : valorEfetivoBaixaCentavos)}
                </strong>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <button
            type="button"
            onClick={() => irParaEtapa(etapa - 1)}
            disabled={etapa === 1 || disabled}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar
          </button>
          {etapa < wizardSteps.length ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => irParaEtapa(etapa + 1)}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50"
            >
              Ir para o pagamento
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={bloqueadoParaSalvar}
              onClick={() => void salvar()}
              aria-label={tituloBotao}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50"
            >
              {salvando ? "Processando…" : tituloBotao}
              <Check className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function UploadIcone({
  titulo,
  rotulo,
  anexado,
  maxMb,
  disabled,
  onFile,
}: {
  titulo: string;
  rotulo?: string;
  anexado: boolean;
  maxMb: number;
  disabled?: boolean;
  onFile: (file: File | null) => void;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  const classeEstado = anexado
    ? "border-emerald-400/75 bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 hover:border-emerald-300 hover:bg-emerald-500/35 hover:text-foreground focus-visible:ring-emerald-300/70"
    : "border-sky-400/75 bg-sky-500/15 text-sky-700 dark:text-sky-200 hover:border-sky-300 hover:bg-sky-500/25 hover:text-foreground focus-visible:ring-sky-300/70";

  return (
    <>
      <input
        ref={ref}
        type="file"
        hidden
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (f && f.size > maxMb * 1024 * 1024) return;
          onFile(f);
        }}
      />
      <button
        type="button"
        title={anexado ? `${titulo} (anexado — clique para trocar)` : titulo}
        aria-label={titulo}
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={`flex shrink-0 items-center justify-center gap-1.5 border font-semibold transition focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40 ${
          rotulo ? "h-9 rounded-xl px-3 text-[11px]" : "h-7 w-7 rounded-full"
        } ${classeEstado}`}
      >
        {anexado ? <Check size={13} /> : <Upload size={13} />}
        {rotulo && <span>{anexado ? "Anexado" : rotulo}</span>}
      </button>
    </>
  );
}

function CampoEditavel({
  label,
  value,
  icon,
  quebrarLinha = false,
  editando,
  editor,
  desabilitado,
  aoEditar,
  aoCancelar,
  aoSalvar,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  quebrarLinha?: boolean;
  editando: boolean;
  editor: React.ReactNode;
  desabilitado: boolean;
  aoEditar: () => void;
  aoCancelar: () => void;
  aoSalvar: () => void;
}) {
  const labelId = useId();
  return (
    <div className="min-w-0">
      <span
        id={labelId}
        className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
      >
        {icon}
        {label}
      </span>
      {editando ? (
        <div className="mt-1 flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">{editor}</div>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:opacity-40"
            onClick={aoCancelar}
            disabled={desabilitado}
            aria-label={`Cancelar edição de ${label}`}
            title="Cancelar (Esc)"
          >
            <X size={13} />
          </button>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
            onClick={aoSalvar}
            disabled={desabilitado}
            aria-label={`Salvar edição de ${label}`}
            title="Salvar (Enter)"
          >
            <Check size={13} />
          </button>
        </div>
      ) : (
        <div className="mt-1.5 flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 transition hover:border-foreground/30">
          <div
            role="textbox"
            aria-readonly="true"
            aria-labelledby={labelId}
            tabIndex={desabilitado ? -1 : 0}
            title="Duplo clique para editar"
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!desabilitado) aoEditar();
            }}
            onKeyDown={(e) => {
              if (!desabilitado && (e.key === "Enter" || e.key === "F2")) {
                e.preventDefault();
                aoEditar();
              }
            }}
            className="min-w-0 flex-1 cursor-text"
          >
            <strong
              className={`block text-sm font-medium text-foreground ${
                quebrarLinha ? "line-clamp-2 leading-snug" : "truncate"
              }`}
            >
              {value}
            </strong>
          </div>
          <button
            type="button"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
            onClick={(e) => {
              e.stopPropagation();
              aoEditar();
            }}
            disabled={desabilitado}
            aria-label={`Editar ${label}`}
            title={`Editar ${label}`}
          >
            <Pencil size={11} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <Label className="text-[11px] font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function InputRateio({
  valorNumerico,
  formatar,
  onValorChange,
  disabled,
  className,
}: {
  valorNumerico: number;
  formatar: (valor: number) => string;
  onValorChange: (texto: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [focado, setFocado] = useState(false);
  const [texto, setTexto] = useState(() => formatar(valorNumerico));

  useEffect(() => {
    if (!focado) setTexto(formatar(valorNumerico));
  }, [valorNumerico, focado, formatar]);

  return (
    <Input
      inputMode="decimal"
      className={className}
      value={focado ? texto : formatar(valorNumerico)}
      onFocus={() => {
        setTexto(valorNumerico === 0 ? "" : formatar(valorNumerico));
        setFocado(true);
      }}
      onChange={(event) => {
        const bruto = event.target.value;
        setTexto(bruto);
        onValorChange(bruto);
      }}
      onBlur={() => {
        setFocado(false);
        setTexto(formatar(valorNumerico));
      }}
      disabled={disabled}
    />
  );
}
