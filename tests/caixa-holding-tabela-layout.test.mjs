import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [page, table, modal] = await Promise.all([
  readFile(new URL('../src/pages/CaixaHolding.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/caixa-holding/CaixaHoldingExtrato.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/caixa-holding/ModalMovimentoHolding.tsx', import.meta.url), 'utf8'),
]);

test('extrato holding mantém padrões de tabela e acessibilidade responsiva', () => {
  assert.match(table, /role="region" aria-label="Tabela de lançamentos da holding; arraste para rolar horizontalmente"/);
  assert.match(table, /tabIndex=\{0\}[\s\S]*cn\("erp-tabela-container max-w-full/);
  assert.match(table, /onPointerDown=\{\(evento\) =>/);
  assert.match(table, /scrollLeft = arrasto\.scrollLeft - deslocamento/);
  assert.match(table, /onClickCapture=\{\(evento\) =>/);
  assert.match(table, /<caption className="sr-only">Lançamentos do movimento Holding<\/caption>/);
  assert.match(table, /<table className="erp-tabela min-w-\[1450px\]"/);
  assert.match(table, /\{ chave: "data", rotulo: "Emissão"/);
  assert.ok(table.indexOf('{ chave: "data"') < table.indexOf('{ chave: "socio"'));
  assert.match(table, /\{ chave: "periodicidade", rotulo: "Periodicidade"/);
  assert.match(table, /\{ chave: "documento", rotulo: "DOC"/);
  assert.match(table, /aria-label="Filtrar por data"/);
  assert.match(table, /aoMudarModoData\(modo\)/);
  assert.match(table, /aria-label="Filtrar por fluxo"/);
  assert.match(table, /aoMudarFiltroFluxo\(filtro\)/);
  assert.match(table, /erp-tabela-container/);
});

test('extrato holding oferece estado vazio, contagem e paginação ajustável', () => {
  assert.match(table, /Nenhum movimento encontrado para os filtros selecionados/);
  assert.match(page, /aria-label="Selecionar meses"/);
  assert.match(page, /aria-pressed=\{mesesSelecionados\.includes\(mesItem\)\}/);
  assert.match(page, /Todos os meses/);
  assert.match(page, /Exibindo \$\{\(paginaAtual - 1\) \* tamanhoPagina \+ 1\}/);
  assert.match(page, /aria-label="Páginas do extrato"/);
  assert.match(page, /aria-label="Movimentos por página"/);
  assert.match(page, /\[10, 25, 50, 100\]/);
  assert.match(page, /setPorPagina\(e\.target\.value === "todos" \? "todos" : Number\(e\.target\.value\)\); setPagina\(1\)/);
});

test('mudanças visuais preservam ações específicas de movimentação holding', () => {
  assert.match(table, /aoEditar\(linha\)/);
  assert.match(table, /aoBaixar\(linha\)/);
  assert.match(table, /aoMarcar\(movimento\.id, evento\.target\.checked\)/);
  assert.match(table, /MoreVertical size=\{14\}/);
  assert.match(table, /const podeBaixar = !linha\.legado && !linha\.cancelado && !linha\.efetivado/);
  assert.match(page, /useState<ModoData>\("emissao"\)/);
});

test('baixa do Caixa Holding permite informar pagamento pela Share', () => {
  assert.match(modal, /Quem realizou o pagamento\?/);
  assert.match(modal, /Conta da Share Brasil/);
  assert.match(modal, /caixaOrigem: caixaConta/);
  assert.match(modal, /será criado um reembolso devido à Share Brasil/);
});
