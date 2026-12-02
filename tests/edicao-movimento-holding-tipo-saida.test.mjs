import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = await readFile(new URL('../src/components/financeiro-share/ModalMovimentoHolding.tsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../src/lib/financeiro-share-api.ts', import.meta.url), 'utf8');
const caixa = await readFile(new URL('../src/components/financeiro-share/LancamentosUnificados.tsx', import.meta.url), 'utf8');
const novo = await readFile(new URL('../src/components/financeiro-share/NovoMovimentoHoldingDialog.tsx', import.meta.url), 'utf8');
const pendentes = await readFile(new URL('../src/components/financeiro-share/AbaMovimentosHolding.tsx', import.meta.url), 'utf8');

test('edição de movimento pago oferece saída por holding ou pagamento direto do sócio', () => {
  assert.match(source, /Tipo de saída/);
  assert.match(source, /Pagamento pela conta da holding/);
  assert.match(source, /Pagamento direto pela conta do sócio/);
  assert.match(source, /pago_diretamente: caixaOrigem === "HOLDING" && pagamentoDireto/);
});

test('pagamento direto não exige nem mantém vinculada uma conta bancária da holding', () => {
  assert.match(source, /!saidaDireta && !contaId/);
  assert.match(source, /conta_bancaria_id: saidaDireta \? null : contaId/);
  assert.match(source, /!saidaDireta && <div className="space-y-1\.5"><Label htmlFor="mh-conta"/);
});

test('a baixa aberta no caixa Share usa o caixa Share e contas Share', () => {
  assert.match(caixa, /caixaOrigem=\{ehHolding \? "HOLDING" : "SHARE"\}/);
  assert.match(source, /caixaOrigem === "SHARE" \? tipo === "SHARE"/);
  assert.match(api, /caixa_origem: dados\.caixaOrigem \?\? "HOLDING"/);
});

test('o caixa Holding permite pagamento direto na baixa e criação de movimentos', () => {
  assert.match(source, /modo === "baixa"\) && caixaOrigem === "HOLDING" && !entrada/);
  assert.match(novo, /criarMovimentoHolding\(/);
  assert.match(novo, /holding_id: holdingId/);
  assert.match(novo, /Criar lançamento/);
  assert.match(caixa, /Novo lançamento/);
  assert.match(pendentes, /Novo lançamento/);
  assert.match(pendentes, /Pagamento direto pela conta do sócio/);
});
