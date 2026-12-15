import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const login = await readFile(new URL('../src/pages/login.tsx', import.meta.url), 'utf8');

test('login usa o componente de revelar senha', () => {
  assert.match(login, /<PasswordReveal/);
  assert.match(login, /id="password"/);
  assert.match(login, /onValueChange=\{setPassword\}/);
  assert.doesNotMatch(login, /setShowPassword/);
});
