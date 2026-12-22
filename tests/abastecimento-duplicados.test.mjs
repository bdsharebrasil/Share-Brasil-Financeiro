import assert from "node:assert/strict";
import test from "node:test";
import {
  chaveDuplicidadeAbastecimento,
  contarDuplicadosAbastecimentoPorMes,
  identificarDuplicadosAbastecimento,
} from "../src/lib/abastecimento-duplicados.ts";

const abastecimento = (id, aeronaveId = "aeronave-1", data = "2026-12-10") => ({
  id,
  cliente_id: "cotista-1",
  socio_id: null,
  fornecedor_id: "fornecedor-1",
  aeronave_id: aeronaveId,
  matricula_registro: aeronaveId === "aeronave-1" ? "PT-AAA" : "PT-BBB",
  data,
  numero_nf: "NF-123",
  numero_comanda: "C-456",
  litros: 100,
  valor_total: 700,
});

test("duplicidades são identificadas dentro da mesma aeronave e cotista visível", () => {
  const original = abastecimento("ab-1");
  const duplicado = abastecimento("ab-2");
  const outraAeronave = abastecimento("ab-3", "aeronave-2");
  const registros = [original, duplicado, outraAeronave];
  const duplicados = identificarDuplicadosAbastecimento(registros);

  assert.deepEqual([...duplicados], [chaveDuplicidadeAbastecimento(original)]);
  assert.deepEqual([...contarDuplicadosAbastecimentoPorMes(registros, duplicados)], [["2026-12", 2]]);
});

test("contagem por mês inclui somente linhas realmente duplicadas", () => {
  const original = abastecimento("ab-1");
  const duplicado = abastecimento("ab-2");
  const outroMes = abastecimento("ab-3", "aeronave-1", "2026-11-10");
  const duplicados = identificarDuplicadosAbastecimento([original, duplicado, outroMes]);

  assert.equal(contarDuplicadosAbastecimentoPorMes([original, duplicado, outroMes], duplicados).get("2026-12"), 2);
  assert.equal(contarDuplicadosAbastecimentoPorMes([original, duplicado, outroMes], duplicados).has("2026-11"), false);
});
