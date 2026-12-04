import test from 'node:test'
import assert from 'node:assert/strict'
import { campoDoHolerite, dadosHoleriteSalvos, chaveRegistroFolha, valorFolhaValido, preencherLiquidoHolerite } from '../src/lib/holerite-pagamento.ts'
const holerite={ano:2026,mes:12,totalLiquidoCentavos:450000,tipoPagamento:'SALARIO'}
test('competência/tipo são respeitados e o 13º não recebe parcela inventada',()=>{
  assert.equal(campoDoHolerite(holerite),'salario')
  assert.equal(campoDoHolerite({...holerite,tipoPagamento:'FERIAS'}),'ferias')
  assert.equal(campoDoHolerite({...holerite,tipoPagamento:'DECIMO_TERCEIRO'}),null)
  assert.equal(campoDoHolerite({...holerite,tipoPagamento:'DECIMO_TERCEIRO',parcelaDecimoTerceiro:'SEGUNDA'}),'decimo2')
})
test('dados completos sobrevivem à reabertura, sem importar situação de pagamento do arquivo',()=>{
  const json=JSON.stringify({...holerite,rubricas:[{descricao:'Salário',vencimentosCentavos:500000}],rotuloPagamento:'SALARIO'})
  assert.deepEqual(dadosHoleriteSalvos(json),JSON.parse(json))
  assert.equal(dadosHoleriteSalvos('{invalido'),null)
})
test('zero é válido; texto inválido não pode virar salário zero',()=>{
  for(const v of ['0','0,00','4500.00','4.500,00']) assert.equal(valorFolhaValido(v),true)
  for(const v of ['abc','-1','4,500','1.23.4','']) assert.equal(valorFolhaValido(v),false)
})
test('nova leitura substitui o líquido anterior e não gera pagamentos pelas rubricas ou pelo bruto',()=>{
  const valores={salario:'9999.99',ferias:'',decimo1:'',decimo2:'',beneficio:'',horasVoo:'',extra:'',rescisao:'',adiantamento:''}
  const resultado=preencherLiquidoHolerite(valores,{...holerite,totalVencimentosCentavos:500000,totalDescontosCentavos:50000},'salario')
  assert.equal(resultado.salario,'4500.00');assert.equal(resultado.beneficio,'');assert.equal(resultado.extra,'')
  assert.equal(valores.salario,'9999.99')
  assert.deepEqual(preencherLiquidoHolerite(valores,holerite,null),valores)
})
test('a chave é estável no retry e muda ao registrar pago ou alterar o banco/anexo',async()=>{
  const base={status:'PENDENTE',valor:450000,conta:'b1',holerite:'h1'}
  const chave=await chaveRegistroFolha('emp','2026','12',base)
  assert.equal(chave,await chaveRegistroFolha('emp','2026','12',base));assert.ok(chave.length<=200)
  for(const extra of [{status:'PAGO'},{conta:'b2'},{holerite:'h2'}]) assert.notEqual(chave,await chaveRegistroFolha('emp','2026','12',{...base,...extra}))
})
