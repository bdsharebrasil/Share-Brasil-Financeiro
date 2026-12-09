import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

function carregarModulo(caminho, dependencias) {
  const source = readFileSync(new URL(caminho,import.meta.url),'utf8').replaceAll('import.meta.env','({})')
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
  const modulo={exports:{}}
  new Function('require','module','exports',outputText)(nome=>{
    if (nome in dependencias) return dependencias[nome]
    throw new Error(`Dependência não simulada: ${nome}`)
  },modulo,modulo.exports)
  return modulo.exports
}

test('criar saída e entrada preserva periodicidade no corpo enviado ao kernel',async()=>{
  const original=globalThis.fetch, chamadas=[]
  try{
    globalThis.fetch=async(url,init)=>{const body=JSON.parse(init.body);chamadas.push({url,body});return Response.json({id:'lancamento',...body})}
    const api=carregarModulo('../src/lib/financeiro-share-api.ts',{
      './documentos-financeiros':{},'./api':{API_BASE:'https://api.test'},'./errors':{},
      './supabase':{supabase:{auth:{getSession:async()=>({data:{session:{access_token:'teste'}}})}}},
      '@/lib/money':{},
    })
    for(const periodicidade of ['ÚNICO','EVENTUAL','MENSAL','BIMESTRAL','TRIMESTRAL','SEMESTRAL','ANUAL','A CADA 50 H','A CADA 100 H']){
      await api.criarDespesa({idempotency_key:'idempotencia-periodicidade',descricao:'Despesa teste',valor_centavos:12000,periodicidade,data_emissao:'2026-12-04'})
      const ultima=chamadas.at(-1);assert.ok(ultima.url.endsWith('/lancamentos/despesa'))
      assert.equal(ultima.body.periodicidade,periodicidade);assert.equal(ultima.body.valorCentavos,12000)
    }
    await api.emitirReceita({idempotency_key:'idempotencia-receita-periodica',descricao:'Receita teste',valor_centavos:12000,data_emissao:'2026-12-04',periodicidade:'MENSAL'})
    assert.equal(chamadas.at(-1).body.periodicidade,'MENSAL')
    assert.ok(chamadas.at(-1).url.endsWith('/lancamentos/receita'))
  }finally{globalThis.fetch=original}
})
test('operações da folha deixam a empresa Share definida pelo backend, sem seleção no cliente',async()=>{
  const chamadas=[]
  const api=carregarModulo('../src/lib/pagamentoSalarioApi.ts',{
    '@/lib/colaborador-api':{colaboradorRequest:async(path,init)=>{chamadas.push({path,init});return {}}},
  })
  const arquivo=new File(['%PDF-1.7'],'teste.pdf',{type:'application/pdf'})
  await api.lerHoleriteArquivo(arquivo,'colaborador')
  assert.equal(chamadas.at(-1).init.body.get('empresa_id'),null)
  await api.enviarAnexoPagamentoFolha(arquivo,'holerite','colaborador',2026,12)
  assert.equal(chamadas.at(-1).init.body.get('empresa_id'),null)
  await api.registrarPagamentoFolha({user_id:'colaborador'})
  assert.equal(JSON.parse(chamadas.at(-1).init.body).empresa_id,undefined)
  await api.buscarPagamentosFolha(2026,12)
  assert.equal(new URL(chamadas.at(-1).path,'https://api.test').searchParams.get('empresa_id'),null)
  await api.excluirPagamentosFolhaColaborador('colaborador',2026,12)
  assert.equal(new URL(chamadas.at(-1).path,'https://api.test').searchParams.get('empresa_id'),null)
  assert.equal(chamadas.at(-1).init.method,'DELETE')
})

