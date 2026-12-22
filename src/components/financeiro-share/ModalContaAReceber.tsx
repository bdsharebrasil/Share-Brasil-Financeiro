import { TransientNotice } from "@/components/ui/transient-notice";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { userFacingMessage } from "@/lib/errors";
import { BaixaResumo } from "@/components/financeiro-design/BaixaResumo";
import { FlipCardFlow } from "@/components/financeiro-design/FlipCardFlow";
import { useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Plus,
  Trash2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SearchableCombobox } from '@/components/ui/searchableCombobox';
import { avisarAtualizacaoFinanceiro } from '@/lib/baixa-conciliada-api';

import { enviarComprovanteRecebimento, type ContaBancaria } from '../../lib/financeiro-share-api';
import type { ContaAReceber } from './tipos';
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type TipoPagador = 'COTISTA' | 'SHARE' | 'HOLDING';
export type SaidaPagamento = 'DGA_BRADESCO' | 'CONTA_COTISTA';
type RateioInput = { rateio_id: string; valor_centavos: number };

export type DadosBaixaReceber = {
  dataRecebimento?: string;
  bancoRecebimento?: string;
  formaPagamento?: string;
  comprovanteRecebimentoUrl?: string;
  observacoes?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
  pagamentos: Array<{
    idempotency_key: string;
    data_pagamento: string;
    conta_bancaria_id: string;
    comprovante_url?: string | null;
    forma_pagamento?: string | null;
    observacoes?: string | null;
    tipo_pagador: TipoPagador;
    pagador_cotista_id?: string;
    pagador_holding_id?: string;
    saida_pagamento?: SaidaPagamento;
    valor_centavos: number;
    rateios: RateioInput[];
  }>;
};

interface ModalContaAReceberProps {
  conta: ContaAReceber;
  aberto: boolean;
  onFechar: () => void;
  onConfirmar: (dados: DadosBaixaReceber) => Promise<void>;
  contasBancarias: ContaBancaria[];
  progresso?: string;
  entradaReembolsoShare?: boolean;
}

type Opcao = { id: string; label: string };
type Rateio = { id: string; nome: string; previsto: number; recebido: number };
type Pagamento = {
  chave: string;
  pagador: '' | 'COTISTA' | 'HOLDING';
  valor: string;
  data: string;
  banco: string;
  forma: string;
  saidaPagamento: '' | SaidaPagamento;
  arquivo: File | null;
  rateios: Record<string, string>;
};

type EnvioPagamento = Omit<DadosBaixaReceber['pagamentos'][number], 'comprovante_url'> & {
  arquivo: File | null;
};

const FORMAS_PAGAMENTO = ['PIX', 'Transferência', 'Boleto', 'Dinheiro', 'Cartão', 'Débito automático'];
const TIPOS_COMPROVANTE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const LIMITE_COMPROVANTE = 10 * 1024 * 1024;
const numeroBR = new Intl.NumberFormat('pt-BR');
const dataBR = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const classeCampo = 'campo min-w-0 max-w-full';
const rotulo = 'baixa-rotulo mb-1 block text-xs font-semibold text-foreground';

function lerCentavos(texto: string, vazioComoZero = false): number {
  const valor = texto.trim();
  if (!valor && vazioComoZero) return 0;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(valor)) return NaN;

  const [inteiro, decimal = ''] = valor.replace(/\./g, '').split(',');
  const centavos = Number(inteiro + decimal.padEnd(2, '0'));
  return Number.isSafeInteger(centavos) ? centavos : NaN;
}

function exibirValor(centavos: number, moeda = true): string {
  if (!Number.isSafeInteger(centavos)) return '—';

  const absoluto = Math.abs(centavos);
  const reais = Math.floor(absoluto / 100);
  const decimal = String(absoluto % 100).padStart(2, '0');
  const valor = `${centavos < 0 ? '−' : ''}${numeroBR.format(reais)},${decimal}`;
  return moeda ? `R$ ${valor}` : valor;
}

