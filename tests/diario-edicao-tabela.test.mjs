import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../src/pages/DiarioBordo.tsx", import.meta.url), "utf8");
const tabela = await readFile(new URL("../src/components/diario/LancamentosTabela.tsx", import.meta.url), "utf8");

test("eventos do menu portado não iniciam arraste nem bloqueiam a edição da tabela", () => {
  assert.match(tabela, /const isWithinTable = \(event: React\.SyntheticEvent<HTMLDivElement>\) =>\s*event\.target instanceof Node && event\.currentTarget\.contains\(event\.target\);/);
  assert.equal((tabela.match(/if \(!isWithinTable\(event\)\) return;/g) || []).length, 4);
  assert.match(tabela, /DropdownMenuItem onSelect=\{\(\) => onEdit\?\.\(entry\)\}>.*Editar/);
});

test("detalhes do diário são aplicados somente à aeronave e competência da requisição ativa", () => {
  assert.match(page, /const chaveDetalheDiario = \(aeronaveId: string, periodo: \{ ano: number; mes: number \}\)/);
  assert.match(page, /const request = \+\+detailsRequest\.current/);
  assert.match(page, /if \(detailsRequest\.current === request && detailsContext\.current === context\) \{\s*if \(alvoFinal !== target\) \{[^}]*\}\s*setDetails\(loaded\);\s*\}/);
  assert.match(page, /const selectedDetails = detailsContext\.current === chaveDetalheDiario\(selected\.id, period\) \? details : null/);
  assert.match(page, /if \(!selected \|\| !details\?\.diario_mes \|\| detailsContext\.current !== chaveDetalheDiario\(selected\.id, period\)\) return/);
});

test("totais de Célula e Célula TVOO permanecem separados ao recarregar os detalhes mensais", () => {
  assert.match(page, /celula_anterior_ttotal/);
  assert.match(page, /celula_anterior_tvoo/);
  assert.match(page, /horas_periodo_ttotal/);
  assert.match(page, /horas_periodo_tvoo/);
  assert.match(page, /await loadDetails\(selected, period\)/);
});
