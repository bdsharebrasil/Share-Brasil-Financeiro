import { TransientNotice } from "@/components/ui/transient-notice";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { userFacingMessage } from "@/lib/errors";
import { FlipCardBaixa } from "@/components/financeiro-design/FlipCardBaixa";
import { useRef, useState } from "react";
import { ArrowDownToLine, CalendarClock, CheckCircle2, CircleDollarSign } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import {
  enviarComprovantePagamento,
  enviarComprovanteRecebimento,
  type ContaBancaria,
} from "@/lib/financeiro-share-api";
import { enviarAnexoEnvioPagamento } from "@/lib/colaborador-api";
import type { ContaAPagar } from "./tipos";

interface FlipCardBaixaProps {
  conta: any;
  onSalvar: (dados: any) => Promise<void>;
  userId?: string;
  userNomeExibicao?: string;
}

interface DadosBaixa {
  dataPagamento: string;
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovantePagamentoUrl?: string;
  observacoes?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
}

interface ModalContaAPagarProps {
  conta: ContaAPagar;
  direcao?: "ENTRADA" | "SAIDA";
  aberto: boolean;
  onFechar: () => void;
  onConfirmar: (dados: DadosBaixa) => Promise<void>;
  onAgendarPagamento?: (dataVencimento: string) => Promise<void>;
  contasBancarias: ContaBancaria[];
  progresso?: string;
}

const FORMAS_PAGAMENTO = ["PIX", "Transferência", "Boleto", "Dinheiro", "Cartão", "Débito automático"];
const TIPOS_COMPROVANTE = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const LIMITE_COMPROVANTE = 10 * 1024 * 1024;

