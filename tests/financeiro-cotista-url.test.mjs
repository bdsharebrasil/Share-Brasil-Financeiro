import assert from 'node:assert/strict';
import test from 'node:test';
import { lerEstadoFinanceiroUrl, atualizarEstadoFinanceiroUrl } from '../src/components/FinanceiroCotista/financeiro-cotista-url.ts';

test('lê aeronave, aba e meses válidos da URL', () => {
  assert.deepEqual(
    lerEstadoFinanceiroUrl('?aeronave=plane-1&aba=fechamento-balanco&mes=2026-12,2026-11,2026-13'),
    { aeronave: 'plane-1', aba: 'fechamento-balanco', meses: ['2026-11', '2026-12'] },
  );
});

test('ignora aba inválida e mantém meses únicos', () => {
  assert.deepEqual(
    lerEstadoFinanceiroUrl('?aba=ranking&mes=2026-12,2026-12'),
    { aeronave: '', aba: null, meses: ['2026-12'] },
  );
});

test('atualiza apenas os parâmetros do financeiro', () => {
  const query = atualizarEstadoFinanceiroUrl('?origem=dashboard&aba=lancamentos&mes=2025-01', {
    aeronave: 'plane-2',
    aba: 'extrato',
    meses: ['2026-12', '2026-11', '2026-12'],
  });
  assert.equal(query, 'origem=dashboard&aba=extrato&mes=2026-11%2C2026-12&aeronave=plane-2');
});
