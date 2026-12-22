import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  Landmark,
  Paperclip,
  Pencil,
  Plane,
  Plus,
  RotateCw,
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
  /** true quando a despesa não tinha rateio salvo e ele deve ser criado na baixa. */
  criarRateio?: boolean;
};

interface FlipCardBaixaProps {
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

type PayPhase = "idle" | "processing" | "success";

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

const BTN_H = 54;
const BTN_R = BTN_H / 2;
const BTN_GAP = 14;
const COLLAPSED_COTISTAS_PX = 208;

const FLIP_CSS = `
.fcb-root{--fcb-ok:#34d399;--fcb-spring:cubic-bezier(.34,1.56,.64,1);--fcb-ease:cubic-bezier(.22,1,.36,1)}
.fcb-face{background:linear-gradient(158deg,rgba(54,56,62,.88) 0%,rgba(24,25,29,.93) 56%,rgba(12,13,16,.97) 100%);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(24px) saturate(1.45);-webkit-backdrop-filter:blur(24px) saturate(1.45);box-shadow:0 28px 56px -18px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(255,255,255,.08)}
.fcb-blob{position:absolute;border-radius:50%;filter:blur(42px);pointer-events:none}
.fcb-pay-container{container-type:inline-size}
.fcb-pay-row{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr))}
.fcb-pay-row>:first-child{grid-column:1 / -1}
@container (min-width:420px){
  .fcb-pay-row{grid-template-columns:minmax(0,1fr) 132px 108px}
  .fcb-pay-row>:first-child{grid-column:auto}
}
.fcb-receipt{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .55s var(--fcb-ease),opacity .45s var(--fcb-ease),margin .45s var(--fcb-ease);margin-top:0}
.fcb-receipt>div{overflow:hidden}
.fcb-face[data-state="success"] .fcb-receipt{grid-template-rows:1fr;opacity:1;margin-top:10px}
.fcb-btn-wrap{position:relative;width:100%;height:${BTN_H}px}
.fcb-btn-stage{position:absolute;inset:0;transition:transform .35s var(--fcb-spring)}
.fcb-face[data-state="idle"] .fcb-btn-wrap:not([data-disabled="true"]):hover .fcb-btn-stage{transform:translateY(-1.5px) scale(1.01)}
.fcb-face[data-state="idle"] .fcb-btn-wrap:not([data-disabled="true"]):active .fcb-btn-stage{transform:scale(.965);transition-duration:.12s}
.fcb-btn-stage>svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none;filter:drop-shadow(0 10px 14px rgba(0,0,0,.45));transition:filter .5s}
.fcb-face[data-state="processing"] .fcb-btn-stage>svg,.fcb-face[data-state="success"] .fcb-btn-stage>svg{filter:drop-shadow(0 10px 18px rgba(52,211,153,.42))}
.fcb-green{opacity:0;transition:opacity .5s}
.fcb-face[data-state="processing"] .fcb-green,.fcb-face[data-state="success"] .fcb-green{opacity:1}
.fcb-pay-btn{position:absolute;left:0;top:0;height:${BTN_H}px;width:100%;border:0;border-radius:${BTN_R}px;background:none;color:#0b0b0c;font-weight:700;font-size:13.5px;line-height:1;letter-spacing:.01em;text-shadow:0 1px 0 rgba(255,255,255,.45);cursor:pointer;overflow:hidden;white-space:nowrap;padding:0}
.fcb-pay-btn:focus-visible{outline:2px solid #fff;outline-offset:3px}
.fcb-pay-btn:disabled{cursor:not-allowed}
.fcb-face[data-state="processing"] .fcb-pay-btn{cursor:progress}
.fcb-face[data-state="processing"] .fcb-pay-btn,.fcb-face[data-state="success"] .fcb-pay-btn{pointer-events:none}
.fcb-lb,.fcb-spin,.fcb-check{position:absolute;inset:0;display:grid;place-items:center;transition:opacity .3s,transform .4s var(--fcb-spring)}
.fcb-lb.fcb-proc,.fcb-lb.fcb-done,.fcb-spin,.fcb-check{opacity:0;transform:scale(.6)}
.fcb-face[data-state="processing"] .fcb-lb.fcb-idle{opacity:0;transform:scale(.82) translateY(-7px)}
.fcb-face[data-state="processing"] .fcb-lb.fcb-proc{opacity:1;transform:none}
.fcb-face[data-state="processing"] .fcb-spin{opacity:1;transform:none}
.fcb-face[data-state="success"] .fcb-lb.fcb-idle,.fcb-face[data-state="success"] .fcb-lb.fcb-proc{opacity:0;transform:scale(.82) translateY(-7px)}
.fcb-face[data-state="success"] .fcb-lb.fcb-done{opacity:1;transform:none}
.fcb-face[data-state="success"] .fcb-check{opacity:1;transform:none}
.fcb-icon{position:absolute;top:0;left:0;width:${BTN_H}px;height:${BTN_H}px;opacity:0;pointer-events:none}
.fcb-spin i{display:block;width:22px;height:22px;border-radius:50%;border:2.5px solid rgba(0,0,0,.18);border-top-color:#0b0b0c;animation:fcb-rot .8s linear infinite}
@keyframes fcb-rot{to{transform:rotate(360deg)}}
.fcb-check svg{display:block;width:28px;height:28px}
.fcb-check path{fill:none;stroke:#0b0b0c;stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:30;stroke-dashoffset:30}
.fcb-face[data-state="success"] .fcb-check path{animation:fcb-draw .48s .18s var(--fcb-ease) forwards}
@keyframes fcb-draw{to{stroke-dashoffset:0}}
.fcb-ring{position:absolute;right:0;top:0;width:${BTN_H}px;height:${BTN_H}px;border-radius:50%;border:2px solid var(--fcb-ok);opacity:0;pointer-events:none}
.fcb-face[data-state="success"] .fcb-ring{animation:fcb-ring .95s var(--fcb-ease)}
@keyframes fcb-ring{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(2.8)}}
@media (prefers-reduced-motion:reduce){
  .fcb-root *,.fcb-root *::before,.fcb-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeBack = (t: number) => {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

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
/** Percentual da pílula ao lado do cotista: reflete o rateio atual (máx. 2 casas, vírgula). */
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
  const normalizado = String(valor || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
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
      {value: "DEBITO_AUTOMATICO", label: "DÉBITO AUTOMÁTICO" },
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
  "h-8 rounded-lg border border-white/15 bg-black/30 px-2 text-xs text-white placeholder:text-white/35 focus-visible:border-white/35 focus-visible:ring-1 focus-visible:ring-white/25 [color-scheme:dark]";
const inpCompact =
  "h-8 rounded-lg border border-white/15 bg-black/30 px-1.5 text-[11px] tabular-nums text-white placeholder:text-white/35 focus-visible:border-white/35 focus-visible:ring-1 focus-visible:ring-white/25 [color-scheme:dark]";
const sel =
  "h-8 w-full min-w-0 rounded-lg border border-white/15 bg-black/35 px-2 text-xs text-white outline-none transition focus:border-white/35 focus:ring-1 focus:ring-white/25 disabled:opacity-50 [color-scheme:dark]";
const selCompact =
  "h-8 w-full min-w-0 rounded-lg border border-white/15 bg-black/35 px-1.5 text-[11px] text-white outline-none transition focus:border-white/35 focus:ring-1 focus:ring-white/25 disabled:opacity-50 [color-scheme:dark]";

export function FlipCardBaixa({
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
}: FlipCardBaixaProps) {
  const uid = useId().replace(/:/g, "");
  const ehDespesaShare = variante === "DESPESA_SHARE";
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
  const totalInicial = calcularCentavos(conta);
  const [verso, setVerso] = useState(false);
  const [rateioExpandido, setRateioExpandido] = useState(false);
  const [campoEditando, setCampoEditando] = useState<CampoDadosDespesa | null>(null);
  const [valorCampoEditado, setValorCampoEditado] = useState("");
  const [editandoAnexos, setEditandoAnexos] = useState(false);
  const [anexandoArquivos, setAnexandoArquivos] = useState(false);
  const [alturaEstagio, setAlturaEstagio] = useState<number>(0);
  const [alturaCotistas, setAlturaCotistas] = useState<number>(0);
  const [phase, setPhase] = useState<PayPhase>("idle");
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [recibo, setRecibo] = useState({ data: "", forma: "", valor: "" });
  const rateioConteudoId = useId();

  const frenteRef = useRef<HTMLElement | null>(null);
  const versoRef = useRef<HTMLElement | null>(null);
  const cotistasInnerRef = useRef<HTMLDivElement | null>(null);
  const anexosInputRef = useRef<HTMLInputElement | null>(null);

  // Refs do botão líquido SVG
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const payRef = useRef<HTMLButtonElement | null>(null);
  const iconRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<SVGRectElement | null>(null);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const dropRef = useRef<SVGCircleElement | null>(null);
  const sheenRectRef = useRef<SVGRectElement | null>(null);
  const sheenDotRef = useRef<SVGEllipseElement | null>(null);
  const progressRef = useRef(0);
  const btnWidthRef = useRef(480);
  const rafRef = useRef(0);
  const busyRef = useRef(false);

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
          pagarAgora: r.pagarAgora ?? true,
          valorPagoRealCentavos: valorPagoReal == null ? 0 : Number(valorPagoReal),
          valorPagoRealEditado: valorPagoReal != null,
        };
      });
    }
    if (variante === "REEMBOLSO_SHARE") return [];
    return [
      {
        id: `novo-${Date.now()}`,
        nome: "",
        percentual: 100,
        valorCentavos: totalInicial,
        valorPagoRealCentavos: totalInicial,
        valorPagoRealEditado: false,
        pagoPor: "",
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
  const comprovantePorLinha = !ehDespesaShare && (pagamentoPorRateio || !unicoResponsavel);
  const rateioFechado = Math.abs(somaPercentual - 100) < 0.05;
  const cotistasPrecisaExpandir = alturaCotistas > COLLAPSED_COTISTAS_PX + 8;
  const cotistasPendentes = rateios.filter((rateio) => rateio.saldoPendente !== false);

  // ====== Animação SVG do botão líquido ======
  const drawBtn = useCallback(() => {
    const p = progressRef.current;
    const W = btnWidthRef.current;
    const leftWidth = Math.max(BTN_H + 20, W - (BTN_H + BTN_GAP) * easeOut(p));
    const cx = W / 2 + (W / 2 - BTN_R) * easeBack(clamp01((p - 0.1) / 0.9));
    rectRef.current?.setAttribute("width", String(leftWidth));
    circleRef.current?.setAttribute("cx", String(cx));
    dropRef.current?.setAttribute("cx", String(W * 0.5 + (W / 2 - 42) * easeOut(p)));
    dropRef.current?.setAttribute("r", String(11 * Math.sin(Math.PI * p)));
    sheenRectRef.current?.setAttribute("width", String(Math.max(0, leftWidth - 24)));
    sheenDotRef.current?.setAttribute("cx", String(cx));
    sheenDotRef.current?.setAttribute("opacity", String(clamp01((p - 0.5) / 0.4) * 0.7));
    if (payRef.current) payRef.current.style.width = `${leftWidth}px`;
    if (iconRef.current) {
      iconRef.current.style.left = `${cx - BTN_R}px`;
      iconRef.current.style.opacity = String(clamp01((p - 0.55) / 0.35));
    }
  }, []);

  const measureBtn = useCallback(() => {
    const wrap = wrapRef.current;
    const svg = svgRef.current;
    if (!wrap || !svg) return;
    const w = wrap.clientWidth;
    if (w <= 0) return;
    btnWidthRef.current = w;
    svg.setAttribute("width", String(w));
    svg.setAttribute("viewBox", `0 0 ${w} ${BTN_H}`);
    drawBtn();
  }, [drawBtn]);

  const animateBtnTo = useCallback(
    (to: number, duration: number, done?: () => void) => {
      cancelAnimationFrame(rafRef.current);
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        progressRef.current = to;
        drawBtn();
        done?.();
        return;
      }
      const from = progressRef.current;
      const start = performance.now();
      const step = (now: number) => {
        const k = clamp01((now - start) / duration);
        progressRef.current = from + (to - from) * k;
        drawBtn();
        if (k < 1) rafRef.current = requestAnimationFrame(step);
        else done?.();
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [drawBtn],
  );

  // ====== Altura dinâmica das faces 3D e do bloco de cotistas ======
  const recalcularAltura = useCallback(() => {
    const alvo = verso ? versoRef.current : frenteRef.current;
    const h = alvo?.scrollHeight ?? 0;
    setAlturaEstagio((atual) => (Math.abs(atual - h) > 1 ? h : atual));
    const hc = cotistasInnerRef.current?.scrollHeight ?? 0;
    setAlturaCotistas((atual) => (Math.abs(atual - hc) > 1 ? hc : atual));
  }, [verso]);

  useLayoutEffect(() => {
    recalcularAltura();
    measureBtn();
  }, [recalcularAltura, measureBtn, rateioExpandido, phase, campoEditando, editandoAnexos]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      recalcularAltura();
      measureBtn();
    });
    if (frenteRef.current) observer.observe(frenteRef.current);
    if (versoRef.current) observer.observe(versoRef.current);
    if (cotistasInnerRef.current) observer.observe(cotistasInnerRef.current);
    if (wrapRef.current) observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, [recalcularAltura, measureBtn]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // ====== Edição inline (duplo clique) ======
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
      case "aeronaveMatricula":
        {
          const aeronave = catalogosEdicao?.aeronaves.find((item) => item.id === valorCampoEditado);
          setAeronaveId(aeronave?.id || "");
          setAeronaveMatricula(aeronave?.label.toUpperCase() || valorCampoEditado.toUpperCase());
        }
        break;
      case "dataEmissao":
        setDataEmissao(valorCampoEditado);
        break;
      case "dataVencimento":
        setDataVencimento(valorCampoEditado);
        break;
      case "categoriaNome":
        {
          const categoria = catalogosEdicao?.categorias.find((item) => item.id === valorCampoEditado);
          setCategoriaId(categoria?.id.split(":").slice(1).join(":") || "");
          setCategoriaNome(categoria?.label.replace(/ · Cliente$/, "") || valorCampoEditado);
        }
        break;
      case "subcategoria":
        setSubcategoria(valorCampoEditado);
        break;
      case "fornecedor":
        {
          const fornecedorSelecionado = catalogosEdicao?.fornecedores.find((item) => item.id === valorCampoEditado);
          setFornecedorId(fornecedorSelecionado?.id.split(":").slice(1).join(":") || "");
          setFornecedor(fornecedorSelecionado?.label.replace(/ · (favorito|combustivel|agenda)$/i, "") || valorCampoEditado);
        }
        break;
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

  const virar = () => {
    if (campoEditando) aplicarEdicaoCampo();
    setVerso((atual) => !atual);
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
    if (permitirRemoverCotistaRateio) {
      setRateios((atuais) =>
        recalcularValoresRateio(
          atuais,
          valorCentavos,
          percentuaisAposEdicao(atuais, id, pct),
        ),
      );
      return;
    }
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
    if (permitirRemoverCotistaRateio) {
      setRateios((atuais) =>
        recalcularValoresRateio(
          atuais,
          valorCentavos,
          percentuaisAposEdicao(atuais, id, pct),
        ),
      );
      return;
    }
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
          tipoPagador: "COTISTA",
          pagoPorId: cotista?.id || i.cotistaId || null,
          pagoPor: cotista?.nome || i.nome,
          dataPagamento: i.dataPagamento || dataPagamento || hoje(),
          formaPagamento: i.formaPagamento || formaPagamento,
          pagarAgora: true,
        };
      }),
    );
    setTipoRateio("EXTRA");
  };

  const adicionarCotistaRateio = () => {
    setRateioExpandido(true);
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
    valorCentavos <= 0 ||
    rateioIncompleto ||
    (exigirCotistaCadastrado && !rateioFechado) ||
    (exigirCotistaCadastrado && !valoresPagosRateioValidos) ||
    (exigirCotistaCadastrado && valorPagoRateioCentavos !== valorCentavos) ||
    (!pagamentoPorRateio &&
      (!valorEfetivoValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim()))) ||
    (requerConta && contasBancarias.length > 0 && !contaBancariaId);

  const salvar = async () => {
    if (bloqueadoParaSalvar || phase !== "idle" || busyRef.current) return;
    busyRef.current = true;
    setErroSalvar(null);
    setPhase("processing");
    animateBtnTo(1, 900);

    const linhaPrincipal = participantes[0];
    const dataFinal =
      (!pagamentoPorRateio && linhaPrincipal?.dataPagamento) || dataPagamento || hoje();
    const formaFinal =
      (!pagamentoPorRateio && linhaPrincipal?.formaPagamento) || formaPagamento;
    const valorFinal = pagamentoPorRateio ? valorCentavos : valorEfetivoBaixaCentavos;
    const divergencia = valorEfetivoBaixaCentavos !== valorCentavos;

    try {
      await Promise.all([
        onSalvar({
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
          pagoPor: linhaPrincipal?.pagoPor || undefined,
          criarRateio: !naoCriarRateio && semRateioOriginal && rateios.length > 0,
        }),
        new Promise((resolve) => window.setTimeout(resolve, 950)),
      ]);
      setRecibo({
        data: formatarDataBR(dataFinal),
        forma: rotuloForma(formaFinal),
        valor: moeda(valorFinal),
      });
      setPhase("success");
    } catch (error) {
      setErroSalvar(userFacingMessage(error, "Não foi possível confirmar a baixa."));
      setPhase("idle");
      animateBtnTo(0, 600, () => {
        busyRef.current = false;
      });
    }
  };

  const resetarEstadoBotao = () => {
    setPhase("idle");
    setErroSalvar(null);
    animateBtnTo(0, 750, () => {
      busyRef.current = false;
    });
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

  const estiloFaceBase: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    isolation: "isolate",
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  const gooId = `${uid}-goo`;
  const liveText =
    phase === "processing"
      ? entradaCaixaShare ? "Processando recebimento" : "Processando baixa"
      : phase === "success"
        ? `${entradaCaixaShare ? "Recebimento" : "Baixa"} registrado. ${recibo.valor} em ${recibo.data}`
        : "";

  return (
    <section
      className="fcb-root mx-auto w-full max-w-[520px]"
      aria-label={entradaCaixaShare ? "Cartão de recebimento do Caixa Share" : "Cartão de baixa de pagamento"}
      style={{ perspective: "1600px", WebkitPerspective: "1600px" }}
    >
      <style>{FLIP_CSS}</style>
      <div
        className="relative w-full"
        style={{
          height: alturaEstagio ? `${alturaEstagio}px` : undefined,
          minHeight: alturaEstagio ? undefined : "360px",
          transformStyle: "preserve-3d",
          WebkitTransformStyle: "preserve-3d",
          transform: verso ? "rotateY(180deg)" : "rotateY(0deg)",
          transition: "transform 620ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* ================= FRENTE: dados do lançamento ================= */}
        <article
          ref={frenteRef}
          className="fcb-face relative rounded-[28px] p-5 text-white"
          style={{
            ...estiloFaceBase,
            ...estiloBorda,
            transform: "rotateY(0deg) translateZ(1px)",
            pointerEvents: verso ? "none" : "auto",
          }}
        >
          {/* Glow monocromático interno contido no card */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]" aria-hidden="true">
            <div className="fcb-blob -left-16 -top-16 h-44 w-44 bg-white/15" />
            <div className="fcb-blob -right-12 top-1/3 h-40 w-40 bg-zinc-400/12" />
          </div>

          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/80">
                  {rotuloBaixa ?? (entradaCaixaShare ? "Entrada Caixa Share" : ehDespesaShare ? "Despesa Share" : ehHolding ? "Despesa da Holding" : ehReembolsoShare ? "Reembolso Share" : "Pagamento Direto")}
                </p>
                <h2 className="mt-1 text-2xl font-bold leading-tight tracking-tight text-white">
                  {entradaCaixaShare ? "Dados do recebimento" : "Dados da despesa"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  {entradaCaixaShare ? "Confira os dados da entrada antes de registrar." : "Duplo clique nos campos para editar"}
                </p>
              </div>
              <button
                type="button"
                onClick={virar}
                className="shrink-0 rounded-full border border-white/20 bg-white/10 p-2 text-white/85 transition hover:bg-white/20"
                aria-label="Virar cartão"
              >
                <RotateCw size={15} />
              </button>
            </div>

            <div className="mt-5 space-y-3">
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
                        className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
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
                      className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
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
                      className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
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
                      className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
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
                      className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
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
                      className="h-8 min-h-8 border-white/15 bg-black/30 text-xs text-white"
                    />
                  }
                />
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-white/15 bg-black/25 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-white/80">
                  <Paperclip size={11} /> Anexos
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
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[.05] px-2 py-0.5 text-[10px] font-medium text-white/75 transition hover:bg-white/15 disabled:opacity-50"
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
                        <span className="truncate text-xs text-white/85">{anexo.nome}</span>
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
                          className="rounded-lg border border-white/10 p-1.5 text-white/65 transition hover:bg-red-500/20 hover:text-red-200"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-white/70">Nenhum anexo informado.</p>
                )
              ) : anexos.length ? (
                <div className="space-y-1">
                  <BaixaDocumentos
                    documentos={anexos.filter((a): a is FlipAnexo & { url: string } => Boolean(a.url))}
                    disabled={disabled}
                  />
                  {anexos.some((a) => a.numero) && (
                    <p className="text-[11px] text-white/55">
                      Nº: {anexos.filter((a) => a.numero).map((a) => `${a.nome} ${a.numero}`).join(" · ")}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-white/70">Nenhum anexo informado.</p>
              )}
            </div>
            {/* Total estilo payment card */}
            {!exigirCotistaCadastrado && <div className="mt-3.5 flex items-baseline justify-between border-t border-white/15 pt-3">
              <span className="text-xs font-medium text-white/60">{entradaCaixaShare ? "Total da entrada" : "Total"}</span>
              <strong className="text-xl font-bold tracking-tight tabular-nums text-white">
                {moeda(valorCentavos)}
              </strong>
            </div>}

            <button
              type="button"
              onClick={virar}
              className="mt-3 flex h-[48px] w-full items-center justify-center rounded-full bg-gradient-to-b from-white via-zinc-200 to-zinc-300 text-[13.5px] font-bold text-zinc-950 shadow-[0_10px_24px_rgba(0,0,0,.4),inset_0_1px_0_rgba(255,255,255,.85)] transition hover:brightness-105 active:scale-[.985]"
            >
              {entradaCaixaShare ? "Ver rateio e registrar recebimento" : "Ver rateio e registrar baixa"}
            </button>
          </div>
        </article>

        {/* ================= VERSO: rateio e baixa ================= */}
        <article
          ref={versoRef}
          data-state={phase}
          className="fcb-face relative rounded-[28px] px-5 py-5 text-white"
          style={{
            ...estiloFaceBase,
            ...estiloBorda,
            transform: "rotateY(180deg) translateZ(1px)",
            pointerEvents: verso ? "auto" : "none",
          }}
        >
          {/* Glow monocromático interno contido no card */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]" aria-hidden="true">
            <div className="fcb-blob -right-14 -top-14 h-44 w-44 bg-white/14" />
            <div className="fcb-blob -left-16 bottom-10 h-40 w-40 bg-zinc-400/10" />
          </div>

          <div className="relative">
            {/* Cabeçalho */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/80">
                  {entradaCaixaShare ? "Rateio e recebimento" : "Rateio e baixa"}
                </p>
                <h3
                  className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-white"
                  title={rotuloFinanceiro(descricao || "Despesa")}
                >
                  {rotuloFinanceiro(descricao || "Despesa")}
                </h3>
              </div>
              <button
                type="button"
                onClick={virar}
                className="shrink-0 rounded-full border border-white/20 bg-white/10 p-2 text-white/85 transition hover:bg-white/20"
                aria-label="Voltar aos dados da despesa"
              >
                <ChevronLeft size={16} />
              </button>
            </div>

            {/* Comprovante retrátil exibido no sucesso (estilo payment-to-purchase) */}
            <div className="fcb-receipt">
              <div>
                <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm leading-relaxed">
                  <p className="mb-2 font-semibold text-emerald-200">
                    {entradaCaixaShare ? "Recebimento registrado com sucesso." : "Baixa registrada com sucesso."}
                  </p>
                  <dl className="grid gap-2 border-t border-white/20 pt-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-white/60">Valor</dt>
                      <dd className="font-semibold tabular-nums text-white">{recibo.valor}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-white/60">Data</dt>
                      <dd className="font-medium text-white">{recibo.data}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-white/60">Forma</dt>
                      <dd className="font-medium text-white">{recibo.forma}</dd>
                    </div>
                    {aeronaveMatricula && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-white/60">Aeronave</dt>
                        <dd className="font-medium text-white">{aeronaveMatricula}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            </div>

            {!ehDespesaShare && !exigirCotistaCadastrado && (
            <>
            {/* Resumo com barra de progresso (inspirado no v-card-11) */}
            <div className="mt-4 space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">
                    Total
                  </span>
                  <strong className="text-sm font-bold tabular-nums text-white">
                    {moeda(valorCentavos)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">
                    Rateado
                  </span>
                  <strong className="text-sm font-bold tabular-nums text-white">
                    {moeda(somaRateio)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">
                    Percentual
                  </span>
                  <strong
                    className={`text-sm font-bold tabular-nums ${
                      rateioFechado ? "text-emerald-400" : "text-amber-300"
                    }`}
                  >
                    {somaPercentual.toFixed(2)}%
                  </strong>
                </div>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(Math.min(100, Math.max(0, somaPercentual)))}
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                    rateioFechado ? "bg-emerald-400" : "bg-amber-300"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, somaPercentual))}%` }}
                />
              </div>
            </div>
            </>
            )}

            {exigirCotistaCadastrado && (
              <div className="mt-4 space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">Total</span>
                    <strong className="text-sm font-bold tabular-nums text-white">{moeda(valorCentavos)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">Recebido</span>
                    <strong className="text-sm font-bold tabular-nums text-white">{moeda(valorPagoRateioCentavos)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-[.08em] text-white/70">Percentual</span>
                    <strong className={`text-sm font-bold tabular-nums ${rateioFechado ? "text-emerald-400" : "text-amber-300"}`}>
                      {somaPercentual.toFixed(2)}%
                    </strong>
                  </div>
                </div>
                {valorPagoRateioCentavos !== valorCentavos && (
                  <p className="text-center text-[11px] font-medium text-amber-300">
                    Faltam {moeda(Math.abs(valorCentavos - valorPagoRateioCentavos))} para fechar o recebimento.
                  </p>
                )}
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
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

            {/* Campos financeiros principais (largura extra para Tipo de rateio) */}
            <div className={`mt-2.5 grid grid-cols-1 gap-2 ${ehDespesaShare || exigirCotistaCadastrado ? "" : "min-[380px]:grid-cols-[minmax(112px,0.62fr)_minmax(0,1.5fr)]"}`}>
              {!exigirCotistaCadastrado && <Campo label="Valor total (R$)">
                <Input
                  inputMode="decimal"
                  className={`${inp} tabular-nums`}
                  value={valor}
                  onChange={(e) => alterarValorTotal(e.target.value)}
                  disabled={disabled}
                />
              </Campo>}
              {!ehDespesaShare && <Campo label="Tipo de rateio">
                <select
                  className={`${sel} text-[11px]`}
                  value={tipoRateio}
                  onChange={(e) => setTipoRateio(e.target.value)}
                  disabled={disabled}
                >
                  <option value="" className="bg-zinc-900">Selecione</option>
                  {opcoesRateio.map((opcao) => (
                    <option key={opcao.id} value={opcao.id} className="bg-zinc-900">
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </Campo>}
            </div>

            {!pagamentoPorRateio && !exigirCotistaCadastrado && (
              <div className="mt-2 space-y-1.5">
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
                        ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                        : "border-amber-300/35 bg-amber-500/15 text-amber-200"
                    }`}
                  >
                    {diferencaCentavos === 0
                      ? "Confere"
                      : `${diferencaCentavos > 0 ? "+" : "−"} ${moeda(Math.abs(diferencaCentavos))}`}
                  </span>
                  {permitirMultiplosAnexos && onAnexo && (
                    <button
                      type="button"
                      onClick={() => anexosInputRef.current?.click()}
                      disabled={disabled || anexandoArquivos}
                      className="mb-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-100 transition hover:bg-emerald-500/20 disabled:opacity-50"
                      aria-label={anexandoArquivos ? "Enviando anexos" : "Anexar documentos ao lançamento"}
                    >
                      <Paperclip size={11} />
                      {anexandoArquivos ? "Enviando..." : "Adicionar arquivos"}
                    </button>
                  )}
                </div>
                {diferencaCentavos !== 0 && (
                  <Textarea
                    className="border-white/15 bg-black/30 text-xs text-white placeholder:text-white/40"
                    value={motivoDivergencia}
                    onChange={(e) => setMotivoDivergencia(e.target.value)}
                    disabled={disabled}
                    rows={2}
                    placeholder="Motivo da divergência (obrigatório)"
                  />
                )}
              </div>
            )}
            {/* Dados bancários: holding e reembolso Share */}
            {exigirDadosBancarios && (
              <div className="mt-2.5 rounded-2xl border border-amber-300/25 bg-amber-500/[.08] p-2.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-amber-200">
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
                    <option value="" className="bg-zinc-900">Selecione</option>
                    {contasAtivas.map((cb) => (
                      <option key={cb.id} value={cb.id} className="bg-zinc-900">
                        {[cb.nome || cb.banco, cb.numero_conta].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
            )}

            {ehDespesaShare && (
              <div className="mt-3 rounded-2xl border border-white/12 bg-white/[.03] p-2.5" data-no-flip="true">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-white/70">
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
                        <option key={f.value} value={f.value} className="bg-zinc-900">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </Campo>
                </div>
              </div>
            )}

            {!ehDespesaShare && (
            <>
            {/* Cotistas expansíveis (fade + botão circular flutuante estilo v-card-11) */}
            <div
              className={`relative mt-3 overflow-visible rounded-2xl border border-white/12 bg-white/[.03] px-1.5 pt-2.5 ${
                cotistasPrecisaExpandir ? "mb-6 pb-4" : "pb-2.5"
              }`}
              data-no-flip="true"
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-white/70">
                    Cotistas e rateio
                  </span>
                  <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-white/80">
                    {rateios.length}
                  </span>
                </div>
                {!naoCriarRateio && (!cotistasDisponiveis.length || rateios.length < cotistasDisponiveis.length) && (
                  <button
                    type="button"
                    onClick={adicionarCotistaRateio}
                    disabled={disabled}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/[.07] px-2.5 py-1 text-[10px] font-semibold text-white/90 transition hover:bg-white/15 disabled:opacity-50"
                  >
                    <Plus size={11} /> Adicionar
                  </button>
                )}
              </div>

              {semRateioOriginal && (
                <p className="mx-1 mb-2 rounded-xl border border-amber-300/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100">
                  Esta despesa não tem rateio salvo. Preencha abaixo: ele será criado ao confirmar a baixa.
                </p>
              )}

              <div
                id={rateioConteudoId}
                className="relative overflow-hidden transition-[max-height] duration-500 ease-in-out"
                style={{
                  maxHeight: cotistasPrecisaExpandir
                    ? rateioExpandido
                      ? `${alturaCotistas + 8}px`
                      : `${COLLAPSED_COTISTAS_PX}px`
                    : undefined,
                }}
              >
                <div ref={cotistasInnerRef} className="space-y-2 pb-1">
                  {rateios.map((r) => {
                    const temPercentual = Number(r.percentual || 0) > 0;
                    const mostrarLinhaPagamento =
                      temPercentual && r.pagarAgora !== false && r.saldoPendente !== false;

                    return (
                      <div
                        key={r.id}
                        className="rounded-xl border border-white/12 bg-black/25 p-2"
                      >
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
                                          tipoPagador: "COTISTA",
                                          pagoPor: c?.nome || "",
                                        }
                                      : it,
                                  ),
                                );
                              }}
                              disabled={disabled || cotistasCarregando || cotistasDisponiveis.length === 0}
                            >
                              <option value="" className="bg-zinc-900">
                                {cotistasCarregando
                                  ? "Carregando cotistas..."
                                  : cotistasDisponiveis.length
                                    ? "Selecione o cotista"
                                    : "Nenhum cotista disponível"}
                              </option>
                              {cotistasDisponiveis.map((c) => (
                                <option key={c.id} value={c.id} className="bg-zinc-900">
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
                            className="shrink-0 rounded-full border border-white/20 bg-white/[.08] px-2 py-1 text-[10px] font-bold text-white/85 transition hover:border-amber-300/40 hover:bg-amber-400/15 hover:text-amber-200 disabled:opacity-40"
                            title={`Percentual atual ${textoPercentualPill(r.percentual)}. Clique para dar 100% a este cotista (os demais ficam com 0).`}
                            aria-label={`Percentual de ${r.nome || "cotista"}: ${textoPercentualPill(r.percentual)}. Definir 100%`}
                          >
                            {textoPercentualPill(r.percentual)}
                          </button>
                          {mostrarLinhaPagamento && comprovantePorLinha && (
                            <UploadIcone
                              titulo="Comprovante deste pagamento"
                              anexado={Boolean(r.comprovanteUrl)}
                              maxMb={comprovanteMaxSizeMb}
                              disabled={disabled || !onComprovanteIndividual}
                              onFile={(f) => uploadComprovanteIndividual(r.id, f)}
                            />
                          )}
                          {(!pagamentoPorRateio || permitirRemoverCotistaRateio) && (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                removerCotistaRateio(r.id);
                              }}
                              disabled={disabled || (permitirRemoverCotistaRateio && (r.saldoPendente === false || cotistasPendentes.length <= 1))}
                              className="shrink-0 rounded-full p-1 text-white/45 transition hover:bg-red-500/20 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-30"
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
                                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-300/30 bg-emerald-500/10 px-2 text-[10px] font-semibold text-emerald-100 transition hover:bg-emerald-500/20 disabled:opacity-50"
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

                        {temPercentual && (
                          <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
                            {pagamentoPorRateio && (
                              <label className="flex items-center gap-2 text-[11px] font-medium text-white/80">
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
                              <div className="space-y-1 rounded-lg border border-white/10 bg-black/20 p-2 text-[11px] text-white/75">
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

                            {mostrarLinhaPagamento && (
                              <div className="fcb-pay-container">
                                <div className="fcb-pay-row">
                                  <Campo label="Pago por">
                                    {pagadoresDisponiveisFiltrados.length ? (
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
                                          setRateios((l) =>
                                            l.map((it) =>
                                              it.id === r.id
                                                ? {
                                                    ...it,
                                                    tipoPagador: p?.tipo || "COTISTA",
                                                    pagoPorId: p?.id || null,
                                                    pagoPor: p?.nome || "",
                                                  }
                                                : it,
                                            ),
                                          );
                                        }}
                                        disabled={disabled}
                                      >
                                        <option value="" className="bg-zinc-900">Quem pagou</option>
                                        {pagadoresDisponiveisFiltrados.map((p) => (
                                          <option
                                            key={`${p.tipo}:${p.id}`}
                                            value={`${p.tipo}:${p.id}`}
                                            className="bg-zinc-900"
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
                                    <Input
                                      type="date"
                                      className={inpCompact}
                                      value={formatarDataInput(r.dataPagamento)}
                                      onChange={(e) => alterarDataLinha(r.id, e.target.value)}
                                      onClick={(e) => e.stopPropagation()}
                                      disabled={disabled}
                                    />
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
                                          className="bg-zinc-900"
                                        >
                                          {opcao.label}
                                        </option>
                                      ))}
                                    </select>
                                  </Campo>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Fade inferior enquanto recolhido */}
                {cotistasPrecisaExpandir && (
                  <div
                    className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 rounded-b-xl bg-gradient-to-t from-[#16171b] via-[#16171b]/80 to-transparent transition-opacity duration-300 ${
                      rateioExpandido ? "opacity-0" : "opacity-100"
                    }`}
                  />
                )}
              </div>

              {/* Botão circular flutuante de expandir/recolher */}
              {cotistasPrecisaExpandir && (
                <button
                  type="button"
                  onClick={() => setRateioExpandido((aberto) => !aberto)}
                  aria-expanded={rateioExpandido}
                  aria-controls={rateioConteudoId}
                  aria-label={rateioExpandido ? "Recolher cotistas" : "Expandir todos os cotistas"}
                  className="absolute -bottom-3.5 left-1/2 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border border-white/25 bg-[#1b1c20] text-white/90 shadow-md transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-300 ${
                      rateioExpandido ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
            </>
            )}

            {/* Observações + comprovante geral */}
            <div className="mt-2.5 flex items-end gap-2">
              {!exigirCotistaCadastrado && <div className="flex-1">
                <Label className="text-[10px] font-medium text-white/65">Observações</Label>
                <Textarea
                  className="mt-0.5 min-h-[36px] rounded-xl border-white/15 bg-black/25 text-xs text-white placeholder:text-white/35"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  disabled={disabled}
                  rows={1}
                />
              </div>}
              {!pagamentoPorRateio && !comprovantePorLinha && (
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
              )}
            </div>

            {onAgendarPagamento && (
              <div className="mt-2.5 rounded-2xl border border-white/12 bg-black/20 p-2.5">
                <p className="text-[11px] font-semibold text-white/85">Não vai pagar hoje?</p>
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
                    className="h-8 shrink-0 rounded-full border border-white/20 bg-white/[.06] px-3 text-[11px] font-semibold text-white/90 transition hover:bg-white/15 disabled:opacity-50"
                  >
                    {agendando ? "Salvando..." : "Agendar"}
                  </button>
                </div>
                {erroAgendamento && (
                  <p role="alert" className="mt-1.5 text-[11px] text-red-300">
                    {erroAgendamento}
                  </p>
                )}
              </div>
            )}

            {exigirCotistaCadastrado && diferencaCentavos !== 0 && (
              <div className="mt-2.5 rounded-xl border border-white/12 bg-black/20 p-2.5">
                {diferencaCentavos !== 0 && (
                  <div className="mt-2 space-y-1">
                    <p className="text-[11px] text-amber-200">
                      A soma dos valores pagos difere do valor do lançamento.
                    </p>
                    <Textarea
                      aria-label="Motivo da divergência"
                      className="border-white/15 bg-black/30 text-xs text-white placeholder:text-white/40"
                      value={motivoDivergencia}
                      onChange={(event) => setMotivoDivergencia(event.target.value)}
                      disabled={disabled}
                      rows={2}
                      placeholder="Motivo da divergência (obrigatório)"
                    />
                  </div>
                )}
              </div>
            )}

            {erroSalvar && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-200"
              >
                {erroSalvar}
              </p>
            )}

            {/* Botão líquido gooey SVG (inspirado no PaymentToPurchase) */}
            <div className="mt-3.5" data-no-flip="true">
              <div
                className="fcb-btn-wrap"
                ref={wrapRef}
                data-disabled={bloqueadoParaSalvar && phase === "idle" ? "true" : "false"}
                style={{ opacity: bloqueadoParaSalvar && phase === "idle" ? 0.45 : 1 }}
              >
                <div className="fcb-btn-stage">
                  <svg ref={svgRef} height={BTN_H} aria-hidden="true">
                    <defs>
                      <linearGradient id={`${uid}-gB`} x1="0.1" y1="0" x2="0.3" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset=".32" stopColor="#d6dae0" />
                        <stop offset=".5" stopColor="#f6f8fa" />
                        <stop offset=".78" stopColor="#b3b9c2" />
                        <stop offset="1" stopColor="#e8ebef" />
                      </linearGradient>
                      <linearGradient id={`${uid}-gG`} x1="0.1" y1="0" x2="0.3" y2="1">
                        <stop offset="0" stopColor="#8af3c6" />
                        <stop offset=".32" stopColor="#1fbf77" />
                        <stop offset=".5" stopColor="#72e6b0" />
                        <stop offset=".78" stopColor="#0b8754" />
                        <stop offset="1" stopColor="#3fd69a" />
                      </linearGradient>
                      <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#fff" stopOpacity=".6" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                      </linearGradient>
                      <filter
                        id={gooId}
                        x="-10%"
                        y="-60%"
                        width="120%"
                        height="220%"
                        colorInterpolationFilters="sRGB"
                      >
                        <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" />
                        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
                      </filter>
                      <g id={`${uid}-shapes`}>
                        <rect ref={rectRef} x="0" y="0" width="480" height={BTN_H} rx={BTN_R} />
                        <circle ref={circleRef} cx="240" cy={BTN_R} r={BTN_R} />
                        <circle ref={dropRef} cx="240" cy={BTN_R} r="0" />
                      </g>
                    </defs>
                    <g filter={`url(#${gooId})`}>
                      <use href={`#${uid}-shapes`} fill={`url(#${uid}-gB)`} />
                    </g>
                    <g filter={`url(#${gooId})`} className="fcb-green">
                      <use href={`#${uid}-shapes`} fill={`url(#${uid}-gG)`} />
                    </g>
                    <rect
                      ref={sheenRectRef}
                      x="12"
                      y="5"
                      width="456"
                      height="17"
                      rx="8.5"
                      fill={`url(#${uid}-sheen)`}
                      opacity=".68"
                    />
                    <ellipse
                      ref={sheenDotRef}
                      cx="240"
                      cy="14"
                      rx="14"
                      ry="7"
                      fill={`url(#${uid}-sheen)`}
                      opacity="0"
                    />
                  </svg>

                  <button
                    ref={payRef}
                    className="fcb-pay-btn"
                    type="button"
                    disabled={bloqueadoParaSalvar && phase === "idle"}
                    aria-label={tituloBotao}
                    onClick={() => void salvar()}
                  >
                    <span className="fcb-lb fcb-idle">{tituloBotao}</span>
                    <span className="fcb-lb fcb-proc" aria-hidden="true">Processando…</span>
                    <span className="fcb-lb fcb-done" aria-hidden="true">{entradaCaixaShare ? "Recebimento confirmado" : "Baixa confirmada"}</span>
                  </button>

                  <div ref={iconRef} className="fcb-icon" aria-hidden="true">
                    <span className="fcb-spin"><i /></span>
                    <span className="fcb-check">
                      <svg viewBox="0 0 32 32">
                        <path d="M9.5 16.5l4.5 4.5 8.5-10" />
                      </svg>
                    </span>
                  </div>
                  <span className="fcb-ring" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-2 flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={virar}
                  className="text-[11px] font-medium text-white/55 underline-offset-4 transition hover:text-white hover:underline"
                >
                  Voltar aos dados
                </button>
                {phase === "success" && (
                  <button
                    type="button"
                    onClick={resetarEstadoBotao}
                    className="text-[11px] font-medium text-emerald-300/80 underline-offset-4 transition hover:text-emerald-200 hover:underline"
                  >
                    Revisar baixa
                  </button>
                )}
              </div>
              <div className="sr-only" role="status">{liveText}</div>
            </div>
          </div>
        </article>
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
    ? "border-emerald-400/75 bg-emerald-500/25 text-emerald-200 hover:border-emerald-300 hover:bg-emerald-500/35 hover:text-white focus-visible:ring-emerald-300/70"
    : "border-sky-400/75 bg-sky-500/25 text-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,.18)] hover:border-sky-300 hover:bg-sky-500/35 hover:text-white focus-visible:ring-sky-300/70";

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
    <div className="min-w-0" data-no-flip="true">
      <span
        id={labelId}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[.1em] text-white/75"
      >
        {icon}
        {label}
      </span>
      {editando ? (
        <div className="mt-1 flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">{editor}</div>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[.06] text-white/75 transition hover:bg-white/15 hover:text-white disabled:opacity-40"
            onClick={aoCancelar}
            disabled={desabilitado}
            aria-label={`Cancelar edição de ${label}`}
            title="Cancelar (Esc)"
          >
            <X size={13} />
          </button>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
            onClick={aoSalvar}
            disabled={desabilitado}
            aria-label={`Salvar edição de ${label}`}
            title="Salvar (Enter)"
          >
            <Check size={13} />
          </button>
        </div>
      ) : (
        <div className="mt-1 flex min-w-0 items-center gap-1.5">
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
            className="min-w-0 flex-1 cursor-text rounded-lg border border-transparent px-2 py-1.5 transition hover:border-white/15 hover:bg-white/[.05]"
          >
            <strong
              className={`block text-sm font-semibold text-white ${
                quebrarLinha ? "line-clamp-2 leading-snug" : "truncate"
              }`}
            >
              {value}
            </strong>
          </div>
          <button
            type="button"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[.05] text-white/60 transition hover:border-white/25 hover:bg-white/12 hover:text-white disabled:opacity-40"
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
      <Label className="text-[11px] font-medium text-white/80">{label}</Label>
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
