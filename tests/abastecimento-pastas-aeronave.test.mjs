import assert from "node:assert/strict";
import test from "node:test";
import { agruparAbastecimentosPorAeronave } from "../src/lib/abastecimento-pastas.ts";

test("agrupa lançamentos por aeronave e preserva uma pasta para registros sem vínculo", () => {
  const resultado = agruparAbastecimentosPorAeronave([
    { id: "ab-1", aeronave_id: "aeronave-1", matricula_registro: null },
    { id: "ab-2", aeronave_id: "aeronave-1", matricula_registro: "PT-AAA" },
    { id: "ab-3", aeronave_id: "aeronave-2", matricula_registro: null },
    { id: "ab-4", aeronave_id: null, matricula_registro: null },
  ], [
    { id: "aeronave-1", matricula_registro: "PT-AAA", fabricante: "Cessna", modelo: "172" },
    { id: "aeronave-2", matricula_registro: "PT-BBB", fabricante: "Piper", modelo: "PA-28" },
  ]);

  assert.equal(resultado.temMultiplasAeronaves, true);
  assert.deepEqual(resultado.grupos.map(({ id, nome, registros }) => ({ id, nome, ids: registros.map((item) => item.id) })), [
    { id: "aeronave-1", nome: "PT-AAA", ids: ["ab-1", "ab-2"] },
    { id: "aeronave-2", nome: "PT-BBB", ids: ["ab-3"] },
    { id: "sem-aeronave", nome: "Sem aeronave", ids: ["ab-4"] },
  ]);
});

test("um único avião mais registros sem identificação não ativa a navegação por aeronave", () => {
  const resultado = agruparAbastecimentosPorAeronave([
    { id: "ab-1", aeronave_id: "aeronave-1", matricula_registro: "PT-AAA" },
    { id: "ab-2", aeronave_id: null, matricula_registro: null },
  ]);

  assert.equal(resultado.temMultiplasAeronaves, false);
});

test("matrículas identificam grupos distintos quando o id da aeronave não está presente", () => {
  const resultado = agruparAbastecimentosPorAeronave([
    { id: "ab-1", aeronave_id: null, matricula_registro: "PT-AAA" },
    { id: "ab-2", aeronave_id: null, matricula_registro: "PT-BBB" },
  ]);

  assert.equal(resultado.temMultiplasAeronaves, true);
  assert.deepEqual(resultado.grupos.map(({ nome }) => nome), ["PT-AAA", "PT-BBB"]);
});
