import assert from "node:assert/strict";
import test from "node:test";
import { abastecimentoCorrespondeBusca } from "../src/lib/abastecimento-busca.ts";

const registro = {
  numero_comanda: "COM-8042",
  numero_nf: "NF-119",
  local: "São Paulo",
  fornecedor_nome: "Aero Combustíveis",
  valor_total: 1250,
};

test("busca por comanda, nota e dados relacionados do abastecimento", () => {
  assert.equal(abastecimentoCorrespondeBusca(registro, "8042"), true);
  assert.equal(abastecimentoCorrespondeBusca(registro, "nf 119"), true);
  assert.equal(abastecimentoCorrespondeBusca(registro, "Aero 1250"), true);
});

test("busca ignora caixa e acentuação e não aceita resultados parciais entre termos", () => {
  assert.equal(abastecimentoCorrespondeBusca(registro, "sao paulo"), true);
  assert.equal(abastecimentoCorrespondeBusca(registro, "combustiveis 9999"), false);
  assert.equal(abastecimentoCorrespondeBusca(registro, "   "), true);
});
