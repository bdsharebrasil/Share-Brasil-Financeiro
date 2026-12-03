import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, Receipt, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { userFacingMessage } from "@/lib/errors";
import { buscarOpcoesLancamento, formatarCentavos, type LancamentoEconomico, type OpcoesLancamento } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";

interface Props {
  lancamento: LancamentoEconomico | null;
  onFechar: () => void;
  onConcluido?: () => Promise<void>;
  fechamento?: { tabela: TabelaBaixaFechamento; cotistas: CotistaAeronave[]; cotistaId?: string };
  modoShare?: boolean;
  cotistaInicial?: string;
}

type Anexo = { url: string; nome: string };
type Parcela = {
  data: string;
  banco: string;
  forma: string;
  pagador: string;
  tipo: "COTISTA" | "HOLDING";
  obs: string;
  valor: string;
  comprovante?: Anexo;
  statusReembolso: "PENDENTE" | "PAGO";
  recebimento: { data: string; banco: string; forma: string; comprovante?: Anexo };
};

const FORMAS = { PIX: "PIX", TRANSFERENCIA: "Transferência", BOLETO: "Boleto", DINHEIRO: "Dinheiro", CARTAO: "Cartão" };
const ACEITES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SELETOR = "h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const ROTULO = "block text-sm font-medium";
const CAMPOS = "min-w-0 space-y-1.5";
const QUITADOS = ["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO", "RECEBIDO", "CONFIRMADO", "LIQUIDADO", "CANCELADO", "ESTORNO"];

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const valorEmAberto = (r: RateioBaixa) => Math.max(0, Number(r.valor_rateado_centavos) - Number(r.valor_pago_real_centavos || 0));
const pendente = (r: RateioBaixa) => valorEmAberto(r) > 0 && !QUITADOS.includes(String(r.status).toUpperCase());
const dataLegivel = (data: string) => data.slice(0, 10).split("-").reverse().join("/");
const dataValida = (data: string) => {
  const date = new Date(`${data}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === data;
};
const valorInput = (r: RateioBaixa) => (valorEmAberto(r) / 100).toFixed(2).replace(".", ",");
const novaParcela = (r: RateioBaixa, modoShare: boolean): Parcela => ({
  data: hoje(), banco: "", forma: "PIX", pagador: modoShare ? "SHARE" : r.cotista_id || r.socio_id || "",
  tipo: "COTISTA", obs: "", valor: valorInput(r), statusReembolso: "PENDENTE",
  recebimento: { data: hoje(), banco: "", forma: "PIX" },
});

function CampoForma({ id, valor, onChange }: { id: string; valor: string; onChange: (valor: string) => void }) {
  return <div className={CAMPOS}>
    <Label htmlFor={id} className={ROTULO}>Forma de pagamento</Label>
    <select id={id} className={SELETOR} value={valor} onChange={e => onChange(e.target.value)}>
      {Object.entries(FORMAS).map(([codigo, nome]) => <option key={codigo} value={codigo}>{nome}</option>)}
    </select>
  </div>;
}

function CampoConta({ id, rotulo, contas, valor, onChange }: {
  id: string; rotulo: string; contas: OpcoesLancamento["contas_bancarias"]; valor: string; onChange: (valor: string) => void;
}) {
  return <div className={CAMPOS}>
    <Label htmlFor={id} className={ROTULO}>{rotulo}</Label>
    <select id={id} className={SELETOR} value={valor} onChange={e => onChange(e.target.value)}>
      <option value="">Selecione a conta</option>
      {contas.map(c => <option key={c.id} value={c.id}>{[c.nome || c.banco, c.numero_conta].filter(Boolean).join(" · ")}</option>)}
    </select>
  </div>;
}

function CampoComprovante({ rotulo, anexo, enviando, onArquivo, onRemover }: {
  rotulo: string; anexo?: Anexo; enviando: boolean; onArquivo: (arquivo?: File) => void; onRemover: () => void;
}) {
  return <div className={CAMPOS}>
    <p className={ROTULO}>{rotulo}</p>
    {anexo || enviando ? (
      <div className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-muted/30 px-3 text-sm">
        {enviando ? <Loader2 size={16} className="shrink-0 animate-spin"/> : <FileText size={16} className="shrink-0 text-primary"/>}
        <span className="min-w-0 flex-1 truncate">{enviando ? "Enviando arquivo…" : anexo?.nome}</span>
        {!enviando && <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${rotulo.toLowerCase()}`} onClick={onRemover}><X size={16}/></Button>}
      </div>
    ) : (
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-dashed border-border px-3 py-2 text-sm transition-colors hover:bg-muted/40 focus-within:ring-2 focus-within:ring-ring">
        <UploadCloud size={18} className="shrink-0 text-primary"/>
        <span>Anexar arquivo <small className="block text-muted-foreground">PDF, JPG, PNG ou WebP, até 20 MB</small></span>
        <input className="sr-only" aria-label={rotulo} type="file" accept={ACEITES.join(",")} onChange={e => {
          onArquivo(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }}/>
      </label>
    )}
  </div>;
}

