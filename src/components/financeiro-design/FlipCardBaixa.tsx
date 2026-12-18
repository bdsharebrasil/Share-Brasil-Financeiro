import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  FileUp,
  Landmark,
  Paperclip,
  Pencil,
  Plane,
  Plus,
  RotateCw,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import { BaixaDocumentos } from "@/components/financeiro-design/BaixaDocumentos";
import { opcoesRateio } from "@/data/opcoes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import { userFacingMessage } from "@/lib/errors";

export type FlipCotista = {
  id: string;
  nome: string;
  cotistaId?: string | null;
  socioId?: string | null;
  percentual: number;
  valorCentavos: number;
  pagoPor?: string | null;
  pagoPorId?: string | null;
  tipoPagador?: "COTISTA" | "HOLDING" | "SHARE";
  dataPagamento?: string | null;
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
  aeronaveMatricula?: string | null;
  matriculaRegistro?: string | null;
  direcionadaPara?: string | null;
  cotistaNome?: string | null;
  colaboradorId?: string | null;
  fornecedor?: string | null;
  categoriaNome?: string | null;
  subcategoria?: string | null;
  periodicidade?: string | null;
  tipoRateio?: string | null;
  anexos?: FlipAnexo[];
  rateios?: FlipCotista[];
  direcionadaParaId?: string | null;
  tipoCaixa?: string | null;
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
  dataEmissao: string;
  dataVencimento: string;
  aeronaveMatricula: string;
  fornecedor: string;
  categoriaNome: string;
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
  /** true quando a despesa não tinha rateio salvo e ele deve ser criado na baixa. */
  criarRateio?: boolean;
};

interface FlipCardBaixaProps {
  conta: FlipConta;
  onSalvar: (dados: FlipBaixaForm) => Promise<void>;
  onComprovante?: (arquivo: File) => Promise<string | undefined>;
  onComprovanteIndividual?: (rateioId: string, arquivo: File) => Promise<string | undefined>;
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

const hoje = () => new Date().toISOString().slice(0, 10);
const formatarDataInput = (v?: string | null) => (v ? v.slice(0, 10) : "");
const formatarDataBR = (v?: string | null) => {
  if (!v) return "Não informada";
  const [ano, mes, dia] = v.slice(0, 10).split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : v;
};
const moeda = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const paraCentavos = (texto: string) =>
  /^\d+(?:[.,]\d{1,2})?$/.test(texto.trim()) ? Math.round(Number(texto.replace(",", ".")) * 100) : 0;
const paraTexto = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

const calcularCentavos = (conta: FlipConta) =>
  Number.isFinite(conta.valorCentavos)
    ? Number(conta.valorCentavos)
    : Math.round(Number(conta.valor || 0) * 100);

const pareceId = (valor?: string | null) => {
  if (!valor) return true;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(valor.trim()) || /^\d+$/.test(valor.trim());
};

function cliqueInterativo(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(target.closest("input, textarea, select, button, a, label, [role=button]"))
  );
}

