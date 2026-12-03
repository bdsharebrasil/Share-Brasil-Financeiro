import test from 'node:test';
import assert from 'node:assert/strict';
import { contaDoMovimento, documentoDoMovimento } from '../src/components/caixa-holding/movimentos.ts';
const linha = (movimento, extra={}) => ({movimento, entrada:false, pagoDireto:false, ...extra});
test('conta recebedora Share não substitui a origem do pagamento direto do sócio', () => {
  assert.equal(contaDoMovimento(linha({conta_bancaria_nome:'SICRED SHARE',conta_tipo_caixa:'SHARE',receita_share_lancamento_id:'recebimento'}, {pagoDireto:true})), 'SÓCIO');
  assert.equal(contaDoMovimento(linha({conta_tipo_caixa:'SHARE',receita_share_lancamento_id:'recebimento'})), 'HOLD');
  assert.equal(contaDoMovimento(linha({conta_tipo_caixa:'SHARE'})), 'SHARE');
  assert.equal(contaDoMovimento(linha({conta_tipo_caixa:'HOLD'})), 'HOLD');
});
test('documento mostra recibo, NF e comanda com números ou tipo do arquivo existente', () => {
  assert.equal(documentoDoMovimento(linha({numero_nf:'100',numero_comanda:'200',numero_recibo:'REC-1'})), 'NF 100 · REC REC-1 · COMANDA 200');
  assert.equal(documentoDoMovimento(linha({documentos:[{tipo:'NF',url:'/nf.pdf'}]})), 'NF');
  assert.equal(documentoDoMovimento(linha({})), '—');
});
