import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Repeat2 } from "lucide-react";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import { userFacingMessage } from "@/lib/errors";
import {
  enviarComprovantePagamento,
  enviarComprovanteRecebimento,
  type ContaBancaria,
} from "@/lib/financeiro-share-api";
import { enviarAnexoEnvioPagamento } from "@/lib/colaborador-api";
import type { ContaAPagar } from "@/components/financeiro-share/tipos";
import "./flip-card-baixa.css";

export interface DadosBaixaFlip {
  dataPagamento: string;
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovantePagamentoUrl?: string;
  observacoes?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
  registradoPorId?: string;
  registradoPorNome?: string;
}

interface RateioLinha {
  cotista_id?: string | null;
  cotista_nome?: string | null;
  cotista?: string | null;
  percentual?: number | null;
  valor_rateado_centavos?: number | null;
  valor_centavos?: number | null;
}

export interface FlipCardBaixaProps {
  conta: ContaAPagar & { rateios?: RateioLinha[] };
  direcao?: "ENTRADA" | "SAIDA";
  contasBancarias: ContaBancaria[];
  onSalvar: (dados: DadosBaixaFlip) => Promise<void>;
  ocupada?: boolean;
  userId?: string;
  userNomeExibicao?: string;
  progresso?: string;
}

const FORMAS_PAGAMENTO = ["PIX", "Transferência", "Boleto", "Dinheiro", "Cartão", "Débito automático"];
const TIPOS_COMPROVANTE = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const LIMITE_COMPROVANTE = 10 * 1024 * 1024;