export function DarBaixaCotistaDialog({ lancamento, onFechar, onConcluido, fechamento, modoShare = false, cotistaInicial }: Props) {
  const [contexto, setContexto] = useState<ContextoBaixa | null>(null);
  const [opcoes, setOpcoes] = useState<OpcoesLancamento | null>(null);
  const [parcelas, setParcelas] = useState<Record<string, Parcela>>({});
  const [selecionado, setSelecionado] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [upload, setUpload] = useState<"fornecedor" | "reembolso" | null>(null);
  const [atualizacaoPendente, setAtualizacaoPendente] = useState<"cotista" | "share" | null>(null);
  const trava = useRef(false);
  const tentativas = useRef<Record<string, { chave: string; snapshot?: string }>>({});
  const sessao = useRef(0);
  const tabela = fechamento?.tabela;
  const cotistaPreferido = fechamento?.cotistaId ?? cotistaInicial;
  const socioPreferido = fechamento?.cotistas.find(c => c.id === cotistaPreferido)?.socio_id;
  const lancamentoId = lancamento?.id;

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
    Promise.all([carregar, tabela ? null : buscarOpcoesLancamento()]).then(([ctx, opts]) => {
      if (sessao.current !== versao) return;
      const abertos = ctx.rateios.filter(pendente);
      setContexto(ctx);
      setOpcoes(opts);
      const preferido = abertos.find(r =>
        (cotistaPreferido && r.cotista_id === cotistaPreferido) || (socioPreferido && r.socio_id === socioPreferido),
      );
      setSelecionado((preferido || abertos[0])?.id || "");
      setParcelas(Object.fromEntries(abertos.map(r => [r.id, novaParcela(r, modoShare)])));
    }).catch(e => {
      if (sessao.current === versao) setErro(userFacingMessage(e, "Falha ao carregar a obrigação."));
    }).finally(() => { if (sessao.current === versao) setCarregando(false); });
    return () => { ++sessao.current; };
  }, [lancamentoId, tabela, cotistaPreferido, socioPreferido, modoShare]);

  const pendentes = contexto?.rateios.filter(pendente) ?? [];
  const rateio = pendentes.find(r => r.id === selecionado);
  const parcela = rateio ? parcelas[rateio.id] : undefined;
  const direto = Boolean(tabela) || contexto?.natureza === "PAGAMENTO_DIRETO";
  const disponivelShare = modoShare && !tabela && direto;
  const pagoPelaShare = disponivelShare && parcela?.pagador === "SHARE";
  const ocupado = enviando || Boolean(upload);
  const bloqueado = ocupado || Boolean(atualizacaoPendente);
  const cotistas = fechamento?.cotistas ?? opcoes?.cotistas ?? [];
  const nomeCotista = (r: RateioBaixa) =>
    cotistas.find(c => c.id === r.cotista_id || ("socio_id" in c && r.socio_id && c.socio_id === r.socio_id))?.nome
      || r.cotista_nome || lancamento?.rateios?.find(item => item.id === r.id)?.cotista || "Cotista não identificado";
  const pessoas = parcela?.tipo === "HOLDING" ? opcoes?.holdings ?? [] :
    cotistas.filter(c => !direto || c.aeronave_id === contexto?.lancamento.aeronave_id);
  const contas = (opcoes?.contas_bancarias ?? []).filter(c => c.ativo !== false && c.ativo !== 0);
  const contasShare = contas.filter(c => c.tipo_caixa?.toUpperCase() === "SHARE");
  const lancamentoIndividual = (contexto?.rateios.length ?? 0) <= 1 ? lancamento : null;
  const documento = rateio?.numero_nf || rateio?.numero_doc || rateio?.numero_recibo ||
    lancamentoIndividual?.numeroNf || lancamentoIndividual?.documentoNumero || lancamentoIndividual?.documento;
  const vencimento = rateio?.data_vencimento || lancamentoIndividual?.prazo;
  const alterar = (dados: Partial<Parcela>) => {
    if (bloqueado) return;
    setParcelas(v => ({ ...v, [selecionado]: { ...v[selecionado], ...dados } }));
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
      const { url } = await enviarAnexoEnvioPagamento(file, `baixa-${tipo}-${lancamentoId}-${rateioId}-${crypto.randomUUID()}`);
      if (versao !== sessao.current) return;
      const anexo = { nome: file.name, url };
      setParcelas(v => {
        const atual = v[rateioId];
        return { ...v, [rateioId]: tipo === "fornecedor" ? { ...atual, comprovante: anexo } :
          { ...atual, recebimento: { ...atual.recebimento, comprovante: anexo } } };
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
      setContexto(ctx);
      setSelecionado(abertos.find(r => r.id === selecionado)?.id ?? abertos[0]?.id ?? "");
      setParcelas(anteriores => Object.fromEntries(abertos.map(r => [
        r.id, r.id === selecionado ? novaParcela(r, modoShare) : anteriores[r.id] ?? novaParcela(r, modoShare),
      ])));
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
        const valor = pagoPelaShare ? valorEmAberto(rateio) :
          /^\d+(,\d{1,2})?$/.test(parcela.valor.trim()) ? Math.round(Number(parcela.valor.replace(",", ".")) * 100) : NaN;
        if (!dataValida(parcela.data)) throw new Error("Informe uma data de pagamento válida.");
        if (!Number.isSafeInteger(valor) || valor <= 0 || valor > valorEmAberto(rateio)) {
          throw new Error("Confira o valor do pagamento para o cotista selecionado.");
        }
        const tentativa = tentativas.current[rateio.id] ??= { chave: crypto.randomUUID() };
        const dados = {
          idempotency_key: tentativa.chave, valor_centavos: valor, data_pagamento: parcela.data,
          forma_pagamento: parcela.forma, observacoes: parcela.obs, comprovante_url: parcela.comprovante?.url,
        };
        const salvar = (pagamento: BaixaFornecedorShare | PagamentoConciliado) => {
          const snapshot = JSON.stringify(pagamento);
          if (tentativa.snapshot && tentativa.snapshot !== snapshot) {
            throw new Error("Reabra a baixa para conferir os dados antes de enviar uma nova tentativa.");
          }
          tentativa.snapshot = snapshot;
        };
        if (pagoPelaShare) {
          const recebido = parcela.statusReembolso === "PAGO" ? parcela.recebimento : null;
          if (!contasShare.some(c => c.id === parcela.banco)) throw new Error("Selecione a conta da Share usada para pagar o fornecedor.");
          if (recebido && (!dataValida(recebido.data) || !contasShare.some(c => c.id === recebido.banco))) {
            throw new Error("Informe a data e a conta em que a Share recebeu o reembolso.");
          }
          const pagamento: BaixaFornecedorShare = {
            ...dados, rateio_id: rateio.id, conta_bancaria_id: parcela.banco, status_reembolso: parcela.statusReembolso,
            ...(recebido && {
              data_recebimento: recebido.data, conta_recebimento_id: recebido.banco,
              forma_recebimento: recebido.forma, comprovante_recebimento_url: recebido.comprovante?.url,
            }),
          };
          salvar(pagamento);
          await confirmarBaixaFornecedorShare(lancamentoId, pagamento);
          tipo = "share";
        } else {
          if (!pessoas.some(p => p.id === parcela.pagador)) throw new Error("Selecione quem pagou.");
          if (!direto && !contas.some(c => c.id === parcela.banco)) throw new Error("Selecione a conta que recebeu o pagamento.");
          const pagamento: PagamentoConciliado = {
            ...dados, tipo_pagador: parcela.tipo,
            ...(parcela.tipo === "COTISTA" ? { pagador_cotista_id: parcela.pagador } : { pagador_holding_id: parcela.pagador }),
            conta_bancaria_id: direto ? null : parcela.banco, rateios: [{ rateio_id: rateio.id, valor_centavos: valor }],
          };
          salvar(pagamento);
          if (tabela) await confirmarBaixaFechamento(tabela, lancamentoId, pagamento);
          else await confirmarBaixaConciliada(lancamentoId, pagamento);
          tipo = "cotista";
        }
        delete tentativas.current[rateio.id];
        setAtualizacaoPendente(tipo);
        setMensagem(tipo === "share" ? "Pagamento ao fornecedor registrado." : `Pagamento de ${nomeCotista(rateio)} registrado.`);
        avisarAtualizacaoFinanceiro();
      }
      if (tipo) await atualizar(tipo, lancamentoId);
    } catch (e) {
      setErro(tipo ? "Pagamento salvo. Atualize os lançamentos para ver a situação atual." : userFacingMessage(e, "Falha ao registrar o pagamento."));
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  return <Dialog open={Boolean(lancamento)} onOpenChange={aberto => { if (!aberto && !ocupado) onFechar(); }}>
    <DialogContent
      className="despesas-theme baixa-dialog"
      onEscapeKeyDown={e => { if (ocupado) e.preventDefault(); }}
      onPointerDownOutside={e => { if (ocupado) e.preventDefault(); }}>
      <DialogHeader className="baixa-header">
        <DialogTitle className="baixa-titulo pr-6">
          <Receipt size={20} className="shrink-0 text-primary"/>
          {modoShare ? "Dar baixa cotista – Share" : "Dar baixa cotista"}
        </DialogTitle>
        <DialogDescription className="break-words">
          {lancamento?.descricao || contexto?.lancamento.descricao || "Despesa do cotista"}
        </DialogDescription>
      </DialogHeader>

      <div className="baixa-body">
        {carregando && <div role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin"/> Carregando cotistas…
        </div>}
        {contexto && !carregando && (
          pendentes.length ? <>
            <div className="space-y-2">
              <Label htmlFor="baixa-cotista" className={ROTULO}>Cotista com pagamento pendente</Label>
              <select id="baixa-cotista" className={SELETOR} value={selecionado} disabled={bloqueado} onChange={e => {
                setSelecionado(e.target.value);
                setErro("");
                setMensagem("");
              }}>
                {pendentes.map(r => <option key={r.id} value={r.id}>{nomeCotista(r)}</option>)}
              </select>
              {(lancamento?.fornecedor || documento || vencimento) && <p className="break-words text-xs text-muted-foreground">
                {[lancamento?.fornecedor, documento && `Documento ${documento}`, vencimento && `Vencimento ${dataLegivel(vencimento)}`].filter(Boolean).join(" · ")}
              </p>}
            </div>

            {rateio && parcela && <fieldset disabled={bloqueado} className="min-w-0 space-y-4 rounded-lg border border-border p-3 sm:p-4">
              <legend className="px-1 text-sm font-semibold">{pagoPelaShare ? "Pagamento ao fornecedor" : "Dados do pagamento"}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {!direto && <div className={CAMPOS}>
                  <Label htmlFor="baixa-tipo" className={ROTULO}>Tipo de pagador</Label>
                  <select id="baixa-tipo" className={SELETOR} value={parcela.tipo}
                    onChange={e => alterar({ tipo: e.target.value === "HOLDING" ? "HOLDING" : "COTISTA", pagador: "" })}>
                    <option value="COTISTA">Cotista</option><option value="HOLDING">Holding</option>
                  </select>
                </div>}
                <div className={cn(CAMPOS, direto && "sm:col-span-2")}>
                  <Label htmlFor="baixa-pagador" className={ROTULO}>Quem pagou</Label>
                  <select id="baixa-pagador" className={SELETOR} value={pagoPelaShare || pessoas.some(p => p.id === parcela.pagador) ? parcela.pagador : ""}
                    onChange={e => alterar({ pagador: e.target.value })}>
                    <option value="">Selecione o pagador</option>
                    {disponivelShare && <option value="SHARE">SHARE BRASIL</option>}
                    {pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </div>
                <div className={CAMPOS}>
                  <Label htmlFor="baixa-data" className={ROTULO}>Data do pagamento</Label>
                  <Input id="baixa-data" type="date" className="min-w-0" value={parcela.data} onChange={e => alterar({ data: e.target.value })}/>
                </div>
                <CampoForma id="baixa-forma" valor={parcela.forma} onChange={forma => alterar({ forma })}/>
                <div className={CAMPOS}>
                  <Label htmlFor="baixa-valor" className={ROTULO}>Valor do pagamento (R$)</Label>
                  <Input id="baixa-valor" inputMode="decimal" className="tabular-nums" readOnly={pagoPelaShare}
                    value={pagoPelaShare ? formatarCentavos(valorEmAberto(rateio)) : parcela.valor}
                    onChange={e => alterar({ valor: e.target.value })}/>
                </div>
                {(pagoPelaShare || !direto) && <CampoConta id="baixa-banco"
                  rotulo={pagoPelaShare ? "Conta da Share usada no pagamento" : "Conta que recebeu o pagamento"}
                  contas={pagoPelaShare ? contasShare : contas} valor={parcela.banco} onChange={banco => alterar({ banco })}/>}
              </div>
              <CampoComprovante rotulo="Comprovante do pagamento" anexo={parcela.comprovante} enviando={upload === "fornecedor"}
                onArquivo={f => void anexar("fornecedor", f)} onRemover={() => alterar({ comprovante: undefined })}/>
              <div className={CAMPOS}>
                <Label htmlFor="baixa-obs" className={ROTULO}>Observações</Label>
                <Textarea id="baixa-obs" rows={2} className="min-h-0 resize-y" value={parcela.obs} onChange={e => alterar({ obs: e.target.value })}/>
              </div>
            </fieldset>}

            {pagoPelaShare && parcela && <fieldset disabled={bloqueado} className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/20 p-3 sm:p-4">
              <legend className="px-1 text-sm font-semibold">Reembolso do cliente à Share</legend>
              <div className={CAMPOS}>
                <Label htmlFor="baixa-reembolso-status" className={ROTULO}>Situação do reembolso</Label>
                <select id="baixa-reembolso-status" className={SELETOR} value={parcela.statusReembolso}
                  onChange={e => alterar({ statusReembolso: e.target.value === "PAGO" ? "PAGO" : "PENDENTE" })}>
                  <option value="PENDENTE">Pendente</option>
                  <option value="PAGO">Já recebido</option>
                </select>
              </div>
              {parcela.statusReembolso === "PAGO" ? <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className={CAMPOS}>
                    <Label htmlFor="baixa-recebimento" className={ROTULO}>Data de recebimento</Label>
                    <Input id="baixa-recebimento" type="date" className="min-w-0" value={parcela.recebimento.data}
                      onChange={e => alterarRecebimento({ data: e.target.value })}/>
                  </div>
                  <CampoForma id="baixa-reembolso-forma" valor={parcela.recebimento.forma} onChange={forma => alterarRecebimento({ forma })}/>
                </div>
                <CampoConta id="baixa-reembolso-banco" rotulo="Conta da Share que recebeu o reembolso" contas={contasShare}
                  valor={parcela.recebimento.banco} onChange={banco => alterarRecebimento({ banco })}/>
                <CampoComprovante rotulo="Comprovante do reembolso" anexo={parcela.recebimento.comprovante} enviando={upload === "reembolso"}
                  onArquivo={f => void anexar("reembolso", f)} onRemover={() => alterarRecebimento({ comprovante: undefined })}/>
              </> : <p className="text-sm text-muted-foreground">A saída da Share será baixada. O reembolso do cliente ficará em aberto.</p>}
            </fieldset>}
          </> : <p className="rounded-lg border border-border bg-muted/20 px-4 py-5 text-center text-sm text-muted-foreground">
            Nenhum cotista com pagamento pendente.
          </p>
        )}
        {mensagem && <div role="status" className="baixa-mensagem flex items-start gap-2">
          <CheckCircle2 size={17} className="shrink-0"/> {mensagem}
        </div>}
        {erro && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 p-3 text-sm">
          <AlertCircle size={17} className="shrink-0 text-destructive"/> {erro}
        </div>}
      </div>

      <DialogFooter className="baixa-footer flex-row">
        <Button type="button" variant="outline" disabled={ocupado} onClick={onFechar}>Fechar</Button>
        {(parcela || atualizacaoPendente) && <Button type="button" disabled={carregando || ocupado} onClick={() => void confirmar()}>
          {enviando ? <Loader2 size={16} className="mr-2 animate-spin"/> : <CheckCircle2 size={16} className="mr-2"/>}
          {atualizacaoPendente ? "Atualizar lançamentos" : pagoPelaShare ? "Registrar baixa da Share" : "Confirmar baixa"}
        </Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
