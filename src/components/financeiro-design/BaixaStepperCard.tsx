import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CircleFadingArrowUpIcon,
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
  onFechar?: () => void;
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

const inpSplitLight =
  "h-8 rounded-lg border border-slate-300 bg-white px-2 text-[11px] tabular-nums text-slate-900 placeholder:text-slate-400 focus-visible:border-slate-600 focus-visible:ring-1 focus-visible:ring-slate-400/40";
const selSplitLight =
  "h-8 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-[11px] text-slate-900 outline-none transition focus:border-slate-600 focus:ring-1 focus:ring-slate-400/40 disabled:opacity-50";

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
  onFechar,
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
  const [ratearEntreCotistas, setRatearEntreCotistas] = useState(false);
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
  const cardDividido = entradaCaixaShare || Boolean(variante) || despesaSoShare;

  const corBorda = cardDividido
  ? destaqueReembolso
    ? "rgba(74, 222, 128, 0.42)"
    : despesaSoShare
      ? "rgba(245, 228, 79, 0.42)"
    : variante === "PAGAMENTO_DIRETO_COTISTA"
      ? "rgba(96, 165, 250, 0.42)"
      : variante === "DESPESA_SHARE"
        ? "rgba(234, 128, 80, 0.42)"
        : variante === "REEMBOLSO_SHARE"
          ? "rgba(74, 222, 128, 0.42)"
          : "rgba(255, 255, 255, 0.14)"
  : destaqueReembolso
    ? "#4ade80"
    : despesaSoShare
      ? "#f5e44f"
      : variante === "PAGAMENTO_DIRETO_COTISTA"
      ? "#60a5fa"
      : variante === "DESPESA_SHARE"
        ? "#fb923c"
        : variante === "REEMBOLSO_SHARE"
          ? "#4ade80"
          : undefined;

  const estiloBorda = corBorda
    ? {
        borderColor: corBorda,
        borderWidth: !cardDividido && destaqueReembolso ? "2px" : "1px",
        borderStyle: "solid" as const,
      }
    : undefined;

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

  const [idUnicoInicial] = useState(() => {
    const comCota = rateios.filter((r) => Number(r.percentual || 0) > 0);
    return comCota.length === 1 && Number(comCota[0].percentual) >= 99.95 && comCota[0].saldoPendente !== false
      ? comCota[0].id
      : null;
  });
  const [comprovantesPorPagador, setComprovantesPorPagador] = useState<Record<string, string>>({});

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
  const modoRateioOpcional = pagamentoPorRateio && permitirRemoverCotistaRateio && idUnicoInicial !== null;
  const mostrarLinhaPagamento = pagamentoPorRateio || !pagadorUnicoNaEntrada;
  const somenteCotistaUnico = modoRateioOpcional && !ratearEntreCotistas;
  const rateiosVisiveis = somenteCotistaUnico
    ? rateios.filter((r) => r.id === idUnicoInicial)
    : rateios;

  const chavePagador = (r: FlipCotista) => `${r.tipoPagador || "COTISTA"}:${r.pagoPorId || r.cotistaId || r.id}`;
  const participaDaBaixa = (r: FlipCotista) =>
    Number(r.percentual || 0) > 0 && r.pagarAgora !== false && r.saldoPendente !== false;
  // Um comprovante por pagador, exibido de preferência na linha do próprio cotista pagante.
  const linhaDoComprovante = new Map<string, string>();
  rateios.filter(participaDaBaixa).forEach((r) => {
    const chave = chavePagador(r);
    if (!linhaDoComprovante.has(chave) || r.cotistaId === (r.pagoPorId || r.cotistaId)) {
      linhaDoComprovante.set(chave, r.id);
    }
  });

  const alternarRateio = (ativo: boolean) => {
    setRatearEntreCotistas(ativo);
    if (ativo) return;
    setRateios((l) =>
      l.map((i) => {
        const valorLinha = i.id === idUnicoInicial ? valorCentavos : 0;
        return {
          ...i,
          percentual: valorLinha ? 100 : 0,
          valorCentavos: valorLinha,
          valorPagoRealCentavos: valorLinha,
          valorPagoRealEditado: false,
          pagarAgora: true,
        };
      }),
    );
  };

  const selecionarCotistaRateio = (id: string, cotistaId: string) => {
    const c = cotistasDisponiveis.find((i) => i.id === cotistaId);
    setRateios((l) => {
      const atual = l.find((it) => it.id === id);
      return l.map((it) => {
        if (it.id === id) {
          return {
            ...it,
            cotistaId: c?.id || null,
            socioId: c?.socioId || null,
            nome: c?.nome || "",
            pagoPorId: c?.id || null,
            tipoPagador: "COTISTA" as const,
            pagoPor: c?.nome || "",
          };
        }
        // Troca com a linha sem cota do cotista escolhido, para ele não aparecer duas vezes.
        if (c && atual && it.cotistaId === c.id && !Number(it.percentual || 0)) {
          return {
            ...it,
            cotistaId: atual.cotistaId,
            socioId: atual.socioId,
            nome: atual.nome,
            pagoPorId: atual.cotistaId,
            tipoPagador: "COTISTA" as const,
            pagoPor: atual.nome,
          };
        }
        return it;
      });
    });
  };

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
        const valorLinha = i.id === ultimoId ? restanteCentavos - distribuido : base;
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

  const removerCotistaRateio = (id: string) =>
    setRateios((atuais) => {
      const restantes = atuais.filter((item) => item.id !== id);
      if (!permitirRemoverCotistaRateio) return restantes;
      return recalcularValoresRateio(restantes, valorCentavos, percentuaisAposRemocao(restantes));
    });

  const uploadComprovanteIndividual = (linha: FlipCotista, file: File | null) => {
    if (!file || !onComprovanteIndividual) return;
    const chave = chavePagador(linha);
    void onComprovanteIndividual(linha.id, file).then((url) => {
      if (url) setComprovantesPorPagador((atuais) => ({ ...atuais, [chave]: url }));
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
    (!pagamentoPorRateio && !valorEfetivoValido) ||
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
        anexos,
        bancoPagamento,
        contaBancariaId,
        formaPagamento: formaFinal,
        comprovanteUrl: comprovanteUrl || undefined,
        observacoes: exigirCotistaCadastrado ? undefined : observacoes || undefined,
        rateios: ehDespesaShare
          ? []
          : onComprovanteIndividual
            ? rateios.map((r) =>
                participaDaBaixa(r) ? { ...r, comprovanteUrl: comprovantesPorPagador[chavePagador(r)] ?? null } : r,
              )
            : rateios,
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
    { id: 1, title: entradaCaixaShare ? "Recebimento" : "Despesa", icone: FileText },
    { id: 2, title: "Pagamento", icone: CreditCard },
  ];

  const irParaEtapa = (novaEtapa: number) => {
    if (campoEditando) aplicarEdicaoCampo();
    setEtapa(Math.min(wizardSteps.length, Math.max(1, novaEtapa)));
  };

  const linhasBaixaAgora = rateios.filter(
    (r) => Number(r.percentual || 0) > 0 && r.pagarAgora !== false && r.saldoPendente !== false,
  );
  const dataJaInformada =
    pagamentoPorRateio && linhasBaixaAgora.length > 0 && linhasBaixaAgora.every((r) => r.dataInformadaCotista);

  return (
    <section
     className={`relative flex w-full flex-col overflow-hidden rounded-2xl border shadow-2xl ${
  cardDividido
    ? `baixa-split-shell baixa-split-shell--${
        destaqueReembolso || variante === "REEMBOLSO_SHARE"
          ? "green"
          : despesaSoShare
            ? "yellow"
            : variante === "PAGAMENTO_DIRETO_COTISTA"
            ? "blue"
            : variante === "DESPESA_SHARE"
              ? "orange"
              : "neutral"
      } ${
        ehDespesaShare
          ? "max-w-[840px] mx-[1px] my-[6px] sm:mx-[1px] sm:my-[6px] pl-0"
          : "max-w-[1000px] mx-0 my-2 sm:mx-2 sm:my-3 pl-[3px]"
      } pt-0 pr-0 pb-0`
    : "max-h-[92dvh] max-w-[705px] bg-[rgba(16,22,31,1)] px-[17px] py-[6px] text-card-foreground"
}`}
      style={estiloBorda}
      aria-label={entradaCaixaShare ? "Cartão de recebimento do Caixa Share" : "Cartão de baixa de pagamento"}
    >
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

      {!cardDividido && (
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-1 py-3 text-foreground">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-muted-foreground">{rotuloTipo}</p>
            <h2 className="mt-1 text-base font-bold leading-tight tracking-tight text-slate-100">
              {entradaCaixaShare ? "Dados do recebimento" : "Dados da despesa"}
            </h2>
          </div>
        </div>
      )}

      {onFechar && (
        <button
          type="button"
          onClick={onFechar}
          disabled={disabled}
          aria-label="Fechar baixa"
          title="Fechar"
          className={`absolute right-3 z-50 inline-flex size-9 items-center justify-center rounded-xl border bg-white/10 shadow-lg transition hover:bg-white/20 hover:text-slate-100 disabled:opacity-40 ${
            cardDividido
              ? "top-[11px] mx-3 my-[-7px] p-0 text-[11px] leading-[13.5px] border-[rgba(208,2,27,1)] bg-white/90 text-[rgba(208,2,27,1)]"
              : "top-3 border-white/15 text-slate-100/85"
          }`}
        >
          <X size={17} />
        </button>
      )}

      {/* Stepper apenas no modo não-dividido */}
      {!cardDividido && (
        <div className="my-3 flex shrink-0 flex-col gap-3 px-4">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-muted-foreground">
              Etapa {etapa} de {wizardSteps.length}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {Math.round((etapa / wizardSteps.length) * 100)}%
            </span>
          </div>
          <ol className="flex items-start" aria-label="Progresso da baixa">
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
                    className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl px-1 py-1 text-xs"
                  >
                    <span
                      className={`flex size-9 items-center justify-center rounded-xl border ${
                        ativo
                          ? "border-foreground/50 bg-muted text-foreground"
                          : concluido
                            ? "border-primary/60 bg-primary/15 text-primary"
                            : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {concluido ? <Check className="size-4" /> : <Icone className="size-4" />}
                    </span>
                    <span className={`truncate font-medium ${ativo ? "text-foreground" : "text-muted-foreground"}`}>
                      {passo.title}
                    </span>
                  </button>
                  {indice < wizardSteps.length - 1 && (
                    <span className="mt-5 h-px w-4 shrink-0 bg-border" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div
        className={
          cardDividido
            ? `min-h-0 grid grid-cols-1 content-start lg:grid-cols-2 ${
                ehDespesaShare ? "gap-1 px-0 py-[3px] mx-[10px] my-[-2px] sm:gap-2 sm:px-0 sm:py-[3px]" : "gap-2 p-2 sm:gap-3 sm:p-3"
              }`
            : "min-h-0 flex-1 overflow-y-auto space-y-3 px-1 pb-2"
        }
      >
        {recibo && (
          <div
            className={`m-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm ${
              cardDividido ? "col-span-full" : ""
            }`}
            role="status"
          >
            <p className="mb-2 font-semibold text-emerald-200">
              {entradaCaixaShare ? "Recebimento registrado com sucesso." : "Baixa registrada com sucesso."}
            </p>
            <dl className="grid gap-1.5 border-t border-white/10 pt-2 text-xs text-slate-100/85">
              <div className="flex justify-between">
                <dt className="text-slate-100/60">Valor</dt>
                <dd className="font-semibold tabular-nums">{recibo.valor}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-100/60">Data</dt>
                <dd>{recibo.data}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-100/60">Forma</dt>
                <dd>{recibo.forma}</dd>
              </div>
            </dl>
          </div>
        )}

        {/* Coluna Esquerda (dados + anexos) */}
        {(etapa === 1 && !cardDividido || cardDividido) && (
          <div
            className={`min-w-0 ${ehDespesaShare ? "space-y-2" : "space-y-3"} ${
              cardDividido
                ? `baixa-split-left p-1 text-slate-100 ${ehDespesaShare ? "sm:p-1 pl-[1px] pb-2 sm:pl-[1px] sm:pb-2 my-[-3px]" : "sm:p-2"} lg:border-r lg:border-white/10 lg:pr-4 ${onFechar ? `pt-12 sm:pt-12 ${ehDespesaShare ? "lg:pt-[5px]" : "lg:pt-2"}` : ""}`
                : ""
            }`}
          >
            <CampoEditavel
              label="Descrição"
              value={rotuloFinanceiro(descricao || "Despesa sem descrição")}
              quebrarLinha
              darkSurface={cardDividido}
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

            <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 min-[420px]:grid-cols-2">
              <CampoEditavel
                label={rotuloDestino}
                value={direcionadaPara || "Não informado"}
                darkSurface={cardDividido}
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
                darkSurface={cardDividido}
                editando={campoEditando === "aeronaveMatricula"}
                aoEditar={() =>
                  iniciarEdicaoCampo(
                    "aeronaveMatricula",
                    valorOpcaoAtual(catalogosEdicao?.aeronaves, aeronaveId, aeronaveMatricula),
                  )
                }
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
                darkSurface={cardDividido}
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
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={aoTeclarCampo}
                    disabled={disabled}
                  />
                }
              />
              <CampoEditavel
                label="Vencimento"
                value={formatarDataBR(dataVencimento)}
                icon={<CalendarDays size={11} />}
                darkSurface={cardDividido}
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
                darkSurface={cardDividido}
                editando={campoEditando === "categoriaNome"}
                aoEditar={() =>
                  iniciarEdicaoCampo("categoriaNome", valorOpcaoAtual(catalogosEdicao?.categorias, categoriaId, categoriaNome))
                }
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
                darkSurface={cardDividido}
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
                darkSurface={cardDividido}
                editando={campoEditando === "fornecedor"}
                aoEditar={() =>
                  iniciarEdicaoCampo("fornecedor", valorOpcaoAtual(catalogosEdicao?.fornecedores, fornecedorId, fornecedor))
                }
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
                darkSurface={cardDividido}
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

            {/* Anexos */}
            <div
              className={`rounded-2xl border p-3.5 ${
                cardDividido ? "border-white/10 bg-white/[0.04] pt-[7px] mb-[-1px]" : "border-border bg-background"
              }`}
            >
              <div className="mb-2 flex items-center justify-end gap-1.5">
                {anexosEditaveis && (
                  <button
                    type="button"
                    onClick={() => setEditandoAnexos((atual) => !atual)}
                    disabled={disabled}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-slate-100/85 transition hover:bg-white/20 disabled:opacity-50"
                  >
                    {editandoAnexos ? <Check size={11} /> : <Pencil size={11} />}
                    {editandoAnexos ? "Concluir" : "Editar"}
                  </button>
                )}
              </div>

              {editandoAnexos && anexosEditaveis ? (
                anexos.length ? (
                  <div className="space-y-1.5">
                    {anexos.map((anexo, index) => (
                      <div
                        key={`${anexo.url || anexo.nome}-${index}`}
                        className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-1.5"
                      >
                        <span className="truncate text-xs text-slate-100/75">{anexo.nome}</span>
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
                          className="rounded-lg border border-white/15 p-1.5 text-slate-100/70 transition hover:bg-red-500/20 hover:text-red-200"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-100/60">Nenhum anexo informado.</p>
                )
              ) : anexos.length ? (
                <BaixaDocumentos
                  documentos={anexos.filter((a): a is FlipAnexo & { url: string } => Boolean(a.url))}
                  disabled={disabled}
                  compact={cardDividido}
                />
              ) : (
                <p className="text-xs text-slate-100/60">Nenhum anexo informado.</p>
              )}
            </div>
          </div>
        )}

        {/* Coluna Direita (clara no split, escura no stepper) */}
        {(etapa === 2 && !cardDividido || cardDividido) && (
          <div
            className={`${ehDespesaShare ? "space-y-2" : "space-y-3"} ${
              cardDividido
                ? `baixa-split-right flex min-w-0 flex-col rounded-[20px] ${
                    ehDespesaShare ? "p-2 pb-0 mt-[3px] mb-[7px] text-left text-slate-900 sm:p-3 sm:pb-0" : "p-3 text-left text-slate-900 sm:p-4"
                  } ${onFechar ? (ehDespesaShare ? "lg:pt-[38px]" : "lg:pt-14") : ""}`
                : "text-foreground"
            }`}
          >
            {!entradaCaixaShare && !ehDespesaShare && (
              <div className={`grid grid-cols-1 gap-2 min-[380px]:grid-cols-2${cardDividido ? " mt-[-13px] mb-[3px]" : ""}`}>
                {!exigirCotistaCadastrado && (
                  <Campo label="Valor total (R$)" lightSurface={cardDividido}>
                    <Input
                      inputMode="decimal"
                      className={`${cardDividido ? inpSplitLight : inp} tabular-nums`}
                      value={valor}
                      onChange={(e) => alterarValorTotal(e.target.value)}
                      disabled={disabled}
                    />
                  </Campo>
                )}
                <Campo label="Tipo de rateio" lightSurface={cardDividido}>
                  <select
                    className={cardDividido ? selSplitLight : sel}
                    value={tipoRateio}
                    onChange={(e) => setTipoRateio(e.target.value)}
                    disabled={disabled}
                  >
                    <option value="">Selecione</option>
                    {opcoesRateio.map((opcao) => (
                      <option key={opcao.id} value={opcao.id}>
                        {opcao.label}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
            )}

            {!pagamentoPorRateio && (
              <div className="grid grid-cols-1 gap-2">
                <Campo label="Valor efetivo (R$)" lightSurface={cardDividido}>
                  <Input
                    inputMode="decimal"
                    className={`${cardDividido ? inpSplitLight : inp} tabular-nums`}
                    value={valorEfetivo}
                    onChange={(event) => {
                      setValorEfetivo(event.target.value);
                      setValorEfetivoEditado(true);
                    }}
                    disabled={disabled}
                  />
                </Campo>
              </div>
            )}

            {!ehDespesaShare && (
              <div
                className={`rounded-2xl border p-3 ${
                  cardDividido ? "border-slate-200 bg-slate-100/80" : "border-border bg-muted/50"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-[.12em] ${
                        cardDividido ? "text-slate-600" : "text-muted-foreground"
                      }`}
                    >
                      Cotistas e rateio
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold tabular-nums ${
                        cardDividido ? "bg-slate-200 text-slate-800" : "bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {rateiosVisiveis.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {pagamentoPorRateio && rateios.filter((r) => r.saldoPendente !== false).length >= 2 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={pagamentoUnicoAtivo}
                          onClick={() => setPagamentoUnicoAtivo((ativo) => !ativo)}
                          disabled={disabled}
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                            pagamentoUnicoAtivo
                              ? "border-primary bg-primary text-primary-foreground"
                              : cardDividido
                                ? "border-slate-300 bg-white text-slate-700"
                                : "border-border bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          Pagamento da baixa 100% para
                        </button>
                        {pagamentoUnicoAtivo && (
                          <select
                            aria-label="Um único cotista paga 100% desta despesa"
                            className={cardDividido ? selSplitLight : selCompact}
                            value={
                              pagadorUnicoId
                                ? `${pagadorUnicoTipo || "COTISTA"}:${pagadorUnicoId}`
                                : ""
                            }
                            onChange={(event) => {
                              const [tipo, id] = event.target.value.split(":");
                              alterarPagadorUnico(
                                pagadoresDisponiveisFiltrados.find(
                                  (pagador) => pagador.id === id && pagador.tipo === tipo,
                                ) || null,
                              );
                            }}
                            disabled={disabled}
                          >
                            <option value="">Selecione o pagador</option>
                            {pagadoresDisponiveisFiltrados.map((pagador) => (
                              <option
                                key={`${pagador.tipo}-${pagador.id}`}
                                value={`${pagador.tipo}:${pagador.id}`}
                              >
                                {pagador.nome}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                    {pagamentoPorRateio && (
                      <span className="rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                        Dar baixa nesta parte agora
                      </span>
                    )}
                    {modoRateioOpcional && (
                      <button
                        type="button"
                        onClick={() => alternarRateio(!ratearEntreCotistas)}
                        aria-pressed={ratearEntreCotistas}
                        disabled={disabled}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                          cardDividido ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50" : "border-border bg-muted/50 text-muted-foreground"
                        }`}
                      >
                        {ratearEntreCotistas ? "Cancelar rateio" : "Ratear entre cotistas"}
                      </button>
                    )}
                    {!somenteCotistaUnico && rateios.filter((r) => r.saldoPendente !== false).length >= 2 && (
                      <button
                        type="button"
                        onClick={dividirRateioIgualmente}
                        disabled={disabled}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                          cardDividido
                            ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            : "border-border bg-muted/50 text-muted-foreground"
                        }`}
                      >
                        Dividir igualmente
                      </button>
                    )}
                    {!somenteCotistaUnico && !naoCriarRateio && (!cotistasDisponiveis.length || rateios.length < cotistasDisponiveis.length) && (
                      <button
                        type="button"
                        onClick={adicionarCotistaRateio}
                        disabled={disabled}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                          cardDividido
                            ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            : "border-border bg-muted/50 text-muted-foreground"
                        }`}
                      >
                        <Plus size={11} /> Adicionar
                      </button>
                    )}
                  </div>
                </div>

                {semRateioOriginal && (
                  <p
                    className={`mb-2 rounded-xl border px-2.5 py-1.5 text-[11px] ${
                      cardDividido
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-amber-300/25 bg-amber-500/10 text-amber-200"
                    }`}
                  >
                    Esta despesa não tem rateio salvo. Preencha abaixo: ele será criado ao confirmar a baixa.
                  </p>
                )}

                <div className="space-y-2">
                  {rateiosVisiveis.map((r) => (
                    <div
                      key={r.id}
                      className={`border p-2.5 ${
                        cardDividido ? "rounded-[7px] overflow-hidden border-slate-200 bg-white" : "rounded-xl border-border bg-background"
                      }`}
                    >
                      <div className={cardDividido ? "flex items-center gap-[55px] ml-[-16px] mr-[-5px] pl-[13px] pr-[13px]" : "flex items-center gap-1.5"}>
                        {cotistasDisponiveis.length > 0 || exigirCotistaCadastrado ? (
                          <select
                            className={`${cardDividido ? selSplitLight : selCompact} flex-1 font-semibold`}
                            value={r.cotistaId || ""}
                            onChange={(e) => selecionarCotistaRateio(r.id, e.target.value)}
                            disabled={disabled || cotistasCarregando || cotistasDisponiveis.length === 0}
                          >
                            <option value="">
                              {cotistasCarregando
                                ? "Carregando cotistas..."
                                : cotistasDisponiveis.length
                                  ? "Selecione o cotista"
                                  : "Nenhum cotista disponível"}
                            </option>
                            {cotistasDisponiveis.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nome}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            className={`${cardDividido ? inpSplitLight : inpCompact} flex-1 font-semibold`}
                            placeholder="Nome do cotista"
                            value={r.nome}
                            onChange={(e) => atualizarCampoRateio(r.id, "nome", e.target.value)}
                            disabled={disabled}
                          />
                        )}
                        {somenteCotistaUnico ? (
                          <span className="shrink-0 text-[11px] font-bold tabular-nums">100%</span>
                        ) : (
                        <button
                          type="button"
                          onClick={() => definirCemPorCento(r.id)}
                          disabled={disabled}
                          className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${
                            cardDividido
                              ? "border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
                              : "border-border bg-muted/50 text-muted-foreground"
                          }`}
                        >
                          {textoPercentualPill(r.percentual)}
                        </button>
                        )}
                        {!somenteCotistaUnico && (!pagamentoPorRateio || permitirRemoverCotistaRateio) && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              removerCotistaRateio(r.id);
                            }}
                            disabled={
                              disabled ||
                              (permitirRemoverCotistaRateio &&
                                (r.saldoPendente === false ||
                                  rateios.filter((x) => x.saldoPendente !== false).length <= 1))
                            }
                            className="shrink-0 rounded-full p-1 text-slate-500 transition hover:bg-red-500/15 hover:text-red-600 disabled:opacity-30"
                            aria-label={`Remover ${r.nome || "cotista"} do rateio`}
                          >
                            {permitirRemoverCotistaRateio ? <X size={13} /> : <Trash2 size={13} />}
                          </button>
                        )}
                      </div>

                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {!somenteCotistaUnico && (
                          <>
                          <Campo label="Percentual (%)" lightSurface={cardDividido}>
                            <InputRateio
                              valorNumerico={r.percentual}
                              formatar={formatarPercentualTexto}
                              className={cardDividido ? inpSplitLight : inpCompact}
                              onValorChange={(texto) => alterarPercentual(r.id, texto)}
                              disabled={disabled || (permitirRemoverCotistaRateio && r.saldoPendente === false)}
                            />
                          </Campo>
                          <Campo
                            label={exigirCotistaCadastrado ? "Valor rateado (R$)" : "Valor individual (R$)"}
                            lightSurface={cardDividido}
                          >
                            <InputRateio
                              valorNumerico={r.valorCentavos}
                              formatar={paraTexto}
                              className={cardDividido ? inpSplitLight : inpCompact}
                              onValorChange={(texto) => alterarValorRateio(r.id, texto)}
                              disabled={disabled || (permitirRemoverCotistaRateio && r.saldoPendente === false)}
                            />
                          </Campo>
                          </>
                        )}
                        {exigirCotistaCadastrado && (
                          <Campo label="Valor pago (R$)" lightSurface={cardDividido} className="sm:col-span-2">
                            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                              <InputRateio
                                valorNumerico={r.valorPagoRealCentavos ?? 0}
                                formatar={paraTexto}
                                className={`${cardDividido ? inpSplitLight : inpCompact} w-full min-w-0 flex-1`}
                                onValorChange={(texto) => alterarValorPagoReal(r.id, texto)}
                                disabled={disabled}
                              />
                              {r.id === rateios[0]?.id && permitirMultiplosAnexos && onAnexo && (
                                <button
                                  type="button"
                                  onClick={() => anexosInputRef.current?.click()}
                                  disabled={disabled || anexandoArquivos}
                                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-semibold ${
                                    cardDividido
                                      ? "border-emerald-600/30 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                      : "border-emerald-300/30 bg-emerald-500/10 text-emerald-200"
                                  }`}
                                >
                                  <Paperclip size={11} />
                                  {anexandoArquivos ? "Enviando..." : "Adicionar arquivos"}
                                </button>
                              )}
                            </div>
                          </Campo>
                        )}
                        {pagadorUnicoNaEntrada && (
                          <Campo label="Pago por" lightSurface={cardDividido} className="sm:col-span-2">
                            <select
                              className={cardDividido ? selSplitLight : selCompact}
                              value={
                                pagadorUnicoId
                                  ? `${pagadorUnicoTipo || "COTISTA"}:${pagadorUnicoId}`
                                  : ""
                              }
                              onChange={(event) => {
                                const [tipo, id] = event.target.value.split(":");
                                alterarPagadorUnico(
                                  pagadoresDisponiveisFiltrados.find(
                                    (pagador) => pagador.id === id && pagador.tipo === tipo,
                                  ) || null,
                                );
                              }}
                              disabled={disabled}
                            >
                              <option value="">Selecione quem pagou</option>
                              {pagadoresDisponiveisFiltrados.map((p) => (
                                <option key={`${p.tipo}-${p.id}`} value={`${p.tipo}:${p.id}`}>
                                  {p.nome}
                                </option>
                              ))}
                            </select>
                          </Campo>
                        )}
                        {mostrarLinhaPagamento && !pagadorUnicoNaEntrada && participaDaBaixa(r) && (
                          <>
                            <Campo label="Pago por" lightSurface={cardDividido} className={cardDividido ? "ml-[-8px]" : undefined}>
                              <select
                                className={cardDividido ? selSplitLight : selCompact}
                                value={r.pagoPorId || r.cotistaId || ""}
                                onChange={(event) => {
                                  const pagador = pagadoresDisponiveisFiltrados.find((item) => item.id === event.target.value);
                                  atualizarCampoRateio(r.id, "pagoPorId", pagador?.id || null);
                                  atualizarCampoRateio(r.id, "pagoPor", pagador?.nome || "");
                                  atualizarCampoRateio(r.id, "tipoPagador", pagador?.tipo || "COTISTA");
                                }}
                                disabled={disabled || pagadoresDisponiveisFiltrados.length === 0}
                              >
                                <option value="">Selecione quem pagou</option>
                                {pagadoresDisponiveisFiltrados.map((pagador) => (
                                  <option key={`${r.id}-${pagador.tipo}-${pagador.id}`} value={pagador.id}>
                                    {pagador.nome}
                                  </option>
                                ))}
                              </select>
                            </Campo>
                            {!r.dataInformadaCotista && (
                              <Campo label="Data" lightSurface={cardDividido}>
                                <Input
                                  type="date"
                                  className={cardDividido ? inpSplitLight : inp}
                                  value={r.dataPagamento || hoje()}
                                  onChange={(event) => alterarDataLinha(r.id, event.target.value)}
                                  disabled={disabled}
                                />
                              </Campo>
                            )}
                            <Campo label="Forma de pagamento" lightSurface={cardDividido}>
                              <select
                                className={cardDividido ? `${selSplitLight} ml-[-8px]` : selCompact}
                                value={r.formaPagamento || formaPadrao}
                                onChange={(event) => alterarFormaLinha(r.id, event.target.value)}
                                disabled={disabled}
                              >
                                {formasLista.map((forma) => (
                                  <option key={`${r.id}-${forma.value}`} value={forma.value}>{forma.label}</option>
                                ))}
                              </select>
                            </Campo>
                            {onComprovanteIndividual && linhaDoComprovante.get(chavePagador(r)) === r.id && (
                              <Campo label="Comprovante do cotista pagante" lightSurface={cardDividido}>
                                <UploadIcone
                                  titulo="Comprovante do cotista pagante"
                                  rotulo="Anexar comprovante"
                                  anexado={Boolean(comprovantesPorPagador[chavePagador(r)])}
                                  maxMb={comprovanteMaxSizeMb}
                                  disabled={disabled}
                                  lightSurface={cardDividido}
                                  onFile={(arquivo) => uploadComprovanteIndividual(r, arquivo)}
                                />
                              </Campo>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dados bancários e pagamento: no split ficam sempre visíveis, sem etapa */}
            {(etapa === 2 || cardDividido) && (
              <div
                className={
                  ehDespesaShare
                    ? "space-y-2 mt-0 pt-0"
                    : cardDividido
                      ? "space-y-3 mt-1 pt-0"
                      : "space-y-3 pt-1"
                }
              >
                {exigirDadosBancarios && (
                  <div
                    className={`rounded-2xl border ${ehDespesaShare ? "p-2 mt-[3px] mb-[-7px]" : "p-3"} ${
                      cardDividido
                        ? "border-[rgba(195,142,23,0.85)] bg-[rgba(245,221,201,0.92)]"
                        : "border-amber-300/25 bg-amber-500/[.08]"
                    }`}
                  >
                    <Campo label="Conta bancária" lightSurface={cardDividido}>
                      <div className="flex items-center gap-1.5">
                        <Landmark size={12} />
                        <select
                          className={cardDividido ? selSplitLight : sel}
                          value={contaBancariaId}
                          onChange={(e) => setContaBancariaId(e.target.value)}
                          disabled={disabled}
                        >
                          <option value="">Selecione</option>
                          {contasAtivas.map((cb) => (
                            <option key={cb.id} value={cb.id}>
                              {[cb.nome || cb.banco, cb.numero_conta].filter(Boolean).join(" · ")}
                            </option>
                          ))}
                        </select>
                      </div>
                    </Campo>
                  </div>
                )}

                {!pagamentoPorRateio && !exigirCotistaCadastrado && (
                  <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2${ehDespesaShare ? " mt-[23px] mb-[-13px]" : ""}`}>
                    {!dataJaInformada && (
                      <Campo label="Data do pagamento" lightSurface={cardDividido}>
                        <Input
                          type="date"
                          className={cardDividido ? inpSplitLight : inp}
                          value={dataPagamento}
                          onChange={(e) => setDataPagamento(e.target.value)}
                          disabled={disabled}
                        />
                      </Campo>
                    )}
                    <Campo label="Valor" lightSurface={cardDividido}>
                      <div className={`flex items-center px-2 tabular-nums ${cardDividido ? inpSplitLight : inp}`}>
                        {moeda(valorEfetivoBaixaCentavos)}
                      </div>
                    </Campo>
                    <Campo label="Forma de pagamento" lightSurface={cardDividido}>
                      <select
                        className={cardDividido ? selSplitLight : sel}
                        value={formaPagamento}
                        onChange={(e) => setFormaPagamento(e.target.value)}
                        disabled={disabled}
                      >
                        {formasLista.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    <Campo label="Comprovante deste pagamento" lightSurface={cardDividido}>
                      <UploadIcone
                        titulo="Comprovante deste pagamento"
                        rotulo="Comprovante"
                        anexado={Boolean(comprovanteUrl)}
                        maxMb={comprovanteMaxSizeMb}
                        disabled={disabled || !onComprovante}
                        lightSurface={cardDividido}
                        onFile={(arquivo) => {
                          if (arquivo && onComprovante) void onComprovante(arquivo).then((url) => url && setComprovanteUrl(url));
                        }}
                      />
                    </Campo>
                  </div>
                )}

                {!exigirCotistaCadastrado && (
                  <Campo label="Observações" lightSurface={cardDividido}>
                    <Textarea
                      value={observacoes}
                      onChange={(e) => setObservacoes(e.target.value)}
                      disabled={disabled}
                      placeholder="Observações da baixa"
                      className={`min-h-16 text-[11px] ${
                        cardDividido
                          ? "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:border-slate-600"
                          : "border-border bg-background text-foreground"
                      }`}
                    />
                  </Campo>
                )}

                {onAgendarPagamento && (
                  <div
                    className={`rounded-2xl border ${ehDespesaShare ? "px-2 pt-[1px] pb-[1px] mt-[20px] mb-[11px]" : "p-3"} ${
                      cardDividido ? "border-[rgba(152,184,238,1)] bg-[rgba(225,242,250,1)]" : "border-border bg-background"
                    }`}
                  >
                    <p className={`text-[11px] ${ehDespesaShare ? "font-medium my-[5px]" : "font-semibold"} ${cardDividido ? "text-slate-700" : "text-muted-foreground"}`}>
                      Não vai pagar hoje?
                    </p>
                    <div className={`mt-1.5 flex items-end ${ehDespesaShare ? "gap-3" : "gap-2"}`}>
                      <div className={ehDespesaShare ? "mb-2 flex-1" : "flex-1"}>
                        <Campo label="Nova data prevista" lightSurface={cardDividido}>
                          <div className={ehDespesaShare ? "ml-[-31px] mr-[-11px] pl-[55px] pr-[55px]" : undefined}>
                            <Input
                              type="date"
                              min={hoje()}
                              botaoClassName={ehDespesaShare ? "ml-[100px] mr-[69px] p-0" : undefined}
                              className={`${cardDividido ? inpSplitLight : inp}${ehDespesaShare ? " ml-[-8px] mr-[-8px]" : ""}`}
                              value={dataNovoVencimento}
                              onChange={(e) => setDataNovoVencimento(e.target.value)}
                              disabled={disabled || agendando}
                            />
                          </div>
                        </Campo>
                      </div>
                      <button
                        type="button"
                        onClick={() => void agendarPagamento()}
                        disabled={disabled || agendando || !dataNovoVencimento}
                        className={`h-8 shrink-0 rounded-full border border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-50 ${ehDespesaShare ? "ml-[18px] mr-[14px] mt-[-3px] mb-[7px] px-[6px]" : "px-3"}`}
                      >
                        {agendando ? "Salvando..." : "Agendar"}
                      </button>
                    </div>
                    {erroAgendamento && (
                      <p role="alert" className="mt-1.5 text-[11px] text-red-600">
                        {erroAgendamento}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {erroSalvar && (
              <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-700">
                {erroSalvar}
              </p>
            )}

            {/* Resumo e CTA na base da coluna direita */}
            <div className={`${ehDespesaShare ? "mt-[31px] mb-4 pl-6 pr-7" : "mt-auto"} border-t pt-3 ${cardDividido ? "border-slate-200" : "border-border"}`}>
              {ehDespesaShare ? (
                <div className={`${ehDespesaShare ? "mb-2" : "mb-3"} flex items-baseline justify-between gap-2`}>
                  <span className={`text-xs font-medium ${cardDividido ? "text-slate-600" : "text-muted-foreground"}`}>
                    Total da baixa
                  </span>
                  <strong className={`text-lg font-bold tabular-nums ${cardDividido ? "text-slate-900" : "text-foreground"}`}>
                    {moeda(valorEfetivoBaixaCentavos)}
                  </strong>
                </div>
              ) : (
                <div
                  role="group"
                  aria-label="Resumo da baixa"
                  className={`${ehDespesaShare ? "mb-2 space-y-2 p-2" : "mb-3 space-y-2.5 p-3"} rounded-2xl border ${
                    cardDividido ? "border-slate-200 bg-white shadow-sm" : "border-border bg-background"
                  }`}
                >
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-[.12em] ${
                      cardDividido ? "text-slate-600" : "text-muted-foreground"
                    }`}
                  >
                    Resumo
                  </p>
                  {participantes.length > 1 && (
                    <ul className={`divide-y text-xs ${cardDividido ? "divide-slate-100" : "divide-border"}`}>
                      {participantes.map((r) => (
                        <li key={r.id} className="flex items-baseline gap-2 py-1.5">
                          <span className="min-w-0 flex-1 break-words">{r.nome || "Cotista não selecionado"}</span>
                          <span className={`shrink-0 tabular-nums ${cardDividido ? "text-slate-500" : "text-muted-foreground"}`}>
                            {textoPercentualPill(r.percentual)}
                          </span>
                          <strong className="shrink-0 tabular-nums">{moeda(r.valorCentavos)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { rotulo: "Valor total", valor: moeda(valorCentavos) },
                      {
                        rotulo: exigirCotistaCadastrado ? "Recebido" : "Rateado",
                        valor: moeda(exigirCotistaCadastrado ? valorPagoRateioCentavos : somaRateio),
                      },
                      { rotulo: "Percentual", valor: textoPercentualPill(somaPercentual) },
                    ].map((item) => (
                      <div key={item.rotulo} className="min-w-0">
                        <dt
                          className={`text-[10px] font-semibold uppercase tracking-[.06em] ${
                            cardDividido ? "text-slate-500" : "text-muted-foreground"
                          }`}
                        >
                          {item.rotulo}
                        </dt>
                        <dd className="break-words text-sm font-bold tabular-nums">{item.valor}</dd>
                      </div>
                    ))}
                  </dl>
                  {exigirCotistaCadastrado && valorPagoRateioCentavos !== valorCentavos && (
                    <p className={`text-center text-[11px] font-medium ${cardDividido ? "text-amber-700" : "text-amber-300"}`}>
                      Faltam {moeda(Math.abs(valorCentavos - valorPagoRateioCentavos))} para fechar o recebimento.
                    </p>
                  )}
                  <div className={`h-1.5 w-full overflow-hidden rounded-full ${cardDividido ? "bg-slate-200" : "bg-muted/50"}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        rateioFechado ? "bg-emerald-500" : "bg-amber-400"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, somaPercentual))}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5">
                {etapa > 1 && (
                  <button
                    type="button"
                    onClick={() => irParaEtapa(etapa - 1)}
                    disabled={disabled}
                    className={`inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${
                      cardDividido
                        ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                        : "border-border bg-muted text-foreground"
                    }`}
                  >
                    <ArrowLeft className="size-4" />
                    Voltar
                  </button>
                )}

                {etapa < wizardSteps.length && !cardDividido ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => irParaEtapa(etapa + 1)}
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      cardDividido ? "baixa-split-cta" : "bg-primary text-primary-foreground hover:bg-primary/90"
                    }`}
                  >
                    Ir para o pagamento
                    <ArrowRight className="size-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={bloqueadoParaSalvar}
                    onClick={() => void salvar()}
                    aria-label={tituloBotao}
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                      cardDividido ? "baixa-split-cta" : "bg-primary text-primary-foreground hover:bg-primary/90"
                    }`}
                  >
                    {salvando ? "Processando…" : tituloBotao}
                    <Check className="size-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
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
  lightSurface = false,
  onFile,
}: {
  titulo: string;
  rotulo?: string;
  anexado: boolean;
  maxMb: number;
  disabled?: boolean;
  lightSurface?: boolean;
  onFile: (file: File | null) => void;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  const classeEstado = anexado
    ? lightSurface
      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
      : "border-emerald-400/75 bg-emerald-500/25 text-emerald-200"
    : lightSurface
      ? "border-[rgba(25,83,126,1)] bg-[var(--app-info-soft)] text-[rgba(13,43,65,1)]"
      : "border-sky-400/75 bg-sky-500/15 text-sky-200";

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
        title={titulo}
        aria-label={titulo}
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={`flex shrink-0 items-center justify-center gap-1.5 border font-semibold ${
          rotulo ? "h-9 rounded-xl px-3 text-[11px]" : "h-7 w-7 rounded-full"
        } ${classeEstado}`}
      >
        {anexado ? <Check size={13} /> : <CircleFadingArrowUpIcon size={20} aria-hidden="true" />}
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
  darkSurface = false,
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
  darkSurface?: boolean;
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
        className={`flex items-center gap-1.5 text-xs font-semibold ${
          darkSurface ? "mx-[11px] text-slate-100/90" : "text-foreground"
        }`}
      >
        {icon}
        {label}
      </span>
      {editando ? (
        <div className="mt-1 flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">{editor}</div>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-100"
            onClick={aoCancelar}
            disabled={desabilitado}
            aria-label={`Cancelar edição de ${label}`}
          >
            <X size={13} />
          </button>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
            onClick={aoSalvar}
            disabled={desabilitado}
            aria-label={`Salvar edição de ${label}`}
          >
            <Check size={13} />
          </button>
        </div>
      ) : (
        <div
          className={`mt-1.5 flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 transition ${
            darkSurface
              ? "border-white/12 bg-white/[0.04] hover:border-white/25"
              : "border-border bg-background hover:border-foreground/30"
          }`}
        >
          <div
            role="textbox"
            aria-readonly="true"
            aria-labelledby={labelId}
            tabIndex={desabilitado ? -1 : 0}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!desabilitado) aoEditar();
            }}
            className="min-w-0 flex-1 cursor-text"
          >
            <strong
              className={`block text-sm font-medium ${
                quebrarLinha ? "line-clamp-2 leading-snug" : "truncate"
              } ${darkSurface ? "text-slate-100" : "text-foreground"}`}
            >
              {value}
            </strong>
          </div>
          <button
            type="button"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              darkSurface ? "text-slate-100/65 hover:bg-white/10 hover:text-slate-100" : "text-muted-foreground hover:bg-muted"
            }`}
            onClick={(e) => {
              e.stopPropagation();
              aoEditar();
            }}
            disabled={desabilitado}
            aria-label={`Editar ${label}`}
          >
            <Pencil size={11} />
          </button>
        </div>
      )}
    </div>
  );
}

function Campo({
  label,
  children,
  lightSurface = false,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  lightSurface?: boolean;
  className?: string;
}) {
  return (
    <div className={`min-w-0 space-y-1 ${className}`}>
      <Label className={`text-[11px] font-medium ${lightSurface ? "text-slate-600" : "text-muted-foreground"}`}>
        {label}
      </Label>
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
