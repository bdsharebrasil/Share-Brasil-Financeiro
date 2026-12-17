import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('programação recarrega cotistas ao reabrir a mesma aeronave, sem reset por categorias',async()=>{
 const source=await readFile(new URL('../src/components/financeiro-share/ProgramarContaAPagarDialog.tsx',import.meta.url),'utf8');
 assert.match(source,/\[open, aeronaveId, reciboId, rateioDireto, colaboradorShare\]/);
 assert.doesNotMatch(source,/\[open, recibo, categorias\]/);
 assert.match(source,/atual\[cotista\.id\] \?\? \(!rateioDireto \? String\(Number\(cotista\.percentual_sociedade/);
});
