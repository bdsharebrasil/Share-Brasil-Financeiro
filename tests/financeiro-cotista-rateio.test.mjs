import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dividirPorSociedade,
  dividirPercentuais,
  percentualNumerico,
} from '../src/components/FinanceiroCotista/rateio.ts';

test('divide igualmente e absorve o resíduo de arredondamento', () => {
  assert.deepEqual(dividirPercentuais(['a', 'b', 'c']), [
    { cotista: 'a', percentual: '33.3334' },
    { cotista: 'b', percentual: '33.3333' },
    { cotista: 'c', percentual: '33.3333' },
  ]);
});

test('calcula rateio proporcional às participações dos cotistas selecionados', () => {
  assert.deepEqual(
    dividirPorSociedade(['a', 'b'], [
      { id: 'a', percentual_sociedade: 75 },
      { id: 'b', percentual_sociedade: 25 },
      { id: 'c', percentual_sociedade: 80 },
    ]),
    [
      { cotista: 'a', percentual: '75' },
      { cotista: 'b', percentual: '25' },
    ],
  );
});

test('usa divisão igual quando não há percentuais e preserva o caso sem participantes', () => {
  assert.deepEqual(
    dividirPorSociedade(['a', 'b'], [{ id: 'a' }, { id: 'b' }]),
    dividirPercentuais(['a', 'b']),
  );
  assert.deepEqual(dividirPercentuais([]), [{ cotista: '', percentual: '100' }]);
});

test('interpreta percentuais com vírgula e preserva entradas inválidas', () => {
  assert.equal(percentualNumerico(' 42,5 '), 42.5);
  assert.ok(Number.isNaN(percentualNumerico('inválido')));
});