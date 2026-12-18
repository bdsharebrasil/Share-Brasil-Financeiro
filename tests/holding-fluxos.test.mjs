import test from 'node:test';
import assert from 'node:assert/strict';
import { movimentoImpactaCaixaShare } from '../src/components/financeiro-share/linhas-contas.ts';
import { correspondeAoDock, correspondeAoFiltroHolding, correspondeAoFluxo, dataDoMovimento, datasDoMovimento, montarExtratoHolding, resumirCaixaHolding } from '../src/components/caixa-holding/movimentos.ts';

const movimento = { id: 'holding-mov', holding_id: 'h', holding_nome: 'Holding', socio_id: null, socio_nome: null, aeronave_id: null, aeronave: null, descricao: 'Movimento', categoria_nome: null, valor_centavos: 12345, data_emissao: '2026-12-01', data_vencimento: '2026-12-05', fornecedor_nome: null, rateado_centavos: 0, pago_centavos: 0 };

const extrato = (movimentos, legados = []) => montarExtratoHolding(movimentos, legados, '2026-12-02');

test('modo ambas exibe emissão e vencimento, e pagamento usa a data de baixa', () => {
  const [linha] = extrato([{ ...movimento, data_pagamento: '2026-12-10' }]);
  assert.deepEqual(datasDoMovimento(linha, 'ambas'), ['2026-12-01', '2026-12-05']);
  assert.deepEqual(datasDoMovimento(linha, 'pagamento'), ['2026-12-10']);
  assert.equal(dataDoMovimento(linha, 'ambas'), '2026-12-01');
});

test('filtro de fluxo separa entradas e saídas', () => {
  const [entrada, saida] = extrato([
    { ...movimento, fluxo: 'ENTRADA' },
    { ...movimento, id: 'saida', fluxo: 'SAIDA' },
  ]);
  assert.equal(correspondeAoFluxo(entrada, 'entradas'), true);
  assert.equal(correspondeAoFluxo(entrada, 'saidas'), false);
  assert.equal(correspondeAoFluxo(saida, 'saidas'), true);
  assert.equal(correspondeAoFluxo(saida, 'todos'), true);
});

test('aportes, estornos e reembolsos são entradas da holding; despesas são saídas', () => {
  for (const fluxo of ['ENTRADA', 'APORTE', 'ESTORNO', 'REEMBOLSO']) {
    const [linha] = extrato([{ ...movimento, fluxo, status: 'RECEBIDO' }]);
    assert.equal(linha.entrada, true); assert.equal(linha.situacao, 'Recebido');
    assert.equal(linha.movimento.valor_centavos, 12345); assert.equal(linha.movimento.id, 'holding-mov');
  }
  assert.equal(extrato([{ ...movimento, fluxo: 'SAIDA', status: 'EM_ABERTO' }])[0].entrada, false);
});

test('pagamento da holding que liquida receita Share não volta ao Caixa Share como despesa', () => {
  const pagamento = { ...movimento, fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'SHARE', receita_share_lancamento_id: 'receita' };
  assert.equal(movimentoImpactaCaixaShare(pagamento), false);
  assert.equal(extrato([pagamento])[0].entrada, false, 'continua uma saída no caixa de origem');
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

  const linhas = extrato(movimentos);
  assert.deepEqual(resumirCaixaHolding(linhas), {
    saldoBanco: 48000,
    aportes: 50000,
    entradas: 60000,
    despesasBanco: 12000,
    pagamentosSocios: 3000,
  });
  assert.deepEqual(linhas.filter((linha) => correspondeAoDock(linha, 'pendentes')).map((linha) => linha.movimento.id), ['saida-aberta']);
});

test('filtros do Banco separam entradas e saídas efetivadas', () => {
  const linhas = extrato([
    { ...movimento, id: 'aporte', fluxo: 'APORTE', status: 'RECEBIDO', conta_tipo_caixa: 'HOLDING' },
    { ...movimento, id: 'saida', fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'HOLDING' },
    { ...movimento, id: 'pendente', fluxo: 'SAIDA', status: 'EM_ABERTO', conta_tipo_caixa: 'HOLDING' },
  ]);
  assert.deepEqual(linhas.filter((linha) => correspondeAoDock(linha, 'banco')).map((linha) => linha.movimento.id), ['aporte', 'saida']);
  assert.deepEqual(linhas.filter((linha) => correspondeAoDock(linha, 'banco-entradas')).map((linha) => linha.movimento.id), ['aporte']);
  assert.deepEqual(linhas.filter((linha) => correspondeAoDock(linha, 'despesas')).map((linha) => linha.movimento.id), ['saida']);
});

test('despesas em aberto excluem entradas pendentes', () => {
  const linhas = extrato([
    { ...movimento, id: 'saida-aberta', fluxo: 'SAIDA', status: 'EM_ABERTO' },
    { ...movimento, id: 'entrada-aberta', fluxo: 'ENTRADA', status: 'EM_ABERTO' },
  ]);
  assert.deepEqual(linhas.filter((linha) => correspondeAoDock(linha, 'pendentes')).map((linha) => linha.movimento.id), ['saida-aberta']);
  assert.deepEqual(linhas.filter((linha) => correspondeAoFiltroHolding(linha, 'pendentes', 'entradas')).map((linha) => linha.movimento.id), ['saida-aberta']);
});

test('receita vinculada usa a origem das parcelas, inclusive com baixa parcial ou mista', () => {
  const linhas = extrato([
    { ...movimento, id: 'nota-antiga', fluxo: 'SAIDA', status: 'PAGO', conta_tipo_caixa: 'SHARE', receita_share_lancamento_id: 'receita', valor_centavos: 2000 },
    { ...movimento, id: 'nota-parcial', fluxo: 'SAIDA', status: 'EM_ABERTO', conta_tipo_caixa: 'SHARE', receita_share_lancamento_id: 'outra', valor_centavos: 10000, pago_banco_holding_centavos: 3000, pago_direto_centavos: 2000 },
  ]);
  assert.deepEqual(resumirCaixaHolding(linhas), {
    saldoBanco: -5000, aportes: 0, entradas: 0, despesasBanco: 5000, pagamentosSocios: 2000,
  });
  assert.equal(correspondeAoDock(linhas[1], 'socios'), true);
  assert.equal(correspondeAoDock(linhas[1], 'despesas'), true);
  assert.equal(correspondeAoDock(linhas[1], 'pendentes'), true);
});

test('extrato mantém registros legados e prioriza o movimento bancário com o mesmo ID', () => {
  const legados = [
    { id: 'holding-mov', fluxo: 'SAIDA', status: 'PAGO', valorCentavos: 12345 },
    { id: 'legado', fluxo: 'SAIDA', status: 'PAGO', valorCentavos: 999 },
  ];
  const linhas = extrato([{ ...movimento, fluxo: 'SAIDA', status: 'PAGO' }], legados);
  assert.deepEqual(linhas.map((linha) => [linha.movimento.id, linha.legado]), [['holding-mov', false], ['legado', true]]);
  assert.equal(resumirCaixaHolding(linhas).saldoBanco, -12345);
});
