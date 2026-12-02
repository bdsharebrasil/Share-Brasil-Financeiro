import { userFacingMessage } from "@/lib/errors";
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, Receipt, UploadCloud, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { buscarOpcoesLancamento, formatarCentavos, type OpcoesLancamento, type LancamentoEconomico } from '@/lib/financeiro-share-api';
import { buscarContextoBaixa, confirmarBaixaConciliada, avisarAtualizacaoFinanceiro, buscarContextoBaixaFechamento, confirmarBaixaFechamento, type ContextoBaixa, type RateioBaixa, type TabelaBaixaFechamento } from '@/lib/baixa-conciliada-api';
import { enviarAnexoEnvioPagamento, type CotistaAeronave } from '@/lib/colaborador-api';

interface Props {
  lancamento: LancamentoEconomico | null;
  onFechar: () => void;
  onConcluido?: () => Promise<void>;
  fechamento?: { tabela: TabelaBaixaFechamento; cotistas: CotistaAeronave[]; cotistaId?: string };
}
type Parcela = { data: string; banco: string; forma: string; pagador: string; tipo: 'COTISTA' | 'HOLDING'; obs: string; valor: string; comprovante: string; arquivo: File | null };
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const cents = (s: string) => /^\d+(,\d{1,2})?$/.test(s.trim()) ? Math.round(Number(s.replace(',', '.')) * 100) : NaN;
const saldo = (r: RateioBaixa) => Math.max(0,Number(r.valor_rateado_centavos)-Number(r.valor_pago_real_centavos||0));
const quitado = (r: RateioBaixa) => saldo(r) === 0 || ['PAGO','PAGO_DIRETAMENTE','REEMBOLSADO','RECEBIDO','CONFIRMADO','LIQUIDADO','CANCELADO','ESTORNO'].includes(String(r.status || '').toUpperCase());
const dataLegivel = (v?: string | null) => v ? v.slice(0,10).split('-').reverse().join('/') : 'Não informado';
const novaParcela = (r: RateioBaixa): Parcela => ({ data: hoje(), banco: '', forma: 'PIX', pagador: r.cotista_id || r.socio_id || '', tipo: 'COTISTA', obs: '', valor: (saldo(r)/100).toFixed(2).replace('.',','), comprovante: '', arquivo: null });

