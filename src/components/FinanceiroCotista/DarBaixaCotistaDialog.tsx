import { useEffect, useId, useRef, useState } from "react";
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
import { errorCode, UserFacingError, userFacingMessage } from "@/lib/errors";
import { buscarOpcoesLancamento, formatarCentavos, type LancamentoEconomico, type OpcoesLancamento } from "@/lib/financeiro-share-api";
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

const FORMAS = { PIX: "PIX", TRANSFERENCIA: "Transferência", BOLETO: "Boleto", DINHEIRO: "Dinheiro", CARTAO: "Cartão" };
const ACEITES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SELETOR = "h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const ROTULO = "block text-sm font-medium";
const CAMPOS = "min-w-0 space-y-1.5";
const QUITADOS = ["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO", "RECEBIDO", "CONFIRMADO", "LIQUIDADO", "CANCELADO", "ESTORNO"];
const PAGADORES = [
  { valor: "COTISTA", titulo: "Cotista", detalhe: "Pagamento direto ao fornecedor" },
  { valor: "SHARE", titulo: "Share Brasil", detalhe: "Pagamento pela Share com reembolso do cliente" },
] satisfies OpcaoBaixa<OrigemPagamento>[];
const SITUACOES_REEMBOLSO = [
  { valor: "PENDENTE", titulo: "Pendente", detalhe: "O cliente ainda vai reembolsar a Share" },
  { valor: "PAGO", titulo: "Já recebido", detalhe: "A Share já recebeu o reembolso" },
] satisfies OpcaoBaixa<StatusReembolso>[];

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
const novaParcela = (r: RateioBaixa): Parcela => ({
  data: hoje(), banco: "", forma: "PIX", pagador: r.cotista_id || r.socio_id || "", origem: "COTISTA",
  tipo: "COTISTA", obs: "", valor: valorInput(r), statusReembolso: "PENDENTE",
  recebimento: { data: hoje(), banco: "", forma: "PIX" },
});

type OpcaoBaixa<T> = { valor: T; titulo: string; detalhe: string };

function OpcoesBaixa<T extends string>({ nome, rotulo, opcoes, valor, onChange, disabled }: {
  nome: string; rotulo: string; opcoes: OpcaoBaixa<T>[]; valor: T; onChange: (valor: T) => void; disabled?: boolean;
}) {
  return <fieldset disabled={disabled} className="baixa-opcoes min-w-0">
    <legend className={ROTULO}>{rotulo}</legend>
    <div className="baixa-opcoes-grade">
      {opcoes.map(opcao => (
        <label className="baixa-opcao" key={opcao.valor} data-selecionada={valor === opcao.valor}>
          <input type="radio" className="sr-only" name={nome} value={opcao.valor}
            checked={valor === opcao.valor} onChange={() => onChange(opcao.valor)} />
          <span className="baixa-opcao-indicador" aria-hidden="true" />
          <span><strong>{opcao.titulo}</strong><small>{opcao.detalhe}</small></span>
        </label>
      ))}
    </div>
  </fieldset>;
}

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