function hojeLocal(): string {
  const hoje = new Date();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  const dia = String(hoje.getDate()).padStart(2, '0');
  return `${hoje.getFullYear()}-${mes}-${dia}`;
}

function lerData(valor: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || valor.startsWith('0000')) return null;

  const data = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor
    ? data
    : null;
}

function distribuir(pagamento: Pagamento, rateios: Rateio[]): RateioInput[] {
  return rateios.map(({ id }) => ({
    rateio_id: id,
    valor_centavos: lerCentavos(pagamento.rateios[id] ?? '', true),
  }));
}

function prepararEnvio(
  pagamentos: Pagamento[],
  rateios: Rateio[],
  bancos: Opcao[],
  conta: ContaAReceber,
  saldo: number,
): EnvioPagamento[] {
  const totalPorRateio = new Map(rateios.map((rateio) => [rateio.id, rateio.recebido]));
  let total = 0;

  const envio = pagamentos.map((pagamento, index): EnvioPagamento => {
    const prefixo = `Pagamento ${index + 1}`;
    const idPagador = pagamento.pagador === 'COTISTA' ? conta.cotistaId : conta.holdingId;
    const valor = lerCentavos(pagamento.valor);
    const distribuicao = distribuir(pagamento, rateios);
    const ehHoldSocio = Boolean(conta.holdingId);

    if (!pagamento.pagador || !idPagador) throw new Error(`${prefixo} — selecione o pagador.`);
    if (ehHoldSocio && !pagamento.saidaPagamento) {
      throw new Error(`${prefixo} — selecione a saída do pagamento do hold.`);
    }
    if (ehHoldSocio && pagamento.saidaPagamento === 'CONTA_COTISTA' && pagamento.pagador !== 'COTISTA') {
      throw new Error(`${prefixo} — CONTA COTISTA exige o cotista como pagador.`);
    }
    if (ehHoldSocio && pagamento.saidaPagamento === 'DGA_BRADESCO' && pagamento.pagador !== 'HOLDING') {
      throw new Error(`${prefixo} — DGA - BRADESCO exige a holding como pagadora.`);
    }
    if (!lerData(pagamento.data)) throw new Error(`${prefixo} — informe uma data válida.`);
    if (!bancos.some((banco) => banco.id === pagamento.banco)) {
      throw new Error(`${prefixo} — selecione uma conta bancária.`);
    }
    if (!Number.isSafeInteger(valor) || valor <= 0) {
      throw new Error(`${prefixo} — informe um valor maior que zero, como 1.250,00.`);
    }
    if (distribuicao.some((item) => !Number.isSafeInteger(item.valor_centavos))) {
      throw new Error(`${prefixo} — corrija os valores dos rateios.`);
    }
    if (distribuicao.reduce((soma, item) => soma + item.valor_centavos, 0) !== valor) {
      throw new Error(`${prefixo} — a soma dos rateios deve ser igual ao valor do pagamento.`);
    }

    for (const item of distribuicao) {
      const acumulado = (totalPorRateio.get(item.rateio_id) ?? 0) + item.valor_centavos;
      totalPorRateio.set(item.rateio_id, acumulado);
    }

    total += valor;
    return {
      idempotency_key: pagamento.chave,
      data_pagamento: pagamento.data,
      conta_bancaria_id: pagamento.banco,
      forma_pagamento: pagamento.forma || null,
      tipo_pagador: pagamento.pagador,
      ...(pagamento.pagador === 'COTISTA'
        ? { pagador_cotista_id: idPagador }
        : { pagador_holding_id: idPagador }),
      ...(ehHoldSocio ? { saida_pagamento: pagamento.saidaPagamento as SaidaPagamento } : {}),
      valor_centavos: valor,
      rateios: distribuicao.filter((item) => item.valor_centavos > 0),
      arquivo: pagamento.arquivo,
    };
  });

  if (!Number.isSafeInteger(total) || total > saldo) {
    throw new Error('A soma dos pagamentos excede o saldo em aberto.');
  }

  for (const rateio of rateios) {
    const acumulado = totalPorRateio.get(rateio.id) ?? 0;
    if (!Number.isSafeInteger(acumulado) || acumulado > rateio.previsto) {
      throw new Error(`A distribuição excede o saldo do rateio de ${rateio.nome}.`);
    }
  }

  return envio;
}

