import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const ficha = ler("../src/components/agendamento/FichaAgendaOperacional.tsx");
const checklist = ler("../src/components/agendamento/ChecklistPreVoo.tsx");
const preparacao = ler("../src/components/preparacao/PreparacaoVoo.tsx");
test("botão ativo abre diálogo e mantém etapas na ordem solicitada", () => {
  assert.match(ficha, /<Dialog[\s\S]*checklistDialogOpen/);
  assert.match(ficha, /setChecklistDialogOpen\(true\)/);
  assert.match(ficha, /1\. Coordenação e solo[\s\S]*2\. Aeronave[\s\S]*3\. Abastecimento destino[\s\S]*pendenciasChecklist > 0[\s\S]*4\. Pendências/);
  assert.match(preparacao, /<ExpandableTabs/);
  assert.doesNotMatch(checklist, /PesoBalanceamentoFicha/);
});
test("origem e destino usam escala própria, sem sobrescrever o checklist da origem", () => {
  assert.match(preparacao, /i\.id === 'abastecimento' \? renderAbastecimento\(eOrigem\)/);
  assert.match(preparacao, /aba === 'combustivel' \? destinos/);
  assert.match(preparacao, /if \(local\.id === eOrigem\?\.id\) d\.itens\.abastecimento/);
  assert.match(preparacao, /escala_id: local\.id/);
  assert.match(preparacao, /mostrarPendencias && pendencias > 0/);
});
