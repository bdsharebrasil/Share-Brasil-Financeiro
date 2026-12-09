import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = await readFile(new URL('../src/components/caixa-holding/ModalMovimentoHolding.tsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../src/lib/financeiro-share-api.ts', import.meta.url), 'utf8');
const caixa = await readFile(new URL('../src/components/financeiro-share/LancamentosUnificados.tsx', import.meta.url), 'utf8');
const novo = await readFile(new URL('../src/components/caixa-holding/NovoMovimentoHoldingDialog.tsx', import.meta.url), 'utf8');
const holding = await readFile(new URL('../src/pages/CaixaHolding.tsx', import.meta.url), 'utf8');
const pendentes = await readFile(new URL('../src/components/financeiro-share/AbaMovimentosHolding.tsx', import.meta.url), 'utf8');

test('edição de movimento pago oferece saída por holding ou pagamento direto do sócio', () => {
  assert.match(source, /Tipo de saída/);
  assert.match(source, /Pagamento pela conta da holding/);
  assert.match(source, /Pagamento direto pela conta do sócio/);
  assert.match(source, /pago_diretamente: saidaDireta/);
});

test('pagamento direto não exige nem mantém vinculada uma conta bancária da holding', () => {
  assert.match(source, /!saidaDireta && !contaId/);
  assert.match(source, /conta_bancaria_id: saidaDireta \? null : contaId/);
  assert.match(source, /!saidaDireta && \(\s*<div[\s\S]*?<Label[^>]*>\{caixaConta/);
});

test('a baixa aberta no caixa Share usa o caixa Share e contas Share', () => {
  assert.match(caixa, /caixaOrigem="SHARE"/);
  assert.match(source, /caixaConta === "SHARE" \? tipo === "SHARE"/);
  assert.match(api, /caixa_origem: dados\.caixaOrigem \?\? "HOLDING"/);
});

test('o caixa Holding permite pagamento direto na baixa e criação de movimentos', () => {
  assert.match(source, /const permiteDireto = !reembolsoTripulante && caixaConta === "HOLDING" && !entrada && !legado/);
  assert.match(novo, /criarMovimentoHolding\(/);
  assert.match(novo, /holding_id: holdingId/);
  assert.match(novo, /Criar lançamento/);
  assert.match(holding, /Novo movimento/);
  assert.doesNotMatch(holding, /LancamentosUnificados|buscarBalancoEconomico/);
  assert.doesNotMatch(caixa, /NovoMovimentoHoldingDialog|recarregarHolding|ehHolding/);
  assert.match(pendentes, /Novo lançamento/);
  assert.match(pendentes, /Pagamento direto pela conta do sócio/);
});

test('a edição do Caixa Holding carrega rateios e permite ajustar tipo, percentuais e valor por sócio', () => {
  assert.match(source, /buscarRateiosMovimentoHolding\(movimento\.id\)/);
  assert.match(source, /Tipo de rateio/);
  assert.match(source, /Rateio da movimentação por sócio/);
  assert.match(source, /percentual_uso: Number\(linha\.percentualTexto/);
  assert.match(source, /valor_rateado_centavos: parseReaisToCentavos\(linha\.valorTexto\)/);
  assert.match(api, /socio_id: string/);
  assert.match(api, /percentual_sociedade\?: number \| null/);
  assert.match(api, /percentual_uso\?: number \| null/);
});

test('o formulário de edição Holding inclui os dados operacionais e documentais', () => {
  for (const campo of ['Periodicidade', 'Categoria', 'Fornecedor / favorecido', 'Documento', 'Nota fiscal', 'Recibo', 'Boleto', 'Demonstrativo', 'Observações']) {
    assert.ok(source.includes(campo), `faltou campo ${campo}`);
  }
});
