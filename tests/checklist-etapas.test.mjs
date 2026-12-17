import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const ficha = ler("../src/components/agendamento/FichaAgendaOperacional.tsx");
const checklist = ler("../src/components/agendamento/ChecklistPreVoo.tsx");
const preparacao = ler("../src/components/preparacao/PreparacaoVoo.tsx");
test("mobile abre diálogo, desktop mantém checklist inline e ordem das etapas", () => {
  assert.match(ficha, /<Dialog[\s\S]*checklistDialogOpen/);
  assert.match(ficha, /if \(mobile\) setChecklistDialogOpen\(true\)/);
  assert.match(ficha, /data-checklist-inline/);
  assert.match(ficha, /agenda-checklist-mobile/);
  assert.match(ficha, /<MotionButton/);
  assert.match(ficha, /1\. Coordenação e solo[\s\S]*2\. Aeronave[\s\S]*3\. Abastecimento destino[\s\S]*pendenciasChecklist > 0[\s\S]*4\. Pendências/);
  assert.match(preparacao, /role="tablist" aria-label="Etapas do checklist da aeronave"/);
  assert.match(preparacao, /role="tab"[\s\S]*aria-selected=\{ativa\}/);
  assert.doesNotMatch(preparacao, /Progresso dos checks|percentualCheck/);
  assert.doesNotMatch(checklist, /PesoBalanceamentoFicha/);
});
test("origem e destino usam escala própria, sem sobrescrever o checklist da origem", () => {
  assert.match(preparacao, /i\.id === 'abastecimento'[\s\S]*?content: renderAbastecimento\(eOrigem\)/);
  assert.match(preparacao, /aba === 'combustivel' \? destinos/);
  assert.match(preparacao, /if \(local\.id === eOrigem\?\.id\) d\.itens\.abastecimento/);
  assert.match(preparacao, /escala_id: local\.id/);
  assert.match(preparacao, /mostrarPendencias && pendencias > 0/);
});
