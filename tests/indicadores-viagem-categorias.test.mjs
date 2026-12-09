import test from "node:test";
import assert from "node:assert/strict";
import { calcularMediasCategoriasViagem } from "../src/lib/indicadores-despesas-cotista.ts";
test("média por relatório inclui zero de categoria, exclui falta de fonte e não duplica IDs", () => {
 const a={id:"a",categoriasCentavos:{Hospedagem:60000,Alimentação:10000}};
 const r=calcularMediasCategoriasViagem([a,a,{id:"b",categoriasCentavos:{Alimentação:20000}},{id:"c",categoriasCentavos:null}]);
 assert.equal(r.quantidade,2); assert.equal(r.semDetalhamento,1);
 assert.deepEqual(r.categorias,[{nome:"Hospedagem",totalCentavos:60000,mediaCentavos:30000},{nome:"Alimentação",totalCentavos:30000,mediaCentavos:15000}]);
 assert.deepEqual(calcularMediasCategoriasViagem([]),{quantidade:0,semDetalhamento:0,categorias:[]});
});
