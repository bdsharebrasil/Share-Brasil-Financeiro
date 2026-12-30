import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const form = await readFile(new URL("../src/components/diario/DiarioLancamentoForm.tsx", import.meta.url), "utf8");
const controle = await readFile(new URL("../src/pages/ControleAbastecimento.tsx", import.meta.url), "utf8");
const shareBrasil = await readFile(new URL("../src/pages/ShareBrasil.tsx", import.meta.url), "utf8");
const diario = await readFile(new URL("../src/pages/DiarioBordo.tsx", import.meta.url), "utf8");

test("edição do abastecimento vinculado mantém os dados e converte para atualização do vínculo atual", () => {
  assert.match(form, /function dadosAbastecimento\(item: Abastecimento\): FormValues[\s\S]*abastecimento_fornecedor_id: item\.fornecedor_id/);
  assert.match(form, /const editarAbastecimentoVinculado = \(\) => \{\s*setForm\(\(current\) => \(\{ \.\.\.current, abastecimento_id: "", abastecido: true \}\)\);\s*setAbastecimentoModo\("novo"\);/);
  assert.match(form, /Editar dados deste abastecimento/);
  assert.match(form, /!value\("abastecimento_id"\)[\s\S]*fornecedor_id: value\("abastecimento_fornecedor_id"\)/);
});

test("seletor de trechos usa registros do Diário e mês da data atual do abastecimento", () => {
  assert.match(controle, /options\?\.trechos_diario/);
  assert.match(controle, /useState\(\(\) => \(form\.data \|\| hojeLocal\(\)\)\.slice\(0, 7\)\)/);
});

test("Controle de Abastecimentos separa por aeronave quando o cotista tem mais de uma", () => {
  assert.match(controle, /function agruparPorAeronaveEMes\(registros: Abastecimento\[\]\)/);
  assert.match(controle, /const registrosCotista = useMemo\([\s\S]*?records\.filter\(\(r\) => cotistasDoRegistro\(r\)\.includes\(clienteId\)\)/);
  assert.match(controle, /const grupos = useMemo\(\(\) => agruparPorAeronaveEMes\(registrosCotista\)/);
  assert.match(controle, /const variasAeronaves =[\s\S]*?new Set\(registrosCotista\.map\(\(r\) => r\.matricula_registro \|\| "Sem aeronave"\)\)\.size > 1/);
  assert.match(controle, /const grupoAeronave = variasAeronaves \? grupos\.find\(\(g\) => g\.chave === aeronaveSel\) : grupos\[0\]/);
  assert.match(controle, /<nav aria-label="Pastas por aeronave"[\s\S]*?grupos\.map\(\(grupo\)/);
  assert.match(controle, /setAeronaveSel\(grupo\.chave\);\s*setMesSel\(null\)/);
  assert.match(controle, /Voltar para as aeronaves/);
});

test("duplicados são contados no cotista/aeronave e filtrados sem trocar a pasta do mês", () => {
  assert.match(controle, /identificarDuplicadosAbastecimento\(registrosCotista\)/);
  assert.match(controle, /const duplicadosNoMes =\s*grupoMes\?\.registros\.filter\(\(r\) => duplicados\.has\(chaveDuplicidadeAbastecimento\(r\)\)\)\.length/);
  assert.match(controle, /const registrosVisiveis = useMemo\([\s\S]*?!somenteDuplicados \|\| duplicados\.has\(chaveDuplicidadeAbastecimento\(r\)\)/);
  assert.match(controle, /const grupoMes = grupoAeronave\?\.meses\.find\(\(m\) => m\.chave === mesSel\)/);
  assert.match(controle, /const registrosTabela = registrosVisiveis\.filter\(\(r\) => idsMes\.has\(r\.id\)\)/);
  assert.match(controle, /onClick=\{\(\) => setSomenteDuplicados\(\(current\) => !current\)\}/);
  assert.match(controle, /onClick=\{\(\) => setMesSel\(mes\.chave\)\}/);
});

test("formulários do Share Brasil são remontados ao trocar entre novo e edição", () => {
  assert.match(shareBrasil, /<FormularioCadastroContato\s+key=\{editingContact\?\.id \|\| "novo-contato"\}/);
  assert.match(shareBrasil, /<FormularioCadastroContato key=\{hangarEditor \? hangarEditor\.id : "novo-hangar"\}/);
});

test("Documentos usa cards apenas no nível atual e oferece cards para subpastas", () => {
  assert.match(shareBrasil, /const visibleFolders = folders\.filter\(/);
  assert.match(shareBrasil, /const subfolders = folders\.filter\(/);
  assert.match(shareBrasil, /Pastas nesta pasta/);
});

test("Diário de Bordo exibe sucessos em um AnimatedToastStack sem alertas duplicados", () => {
  assert.match(diario, /useAnimatedToastStack\(\{ limit: 4 \}\)/);
  assert.equal((diario.match(/<AnimatedToastStack\b/g) || []).length, 1);
  assert.match(diario, /showSuccess\("Célula atualizada\."\)/);
  assert.match(diario, /showSuccess\(entryEditor \? "Lançamento atualizado\." : "Lançamento salvo\."\)/);
  assert.match(diario, /showSuccess\("Lançamento excluído\."\)/);
  assert.doesNotMatch(diario, /setNotice|\bnotice\b|app-alert--success/);
  assert.doesNotMatch(diario, /Lançamento salvo\. Atualize a página/);
});
