import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('programação recarrega cotistas ao reabrir a mesma aeronave, sem reset por categorias',async()=>{
 const source=await readFile(new URL('../src/components/financeiro-share/ProgramarContaAPagarDialog.tsx',import.meta.url),'utf8');
 const cargaCotistas=source.split('/* Carrega cotistas da aeronave */')[1].split('/* Cotistas elegíveis')[0];
 const reinicioFormulario=source.split('/* Reinicia o formulário ao abrir */')[1].split('// Categorias podem chegar')[0];
 assert.match(cargaCotistas,/if \(!open \|\| !aeronaveId\)/);
 assert.match(cargaCotistas,/buscarCotistasAeronave\(aeronaveId\)/);
 assert.match(cargaCotistas,/\}, \[open, aeronaveId, reciboId, rateioDireto\]\);/);
 assert.doesNotMatch(cargaCotistas,/collaboratorShare/);
 assert.match(reinicioFormulario,/if \(!open \|\| !recibo\) return/);
 assert.match(reinicioFormulario,/setCotistas\(\[\]\)/);
 assert.match(reinicioFormulario,/\}, \[open, recibo, reciboId\]\);/);
 assert.doesNotMatch(reinicioFormulario,/\}, \[[^\]]*categorias/);
 assert.match(cargaCotistas,/atual\[cotista\.id\] \?\? \(!rateioDireto \? String\(Number\(cotista\.percentual_sociedade/);
});
