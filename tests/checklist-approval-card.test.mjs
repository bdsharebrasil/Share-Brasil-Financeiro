import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(new URL(p, import.meta.url), "utf8");
test("checklists responsivos preservam respostas e avançam após salvar", () => {
 const f=ler("../src/components/preparacao/PreparacaoVoo.tsx");
 const c=ler("../src/components/preparacao/ChecklistPerguntas.tsx");
 assert.match(c, /<Accordion\b/);
 assert.match(c, /ApprovalCardQuestion/);
 assert.match(c, /data-checklist-grid/);
 assert.match(c, /grid-cols-1[\s\S]*?md:grid-cols-2/);
 assert.match(c, /if \(await aoSalvar\(\)\) \{[\s\S]*?setAberta\(proximaPendente\?\.id\)/);
 assert.match(c, /onAnswersChange/);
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
