import test from 'node:test';
import assert from 'node:assert/strict';
import { linhasDeMovimentosHolding, movimentoImpactaCaixaShare, resumirCaixaHolding } from '../src/components/financeiro-share/linhas-contas.ts';

const movimento = { id: 'holding-mov', holding_id: 'h', holding_nome: 'Holding', socio_id: null, socio_nome: null, aeronave_id: null, aeronave: null, descricao: 'Movimento', categoria_nome: null, valor_centavos: 12345, data_emissao: '2026-12-01', data_vencimento: '2026-12-05', fornecedor_nome: null, rateado_centavos: 0, pago_centavos: 0 };

test('aportes, estornos e reembolsos são entradas da holding; despesas são saídas', () => {
  for (const fluxo of ['ENTRADA', 'APORTE', 'ESTORNO', 'REEMBOLSO']) {
    const [linha] = linhasDeMovimentosHolding([{ ...movimento, fluxo, status: 'RECEBIDO' }]);
    assert.equal(linha.fluxo, 'ENTRADA'); assert.equal(linha.situacao, 'PAGO');
    assert.equal(linha.valor, 123.45); assert.equal(linha.raw.movimentoHoldingId, 'holding-mov');
  }
  assert.equal(linhasDeMovimentosHolding([{ ...movimento, fluxo: 'SAIDA', status: 'EM_ABERTO' }])[0].fluxo, 'SAIDA');
});

test('pagamento da holding que liquida receita Share não volta ao Caixa Share como despesa', () => {
  const pagamento = { ...movimento, fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'SHARE', receita_share_lancamento_id: 'receita' };
  assert.equal(movimentoImpactaCaixaShare(pagamento), false);
  assert.equal(linhasDeMovimentosHolding([pagamento])[0].fluxo, 'SAIDA', 'continua uma saída no caixa de origem');
});

test('despesa de holding paga pela Share continua compondo o caixa Share', () => {
  assert.equal(movimentoImpactaCaixaShare({ ...movimento, fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'SHARE' }), true);
  assert.equal(movimentoImpactaCaixaShare({ ...movimento, fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'HOLDING' }), false);
  assert.equal(movimentoImpactaCaixaShare({ ...movimento, fluxo: 'SAIDA', status: 'EM_ABERTO', conta_tipo_caixa: 'SHARE' }), false);
});

test('resumo da holding separa banco, aportes e saídas de todos os lançamentos', () => {
  const movimentos = [
    { ...movimento, id: 'aporte', fluxo: 'APORTE', status: 'RECEBIDO', pago_centavos: 50000, valor_centavos: 50000, conta_tipo_caixa: 'HOLDING' },
    { ...movimento, id: 'entrada', fluxo: 'ENTRADA', status: 'RECEBIDO', pago_centavos: 10000, valor_centavos: 10000, conta_tipo_caixa: 'HOLDING' },
    { ...movimento, id: 'saida-banco', fluxo: 'SAIDA', status: 'PAGO', pago_centavos: 12000, valor_centavos: 12000, conta_tipo_caixa: 'HOLDING' },
    { ...movimento, id: 'saida-direta', fluxo: 'SAIDA', status: 'PAGO', pago_diretamente: 1, valor_centavos: 3000, conta_tipo_caixa: null },
    { ...movimento, id: 'saida-share', fluxo: 'SAIDA', status: 'PAGO', valor_centavos: 4000, conta_tipo_caixa: 'SHARE' },
    { ...movimento, id: 'saida-aberta', fluxo: 'SAIDA', status: 'EM_ABERTO', valor_centavos: 5000, conta_tipo_caixa: null },
    { ...movimento, id: 'saida-cancelada', fluxo: 'SAIDA', status: 'CANCELADO', valor_centavos: 7000, conta_tipo_caixa: null },
  ];

  assert.deepEqual(resumirCaixaHolding([], movimentos, 90000), {
    aportesCentavos: 50000,
    entradasBancoCentavos: 60000,
    saidasBancoCentavos: 12000,
    saldoBancoCentavos: 90000,
    saidasLancadasCentavos: 24000,
  });
});
