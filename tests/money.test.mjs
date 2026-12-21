import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReaisToCentavos, tryParseReaisToCentavos } from '../src/lib/money.ts';

test('parseia reais com separadores brasileiros e decimais internacionais', () => {
  const casos = [
    ['1500', 150000],
    ['1.500', 150000],
    ['1.500,00', 150000],
    ['1.234.567,89', 123456789],
    ['1500.50', 150050],
    ['0,50', 50],
  ];

  for (const [entrada, esperado] of casos) {
    assert.equal(parseReaisToCentavos(entrada), esperado, entrada);
  }
});

test('parser estrito distingue valores inválidos de zero', () => {
  assert.equal(tryParseReaisToCentavos('inválido'), null);
  assert.equal(tryParseReaisToCentavos('abc1'), null);
  assert.equal(tryParseReaisToCentavos('0,00'), 0);
});