import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const profile = await readFile(new URL('../src/pages/perfil.tsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../src/lib/colaborador-api.ts', import.meta.url), 'utf8');

test('perfil permite editar dados pessoais, endereço e dados bancários', () => {
  assert.match(profile, /setEditandoDados\(true\)/);
  assert.match(profile, /id="perfil-endereco"/);
  assert.match(profile, /id="perfil-banco"/);
  assert.match(profile, /id="perfil-pix"/);
  assert.match(profile, /id="perfil-rg"/);
  assert.match(profile, /id="perfil-canac"/);
  assert.match(profile, /id="perfil-nascimento"/);
  assert.match(profile, /ESTADOS_BRASILEIRO\.map/);
  assert.match(profile, /TIPOS_CONTA_PERFIL\.map/);
  assert.match(profile, /TIPOS_CHAVE_PIX_PERFIL\.map/);
  assert.match(profile, /<PasswordReveal id="nova-senha"/);
  assert.match(profile, /<PasswordReveal id="confirmacao-senha"/);
  assert.match(profile, /cancelarEdicaoDados/);
  assert.doesNotMatch(profile, /<Label>Tipo de usuário<\/Label>/);
  assert.doesNotMatch(profile, /<Label>Status<\/Label>/);
  assert.doesNotMatch(profile, /<Label>Departamento<\/Label>/);
  assert.match(api, /"endereco" \| "cep" \| "cidade" \| "uf"/);
  assert.match(api, /"rg" \| "canac" \| "data_nascimento"/);
});