const statusRateio = (r: RateioBaixa) =>
  quitado(r)
    ? { label: 'Quitado', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' }
    : Number(r.valor_pago_real_centavos || 0) > 0
      ? { label: 'Parcial', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20' }
      : { label: 'Pendente', cls: 'bg-slate-100 text-slate-600 ring-slate-500/20' };

const rotulo = 'text-xs font-medium text-muted-foreground';
const controle = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60';
const FORMAS = ['PIX', 'TRANSFERENCIA', 'BOLETO', 'DINHEIRO', 'CARTAO'];
const FORMA_LABEL: Record<string, string> = { PIX: 'PIX', TRANSFERENCIA: 'Transferência', BOLETO: 'Boleto', DINHEIRO: 'Dinheiro', CARTAO: 'Cartão' };

export function DarBaixaCotistaDialog({ lancamento, onFechar, onConcluido, fechamento }: Props) {
  const [contexto,setContexto] = useState<ContextoBaixa|null>(null);
  const [opcoes,setOpcoes] = useState<OpcoesLancamento|null>(null);
  const [parcelas,setParcelas] = useState<Record<string,Parcela>>({});
  const [selecionado,setSelecionado] = useState('');
  const [erro,setErro] = useState('');
  const [mensagem,setMensagem] = useState('');
  const [loading,setLoading] = useState(false);
  const [enviando,setEnviando] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [precisaAtualizar,setPrecisaAtualizar] = useState(false);
  const [baixaRegistrada,setBaixaRegistrada] = useState(false);
  const trava = useRef(false);
  const tentativas = useRef<Record<string,{ chave: string; snapshot?: string }>>({});
  const sessao = useRef(0);
  const tabelaFechamento = fechamento?.tabela;
  const cotistaPreferido = fechamento?.cotistaId;
  const socioPreferido = fechamento?.cotistas.find(cotista => cotista.id === cotistaPreferido)?.socio_id;

  useEffect(() => {
    const lancamentoId = lancamento?.id;
    const versao = ++sessao.current;
    if (!lancamentoId) return;
    setLoading(true); setUploading(false); setErro(''); setMensagem(''); setContexto(null); setPrecisaAtualizar(false); setBaixaRegistrada(false); setParcelas({}); setSelecionado(''); tentativas.current = {};
    const carregar = tabelaFechamento ? buscarContextoBaixaFechamento(tabelaFechamento, lancamentoId) : buscarContextoBaixa(lancamentoId);
    Promise.all([carregar, tabelaFechamento ? null : buscarOpcoesLancamento()]).then(([ctx,opts]) => {
      if (sessao.current !== versao) return;
      setContexto(ctx); setOpcoes(opts);
      const preferido = ctx.rateios.find(r => !quitado(r) &&
        ((cotistaPreferido && r.cotista_id === cotistaPreferido) || (socioPreferido && r.socio_id === socioPreferido)));
      setSelecionado((preferido || ctx.rateios.find(r => !quitado(r)) || ctx.rateios[0])?.id || '');
      setParcelas(Object.fromEntries(ctx.rateios.map(r => [r.id,novaParcela(r)])));
    }).catch(e => { if (sessao.current === versao) setErro(userFacingMessage(e, 'Falha ao carregar a obrigação.')); })
      .finally(() => { if (sessao.current === versao) setLoading(false); });
    return () => { ++sessao.current; };
  },[lancamento?.id, tabelaFechamento, cotistaPreferido, socioPreferido]);

  const rateios = contexto?.rateios || [];
  const rateio = rateios.find(r => r.id === selecionado);
  const parcela = parcelas[selecionado];
  const direto = Boolean(tabelaFechamento) || contexto?.natureza === 'PAGAMENTO_DIRETO';
  const ocupado = enviando || uploading;
  const somenteLeitura = ocupado || precisaAtualizar || baixaRegistrada || Boolean(rateio && quitado(rateio));
  const total = parcela ? cents(parcela.valor) : 0;
  const pendentes = rateios.filter(r => !quitado(r));
  const cotistas = fechamento?.cotistas ?? opcoes?.cotistas ?? [];
  const nomeCotista = (r: RateioBaixa) => cotistas.find(c => c.id === r.cotista_id || ('socio_id' in c && r.socio_id && c.socio_id === r.socio_id))?.nome || r.cotista_nome || lancamento?.rateios?.find(item => item.id === r.id)?.cotista || 'Cotista não identificado';
  const documento = rateio?.numero_nf || rateio?.numero_doc || rateio?.numero_recibo || lancamento?.numeroNf || lancamento?.documentoNumero || lancamento?.documento || '—';
  const pessoas = parcela?.tipo === 'HOLDING' ? opcoes?.holdings || [] : cotistas.filter(c => !direto || c.aeronave_id === contexto?.lancamento.aeronave_id);
  const historico = (contexto?.pagamentos || []).filter(p => p.rateio_id === selecionado);
  const alterar = (patch: Partial<Parcela>) => { if (!somenteLeitura) { setParcelas(v=>({...v,[selecionado]:{...v[selecionado],...patch}})); setErro(''); } };

  const totalPrevisto = rateios.reduce((s, r) => s + Number(r.valor_rateado_centavos), 0);
  const totalPago = rateios.reduce((s, r) => s + Number(r.valor_pago_real_centavos || 0), 0);
  const saldoAberto = Math.max(0, totalPrevisto - totalPago);
  const restanteAposBaixa = rateio && Number.isFinite(total) ? Math.max(0, saldo(rateio) - total) : null;

  async function selecionarArquivo(file?: File) {
    if (!file || !lancamento || somenteLeitura) return;
    if (file.size > 20*1024*1024 || !['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)) { setErro('Use PDF, JPG, PNG ou WebP de até 20 MB.'); return; }
    const id = selecionado; const versao = sessao.current;
    alterar({arquivo:file,comprovante:''}); setUploading(true);
    try {
      const {url} = await enviarAnexoEnvioPagamento(file, `baixa-${lancamento.id}-${id}-${crypto.randomUUID()}`);
      if (versao === sessao.current) setParcelas(v=>({...v,[id]:{...v[id],comprovante:url}}));
    } catch(e) {
      if (versao === sessao.current) { setParcelas(v=>({...v,[id]:{...v[id],arquivo:null,comprovante:''}})); setErro(userFacingMessage(e, 'Falha ao enviar o comprovante.')); }
    } finally { if (versao === sessao.current) setUploading(false); }
  }

  async function atualizar() {
    if (!lancamento) return;
    const ctx = tabelaFechamento
      ? await buscarContextoBaixaFechamento(tabelaFechamento, lancamento.id)
      : await buscarContextoBaixa(lancamento.id);
    setContexto(ctx);
    setParcelas(anteriores => Object.fromEntries(ctx.rateios.map(r => [r.id, quitado(r) || r.id === selecionado ? novaParcela(r) : anteriores[r.id] || novaParcela(r)])));
    setPrecisaAtualizar(false);
    await onConcluido?.();
  }

  async function confirmar() {
    if (!lancamento || !contexto || trava.current || uploading || (baixaRegistrada && !precisaAtualizar)) return;
    if (!precisaAtualizar) {
      if (!rateio || !parcela || quitado(rateio)) {setErro('Selecione um cotista com saldo em aberto.');return;}
      if (!parcela.pagador || !pessoas.some(p=>p.id===parcela.pagador)) {setErro('Selecione o pagador real desta parcela.');return;}
      if (!direto && !(opcoes?.contas_bancarias||[]).some(c=>c.id===parcela.banco && c.ativo!==false && c.ativo!==0)) {setErro('Selecione a conta que recebeu o dinheiro.');return;}
      const date = new Date(`${parcela.data}T12:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(parcela.data) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==parcela.data) {setErro('Informe uma data válida.');return;}
      if (!Number.isSafeInteger(total) || total<=0 || total>saldo(rateio)) {setErro('Informe um valor maior que zero e dentro do saldo individual.');return;}
      if (parcela.arquivo && !parcela.comprovante) {setErro('Aguarde o envio do comprovante.');return;}
    }
    trava.current=true;setEnviando(true);setErro('');
    let registrado = precisaAtualizar;
    try {
      if (!registrado && rateio && parcela) {
        const tentativa = tentativas.current[selecionado] ||= {chave:crypto.randomUUID()};
        const pagamento = {idempotency_key:tentativa.chave,tipo_pagador:parcela.tipo,...(parcela.tipo==='COTISTA'?{pagador_cotista_id:parcela.pagador}:{pagador_holding_id:parcela.pagador}),valor_centavos:total,data_pagamento:parcela.data,conta_bancaria_id:direto?null:parcela.banco,forma_pagamento:parcela.forma,observacoes:parcela.obs,comprovante_url:parcela.comprovante||null,rateios:[{rateio_id:rateio.id,valor_centavos:total}]};
        const snapshot=JSON.stringify(pagamento);
        if(tentativa.snapshot && tentativa.snapshot!==snapshot) throw new Error('Confira o saldo fechando e reabrindo a janela antes de alterar uma tentativa de pagamento.');
        tentativa.snapshot=snapshot;
        if (tabelaFechamento) await confirmarBaixaFechamento(tabelaFechamento, lancamento.id, pagamento);
        else await confirmarBaixaConciliada(lancamento.id, pagamento);
        registrado=true;setPrecisaAtualizar(true);setBaixaRegistrada(true); delete tentativas.current[selecionado];
        setMensagem(`Pagamento de ${nomeCotista(rateio)} registrado. Os saldos de cada cotista foram atualizados.`);
        avisarAtualizacaoFinanceiro();
      }
      await atualizar();
    } catch(e) {setErro(`${registrado?'Pagamento salvo. Atualize os saldos antes de continuar: ':''}${userFacingMessage(e, 'Falha ao registrar pagamento.')}`);}
    finally {trava.current=false;setEnviando(false);}
  }

  const kpis: [string, string, string?][] = [
    ['Total da obrigação', formatarCentavos(totalPrevisto)],
    ['Total pago', formatarCentavos(totalPago), 'text-emerald-700'],
    ['Saldo em aberto', formatarCentavos(saldoAberto), saldoAberto > 0 ? 'text-amber-700' : 'text-emerald-700'],
    ['Vencimento', dataLegivel(rateio?.data_vencimento || lancamento?.prazo)],
  ];
  const bloqueadoSelecao = ocupado || precisaAtualizar;
  const botaoDesabilitado = loading || ocupado || !contexto || (!precisaAtualizar && (baixaRegistrada || Boolean(rateio && quitado(rateio))));

  return <Dialog open={Boolean(lancamento)} onOpenChange={o=>{if(!o&&!ocupado)onFechar();}}>
    <DialogContent
      className="despesas-theme baixa-dialog flex max-h-[92vh] w-[96vw] max-w-5xl flex-col gap-0 overflow-hidden p-0"
      onEscapeKeyDown={e=>{if(ocupado)e.preventDefault();}}
      onPointerDownOutside={e=>{if(ocupado)e.preventDefault();}}>

      <DialogHeader className="space-y-1 border-b bg-muted/30 px-6 py-4 text-left">
        <p className="text-xs text-muted-foreground">Financeiro Cotista / Baixa individual</p>
        <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
          <Receipt size={20} className="text-primary"/>
          {direto ? 'Registrar pagamento direto' : 'Registrar pagamento à Share'}
        </DialogTitle>
        <DialogDescription className="text-sm">
          {contexto
            ? <><span className="font-medium text-foreground">{lancamento?.descricao || contexto.lancamento.descricao || 'Despesa do cotista'}</span>
                <span className="mx-1.5 text-muted-foreground/60">|</span>{lancamento?.fornecedor || 'Despesa rateada'}
                <span className="mx-1.5 text-muted-foreground/60">|</span>Documento {documento}
                <span className="mx-1.5 text-muted-foreground/60">|</span>{lancamento?.categoria || 'Sem categoria'}</>
            : direto ? 'Registre separadamente o pagamento de cada cotista ao fornecedor.' : 'Registre o recebimento de cada cotista com sua data, conta e comprovante.'}
        </DialogDescription>
      </DialogHeader>

      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
        {loading && <div role="status" aria-label="Carregando os pagamentos dos cotistas" className="space-y-3">
          <div className="h-16 animate-pulse rounded-md bg-muted"/>
          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]"><div className="h-52 animate-pulse rounded-md bg-muted"/><div className="h-52 animate-pulse rounded-md bg-muted"/></div>
        </div>}

        {!loading && contexto && <>
          <div className="grid grid-cols-2 divide-x divide-y rounded-md border bg-card md:grid-cols-4 md:divide-y-0">
            {kpis.map(([titulo, valor, cor]) => <div key={titulo} className="px-4 py-3">
              <p className="text-xs text-muted-foreground">{titulo}</p>
              <p className={cn('mt-0.5 text-base font-semibold tabular-nums', cor)}>{valor}</p>
            </div>)}
          </div>
          <p className="text-xs text-muted-foreground">{pendentes.length} de {rateios.length} cotista(s) com saldo pendente. Cada confirmação registra somente a parcela selecionada, e a despesa permanece aberta até a quitação de todos.</p>

          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <section className="min-w-0 space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Cotistas da obrigação</h3>
                <div className="overflow-x-auto rounded-md border" role="radiogroup" aria-label="Cotista da baixa">
                  <table className="w-full min-w-[460px] text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Cotista</th>
                        <th className="px-3 py-2 text-right font-medium">Previsto</th>
                        <th className="px-3 py-2 text-right font-medium">Pago</th>
                        <th className="px-3 py-2 text-right font-medium">Saldo</th>
                        <th className="px-3 py-2 text-center font-medium">Situação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rateios.map(r => {
                        const s = statusRateio(r);
                        const ativo = selecionado === r.id;
                        const escolher = () => { if (bloqueadoSelecao) return; setSelecionado(r.id); setBaixaRegistrada(false); setErro(''); };
                        return <tr key={r.id} role="radio" aria-checked={ativo} aria-disabled={bloqueadoSelecao}
                          tabIndex={bloqueadoSelecao ? -1 : 0} onClick={escolher}
                          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(); } }}
                          className={cn('cursor-pointer transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                            ativo && 'bg-primary/5 shadow-[inset_3px_0_0_hsl(var(--primary))]',
                            bloqueadoSelecao && 'cursor-not-allowed opacity-60')}>
                          <td className="px-3 py-2.5">
                            <span className="font-medium">{nomeCotista(r)}</span>
                            {r.data_pagamento && <span className="block text-xs text-muted-foreground">Pago em {dataLegivel(r.data_pagamento)}</span>}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{formatarCentavos(Number(r.valor_rateado_centavos))}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{formatarCentavos(Number(r.valor_pago_real_centavos || 0))}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatarCentavos(saldo(r))}</td>
                          <td className="px-3 py-2.5 text-center"><span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', s.cls)}>{s.label}</span></td>
                        </tr>;
                      })}
                    </tbody>
                    <tfoot className="border-t bg-muted/40 text-sm font-semibold">
                      <tr>
                        <td className="px-3 py-2">Total</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatarCentavos(totalPrevisto)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatarCentavos(totalPago)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatarCentavos(saldoAberto)}</td>
                        <td/>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {historico.length > 0 && <div>
                <h3 className="mb-2 text-sm font-semibold">Pagamentos registrados{rateio ? ` · ${nomeCotista(rateio)}` : ''}</h3>
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Data</th>
                        <th className="px-3 py-2 text-right font-medium">Valor</th>
                        <th className="px-3 py-2 text-left font-medium">Forma</th>
                        <th className="px-3 py-2 text-left font-medium">Comprovante</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {historico.map(p => <tr key={p.id}>
                        <td className="px-3 py-2 tabular-nums">{dataLegivel(p.data_pagamento)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatarCentavos(p.valor_centavos)}</td>
                        <td className="px-3 py-2">{FORMA_LABEL[String(p.forma_pagamento || '')] || p.forma_pagamento || '—'}</td>
                        <td className="px-3 py-2">
                          {p.comprovante_url ? <a href={p.comprovante_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><FileText size={14}/>Ver</a> : '—'}
                          {p.observacoes && <span className="block text-xs text-muted-foreground">{p.observacoes}</span>}
                        </td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
              </div>}
            </section>

            <section className="min-w-0">
              {rateio && parcela && !quitado(rateio)
                ? <fieldset disabled={somenteLeitura} className="grid grid-cols-2 content-start gap-x-3 gap-y-4 rounded-md border bg-card p-4">
                    <legend className="sr-only">Pagamento de {nomeCotista(rateio)}</legend>
                    <div className="col-span-2 flex items-center justify-between border-b pb-2">
                      <h3 className="text-sm font-semibold">Dados do pagamento</h3>
                      <span className="text-xs text-muted-foreground">{nomeCotista(rateio)}</span>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="baixa-data" className={rotulo}>Data do pagamento</Label>
                      <Input id="baixa-data" type="date" className="h-9" value={parcela.data} onChange={e=>alterar({data:e.target.value})}/>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="baixa-forma" className={rotulo}>Forma de pagamento</Label>
                      <select id="baixa-forma" className={controle} value={parcela.forma} onChange={e=>alterar({forma:e.target.value})}>
                        {FORMAS.map(f=><option key={f} value={f}>{FORMA_LABEL[f]}</option>)}
                      </select>
                    </div>

                    {!direto && <div className="space-y-1.5">
                      <Label htmlFor="baixa-tipo" className={rotulo}>Tipo de pagador</Label>
                      <select id="baixa-tipo" className={controle} value={parcela.tipo} onChange={e=>alterar({tipo:e.target.value as 'COTISTA'|'HOLDING',pagador:''})}>
                        <option value="COTISTA">Cotista</option><option value="HOLDING">Holding</option>
                      </select>
                    </div>}
                    <div className={cn('space-y-1.5', direto && 'col-span-2')}>
                      <Label htmlFor="baixa-pagador" className={rotulo}>Pagador real</Label>
                      <select id="baixa-pagador" className={controle} value={pessoas.some(p => p.id === parcela.pagador) ? parcela.pagador : ''} onChange={e=>alterar({pagador:e.target.value})}>
                        <option value="">Selecione…</option>
                        {pessoas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}
                      </select>
                    </div>

                    <div className="col-span-2 space-y-1.5">
                      <Label htmlFor="baixa-valor" className={rotulo}>Valor desta baixa (R$)</Label>
                      <div className="relative">
                        <Input id="baixa-valor" inputMode="decimal" className="h-9 pr-28 text-right font-medium tabular-nums" value={parcela.valor} onChange={e=>alterar({valor:e.target.value})}/>
                        <button type="button" disabled={somenteLeitura}
                          onClick={()=>alterar({valor:(saldo(rateio)/100).toFixed(2).replace('.',',')})}
                          className="absolute right-1 top-1 h-7 rounded px-2 text-xs font-medium text-primary hover:bg-primary/10 disabled:opacity-50">
                          Saldo total
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">Saldo máximo: <span className="tabular-nums">{formatarCentavos(saldo(rateio))}</span></p>
                    </div>

                    {!direto && <div className="col-span-2 space-y-1.5">
                      <Label htmlFor="baixa-banco" className={rotulo}>Conta bancária que recebeu o dinheiro</Label>
                      <select id="baixa-banco" className={controle} value={parcela.banco} onChange={e=>alterar({banco:e.target.value})}>
                        <option value="">Selecione…</option>
                        {(opcoes?.contas_bancarias||[]).filter(c=>c.ativo!==false&&c.ativo!==0).map(c=><option key={c.id} value={c.id}>{c.banco} · {c.numero_conta}</option>)}
                      </select>
                    </div>}

                    <div className="col-span-2 space-y-1.5">
                      <Label className={rotulo}>Comprovante de {nomeCotista(rateio)}</Label>
                      {parcela.arquivo || parcela.comprovante
                        ? <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm">
                            {uploading ? <Loader2 size={16} className="animate-spin text-muted-foreground"/> : <FileText size={16} className="text-primary"/>}
                            <span className="min-w-0 flex-1 truncate">{uploading ? 'Enviando arquivo…' : parcela.arquivo?.name || 'Comprovante anexado'}</span>
                            {!uploading && <button type="button" aria-label="Remover comprovante" onClick={()=>alterar({arquivo:null,comprovante:''})} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X size={14}/></button>}
                          </div>
                        : <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed px-3 py-3 text-sm transition-colors hover:bg-muted/40">
                            <UploadCloud size={20} className="text-muted-foreground"/>
                            <span><strong className="font-medium">Anexar comprovante</strong><small className="block text-xs text-muted-foreground">PDF, JPG, PNG ou WebP, até 20 MB</small></span>
                            <input className="sr-only" aria-label={`Comprovante de ${nomeCotista(rateio)}`} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e=>{void selecionarArquivo(e.target.files?.[0]);e.currentTarget.value='';}}/>
                          </label>}
                    </div>

                    <div className="col-span-2 space-y-1.5">
                      <Label htmlFor="baixa-obs" className={rotulo}>Observações</Label>
                      <Textarea id="baixa-obs" rows={2} className="min-h-0 resize-none text-sm" value={parcela.obs} onChange={e=>alterar({obs:e.target.value})}/>
                    </div>
                  </fieldset>
                : <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/20 p-6 text-center">
                    <CheckCircle2 size={28} className="text-emerald-600"/>
                    <p className="text-sm font-medium">{rateio ? `${nomeCotista(rateio)} está quitado` : 'Nenhum cotista selecionado'}</p>
                    <p className="text-xs text-muted-foreground">{pendentes.length > 0 ? 'Selecione um cotista com saldo pendente na tabela para registrar o pagamento.' : 'Todos os cotistas desta obrigação foram quitados.'}</p>
                  </div>}
            </section>
          </div>
        </>}

        {mensagem && <div role="status" className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0"/><span>{mensagem}</span>
        </div>}
        {erro && <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <AlertCircle size={16} className="mt-0.5 shrink-0"/><span>{erro}</span>
        </div>}
      </div>

      <DialogFooter className="items-center gap-3 border-t bg-muted/30 px-6 py-3 sm:justify-between">
        <p className="text-sm text-muted-foreground tabular-nums">
          {rateio && !quitado(rateio) && !precisaAtualizar && restanteAposBaixa !== null &&
            <>Saldo restante de {nomeCotista(rateio)} após esta baixa: <strong className="text-foreground">{formatarCentavos(restanteAposBaixa)}</strong></>}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" disabled={ocupado} onClick={onFechar}>Fechar</Button>
          {(pendentes.length>0||precisaAtualizar) && <Button disabled={botaoDesabilitado} onClick={()=>void confirmar()}>
            {enviando ? <Loader2 size={16} className="mr-2 animate-spin"/> : <CheckCircle2 size={16} className="mr-2"/>}
            {precisaAtualizar ? 'Atualizar saldos' : baixaRegistrada ? 'Selecione o próximo pagamento' : 'Confirmar baixa individual'}
          </Button>}
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}