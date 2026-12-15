import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const espelho = await readFile(new URL('../src/components/ponto/EspelhoPonto.tsx', import.meta.url), 'utf8');
const page = await readFile(new URL('../src/pages/PontoProfissional.tsx', import.meta.url), 'utf8');

test('espelho mostra dia da semana e sinaliza folgas e feriados', () => {
  assert.match(espelho, /diasSemana\[diaSemana\]/);
  assert.match(espelho, /const folga = fimDeSemana;/);
  assert.doesNotMatch(espelho, /const folga = fimDeSemana \|\|/);
  assert.match(espelho, /const escalaNaoLocalizada =[\s\S]*?\(d\.previstos_min \?\? 0\) > 0/);
  assert.match(espelho, /escalaNaoLocalizada[\s\S]*?\? "Escala não localizada"/);
  assert.match(espelho, /Feriado · \$\{feriado\}/);
  assert.match(espelho, /feriadosRecorrentes/);
  assert.match(page, /<EspelhoPonto[\s\S]*?feriados=\{feriados\}/);
});
