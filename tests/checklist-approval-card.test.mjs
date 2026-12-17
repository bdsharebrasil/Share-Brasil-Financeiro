import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(new URL(p, import.meta.url), "utf8");
test("checklist usa MultiStepForm por etapa, salva ao avançar e respeita somente leitura", () => {
 const f=ler("../src/components/preparacao/PreparacaoVoo.tsx");
 const m=ler("../src/components/ui/multi-step-form.tsx");
 assert.match(f, /from "@\/components\/ui\/multi-step-form"/);
 assert.match(f, /renderPerguntas\(itensOrdenados\(etapaSelecionada\), etapaSelecionada.id\)/);
 assert.match(f, /renderPerguntas\(coordenacaoItens, 'coordenacao'\)/);
 assert.match(f, /d\.itens\[i.id\] =/);
 assert.match(f, /i\.id === 'abastecimento'[\s\S]*?content: renderAbastecimento\(eOrigem\)/);
 assert.match(f, /oleo && o.value === 'CONCLUIDO'/);
 assert.match(f, /onBeforeNext=\{async \(\) => !dirty\.current \|\| Boolean\(await salvar\(false\)\)\}/);
 assert.match(f, /readOnly=\{readonly\}/);
 assert.doesNotMatch(f, /Marcar todos como feitos/);
 assert.match(m, /saved = await onBeforeNext\(current, values\)/);
 assert.match(m, /disabled=\{readOnly\}/);
});
test("ApprovalCard aceita campos específicos, condição de avanço e observação sem apagar seleção", () => {
 const f=ler("../src/components/agents/approval-card/index.tsx");
 assert.match(f, /question.content/);
 assert.match(f, /question\?\.canContinue \?\? isAnswered/);
 assert.match(f, /question.preserveSelectionOnCustom/);
});
