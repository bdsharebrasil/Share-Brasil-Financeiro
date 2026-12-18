import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, FileUp, RotateCw } from "lucide-react";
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

export type FlipAnexo = { nome: string; url?: string | null; numero?: string | null; tipo?: string | null };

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
  tipoCaixa?: string | null;
  bancoPagamento?: string | null;
  contaBancariaId?: string | null;
  formaPagamento?: string | null;
  comprovantePagamentoUrl?: string | null;
  observacoes?: string | null;
};

export type FlipBaixaForm = {
  descricao: string;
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
  contasBancarias?: Array<{ id: string; banco?: string | null; numero_conta?: string | null; nome?: string | null }>;
  disabled?: boolean;
  tituloBotao?: string;
}

const hoje = () => new Date().toISOString().slice(0, 10);
const data = (v?: string | null) => v ? v.slice(0, 10) : "Não informada";
const moeda = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const cents = (conta: FlipConta) => Number.isFinite(conta.valorCentavos) ? Number(conta.valorCentavos) : Math.round(Number(conta.valor || 0) * 100);

export function FlipCardBaixa({ conta, onSalvar, onComprovante, contasBancarias = [], disabled = false, tituloBotao = "Confirmar baixa" }: FlipCardBaixaProps) {
  const total = cents(conta);
  const [verso, setVerso] = useState(false);
  const [descricao, setDescricao] = useState(conta.descricao || "");
  const [dataPagamento, setDataPagamento] = useState(data(conta.dataPagamento) === "Não informada" ? hoje() : data(conta.dataPagamento));
  const [valor, setValor] = useState((total / 100).toFixed(2).replace(".", ","));
  const [bancoPagamento, setBancoPagamento] = useState(conta.bancoPagamento || "");
  const [contaBancariaId, setContaBancariaId] = useState(conta.contaBancariaId || "");
  const [formaPagamento, setFormaPagamento] = useState(conta.formaPagamento || "PIX");
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl || "");
  const [observacoes, setObservacoes] = useState(conta.observacoes || "");
  const [rateios, setRateios] = useState<FlipCotista[]>(conta.rateios || []);
  const valorCentavos = /^\d+(?:[.,]\d{1,2})?$/.test(valor.trim()) ? Math.round(Number(valor.replace(",", ".")) * 100) : 0;
  const somaPercentual = useMemo(() => rateios.reduce((s, r) => s + Number(r.percentual || 0), 0), [rateios]);
  const somaRateio = useMemo(() => rateios.reduce((s, r) => s + Number(r.valorCentavos || 0), 0), [rateios]);

  const virar = () => setVerso((atual) => !atual);
  const alterarRateio = (id: string, campo: "percentual" | "valorCentavos", value: string) => {
    setRateios((lista) => lista.map((item) => ({ ...item, [campo]: campo === "percentual" ? Number(value.replace(",", ".")) || 0 : Math.round((Number(value.replace(",", ".")) || 0) * 100) })));
  };
  const salvar = async () => onSalvar({ descricao, dataPagamento, valorEfetivoBaixaCentavos: valorCentavos, bancoPagamento, contaBancariaId, formaPagamento, comprovanteUrl: comprovanteUrl || undefined, observacoes: observacoes || undefined, rateios });

  return (
    <section className="w-full [perspective:1400px]" aria-label="Card editável de baixa de pagamento">
      <div className={`relative min-h-[560px] w-full transition-transform duration-500 [transform-style:preserve-3d] ${verso ? "[transform:rotateY(180deg)]" : ""}`}>
        <div className="absolute inset-0 flex flex-col overflow-auto rounded-2xl border border-border bg-card p-5 shadow-sm [backface-visibility:hidden]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Dados da despesa</p><h3 className="mt-1 text-lg font-bold text-foreground">{rotuloFinanceiro(descricao || "Baixa de pagamento")}</h3></div>
            <button type="button" onClick={virar} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs" aria-label="Virar para o rateio"><RotateCw size={14} /> Rateio</button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo label="Descrição"><Input value={descricao} onChange={(e) => setDescricao(e.target.value)} disabled={disabled} /></Campo>
            <Campo label="Direcionada para"><Input value={conta.direcionadaPara || conta.cotistaNome || "Não informado"} readOnly /></Campo>
            <Campo label="Data de emissão"><Input value={data(conta.dataEmissao)} readOnly /></Campo>
            <Campo label="Data de vencimento"><Input value={data(conta.dataVencimento)} readOnly /></Campo>
            <Campo label="Aeronave"><Input value={conta.aeronaveMatricula || conta.aeronave || "Não informada"} readOnly /></Campo>
            <Campo label="Fornecedor"><Input value={conta.fornecedor || "Não informado"} readOnly /></Campo>
            <Campo label="Categoria"><Input value={conta.categoriaNome || "Sem categoria"} readOnly /></Campo>
            {conta.subcategoria && <Campo label="Subcategoria"><Input value={conta.subcategoria} readOnly /></Campo>}
            <Campo label="Periodicidade"><Input value={conta.periodicidade || "Não informada"} readOnly /></Campo>
            <Campo label="Tipo de rateio"><Input value={conta.tipoRateio || "Não informado"} readOnly /></Campo>
          </div>
          <div className="mt-4 rounded-xl border bg-muted/20 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Documentos e números</p>
            {conta.anexos?.length ? <div className="space-y-2">{conta.anexos.map((a, i) => <div key={`${a.url || a.nome}-${i}`} className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{a.nome}</span><span className="text-xs text-muted-foreground">{a.numero ? `Nº ${a.numero}` : a.tipo || "Anexo"}</span></div>)}</div> : <p className="text-sm text-muted-foreground">Nenhum anexo da despesa informado.</p>}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo label="Data do pagamento"><Input type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} disabled={disabled} /></Campo>
            <Campo label="Valor efetivamente pago (R$)"><Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} disabled={disabled} /></Campo>
            <Campo label="Conta bancária"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={contaBancariaId} onChange={(e) => { setContaBancariaId(e.target.value); setBancoPagamento(contasBancarias.find((c) => c.id === e.target.value)?.banco || ""); }} disabled={disabled}><option value="">Selecione a conta</option>{contasBancarias.map((c) => <option key={c.id} value={c.id}>{[c.nome || c.banco, c.numero_conta].filter(Boolean).join(" · ")}</option>)}</select></Campo>
            <Campo label="Forma de pagamento"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} disabled={disabled}>{["PIX", "Transferência", "Boleto", "Dinheiro", "Cartão", "Débito automático"].map((f) => <option key={f}>{f}</option>)}</select></Campo>
          </div>
          <div className="mt-4"><AnexosDinamicos inline label="Comprovante de pagamento" existingUrl={comprovanteUrl || null} existingName={comprovanteUrl ? "Comprovante anexado" : null} accept="application/pdf,image/jpeg,image/png,image/webp" maxSizeMb={20} disabled={disabled} onFileChange={(file) => { if (file) void (onComprovante ? onComprovante(file).then((url) => { if (url) setComprovanteUrl(url); }) : Promise.resolve()); }} /></div>
          <div className="mt-3"><Label>Observações</Label><Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} disabled={disabled} rows={2} /></div>
          <div className="mt-auto flex items-center justify-between gap-2 pt-5"><strong className="text-lg">{moeda(valorCentavos)}</strong><button type="button" onClick={() => void salvar()} disabled={disabled || !contaBancariaId || valorCentavos <= 0} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Check size={16} /> {tituloBotao}</button></div>
        </div>
        <div className="absolute inset-0 flex flex-col overflow-auto rounded-2xl border border-primary/30 bg-card p-5 shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="mb-4 flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Rateio e pagamentos</p><h3 className="mt-1 text-lg font-bold">{moeda(total)}</h3></div><button type="button" onClick={virar} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"><ChevronLeft size={14} /> Despesa</button></div>
          <div className="mb-4 rounded-xl border bg-muted/20 p-3 text-sm"><p><b>Tipo:</b> {conta.tipoRateio || "Não informado"}</p><p><b>Total dos percentuais:</b> {somaPercentual.toFixed(2)}%</p><p><b>Total rateado:</b> {moeda(somaRateio)}</p></div>
          {rateios.length ? <div className="space-y-3">{rateios.map((r) => <div key={r.id} className="rounded-xl border p-3"><div className="flex items-center justify-between gap-3"><strong>{r.nome}</strong><span className="text-sm font-semibold">{moeda(r.valorCentavos)}</span></div><div className="mt-2 grid grid-cols-2 gap-2"><Campo label="Percentual"><Input value={String(r.percentual)} onChange={(e) => alterarRateio(r.id, "percentual", e.target.value)} disabled={disabled} /></Campo><Campo label="Valor (R$)"><Input value={(r.valorCentavos / 100).toFixed(2).replace(".", ",")} onChange={(e) => alterarRateio(r.id, "valorCentavos", e.target.value)} disabled={disabled} /></Campo></div><div className="mt-2 border-t pt-2 text-xs text-muted-foreground">{r.pagoPor ? <><b>Pago por:</b> {r.pagoPor} · <b>Data:</b> {data(r.dataPagamento)}</> : "Pagamento ainda não registrado"}<AnexosDinamicos inline label="Comprovante deste pagamento" existingUrl={r.comprovanteUrl || null} existingName={r.comprovanteUrl ? "Comprovante anexado" : null} accept="application/pdf,image/jpeg,image/png,image/webp" maxSizeMb={20} disabled={disabled} onFileChange={() => undefined} /></div></div>)}</div> : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Nenhum rateio vinculado. Informe os cotistas antes de confirmar a baixa.</p>}
          <div className="mt-auto flex justify-end pt-5"><button type="button" onClick={() => void salvar()} disabled={disabled || !contaBancariaId || valorCentavos <= 0} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><FileUp size={16} /> {tituloBotao}</button></div>
        </div>
      </div>
    </section>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) { return <div className="min-w-0 space-y-1"><Label className="text-xs font-semibold">{label}</Label>{children}</div>; }