export function DarBaixaCotistaDialog({ lancamento, onFechar, onConcluido, fechamento, permiteBaixaShare = false }: Props) {
  const formularioId = useId();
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
  const cotistaPreferido = fechamento?.cotistaId;
  const socioPreferido = fechamento?.cotistas.find(c => c.id === cotistaPreferido)?.socio_id;
  const lancamentoId = lancamento?.id;
  const podeOferecerShare = permiteBaixaShare && Boolean(lancamento?.baixaShare) && tabela !== "rateio_hold";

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
    const carregarOpcoes = !tabela || podeOferecerShare ? buscarOpcoesLancamento().catch(erro => {
      if (!tabela) throw erro;
      return null;
    }) : null;
    Promise.all([carregar, carregarOpcoes]).then(([ctx, opts]) => {
      if (sessao.current !== versao) return;
      const abertos = ctx.rateios.filter(pendente);
      setPagarOutrasPartes(false);
      setContexto(ctx);
      setOpcoes(opts);
      const preferido = abertos.find(r =>
        (cotistaPreferido && r.cotista_id === cotistaPreferido) || (socioPreferido && r.socio_id === socioPreferido),
      );
      setSelecionado((preferido || abertos[0])?.id || "");
      setParcelas(Object.fromEntries(abertos.map(r => [r.id, novaParcela(r)])));
    }).catch(e => {
      if (sessao.current === versao) setErro(userFacingMessage(e, "Falha ao carregar a obrigação."));
    }).finally(() => { if (sessao.current === versao) setCarregando(false); });
    return () => { ++sessao.current; };
  }, [lancamentoId, tabela, cotistaPreferido, socioPreferido, podeOferecerShare]);

  const [pagarOutrasPartes, setPagarOutrasPartes] = useState(false);
  const pendentes = contexto?.rateios.filter(pendente) ?? [];
  const saldoDespesa = pendentes.reduce((total, r) => total + valorEmAberto(r), 0);
  const rateio = pendentes.find(r => r.id === selecionado);
  const parcela = rateio ? parcelas[rateio.id] : undefined;
  const direto = Boolean(tabela) || contexto?.natureza === "PAGAMENTO_DIRETO";
  const disponivelShare = podeOferecerShare && direto && Boolean(rateio?.cotista_id);
  const pagoPelaShare = disponivelShare && parcela?.origem === "SHARE";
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
      setPagarOutrasPartes(false);
      setContexto(ctx);
      setSelecionado(abertos.find(r => r.id === selecionado)?.id ?? abertos[0]?.id ?? "");
      setParcelas(anteriores => Object.fromEntries(abertos.map(r => [
        r.id, r.id === selecionado ? novaParcela(r) : anteriores[r.id] ?? novaParcela(r),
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
          /^\d+([,.]\d{1,2})?$/.test(parcela.valor.trim()) ? Math.round(Number(parcela.valor.replace(",", ".")) * 100) : NaN;
        if (!dataValida(parcela.data)) throw new UserFacingError("Informe uma data de pagamento válida.");
        if (!Number.isSafeInteger(valor) || valor <= 0 || valor > (pagarOutrasPartes && !pagoPelaShare ? saldoDespesa : valorEmAberto(rateio))) {
          throw new UserFacingError("Confira o valor do pagamento para o cotista selecionado.");
        }
        const tentativa = tentativas.current[rateio.id] ??= { chave: crypto.randomUUID() };
        const dados = {
          idempotency_key: tentativa.chave, valor_centavos: valor, data_pagamento: parcela.data,
          forma_pagamento: parcela.forma, observacoes: parcela.obs, comprovante_url: parcela.comprovante?.url,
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
          if (!contasShare.some(c => c.id === parcela.banco)) throw new UserFacingError("Selecione a conta da Share usada para pagar o fornecedor.");
          if (recebido && (!dataValida(recebido.data) || !contasShare.some(c => c.id === recebido.banco))) {
            throw new UserFacingError("Informe a data e a conta em que a Share recebeu o reembolso.");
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
          if (!pessoas.some(p => p.id === parcela.pagador)) throw new UserFacingError("Selecione quem pagou.");
          if (!direto && !contas.some(c => c.id === parcela.banco)) throw new UserFacingError("Selecione a conta que recebeu o pagamento.");
          const pagamento: PagamentoConciliado = {
            ...dados, tipo_pagador: parcela.tipo,
            ...(parcela.tipo === "COTISTA" ? { pagador_cotista_id: parcela.pagador } : { pagador_holding_id: parcela.pagador }),
            conta_bancaria_id: direto ? null : parcela.banco, rateios: (() => {
              let restante = valor;
              return (pagarOutrasPartes ? [rateio, ...pendentes.filter(r => r.id !== rateio.id)] : [rateio])
                .flatMap(r => {
                  const parte = Math.min(restante, valorEmAberto(r));
                  restante -= parte;
                  return parte > 0 ? [{ rateio_id: r.id, valor_centavos: parte }] : [];
                });
            })(),
          };
          salvar(pagamento);
          if (tabela) await confirmarBaixaFechamento(tabela, lancamentoId, pagamento);
          else await confirmarBaixaConciliada(lancamentoId, pagamento);
          tipo = "cotista";
        }
        delete tentativas.current[rateio.id];
        setAtualizacaoPendente(tipo);
        setMensagem(tipo === "share" ? "Pagamento ao fornecedor registrado." : `Pagamento de ${pessoas.find(p => p.id === parcela.pagador)?.nome || nomeCotista(rateio)} registrado.`);
        avisarAtualizacaoFinanceiro();
      }
      if (tipo) await atualizar(tipo, lancamentoId);
    } catch (e) {
      if (!tipo && rateio && e instanceof UserFacingError && [400, 422].includes(e.status ?? 0)) {
        delete tentativas.current[rateio.id];
      }
      const orientacao = errorCode(e) === "categoria_share_vinculada_nao_encontrada"
        ? "Vincule a categoria desta despesa a uma categoria da Share para registrar o reembolso."
        : userFacingMessage(e, "Falha ao registrar o pagamento.");
      setErro(tipo ? "Pagamento salvo. Atualize os lançamentos para ver a situação atual." : orientacao);
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  return <Dialog open={Boolean(lancamento)} onOpenChange={aberto => { if (!aberto && !ocupado) onFechar(); }}>
    <DialogContent
      className="despesas-theme baixa-dialog baixa-dialog-cotista"
      onEscapeKeyDown={e => { if (ocupado) e.preventDefault(); }}
      onPointerDownOutside={e => { if (ocupado) e.preventDefault(); }}>
      <DialogHeader className="baixa-header">
        <DialogTitle className="baixa-titulo pr-6">
          <Receipt size={20} className="shrink-0 text-primary"/>
          {contexto?.natureza === "RECEBIMENTO_SHARE" ? "Registrar recebimento" : "Dar baixa na despesa"}
        </DialogTitle>
        <DialogDescription className="break-words">
          {lancamento?.descricao || contexto?.lancamento.descricao || "Despesa do cotista"}
        </DialogDescription>
      </DialogHeader>

      <form id={formularioId} className="baixa-body" onSubmit={event => {
        event.preventDefault();
        void confirmar();
      }}>
        {carregando && <div role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin"/> Carregando cotistas…
        </div>}
        {contexto && !carregando && (
          pendentes.length ? <>
            <section className="baixa-resumo baixa-resumo-cotista">
              {pendentes.length > 1 ? <>
                <Label htmlFor="baixa-cotista" className={ROTULO}>Cotista com pagamento pendente</Label>
                <select id="baixa-cotista" className={SELETOR} value={selecionado} disabled={bloqueado} onChange={e => {
                  setPagarOutrasPartes(false);
                  setSelecionado(e.target.value);
                  setErro("");
                  setMensagem("");
                }}>
                  {pendentes.map(r => <option key={r.id} value={r.id}>{nomeCotista(r)}</option>)}
                </select>
              </> : rateio && <>
                <span className="text-xs text-muted-foreground">Cotista com pagamento pendente</span>
                <h3>{nomeCotista(rateio)}</h3>
              </>}
              {(lancamento?.fornecedor || documento || vencimento) && <p>
                {[lancamento?.fornecedor, documento && `Documento ${documento}`, vencimento && `Vencimento ${dataLegivel(vencimento)}`].filter(Boolean).join(" · ")}
              </p>}
            </section>

            {disponivelShare && parcela && <OpcoesBaixa
              nome={`${formularioId}-pagador`}
              rotulo="Quem pagou o fornecedor?"
              opcoes={PAGADORES}
              valor={parcela.origem}
              disabled={bloqueado}
              onChange={origem => alterar({ origem, banco: "", comprovante: undefined })}
            />}

            {rateio && parcela && <fieldset disabled={bloqueado} className="baixa-secao min-w-0 space-y-4">
              <legend>{pagoPelaShare ? "Pagamento ao fornecedor" : "Dados do pagamento"}</legend>
              {!pagoPelaShare && pendentes.length > 1 && <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={pagarOutrasPartes} onChange={e => {
                  setPagarOutrasPartes(e.target.checked);
                  alterar({ valor: (e.target.checked ? saldoDespesa / 100 : valorEmAberto(rateio) / 100).toFixed(2) });
                }}/>
                <span>Este pagador também está pagando a parte de outros cotistas.
                  <span className="block text-xs text-muted-foreground">Pode pagar todo o saldo da despesa. O rateio é mantido e o balanço credita o pagamento a quem pagou.</span>
                </span>
              </label>}
              <div className="baixa-campos">
                {!direto && <div className={CAMPOS}>
                  <Label htmlFor="baixa-tipo" className={ROTULO}>Tipo de pagador</Label>
                  <select id="baixa-tipo" className={SELETOR} value={parcela.tipo}
                    onChange={e => alterar({ tipo: e.target.value === "HOLDING" ? "HOLDING" : "COTISTA", pagador: "" })}>
                    <option value="COTISTA">Cotista</option><option value="HOLDING">Holding</option>
                  </select>
                </div>}
                {!pagoPelaShare && <div className={cn(CAMPOS, direto && "baixa-campo-inteiro")}>
                  <Label htmlFor="baixa-pagador" className={ROTULO}>{direto ? "Cotista pagador" : "Quem pagou"}</Label>
                  <select id="baixa-pagador" className={SELETOR} value={pessoas.some(p => p.id === parcela.pagador) ? parcela.pagador : ""}
                    onChange={e => alterar({ pagador: e.target.value })}>
                    <option value="">Selecione o pagador</option>
                    {pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </div>}
                <DataLancamentoField
                  id="baixa-data"
                  label="DATA DO PAGAMENTO"
                  value={parcela.data}
                  onChange={data => alterar({ data })}
                  disabled={bloqueado}
                  inputClassName={`${SELETOR} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                />
                <CampoForma id="baixa-forma" valor={parcela.forma} onChange={forma => alterar({ forma })}/>
                <div className={CAMPOS}>
                  <Label htmlFor="baixa-valor" className={ROTULO}>{pagoPelaShare ? "Valor ao fornecedor" : "Valor do pagamento (R$)"}</Label>
                  <Input id="baixa-valor" inputMode="decimal" className="tabular-nums" readOnly={pagoPelaShare}
                    value={pagoPelaShare ? formatarCentavos(valorEmAberto(rateio)) : parcela.valor}
                    onChange={e => alterar({ valor: e.target.value })}/>
                </div>
                {(pagoPelaShare || !direto) && <CampoConta id="baixa-banco"
                  rotulo={pagoPelaShare ? "Conta da Share usada no pagamento" : "Conta que recebeu o pagamento"}
                  contas={pagoPelaShare ? contasShare : contas} valor={parcela.banco} onChange={banco => alterar({ banco })}/>}
              </div>
              {pagoPelaShare && !contasShare.length && <p role="status" className="baixa-nota">
                {opcoes ? "Cadastre uma conta bancária ativa da Share para registrar esta baixa." : "As contas da Share não puderam ser carregadas. Reabra a baixa para tentar novamente."}
              </p>}
              <CampoComprovante rotulo="Comprovante do pagamento" anexo={parcela.comprovante} enviando={upload === "fornecedor"}
                onArquivo={f => void anexar("fornecedor", f)} onRemover={() => alterar({ comprovante: undefined })}/>
              <div className={CAMPOS}>
                <Label htmlFor="baixa-obs" className={ROTULO}>Observações</Label>
                <Textarea id="baixa-obs" rows={2} className="min-h-0 resize-y" value={parcela.obs} onChange={e => alterar({ obs: e.target.value })}/>
              </div>
            </fieldset>}

            {pagoPelaShare && parcela && <fieldset disabled={bloqueado} className="baixa-secao min-w-0 space-y-4">
              <legend>Reembolso do cliente à Share</legend>
              <OpcoesBaixa nome={`${formularioId}-reembolso`} rotulo="Situação do reembolso" opcoes={SITUACOES_REEMBOLSO}
                valor={parcela.statusReembolso} onChange={statusReembolso => alterar({ statusReembolso })} />
              {parcela.statusReembolso === "PAGO" ? <>
                <div className="baixa-campos">
                  <DataLancamentoField
                    id="baixa-recebimento"
                    label="DATA DE RECEBIMENTO"
                    value={parcela.recebimento.data}
                    onChange={data => alterarRecebimento({ data })}
                    disabled={bloqueado}
                    inputClassName={`${SELETOR} tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                  />
                  <CampoForma id="baixa-reembolso-forma" valor={parcela.recebimento.forma} onChange={forma => alterarRecebimento({ forma })}/>
                  <div className="baixa-campo-inteiro">
                    <CampoConta id="baixa-reembolso-banco" rotulo="Conta da Share que recebeu o reembolso" contas={contasShare}
                      valor={parcela.recebimento.banco} onChange={banco => alterarRecebimento({ banco })}/>
                  </div>
                </div>
                <CampoComprovante rotulo="Comprovante do reembolso" anexo={parcela.recebimento.comprovante} enviando={upload === "reembolso"}
                  onArquivo={f => void anexar("reembolso", f)} onRemover={() => alterarRecebimento({ comprovante: undefined })}/>
              </> : <p className="baixa-nota">A Share registra a saída ao fornecedor e fica com o reembolso a receber do cliente.</p>}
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
      </form>

      <DialogFooter className="baixa-footer flex-row">
        <Button type="button" variant="outline" disabled={ocupado} onClick={onFechar}>Fechar</Button>
        {(parcela || atualizacaoPendente) && <Button type="submit" form={formularioId}
          disabled={carregando || ocupado || (!atualizacaoPendente && pagoPelaShare && !contasShare.length)}>
          {enviando ? <Loader2 size={16} className="animate-spin"/> : <CheckCircle2 size={16}/>}
          {atualizacaoPendente ? "Atualizar lançamentos" : "Confirmar baixa"}
        </Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

