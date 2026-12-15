import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const component = await readFile(new URL('../src/components/dashboard/gestor/ConfiguracoesGestor.tsx', import.meta.url), 'utf8');

test('Caixa Share recolhe dados por grupo com Collapsible', () => {
  assert.match(component, /CollapsibleTrigger/);
  assert.match(component, /CollapsibleContent/);
  assert.match(component, /CollapsibleIndicator/);
  assert.match(component, /categoriasShareAgrupadas\.map/);
});

test('Caixa Cliente recolhe dados por categoria com Collapsible', () => {
  assert.match(component, /categoriasClienteOrdenadas\.map/);
  assert.match(component, /finance-config-group--client/);
  assert.match(component, /subcategorias\.length/);
});
