import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EmissaoRecibo.tsx", import.meta.url), "utf8");
const estilo = await readFile(new URL("../src/styles/emissao-recibo.css", import.meta.url), "utf8");

test("pagador lista cada cotista uma única vez, mesmo com várias aeronaves", () => {
  assert.match(pagina, /function cotistasUnicos\(cotistas: CotistaRecibo\[\]\)/);
  assert.match(pagina, /const pessoa = cotista\.cliente_id \|\| cotista\.socio_id \|\| cotista\.id;/);
  assert.match(pagina, /const cotistasPagadores = useMemo\([\s\S]*cotistasUnicos\(form\.aeronave_id \? cotistasDaAeronave : opcoes\.cotistas\)/);
  assert.equal((pagina.match(/\.\.\.cotistasPagadores\.map/g) || []).length, 2);
});

test("holdings aparecem no pagador mesmo sem aeronave selecionada", () => {
  assert.match(pagina, /const opcoesHoldingPagador = \(form\.aeronave_id \? holdingsDaAeronave : opcoes\.holdings\)/);
  assert.equal((pagina.match(/\.\.\.opcoesHoldingPagador,/g) || []).length, 2);
});

test("selecionar pagador define a aeronave quando ainda não há uma", () => {
  assert.match(pagina, /aeronave_id: atual\.aeronave_id \|\| cotista\?\.aeronave_id \|\| ""/);
  assert.match(pagina, /aeronave_id: atual\.aeronave_id \|\| holding\.aeronave_id,/);
});

test("PDF do recibo de pagamento usa o endereço salvo do pagador", () => {
  assert.match(pagina, /emissorLinhas: ehPagamento[\s\S]*?recibo\.endereco_pagador/);
  assert.match(pagina, /recibo\.cidade_pagador, recibo\.uf_pagador/);
});

test("a emissão de recibos usa o estilo escopado da tabela de referência", () => {
  assert.match(pagina, /import "@\/styles\/emissao-recibo\.css";/);
  assert.match(pagina, /className="route-enter documentos-despesas emissao-recibo"/);
  assert.match(estilo, /\.emissao-recibo-rodape \{[\s\S]*background: var\(--erp-section-head\)/);
});
