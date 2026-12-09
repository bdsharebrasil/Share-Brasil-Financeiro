import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createElement} from "react";
import {Document,renderToBuffer} from "@react-pdf/renderer";
import {PDFDocument} from "pdf-lib";
import {ProjectionPage, AnaliseCotistaPage, InformativosPage} from "../src/components/FinanceiroCotista/BalancoClientePdf.tsx";
import {calcularInformativosVoo} from "../src/lib/informativos-voo-cotista.ts";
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

test("balanço usa capa institucional e exporta exatamente o arquivo da prévia",async()=>{
 const pdf=await readFile(new URL("../src/components/FinanceiroCotista/BalancoClientePdf.tsx",import.meta.url),"utf8");
 const tela=await readFile(new URL("../src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx",import.meta.url),"utf8");
 const previa=await readFile(new URL("../src/components/FinanceiroCotista/PreviaBalancoPdf.tsx",import.meta.url),"utf8");
 const capa=pdf.slice(pdf.indexOf('style={STYLE.cover}'),pdf.indexOf('</Page>',pdf.indexOf('style={STYLE.cover}')));
 assert.match(capa,/logoshare\.branco\.png/);
 assert.match(capa,/BALANÇO FINANCEIRO/);
 assert.match(capa,/AERONAVE/);
 assert.doesNotMatch(capa,/LinearGradient|<Circle|<Path|C\.gold/);
 assert.doesNotMatch(pdf,/#e5a823|#16a05a|#f0a500/i);
 assert.match(tela,/setPreviaPdf\(\{ blob: arquivo, nome:/);
 assert.match(tela,/Visualizar PDF/);
 assert.match(previa,/arquivo\.blob\.arrayBuffer\(\)/);
 assert.match(previa,/URL\.createObjectURL\(arquivo\.blob\)/);
 assert.match(previa,/download=\{arquivo\.nome\}/);
 assert.match(previa,/URL\.revokeObjectURL\(local\)/);
});

test("base sai do ranking sem retirar etapas, horas e distância; IDs repetidos não duplicam",()=>{
 const voos=[
 {id:"1",origem:"SBCY",destino:"SSQM",horasVoo:1,distanciaNm:100},
 {id:"2",origem:"SSQM",destino:"SBCY",horasVoo:2,distanciaNm:150},
 {id:"3",origem:"SBSI",destino:"SBCY",horasVoo:1,distanciaNm:50},
 ];
 const info=calcularInformativosVoo([...voos,voos[0]],[" sbcy "]);
 assert.equal(info.quantidade,3);
 assert.equal(info.horasVoo,4);
 assert.equal(info.distanciaNm,300);
 assert.deepEqual(info.destinos.map(d=>d.icao),["SSQM"]);
 assert.deepEqual(calcularInformativosVoo(voos.slice(1),["SBCY"]).destinos,[]);
});
test("análise e informativos individuais cabem em páginas A4 com dados de um mês",async()=>{
 const custo={total:300000,fixos:200000,variaveis:100000,extras:0,naoClassificados:0};
 const participante={id:"p1",nome:"Cotista A",custo,horas:2,mensal:[{...custo,mes:"2026-10",nome:"outubro de 2026"}],voos:[{id:"v1",data:"2026-10-02",origem:"SBCY",destino:"SSQM",horasVoo:2,distanciaNm:200}]};
 const balanco={meses:["2026-10"],mensais:[],voos:participante.voos,categorias:[{nome:"Combustível",total:300000,emprestimo:0,cotistas:new Map([["p1",300000]])}],total:custo,totalEmprestimos:0};
 const props={balanco,participante,aeronave:"PR-TEST",periodo:"outubro de 2026",baseAeronave:"SBCY",cotistas:[]};
 const doc=createElement(Document,{},createElement(AnaliseCotistaPage,props),createElement(InformativosPage,props));
 const bytes=await renderToBuffer(doc);
 assert.equal((await PDFDocument.load(bytes)).getPageCount(),2);
});
