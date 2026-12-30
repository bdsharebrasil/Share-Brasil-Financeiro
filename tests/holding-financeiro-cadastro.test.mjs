import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = await readFile(new URL('../src/pages/GerenciarCotistas.tsx', import.meta.url), 'utf8');
const dialogoCaixaHolding = await readFile(new URL('../src/components/caixa-holding/NovoMovimentoHoldingDialog.tsx', import.meta.url), 'utf8');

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

test('caixa da holding permite registrar aporte com sócio, conta e forma de pagamento', () => {
  assert.match(dialogoCaixaHolding, /const FLUXOS = \["SAIDA", "ENTRADA", "APORTE", "ESTORNO"\]/);
  assert.match(dialogoCaixaHolding, /setFluxo\(fluxoValido\)/);
  assert.match(dialogoCaixaHolding, /socio_id: socioId \|\| undefined/);
  assert.match(dialogoCaixaHolding, /conta_bancaria_id: contaId \|\| undefined/);
  assert.match(dialogoCaixaHolding, /tipo_caixa: entradaOuAporte \? "HOLDING" : tipoCaixa/);
  assert.match(dialogoCaixaHolding, /fluxo,\s*valor_centavos: valorCentavos/);
  assert.match(dialogoCaixaHolding, /forma_pagamento: formaPagamento \|\| undefined/);
  assert.match(dialogoCaixaHolding, /fluxo === "ENTRADA" \|\| fluxo === "APORTE"\s*\? undefined/);
});
