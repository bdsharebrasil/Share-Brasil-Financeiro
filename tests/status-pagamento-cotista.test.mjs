import test from 'node:test';
import assert from 'node:assert/strict';
import { statusPagamentoCotista as status } from '../src/lib/status-pagamento-cotista.ts';
const share = (situacao, extra={}) => ({ status:situacao, valor_centavos:100000, saida_paga:true, ...extra });
test('pagamento direto confirmado fica azul, pendência não fica paga', () => {
  const direto = { tipo:'rateio_despesas', caixa:'CLIENTE', grupoCategoria:'CAIXA CLIENTE' };
  assert.equal(status({status:'PAGO',pagoDiretamente:true,...direto}).tom,'azul');
  assert.equal(status({status:'EM_ABERTO',pagoDiretamente:true,...direto}).tom,'neutro');
  assert.equal(status({status:'PAGO_DIRETAMENTE',pagoDiretamente:true,tipo:'lancamentos',caixa:'SHARE'}).tom,'neutro');
});
test('lançamento consolidado fica azul quando ao menos um rateio liquidado foi pago diretamente', () => {
  const visual = status({
    status:'PAGO', tipo:'rateio_despesas', caixa:'CLIENTE', grupoCategoria:'CAIXA CLIENTE', pagoDiretamente:false,
    rateios:[{ status:'PAGO_DIRETAMENTE', pagoDiretamente:true }, { status:'PAGO', pagoDiretamente:false }],
  });
  assert.equal(visual.rotulo,'Pago diretamente');
  assert.equal(visual.tom,'azul');
});
test('origem Share permanece após quitação e prevalece sobre flag direta do recebimento', () => {
  assert.equal(status({status:'PAGO',pagoDiretamente:true,reembolsoShare:share('PENDENTE')}).tom,'roxo');
  assert.equal(status({status:'PAGO',pagoDiretamente:true,reembolsoShare:share('REEMBOLSADO')}).tom,'verde');
});
test('despesa marcada como reembolsável não é classificada como pagamento direto', () => {
  const visual = status({status:'EM_ABERTO',pagoDiretamente:true,reembolsavel:true,tipo:'lancamentos',caixa:'SHARE',grupoCategoria:'DESPESAS REEMBOLSÁVEIS'});
  assert.equal(visual.rotulo,'Reembolso Share');
  assert.equal(visual.tom,'neutro');
  assert.equal(status({status:'PAGO_DIRETAMENTE',pagoDiretamente:true,reembolsavel:true,tipo:'rateio_despesas',caixa:'CLIENTE',grupoCategoria:'CAIXA CLIENTE'}).tom,'neutro');
  assert.equal(status({status:'PAGO_DIRETAMENTE',pagoDiretamente:true,tipo:'rateio_despesas',caixa:'CLIENTE',grupoCategoria:'CAIXA CLIENTE'}).rotulo,'Pago diretamente');
});
test('o grupo DESPESAS EMPRESA do Caixa Share nunca recebe rótulo de pagamento direto do cotista', () => {
  const visual = status({status:'PAGO_DIRETAMENTE',pagoDiretamente:true,tipo:'lancamentos',caixa:'SHARE',grupoCategoria:'DESPESAS EMPRESA'});
  assert.equal(visual.tom,'neutro');
  assert.equal(visual.rotulo,'PAGO');
});
test('parciais e múltiplos reembolsos não aparecem como totalmente recebidos', () => {
  assert.equal(status({reembolsosShare:[share('REEMBOLSADO'),share('PARCIAL')]}).tom,'roxo');
  assert.equal(status({reembolsosShare:[share('REEMBOLSADO'),share('REEMBOLSADO')]}).tom,'verde');
});
test('status de reembolso sem registro vinculado usa os mesmos rótulos da origem Share', () => {
  const aguardando = status({status:'AGUARDANDO_REEMBOLSO'});
  assert.equal(aguardando.tom,'roxo');
  assert.equal(aguardando.rotulo,'Pago pela Share');
  assert.equal(aguardando.detalhe,'Aguardando reembolso');
  const reembolsado = status({status:'REEMBOLSADO'});
  assert.equal(reembolsado.tom,'verde');
  assert.equal(reembolsado.rotulo,'Pago pela Share');
  assert.equal(reembolsado.detalhe,'Reembolso recebido');
});
test('reembolso com saída não confirmada não mostra rótulo de pagamento concluído', () => {
  const visual = status({status:'PAGO',reembolsoShare:share('PENDENTE',{saida_paga:false})});
  assert.equal(visual.rotulo,'Reembolso Share');
  assert.equal(visual.detalhe,'Pagamento pela Share ainda não confirmado');
});
test('cancelamento, estorno, fonte não paga e ausência de recebível não ganham cor de quitação', () => {
  for (const statusLinha of ['CANCELADO','ESTORNO']) assert.equal(status({status:statusLinha,reembolsoShare:share('REEMBOLSADO')}).tom,'neutro');
  assert.equal(status({reembolsoShare:share('PENDENTE',{saida_paga:false})}).tom,'neutro');
  assert.equal(status({reembolsoShare:share('SEM_RECEBIVEL')}).tom,'neutro');
});
