import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizarGrupoReembolsoEntrada } from "../src/lib/regras-baixa.ts";

test("grupos de entradas de reembolso usam um único rótulo de apresentação", () => {
  assert.equal(normalizarGrupoReembolsoEntrada("REEMBOLSO", "ENTRADA"), "REEMBOLSO · ENTRADA");
  assert.equal(normalizarGrupoReembolsoEntrada("REEMBOLSOS ENTRADAS", "ENTRADA"), "REEMBOLSO · ENTRADA");
});

test("grupo de despesas reembolsáveis de saída mantém sua classificação original", () => {
  assert.equal(normalizarGrupoReembolsoEntrada("DESPESAS REEMBOLSÁVEIS", "SAIDA"), "DESPESAS REEMBOLSÁVEIS");
  assert.equal(normalizarGrupoReembolsoEntrada("OUTRAS ENTRADAS", "ENTRADA"), "OUTRAS ENTRADAS");
});

test("cartão não apresenta Registrado por", async () => {
  const card = await readFile(new URL("../src/components/financeiro-design/BaixaStepperCard.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(card, /conta\.registradoPor|r\.registradoPor|Registrado por/);
});