function hoje() {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

const today = hoje;

function nomeConta(conta: ContaBancaria) {
  return [conta.banco, conta.numero_conta].filter(Boolean).join(" · ") || "Conta bancária";
}

function dataLegivel(valor: string | null | undefined) {
  if (!valor) return "Não informada";
  const data = new Date(`${valor.slice(0, 10)}T12:00:00`);
  return Number.isNaN(data.getTime()) ? valor : new Intl.DateTimeFormat("pt-BR").format(data);
}

export function ModalContaAPagar({
  conta,
  direcao = "SAIDA",
  aberto,
  onFechar,
  onConfirmar,
  onAgendarPagamento,
  contasBancarias,
  progresso,
}: ModalContaAPagarProps) {
  const ehEntrada = direcao === "ENTRADA";
  const acao = ehEntrada ? "recebimento" : "pagamento";
  const contaInicial = contasBancarias.find((item) => item.id === conta.contaBancariaId)
    ?? contasBancarias.find((item) => nomeConta(item) === conta.bancoPagamento);
  const ehLancamentoDireto = conta.fonteLancamento === true && (conta.lancamentoId ?? conta.id) === conta.id;
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [dataNovoVencimento, setDataNovoVencimento] = useState(conta.dataVencimento?.slice(0, 10) || hoje());
  const [contaBancariaId, setContaBancariaId] = useState(contaInicial?.id ?? "");
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl ?? "");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [observacoes, setObservacoes] = useState("");
  const [valorEfetivo, setValorEfetivo] = useState(() => Number(conta.valor || 0).toFixed(2));
  const [motivoDivergencia, setMotivoDivergencia] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const originalCentavos = Math.round(Number(conta.valor || 0) * 100);
  const efetivoCentavos = /^\d+(?:[.,]\d{1,2})?$/.test(valorEfetivo.trim())
    ? Math.round(Number(valorEfetivo.replace(",", ".")) * 100)
    : NaN;
  const diferencaCentavos = efetivoCentavos - originalCentavos;
  const valorValido = Number.isSafeInteger(efetivoCentavos) && efetivoCentavos > 0;
  const formatarCentavos = (valor: number) => (valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const [enviando, setEnviando] = useState(false);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const trava = useRef(false);

  async function selecionarComprovante(arquivoSelecionado?: File): Promise<string | undefined> {
    if (!arquivoSelecionado) return undefined;
    if (!TIPOS_COMPROVANTE.includes(arquivoSelecionado.type)) {
      setErro(`O comprovante deve ser ${TIPOS_COMPROVANTE.join(", ")}.`);
      return undefined;
    }
    if (arquivoSelecionado.size > LIMITE_COMPROVANTE) {
      setErro(`O comprovante deve ter no máximo ${LIMITE_COMPROVANTE / (1024 * 1024)} MB.`);
      return undefined;
    }
    setErro(null);
    setArquivo(arquivoSelecionado);
    setEnviandoComprovante(true);
    try {
      const resultado = ehLancamentoDireto
        ? await enviarAnexoEnvioPagamento(arquivoSelecionado, `baixa-${conta.id}`)
        : ehEntrada
          ? await enviarComprovanteRecebimento(conta.id, arquivoSelecionado)
          : await enviarComprovantePagamento(conta.id, arquivoSelecionado);
      setComprovanteUrl(resultado.url);
      return resultado.url;
    } catch (error) {
      setArquivo(null);
      setErro(userFacingMessage(error, "Não foi possível enviar o comprovante."));
    } finally {
      setEnviandoComprovante(false);
    }
  }

  async function confirmar() {
    if (trava.current) return;
    const dataValida = new Date(`${dataPagamento}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataPagamento) || !Number.isFinite(dataValida.getTime()) || dataValida.toISOString().slice(0, 10) !== dataPagamento) {
      setErro(`Informe uma data de ${acao} válida.`);
      return;
    }
    if (!contaSelecionada) {
      setErro(`Selecione a conta bancária usada no ${acao}.`);
      return;
    }
    if (arquivo && !comprovanteUrl) {
      setErro("Aguarde o envio do comprovante antes de confirmar.");
      return;
    }
    if (!valorValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim())) {
      setErro(!valorValido ? "Informe um valor efetivo válido e maior que zero." : "Explique o motivo da divergência do valor.");
      return;
    }
    trava.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await onConfirmar({
        dataPagamento,
        bancoPagamento: nomeConta(contaSelecionada),
        contaBancariaId,
        formaPagamento,
        comprovantePagamentoUrl: comprovanteUrl || undefined,
        observacoes: observacoes.trim() || undefined,
        valorEfetivoBaixaCentavos: diferencaCentavos !== 0 ? efetivoCentavos : undefined,
        motivoDivergenciaBaixa: diferencaCentavos !== 0 ? motivoDivergencia.trim() : undefined,
      });
    } catch (error) {
      setErro(userFacingMessage(error, "Falha ao dar baixa na conta."));
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  async function agendarPagamento() {
    if (!onAgendarPagamento) return;
    const dataValida = new Date(`${dataNovoVencimento}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNovoVencimento) || !Number.isFinite(dataValida.getTime()) || dataValida.toISOString().slice(0, 10) !== dataNovoVencimento) {
      setErro("Informe uma data prevista válida.");
      return;
    }
    if (dataNovoVencimento === conta.dataVencimento?.slice(0, 10)) {
      setErro("Escolha uma data diferente do vencimento atual.");
      return;
    }
    setAgendando(true);
    setErro(null);
    try {
      await onAgendarPagamento(dataNovoVencimento);
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível agendar o pagamento."));
    } finally {
      setAgendando(false);
    }
  }

  const ocupada = enviando || enviandoComprovante || agendando;
  const contas = contasBancarias
    .filter((item) => item.ativo !== false && item.ativo !== 0)
    .map((item) => ({ id: item.id, label: rotuloFinanceiro(nomeConta(item)) }));
  const contaSelecionada = contasBancarias.find((item) => item.id === contaBancariaId);
  const moeda = Number(conta.valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  return (
    <Dialog open={aberto} onOpenChange={(valor) => { if (!valor && !ocupada) onFechar(); }}>
      <DialogContent
        className="despesas-theme baixa-dialog"
        aria-busy={ocupada}
        onEscapeKeyDown={(evento) => { if (ocupada) evento.preventDefault(); }}
        onPointerDownOutside={(evento) => { if (ocupada) evento.preventDefault(); }}
      >
        <DialogHeader className="baixa-header">
          <p className="baixa-kicker">Financeiro Share · {ehEntrada ? "Entrada" : "Saída"}{progresso ? ` · ${progresso}` : ""}</p>
          <DialogTitle className="baixa-titulo">{ehEntrada ? <ArrowDownToLine size={20}/> : <CircleDollarSign size={20}/>}Registrar {acao}</DialogTitle>
          <DialogDescription>Informe os dados do {acao} e confirme a baixa.</DialogDescription>
        </DialogHeader>

        <div className="baixa-body">
          {/* O card de baixa agora é o FlipCardBaixa - substitui o BaixaResumo */}
          <FlipCardBaixa
            conta={{
              ...conta,
              aeronave: conta.aeronaveMatricula,
              direcionadaPara: conta.cotistaNome || conta.cotista || conta.colaboradorNome,
              subcategoria: conta.grupoCategoria,
              anexos: conta.anexos,
              tipoRateio: conta.tipoCaixa === "HOLDING" ? "Holding" : undefined,
            }}
            contasBancarias={contasBancarias}
            onComprovante={(file) => selecionarComprovante(file)}
            onSalvar={async (dados) => {
              // Mapear dados do flip card para o formato esperado por onConfirmar
              const dadosFormatados = {
                dataPagamento: dados.dataPagamento || today(),
                bancoPagamento: dados.bancoPagamento || '',
                contaBancariaId: dados.contaBancariaId || '',
                formaPagamento: dados.formaPagamento || 'PIX',
                comprovantePagamentoUrl: dados.comprovanteUrl || undefined,
                observacoes: dados.observacoes || undefined,
                valorEfetivoBaixaCentavos: undefined,
                motivoDivergenciaBaixa: undefined,
              };
              await onConfirmar(dadosFormatados);
            }}
          />

          {!ehEntrada && onAgendarPagamento && (
            <section className="baixa-secao space-y-3">
              <div className="flex items-start gap-2">
                <CalendarClock size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Não vai pagar hoje?</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Agende outra data. A despesa continuará em aberto e não será baixada.</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1">
                  <Label htmlFor={`novo-vencimento-${conta.id}`} className="baixa-rotulo">Nova data prevista</Label>
                  <Input id={`novo-vencimento-${conta.id}`} type="date" min={hoje()} value={dataNovoVencimento} onChange={(evento) => setDataNovoVencimento(evento.target.value)} disabled={ocupada} className="min-h-11 bg-card text-foreground" />
                </div>
                <Button type="button" variant="outline" onClick={() => void agendarPagamento()} disabled={ocupada || !dataNovoVencimento} className="min-h-11 shrink-0">
                  {agendando ? "Salvando..." : "Agendar outra data"}
                </Button>
              </div>
            </section>
          )}
          <fieldset disabled={ocupada} className="min-w-0 space-y-3">
            <section className="baixa-secao space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Dados do {acao}</h3>
              <div className="baixa-campos">
                <div className="min-w-0 space-y-1">
                  <Label htmlFor={`data-${acao}`} className="baixa-rotulo">Data do {acao}</Label>
                  <Input id={`data-${acao}`} type="date" value={dataPagamento} onChange={(evento) => setDataPagamento(evento.target.value)} className="min-h-11 min-w-0 bg-card text-foreground" />
                </div>
                <div className="min-w-0 space-y-1">
                  <Label htmlFor={`conta-${acao}`} className="baixa-rotulo">Conta bancária</Label>
                  <SearchableCombobox
                    id={`conta-${acao}`}
                    items={contas}
                    value={contaBancariaId}
                    onChange={setContaBancariaId}
                    placeholder="Selecione a conta"
                    searchPlaceholder="Buscar banco ou conta…"
                    emptyMessage="Nenhuma conta bancária ativa encontrada."
                    wrapSelectedLabel
                    className="min-h-11 min-w-0 bg-card text-foreground"
                  />
                </div>
                <div className="min-w-0 space-y-1 baixa-campo-inteiro">
                  <Label htmlFor={`forma-${acao}`} className="baixa-rotulo">Forma de {acao}</Label>
                  <SearchableCombobox
                    id={`forma-${acao}`}
                    items={FORMAS_PAGAMENTO.map((forma) => ({ id: forma, label: forma }))}
                    value={formaPagamento}
                    onChange={setFormaPagamento}
                    placeholder="Selecione a forma"
                    searchPlaceholder="Buscar forma…"
                    emptyMessage="Nenhuma forma encontrada."
                  />
                </div>
              </div>
            </section>

            <section className="baixa-secao space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Conciliação do valor</h3>
              <Label htmlFor={`valor-efetivo-${conta.id}`} className="baixa-rotulo">{ehEntrada ? "Valor efetivamente recebido (R$)" : "Valor efetivamente pago (R$)"}</Label>
              <Input id={`valor-efetivo-${conta.id}`} inputMode="decimal" value={valorEfetivo} onChange={(evento) => setValorEfetivo(evento.target.value)} className="bg-card text-foreground tabular-nums" />
              {valorValido && diferencaCentavos !== 0 && <>\n                <p className="text-sm font-semibold text-foreground">{diferencaCentavos > 0 ? "Acréscimo" : "Desconto"}: {formatarCentavos(Math.abs(diferencaCentavos))}</p>\n                <Label htmlFor={`motivo-divergencia-${conta.id}`} className="baixa-rotulo">Motivo da divergência (obrigatório)</Label>\n                <Textarea id={`motivo-divergencia-${conta.id}`} value={motivoDivergencia} onChange={(evento) => setMotivoDivergencia(evento.target.value)} rows={2} placeholder="Ex.: taxa do boleto ou desconto à vista" required className="bg-card text-foreground" />\n                <p className="text-xs text-muted-foreground">O valor original permanece registrado; a baixa considera o valor efetivo.</p>\n              </>}\n            </section>

            <AnexosDinamicos inline label="Comprovante" file={arquivo} disabled={ocupada} uploading={enviandoComprovante}
              existingUrl={comprovanteUrl || null} existingName={comprovanteUrl ? "Comprovante anexado" : null}
              accept={TIPOS_COMPROVANTE.join(",")} maxSizeMb={10}
              onFileChange={(file) => { if (file) void selecionarComprovante(file); else { setArquivo(null); setComprovanteUrl(""); } }} />

            <section className="space-y-1">
              <Label htmlFor={`observacoes-${acao}-${conta.id}`} className="baixa-rotulo">Observações do {acao}</Label>
              <Textarea id={`observacoes-${acao}-${conta.id}`} value={observacoes} onChange={(evento) => setObservacoes(evento.target.value)} rows={2} className="min-h-14 border-border bg-card text-foreground" placeholder="Detalhes adicionais para conferência" />
            </section>
            {erro && <TransientNotice status="error"><p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{erro}</p></TransientNotice>}
          </fieldset>
        </div>

        <DialogFooter className="baixa-footer">
          <div className="mr-auto !w-auto"><p className="text-xs text-muted-foreground">Total da baixa</p><p className="baixa-total-rodape">{valorValido ? formatarCentavos(efetivoCentavos) : "—"}</p></div>
          <Button variant="ghost" onClick={onFechar} disabled={ocupada} className="text-muted-foreground dark:text-slate-300 hover:bg-white/[.05]">Cancelar</Button>
          <Button onClick={() => void confirmar()} disabled={ocupada || !contaBancariaId || !valorValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim())} className="gap-2 bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
            {enviando ? "Confirmando…" : <><CheckCircle2 size={16} />Confirmar {acao}</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
