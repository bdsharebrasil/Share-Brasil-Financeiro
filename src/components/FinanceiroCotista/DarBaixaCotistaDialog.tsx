import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Hash,
  ImageIcon,
  Loader2,
  Maximize2,
  Paperclip,
  Receipt,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import "@/components/financeiro-design/baixa-dialog.css";
import {
  avisarAtualizacaoFinanceiro,
  buscarContextoBaixa,
  buscarContextoBaixaFechamento,
  confirmarBaixaConciliada,
  confirmarBaixaFechamento,
  confirmarBaixaFornecedorShare,
  type BaixaFornecedorShare,
  type ContextoBaixa,
  type PagamentoConciliado,
  type RateioBaixa,
  type TabelaBaixaFechamento,
} from "@/lib/baixa-conciliada-api";
import { enviarAnexoEnvioPagamento, type CotistaAeronave } from "@/lib/colaborador-api";
import { errorCode, UserFacingError, userFacingMessage } from "@/lib/errors";
import {
  buscarOpcoesLancamento,
  carregarDocumentoFinanceiro,
  formatarCentavos,
  type DocumentoVinculado,
  type LancamentoEconomico,
  type OpcoesLancamento,
} from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";

interface Props {
  lancamento: LancamentoEconomico | null;
  onFechar: () => void;
  onConcluido?: () => Promise<void>;
  fechamento?: { tabela: TabelaBaixaFechamento; cotistas: CotistaAeronave[]; cotistaId?: string };
  permiteBaixaShare?: boolean;
}

type Anexo = { url: string; nome: string };
type AnexoDespesaItem = DocumentoVinculado & { responsaveis: string[] };
type PreviewAnexoState = {
  status: "carregando" | "pronto" | "erro";
  objectUrl?: string;
  ehImagem?: boolean;
};

type OrigemPagamento = "COTISTA" | "SHARE";
type StatusReembolso = "PENDENTE" | "PAGO";
type Parcela = {
  data: string;
  banco: string;
  forma: string;
  pagador: string;
  origem: OrigemPagamento;
  tipo: "COTISTA" | "HOLDING";
  obs: string;
  valor: string;
  comprovante?: Anexo;
  statusReembolso: StatusReembolso;
  recebimento: { data: string; banco: string; forma: string; comprovante?: Anexo };
};

const FORMAS = {
  PIX: "PIX",
  TRANSFERENCIA: "Transferência",
  BOLETO: "Boleto",
  DINHEIRO: "Dinheiro",
  CARTAO: "Cartão",
};

const ACEITES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

const SELETOR =
  "h-10 w-full min-w-0 rounded-xl border border-[var(--fin-border)] bg-[var(--fin-surface)] px-3 text-[13px] font-medium text-[var(--fin-text)] shadow-2xs transition-colors hover:border-[var(--fin-border-strong)] focus-visible:border-[var(--fin-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fin-accent)]/20 disabled:cursor-not-allowed disabled:opacity-60";

const ROTULO = "block text-[11px] font-semibold uppercase tracking-wider text-[var(--fin-muted)]";
const CAMPOS = "min-w-0 space-y-1.5";
const QUITADOS = [
  "PAGO",
  "PAGO_DIRETAMENTE",
  "REEMBOLSADO",
  "RECEBIDO",
  "CONFIRMADO",
  "LIQUIDADO",
  "CANCELADO",
  "ESTORNO",
];

const PAGADORES = [
  { valor: "COTISTA", titulo: "Cotista", detalhe: "Pagamento direto ao fornecedor" },
  { valor: "SHARE", titulo: "Share Brasil", detalhe: "Pago pela Share com reembolso" },
] satisfies OpcaoBaixa<OrigemPagamento>[];

const SITUACOES_REEMBOLSO = [
  { valor: "PENDENTE", titulo: "Pendente", detalhe: "Aguardando reembolso do cliente" },
  { valor: "PAGO", titulo: "Já recebido", detalhe: "Reembolso já entrou no caixa" },
] satisfies OpcaoBaixa<StatusReembolso>[];

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const valorEmAberto = (r: RateioBaixa) =>
  Math.max(0, Number(r.valor_rateado_centavos) - Number(r.valor_pago_real_centavos || 0));

const pendente = (r: RateioBaixa) =>
  valorEmAberto(r) > 0 && !QUITADOS.includes(String(r.status).toUpperCase());

const dataLegivel = (data: string) => data.slice(0, 10).split("-").reverse().join("/");

