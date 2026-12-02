import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = await readFile(new URL('../src/components/financeiro-share/ModalMovimentoHolding.tsx', import.meta.url), 'utf8');

test('edição de movimento pago oferece saída por holding ou pagamento direto do sócio', () => {
  assert.match(source, /Tipo de saída/);
  assert.match(source, /Pagamento pela conta da holding/);
  assert.match(source, /Pagamento direto pela conta do sócio/);
  assert.match(source, /pago_diretamente: pagamentoDireto/);
});

test('pagamento direto não exige nem mantém vinculada uma conta bancária da holding', () => {
  assert.match(source, /!saidaDireta && !contaId/);
  assert.match(source, /conta_bancaria_id: saidaDireta \? null : contaId/);
  assert.match(source, /pagamentoDireto\) && <div className="space-y-1\.5"><Label htmlFor="mh-conta"/);
});
