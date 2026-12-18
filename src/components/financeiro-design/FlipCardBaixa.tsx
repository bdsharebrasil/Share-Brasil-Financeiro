import { useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, FileUp, Paperclip, RotateCw, Store, Plane } from "lucide-react";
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

function cliqueInterativo(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, button, a, label, [role=button]"));
}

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
  const aoClicarCard = (event: React.MouseEvent) => {
    if (!cliqueInterativo(event.target)) virar();
  };
  const alterarRateio = (id: string, campo: "percentual" | "valorCentavos", value: string) => {
    const numero = Number(value.replace(",", ".")) || 0;
    setRateios((lista) => lista.map((item) => {
      if (item.id !== id) return item;
      if (campo === "percentual") {
        const percentual = Math.max(0, Math.min(100, numero));
        return { ...item, percentual, valorCentavos: Math.round(total * percentual / 100) };
      }
      const valorCentavos = Math.max(0, Math.round(numero * 100));
      return { ...item, valorCentavos, percentual: total > 0 ? Number((valorCentavos / total * 100).toFixed(4)) : 0 };
    }));
  };
  const salvar = async () => onSalvar({ descricao, dataPagamento, valorEfetivoBaixaCentavos: valorCentavos, bancoPagamento, contaBancariaId, formaPagamento, comprovanteUrl: comprovanteUrl || undefined, observacoes: observacoes || undefined, rateios });

  return (
    <section className="w-full [perspective:1600px]" aria-label="Cartão editável de baixa de pagamento">
      <div className={`relative min-h-[610px] w-full transition-transform duration-700 [transform-style:preserve-3d] ${verso ? "[transform:rotateY(180deg)]" : ""}`}>
        <article
          className="absolute inset-0 flex cursor-pointer flex-col overflow-y-auto rounded-[28px] border border-white/40 bg-[radial-gradient(circle_at_15%_0%,rgba(255,255,255,.28),transparent_34%),linear-gradient(135deg,#77787a_0%,#303234_55%,#171819_100%)] p-6 text-white shadow-[0_24px_55px_rgba(0,0,0,.28)] [backface-visibility:hidden] sm:p-7"
          onClick={aoClicarCard}
          tabIndex={0}
          role="button"
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); virar(); } }}
          aria-label={verso ? "Resumo da baixa. Clique para voltar aos dados da despesa." : "Resumo da baixa. Clique para ver rateio e pagamentos."}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[2rem] font-extrabold leading-none tracking-tight sm:text-[2.25rem]">Dados da despesa</p>
              <p className="mt-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-white/65"><Store size={14} /> {rotuloFinanceiro(conta.fornecedor || "Share Brasil")}</p>
            </div>
            <button type="button" onClick={virar} className="rounded-full border border-white/30 bg-white/10 p-2 text-white/80 transition hover:bg-white/20" aria-label="Virar cartão"><RotateCw size={17} /></button>
          </div>
          <p className="mt-4 text-sm font-semibold text-amber-300">Revise os dados e clique no cartão para ver o rateio.</p>

          <div className="mt-6 space-y-4 text-sm">
            <LinhaCartao label="Descrição" value={rotuloFinanceiro(descricao || "Despesa sem descrição")} />
            <LinhaCartao label="Direcionada para" value={conta.direcionadaPara || conta.cotistaNome || "Não informado"} />
            <div className="grid grid-cols-2 gap-4">
              <LinhaCartao label="Emissão" value={data(conta.dataEmissao)} icon={<CalendarDays size={14} />} />
              <LinhaCartao label="Vencimento" value={data(conta.dataVencimento)} icon={<CalendarDays size={14} />} />
            </div>
            <LinhaCartao label="Aeronave" value={conta.aeronaveMatricula || conta.aeronave || "Não informada"} icon={<Plane size={14} />} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/20 pt-4">
              <LinhaCartao label="Categoria" value={conta.categoriaNome || "Sem categoria"} />
              <LinhaCartao label="Subcategoria" value={conta.subcategoria || "—"} />
              <LinhaCartao label="Periodicidade" value={conta.periodicidade || "Não informada"} />
              <LinhaCartao label="Tipo de rateio" value={conta.tipoRateio || "Não informado"} />
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-white/20 bg-black/15 p-3">
            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-white/55"><Paperclip size={13} /> Anexos da despesa</p>
            {conta.anexos?.length ? <div className="space-y-1.5">{conta.anexos.map((anexo, index) => <div key={`${anexo.url || anexo.nome}-${index}`} className="flex items-center justify-between gap-3 text-xs"><span className="truncate">{anexo.nome}</span><span className="shrink-0 text-white/60">{anexo.numero ? `Nº ${anexo.numero}` : anexo.tipo || "Anexo"}</span></div>)}</div> : <p className="text-xs text-white/55">Nenhum anexo informado.</p>}
          </div>

          <div className="mt-auto pt-7">
            <div className="mb-4 flex items-end justify-between border-t border-white/25 pt-4"><span className="text-base font-medium">Total</span><strong className="text-3xl font-extrabold tracking-tight">{moeda(total)}</strong></div>
            <button type="button" onClick={virar} className="flex w-full items-center justify-center rounded-full bg-gradient-to-b from-white to-slate-200 py-3 text-base font-bold text-blue-700 shadow-[0_10px_18px_rgba(0,0,0,.25)] transition hover:from-white hover:to-white">Ver rateio e pagamentos</button>
            <p className="mt-3 text-center text-[11px] text-white/55">Clique em uma área livre para virar o cartão</p>
          </div>
        </article>

        <article className="absolute inset-0 flex flex-col overflow-y-auto rounded-[28px] border border-white/30 bg-[radial-gradient(circle_at_85%_0%,rgba(255,255,255,.2),transparent 32%),linear-gradient(145deg,#45484b,#17191b)] p-6 text-white shadow-[0_24px_55px_rgba(0,0,0,.3)] [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-7" onClick={aoClicarCard}>
          <div className="mb-5 flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-amber-300">Detalhes da baixa</p><h3 className="mt-2 text-2xl font-extrabold">Rateio e pagamentos</h3><p className="mt-1 text-sm text-white/60">{rotuloFinanceiro(descricao || "Despesa")}</p></div><button type="button" onClick={virar} className="rounded-full border border-white/30 bg-white/10 p-2 text-white/80" aria-label="Voltar aos dados da despesa"><ChevronLeft size={18} /></button></div>
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-black/15 p-3 text-center"><div><span className="block text-[10px] text-white/55">Total</span><strong>{moeda(total)}</strong></div><div><span className="block text-[10px] text-white/55">Rateado</span><strong>{moeda(somaRateio)}</strong></div><div><span className="block text-[10px] text-white/55">Percentual</span><strong>{somaPercentual.toFixed(2)}%</strong></div></div>
          <div className="mt-5 space-y-3">{rateios.length ? rateios.map((r) => <div key={r.id} className="rounded-2xl border border-white/15 bg-white/[.07] p-4"><div className="flex items-center justify-between gap-3"><strong>{r.nome}</strong><span className="font-bold">{moeda(r.valorCentavos)}</span></div><div className="mt-3 grid grid-cols-2 gap-2"><Campo label="Percentual"><Input className="border-white/20 bg-black/20 text-white" value={String(r.percentual)} onChange={(e) => alterarRateio(r.id, "percentual", e.target.value)} disabled={disabled} /></Campo><Campo label="Valor (R$)"><Input className="border-white/20 bg-black/20 text-white" value={(r.valorCentavos / 100).toFixed(2).replace(".", ",")} onChange={(e) => alterarRateio(r.id, "valorCentavos", e.target.value)} disabled={disabled} /></Campo></div><div className="mt-3 border-t border-white/15 pt-3 text-xs text-white/65">{r.pagoPor ? <><b className="text-white">Pago por:</b> {r.pagoPor} · <b className="text-white">Data:</b> {data(r.dataPagamento)}</> : "Pagamento ainda não registrado"}<AnexosDinamicos inline label="Comprovante deste pagamento" existingUrl={r.comprovanteUrl || null} existingName={r.comprovanteUrl ? "Comprovante anexado" : null} accept="application/pdf,image/jpeg,image/png,image/webp" maxSizeMb={20} disabled={disabled} onFileChange={() => undefined} /></div></div>) : <p className="rounded-2xl border border-dashed border-white/25 p-5 text-sm text-white/60">Nenhum rateio vinculado. Informe os cotistas antes de confirmar.</p>}</div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"><Campo label="Data do pagamento"><Input type="date" className="border-white/20 bg-black/20 text-white" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} disabled={disabled} /></Campo><Campo label="Valor efetivamente pago (R$)"><Input inputMode="decimal" className="border-white/20 bg-black/20 text-white" value={valor} onChange={(e) => setValor(e.target.value)} disabled={disabled} /></Campo></div>
          <div className="mt-4"><AnexosDinamicos inline label="Comprovante de pagamento" existingUrl={comprovanteUrl || null} existingName={comprovanteUrl ? "Comprovante anexado" : null} accept="application/pdf,image/jpeg,image/png,image/webp" maxSizeMb={20} disabled={disabled} onFileChange={(file) => { if (file) void (onComprovante ? onComprovante(file).then((url) => { if (url) setComprovanteUrl(url); }) : Promise.resolve()); }} /></div>
          <div className="mt-3"><Label className="text-white">Observações</Label><Textarea className="border-white/20 bg-black/20 text-white" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} disabled={disabled} rows={2} /></div>
          <div className="mt-auto flex items-center justify-between gap-3 pt-6"><button type="button" onClick={virar} className="rounded-full border border-white/25 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10">Voltar</button><button type="button" onClick={() => void salvar()} disabled={disabled || (["SHARE", "HOLDING"].includes(String(conta.tipoCaixa || "").toUpperCase()) && !contaBancariaId) || valorCentavos <= 0} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-white to-slate-200 px-5 py-3 text-sm font-bold text-blue-700 shadow-lg"><FileUp size={16} /> {tituloBotao}</button></div>
        </article>
      </div>
    </section>
  );
}

function LinhaCartao({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return <div className="min-w-0"><span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.1em] text-white/50">{icon}{label}</span><strong className="mt-1 block truncate text-sm font-semibold text-white/95">{value}</strong></div>;
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1"><Label className="text-xs font-semibold text-white/70">{label}</Label>{children}</div>;
}
