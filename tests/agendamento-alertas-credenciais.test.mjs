import { test } from 'node:test'
import assert from 'node:assert/strict'
import {httpError,userFacingMessage} from '../src/lib/errors.ts'
import {readFile} from 'node:fs/promises'
test('exibe nome, documento e prazo devolvidos pelo backend sem mensagem genérica',()=>{
 const detail='A habilitação MLTE do comandante João venceu em 30/11/2026. Atualize o cadastro.'
 const e=httpError(409,{error:'habilitacao_mlte_vencida',detail},'agendamento')
 assert.equal(userFacingMessage(e,'fallback'),detail)
 const legacy=httpError(409,{error:'habilitacao_mlte_necessaria'},'agendamento')
 assert.match(legacy.message,/MLTE/)
 const cma=httpError(409,{error:'cma_vencido_ou_nao_cadastrado'},'agendamento')
 assert.match(cma.message,/CMA/)
 const generic=httpError(500,{error:'internal_error',detail:'SQL privado'},'agendamento')
 assert.doesNotMatch(generic.message,/SQL privado/)
})
test('criação, aprovação e edição apresentam alertas de tolerância retornados no sucesso',async()=>{
 const source=await readFile(new URL('../src/pages/Agendamentos.tsx',import.meta.url),'utf8')
 assert.equal((source.match(/resposta\.alertas\);/g)||[]).length,3)
 assert.match(source,/Habilitação do comandante irregular/)
 assert.match(source,/atenção às credenciais/)
})
