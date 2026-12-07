import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { lerCompetenciaFolha, guardarCompetenciaFolha, escolherCompetenciaFolha } from '../src/lib/folha-competencia.ts'
import { situacaoVisivelNoCaixa } from '../src/lib/visibilidade-caixa.ts'
import { campoDoHolerite, preencherLiquidoHolerite, chaveRegistroFolha, dadosHoleriteSalvos, valorFolhaValido } from '../src/lib/holerite-pagamento.ts'

// Executa as funções reais de importação/salvamento; UI e transporte são simulados.
const source=ts.createSourceFile('folha.tsx',readFileSync(new URL('../src/components/financeiro-share/PagamentoSalarioTab.tsx',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
const componente=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='PagamentoSalarioTab')
const nomes=['MAPA_CAMPOS','CAMPOS','valoresVazios','centavosParaTexto','salvar','enviarAnexo']
const declaracoes=[...source.statements,...componente.body.statements].filter(n=>
  ts.isVariableStatement(n)&&n.declarationList.declarations.some(d=>nomes.includes(d.name.getText(source)))
  || ts.isFunctionDeclaration(n)&&n.name?.text==='montarLinha').map(n=>n.getText(source)).join('\n')
function montarTeste(falhar=false, mesDocumento=11) {
  const pessoa={id:'emp',nome_completo:'Pessoa de Teste',nome_exibicao:null}
  const linhas=[],persistidos=[],avisos=[];let ultimoPayload,competencia={ano:'2026',mes:'12'}
  const dados={nomeColaborador:'PESSOA DE TESTE',ano:2026,mes:mesDocumento,tipoPagamento:'SALARIO',totalLiquidoCentavos:123456}
  const deps={
    linhas,colaboradores:[pessoa],ano:'2026',mes:'12',campoDoHolerite,preencherLiquidoHolerite,chaveRegistroFolha,dadosHoleriteSalvos,valorFolhaValido,
    parseReaisToCentavos:v=>Math.round(Number(v)*100),
    patch:(id,mudanca)=>{const i=linhas.findIndex(l=>l.userId===id);if(i>=0)linhas[i]={...linhas[i],...mudanca}},
    setLinhas:valor=>{const novas=typeof valor==='function'?valor(linhas):valor;linhas.splice(0,linhas.length,...novas)},
    setCompetenciasSalvas:()=>{},setExpandido:()=>{},setAno:valor=>competencia.ano=valor,setMes:valor=>competencia.mes=valor,
    toast:Object.fromEntries(['success','error','info','loading','dismiss'].map(tipo=>[tipo,texto=>avisos.push({tipo,texto})])),
    userFacingMessage:(e,padrao)=>e?.message||padrao,
    lerHoleriteArquivo:async()=>({leitura:dados}),enviarAnexoPagamentoFolha:async()=>({url:'/arquivo-persistido.pdf'}),
    buscarPagamentosFolha:async(ano,mes)=>({pagamentos:persistidos.filter(p=>p.competencia_ano===ano&&p.competencia_mes===mes)}),
    registrarPagamentoFolha:async payload=>{
      if(falhar)throw new Error('falha simulada ao salvar')
      ultimoPayload=payload
      const p={id:'p',user_id:payload.user_id,rotulo:'SALARIO',status:payload.status_pagamento,valor_centavos:payload.itens[0].valor_centavos,
        competencia_ano:payload.ano,competencia_mes:payload.mes,holerite_url:payload.holerite_url,holerite_dados_json:JSON.stringify(payload.holerite_dados)}
      persistidos.push(p);return {pagamentos:persistidos}
    },
  }
  const {outputText}=ts.transpileModule(declaracoes+'\nreturn {salvar,enviarAnexo,montarLinha};',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}})
  const funcoes=new Function(...Object.keys(deps),outputText)(...Object.values(deps))
  linhas.push({...funcoes.montarLinha(pessoa,[]),jaPago:true,dataPagamento:'2026-12-04',contaId:'banco'})
  return {funcoes,linhas,persistidos,avisos,pessoa,competencia,payload:()=>ultimoPayload}
}
test('importação salva no servidor a competência lida e pendente, mesmo com Já pago selecionado',async()=>{
  const t=montarTeste(false,12);await t.funcoes.enviarAnexo(t.linhas[0],new File(['%PDF-1.7'],'teste.pdf',{type:'application/pdf'}),'holerite')
  assert.equal(t.payload().mes,12);assert.equal(t.payload().ano,2026);assert.equal(t.payload().status_pagamento,'PENDENTE')
  assert.equal(t.payload().itens[0].valor_centavos,123456);assert.equal(t.payload().holerite_url,'/arquivo-persistido.pdf')
  assert.equal(t.linhas[0].registrado,true);assert.equal(t.linhas[0].status,'PENDENTE');assert.equal(t.linhas[0].dirty,true)
  assert.equal(t.linhas[0].dataPagamento,'2026-12-04')
  const aposReabrir=t.funcoes.montarLinha(t.pessoa,t.persistidos)
  assert.equal(aposReabrir.valores.salario,'1234.56');assert.equal(aposReabrir.holeriteUrl,'/arquivo-persistido.pdf');assert.equal(aposReabrir.status,'PENDENTE');assert.ok(aposReabrir.holeriteDados)
  assert.deepEqual(t.competencia,{ano:'2026',mes:'12'})
})
test('falha ao persistir não anuncia sucesso e mantém o preenchimento para tentar novamente',async()=>{
  const t=montarTeste(true);await t.funcoes.enviarAnexo(t.linhas[0],new File(['%PDF-1.7'],'teste.pdf',{type:'application/pdf'}),'holerite')
  assert.equal(t.persistidos.length,0);assert.equal(t.avisos.some(a=>a.tipo==='success'),false)
  assert.equal(t.linhas[0].dirty,true);assert.equal(t.linhas[0].holeriteUrl,'/arquivo-persistido.pdf')
})
test('reabrir respeita competência escolhida; sem preferência usa mês atual salvo ou último disponível',()=>{
  let valor=null;const storage={getItem:()=>valor,setItem:(_,v)=>valor=v}
  guardarCompetenciaFolha(storage,{ano:2026,mes:11})
  assert.deepEqual(lerCompetenciaFolha(storage),{ano:2026,mes:11})
  const atual={ano:2026,mes:12},novembro={ano:2026,mes:11,total:2}
  assert.equal(escolherCompetenciaFolha(lerCompetenciaFolha(storage),atual,[novembro]).mes,11)
  assert.equal(escolherCompetenciaFolha(null,atual,[novembro]).mes,11)
  assert.equal(escolherCompetenciaFolha(null,atual,[novembro,{...atual,total:1}]).mes,12)
  valor='{"ano":2026,"mes":99}';assert.equal(lerCompetenciaFolha(storage),null)
})
test('cancelados não voltam ao Caixa Share normal, mas continuam disponíveis no filtro do histórico',()=>{
  assert.equal(situacaoVisivelNoCaixa('CANCELADO','TODAS'),false)
  assert.equal(situacaoVisivelNoCaixa('CANCELADO','CANCELADO'),true)
  assert.equal(situacaoVisivelNoCaixa('PAGO','TODAS'),true)
  assert.equal(situacaoVisivelNoCaixa('EM_ABERTO','PAGO'),false)
})

test('documento de outro mês salva na competência do holerite sem usar o mês antigo da tela',async()=>{
  const t=montarTeste();await t.funcoes.enviarAnexo(t.linhas[0],new File(['%PDF-1.7'],'teste.pdf',{type:'application/pdf'}),'holerite')
  assert.equal(t.payload().mes,11);assert.equal(t.payload().status_pagamento,'PENDENTE')
  assert.deepEqual(t.competencia,{ano:'2026',mes:'11'})
})

test('comprovante separado é adicionado à coleção com o rótulo da rubrica selecionada',async()=>{
  const t=montarTeste()
  t.linhas[0].valores.horasVoo='125.50'
  t.linhas[0].rotuloComprovante='HORAS_VOO'
  await t.funcoes.enviarAnexo(t.linhas[0],new File(['%PDF-1.7'],'horas-voo.pdf',{type:'application/pdf'}),'comprovante')
  assert.equal(t.payload().itens[0].rotulo,'HORAS_VOO')
  assert.deepEqual(t.payload().comprovantes,[{rotulo:'HORAS_VOO',url:'/arquivo-persistido.pdf'}])
})
