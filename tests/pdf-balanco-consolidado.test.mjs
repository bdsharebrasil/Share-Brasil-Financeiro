import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createElement} from "react";
import {Document,renderToBuffer} from "@react-pdf/renderer";
import {PDFDocument} from "pdf-lib";
import {ProjectionPage} from "../src/components/FinanceiroCotista/BalancoClientePdf.tsx";
test("projeção de 1 a 45 horas é renderizada em uma página A4",async()=>{
 const rows=Array.from({length:45},(_,i)=>[String(i+1)+" h","R$ 22.160,00","R$ 3.121,78","R$ 0,00","R$ 25.281,78","R$ 162.640,10"]);
 const doc=createElement(Document,{},createElement(ProjectionPage,{aeronave:"PR-MDL",periodo:"outubro de 2026",nome:"Aeronave completa",rows,custo:{total:3090097,fixos:2216000,variaveis:874097,extras:0,naoClassificados:0},meses:1,horasBase:2.8,fatorFixo:1}));
 const bytes=await renderToBuffer(doc);
 assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);
});
test("PDF consolidado utiliza o mesmo acerto da tela e documentos completos",async()=>{
 const pdf=await readFile(new URL("../src/components/FinanceiroCotista/BalancoClientePdf.tsx",import.meta.url),"utf8");
 const tela=await readFile(new URL("../src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx",import.meta.url),"utf8");
 assert.match(tela,/resultadoAcerto=\{acerto\}/);
 assert.match(pdf,/resultadoAcerto \?\? calcularAcertoContasCotistas/);
 assert.doesNotMatch(pdf,/participante\.acerto|balanco\.compensacoes|Devido acumulado/);
 assert.match(pdf,/numerosDocumentosDoLancamento\(l\)/);
 assert.match(pdf,/numerosDocumentosDoLancamento\(original\)/);
 assert.match(pdf,/consolidado-lancamentos/);
 assert.match(pdf,/Gastos por categoria da aeronave/);
 assert.match(pdf,/Detalhamento mensal de custos/);
 assert.doesNotMatch(pdf,/\[0, 15, 30\]/);
});