function hojeIso() {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function nomeConta(conta: ContaBancaria) {
  return [conta.banco, conta.numero_conta].filter(Boolean).join(" · ") || "Conta bancária";
}

function formatarData(valor: string | null | undefined) {
  if (!valor) return "Não informada";
  const data = new Date(`${valor.slice(0, 10)}T12:00:00`);
  return Number.isNaN(data.getTime()) ? valor : new Intl.DateTimeFormat("pt-BR").format(data);
}

function formatarMoeda(valor: number) {
  return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function FlipCardBaixa({
  conta,
  direcao = "SAIDA",
  contasBancarias,
  onSalvar,
  ocupada = false,
  userId,
  userNomeExibicao,
  progresso,
}: FlipCardBaixaProps) {
  const ehEntrada = direcao === "ENTRADA";
  const acao = ehEntrada ? "recebimento" : "pagamento";
  const [virada, setVirada] = useState(false);

  const contaInicial = contasBancarias.find((item) => item.id === conta.contaBancariaId)
    ?? contasBancarias.find((item) => nomeConta(item) === conta.bancoPagamento);
  const ehLancamentoDireto = conta.fonteLancamento === true && (conta.lancamentoId ?? conta.id) === conta.id;

  const [dataPagamento, setDataPagamento] = useState(hojeIso);
  const [contaBancariaId, setContaBancariaId] = useState(contaInicial?.id ?? "");
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [comprovanteUrl, setComprovanteUrl] = useState(conta.comprovantePagamentoUrl ?? "");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [observacoes, setObservacoes] = useState("");
  const [valorEfetivo, setValorEfetivo] = useState(() => Number(conta.valor || 0).toFixed(2));
  const [motivoDivergencia, setMotivoDivergencia] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const trava = useRef(false);

  const originalCentavos = Math.round(Number(conta.valor || 0) * 100);
  const efetivoCentavos = /^\d+(?:[.,]\d{1,2})?$/.test(valorEfetivo.trim())
    ? Math.round(Number(valorEfetivo.replace(",", ".")) * 100)
    : NaN;
  const diferencaCentavos = efetivoCentavos - originalCentavos;
  const valorValido = Number.isSafeInteger(efetivoCentavos) && efetivoCentavos > 0;
  const contaSelecionada = contasBancarias.find((item) => item.id === contaBancariaId);
  const bloqueada = ocupada || enviando || enviandoComprovante;

  const contasOpcoes = useMemo(
    () => contasBancarias
      .filter((item) => item.ativo !== false && item.ativo !== 0)
      .map((item) => ({ id: item.id, label: rotuloFinanceiro(nomeConta(item)) })),
    [contasBancarias],
  );

  const rateios = conta.rateios ?? [];
  const totalPercentual = rateios.reduce((soma, linha) => soma + Number(linha.percentual ?? 0), 0);

  async function selecionarComprovante(arquivoSelecionado?: File) {
    if (!arquivoSelecionado) return;
    if (!TIPOS_COMPROVANTE.includes(arquivoSelecionado.type)) {
      setErro(`O comprovante deve ser ${TIPOS_COMPROVANTE.join(", ")}.`);
      return;
    }
    if (arquivoSelecionado.size > LIMITE_COMPROVANTE) {
      setErro(`O comprovante deve ter no máximo ${LIMITE_COMPROVANTE / (1024 * 1024)} MB.`);
      return;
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
    } catch (error) {
      setArquivo(null);
      setErro(userFacingMessage(error, "Não foi possível enviar o comprovante."));
    } finally {
      setEnviandoComprovante(false);
    }
  }

  async function salvar() {
    if (trava.current || bloqueada) return;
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
      await onSalvar({
        dataPagamento,
        bancoPagamento: nomeConta(contaSelecionada),
        contaBancariaId,
        formaPagamento,
        comprovantePagamentoUrl: comprovanteUrl || undefined,
        observacoes: observacoes.trim() || undefined,
        valorEfetivoBaixaCentavos: diferencaCentavos !== 0 ? efetivoCentavos : undefined,
        motivoDivergenciaBaixa: diferencaCentavos !== 0 ? motivoDivergencia.trim() : undefined,
        registradoPorId: userId,
        registradoPorNome: userNomeExibicao,
      });
    } catch (error) {
      setErro(userFacingMessage(error, "Falha ao dar baixa na conta."));
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  return (
    <div className={`flip-baixa ${virada ? "virado" : ""}`} aria-busy={bloqueada}>
      <div className="flip-baixa-inner">
        {/* ---------- FRENTE ---------- */}
        <div className="flip-baixa-frente">
          <div className="flip-baixa-topo">
            <div>
              <h3>{rotuloFinanceiro(conta.descricao || conta.categoriaNome || (ehEntrada ? "Entrada a receber" : "Conta a pagar"))}</h3>
              <p>{conta.fornecedor || "Fornecedor não informado"}</p>
            </div>
            <div className="flip-baixa-valor">
              <span>{ehEntrada ? "Valor da entrada" : "Valor da saída"}</span>
              <strong>{formatarMoeda(conta.valor)}</strong>
            </div>
          </div>

          <dl className="flip-baixa-fatos">
            <div><dt>Vencimento</dt><dd>{formatarData(conta.dataVencimento)}</dd></div>
            <div><dt>Categoria</dt><dd>{rotuloFinanceiro(conta.categoriaNome || "—")}</dd></div>
            <div><dt>Situação</dt><dd>{conta.status || "Em aberto"}</dd></div>
            <div><dt>Quem registra</dt><dd>{userNomeExibicao || "—"}</dd></div>
          </dl>

          <div className="flip-baixa-topo" style={{ marginBottom: 6 }}>
            <h4 className="flip-baixa-secao-titulo" style={{ margin: 0 }}>Dados do {acao}</h4>
            <button
              type="button"
              className="flip-baixa-virar"
              onClick={() => setVirada((v) => !v)}
              disabled={bloqueada}
            >
              <Repeat2 size={14} /> Ver rateio
            </button>
          </div>

          <fieldset disabled={bloqueada} className="min-w-0 space-y-3" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="baixa-campos">
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`data-${acao}-${conta.id}`} className="baixa-rotulo">Data do {acao}</Label>
                <Input id={`data-${acao}-${conta.id}`} type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} className="min-h-11 min-w-0 bg-card text-foreground" />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`conta-${acao}-${conta.id}`} className="baixa-rotulo">Conta bancária</Label>
                <SearchableCombobox
                  id={`conta-${acao}-${conta.id}`}
                  items={contasOpcoes}
                  value={contaBancariaId}
                  onChange={setContaBancariaId}
                  placeholder="Selecione a conta"
                  searchPlaceholder="Buscar banco ou conta…"
                  emptyMessage="Nenhuma conta bancária ativa encontrada."
                  wrapSelectedLabel
                  className="min-h-11 min-w-0 bg-card text-foreground"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`forma-${acao}-${conta.id}`} className="baixa-rotulo">Forma de {acao}</Label>
                <SearchableCombobox
                  id={`forma-${acao}-${conta.id}`}
                  items={FORMAS_PAGAMENTO.map((forma) => ({ id: forma, label: forma }))}
                  value={formaPagamento}
                  onChange={setFormaPagamento}
                  placeholder="Selecione a forma"
                  searchPlaceholder="Buscar forma…"
                  emptyMessage="Nenhuma forma encontrada."
                  className="min-h-11 min-w-0 bg-card text-foreground"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor={`valor-efetivo-${conta.id}`} className="baixa-rotulo">
                {ehEntrada ? "Valor efetivamente recebido (R$)" : "Valor efetivamente pago (R$)"}
              </Label>
              <Input id={`valor-efetivo-${conta.id}`} inputMode="decimal" value={valorEfetivo} onChange={(e) => setValorEfetivo(e.target.value)} className="bg-card text-foreground tabular-nums" />
              {valorValido && diferencaCentavos !== 0 && (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    {diferencaCentavos > 0 ? "Acréscimo" : "Desconto"}: {formatarMoeda(Math.abs(diferencaCentavos) / 100)}
                  </p>
                  <Label htmlFor={`motivo-divergencia-${conta.id}`} className="baixa-rotulo">Motivo da divergência (obrigatório)</Label>
                  <Textarea id={`motivo-divergencia-${conta.id}`} value={motivoDivergencia} onChange={(e) => setMotivoDivergencia(e.target.value)} rows={2} placeholder="Ex.: taxa do boleto ou desconto à vista" required className="bg-card text-foreground" />
                </>
              )}
            </div>

            <AnexosDinamicos
              inline
              label="Comprovante"
              file={arquivo}
              disabled={bloqueada}
              uploading={enviandoComprovante}
              existingUrl={comprovanteUrl || null}
              existingName={comprovanteUrl ? "Comprovante anexado" : null}
              accept={TIPOS_COMPROVANTE.join(",")}
              maxSizeMb={10}
              onFileChange={(file) => {
                if (file) void selecionarComprovante(file);
                else { setArquivo(null); setComprovanteUrl(""); }
              }}
            />

            <div className="space-y-1">
              <Label htmlFor={`observacoes-${acao}-${conta.id}`} className="baixa-rotulo">Observações do {acao}</Label>
              <Textarea id={`observacoes-${acao}-${conta.id}`} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} className="min-h-14 border-border bg-card text-foreground" placeholder="Detalhes adicionais para conferência" />
            </div>
          </fieldset>

          {erro && (
            <p role="alert" className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">
              {erro}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Total da baixa</p>
              <p className="baixa-total-rodape">{valorValido ? formatarMoeda(efetivoCentavos / 100) : "—"}</p>
            </div>
            <Button
              onClick={() => void salvar()}
              disabled={bloqueada || !contaBancariaId || !valorValido || (diferencaCentavos !== 0 && !motivoDivergencia.trim())}
              className="gap-2 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {enviando ? "Confirmando…" : <><CheckCircle2 size={16} />Confirmar {acao}</>}
            </Button>
          </div>
          {progresso && <p className="mt-1 text-xs text-muted-foreground">{progresso}</p>}
        </div>

        {/* ---------- VERSO ---------- */}
        <div className="flip-baixa-verso">
          <div className="flip-baixa-topo">
            <div>
              <h3>Rateio</h3>
              <p>{rateios.length ? `${rateios.length} participante(s)` : "Sem rateio vinculado"}</p>
            </div>
            <button type="button" className="flip-baixa-virar" onClick={() => setVirada((v) => !v)} disabled={bloqueada}>
              <Repeat2 size={14} /> Voltar
            </button>
          </div>

          {rateios.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Esta despesa não tem rateio por cotista — é uma obrigação direta da Share.
            </p>
          ) : (
            <>
              {rateios.map((linha, indice) => (
                <div className="flip-baixa-rateio-item" key={linha.cotista_id ?? indice}>
                  <span>{linha.cotista_nome || linha.cotista || "Cotista não informado"}</span>
                  <span>
                    {linha.percentual != null ? `${Number(linha.percentual).toFixed(1)}%` : "—"}
                    {linha.valor_rateado_centavos != null || linha.valor_centavos != null
                      ? ` · ${formatarMoeda(Number(linha.valor_rateado_centavos ?? linha.valor_centavos ?? 0) / 100)}`
                      : ""}
                  </span>
                </div>
              ))}
              <div className="flip-baixa-rateio-total">
                <span>Total</span>
                <span>{totalPercentual.toFixed(1)}%</span>
              </div>
            </>
          )}

          <p className="mt-3 text-xs text-muted-foreground">
            Vencimento: {formatarData(conta.dataVencimento)} · Valor: {formatarMoeda(conta.valor)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default FlipCardBaixa;