const dataValida = (data: string) => {
  const date = new Date(`${data}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === data;
};

const valorInput = (r: RateioBaixa) => (valorEmAberto(r) / 100).toFixed(2).replace(".", ",");

const novaParcela = (r: RateioBaixa): Parcela => ({
  data: hoje(),
  banco: "",
  forma: "PIX",
  pagador: r.cotista_id || r.socio_id || "",
  origem: "COTISTA",
  tipo: "COTISTA",
  obs: "",
  valor: valorInput(r),
  statusReembolso: "PENDENTE",
  recebimento: { data: hoje(), banco: "", forma: "PIX" },
});

const pareceImagemPorNomeOuUrl = (valor?: string | null) =>
  /\.(png|jpe?g|webp|gif|bmp|avif)(?:$|[?#])/i.test(String(valor ?? ""));

function extrairAnexosDaDespesa(
  lancamento: LancamentoEconomico | null,
  cotistas: CotistaAeronave[],
): AnexoDespesaItem[] {
  if (!lancamento) return [];
  const mapa = new Map<string, AnexoDespesaItem>();
  const extra = lancamento as LancamentoEconomico & {
    documentoUrl?: string | null;
    nfUrl?: string | null;
    boletoUrl?: string | null;
    anexos?: DocumentoVinculado[];
  };

  const adicionar = (doc: DocumentoVinculado, responsavel?: string) => {
    const url = String(doc.url ?? "").trim();
    if (!url) return;
    const anterior = mapa.get(url);
    mapa.set(url, {
      ...anterior,
      ...doc,
      url,
      nome: doc.nome || anterior?.nome || "Anexo",
      numero: doc.numero?.trim() || anterior?.numero || null,
      tipo: doc.tipo || anterior?.tipo || null,
      responsaveis: [...new Set([...(anterior?.responsaveis ?? []), ...(responsavel ? [responsavel] : [])])],
    });
  };

  const legados = [
    { nome: "Documento", tipo: "documento", url: lancamento.urlDoc || extra.documentoUrl, numero: lancamento.numeroDoc },
    { nome: "Nota fiscal", tipo: "nota_fiscal", url: lancamento.urlNf || extra.nfUrl, numero: lancamento.numeroNf },
    { nome: "Recibo", tipo: "recibo", url: lancamento.urlRecibo, numero: lancamento.numeroRecibo },
    {
      nome: "Demonstrativo",
      tipo: "demonstrativo",
      url: lancamento.urlDemonstrativo,
      numero: lancamento.numeroDemonstrativo,
    },
    { nome: "Boleto", tipo: "boleto", url: lancamento.urlBoleto || extra.boletoUrl, numero: lancamento.numeroBoleto },
  ];

  for (const item of legados) {
    if (item.url) adicionar({ nome: item.nome, tipo: item.tipo, url: item.url, numero: item.numero });
  }
  for (const doc of lancamento.documentos ?? []) adicionar(doc);
  for (const doc of extra.anexos ?? []) adicionar(doc);

  for (const rateio of lancamento.rateios ?? []) {
    const cotista = rateio.cotistaId
      ? cotistas.find((c) =>
          [c.id, c.cliente_id, c.socio_id, ...(c.cotista_ids ?? [])].includes(rateio.cotistaId ?? null),
        )
      : undefined;
    const responsavel = cotista?.nome || rateio.cotista || undefined;
    for (const doc of rateio.documentos ?? []) adicionar(doc, responsavel);
  }

  return [...mapa.values()];
}

type OpcaoBaixa<T> = { valor: T; titulo: string; detalhe: string };

function OpcoesBaixa<T extends string>({
  nome,
  rotulo,
  opcoes,
  valor,
  onChange,
  disabled,
}: {
  nome: string;
  rotulo: string;
  opcoes: OpcaoBaixa<T>[];
  valor: T;
  onChange: (valor: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className={ROTULO}>{rotulo}</legend>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {opcoes.map((opcao) => {
          const selecionada = valor === opcao.valor;
          return (
            <label
              key={opcao.valor}
              className={cn(
                "group relative flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-all select-none motion-reduce:transition-none",
                selecionada
                  ? "border-[var(--fin-accent)] bg-[var(--fin-accent-soft)] shadow-xs"
                  : "border-[var(--fin-border)] bg-[var(--fin-surface)] shadow-[var(--fin-card-shadow)] hover:border-[var(--fin-border-strong)]",
                disabled && "pointer-events-none opacity-60",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name={nome}
                value={opcao.valor}
                checked={selecionada}
                onChange={() => onChange(opcao.valor)}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                  selecionada
                    ? "border-[var(--fin-accent)] bg-[var(--fin-accent)]"
                    : "border-[var(--fin-border-strong)] bg-[var(--fin-surface)]",
                )}
              >
                {selecionada && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <strong className="block text-[13px] font-semibold text-[var(--fin-text)]">{opcao.titulo}</strong>
                <small className="mt-1 block text-xs leading-relaxed text-[var(--fin-muted)]">{opcao.detalhe}</small>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function CampoForma({ id, valor, onChange }: { id: string; valor: string; onChange: (valor: string) => void }) {
  return (
    <div className={CAMPOS}>
      <Label htmlFor={id} className={ROTULO}>
        Forma de pagamento
      </Label>
      <select id={id} className={SELETOR} value={valor} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(FORMAS).map(([codigo, nome]) => (
          <option key={codigo} value={codigo}>
            {nome}
          </option>
        ))}
      </select>
    </div>
  );
}

function CampoConta({
  id,
  rotulo,
  contas,
  valor,
  onChange,
}: {
  id: string;
  rotulo: string;
  contas: OpcoesLancamento["contas_bancarias"];
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div className={CAMPOS}>
      <Label htmlFor={id} className={ROTULO}>
        {rotulo}
      </Label>
      <select id={id} className={SELETOR} value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">Selecione a conta</option>
        {contas.map((c) => (
          <option key={c.id} value={c.id}>
            {[c.nome || c.banco, c.numero_conta].filter(Boolean).join(" · ")}
          </option>
        ))}
      </select>
    </div>
  );
}

function CampoComprovante({
  rotulo,
  anexo,
  enviando,
  onArquivo,
  onRemover,
}: {
  rotulo: string;
  anexo?: Anexo;
  enviando: boolean;
  onArquivo: (arquivo?: File) => void;
  onRemover: () => void;
}) {
  return (
    <div className={CAMPOS}>
      <p className={ROTULO}>{rotulo}</p>
      {anexo || enviando ? (
        <div className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[var(--fin-border)] bg-[var(--fin-soft)] px-3.5 py-2 text-[13px]">
          {enviando ? (
            <Loader2 size={16} className="shrink-0 animate-spin text-[var(--fin-accent)]" />
          ) : (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--fin-accent-soft)] text-[var(--fin-accent)]">
              <FileText size={15} />
            </div>
          )}
          <span className="min-w-0 flex-1 truncate font-medium text-[var(--fin-text)]">
            {enviando ? "Enviando comprovante…" : anexo?.nome}
          </span>
          {!enviando && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-[var(--fin-muted)] hover:text-[var(--fin-danger)]"
              aria-label={`Remover ${rotulo.toLowerCase()}`}
              onClick={onRemover}
            >
              <X size={15} />
            </Button>
          )}
        </div>
      ) : (
        <label className="group flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[var(--fin-border-strong)] bg-[var(--fin-soft)] px-3.5 py-3 text-[13px] transition-all hover:border-[var(--fin-accent)] hover:bg-[var(--fin-accent-soft)]/50 focus-within:ring-2 focus-within:ring-[var(--fin-accent)]/30">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--fin-accent-border)] bg-[var(--fin-surface)] text-[var(--fin-accent)] shadow-2xs transition-transform group-hover:scale-105">
            <UploadCloud size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block font-semibold text-[var(--fin-text)]">Clique para anexar comprovante</span>
            <small className="block text-xs text-[var(--fin-muted)]">PDF, JPG, PNG ou WebP (máx. 20 MB)</small>
          </div>
          <input
            className="sr-only"
            aria-label={rotulo}
            type="file"
            accept={ACEITES.join(",")}
            onChange={(e) => {
              onArquivo(e.currentTarget.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

export function DarBaixaCotistaDialog({
  lancamento,
  onFechar,
  onConcluido,
  fechamento,
  permiteBaixaShare = false,
}: Props) {
  const formularioId = useId();
  const [contexto, setContexto] = useState<ContextoBaixa | null>(null);
  const [opcoes, setOpcoes] = useState<OpcoesLancamento | null>(null);
  const [parcelas, setParcelas] = useState<Record<string, Parcela>>({});
  const [selecionado, setSelecionado] = useState("");
  const [pagarOutrasPartes, setPagarOutrasPartes] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [upload, setUpload] = useState<"fornecedor" | "reembolso" | null>(null);
  const [atualizacaoPendente, setAtualizacaoPendente] = useState<"cotista" | "share" | null>(null);
  const [previewsAnexos, setPreviewsAnexos] = useState<Record<string, PreviewAnexoState>>({});
  const [anexoAmpliado, setAnexoAmpliado] = useState<{ titulo: string; subtitulo?: string; url: string } | null>(null);

  const trava = useRef(false);
  const tentativas = useRef<Record<string, { chave: string; snapshot?: string }>>({});
  const sessao = useRef(0);

  const tabela = fechamento?.tabela;
  const cotistaPreferido = fechamento?.cotistaId;
  const socioPreferido = fechamento?.cotistas.find((c) => c.id === cotistaPreferido)?.socio_id;
  const lancamentoId = lancamento?.id;
  const podeOferecerShare = permiteBaixaShare && Boolean(lancamento?.baixaShare) && tabela !== "rateio_hold";
  const cotistas = fechamento?.cotistas ?? opcoes?.cotistas ?? [];

  const anexosDespesa = useMemo(
    () => extrairAnexosDaDespesa(lancamento, cotistas),
    [lancamento, cotistas],
  );
  const assinaturaAnexos = anexosDespesa.map((a) => a.url).join("|");

  useEffect(() => {
    setAnexoAmpliado(null);
    if (!lancamentoId || !anexosDespesa.length) {
      setPreviewsAnexos({});
      return;
    }

    const controller = new AbortController();
    const urlsCriadas: string[] = [];

    setPreviewsAnexos(
      Object.fromEntries(anexosDespesa.map((item) => [item.url, { status: "carregando" as const }])),
    );

    anexosDespesa.forEach((item) => {
      carregarDocumentoFinanceiro(item.url, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          const objectUrl = URL.createObjectURL(blob);
          urlsCriadas.push(objectUrl);
          const ehImagem =
            blob.type.startsWith("image/") ||
            (!blob.type && (pareceImagemPorNomeOuUrl(item.nome) || pareceImagemPorNomeOuUrl(item.url)));
          setPreviewsAnexos((prev) => ({
            ...prev,
            [item.url]: { status: "pronto", objectUrl, ehImagem },
          }));
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setPreviewsAnexos((prev) => ({
              ...prev,
              [item.url]: { status: "erro" },
            }));
          }
        });
    });

    return () => {
      controller.abort();
      urlsCriadas.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [lancamentoId, assinaturaAnexos]);

  useEffect(() => {
    const versao = ++sessao.current;
    if (!lancamentoId) return;
    setCarregando(true);
    setUpload(null);
    setErro("");
    setMensagem("");
    setContexto(null);
    setOpcoes(null);
    setAtualizacaoPendente(null);
    setParcelas({});
    setSelecionado("");
    tentativas.current = {};

    const carregar = tabela ? buscarContextoBaixaFechamento(tabela, lancamentoId) : buscarContextoBaixa(lancamentoId);
    const carregarOpcoes =
      !tabela || podeOferecerShare
        ? buscarOpcoesLancamento().catch((erro) => {
            if (!tabela) throw erro;
            return null;
          })
        : null;

    Promise.all([carregar, carregarOpcoes])
      .then(([ctx, opts]) => {
        if (sessao.current !== versao) return;
        const abertos = ctx.rateios.filter(pendente);
        setPagarOutrasPartes(false);
        setContexto(ctx);
        setOpcoes(opts);
        const preferido = abertos.find(
          (r) =>
            (cotistaPreferido && r.cotista_id === cotistaPreferido) || (socioPreferido && r.socio_id === socioPreferido),
        );
        setSelecionado((preferido || abertos[0])?.id || "");
        setParcelas(Object.fromEntries(abertos.map((r) => [r.id, novaParcela(r)])));
      })
      .catch((e) => {
        if (sessao.current === versao) setErro(userFacingMessage(e, "Falha ao carregar a obrigação."));
      })
      .finally(() => {
        if (sessao.current === versao) setCarregando(false);
      });

    return () => {
      ++sessao.current;
    };
  }, [lancamentoId, tabela, cotistaPreferido, socioPreferido, podeOferecerShare]);

  const pendentes = contexto?.rateios.filter(pendente) ?? [];
  const saldoDespesa = pendentes.reduce((total, r) => total + valorEmAberto(r), 0);
  const rateio = pendentes.find((r) => r.id === selecionado);
  const parcela = rateio ? parcelas[rateio.id] : undefined;
  const direto = Boolean(tabela) || contexto?.natureza === "PAGAMENTO_DIRETO";
  const disponivelShare = podeOferecerShare && direto && Boolean(rateio?.cotista_id);
  const pagoPelaShare = disponivelShare && parcela?.origem === "SHARE";
  const ocupado = enviando || Boolean(upload);
  const bloqueado = ocupado || Boolean(atualizacaoPendente);

  const nomeCotista = (r: RateioBaixa) =>
    cotistas.find((c) => c.id === r.cotista_id || ("socio_id" in c && r.socio_id && c.socio_id === r.socio_id))?.nome ||
    r.cotista_nome ||
    lancamento?.rateios?.find((item) => item.id === r.id)?.cotista ||
    "Cotista não identificado";

  const pessoas =
    parcela?.tipo === "HOLDING"
      ? (opcoes?.holdings ?? [])
      : cotistas.filter((c) => !direto || c.aeronave_id === contexto?.lancamento.aeronave_id);

  const contas = (opcoes?.contas_bancarias ?? []).filter((c) => c.ativo !== false && c.ativo !== 0);
  const contasShare = contas.filter((c) => c.tipo_caixa?.toUpperCase() === "SHARE");
  const lancamentoIndividual = (contexto?.rateios.length ?? 0) <= 1 ? lancamento : null;
  const documento =
    rateio?.numero_nf ||
    rateio?.numero_doc ||
    rateio?.numero_recibo ||
    lancamentoIndividual?.numeroNf ||
    lancamentoIndividual?.documentoNumero ||
    lancamentoIndividual?.documento;
  const vencimento = rateio?.data_vencimento || lancamentoIndividual?.prazo;

  const alterar = (dados: Partial<Parcela>) => {
    if (bloqueado) return;
    setParcelas((v) => ({ ...v, [selecionado]: { ...v[selecionado], ...dados } }));
    setErro("");
  };

  const alterarRecebimento = (dados: Partial<Parcela["recebimento"]>) => {
    if (parcela) alterar({ recebimento: { ...parcela.recebimento, ...dados } });
  };

  async function anexar(tipo: "fornecedor" | "reembolso", file?: File) {
    if (!file || !lancamentoId || !parcela || bloqueado) return;
    if (file.size > 20 * 1024 * 1024 || !ACEITES.includes(file.type)) {
      setErro("Use PDF, JPG, PNG ou WebP de até 20 MB.");
      return;
    }
    const versao = sessao.current;
    const rateioId = selecionado;
    setErro("");
    setUpload(tipo);
    try {
      const { url } = await enviarAnexoEnvioPagamento(
        file,
        `baixa-${tipo}-${lancamentoId}-${rateioId}-${crypto.randomUUID()}`,
      );
      if (versao !== sessao.current) return;
      const anexo = { nome: file.name, url };
      setParcelas((v) => {
        const atual = v[rateioId];
        return {
          ...v,
          [rateioId]:
            tipo === "fornecedor"
              ? { ...atual, comprovante: anexo }
              : { ...atual, recebimento: { ...atual.recebimento, comprovante: anexo } },
        };
      });
    } catch (e) {
      if (versao === sessao.current) setErro(userFacingMessage(e, "Falha ao enviar o comprovante."));
    } finally {
      if (versao === sessao.current) setUpload(null);
    }
  }

  async function atualizar(tipo: "share" | "cotista", id: string) {
    if (tipo === "cotista") {
      const ctx = await (tabela ? buscarContextoBaixaFechamento(tabela, id) : buscarContextoBaixa(id));
      const abertos = ctx.rateios.filter(pendente);
      setPagarOutrasPartes(false);
      setContexto(ctx);
      setSelecionado(abertos.find((r) => r.id === selecionado)?.id ?? abertos[0]?.id ?? "");
      setParcelas((anteriores) =>
        Object.fromEntries(
          abertos.map((r) => [r.id, r.id === selecionado ? novaParcela(r) : (anteriores[r.id] ?? novaParcela(r))]),
        ),
      );
    }
    await onConcluido?.();
    setAtualizacaoPendente(null);
    if (tipo === "share") onFechar();
  }

  async function confirmar() {
    if (!lancamentoId || trava.current || upload) return;
    let tipo = atualizacaoPendente;
    if (!tipo && (!rateio || !parcela)) return;
    trava.current = true;
    setEnviando(true);
    setErro("");
    try {
      if (!tipo && rateio && parcela) {
        const valor = pagoPelaShare
          ? valorEmAberto(rateio)
          : /^\d+([,.]\d{1,2})?$/.test(parcela.valor.trim())
            ? Math.round(Number(parcela.valor.replace(",", ".")) * 100)
            : NaN;
        if (!dataValida(parcela.data)) throw new UserFacingError("Informe uma data de pagamento válida.");
        if (
          !Number.isSafeInteger(valor) ||
          valor <= 0 ||
          valor > (pagarOutrasPartes && !pagoPelaShare ? saldoDespesa : valorEmAberto(rateio))
        ) {
          throw new UserFacingError("Confira o valor do pagamento para o cotista selecionado.");
        }
        const tentativa = (tentativas.current[rateio.id] ??= { chave: crypto.randomUUID() });
        const dados = {
          idempotency_key: tentativa.chave,
          valor_centavos: valor,
          data_pagamento: parcela.data,
          forma_pagamento: parcela.forma,
          observacoes: parcela.obs,
          comprovante_url: parcela.comprovante?.url,
        };
        const salvar = (pagamento: BaixaFornecedorShare | PagamentoConciliado) => {
          const snapshot = JSON.stringify(pagamento);
          if (tentativa.snapshot && tentativa.snapshot !== snapshot) {
            throw new UserFacingError("Reabra a baixa para conferir os dados antes de enviar uma nova tentativa.");
          }
          tentativa.snapshot = snapshot;
        };
        if (pagoPelaShare) {
          const recebido = parcela.statusReembolso === "PAGO" ? parcela.recebimento : null;
          if (!contasShare.some((c) => c.id === parcela.banco)) {
            throw new UserFacingError("Selecione a conta da Share usada para pagar o fornecedor.");
          }
          if (recebido && (!dataValida(recebido.data) || !contasShare.some((c) => c.id === recebido.banco))) {
            throw new UserFacingError("Informe a data e a conta em que a Share recebeu o reembolso.");
          }
          const pagamento: BaixaFornecedorShare = {
            ...dados,
            rateio_id: rateio.id,
            conta_bancaria_id: parcela.banco,
            status_reembolso: parcela.statusReembolso,
            ...(recebido && {
              data_recebimento: recebido.data,
              conta_recebimento_id: recebido.banco,
              forma_recebimento: recebido.forma,
              comprovante_recebimento_url: recebido.comprovante?.url,
            }),
          };
          salvar(pagamento);
          await confirmarBaixaFornecedorShare(lancamentoId, pagamento);
          tipo = "share";
        } else {
          if (!pessoas.some((p) => p.id === parcela.pagador)) throw new UserFacingError("Selecione quem pagou.");
          if (!direto && !contas.some((c) => c.id === parcela.banco)) {
            throw new UserFacingError("Selecione a conta que recebeu o pagamento.");
          }
          const pagamento: PagamentoConciliado = {
            ...dados,
            tipo_pagador: parcela.tipo,
            ...(parcela.tipo === "COTISTA"
              ? { pagador_cotista_id: parcela.pagador }
              : { pagador_holding_id: parcela.pagador }),
            conta_bancaria_id: direto ? null : parcela.banco,
            rateios: (() => {
              let restante = valor;
              return (pagarOutrasPartes ? [rateio, ...pendentes.filter((r) => r.id !== rateio.id)] : [rateio]).flatMap(
                (r) => {
                  const parte = Math.min(restante, valorEmAberto(r));
                  restante -= parte;
                  return parte > 0 ? [{ rateio_id: r.id, valor_centavos: parte }] : [];
                },
              );
            })(),
          };
          salvar(pagamento);
          if (tabela) await confirmarBaixaFechamento(tabela, lancamentoId, pagamento);
          else await confirmarBaixaConciliada(lancamentoId, pagamento);
          tipo = "cotista";
        }
        delete tentativas.current[rateio.id];
        setAtualizacaoPendente(tipo);
        setMensagem(
          tipo === "share"
            ? "Pagamento ao fornecedor registrado."
            : `Pagamento de ${pessoas.find((p) => p.id === parcela.pagador)?.nome || nomeCotista(rateio)} registrado.`,
        );
        avisarAtualizacaoFinanceiro();
      }
      if (tipo) await atualizar(tipo, lancamentoId);
    } catch (e) {
      if (!tipo && rateio && e instanceof UserFacingError && [400, 422].includes(e.status ?? 0)) {
        delete tentativas.current[rateio.id];
      }
      const orientacao =
        errorCode(e) === "categoria_share_vinculada_nao_encontrada"
          ? "Vincule a categoria desta despesa a uma categoria da Share para registrar o reembolso."
          : userFacingMessage(e, "Falha ao registrar o pagamento.");
      setErro(tipo ? "Pagamento salvo. Atualize os lançamentos para ver a situação atual." : orientacao);
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  const alternarOutrasPartes = () => {
    if (bloqueado || !rateio) return;
    const proximo = !pagarOutrasPartes;
    setPagarOutrasPartes(proximo);
    alterar({
      valor: (proximo ? saldoDespesa / 100 : valorEmAberto(rateio) / 100).toFixed(2).replace(".", ","),
    });
  };

  return (
    <>
      <Dialog
        open={Boolean(lancamento)}
        onOpenChange={(aberto) => {
          if (!aberto && !ocupado) onFechar();
        }}
      >
        <DialogContent
          className="despesas-theme flex max-h-[92dvh] w-[min(46rem,calc(100vw-1.5rem))] max-w-[46rem] flex-col gap-0 overflow-hidden rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-canvas)] p-0 text-[var(--fin-text)] shadow-2xl"
          onEscapeKeyDown={(e) => {
            if (ocupado) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (ocupado) e.preventDefault();
          }}
        >
          {/* Cabeçalho elevado */}
          <DialogHeader className="shrink-0 border-b border-[var(--fin-border)] bg-[var(--fin-surface)] px-4 py-3.5 text-left sm:px-6 sm:py-4">
            <div className="flex items-center gap-3.5 pr-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--fin-accent-border)] bg-gradient-to-br from-blue-500/15 to-sky-400/20 text-[var(--fin-accent)] shadow-2xs">
                <Receipt size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-base font-bold tracking-tight text-[var(--fin-text)] sm:text-lg">
                  {contexto?.natureza === "RECEBIMENTO_SHARE" ? "Registrar recebimento" : "Dar baixa na despesa"}
                </DialogTitle>
                <DialogDescription className="mt-0.5 line-clamp-2 text-xs font-medium text-[var(--fin-muted)]">
                  {lancamento?.descricao || contexto?.lancamento.descricao || "Despesa do cotista"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Corpo rolável sobre canvas estruturado */}
          <form
            id={formularioId}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
            onSubmit={(event) => {
              event.preventDefault();
              void confirmar();
            }}
          >
            {carregando && (
              <div
                role="status"
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] py-10 text-[13px] font-medium text-[var(--fin-muted)] shadow-[var(--fin-card-shadow)]"
              >
                <Loader2 size={18} className="animate-spin text-[var(--fin-accent)]" />
                <span>Carregando dados da obrigação…</span>
              </div>
            )}

            {contexto &&
              !carregando &&
              (pendentes.length ? (
                <>
                  {/* Card de Resumo do Cotista e Saldo */}
                  <section className="rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-4 shadow-[var(--fin-card-shadow)] sm:p-5">
                    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {pendentes.length > 1 ? (
                          <>
                            <Label htmlFor="baixa-cotista" className={ROTULO}>
                              Cotista com pagamento pendente ({pendentes.length})
                            </Label>
                            <select
                              id="baixa-cotista"
                              className={SELETOR}
                              value={selecionado}
                              disabled={bloqueado}
                              onChange={(e) => {
                                setPagarOutrasPartes(false);
                                setSelecionado(e.target.value);
                                setErro("");
                                setMensagem("");
                              }}
                            >
                              {pendentes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {nomeCotista(r)} ({formatarCentavos(valorEmAberto(r))})
                                </option>
                              ))}
                            </select>
                          </>
                        ) : (
                          rateio && (
                            <div>
                              <span className={ROTULO}>Cotista com pagamento pendente</span>
                              <h3 className="mt-1 break-words text-base font-bold tracking-tight text-[var(--fin-text)]">
                                {nomeCotista(rateio)}
                              </h3>
                            </div>
                          )
                        )}
                      </div>

                      {rateio && (
                        <div className="shrink-0 rounded-2xl border border-[var(--fin-success-border)] bg-[var(--fin-success-soft)] px-4 py-2.5 text-[var(--fin-success)] sm:text-right">
                          <span className="block text-[10px] font-bold uppercase tracking-wider">
                            {pagarOutrasPartes && !pagoPelaShare ? "Saldo total despesa" : "Em aberto"}
                          </span>
                          <strong className="mt-0.5 block text-lg font-extrabold tabular-nums">
                            {formatarCentavos(
                              pagarOutrasPartes && !pagoPelaShare ? saldoDespesa : valorEmAberto(rateio),
                            )}
                          </strong>
                        </div>
                      )}
                    </div>

                    {(lancamento?.fornecedor || documento || vencimento) && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--fin-border)] pt-3.5 text-xs">
                        {lancamento?.fornecedor && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fin-border)] bg-[var(--fin-soft)] px-2.5 py-1.5 font-medium text-[var(--fin-text)]">
                            <Building2 size={13} className="shrink-0 text-[var(--fin-accent)]" />
                            <span>{lancamento.fornecedor}</span>
                          </span>
                        )}
                        {documento && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fin-border)] bg-[var(--fin-soft)] px-2.5 py-1.5 font-medium text-[var(--fin-muted)]">
                            <Hash size={13} className="shrink-0 text-[var(--fin-accent)]" />
                            <span>Doc. {documento}</span>
                          </span>
                        )}
                        {vencimento && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fin-border)] bg-[var(--fin-soft)] px-2.5 py-1.5 font-medium text-[var(--fin-muted)]">
                            <Calendar size={13} className="shrink-0 text-[var(--fin-accent)]" />
                            <span>Venc. {dataLegivel(vencimento)}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Card de Anexos da Despesa (Preview de imagem + documentos vinculados) */}
                  {anexosDespesa.length > 0 && (
                    <section className="rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-4 shadow-[var(--fin-card-shadow)] sm:p-5">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--fin-accent-soft)] text-[var(--fin-accent)]">
                            <Paperclip size={13} />
                          </div>
                          <span className={ROTULO}>
                            Anexos do lançamento ({anexosDespesa.length})
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[var(--fin-muted)]">
                          Clique na imagem para ampliar
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {anexosDespesa.map((item) => {
                          const preview = previewsAnexos[item.url];
                          const tituloAnexo = [item.nome, item.numero].filter(Boolean).join(" · ");
                          const subtituloAnexo = item.responsaveis.length
                            ? item.responsaveis.join(", ")
                            : undefined;

                          return (
                            <div
                              key={item.url}
                              className="group overflow-hidden rounded-xl border border-[var(--fin-border)] bg-[var(--fin-soft)] transition-all hover:border-[var(--fin-accent-border)]"
                            >
                              {preview?.status === "carregando" && (
                                <div className="flex h-36 items-center justify-center gap-2 text-xs font-medium text-[var(--fin-muted)]">
                                  <Loader2 size={16} className="animate-spin text-[var(--fin-accent)]" />
                                  <span>Carregando anexo…</span>
                                </div>
                              )}

                              {preview?.status === "pronto" && preview.ehImagem && preview.objectUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAnexoAmpliado({
                                      titulo: tituloAnexo,
                                      subtitulo: subtituloAnexo,
                                      url: preview.objectUrl!,
                                    })
                                  }
                                  className="relative block h-40 w-full cursor-zoom-in overflow-hidden bg-slate-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fin-accent)]"
                                >
                                  <img
                                    src={preview.objectUrl}
                                    alt={tituloAnexo}
                                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                  />
                                  <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                                    <Maximize2 size={12} />
                                    Ampliar
                                  </span>
                                </button>
                              )}

                              {preview?.status === "pronto" && !preview.ehImagem && preview.objectUrl && (
                                <a
                                  href={preview.objectUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex h-28 items-center justify-center gap-2.5 px-4 text-xs font-semibold text-[var(--fin-accent)] transition-colors hover:bg-[var(--fin-accent-soft)]/60"
                                >
                                  <FileText size={20} />
                                  <span>Abrir documento (PDF / Arquivo)</span>
                                  <ExternalLink size={14} />
                                </a>
                              )}

                              {preview?.status === "erro" && (
                                <div className="flex h-24 items-center justify-center gap-2 px-3 text-center text-xs text-[var(--fin-muted)]">
                                  <ImageIcon size={15} className="shrink-0 opacity-70" />
                                  <span>Não foi possível carregar a pré-visualização.</span>
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-2 border-t border-[var(--fin-border)] bg-[var(--fin-surface)] px-3 py-2">
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-[var(--fin-text)]">{tituloAnexo}</p>
                                  {subtituloAnexo && (
                                    <p className="truncate text-[11px] text-[var(--fin-muted)]">{subtituloAnexo}</p>
                                  )}
                                </div>
                                {preview?.status === "pronto" && preview.objectUrl && (
                                  <a
                                    href={preview.objectUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Abrir em nova aba"
                                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--fin-border)] bg-[var(--fin-soft)] text-[var(--fin-muted)] transition-colors hover:border-[var(--fin-accent)] hover:text-[var(--fin-accent)]"
                                  >
                                    <ExternalLink size={13} />
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Origem do Pagamento (Cotista vs Share) */}
                  {disponivelShare && parcela && (
                    <OpcoesBaixa
                      nome={`${formularioId}-pagador`}
                      rotulo="Quem pagou o fornecedor?"
                      opcoes={PAGADORES}
                      valor={parcela.origem}
                      disabled={bloqueado}
                      onChange={(origem) => alterar({ origem, banco: "", comprovante: undefined })}
                    />
                  )}

                  {/* Seção Dados do Pagamento */}
                  {rateio && parcela && (
                    <fieldset
                      disabled={bloqueado}
                      className="min-w-0 space-y-4 rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-4 shadow-[var(--fin-card-shadow)] sm:p-5"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--fin-border)] pb-3">
                        <legend className="text-sm font-bold tracking-tight text-[var(--fin-text)]">
                          {pagoPelaShare ? "Pagamento ao fornecedor" : "Dados do pagamento"}
                        </legend>
                        <span className="rounded-full border border-[var(--fin-accent-border)] bg-[var(--fin-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fin-accent)]">
                          {pagoPelaShare ? "Via Share Brasil" : "Quitação"}
                        </span>
                      </div>

                      {!pagoPelaShare && pendentes.length > 1 && (
                        <div
                          onClick={alternarOutrasPartes}
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-3.5 transition-all select-none",
                            pagarOutrasPartes
                              ? "border-[var(--fin-accent)] bg-[var(--fin-accent-soft)]"
                              : "border-[var(--fin-border)] bg-[var(--fin-soft)] hover:border-[var(--fin-border-strong)]",
                            bloqueado && "pointer-events-none opacity-60",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-[var(--fin-text)]">
                              Quitar também a parte de outros cotistas
                            </span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-[var(--fin-muted)]">
                              Permite pagar o saldo total ({formatarCentavos(saldoDespesa)}). O rateio é mantido e o
                              excedente gera crédito no balanço deste pagador.
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={pagarOutrasPartes}
                            aria-label="Quitar também a parte de outros cotistas"
                            onClick={(e) => {
                              e.stopPropagation();
                              alternarOutrasPartes();
                            }}
                            className={cn(
                              "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fin-accent)]",
                              pagarOutrasPartes ? "bg-[var(--fin-accent)]" : "bg-[var(--fin-border-strong)]",
                            )}
                          >
                            <span
                              className={cn(
                                "pointer-events-none block h-4 w-4 rounded-full bg-white shadow-xs transition-transform",
                                pagarOutrasPartes ? "translate-x-4" : "translate-x-0",
                              )}
                            />
                          </button>
                        </div>
                      )}

                      {/* Grade Responsiva dos Campos */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {!direto && (
                          <div className={CAMPOS}>
                            <Label htmlFor="baixa-tipo" className={ROTULO}>
                              Tipo de pagador
                            </Label>
                            <select
                              id="baixa-tipo"
                              className={SELETOR}
                              value={parcela.tipo}
                              onChange={(e) =>
                                alterar({ tipo: e.target.value === "HOLDING" ? "HOLDING" : "COTISTA", pagador: "" })
                              }
                            >
                              <option value="COTISTA">Cotista</option>
                              <option value="HOLDING">Holding</option>
                            </select>
                          </div>
                        )}

                        {!pagoPelaShare && (
                          <div className={cn(CAMPOS, direto && "sm:col-span-2")}>
                            <Label htmlFor="baixa-pagador" className={ROTULO}>
                              {direto ? "Cotista pagador" : "Quem pagou"}
                            </Label>
                            <select
                              id="baixa-pagador"
                              className={SELETOR}
                              value={pessoas.some((p) => p.id === parcela.pagador) ? parcela.pagador : ""}
                              onChange={(e) => alterar({ pagador: e.target.value })}
                            >
                              <option value="">Selecione o pagador</option>
                              {pessoas.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.nome}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <DataLancamentoField
                          id="baixa-data"
                          label="DATA DO PAGAMENTO"
                          value={parcela.data}
                          onChange={(data) => alterar({ data })}
                          disabled={bloqueado}
                          inputClassName={`${SELETOR} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                        />

                        <CampoForma id="baixa-forma" valor={parcela.forma} onChange={(forma) => alterar({ forma })} />

                        <div className={CAMPOS}>
                          <Label htmlFor="baixa-valor" className={ROTULO}>
                            {pagoPelaShare ? "Valor ao fornecedor" : "Valor do pagamento"}
                          </Label>
                          <div className="relative">
                            {!pagoPelaShare && (
                              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-semibold text-[var(--fin-muted)]">
                                R$
                              </span>
                            )}
                            <Input
                              id="baixa-valor"
                              inputMode="decimal"
                              className={cn(
                                "h-10 rounded-xl border-[var(--fin-border)] bg-[var(--fin-surface)] text-[13px] font-semibold text-[var(--fin-text)] tabular-nums shadow-2xs hover:border-[var(--fin-border-strong)]",
                                !pagoPelaShare && "pl-9",
                                pagoPelaShare && "bg-[var(--fin-soft)]",
                              )}
                              readOnly={pagoPelaShare}
                              value={pagoPelaShare ? formatarCentavos(valorEmAberto(rateio)) : parcela.valor}
                              onChange={(e) => alterar({ valor: e.target.value })}
                            />
                          </div>
                        </div>

                        {(pagoPelaShare || !direto) && (
                          <CampoConta
                            id="baixa-banco"
                            rotulo={
                              pagoPelaShare ? "Conta da Share usada no pagamento" : "Conta que recebeu o pagamento"
                            }
                            contas={pagoPelaShare ? contasShare : contas}
                            valor={parcela.banco}
                            onChange={(banco) => alterar({ banco })}
                          />
                        )}
                      </div>

                      {pagoPelaShare && !contasShare.length && (
                        <p
                          role="status"
                          className="rounded-xl border border-[var(--fin-warning-border)] bg-[var(--fin-warning-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--fin-warning)]"
                        >
                          {opcoes
                            ? "Cadastre uma conta bancária ativa da Share para registrar esta baixa."
                            : "As contas da Share não puderam ser carregadas. Reabra a baixa para tentar novamente."}
                        </p>
                      )}

                      <CampoComprovante
                        rotulo="Comprovante do pagamento"
                        anexo={parcela.comprovante}
                        enviando={upload === "fornecedor"}
                        onArquivo={(f) => void anexar("fornecedor", f)}
                        onRemover={() => alterar({ comprovante: undefined })}
                      />

                      <div className={CAMPOS}>
                        <Label htmlFor="baixa-obs" className={ROTULO}>
                          Observações
                        </Label>
                        <Textarea
                          id="baixa-obs"
                          rows={2}
                          placeholder="Informações adicionais sobre esta baixa (opcional)…"
                          className="min-h-0 resize-y rounded-xl border-[var(--fin-border)] bg-[var(--fin-surface)] text-[13px] text-[var(--fin-text)] shadow-2xs hover:border-[var(--fin-border-strong)]"
                          value={parcela.obs}
                          onChange={(e) => alterar({ obs: e.target.value })}
                        />
                      </div>
                    </fieldset>
                  )}

                  {/* Seção Reembolso Share */}
                  {pagoPelaShare && parcela && (
                    <fieldset
                      disabled={bloqueado}
                      className="min-w-0 space-y-4 rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-4 shadow-[var(--fin-card-shadow)] sm:p-5"
                    >
                      <div className="border-b border-[var(--fin-border)] pb-3">
                        <legend className="text-sm font-bold tracking-tight text-[var(--fin-text)]">
                          Reembolso do cliente à Share
                        </legend>
                      </div>

                      <OpcoesBaixa
                        nome={`${formularioId}-reembolso`}
                        rotulo="Situação do reembolso"
                        opcoes={SITUACOES_REEMBOLSO}
                        valor={parcela.statusReembolso}
                        onChange={(statusReembolso) => alterar({ statusReembolso })}
                      />

                      {parcela.statusReembolso === "PAGO" ? (
                        <>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <DataLancamentoField
                              id="baixa-recebimento"
                              label="DATA DE RECEBIMENTO"
                              value={parcela.recebimento.data}
                              onChange={(data) => alterarRecebimento({ data })}
                              disabled={bloqueado}
                              inputClassName={`${SELETOR} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                            />
                            <CampoForma
                              id="baixa-reembolso-forma"
                              valor={parcela.recebimento.forma}
                              onChange={(forma) => alterarRecebimento({ forma })}
                            />
                            <div className="sm:col-span-2">
                              <CampoConta
                                id="baixa-reembolso-banco"
                                rotulo="Conta da Share que recebeu o reembolso"
                                contas={contasShare}
                                valor={parcela.recebimento.banco}
                                onChange={(banco) => alterarRecebimento({ banco })}
                              />
                            </div>
                          </div>

                          <CampoComprovante
                            rotulo="Comprovante do reembolso"
                            anexo={parcela.recebimento.comprovante}
                            enviando={upload === "reembolso"}
                            onArquivo={(f) => void anexar("reembolso", f)}
                            onRemover={() => alterarRecebimento({ comprovante: undefined })}
                          />
                        </>
                      ) : (
                        <p className="rounded-xl border border-[var(--fin-border)] bg-[var(--fin-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--fin-muted)]">
                          A Share registra a saída ao fornecedor e mantém o reembolso em aberto a receber do cliente.
                        </p>
                      )}
                    </fieldset>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] px-4 py-8 text-center text-[13px] font-medium text-[var(--fin-muted)] shadow-[var(--fin-card-shadow)]">
                  Nenhum cotista com pagamento pendente para este lançamento.
                </div>
              ))}

            {mensagem && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-[var(--fin-success-border)] bg-[var(--fin-success-soft)] px-4 py-3 text-xs font-medium text-[var(--fin-success)]"
              >
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                <span>{mensagem}</span>
              </div>
            )}

            {erro && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[var(--fin-danger-border)] bg-[var(--fin-danger-soft)] px-4 py-3 text-xs font-medium text-[var(--fin-danger)]"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{erro}</span>
              </div>
            )}
          </form>

          {/* Rodapé elevado com destaque azul-cobalto no botão principal */}
          <DialogFooter className="shrink-0 flex-row items-center justify-end gap-2.5 border-t border-[var(--fin-border)] bg-[var(--fin-surface)] px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:px-6">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl border-[var(--fin-border)] bg-[var(--fin-soft)] font-semibold text-[var(--fin-text)] hover:border-[var(--fin-border-strong)] hover:bg-[var(--fin-canvas)]"
              disabled={ocupado}
              onClick={onFechar}
            >
              Fechar
            </Button>
            {(parcela || atualizacaoPendente) && (
              <Button
                type="submit"
                form={formularioId}
                className="flex-1 gap-2 rounded-xl bg-[var(--fin-accent)] font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-[var(--fin-accent-hover)] sm:flex-initial"
                disabled={carregando || ocupado || (!atualizacaoPendente && pagoPelaShare && !contasShare.length)}
              >
                {enviando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {atualizacaoPendente ? "Atualizar lançamentos" : "Confirmar baixa"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lightbox para inspecionar a imagem anexada em alta definição */}
      <Dialog open={Boolean(anexoAmpliado)} onOpenChange={(aberto) => !aberto && setAnexoAmpliado(null)}>
        <DialogContent className="despesas-theme max-h-[94dvh] w-[min(64rem,calc(100vw-1.5rem))] max-w-[64rem] overflow-hidden rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-0 text-[var(--fin-text)] shadow-2xl">
          <DialogHeader className="border-b border-[var(--fin-border)] bg-[var(--fin-surface)] px-5 py-3.5 text-left">
            <DialogTitle className="pr-8 text-sm font-bold text-[var(--fin-text)]">
              {anexoAmpliado?.titulo}
            </DialogTitle>
            {anexoAmpliado?.subtitulo && (
              <DialogDescription className="text-xs text-[var(--fin-muted)]">
                {anexoAmpliado.subtitulo}
              </DialogDescription>
            )}
          </DialogHeader>
          {anexoAmpliado && (
            <div className="flex max-h-[80dvh] items-center justify-center overflow-auto bg-[var(--fin-canvas)] p-4">
              <img
                src={anexoAmpliado.url}
                alt={anexoAmpliado.titulo}
                className="max-h-[74dvh] w-auto rounded-xl border border-[var(--fin-border)] bg-white object-contain shadow-lg"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
