import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [tabela, controle] = await Promise.all([
  readFile(new URL('../src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/financeiro-share/ControleZoomTabela.tsx', import.meta.url), 'utf8'),
]);

test('tabela de lançamentos cotista oferece zoom persistente e aplicado somente à tabela', () => {
  assert.match(tabela, /useZoomTabela\("financeiro-cotista-lancamentos-zoom"\)/);
  assert.match(tabela, /<ControleZoomTabela[\s\S]*?restaurar=\{\(\) => definirZoom\(100\)\}/);
  assert.match(tabela, /<table className="erp-tabela cotista-grid-table" style=\{\{ width: larguraTabela, zoom: zoom \/ 100 \}\}>/);
  assert.match(tabela, /className="erp-tabela-container cotista-table-viewport"[\s\S]*?aria-label="Tabela de lançamentos mensais"/);
  assert.match(controle, /aria-label="Diminuir tabela"/);
  assert.match(controle, /aria-label="Aumentar tabela"/);
  assert.match(controle, /aria-label="Restaurar tamanho padrão"/);
  assert.match(controle, /localStorage\.setItem\(chaveArmazenamento, String\(novo\)\)/);
});
