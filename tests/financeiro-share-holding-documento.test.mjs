import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('endpoint de solicitações holding seleciona os campos de documento da movimentação', async () => {
  const backend = await read('../../backend/src/financeiroRoutes.ts');
  const query = backend.slice(backend.indexOf('listar(db, `SELECT mh.id, mh.id AS movimento_holding_id'), backend.indexOf('FROM movimentos_holding mh', backend.indexOf('listar(db, `SELECT mh.id, mh.id AS movimento_holding_id')));
  for (const field of ['numero_doc', 'numero_nf', 'numero_recibo', 'numero_boleto', 'numero_demonstrativo', 'url_doc', 'url_nf', 'url_recibo', 'url_boleto', 'url_demonstrativo']) {
    assert.match(query, new RegExp(`mh\\.${field}\\b`), `a query deve incluir ${field}`);
  }
});

test('tabela holding exibe o número real sem sintetizar valor e preserva referência no fluxo de baixa', async () => {
  const component = await read('../src/components/financeiro-share/AbaSolicitacoesPagamento.tsx');
  assert.match(component, /documento:\s*primeiroTexto\(item\.numero_nf, item\.numero_recibo, item\.numero_doc, item\.numero_demonstrativo, item\.numero_boleto\)\s*\?\?\s*"—"/);
  assert.match(component, /documento: primeiroTexto\(item\.numero_nf, item\.numero_recibo, item\.numero_doc, item\.numero_demonstrativo, item\.numero_boleto\)/);
  assert.match(component, /item\.numero_doc && <div><dt>Número do documento<\/dt><dd>\{item\.numero_doc\}<\/dd><\/div>/);
  assert.doesNotMatch(component, /documento:\s*"(?:DOC-)?\d+"/);
});

test('tipagem da API mantém campos de número e URL documental da movimentação holding', async () => {
  const api = await read('../src/lib/financeiro-share-api.ts');
  const type = api.slice(api.indexOf('export type MovimentoHoldingPendente ='), api.indexOf('\n};', api.indexOf('export type MovimentoHoldingPendente =')));
  for (const field of ['numero_doc', 'numero_nf', 'numero_recibo', 'numero_boleto', 'numero_demonstrativo', 'url_doc', 'url_nf', 'url_recibo', 'url_boleto', 'url_demonstrativo']) {
    assert.match(type, new RegExp(`${field}\\?: string \\| null`), `a tipagem deve incluir ${field}`);
  }
});

test('tabelas ERP em light mode usam fundo claro e texto de primeiro plano; dark mode permanece temático', async () => {
  const css = await read('../src/styles/erp-system.css');
  assert.match(css, /html:not\(\.dark\)[\s\S]{0,700}background-color: var\(--erp-surface-soft\);\s*color: hsl\(var\(--foreground\)\);/);
  assert.match(css, /html:not\(\.dark\) \.erp-financeiro \.erp-tabela thead,[\s\S]*?background-color: var\(--erp-surface-soft\);\s*color: hsl\(var\(--foreground\)\);/);
  assert.match(css, /\.dark :is\(\.app-table-frame, \.erp-tabela-container, \.responsive-table\) table thead th\s*\{\s*background-color: var\(--erp-section-head\);/);
});
