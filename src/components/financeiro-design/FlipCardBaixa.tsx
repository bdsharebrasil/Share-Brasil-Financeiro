import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  FileUp,
  Paperclip,
  Plane,
  Plus,
  RotateCw,
  Store,
  Trash2,
  Landmark,
  Pencil,
  Check,
} from "lucide-react";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";

export type FlipCotista = {
  id: string;
  nome: string;
  percentual: number;
  valorCentavos: number;
  pagoPor?: string | null;
  dataPagamento?: string | null;
  comprovanteUrl?: string | null;
};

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
  dataEmissao?: string | null;
  dataVencimento?: string | null;
  dataPagamento?: string | null;
  aeronave?: string | null;
  aeronaveMatricula?: string | null;
  direcionadaPara?: string | null;
  cotistaNome?: string | null;
  fornecedor?: string | null;
  categoriaNome?: string | null;
  subcategoria?: string | null;
  periodicidade?: string | null;
  tipoRateio?: string | null;
  anexos?: FlipAnexo[];
  rateios?: FlipCotista[];
  tipoCaixa?: string | null; // Ex: "holding", "reembolso", "share", "direto"
  bancoPagamento?: string | null;
  contaBancariaId?: string | null;
  formaPagamento?: string | null;
  comprovantePagamentoUrl?: string | null;
  observacoes?: string | null;
};

export type FlipBaixaForm = {
  descricao: string;
  direcionadaPara: string;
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
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovanteUrl?: string;
  observacoes?: string;
  rateios: FlipCotista[];
};

interface FlipCardBaixaProps {
  conta: FlipConta;
  onSalvar: (dados: FlipBaixaForm) => Promise<void>;
  onComprovante?: (arquivo: File) => Promise<string | undefined>;
  contasBancarias?: Array<{
    id: string;
    banco?: string | null;
    numero_conta?: string | null;
    nome?: string | null;
  }>;
  /** Lista opcional de cotistas cadastrados para ajudar na criação de rateio ausente */
  cotistasDisponiveis?: Array<{ id: string; nome: string }>;
  disabled?: boolean;
  tituloBotao?: string;
}

const hoje = () => new Date().toISOString().slice(0, 10);
const formatarDataInput = (v?: string | null) => (v ? v.slice(0, 10) : "");
const formatarDataBR = (v?: string | null) => {
  if (!v) return "Não informada";
  const iso = v.slice(0, 10);
  const [ano, mes, dia] = iso.split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso;
};
const moeda = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const calcularCentavos = (conta: FlipConta) =>
  Number.isFinite(conta.valorCentavos)
    ? Number(conta.valorCentavos)
    : Math.round(Number(conta.valor || 0) * 100);

const pareceId = (valor?: string | null) => {
  if (!valor) return true;
  // Evita exibir UUID ou ID numérico puro como matrícula da aeronave
  return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(valor.trim()) || /^\d+$/.test(valor.trim());
};

function cliqueInterativo(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("input, textarea, select, button, a, label, [role=button]"))
  );
}

