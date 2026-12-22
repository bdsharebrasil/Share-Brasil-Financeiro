import assert from 'node:assert/strict';
import test from 'node:test';
import { alternarMesSelecionado, alternarMesesAno } from '../src/lib/financeiro-cotista-periodo.ts';

test('seleciona todos os meses do ano e desmarca o ano ao acionar novamente', () => {
  const mesesDoAno = alternarMesesAno([], 2026);

  assert.deepEqual(
    mesesDoAno,
    Array.from({ length: 12 }, (_, indice) => `2026-${String(indice + 1).padStart(2, '0')}`),
  );
  assert.deepEqual(alternarMesesAno(mesesDoAno, 2026), []);
});

test('permite selecionar e desmarcar meses individualmente', () => {
  const meses = alternarMesSelecionado([], '2026-03');
  const variosMeses = alternarMesSelecionado(meses, '2026-05');

  assert.deepEqual(variosMeses, ['2026-03', '2026-05']);
  assert.deepEqual(alternarMesSelecionado(variosMeses, '2026-03'), ['2026-05']);
});
