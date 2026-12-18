import test from 'node:test';
import assert from 'node:assert/strict';
import { statusPagamentoCotista as status } from '../src/lib/status-pagamento-cotista.ts';
const share = (situacao, extra={}) => ({ status:situacao, valor_centavos:100000, saida_paga:true, ...extra });
test('pagamento direto confirmado fica verde, pendência não fica paga', () => {
  assert.equal(status({status:'PAGO',pagoDiretamente:true}).tom,'verde');
  assert.equal(status({status:'EM_ABERTO',pagoDiretamente:true}).tom,'neutro');
});
test('origem Share permanece após quitação e prevalece sobre flag direta do recebimento', () => {
  assert.equal(status({status:'PAGO',pagoDiretamente:true,reembolsoShare:share('PENDENTE')}).tom,'roxo');
  assert.equal(status({status:'PAGO',pagoDiretamente:true,reembolsoShare:share('REEMBOLSADO')}).tom,'azul');
});
test('despesa marcada como reembolsável não é classificada como pagamento direto', () => {
  const visual = status({status:'PAGO_DIRETAMENTE',pagoDiretamente:true,reembolsavel:true});
  assert.equal(visual.rotulo,'Reembolso Share');
  assert.equal(visual.tom,'neutro');
});
test('parciais e múltiplos reembolsos não aparecem como totalmente recebidos', () => {
  assert.equal(status({reembolsosShare:[share('REEMBOLSADO'),share('PARCIAL')]}).tom,'roxo');
  assert.equal(status({reembolsosShare:[share('REEMBOLSADO'),share('REEMBOLSADO')]}).tom,'azul');
});
test('cancelamento, estorno, fonte não paga e ausência de recebível não ganham cor de quitação', () => {
  for (const statusLinha of ['CANCELADO','ESTORNO']) assert.equal(status({status:statusLinha,reembolsoShare:share('REEMBOLSADO')}).tom,'neutro');
  assert.equal(status({reembolsoShare:share('PENDENTE',{saida_paga:false})}).tom,'neutro');
  assert.equal(status({reembolsoShare:share('SEM_RECEBIVEL')}).tom,'neutro');
});