export function ModalContaAReceber(props: ModalContaAReceberProps) {
  const envioEmCurso = useRef(false);

  function fechar() {
    if (!envioEmCurso.current) props.onFechar();
  }

  return (
    <Dialog
      open={props.aberto}
      onOpenChange={(aberto) => {
        if (!aberto) fechar();
      }}
    >
      {props.aberto && (
        <Recebimento key={props.conta.id} {...props} onFechar={fechar} envioEmCurso={envioEmCurso} />
      )}
    </Dialog>
  );
}

type RecebimentoProps = ModalContaAReceberProps & { envioEmCurso: { current: boolean } };

function Recebimento({ conta, onFechar, onConfirmar, contasBancarias, envioEmCurso, progresso, entradaReembolsoShare = false }: RecebimentoProps) {
  const descricaoId = useId();
  const comprovantes = useRef(new WeakMap<File, Promise<string>>());
  const [status, setStatus] = useState<'editando' | 'enviando' | 'concluido'>('editando');
  const [erro, setErro] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [valorEfetivo, setValorEfetivo] = useState('');
  const [motivoDivergencia, setMotivoDivergencia] = useState('');

  const cotista = conta.cotistaNome || 'Cotista não informado';
  const ehHoldSocio = Boolean(conta.holdingId);
  const aeronave = conta.aeronaveMatricula || 'Aeronave não informada';
  const vencimento = lerData(conta.dataVencimento?.slice(0, 10) ?? '');
  const rateios: Rateio[] = (conta.rateios ?? []).map((rateio, index) => ({
    id: rateio.id,
    nome: rateio.cotista_nome || (rateio.cotista_id === conta.cotistaId ? cotista : `Rateio ${index + 1}`),
    previsto: Number(rateio.valor_rateado_centavos),
    recebido: Number(rateio.valor_pago_real_centavos || 0),
  }));
  const totalConta = Math.round(Number(conta.valor || 0) * 100);
  const totalRecebido = rateios.reduce((total, rateio) => total + rateio.recebido, 0);
  const saldo = Math.max(0, totalConta - totalRecebido);
  const percentualRecebido = totalConta > 0
    ? Math.min(100, Math.max(0, (totalRecebido / totalConta) * 100))
    : 0;
  const conciliacaoErro = (conta as ContaAReceber & { conciliacaoErro?: string }).conciliacaoErro;
  const valoresValidos = [totalConta, totalRecebido, saldo, ...rateios.flatMap((rateio) => [
    rateio.previsto,
    rateio.recebido,
  ])].every((valor) => Number.isSafeInteger(valor) && valor >= 0);
  const bloqueio = conciliacaoErro || (!rateios.length
    ? 'Vincule os rateios à conta antes de registrar o recebimento.'
    : !valoresValidos
      ? 'Confira os valores da conta e dos rateios antes de registrar o recebimento.'
      : saldo === 0
        ? 'Esta conta está sem saldo em aberto.'
        : '');

  const bancos = contasBancarias.map((banco) => ({
    id: banco.id,
    label: rotuloFinanceiro([banco.banco, banco.numero_conta].filter(Boolean).join(' · ') || 'Conta bancária'),
  }));

  function criarPagamento(preencher: boolean): Pagamento {
    const saldosRateio = rateios.map((rateio) => Math.max(0, rateio.previsto - rateio.recebido));
    const sugerirRateios = preencher && saldosRateio.reduce((soma, valor) => soma + valor, 0) === saldo;
    return {
      chave: `recebimento-${conta.id}-${crypto.randomUUID()}`,
      pagador: conta.cotistaId ? 'COTISTA' : conta.holdingId ? 'HOLDING' : '',
      valor: preencher && saldo > 0 && valoresValidos ? exibirValor(saldo, false) : '',
      data: hojeLocal(),
      banco: '',
      forma: 'PIX',
      saidaPagamento: '',
      arquivo: null,
      rateios: sugerirRateios
        ? Object.fromEntries(rateios.map(({ id }, index) => [id, exibirValor(saldosRateio[index], false)]))
        : {},
    };
  }

  const [pagamentos, setPagamentos] = useState<Pagamento[]>(() => [criarPagamento(true)]);
  const totalInformado = pagamentos.reduce((soma, pagamento) => soma + lerCentavos(pagamento.valor, true), 0);
  const podeDivergir = !ehHoldSocio && totalRecebido === 0 && pagamentos.length === 1 && totalInformado === saldo;
  const efetivoCentavos = valorEfetivo.trim() ? lerCentavos(valorEfetivo) : totalInformado;
  const diferenca = efetivoCentavos - totalInformado;
  const valoresProjetados = rateios.map((rateio) => ({
    ...rateio,
    projetado: pagamentos.reduce(
      (soma, pagamento) => soma + lerCentavos(pagamento.rateios[rateio.id] ?? '', true),
      rateio.recebido,
    ),
  }));
  const enviando = status === 'enviando';
  const concluido = status === 'concluido';

  function atualizar(chave: string, alterar: (pagamento: Pagamento) => Pagamento) {
    if (envioEmCurso.current || concluido) return;
    setErro('');
    setValorEfetivo('');
    setMotivoDivergencia('');
    setPagamentos((lista) => lista.map((item) => item.chave === chave ? alterar(item) : item));
  }

  function selecionarArquivo(chave: string, arquivo: File | null) {
    if (arquivo && (!TIPOS_COMPROVANTE.includes(arquivo.type) || arquivo.size > LIMITE_COMPROVANTE)) {
      const numero = pagamentos.findIndex((item) => item.chave === chave) + 1;
      setErro(`Pagamento ${numero} — use um comprovante em PDF, JPG, PNG ou WebP de até 10 MB.`);
      return;
    }
    atualizar(chave, (pagamento) => ({ ...pagamento, arquivo }));
  }

  function enviarArquivo(arquivo: File): Promise<string> {
    const existente = comprovantes.current.get(arquivo);
    if (existente) return existente;

    const envio = enviarComprovanteRecebimento(conta.id, arquivo)
      .then(({ url }) => url)
      .catch((falha: unknown) => {
        comprovantes.current.delete(arquivo);
        throw falha;
      });
    comprovantes.current.set(arquivo, envio);
    return envio;
  }

  async function confirmar() {
    if (envioEmCurso.current || bloqueio || concluido) return;

    let envio: EnvioPagamento[];
    try {
      envio = prepararEnvio(pagamentos, rateios, bancos, conta, saldo);
      if (valorEfetivo.trim() && (!podeDivergir || !Number.isSafeInteger(efetivoCentavos) || efetivoCentavos <= 0)) {
        throw new Error('Informe um valor efetivo válido em uma baixa integral única, sem holding ou parcelas anteriores.');
      }
      if (diferenca !== 0 && !motivoDivergencia.trim()) throw new Error('Explique o motivo da divergência.');
      envio = envio.map(p => ({ ...p, observacoes: observacoes.trim() || null }));
    } catch (falha) {
      setErro(userFacingMessage(falha, 'Revise os dados do recebimento.'));
      return;
    }

    envioEmCurso.current = true;
    setStatus('enviando');
    setErro('');

    try {
      const registrados = await Promise.all(envio.map(async ({ arquivo, ...pagamento }) => ({
        ...pagamento,
        comprovante_url: arquivo ? await enviarArquivo(arquivo) : undefined,
      })));
      const primeiro = registrados[0];

      await onConfirmar({
        dataRecebimento: primeiro?.data_pagamento,
        bancoRecebimento: primeiro?.conta_bancaria_id,
        formaPagamento: primeiro?.forma_pagamento ?? undefined,
        comprovanteRecebimentoUrl: primeiro?.comprovante_url,
        pagamentos: registrados,
        observacoes: observacoes.trim() || undefined,
        valorEfetivoBaixaCentavos: diferenca !== 0 ? efetivoCentavos : undefined,
        motivoDivergenciaBaixa: diferenca !== 0 ? motivoDivergencia.trim() : undefined,
      });
      setStatus('concluido');
    } catch (falha) {
      setErro(userFacingMessage(falha, 'Não foi possível registrar o recebimento.'));
      setStatus('editando');
      return;
    } finally {
      envioEmCurso.current = false;
    }

    try {
      avisarAtualizacaoFinanceiro();
    } catch (falha) {
      console.error('Falha ao avisar sobre a atualização financeira.', falha);
    }
  }

  return (
    <DialogContent
      aria-describedby={descricaoId}
      onEscapeKeyDown={(event) => {
        if (envioEmCurso.current) event.preventDefault();
      }}
      onInteractOutside={(event) => event.preventDefault()}
      className="despesas-theme baixa-dialog [&>button]:hidden"
    >
      <DialogTitle className="sr-only">Registrar recebimento</DialogTitle>
      <DialogDescription id={descricaoId} className="sr-only">
        Informe o pagador, distribua os valores por rateio e confirme o recebimento.
      </DialogDescription>
      <FlipCardFlow
        ariaLabel={entradaReembolsoShare ? "Cartão de entrada de reembolso Share" : "Cartão de recebimento do Caixa Share"}
        appearance="baixa"
        kicker={`Financeiro Share · ${entradaReembolsoShare ? "Entrada de reembolso Share" : "Entrada"}${progresso ? ` · ${progresso}` : ""}`}
        title="Registrar recebimento"
        backTitle="Dados do recebimento"
        frontActionLabel="Informar dados do recebimento"
        onClose={onFechar}
        disabled={enviando}
        closeDisabled={enviando}
        front={
          <>
            <BaixaResumo descricao={conta.descricao || conta.categoriaNome || 'Conta a receber'} detalhe={`${cotista} · ${aeronave}`} valor={exibirValor(efetivoCentavos)} rotuloValor="Total deste recebimento" vencimento={vencimento ? dataBR.format(vencimento) : 'Não informado'} categoria={conta.categoriaNome || '—'} situacao={conta.status || 'Em aberto'}/>
            <dl className="baixa-totais">
              <div><dt className="text-muted-foreground">Valor original</dt><dd className="mt-1 font-semibold">{exibirValor(totalConta)}</dd></div>
              <div><dt className="text-muted-foreground">Recebido até agora</dt><dd className="mt-1 font-semibold">{exibirValor(totalRecebido)}</dd></div>
              <div><dt className="text-muted-foreground">Valor restante</dt><dd className="mt-1 font-semibold">{exibirValor(saldo)}</dd></div>
            </dl>
            <section className="rounded-2xl border border-white/12 bg-black/20 px-3 py-2.5" aria-label="Progresso do recebimento">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-white/70">Progresso do recebimento</span>
                <strong className="tabular-nums text-emerald-200">{percentualRecebido.toFixed(1)}%</strong>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label="Percentual recebido"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Number(percentualRecebido.toFixed(1))}
              >
                <div
                  className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
                  style={{ width: `${percentualRecebido}%` }}
                />
              </div>
            </section>
            {bloqueio && (
              <TransientNotice status="error"><p role="alert" className="flex items-start gap-2 rounded-md border border-[hsl(var(--chart-3)/.55)] bg-[hsl(var(--chart-3)/.12)] p-3 text-sm text-foreground">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{bloqueio}</span>
              </p></TransientNotice>
            )}
          </>
        }
        back={
          <>
            <div className="min-w-0 space-y-3">
              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">Pagamentos</h3>
                  <span className="text-xs text-foreground">
                    {pagamentos.length} {pagamentos.length === 1 ? 'pagamento' : 'pagamentos'}
                  </span>
                </div>
                <fieldset disabled={enviando || concluido || Boolean(bloqueio)} className="min-w-0 baixa-pagamentos">
                  <legend className="sr-only">Dados dos pagamentos</legend>
                  {pagamentos.map((pagamento, index) => (
                    <EditorPagamento
                      key={pagamento.chave}
                      numero={index + 1}
                      pagamento={pagamento}
                      rateios={rateios}
                      bancos={bancos}
                      cotista={conta.cotistaId ? cotista : undefined}
                      holding={conta.holdingId ? conta.holdingNome || 'Holding vinculada' : undefined}
                      ehHoldSocio={ehHoldSocio}
                      onAlterar={(patch) => atualizar(pagamento.chave, (atual) => ({ ...atual, ...patch }))}
                      onRateio={(id, valor) => atualizar(pagamento.chave, (atual) => ({
                        ...atual,
                        rateios: { ...atual.rateios, [id]: valor },
                      }))}
                      onArquivo={(arquivo) => selecionarArquivo(pagamento.chave, arquivo)}
                      onRemover={pagamentos.length > 1 ? () => {
                        setErro('');
                        setValorEfetivo('');
                        setMotivoDivergencia('');
                        setPagamentos((lista) => lista.filter((item) => item.chave !== pagamento.chave));
                      } : undefined}
                    />
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-9 w-full gap-2 border-input bg-card text-foreground hover:bg-secondary sm:w-auto"
                    onClick={() => {
                      const pagamento = criarPagamento(false);
                      setErro('');
                      setValorEfetivo('');
                      setMotivoDivergencia('');
                      setPagamentos((lista) => [...lista, pagamento]);
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Adicionar pagamento
                  </Button>
                </fieldset>
                <fieldset disabled={enviando || concluido || Boolean(bloqueio)} className="baixa-secao mt-3 space-y-3">
                  <Label htmlFor={`${descricaoId}-obs`} className={rotulo}>Observações do recebimento</Label>
                  <Textarea id={`${descricaoId}-obs`} value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} placeholder="Detalhes adicionais para conferência" className="bg-card text-foreground" />
                  {podeDivergir && <>
                    <Label htmlFor={`${descricaoId}-efetivo`} className={rotulo}>Valor efetivamente recebido (R$)</Label>
                    <Input id={`${descricaoId}-efetivo`} inputMode="decimal" value={valorEfetivo} onChange={e => setValorEfetivo(e.target.value)} placeholder={exibirValor(totalInformado, false)} className="bg-card text-foreground tabular-nums" />
                    {Number.isSafeInteger(diferenca) && diferenca !== 0 && <>
                      <p className="text-sm font-semibold">{diferenca > 0 ? 'Acréscimo' : 'Desconto'}: {exibirValor(Math.abs(diferenca))}</p>
                      <Label htmlFor={`${descricaoId}-motivo`} className={rotulo}>Motivo da divergência (obrigatório)</Label>
                      <Textarea id={`${descricaoId}-motivo`} value={motivoDivergencia} onChange={e => setMotivoDivergencia(e.target.value)} rows={2} required placeholder="Ex.: taxa do boleto" className="bg-card text-foreground" />
                    </>}
                    <p className="text-xs text-muted-foreground">O rateio mantém o valor da obrigação. A diferença é registrada no caixa da Share.</p>
                  </>}
                </fieldset>
              </div>
            </div>
            <footer className="mt-4 space-y-2 border-t border-border pt-3">
              {erro && (
                <TransientNotice status="error"><p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-foreground">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
                  <span className="max-h-[18dvh] min-w-0 overflow-y-auto break-words">{erro}</span>
                </p></TransientNotice>
              )}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 sm:block">
                  <p className="text-sm text-muted-foreground">{concluido ? 'Recebimento registrado' : 'Total informado'}</p>
                  <p className="baixa-total-rodape">{exibirValor(efetivoCentavos)}</p>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-9 border-input bg-card text-foreground hover:bg-secondary"
                    disabled={enviando}
                    onClick={onFechar}
                  >
                    {concluido ? 'Fechar' : 'Cancelar'}
                  </Button>
                  {!concluido && (
                    <Button
                      type="button"
                      className="financeiro-primary-action h-auto min-w-0 flex-1 gap-2 whitespace-normal bg-[color:color-mix(in_srgb,hsl(var(--primary)),hsl(var(--card))_18%)] px-3 py-2 text-primary-foreground hover:brightness-110 sm:flex-none sm:px-4 [.dark_&]:bg-primary"
                      onClick={confirmar}
                      disabled={enviando || Boolean(bloqueio)}
                    >
                      {enviando
                        ? <Loader2 size={16} className="shrink-0 motion-safe:animate-spin" aria-hidden="true" />
                        : <Check size={16} className="shrink-0" aria-hidden="true" />}
                      {enviando ? 'Registrando…' : 'Confirmar recebimento'}
                    </Button>
                  )}
                </div>
              </div>
            </footer>
          </>
        }
      />
    </DialogContent>
  );
}

type EditorPagamentoProps = {
  numero: number;
  pagamento: Pagamento;
  rateios: Rateio[];
  bancos: Opcao[];
  cotista?: string;
  holding?: string;
  ehHoldSocio: boolean;
  onAlterar: (patch: Partial<Pagamento>) => void;
  onRateio: (id: string, valor: string) => void;
  onArquivo: (arquivo: File | null) => void;
  onRemover?: () => void;
};

function EditorPagamento({
  numero, pagamento, rateios, bancos, cotista, holding, ehHoldSocio, onAlterar, onRateio, onArquivo, onRemover,
}: EditorPagamentoProps) {
  const id = useId();
  const totalRateios = distribuir(pagamento, rateios).reduce((total, item) => total + item.valor_centavos, 0);
  const valor = lerCentavos(pagamento.valor);
  const diferenca = valor - totalRateios;

  return (
    <section aria-labelledby={`${id}-titulo`} className="baixa-pagamento">
      <div className="baixa-pagamento-head">
        <h4 id={`${id}-titulo`} className="text-sm font-semibold text-foreground">Pagamento {numero}</h4>
        {onRemover && (
          <Button
            type="button"
            variant="ghost"
            onClick={onRemover}
            aria-label={`Remover pagamento ${numero}`}
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 size={15} aria-hidden="true" />
            Remover
          </Button>
        )}
      </div>

      <div className="baixa-pagamento-body">
        <div className="baixa-campos">
          <div className="min-w-0">
            <Label htmlFor={`${id}-pagador`} className={rotulo}>Pagador</Label>
            <SearchableCombobox
              id={`${id}-pagador`}
              items={[...(cotista ? [{id:"COTISTA",label:cotista}] : []), ...(holding ? [{id:"HOLDING",label:holding}] : [])]}
              value={pagamento.pagador}
              onChange={(opcao)=>onAlterar({pagador:opcao==="COTISTA"||opcao==="HOLDING"?opcao:""})}
              placeholder="Selecione o pagador"
              searchPlaceholder="Buscar pagador…"
              wrapSelectedLabel wrapItemLabels
              className="min-h-11 w-full text-left"
            />
          </div>
          <div className="min-w-0">
            <Label htmlFor={`${id}-valor`} className={rotulo}>Valor destinado à baixa</Label>
            <div className="baixa-moeda">
              <span aria-hidden="true">R$</span>
              <Input
                id={`${id}-valor`}
                inputMode="decimal"
                value={pagamento.valor}
                placeholder="0,00"
                onChange={(event) => onAlterar({ valor: event.currentTarget.value })}
                className="tabular-nums"
              />
            </div>
          </div>
          {ehHoldSocio && (
            <div className="min-w-0">
              <Label htmlFor={`${id}-saida`} className={rotulo}>Saída do pagamento do hold</Label>
              <select
                id={`${id}-saida`}
                value={pagamento.saidaPagamento}
                onChange={(event) => {
                  const saida = event.currentTarget.value as '' | SaidaPagamento;
                  onAlterar({
                    saidaPagamento: saida,
                    pagador: saida === 'CONTA_COTISTA' ? 'COTISTA' : saida === 'DGA_BRADESCO' ? 'HOLDING' : '',
                  });
                }}
                className={classeCampo}
              >
                <option value="">Selecione a origem</option>
                <option value="DGA_BRADESCO">DGA - BRADESCO · pago pela holding</option>
                <option value="CONTA_COTISTA">CONTA COTISTA · pago diretamente pelo cotista</option>
              </select>
              <p className="mt-1 text-xs text-muted-foreground">Define quem realizou o pagamento e o rateio do hold.</p>
            </div>
          )}
          <div className="min-w-0">
            <Label htmlFor={`${id}-data`} className={rotulo}>Data do pagamento</Label>
            <Input
              id={`${id}-data`}
              type="date"
              value={pagamento.data}
              onChange={(event) => onAlterar({ data: event.currentTarget.value })}
              className={`${classeCampo} [color-scheme:light] [.dark_&]:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:!filter-none`}
            />
          </div>
          <div className="min-w-0">
            <Label htmlFor={`${id}-forma`} className={rotulo}>Forma de pagamento</Label>
            <select
              id={`${id}-forma`}
              value={pagamento.forma}
              onChange={(event) => onAlterar({ forma: event.currentTarget.value })}
              className={classeCampo}
            >
              <option value="">Selecione a forma</option>
              {FORMAS_PAGAMENTO.map((forma) => <option key={forma} value={forma}>{forma}</option>)}
            </select>
          </div>
          <div className="min-w-0 baixa-campo-inteiro" role="group" aria-labelledby={`${id}-banco`}>
            <span id={`${id}-banco`} className={rotulo}>Conta bancária</span>
            <SearchableCombobox
              items={bancos}
              value={pagamento.banco}
              onChange={(banco) => onAlterar({ banco })}
              placeholder="Selecione a conta de destino"
              searchPlaceholder="Buscar banco ou número da conta…"
              emptyMessage="Nenhuma conta encontrada."
              wrapSelectedLabel
              className={`${classeCampo} h-auto justify-between text-left`}
            />
          </div>
        </div>

        {rateios.length > 0 && (
          <div aria-labelledby={`${id}-rateios`} role="group">
            <h5 id={`${id}-rateios`} className="text-sm font-semibold text-foreground">Distribuição por rateio</h5>
            <p className="mt-1 text-sm text-muted-foreground">Distribua o valor da obrigação entre os saldos dos rateios.</p>
            <ul className="mt-2 divide-y divide-border rounded-md border border-border bg-muted/40">
              {rateios.map((rateio, index) => {
                const campoId = `${id}-rateio-${index}`;
                return (
                  <li key={rateio.id} className="baixa-rateio-linha">
                    <div className="min-w-0">
                      <Label htmlFor={campoId} className="break-words text-sm font-medium text-foreground">
                        {rateio.nome}<span className="sr-only">, valor destinado ao rateio em reais</span>
                      </Label>
                      <p id={`${campoId}-saldo`} className="mt-1 break-words text-xs text-muted-foreground">
                        Saldo em aberto {exibirValor(Math.max(0, rateio.previsto - rateio.recebido))}
                      </p>
                    </div>
                    <Input
                      id={campoId}
                      aria-describedby={`${campoId}-saldo`}
                      inputMode="decimal"
                      value={pagamento.rateios[rateio.id] ?? ''}
                      placeholder="0,00"
                      onChange={(event) => onRateio(rateio.id, event.currentTarget.value)}
                      className={`${classeCampo} text-right font-mono tabular-nums`}
                    />
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <p>Total distribuído <strong className="font-semibold text-foreground tabular-nums">{exibirValor(totalRateios)}</strong></p>
              {Number.isSafeInteger(diferenca) && diferenca !== 0 && (
                <p className="rounded-sm bg-[hsl(var(--chart-3)/.12)] px-1.5 font-medium text-foreground">
                  {diferenca > 0 ? 'A distribuir' : 'Distribuído a mais'} {exibirValor(Math.abs(diferenca))}
                </p>
              )}
            </div>
          </div>
        )}

        <AnexosDinamicos inline label="Comprovante" name={`${id}-arquivo`} file={pagamento.arquivo}
          onFileChange={onArquivo} accept={TIPOS_COMPROVANTE.join(',')} maxSizeMb={10} />
      </div>
    </section>
  );
}
