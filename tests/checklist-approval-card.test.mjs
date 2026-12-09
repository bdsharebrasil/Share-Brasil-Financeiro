import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(new URL(p, import.meta.url), "utf8");
test("checklists usam ApprovalCard e persistem respostas no modelo existente", () => {
 const f=ler("../src/components/preparacao/PreparacaoVoo.tsx");
 const c=ler("../src/components/preparacao/ChecklistPerguntas.tsx");
 assert.match(c, /if \(mobile\) return/);
 assert.match(c, /<ApprovalCard/);
 assert.match(c, /data-checklist-grid/);
 assert.match(c, /if \(await aoSalvar\(\)\) \{\s*setPasso\(destino\)/);
 assert.match(f, /renderPerguntas\(itensOrdenados\(etapaSelecionada\), etapaSelecionada.id\)/);
 assert.match(f, /renderPerguntas\(coordenacaoItens, 'coordenacao'\)/);
 assert.match(f, /d\.itens\[i.id\] =/);
 assert.match(f, /i\.id === 'abastecimento' \? renderAbastecimento\(eOrigem\)/);
 assert.match(f, /oleo && o.value === 'CONCLUIDO'/);
 assert.doesNotMatch(f, /Marcar todos como feitos/);
});
test("ApprovalCard aceita campos específicos, condição de avanço e observação sem apagar seleção", () => {
 const f=ler("../src/components/agents/approval-card/index.tsx");
 assert.match(f, /question.content/);
 assert.match(f, /question\?\.canContinue \?\? isAnswered/);
 assert.match(f, /question.preserveSelectionOnCustom/);
});
