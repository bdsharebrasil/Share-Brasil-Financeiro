import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [page, table] = await Promise.all([
  readFile(new URL('../src/pages/CaixaHolding.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/caixa-holding/CaixaHoldingExtrato.tsx', import.meta.url), 'utf8'),
]);

test('extrato holding mantém padrões de tabela e acessibilidade responsiva', () => {
  assert.match(table, /role="region" aria-label="Tabela do extrato da holding/);
  assert.match(table, /tabIndex=\{0\} className="hidden max-w-full overflow-x-auto/);
  assert.match(table, /<caption className="sr-only">Movimentações financeiras da holding<\/caption>/);
  assert.match(table, /sticky top-0 z-\[1\] border-b border-border bg-muted/);
  assert.match(table, /odd:bg-background even:bg-muted\/20 hover:bg-muted\/50/);
  assert.match(table, /className="divide-y divide-border lg:hidden"/);
});

test('extrato holding oferece estado vazio, contagem e paginação ajustável', () => {
  assert.match(page, /Nenhum movimento encontrado para os filtros selecionados/);
  assert.match(page, /Exibindo \$\{\(paginaAtual - 1\) \* porPagina \+ 1\}/);
  assert.match(page, /aria-label="Páginas do extrato"/);
  assert.match(page, /aria-label="Movimentos por página"/);
  assert.match(page, /\[10, 25, 50, 100\]/);
  assert.match(page, /setPorPagina\(Number\(e\.target\.value\)\); setPagina\(1\)/);
});

test('mudanças visuais preservam ações específicas de movimentação holding', () => {
  assert.match(table, /aoEditar\(linha\)/);
  assert.match(table, /aoBaixar\(linha\)/);
  assert.match(table, /aoMarcar\(movimento\.id, event\.target\.checked\)/);
  assert.match(table, /const podeBaixar = !linha\.legado && !linha\.cancelado && !linha\.efetivado/);
});
