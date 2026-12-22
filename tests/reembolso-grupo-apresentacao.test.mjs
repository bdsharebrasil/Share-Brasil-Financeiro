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

test("cartão apresenta o responsável registrado no lançamento e no rateio pago", async () => {
  const card = await readFile(new URL("../src/components/financeiro-design/FlipCardBaixa.tsx", import.meta.url), "utf8");
  assert.match(card, /conta\.registradoPor[\s\S]*Registrado por/);
  assert.match(card, /r\.registradoPor && <p>Registrado por: \{r\.registradoPor\}/);
});
