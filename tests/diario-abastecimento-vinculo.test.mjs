import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

test("abastecimento vinculado no Diário fica amarelo, em negrito e clicável", () => {
  const fonte = ler("../src/components/diario/LancamentosTabela.tsx");
  assert.match(fonte, /entry\.abastecimento_id \? <button/);
  assert.match(fonte, /font-black text-yellow-700 underline decoration-yellow-500/);
  assert.match(fonte, /dark:text-yellow-300/);
  assert.match(fonte, /onAbrirAbastecimento\?\.\(entry\.abastecimento_id!\)/);
});

test("lançamento destacado vindo de Abastecimentos ganha fundo amarelo", () => {
  const fonte = ler("../src/components/diario/LancamentosTabela.tsx");
  assert.match(fonte, /lancamentoDestacadoId/);
  assert.match(fonte, /bg-amber-200\/70/);
  assert.match(fonte, /diario-lancamento-\$\{entry\.id\}/);
});

test("abastecimento vinculado em Abastecimentos fica amarelo e abre o Diário", () => {
  const fonte = ler("../src/pages/ControleAbastecimento.tsx");
  assert.match(fonte, /aoAbrirLancamentoDiario/);
  assert.match(fonte, /vinculadoDiario/);
  assert.match(fonte, /cursor-pointer break-words text-left text-sm font-bold[^\"]*text-amber-700/);
  assert.match(fonte, /onClick=\{\(\) => onAbrirDiario\?\.\(record\)\}/);
  assert.match(fonte, /lancamento_diario_id/);
  assert.match(fonte, /Abrir lançamento no Diário de Bordo/);
});

test("layout coordena a navegação nos dois sentidos", () => {
  const fonte = ler("../src/components/layout/LayoutInterno.tsx");
  assert.match(fonte, /abastecimentoDiarioDestino/);
  assert.match(fonte, /diarioAbastecimentoDestino/);
  assert.match(fonte, /initialRecordId=\{abastecimentoDiarioDestino\?\.abastecimentoId\}/);
  assert.match(fonte, /aoAbrirLancamentoDiario/);
});

test("lançamento antigo com litros sem vínculo cria abastecimento ao salvar", () => {
  const fonte = ler("../src/components/diario/DiarioLancamentoForm.tsx");
  assert.match(fonte, /Number\(entry\?\.litros_combustivel_abastecido \|\| 0\) > 0/);
  assert.match(fonte, /"novo"/);
  assert.match(fonte, /cliente_tomador_emprestimo_id/);
});
