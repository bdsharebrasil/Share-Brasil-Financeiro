import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const [configuracao, pagina] = await Promise.all([
  readFile(new URL('../src/components/ponto/ConfiguracaoPonto.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/pages/PontoProfissional.tsx', import.meta.url), 'utf8'),
]);

test('escala 5x2 usa scheduler semanal para trabalho, folga e horários', () => {
  assert.match(configuracao, /AvailabilityScheduler/);
  assert.match(configuracao, /tipo === "5X2" && ciclo\.length === 7/);
  assert.match(configuracao, /const enabled = item\?\.tipo !== "FOLGA"/);
  assert.match(configuracao, /start: item\?\.entrada \|\| "08:00"/);
  assert.match(configuracao, /end: item\?\.saida \|\| "17:30"/);
  assert.match(configuracao, /if \(!disponibilidade\.enabled\) return \{ tipo: "FOLGA" \}/);
});

test('gestão inicial mantém aba ao vivo ativa enquanto permissões carregam', () => {
  assert.match(pagina, /contexto\?\.permissoes\.gestor \|\| \(gestaoInicial && !contexto\)/);
});