export function FlipCardBaixa({
  conta,
  onSalvar,
  onComprovante,
  contasBancarias = [],
  cotistasDisponiveis = [],
  disabled = false,
  tituloBotao = "Confirmar baixa",
}: FlipCardBaixaProps) {
  const totalInicial = calcularCentavos(conta);
  const [verso, setVerso] = useState(false);
  const [editandoFrente, setEditandoFrente] = useState(false);

  // Estados editáveis da Frente
  const [descricao, setDescricao] = useState(conta.descricao || "");
  const [direcionadaPara, setDirecionadaPara] = useState(
    conta.direcionadaPara || conta.cotistaNome || ""
  );
  const [dataEmissao, setDataEmissao] = useState(formatarDataInput(conta.dataEmissao));
  const [dataVencimento, setDataVencimento] = useState(formatarDataInput(conta.dataVencimento));
  const [aeronaveMatricula, setAeronaveMatricula] = useState(() => {
    if (conta.aeronaveMatricula) return conta.aeronaveMatricula;
    if (conta.aeronave && !pareceId(conta.aeronave)) return conta.aeronave;
    return "";
  });
  const [fornecedor, setFornecedor] = useState(conta.fornecedor || "");
  const [categoriaNome, setCategoriaNome] = useState(conta.categoriaNome || "");
  const [subcategoria, setSubcategoria] = useState(conta.subcategoria || "");
  const [periodicidade, setPeriodicidade] = useState(conta.periodicidade || "");
  const [tipoRateio, setTipoRateio] = useState(conta.tipoRateio || "");

  // Estados editáveis do Verso
  const [dataPagamento, setDataPagamento] = useState(
    formatarDataInput(conta.dataPagamento) || hoje()
  );
  const [valor, setValor] = useState((totalInicial / 100).toFixed(2).replace(".", ","));
  const [bancoPagamento, setBancoPagamento] = useState(conta.bancoPagamento || "");
  const [contaBancariaId, setContaBancariaId] = useState(conta.contaBancariaId || "");
  const [formaPagamento, setFormaPagamento] = useState(conta.formaPagamento || "PIX");
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl || "");
  const [observacoes, setObservacoes] = useState(conta.observacoes || "");
  const [rateios, setRateios] = useState<FlipCotista[]>(() =>
    (conta.rateios || []).map((r) => ({
      ...r,
      dataPagamento: formatarDataInput(r.dataPagamento) || formatarDataInput(conta.dataPagamento) || "",
    }))
  );

  // Identificação de Holding e Reembolso Share
  const tipoCaixaNorm = (conta.tipoCaixa || "").toLowerCase();
  const ehHolding = tipoCaixaNorm.includes("holding");
  const ehReembolsoShare =
    tipoCaixaNorm.includes("reembolso") || tipoCaixaNorm.includes("share");
  const exigirDadosBancarios = ehHolding || ehReembolsoShare;

  const valorCentavos = /^\d+(?:[.,]\d{1,2})?$/.test(valor.trim())
    ? Math.round(Number(valor.replace(",", ".")) * 100)
    : 0;

  const somaPercentual = useMemo(
    () => rateios.reduce((s, r) => s + Number(r.percentual || 0), 0),
    [rateios]
  );
  const somaRateio = useMemo(
    () => rateios.reduce((s, r) => s + Number(r.valorCentavos || 0), 0),
    [rateios]
  );

  const virar = () => setVerso((atual) => !atual);
  const aoClicarCard = (event: React.MouseEvent) => {
    if (!cliqueInterativo(event.target)) virar();
  };

  // Edição individual de cada cotista no rateio
  const atualizarCampoRateio = (
    id: string,
    campo: keyof FlipCotista,
    novoValor: string | number | null
  ) => {
    setRateios((lista) =>
      lista.map((item) => {
        if (item.id !== id) return item;
        return { ...item, [campo]: novoValor };
      })
    );
  };

  const alterarPercentual = (id: string, texto: string) => {
    const pct = Number(texto.replace(",", ".")) || 0;
    const novoValorCentavos = Math.round((valorCentavos * pct) / 100);
    setRateios((lista) =>
      lista.map((item) =>
        item.id === id
          ? { ...item, percentual: pct, valorCentavos: novoValorCentavos }
          : item
      )
    );
  };

  const alterarValorRateio = (id: string, texto: string) => {
    const centavos = Math.round((Number(texto.replace(",", ".")) || 0) * 100);
    const pct = valorCentavos > 0 ? Number(((centavos / valorCentavos) * 100).toFixed(2)) : 0;
    setRateios((lista) =>
      lista.map((item) =>
        item.id === id
          ? { ...item, valorCentavos: centavos, percentual: pct }
          : item
      )
    );
  };

  // Define 100% para um cotista e zera automaticamente os demais
  const definirCemPorCento = (idAlvo: string) => {
    setRateios((lista) =>
      lista.map((item) =>
        item.id === idAlvo
          ? { ...item, percentual: 100, valorCentavos: valorCentavos }
          : { ...item, percentual: 0, valorCentavos: 0, pagoPor: "", dataPagamento: "" }
      )
    );
    setTipoRateio("100% Individual");
  };

  // Cria novo rateio na hora da baixa (para despesas antigas sem rateio vinculado)
  const adicionarCotistaRateio = () => {
    const novoId = `novo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const restantePct = Math.max(0, Number((100 - somaPercentual).toFixed(2)));
    const restanteCentavos = Math.max(0, valorCentavos - somaRateio);

    setRateios((lista) => [
      ...lista,
      {
        id: novoId,
        nome: "",
        percentual: lista.length === 0 ? 100 : restantePct,
        valorCentavos: lista.length === 0 ? valorCentavos : restanteCentavos,
        pagoPor: "",
        dataPagamento: dataPagamento || hoje(),
        comprovanteUrl: null,
      },
    ]);
  };

  const removerCotistaRateio = (id: string) => {
    setRateios((lista) => lista.filter((item) => item.id !== id));
  };

  const uploadComprovanteIndividual = (id: string, file: File | null) => {
    if (!file || !onComprovante) return;
    void onComprovante(file).then((url) => {
      if (url) atualizarCampoRateio(id, "comprovanteUrl", url);
    });
  };

  const salvar = async () => {
    await onSalvar({
      descricao,
      direcionadaPara,
      dataEmissao,
      dataVencimento,
      aeronaveMatricula,
      fornecedor,
      categoriaNome,
      subcategoria,
      periodicidade,
      tipoRateio,
      dataPagamento,
      valorEfetivoBaixaCentavos: valorCentavos,
      bancoPagamento,
      contaBancariaId,
      formaPagamento,
      comprovanteUrl: comprovanteUrl || undefined,
      observacoes: observacoes || undefined,
      rateios,
    });
  };

  const bloqueadoParaSalvar =
    disabled ||
    valorCentavos <= 0 ||
    (exigirDadosBancarios && contasBancarias.length > 0 && !contaBancariaId);

  return (
    <section
      className="w-full [perspective:1600px]"
      aria-label="Cartão de baixa de pagamento"
    >
      <div
        className={`relative min-h-[650px] w-full transition-transform duration-700 [transform-style:preserve-3d] ${
          verso ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        {/* ================= FRENTE DO CARTÃO: DADOS DA DESPESA ================= */}
        <article
          className="absolute inset-0 flex cursor-pointer flex-col overflow-y-auto rounded-[28px] border border-white/25 bg-[radial-gradient(circle_at_15%_0%,rgba(255,255,255,.22),transparent_36%),linear-gradient(135deg,#4f5256_0%,#2b2d30_55%,#141517_100%)] p-6 text-white shadow-[0_24px_55px_rgba(0,0,0,.35)] [backface-visibility:hidden] sm:p-7"
          onClick={aoClicarCard}
          tabIndex={0}
          role="button"
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              virar();
            }
          }}
        >
          {/* Cabeçalho */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-amber-300">
                {ehHolding
                  ? "Despesa da Holding"
                  : ehReembolsoShare
                    ? "Reembolso Share"
                    : "Pagamento Direto"}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-[1.75rem]">
                Dados da despesa
              </h2>
              <p className="mt-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-white/70">
                <Store size={14} className="shrink-0" />
                <span className="truncate">
                  {rotuloFinanceiro(fornecedor || "Fornecedor não informado")}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditandoFrente((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                title={editandoFrente ? "Concluir edição" : "Editar dados da despesa"}
              >
                {editandoFrente ? <Check size={14} /> : <Pencil size={14} />}
                {editandoFrente ? "Pronto" : "Editar"}
              </button>
              <button
                type="button"
                onClick={virar}
                className="rounded-full border border-white/25 bg-white/10 p-2 text-white/90 transition hover:bg-white/20"
                aria-label="Virar cartão"
                title="Virar para rateio e pagamento"
              >
                <RotateCw size={17} />
              </button>
            </div>
          </div>

          {/* Conteúdo Frente */}
          {editandoFrente ? (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Campo label="Descrição">
                  <Input
                    className="border-white/20 bg-black/25 text-white"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    disabled={disabled}
                  />
                </Campo>
              </div>
              <Campo label="Direcionada para">
                <Input
                  className="border-white/20 bg-black/25 text-white"
                  value={direcionadaPara}
                  onChange={(e) => setDirecionadaPara(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Fornecedor">
                <Input
                  className="border-white/20 bg-black/25 text-white"
                  value={fornecedor}
                  onChange={(e) => setFornecedor(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Data de emissão">
                <Input
                  type="date"
                  className="border-white/20 bg-black/25 text-white"
                  value={dataEmissao}
                  onChange={(e) => setDataEmissao(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Data de vencimento">
                <Input
                  type="date"
                  className="border-white/20 bg-black/25 text-white"
                  value={dataVencimento}
                  onChange={(e) => setDataVencimento(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Matrícula / Registro da aeronave">
                <Input
                  placeholder="Ex: PR-ABC"
                  className="border-white/20 bg-black/25 text-white uppercase"
                  value={aeronaveMatricula}
                  onChange={(e) => setAeronaveMatricula(e.target.value.toUpperCase())}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Periodicidade">
                <Input
                  className="border-white/20 bg-black/25 text-white"
                  value={periodicidade}
                  onChange={(e) => setPeriodicidade(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Categoria">
                <Input
                  className="border-white/20 bg-black/25 text-white"
                  value={categoriaNome}
                  onChange={(e) => setCategoriaNome(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
              <Campo label="Subcategoria (opcional)">
                <Input
                  className="border-white/20 bg-black/25 text-white"
                  value={subcategoria}
                  onChange={(e) => setSubcategoria(e.target.value)}
                  disabled={disabled}
                />
              </Campo>
            </div>
          ) : (
            <div className="mt-5 space-y-4 text-sm">
              <LinhaCartao
                label="Descrição"
                value={rotuloFinanceiro(descricao || "Despesa sem descrição")}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <LinhaCartao
                  label="Direcionada para"
                  value={direcionadaPara || "Não informado"}
                />
                <LinhaCartao
                  label="Aeronave (Matrícula)"
                  value={aeronaveMatricula || "Não informada"}
                  icon={<Plane size={13} />}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <LinhaCartao
                  label="Data de emissão"
                  value={formatarDataBR(dataEmissao)}
                  icon={<CalendarDays size={13} />}
                />
                <LinhaCartao
                  label="Data de vencimento"
                  value={formatarDataBR(dataVencimento)}
                  icon={<CalendarDays size={13} />}
                />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-4">
                <LinhaCartao
                  label="Categoria"
                  value={categoriaNome || "Sem categoria"}
                />
                {subcategoria.trim() ? (
                  <LinhaCartao label="Subcategoria" value={subcategoria} />
                ) : null}
                <LinhaCartao
                  label="Periodicidade"
                  value={periodicidade || "Não informada"}
                />
                <LinhaCartao
                  label="Tipo de rateio"
                  value={tipoRateio || "Não informado"}
                />
              </div>
            </div>
          )}

          {/* Anexos da despesa */}
          <div className="mt-5 rounded-2xl border border-white/15 bg-black/20 p-3.5">
            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-white/60">
              <Paperclip size={13} /> Anexos da despesa
            </p>
            {conta.anexos?.length ? (
              <div className="space-y-1.5">
                {conta.anexos.map((anexo, index) => (
                  <div
                    key={`${anexo.url || anexo.nome}-${index}`}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    {anexo.url ? (
                      <a
                        href={anexo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-amber-200 underline-offset-2 hover:underline"
                      >
                        {anexo.nome}
                      </a>
                    ) : (
                      <span className="truncate text-white/90">{anexo.nome}</span>
                    )}
                    <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/80">
                      {anexo.numero ? `Nº ${anexo.numero}` : anexo.tipo || "Anexo"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-white/50">Nenhum anexo informado.</p>
            )}
          </div>

          {/* Rodapé Frente */}
          <div className="mt-auto pt-6">
            <div className="mb-4 flex items-end justify-between border-t border-white/20 pt-4">
              <span className="text-sm font-medium text-white/75">Valor total</span>
              <strong className="text-3xl font-extrabold tracking-tight">
                {moeda(valorCentavos)}
              </strong>
            </div>
            <button
              type="button"
              onClick={virar}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-zinc-900 shadow-lg transition hover:bg-amber-200"
            >
              Ver rateio e registrar baixa
            </button>
            <p className="mt-2.5 text-center text-[11px] text-white/50">
              Clique em qualquer área livre do cartão para virar
            </p>
          </div>
        </article>

        {/* ================= VERSO DO CARTÃO: RATEIO E BAIXA ================= */}
        <article
          className="absolute inset-0 flex flex-col overflow-y-auto rounded-[28px] border border-white/25 bg-[radial-gradient(circle_at_85%_0%,rgba(255,255,255,.18),transparent_32%),linear-gradient(145deg,#383b40,#141517)] p-6 text-white shadow-[0_24px_55px_rgba(0,0,0,.38)] [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-7"
          onClick={aoClicarCard}
        >
          {/* Cabeçalho Verso */}
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-amber-300">
                Rateio e baixa
              </p>
              <h3 className="mt-1 truncate text-xl font-extrabold">
                {rotuloFinanceiro(descricao || "Despesa")}
              </h3>
              <p className="mt-0.5 text-xs text-white/60">
                Tipo de rateio: <b className="text-white/90">{tipoRateio || "Não definido"}</b>
              </p>
            </div>
            <button
              type="button"
              onClick={virar}
              className="shrink-0 rounded-full border border-white/25 bg-white/10 p-2 text-white/85 transition hover:bg-white/20"
              aria-label="Voltar aos dados da despesa"
            >
              <ChevronLeft size={18} />
            </button>
          </div>

          {/* Resumo numérico */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-black/25 p-3 text-center text-xs">
            <div>
              <span className="block text-[10px] uppercase text-white/55">Total</span>
              <strong className="text-sm">{moeda(valorCentavos)}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-white/55">Rateado</span>
              <strong className="text-sm">{moeda(somaRateio)}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-white/55">Percentual</span>
              <strong
                className={`text-sm ${
                  Math.abs(somaPercentual - 100) < 0.05 ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {somaPercentual.toFixed(2)}%
              </strong>
            </div>
          </div>

          {/* Tipo de rateio e valor total editáveis */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Campo label="Valor efetivo pago (R$)">
              <Input
                inputMode="decimal"
                className="border-white/20 bg-black/25 text-white"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                disabled={disabled}
              />
            </Campo>
            <Campo label="Data geral da baixa">
              <Input
                type="date"
                className="border-white/20 bg-black/25 text-white"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                disabled={disabled}
              />
            </Campo>
            <Campo label="Tipo de rateio">
              <Input
                placeholder="Ex: Igualitário, 100%, Proporcional"
                className="border-white/20 bg-black/25 text-white"
                value={tipoRateio}
                onChange={(e) => setTipoRateio(e.target.value)}
                disabled={disabled}
              />
            </Campo>
          </div>

          {/* Dados bancários (Holding ou Reembolso Share) */}
          {exigirDadosBancarios && (
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-500/10 p-3.5">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-amber-300">
                <Landmark size={13} />
                {ehHolding
                  ? "Dados bancários da Holding"
                  : "Conta para Reembolso Share"}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <Campo label="Conta bancária">
                  <select
                    className="h-10 w-full rounded-md border border-white/20 bg-black/35 px-3 text-sm text-white outline-none focus:border-amber-300"
                    value={contaBancariaId}
                    onChange={(e) => setContaBancariaId(e.target.value)}
                    disabled={disabled}
                  >
                    <option value="">Selecione a conta</option>
                    {contasBancarias.map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {[cb.nome || cb.banco, cb.numero_conta].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo label="Banco">
                  <Input
                    className="border-white/20 bg-black/25 text-white"
                    value={bancoPagamento}
                    onChange={(e) => setBancoPagamento(e.target.value)}
                    disabled={disabled}
                  />
                </Campo>
                <Campo label="Forma de pagamento">
                  <select
                    className="h-10 w-full rounded-md border border-white/20 bg-black/35 px-3 text-sm text-white outline-none focus:border-amber-300"
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                    disabled={disabled}
                  >
                    <option value="PIX">PIX</option>
                    <option value="TED">TED / DOC</option>
                    <option value="Boleto">Boleto</option>
                    <option value="Cartão">Cartão</option>
                    <option value="Transferência">Transferência</option>
                  </select>
                </Campo>
              </div>
            </div>
          )}

          {/* Lista de Cotistas / Rateio */}
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[.12em] text-white/75">
                Cotistas e rateio
              </span>
              <button
                type="button"
                onClick={adicionarCotistaRateio}
                disabled={disabled}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <Plus size={13} /> Adicionar cotista
              </button>
            </div>

            {rateios.length ? (
              rateios.map((r) => {
                const temPercentual = Number(r.percentual || 0) > 0;
                return (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-white/15 bg-white/[.06] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {cotistasDisponiveis.length > 0 && r.id.startsWith("novo-") ? (
                        <select
                          className="h-8 flex-1 rounded-md border border-white/20 bg-black/35 px-2 text-sm font-semibold text-white"
                          value={r.nome}
                          onChange={(e) =>
                            atualizarCampoRateio(r.id, "nome", e.target.value)
                          }
                          disabled={disabled}
                        >
                          <option value="">Selecione o cotista</option>
                          {cotistasDisponiveis.map((c) => (
                            <option key={c.id} value={c.nome}>
                              {c.nome}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          className="h-8 flex-1 border-white/15 bg-transparent font-semibold text-white"
                          placeholder="Nome do cotista"
                          value={r.nome}
                          onChange={(e) =>
                            atualizarCampoRateio(r.id, "nome", e.target.value)
                          }
                          disabled={disabled}
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => definirCemPorCento(r.id)}
                        disabled={disabled}
                        className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/25"
                        title="Atribuir 100% para este cotista e zerar os demais"
                      >
                        100%
                      </button>

                      <button
                        type="button"
                        onClick={() => removerCotistaRateio(r.id)}
                        disabled={disabled}
                        className="rounded-full p-1.5 text-white/50 transition hover:bg-red-500/20 hover:text-red-300"
                        title="Remover cotista do rateio"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <Campo label="Percentual (%)">
                        <Input
                          inputMode="decimal"
                          className="border-white/20 bg-black/25 text-white"
                          value={String(r.percentual)}
                          onChange={(e) => alterarPercentual(r.id, e.target.value)}
                          disabled={disabled}
                        />
                      </Campo>
                      <Campo label="Valor individual (R$)">
                        <Input
                          inputMode="decimal"
                          className="border-white/20 bg-black/25 text-white"
                          value={(r.valorCentavos / 100).toFixed(2).replace(".", ",")}
                          onChange={(e) => alterarValorRateio(r.id, e.target.value)}
                          disabled={disabled}
                        />
                      </Campo>
                    </div>

                    {/* Pago por, Data de pagamento e Comprovante aparecem apenas quando o cotista tem percentual > 0 */}
                    {temPercentual && (
                      <div className="mt-3 space-y-2.5 border-t border-white/15 pt-3">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <Campo label="Pago por">
                            <Input
                              placeholder="Quem efetuou o pagamento"
                              className="border-white/20 bg-black/25 text-white"
                              value={r.pagoPor || ""}
                              onChange={(e) =>
                                atualizarCampoRateio(r.id, "pagoPor", e.target.value)
                              }
                              disabled={disabled}
                            />
                          </Campo>
                          <Campo label="Data de pagamento">
                            <Input
                              type="date"
                              className="border-white/20 bg-black/25 text-white"
                              value={formatarDataInput(r.dataPagamento)}
                              onChange={(e) =>
                                atualizarCampoRateio(r.id, "dataPagamento", e.target.value)
                              }
                              disabled={disabled}
                            />
                          </Campo>
                        </div>

                        <AnexosDinamicos
                          inline
                          label="Comprovante deste pagamento"
                          existingUrl={r.comprovanteUrl || null}
                          existingName={r.comprovanteUrl ? "Comprovante anexado" : null}
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          maxSizeMb={20}
                          disabled={disabled}
                          onFileChange={(file) => uploadComprovanteIndividual(r.id, file)}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-white/25 p-5 text-center text-xs text-white/60">
                <p>Nenhum rateio vinculado a esta despesa.</p>
                <p className="mt-1">
                  Clique em <b className="text-white">+ Adicionar cotista</b> acima para criar o rateio e salvar junto com a baixa.
                </p>
              </div>
            )}
          </div>

          {/* Comprovante Geral e Observações */}
          <div className="mt-4">
            <AnexosDinamicos
              inline
              label="Comprovante geral da baixa"
              existingUrl={comprovanteUrl || null}
              existingName={comprovanteUrl ? "Comprovante anexado" : null}
              accept="application/pdf,image/jpeg,image/png,image/webp"
              maxSizeMb={20}
              disabled={disabled}
              onFileChange={(file) => {
                if (file && onComprovante) {
                  void onComprovante(file).then((url) => {
                    if (url) setComprovanteUrl(url);
                  });
                }
              }}
            />
          </div>

          <div className="mt-3">
            <Label className="text-xs font-semibold text-white/75">Observações</Label>
            <Textarea
              className="mt-1 border-white/20 bg-black/25 text-white"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              disabled={disabled}
              rows={2}
            />
          </div>

          {/* Rodapé Verso */}
          <div className="mt-auto flex items-center justify-between gap-3 pt-5">
            <button
              type="button"
              onClick={virar}
              className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold text-white/85 transition hover:bg-white/10"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={bloqueadoParaSalvar}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-zinc-900 shadow-lg transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileUp size={16} /> {tituloBotao}
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}

function LinhaCartao({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.1em] text-white/55">
        {icon}
        {label}
      </span>
      <strong className="mt-0.5 block truncate text-sm font-semibold text-white/95">
        {value}
      </strong>
    </div>
  );
}

function Campo({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <Label className="text-[11px] font-semibold text-white/75">{label}</Label>
      {children}
    </div>
  );
}