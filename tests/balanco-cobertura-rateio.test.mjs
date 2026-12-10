import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularBalancoMensal as calcular, simularProximaDespesa } from '../src/lib/balanco-cotistas.ts'
const ps = [{id:'a',nome:'A',dominio:'CLIENTES'},{id:'b',nome:'B',dominio:'CLIENTES'}]
const linha = (id,pessoa,devido,pago=0,pagador=null,extra={})=>({id,participanteId:pessoa,dominio:'CLIENTES',origemChave:'d1',competencia:'2026-10-01',categoria:'Seguro',descricao:'Seguro',tipo:'FIXO',devido,pagoReal:pago,pagadorId:pagador,direto:true,dataPagamento:'2026-10-03',status:'EM_ABERTO',...extra})
const run=(rs,ev=[],aj=[],participantes=ps)=>calcular(participantes,rs,ev,aj,'2026-10-01','2026-10-31')
test('F1: A paga R$ 400 no rateio de B em despesa 60/40: crédito contra B é R$ 400',()=>{
 const rateios=[linha('1','a',60000),linha('2','b',40000,40000,'a')]
 const pagamentos=[{id:'p-b',rateioId:'2',pagadorId:'a',tipoPagador:'COTISTA',valor:40000,data:'2026-10-04',status:'CONFIRMADO'}]
 const antes=structuredClone({rateios,pagamentos})
 const r=run(rateios,pagamentos)
 assert.equal(r.custoTotalCentavos,100000)
 assert.equal(r.pagoPessoalCentavos,40000)
 assert.equal(r.matrizBruta.a?.b,40000)
 assert.deepEqual(r.compensacoes,[{deId:'b',paraId:'a',valorCentavos:40000}])
 assert.deepEqual(r.despesas[0].cobertura,[{pagadorId:'a',beneficiarioId:'b',valorCentavos:40000}])
 assert.deepEqual({rateios,pagamentos},antes)
})
test('pagamento parcial da própria obrigação não cria crédito contra os demais',()=>{
 const r=run([linha('1','a',60000,30000,'a'),linha('2','b',40000)],[
  {id:'p-a',rateioId:'1',pagadorId:'a',valor:30000,data:'2026-10-04',status:'CONFIRMADO'},
 ])
 assert.deepEqual(r.compensacoes,[])
 assert.deepEqual(r.despesas[0].cobertura,[{pagadorId:'a',beneficiarioId:'a',valorCentavos:30000}])
})
test('pagamentos parciais próprios e desiguais não são redistribuídos entre cotistas',()=>{
 const r=run([linha('1','a',60000,30000,'a'),linha('2','b',40000,10000,'b')],[
  {id:'p-a',rateioId:'1',pagadorId:'a',valor:30000,data:'2026-10-04',status:'CONFIRMADO'},
  {id:'p-b',rateioId:'2',pagadorId:'b',valor:10000,data:'2026-10-04',status:'CONFIRMADO'},
 ])
 assert.deepEqual(r.compensacoes,[])
 assert.equal(r.despesas[0].pendenteCentavos,60000)
})
test('60/40: A pode financiar os dois rateios integralmente; cada um pagar sua parte zera o acerto',()=>{
 for (const pagadorB of ['a','b']) {
  const r=run([linha('1','a',60000,60000,'a'),linha('2','b',40000,40000,pagadorB)],[
   {id:'p-a',rateioId:'1',pagadorId:'a',valor:60000,data:'2026-10-04',status:'CONFIRMADO'},
   {id:'p-b',rateioId:'2',pagadorId:pagadorB,valor:40000,data:'2026-10-04',status:'CONFIRMADO'},
  ])
  assert.equal(r.pagoPessoalCentavos,100000)
  assert.equal(r.diferencaCustoPagamentoCentavos,0)
  assert.deepEqual(r.avisos,[])
  assert.deepEqual(r.compensacoes,pagadorB==='a'?[{deId:'b',paraId:'a',valorCentavos:40000}]:[])
 }
})
test('coberturas cruzadas compensam somente as partes efetivamente pagas',()=>{
 const rs=[linha('1','a',60000,20000,'b'),linha('2','b',40000,40000,'a')]
 const ps=[
  {id:'p-b',rateioId:'2',pagadorId:'a',valor:40000,data:'2026-10-04',status:'CONFIRMADO'},
  {id:'p-a',rateioId:'1',pagadorId:'b',valor:20000,data:'2026-10-05',status:'CONFIRMADO'},
 ]
 const r=run(rs,ps)
 assert.equal(r.matrizBruta.a.b,40000)
 assert.equal(r.matrizBruta.b.a,20000)
 assert.deepEqual(r.compensacoes,[{deId:'b',paraId:'a',valorCentavos:20000}])
 assert.deepEqual(run([...rs].reverse(),[...ps].reverse()).compensacoes,r.compensacoes)
})
test('três cotistas: pagamento destinado a C não cobre A nem B',()=>{
 const r=run([linha('1','a',50000),linha('2','b',30000),linha('3','c',20000,20000,'a')],[
  {id:'p-c',rateioId:'3',pagadorId:'a',valor:20000,data:'2026-10-04',status:'CONFIRMADO'},
 ],[],[...ps,{id:'c',nome:'C',dominio:'CLIENTES'}])
 assert.deepEqual(r.compensacoes,[{deId:'c',paraId:'a',valorCentavos:20000}])
 assert.deepEqual(r.despesas[0].cobertura,[{pagadorId:'a',beneficiarioId:'c',valorCentavos:20000}])
})
test('reembolso de A pela parte de B mantém crédito integral sem creditar o caixa Share',()=>{
 const r=run([linha('1','a',60000,60000,null,{direto:false}),linha('2','b',40000,40000,'a')],[
  {id:'p-a',rateioId:'1',pagadorId:null,tipoPagador:'SHARE',valor:60000,data:'2026-10-03',status:'CONFIRMADO'},
  {id:'p-b',rateioId:'2',pagadorId:'a',tipoPagador:'COTISTA',valor:40000,data:'2026-10-04',status:'CONFIRMADO'},
 ])
 assert.equal(r.pagoPessoalCentavos,40000)
 assert.deepEqual(r.compensacoes,[{deId:'b',paraId:'a',valorCentavos:40000}])
})
test('pagamento atual acima do devido do rateio não inventa cobertura de outro cotista',()=>{
 const r=run([linha('1','a',60000),linha('2','b',40000,50000,'a')],[
  {id:'p-b',rateioId:'2',pagadorId:'a',valor:50000,data:'2026-10-04',status:'CONFIRMADO'},
 ])
 assert.equal(r.pagoPessoalCentavos,50000)
 assert.deepEqual(r.despesas[0].cobertura,[{pagadorId:'a',beneficiarioId:'b',valorCentavos:40000}])
 assert.ok(r.avisos.some(a=>a.includes('excedente não atribuído')))
 const previa=simularProximaDespesa(r,10000,[{id:'a',peso:60},{id:'b',peso:40}])
 assert.equal(previa.preliminar,true)
 assert.deepEqual(previa.cenarios.find(c=>c.pagadorId==='b').compensacoes,[{deId:'b',paraId:'a',valorCentavos:34000}])
 assert.deepEqual(r.compensacoes,[{deId:'b',paraId:'a',valorCentavos:40000}])
})
test('ajuste de B para C transfere cobertura somente para C, sem redistribuir para A',()=>{
 const r=run([linha('1','a',50000),linha('2','b',40000,40000,'a'),linha('3','c',10000)],[
  {id:'p-b',rateioId:'2',pagadorId:'a',valor:40000,data:'2026-10-04',status:'CONFIRMADO'},
 ],[{id:'aj',origemRateioId:'2',destinoRateioId:'3',valor:10000,motivo:'C assume parte de B'}],
 [...ps,{id:'c',nome:'C',dominio:'CLIENTES'}])
 assert.equal(r.matrizBruta.a.b,30000)
 assert.equal(r.matrizBruta.a.c,10000)
 assert.equal(r.despesas[0].cobertura.reduce((s,c)=>s+c.valorCentavos,0),40000)
})
test('múltiplas parcelas não reutilizam o valor de um ajuste para encobrir pagamento excedente',()=>{
 const r=run([linha('1','a',40000),linha('2','b',40000,50000,'a'),linha('3','c',20000)],[
  {id:'p1',rateioId:'2',pagadorId:'a',valor:40000,data:'2026-10-04',status:'CONFIRMADO'},
  {id:'p2',rateioId:'2',pagadorId:'a',valor:10000,data:'2026-10-05',status:'CONFIRMADO'},
 ],[{id:'aj',origemRateioId:'2',destinoRateioId:'3',valor:10000,motivo:'C assume parte de B'}],
 [...ps,{id:'c',nome:'C',dominio:'CLIENTES'}])
 assert.equal(r.matrizBruta.a.b,30000)
 assert.equal(r.matrizBruta.a.c,10000)
 assert.equal(r.pagoPessoalCentavos,50000)
 assert.ok(r.avisos.some(a=>a.includes('excedente não atribuído')))
})

test('fechamento exibido usa a cobertura real do pagamento de A pela parte de B',async()=>{
 const { calcularAcertoContasCotistas }=await import('../src/lib/acerto-contas-cotistas.ts')
 const fontes={versao:1,aeronaveId:'av',participantes:ps,
  rateios:[linha('1','a',60000),linha('2','b',40000,40000,'a')],ajustes:[],
  pagamentos:[{id:'p-b',rateioId:'2',pagadorId:'a',tipoPagador:'COTISTA',valor:40000,data:'2026-10-04',status:'CONFIRMADO'}]}
 const resultado=calcularAcertoContasCotistas(fontes,['2026-10'])
 assert.equal(resultado.erro,null)
 assert.deepEqual(resultado.balanco.compensacoes,[{deId:'b',paraId:'a',valorCentavos:40000}])
})
