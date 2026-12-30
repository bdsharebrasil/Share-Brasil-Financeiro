import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = await readFile(new URL('../src/pages/GerenciarCotistas.tsx', import.meta.url), 'utf8');
const dialogoLancamento = await readFile(new URL('../src/components/FinanceiroCotista/NovoLancamentoCotistaDialog.tsx', import.meta.url), 'utf8');

test('cadastro de holding oferece Share e fluxo próprio', () => {
  assert.match(page, /fluxo_financeiro: "share"/);
  assert.match(page, /<SelectItem value="share">Share Brasil/);
  assert.match(page, /<SelectItem value="propria">\s*Própria/);
  assert.match(page, /fluxo_financeiro: form\.fluxo_financeiro/);
  assert.match(page, /value=\{String\(form\.fluxo_financeiro \|\| "share"\)\.toLowerCase\(\)\}/);
});

test('fluxo próprio não envia nem exibe conta bancária própria', () => {
  assert.match(page, /form\.fluxo_financeiro === "propria"\s*\?\s*null/);
  assert.match(page, /form\.fluxo_financeiro !== "propria"[\s\S]*?texto\("conta_bancaria"/);
});

test('holding exige aeronave no primeiro vínculo e oferece edição/exclusão dos vínculos', () => {
  assert.match(page, /Selecione a aeronave da holding e a cota do primeiro sócio/);
  assert.match(page, /aeronave_id: novaAeronaveId/);
  assert.match(page, /codigo_cliente:[\s\S]*?modelo_aeronave:/);
  assert.match(page, /vincularAeronaveSocioShare/);
  assert.match(page, /atualizarVinculoAeronaveShare/);
  assert.match(page, /excluirVinculoAeronaveShare/);
  assert.match(page, /await excluirVinculoAeronaveShare\(vinculoId\)/);
  assert.match(page, /100% da holding/);
});

test('aporte de holding grava aeronave, conta e forma com rateio fixo de 100% ao depositante', () => {
  assert.match(dialogoLancamento, /aeronave_id: aeronaveId \|\| undefined/);
  assert.match(dialogoLancamento, /categoria_nome: aporteHolding[\s\S]*?"ENTRADA BANCARIA"/);
  assert.match(dialogoLancamento, /grupo_categoria: aporteHolding \? "APORTE CLIENTE"/);
  assert.match(dialogoLancamento, /tipo_rateio: aporteHolding \? "FIXO"/);
  assert.match(dialogoLancamento, /conta_bancaria_id: aporteHolding[\s\S]*?contaBancariaAporteId/);
  assert.match(dialogoLancamento, /forma_pagamento: aporteHolding[\s\S]*?formaPagamentoAporte/);
  assert.match(dialogoLancamento, /percentual: 100,\s*valor_centavos: valorCentavos/);
});