function normalizarTipoRateio(valor?: string | null) {
  const normalizado = String(valor || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  return opcoesRateio.find((opcao) => opcao.id === normalizado)?.id || "";
}

const inp = "h-8 border-white/20 bg-black/25 px-2 text-xs text-white";
const sel = "h-8 w-full rounded-md border border-white/20 bg-black/35 px-2 text-xs text-white";

export function FlipCardBaixa({
  conta,
  onSalvar,
  onComprovante,
  onComprovanteIndividual,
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
  const totalInicial = calcularCentavos(conta);
  const [verso, setVerso] = useState(false);
  const [editandoFrente, setEditandoFrente] = useState(false);
  const [alturaEstagio, setAlturaEstagio] = useState<number>(0);

  const frenteRef = useRef<HTMLElement | null>(null);
  const versoRef = useRef<HTMLElement | null>(null);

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
  const [fornecedor, setFornecedor] = useState(conta.fornecedor || "");
  const [categoriaNome, setCategoriaNome] = useState(conta.categoriaNome || "");
  const [subcategoria, setSubcategoria] = useState(conta.subcategoria || "");
  const [periodicidade, setPeriodicidade] = useState(conta.periodicidade || "");
  const [tipoRateio, setTipoRateio] = useState(() => normalizarTipoRateio(conta.tipoRateio));
  const [anexos, setAnexos] = useState<FlipAnexo[]>(conta.anexos || []);

  const [dataPagamento, setDataPagamento] = useState(formatarDataInput(conta.dataPagamento) || hoje());
  const [valor, setValor] = useState(paraTexto(totalInicial));
  const [valorEfetivo, setValorEfetivo] = useState(
    paraTexto(conta.valorEfetivoBaixaCentavos ?? totalInicial),
  );
  const [valorEfetivoEditado, setValorEfetivoEditado] = useState(
    conta.valorEfetivoBaixaCentavos != null && conta.valorEfetivoBaixaCentavos !== totalInicial,
  );
  const [motivoDivergencia, setMotivoDivergencia] = useState(conta.motivoDivergenciaBaixa || "");
  const [bancoPagamento, setBancoPagamento] = useState(conta.bancoPagamento || "");
  const [contaBancariaId, setContaBancariaId] = useState(conta.contaBancariaId || "");
  const [formaPagamento, setFormaPagamento] = useState(conta.formaPagamento || "PIX");
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl || "");
  const [observacoes, setObservacoes] = useState(conta.observacoes || "");
  const [dataNovoVencimento, setDataNovoVencimento] = useState(
    formatarDataInput(conta.dataVencimento) || hoje(),
  );
  const [agendando, setAgendando] = useState(false);
  const [erroAgendamento, setErroAgendamento] = useState<string | null>(null);

  // Sem rateio salvo (erro antigo): abre uma linha 100% para o usuário preencher
  // e o rateio é criado no banco no momento da baixa.
  const semRateioOriginal = !(conta.rateios && conta.rateios.length);
  const [rateios, setRateios] = useState<FlipCotista[]>(() => {
    if (conta.rateios?.length) {
      return conta.rateios.map((r) => ({
        ...r,
        dataPagamento:
          formatarDataInput(r.dataPagamento) || formatarDataInput(conta.dataPagamento) || "",
        pagarAgora: r.pagarAgora ?? true,
      }));
    }
    return [
      {
        id: `novo-${Date.now()}`,
        nome: "",
        percentual: 100,
        valorCentavos: totalInicial,
        pagoPor: "",
        dataPagamento: hoje(),
        comprovanteUrl: null,
      },
    ];
  });

  const tipoCaixaNorm = (conta.tipoCaixa || "").toLowerCase();
  const ehHolding = tipoCaixaNorm.includes("holding");
  const ehReembolsoShare = tipoCaixaNorm.includes("reembolso") || tipoCaixaNorm.includes("share");
  const pagadorHolding = rateios.some(
    (r) => r.pagarAgora !== false && r.percentual > 0 && r.tipoPagador === "HOLDING",
  );
  const pagadorShare = rateios.some(
    (r) => r.pagarAgora !== false && r.percentual > 0 && r.tipoPagador === "SHARE",
  );
  const exigirDadosBancarios =
    exigirContaBancaria || ehHolding || ehReembolsoShare || pagadorHolding || pagadorShare;
  const requerConta =
    exigirContaBancaria ||
    ehHolding ||
    rateios.some(
      (r) =>
        r.pagarAgora !== false &&
        r.percentual > 0 &&
        (r.tipoPagador === "SHARE" || r.tipoPagador === "HOLDING"),
    );

  const valorCentavos = paraCentavos(valor);
  const valorEfetivoBaixaCentavos = paraCentavos(valorEfetivo);
  const diferencaCentavos = valorEfetivoBaixaCentavos - valorCentavos;
  const valorEfetivoValido =
    Number.isSafeInteger(valorEfetivoBaixaCentavos) && valorEfetivoBaixaCentavos > 0;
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
  // Data individual só quando há mais de um pagamento (ou pagamento por rateio).
  const mostrarDataPorLinha = pagamentoPorRateio || !unicoResponsavel;
  const comprovantePorLinha = pagamentoPorRateio || !unicoResponsavel;

  const recalcularAltura = useCallback(() => {
    const alvo = verso ? versoRef.current : frenteRef.current;
    const h = alvo?.scrollHeight ?? 0;
    setAlturaEstagio((atual) => (Math.abs(atual - h) > 1 ? h : atual));
  }, [verso]);

  useLayoutEffect(() => {
    recalcularAltura();
  }, [recalcularAltura]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => recalcularAltura());
    if (frenteRef.current) observer.observe(frenteRef.current);
    if (versoRef.current) observer.observe(versoRef.current);
    return () => observer.disconnect();
  }, [recalcularAltura]);

  const virar = () => setVerso((atual) => !atual);
  const aoClicarCard = (event: React.MouseEvent) => {
    if (!cliqueInterativo(event.target)) virar();
  };

  const atualizarCampoRateio = (
    id: string,
    campo: keyof FlipCotista,
    novoValor: string | number | boolean | null,
  ) => setRateios((l) => l.map((i) => (i.id === id ? { ...i, [campo]: novoValor } : i)));

  const alterarPercentual = (id: string, texto: string) => {
    const pct = Number(texto.replace(",", ".")) || 0;
    const v = Math.round((valorCentavos * pct) / 100);
    setRateios((l) => l.map((i) => (i.id === id ? { ...i, percentual: pct, valorCentavos: v } : i)));
  };

  const alterarValorRateio = (id: string, texto: string) => {
    const centavos = Math.round((Number(texto.replace(",", ".")) || 0) * 100);
    const pct = valorCentavos > 0 ? Number(((centavos / valorCentavos) * 100).toFixed(2)) : 0;
    setRateios((l) =>
      l.map((i) => (i.id === id ? { ...i, valorCentavos: centavos, percentual: pct } : i)),
    );
  };

  const alterarValorTotal = (texto: string) => {
    setValor(texto);
    const novoTotal = paraCentavos(texto);
    if (!valorEfetivoEditado) setValorEfetivo(paraTexto(novoTotal));
    setRateios((l) =>
      l.map((i) => ({ ...i, valorCentavos: Math.round((novoTotal * Number(i.percentual || 0)) / 100) })),
    );
  };

  // 100% para um cotista: os demais ficam com 0%.
  const definirCemPorCento = (idAlvo: string) => {
    setRateios((l) =>
      l.map((i) => {
        if (i.id !== idAlvo) {
          return { ...i, percentual: 0, valorCentavos: 0, pagoPor: "", pagoPorId: null, dataPagamento: "", pagarAgora: false };
        }
        const cotista = pagadoresDisponiveis.find(
          (pagador) => pagador.tipo === "COTISTA" && pagador.id === i.cotistaId,
        );
        return {
          ...i,
          percentual: 100,
          valorCentavos,
          tipoPagador: "COTISTA",
          pagoPorId: cotista?.id || i.cotistaId || null,
          pagoPor: cotista?.nome || i.nome,
        };
      }),
    );
    setTipoRateio("EXTRA");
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
        pagoPor: "",
        dataPagamento: dataPagamento || hoje(),
        comprovanteUrl: null,
      },
    ]);
  };

  const removerCotistaRateio = (id: string) => setRateios((l) => l.filter((i) => i.id !== id));

  const uploadComprovanteIndividual = (id: string, file: File | null) => {
    if (!file || !onComprovanteIndividual) return;
    void onComprovanteIndividual(id, file).then((url) => {
      if (url) atualizarCampoRateio(id, "comprovanteUrl", url);
    });
  };

  const salvar = async () => {
    const divergencia = valorEfetivoBaixaCentavos !== valorCentavos;
    await onSalvar({
      descricao,
      direcionadaPara,
      direcionadaParaId,
      dataEmissao,
      dataVencimento,
      aeronaveMatricula,
      fornecedor,
      categoriaNome,
      subcategoria,
      periodicidade,
      tipoRateio,
      dataPagamento,
      valorEfetivoBaixaCentavos: pagamentoPorRateio ? valorCentavos : valorEfetivoBaixaCentavos,
      motivoDivergenciaBaixa: !pagamentoPorRateio && divergencia ? motivoDivergencia.trim() : undefined,
      anexos,
      bancoPagamento,
      contaBancariaId,
      formaPagamento,
      comprovanteUrl: comprovanteUrl || undefined,
      observacoes: observacoes || undefined,
      rateios,
      criarRateio: semRateioOriginal && rateios.length > 0,
    });
  };

  const rateioIncompleto = rateios.some(
    (r) => Number(r.percentual || 0) > 0 && !(r.cotistaId || r.nome.trim()),
  );

  const bloqueadoParaSalvar =
    disabled ||
    agendando ||
    valorCentavos <= 0 ||
    rateioIncompleto ||
    (!pagamentoPorRateio &&
      (!valorEfetivoValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim()))) ||
    (requerConta && contasBancarias.length > 0 && !contaBancariaId);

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
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  return (
    <section
      className="w-full"
      aria-label="Cartão de baixa de pagamento"
      style={{ perspective: "1600px", WebkitPerspective: "1600px" }}
    >
      <div
        className="relative w-full"
        style={{
          height: alturaEstagio ? `${alturaEstagio}px` : undefined,
          minHeight: alturaEstagio ? undefined : "320px",
          transformStyle: "preserve-3d",
          WebkitTransformStyle: "preserve-3d",
          transform: verso ? "rotateY(180deg)" : "rotateY(0deg)",
          transition: "transform 600ms cubic-bezier(0.22, 1, 0.36, 1), height 250ms ease",
        }}
      >
        {/* ================= FRENTE: dados da despesa ================= */}
        <article
          ref={frenteRef}
          className="cursor-pointer rounded-3xl border border-white/25 bg-[radial-gradient(circle_at_15%_0%,rgba(255,255,255,.22),transparent_36%),linear-gradient(135deg,#4f5256_0%,#2b2d30_55%,#141517_100%)] p-4 text-white shadow-[0_20px_45px_rgba(0,0,0,.35)]"
          style={{ ...estiloFaceBase, transform: "rotateY(0deg)", pointerEvents: verso ? "none" : "auto" }}
          onClick={aoClicarCard}
          tabIndex={0}
          role="button"
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              virar();
            }
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-amber-300">
                {ehHolding ? "Despesa da Holding" : ehReembolsoShare ? "Reembolso Share" : "Pagamento Direto"}
              </p>
              <h2 className="text-lg font-extrabold leading-tight">Dados da despesa</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditandoFrente((p) => !p)}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/20"
              >
                {editandoFrente ? <Check size={13} /> : <Pencil size={13} />}
                {editandoFrente ? "Pronto" : "Editar"}
              </button>
              <button
                type="button"
                onClick={virar}
                className="rounded-full border border-white/25 bg-white/10 p-1.5 hover:bg-white/20"
                aria-label="Virar cartão"
              >
                <RotateCw size={15} />
              </button>
            </div>
          </div>

          {editandoFrente ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <Campo label="Descrição">
                  <Input className={inp} value={descricao} onChange={(e) => setDescricao(e.target.value)} disabled={disabled} />
                </Campo>
              </div>
              <Campo label={rotuloDestino}>
                {!destinoEhColaborador && cotistasDisponiveis.length ? (
                  <select
                    className={sel}
                    value={direcionadaParaId}
                    onChange={(e) => {
                      const c = cotistasDisponiveis.find((i) => i.id === e.target.value);
                      setDirecionadaParaId(e.target.value);
                      setDirecionadaPara(c?.nome || "");
                    }}
                    disabled={disabled}
                  >
                    <option value="">Selecione</option>
                    {cotistasDisponiveis.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                ) : (
                  <Input className={inp} value={direcionadaPara} onChange={(e) => setDirecionadaPara(e.target.value)} disabled={disabled} />
                )}
              </Campo>
              <Campo label="Matrícula / Registro da aeronave">
                <Input
                  placeholder="PR-ABC"
                  className={`${inp} uppercase`}
                  value={aeronaveMatricula}
                  onChange={(e) => setAeronaveMatricula(e.target.value.toUpperCase())}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Emissão">
                <Input type="date" className={inp} value={dataEmissao} onChange={(e) => setDataEmissao(e.target.value)} onClick={(e) => e.stopPropagation()} disabled={disabled} />
              </Campo>
              <Campo label="Vencimento">
                <Input type="date" className={inp} value={dataVencimento} onChange={(e) => setDataVencimento(e.target.value)} onClick={(e) => e.stopPropagation()} disabled={disabled} />
              </Campo>
              <Campo label="Categoria">
                <Input className={inp} value={categoriaNome} onChange={(e) => setCategoriaNome(e.target.value)} disabled={disabled} />
              </Campo>
              <Campo label="Subcategoria (opcional)">
                <Input className={inp} value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)} disabled={disabled} />
              </Campo>
              <Campo label="Fornecedor">
                <Input className={inp} value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} disabled={disabled} />
              </Campo>
              <Campo label="Periodicidade">
                <Input className={inp} value={periodicidade} onChange={(e) => setPeriodicidade(e.target.value)} disabled={disabled} />
              </Campo>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              <LinhaCartao label="Descrição" value={rotuloFinanceiro(descricao || "Despesa sem descrição")} />
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                <LinhaCartao label={rotuloDestino} value={direcionadaPara || "Não informado"} />
                <LinhaCartao label="Matrícula / Registro da aeronave" value={aeronaveMatricula || "Não informada"} icon={<Plane size={12} />} />
                <LinhaCartao label="Emissão" value={formatarDataBR(dataEmissao)} icon={<CalendarDays size={12} />} />
                <LinhaCartao label="Vencimento" value={formatarDataBR(dataVencimento)} icon={<CalendarDays size={12} />} />
                <LinhaCartao label="Categoria" value={categoriaNome || "Sem categoria"} />
                {subcategoria.trim() ? <LinhaCartao label="Subcategoria" value={subcategoria} /> : null}
                <LinhaCartao
                  label="Fornecedor"
                  value={rotuloFinanceiro(fornecedor || "Não informado")}
                  icon={<Store size={12} />}
                />
                <LinhaCartao label="Periodicidade" value={periodicidade || "Não informada"} />
              </div>
            </div>
          )}

          <div className="mt-3 rounded-xl border border-white/15 bg-black/20 p-2.5">
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-white/60">
              <Paperclip size={12} /> Anexos
            </p>
            {editandoFrente && anexosEditaveis ? (
              anexos.length ? (
                <div className="space-y-1.5">
                  {anexos.map((anexo, index) => (
                    <div key={`${anexo.url || anexo.nome}-${index}`} className="grid grid-cols-[1fr_6rem_auto] items-center gap-1.5">
                      <span className="truncate text-xs text-white/85">{anexo.nome}</span>
                      <Input
                        aria-label={`Número do anexo ${index + 1}`}
                        placeholder="Número"
                        className={inp}
                        value={anexo.numero || ""}
                        onChange={(e) =>
                          setAnexos((l) => l.map((it, i) => (i === index ? { ...it, numero: e.target.value } : it)))
                        }
                        disabled={disabled}
                      />
                      <button
                        type="button"
                        aria-label={`Remover anexo ${anexo.nome}`}
                        onClick={() => setAnexos((l) => l.filter((_, i) => i !== index))}
                        disabled={disabled}
                        className="rounded-md p-1.5 text-white/70 hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/50">Nenhum anexo informado.</p>
              )
            ) : anexos.length ? (
              <div className="space-y-1">
                <BaixaDocumentos
                  documentos={anexos.filter((a): a is FlipAnexo & { url: string } => Boolean(a.url))}
                  disabled={disabled}
                />
                {anexos.some((a) => a.numero) && (
                  <p className="text-[11px] text-white/60">
                    Nº: {anexos.filter((a) => a.numero).map((a) => `${a.nome} ${a.numero}`).join(" · ")}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-white/50">Nenhum anexo informado.</p>
            )}
          </div>

          <button
            type="button"
            onClick={virar}
            className="mt-3 flex w-full items-center justify-center rounded-full bg-white py-2 text-xs font-bold text-zinc-900 shadow-lg transition hover:bg-amber-200"
          >
            Ver rateio e registrar baixa
          </button>
        </article>

        {/* ================= VERSO: rateio e baixa ================= */}
        <article
          ref={versoRef}
          className="rounded-3xl border border-white/25 bg-[radial-gradient(circle_at_85%_0%,rgba(255,255,255,.18),transparent_32%),linear-gradient(145deg,#383b40,#141517)] p-4 text-white shadow-[0_20px_45px_rgba(0,0,0,.38)]"
          style={{ ...estiloFaceBase, transform: "rotateY(180deg)", pointerEvents: verso ? "auto" : "none" }}
          onClick={aoClicarCard}
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-amber-300">Rateio e baixa</p>
              <h3 className="truncate text-base font-extrabold">{rotuloFinanceiro(descricao || "Despesa")}</h3>
            </div>
            <button
              type="button"
              onClick={virar}
              className="shrink-0 rounded-full border border-white/25 bg-white/10 p-1.5 hover:bg-white/20"
              aria-label="Voltar aos dados da despesa"
            >
              <ChevronLeft size={16} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/15 bg-black/25 p-2 text-center text-xs">
            <div>
              <span className="block text-[9px] uppercase text-white/55">Total</span>
              <strong>{moeda(valorCentavos)}</strong>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-white/55">Rateado</span>
              <strong>{moeda(somaRateio)}</strong>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-white/55">Percentual</span>
              <strong className={Math.abs(somaPercentual - 100) < 0.05 ? "text-emerald-400" : "text-amber-300"}>
                {somaPercentual.toFixed(2)}%
              </strong>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Campo label="Valor total (R$)">
              <Input inputMode="decimal" className={inp} value={valor} onChange={(e) => alterarValorTotal(e.target.value)} disabled={disabled} />
            </Campo>
            <Campo label="Tipo de rateio">
              <select className={sel} value={tipoRateio} onChange={(e) => setTipoRateio(e.target.value)} disabled={disabled}>
                <option value="">Selecione</option>
                {opcoesRateio.map((opcao) => (
                  <option key={opcao.id} value={opcao.id}>{opcao.label}</option>
                ))}
              </select>
            </Campo>
            {!pagamentoPorRateio ? (
              <>
                <Campo label="Data da baixa">
                  <Input type="date" className={inp} value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} onClick={(e) => e.stopPropagation()} disabled={disabled} />
                </Campo>
                <Campo label="Valor efetivo (R$)">
                  <Input
                    inputMode="decimal"
                    className={inp}
                    value={valorEfetivo}
                    onChange={(e) => {
                      setValorEfetivo(e.target.value);
                      setValorEfetivoEditado(true);
                    }}
                    disabled={disabled}
                  />
                </Campo>
              </>
            ) : (
              <Campo label="Forma de pagamento">
                <select className={sel} value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} disabled={disabled}>
                  <option value="PIX">PIX</option>
                  <option value="TRANSFERENCIA">Transferência</option>
                  <option value="BOLETO">Boleto</option>
                  <option value="DINHEIRO">Dinheiro</option>
                  <option value="CARTAO">Cartão</option>
                  <option value="DEBITO_AUTOMATICO">Débito automático</option>
                </select>
              </Campo>
            )}
          </div>

          {!pagamentoPorRateio && diferencaCentavos !== 0 && (
            <div className="mt-2 space-y-1.5">
              <p className="text-xs font-semibold text-amber-200">
                {diferencaCentavos > 0 ? "Acréscimo" : "Desconto"}: {moeda(Math.abs(diferencaCentavos))}
              </p>
              <Textarea
                className="border-white/20 bg-black/25 text-xs text-white"
                value={motivoDivergencia}
                onChange={(e) => setMotivoDivergencia(e.target.value)}
                disabled={disabled}
                rows={2}
                placeholder="Motivo da divergência (obrigatório)"
              />
            </div>
          )}

          {/* Dados bancários: holding e reembolso Share */}
          {exigirDadosBancarios && (
            <div className="mt-2.5 rounded-xl border border-amber-300/30 bg-amber-500/10 p-2.5">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-amber-300">
                <Landmark size={12} />
                {ehHolding || pagadorHolding
                  ? "Dados bancários da Holding"
                  : ehReembolsoShare || pagadorShare
                    ? "Conta para Reembolso Share"
                    : "Dados bancários"}
              </p>
              <div className={`grid gap-2 ${pagamentoPorRateio ? "grid-cols-1" : "grid-cols-2"}`}>
                <Campo label="Conta bancária">
                  <select className={sel} value={contaBancariaId} onChange={(e) => setContaBancariaId(e.target.value)} disabled={disabled}>
                    <option value="">Selecione</option>
                    {contasAtivas.map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {[cb.nome || cb.banco, cb.numero_conta].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </Campo>
                {!pagamentoPorRateio && (
                  <>
                    <Campo label="Forma">
                      <select className={sel} value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} disabled={disabled}>
                        <option value="PIX">PIX</option>
                        <option value="TED">TED / DOC</option>
                        <option value="Boleto">Boleto</option>
                        <option value="Cartão">Cartão</option>
                        <option value="Transferência">Transferência</option>
                      </select>
                    </Campo>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Cotistas */}
          <div className="mt-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[.12em] text-white/75">Cotistas e rateio</span>
              {(!cotistasDisponiveis.length || rateios.length < cotistasDisponiveis.length) && (
                <button
                  type="button"
                  onClick={adicionarCotistaRateio}
                  disabled={disabled}
                  className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/20"
                >
                  <Plus size={12} /> Adicionar
                </button>
              )}
            </div>
            {semRateioOriginal && (
              <p className="rounded-lg border border-amber-300/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100">
                Esta despesa não tem rateio salvo. Preencha abaixo: ele será criado ao confirmar a baixa.
              </p>
            )}

            {rateios.map((r) => {
              const temPercentual = Number(r.percentual || 0) > 0;
              return (
                <div key={r.id} className="rounded-xl border border-white/15 bg-white/[.06] p-2.5">
                  <div className="flex items-center gap-1.5">
                    {cotistasDisponiveis.length > 0 ? (
                      <select
                        className={`${sel} flex-1 font-semibold`}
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
                        disabled={disabled}
                      >
                        <option value="">Selecione o cotista</option>
                        {cotistasDisponiveis.map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className={`${inp} flex-1 font-semibold`}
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
                      className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-400/25"
                      title="100% para este cotista; os demais ficam com 0"
                    >
                      100%
                    </button>
                    {!pagamentoPorRateio && (
                      <button
                        type="button"
                        onClick={() => removerCotistaRateio(r.id)}
                        disabled={disabled}
                        className="rounded-full p-1 text-white/50 hover:bg-red-500/20 hover:text-red-300"
                        title="Remover cotista"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Campo label="Percentual (%)">
                      <Input inputMode="decimal" className={inp} value={String(r.percentual)} onChange={(e) => alterarPercentual(r.id, e.target.value)} disabled={disabled} />
                    </Campo>
                    <Campo label="Valor individual (R$)">
                      <Input inputMode="decimal" className={inp} value={paraTexto(r.valorCentavos)} onChange={(e) => alterarValorRateio(r.id, e.target.value)} disabled={disabled} />
                    </Campo>
                  </div>

                  {temPercentual && (
                    <div className="mt-2 space-y-2 border-t border-white/15 pt-2">
                      {pagamentoPorRateio && (
                        <label className="flex items-center gap-2 text-[11px] font-semibold text-white/85">
                          <input
                            type="checkbox"
                            checked={r.pagarAgora !== false}
                            onChange={(e) => atualizarCampoRateio(r.id, "pagarAgora", e.target.checked)}
                            disabled={disabled || r.saldoPendente === false}
                          />
                          Dar baixa nesta parte agora
                        </label>
                      )}
                      {r.saldoPendente === false && (
                        <div className="space-y-1 rounded-lg border border-white/10 bg-black/15 p-2 text-[11px] text-white/75">
                          <p>Pago por: {r.pagoPor || "Não informado"}</p>
                          <p>Data de pagamento: {formatarDataBR(r.dataPagamento)}</p>
                          {r.comprovanteUrl && (
                            <BaixaDocumentos documentos={[{ nome: "Comprovante de pagamento", url: r.comprovanteUrl }]} disabled={disabled} />
                          )}
                        </div>
                      )}
                      {r.pagarAgora !== false && r.saldoPendente !== false && (
                        <div className="flex items-end gap-2">
                          <div className={`grid flex-1 gap-2 ${mostrarDataPorLinha ? "grid-cols-2" : "grid-cols-1"}`}>
                            <Campo label="Pago por">
                              {pagadoresDisponiveis.length ? (
                                <select
                                  className={sel}
                                  value={r.pagoPorId ? `${r.tipoPagador || "COTISTA"}:${r.pagoPorId}` : ""}
                                  onChange={(e) => {
                                    const [tipo, pid] = e.target.value.split(":");
                                    const p = pagadoresDisponiveis.find((i) => i.tipo === tipo && i.id === pid);
                                    setRateios((l) =>
                                      l.map((it) =>
                                        it.id === r.id
                                          ? { ...it, tipoPagador: p?.tipo || "COTISTA", pagoPorId: p?.id || null, pagoPor: p?.nome || "" }
                                          : it,
                                      ),
                                    );
                                  }}
                                  disabled={disabled}
                                >
                                  <option value="">Quem pagou</option>
                                  {pagadoresDisponiveis.map((p) => (
                                    <option key={`${p.tipo}:${p.id}`} value={`${p.tipo}:${p.id}`}>{p.nome}</option>
                                  ))}
                                </select>
                              ) : (
                                <Input className={inp} placeholder="Quem pagou" value={r.pagoPor || ""} onChange={(e) => atualizarCampoRateio(r.id, "pagoPor", e.target.value)} disabled={disabled} />
                              )}
                            </Campo>
                            {mostrarDataPorLinha && (
                              <Campo label="Data de pagamento">
                                <Input type="date" className={inp} value={formatarDataInput(r.dataPagamento)} onChange={(e) => atualizarCampoRateio(r.id, "dataPagamento", e.target.value)} onClick={(e) => e.stopPropagation()} disabled={disabled} />
                              </Campo>
                            )}
                          </div>
                          {comprovantePorLinha && (
                            <UploadIcone
                              titulo="Comprovante deste pagamento"
                              anexado={Boolean(r.comprovanteUrl)}
                              maxMb={comprovanteMaxSizeMb}
                              disabled={disabled || !onComprovanteIndividual}
                              onFile={(f) => uploadComprovanteIndividual(r.id, f)}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Comprovante geral e observações */}
          <div className="mt-2.5 flex items-end gap-2">
            <div className="flex-1">
              <Label className="text-[11px] font-semibold text-white/75">Observações</Label>
              <Textarea
                className="mt-1 border-white/20 bg-black/25 text-xs text-white"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                disabled={disabled}
                rows={1}
              />
            </div>
            {!pagamentoPorRateio && !comprovantePorLinha && (
              <UploadIcone
                titulo="Comprovante de pagamento"
                anexado={Boolean(comprovanteUrl)}
                maxMb={comprovanteMaxSizeMb}
                disabled={disabled || !onComprovante}
                onFile={(f) => {
                  if (f && onComprovante) void onComprovante(f).then((url) => url && setComprovanteUrl(url));
                }}
              />
            )}
          </div>

          {onAgendarPagamento && (
            <div className="mt-2.5 rounded-xl border border-white/15 bg-black/20 p-2.5">
              <p className="text-xs font-semibold">Não vai pagar hoje?</p>
              <div className="mt-1.5 flex items-end gap-2">
                <div className="flex-1">
                  <Campo label="Nova data prevista">
                    <Input type="date" min={hoje()} className={inp} value={dataNovoVencimento} onChange={(e) => setDataNovoVencimento(e.target.value)} onClick={(e) => e.stopPropagation()} disabled={disabled || agendando} />
                  </Campo>
                </div>
                <button
                  type="button"
                  onClick={() => void agendarPagamento()}
                  disabled={disabled || agendando || !dataNovoVencimento}
                  className="h-8 shrink-0 rounded-full border border-white/25 px-3 text-[11px] font-semibold hover:bg-white/10 disabled:opacity-50"
                >
                  {agendando ? "Salvando..." : "Agendar"}
                </button>
              </div>
              {erroAgendamento && <p role="alert" className="mt-1.5 text-[11px] text-red-300">{erroAgendamento}</p>}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={virar}
              className="rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white/85 hover:bg-white/10"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={bloqueadoParaSalvar}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-zinc-900 shadow-lg transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileUp size={14} /> {tituloBotao}
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}

function UploadIcone({
  titulo,
  anexado,
  maxMb,
  disabled,
  onFile,
}: {
  titulo: string;
  anexado: boolean;
  maxMb: number;
  disabled?: boolean;
  onFile: (file: File | null) => void;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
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
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition disabled:opacity-40 ${
          anexado
            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
            : "border-white/25 bg-white/10 text-white/85 hover:bg-white/20"
        }`}
      >
        {anexado ? <Check size={15} /> : <Upload size={15} />}
      </button>
    </>
  );
}

function LinhaCartao({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[.1em] text-white/55">
        {icon}
        {label}
      </span>
      <strong className="block truncate text-xs font-semibold text-white/95">{value}</strong>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <Label className="text-[10px] font-semibold text-white/75">{label}</Label>
      {children}
    </div>
  );
}