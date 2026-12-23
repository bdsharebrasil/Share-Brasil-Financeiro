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
  assert.match(controle, /useState\(\s*\(\) => form\.data\.slice\(0, 7\)/);
});

test("Controle de Abastecimentos separa por aeronave quando o cotista tem mais de uma", () => {
  assert.match(controle, /agruparAbastecimentosPorAeronave/);
  assert.match(controle, /item\.cotista_ids\?\.includes\(clienteSelecionado\)/);
  assert.match(controle, /temMultiplasAeronaves && !aeronaveAberta/);
  assert.match(controle, /Pastas por aeronave/);
  assert.match(controle, /pastasPorAeronave\.map/);
  assert.match(controle, /registrosClienteVisiveis\.forEach/);
  assert.match(controle, /Voltar para aeronaves/);
});

test("duplicados são contados no cotista/aeronave e filtrados sem trocar a pasta do mês", () => {
  assert.match(controle, /identificarDuplicadosAbastecimento\(registrosCliente\)/);
  assert.match(controle, /contarDuplicadosAbastecimentoPorMes\(registrosClienteVisiveis, chavesDuplicadas\)/);
  assert.match(controle, /const registrosPastaVisiveis = useMemo/);
  assert.match(controle, /data-duplicate-badge/);
  assert.match(controle, /setSomenteDuplicados\(clicouDuplicados\)/);
  assert.match(controle, /registrosPastaVisiveis\.map/);
  const filtroBaseCotista = controle.match(/const registrosCliente = useMemo\([\s\S]*?\n {2}\}, \[clienteSelecionado, records, filters, tabCliente\]\);/)?.[0];
  assert.ok(filtroBaseCotista, "o conjunto base do cotista precisa estar explícito");
  assert.doesNotMatch(filtroBaseCotista, /somenteDuplicados/);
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
