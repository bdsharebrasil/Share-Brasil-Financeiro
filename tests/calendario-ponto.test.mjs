import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const calendar = await readFile(new URL('../src/components/ponto/CalendarioPonto.tsx', import.meta.url), 'utf8');
const page = await readFile(new URL('../src/pages/PontoProfissional.tsx', import.meta.url), 'utf8');

test('calendário começa na segunda e sinaliza folgas e feriados', () => {
  assert.match(calendar, /const semana = \["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"\]/);
  assert.match(calendar, /inicioSemana = \(inicio\.getDay\(\) \+ 6\) % 7/);
  assert.match(calendar, /fimDeSemana/);
  assert.match(calendar, /feriadosRecorrentes/);
  assert.match(calendar, /Feriado/);
  assert.match(calendar, /Folga · sábado \/ domingo/);
  assert.match(page, /carregarConfiguracaoPonto/);
  assert.match(page, /feriados=\{feriados\}/);
});
