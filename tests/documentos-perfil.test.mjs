import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const profile = await readFile(new URL('../src/pages/perfil.tsx', import.meta.url), 'utf8');

test('documentos pessoais mostram pastas e abrem upload em diálogo', () => {
  assert.match(profile, /setDocumentoDialogAberto\(true\)/);
  assert.match(profile, /<Dialog open=\{documentoDialogAberto\}/);
  assert.match(profile, /Adicionar novo documento/);
  assert.match(profile, /id="arquivo-documento"/);
});
