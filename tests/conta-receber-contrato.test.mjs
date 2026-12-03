import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/financeiro-share-api.ts', import.meta.url), 'utf8');
const helpers = source.slice(source.indexOf('const PREFIXOS_TIPO_DOCUMENTO'), source.indexOf('function normalizarLancamentoCaixa'));
const context = vm.createContext({
  resolverUrlDocumento: value => value ?? null,
  flagFinanceira: value => value === true || value === 1,
});
vm.runInContext(ts.transpileModule(helpers, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);

test('preserva detalhes resolvidos pela API sem depender das colunas do espelho', () => {
  const conta = context.normalizarContaFinanceira({
    id: 'conta-1', lancamentoId: 'lancamento-1', status: 'EM_ABERTO', valor: 125,
    dataEmissao: '2026-12-01', periodicidade: 'MENSAL', boletoUrl: '/boleto.pdf', nfUrl: '/nf.pdf',
    documento: 'DOC-123', tipoDocumento: 'COMANDA', numeroNf: 'NF-123',
    email_enviado_em: '2026-12-02', contaBancariaId: 'banco-1', fornecedorId: 'fornecedor-1', holdingId: 'holding-1',
  });
  assert.equal(conta.tipoDocumento, 'COMANDA');
  assert.equal(conta.documento, 'DOC-123');
  assert.equal(conta.numerosDocumento[0], 'NF-123');
  assert.equal(conta.dataEmissao, '2026-12-01');
  assert.equal(conta.periodicidade, 'MENSAL');
  assert.equal(conta.boletoUrl, '/boleto.pdf');
  assert.equal(conta.nfUrl, '/nf.pdf');
  assert.equal(conta.email_enviado_em, '2026-12-02');
  assert.equal(conta.contaBancariaId, 'banco-1');
  assert.equal(conta.fornecedorId, 'fornecedor-1');
  assert.equal(conta.holdingId, 'holding-1');
});

test('continua inferindo o tipo pelo número quando o lançamento não informa o tipo', () => {
  assert.equal(context.normalizarContaFinanceira({ tipoDocumento: null, numeroNf: 'NF-123' }).tipoDocumento, 'NOTA FISCAL');
  assert.equal(context.normalizarContaFinanceira({ tipoDocumento: null, numeroRecibo: 'REC-123' }).tipoDocumento, 'RECIBO');
});
