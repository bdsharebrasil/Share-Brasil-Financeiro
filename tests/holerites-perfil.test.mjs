import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const component = await readFile(new URL('../src/components/HoleritesPerfil.tsx', import.meta.url), 'utf8');
const profile = await readFile(new URL('../src/pages/perfil.tsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../src/lib/colaborador-api.ts', import.meta.url), 'utf8');

test('Extrato bancário inclui uma seção separada de holerites', () => {
  assert.match(profile, /abaExtrato === "holerites" \? <HoleritesPerfil/);
  assert.match(profile, />Holerites<\/button>/);
  assert.match(profile, /<ExtratoBancarioColaborador colaboradorId=\{dados\.perfil\.id\}/);
  assert.match(component, /Holerites por competência/);
  assert.match(component, /Filtrar holerites por ano/);
});

test('perfil apresenta estado da folha, data e comprovantes por rubrica', () => {
  assert.match(component, /statusPagamento\(item\.status\)/);
  assert.match(component, /Pago em/);
  assert.match(component, /Comprovante/);
  assert.match(component, /buscarFolhaColaborador/);
  assert.match(component, /rh-folder-list/);
  assert.match(component, /rh-folder-item/);
  assert.match(component, /\.filter\(\(grupo\) => grupo\.holerites\.length > 0\)/);
});

test('ação de ciência declara o limite jurídico e chama a API autenticada', () => {
  assert.match(component, /Assinar \/ confirmar ciência/);
  assert.match(component, /Confirmar ciência do holerite/);
  assert.match(component, /não constitui declaração de quitação nem comprova depósito do salário/);
  assert.match(api, /\/api\/colaborador\/folha-pagamento\/ciencia/);
});
