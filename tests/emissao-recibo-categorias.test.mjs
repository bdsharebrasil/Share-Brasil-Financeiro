import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EmissaoRecibo.tsx", import.meta.url), "utf8");
const secaoColaborador = pagina.slice(
  pagina.indexOf('<Campo label="Tipo de despesa"'),
  pagina.indexOf('form.tipo === "recibo_pagamento" && (', pagina.indexOf('<Campo label="Tipo de despesa"')),
);

test("despesa de aeronave usa categorias do cliente e despesa de empresa usa categorias Share", () => {
  const categoriaAeronave = secaoColaborador.slice(
    secaoColaborador.indexOf('form.natureza_despesa === "aeronave" && ('),
    secaoColaborador.indexOf('<Campo label="Aeronave"'),
  );
  const categoriaEmpresa = secaoColaborador.slice(
    secaoColaborador.indexOf('form.natureza_despesa === "empresa" && ('),
    secaoColaborador.indexOf('form.natureza_despesa === "empresa" &&\n                      form.categoria_id'),
  );

  assert.match(categoriaAeronave, /items=\{opcoes\.categorias_cliente\.map/);
  assert.match(categoriaEmpresa, /items=\{opcoes\.categorias\s*\.filter/);
  assert.match(categoriaEmpresa, /CATEGORIAS_EMPRESA\.has\(item\.id\)/);
});

test("recibo de colaborador sempre gera lançamento Share, sem holding ou rateio", () => {
  assert.doesNotMatch(secaoColaborador, /Holding para rateio/);
  assert.match(pagina, /if \(form\.tipo === "recibo_colaborador"\) return "share";\s*if \(form\.holding_id\) return "holding";/);
  assert.match(pagina, /holding_id:\s*form\.tipo === "recibo_colaborador"\s*\?\s*null\s*:\s*holdingSelecionada\?\.id \|\| null/);
});
