import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = await readFile(new URL('../src/pages/GerenciarCotistas.tsx', import.meta.url), 'utf8');

test('cadastro de holding oferece Share e fluxo próprio', () => {
  assert.match(page, /fluxo_financeiro: "share"/);
  assert.match(page, /value="share">Share Brasil/);
  assert.match(page, /value="propria">Própria/);
  assert.match(page, /fluxo_financeiro: form\.fluxo_financeiro/);
});

test('fluxo próprio não envia nem exibe conta bancária própria', () => {
  assert.match(page, /form\.fluxo_financeiro === "propria" \? null/);
  assert.match(page, /form\.fluxo_financeiro !== "propria" && texto\("conta_bancaria"/);
});
