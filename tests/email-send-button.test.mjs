import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
const read = p => readFile(new URL('../src/' + p, import.meta.url), 'utf8');
test('compositores usam o botão animado com a promessa real de envio', async () => {
  for (const p of ['pages/Emails.tsx', 'pages/EmailPessoal.tsx', 'components/dashboard/financeiro/EnviarEmailClienteDialog.tsx']) {
    const source = await read(p);
    assert.match(source, /<SendButton\b/);
    assert.match(source, /onSend=\{enviar\}/);
    assert.match(source, /onComplete=/);
    assert.match(source, /return false;/);
    assert.match(source, /return true;/);
  }
});
test('falhas de envio não entram no estado de sucesso e cliques repetidos são bloqueados', async () => {
  const source = await read('components/motion/send-button.tsx');
  assert.match(source, /if \(result === false\)/);
  assert.match(source, /if \(busy.current \|\| disabled\) return/);
  assert.match(source, /catch \{\s*busy.current = false;/);
});
