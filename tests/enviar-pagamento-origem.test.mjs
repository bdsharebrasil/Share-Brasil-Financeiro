import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8");
const historico = await readFile(new URL("../src/components/envio-pagamento/historico/history-model.ts", import.meta.url), "utf8");
const api = await readFile(new URL("../src/lib/colaborador-api.ts", import.meta.url), "utf8");
const erros = await readFile(new URL("../src/lib/errors.ts", import.meta.url), "utf8");
const dialogoEmail = await readFile(new URL("../src/components/dashboard/financeiro/EnviarEmailClienteDialog.tsx", import.meta.url), "utf8");

test("envio direto oferece origens de despesa após a seleção do cotista", () => {
  assert.match(pagina, /Deseja vincular uma despesa existente\?/);
  assert.match(pagina, /ABASTECIMENTOS/);
  assert.match(pagina, /RECIBOS/);
  assert.match(pagina, /RELATÓRIO DE VIAGEM/);
  assert.match(pagina, /form\.cotista_ids\.length > 0/);
});

test("seleção de despesa preenche valor, descrição, categoria e anexos", () => {
  assert.match(pagina, /descricao: String\(\s*descricaoDaOrigem\s*\|\|\s*item\.descricao\s*\|\|\s*item\.numero_recibo\s*\|\|\s*item\.numero_relatorio/);
  assert.match(historico, /texto\(dados\.descricao, dados\.numero_recibo, dados\.numero_relatorio, form\.descricao\)/);
  assert.match(pagina, /value=\{form\.origem_id \|\| ""\}/);
  assert.match(pagina, /onView=\{visualizarAnexoVinculado\}/);
  assert.match(pagina, /valor: item\.valor == null/);
  assert.match(pagina, /grupo_categoria:/);
  assert.match(pagina, /anexos: documentos\.length/);
  assert.match(api, /numeroVoo: string \| undefined/);
});

test("seleção e envio preservam o tipo e o ID estável da despesa de origem", () => {
	 assert.match(pagina, /origem_tipo:\s*origemTipo,\s*origem_id:\s*item\.id/);
  assert.match(pagina, /origem_tipo: form\.origem_tipo, origem_id: form\.origem_id/);
  assert.match(pagina, /RELATORIO_VIAGEM/);
});

test("rateio de abastecimento preserva fornecedor e vínculo de origem em cada linha", () => {
  assert.match(pagina, /fornecedor_id: item\.fornecedor_id \|\| fonteAbastecimento\?\.fornecedor_id \|\| ""/);
  assert.match(pagina, /origem_id: fonte\.id/);
  assert.match(pagina, /fornecedor_id: form\.fornecedor_id \|\| null/);
  assert.match(pagina, /\{ origem_tipo: form\.origem_tipo, origem_id: form\.origem_id \}/);
  assert.match(api, /fornecedor_id\?: string \| null; origem_tipo\?: "ABASTECIMENTO" \| "RECIBO" \| "RELATORIO_VIAGEM" \| null; origem_id\?: string \| null/);
});

test("despesa de cliente rateada cria um único envio com todas as linhas e converte uma vez", () => {
  assert.match(pagina, /else if \(tipo === "cliente" && !vinculoRelatorio\)/);
  assert.match(pagina, /const registroUnico: EnvioPagamento = jaCriado \?\? \{ \.\.\.\(await criarEnvioPagamento\(payload\)\), tipo \}/);
  assert.match(pagina, /rateio_linhas: montarRateioLinhas\(\),/);
  assert.match(pagina, /if \(tipo === "cliente" && !vinculoRelatorio\) \{\s*\/\/ Envio único: converte uma só vez/);
  assert.match(pagina, /for \(const envio of registros\.filter\(Boolean\)\) \{\s*await converterEnvio\(envio\);/);
});

test("envio da despesa envia documentos vinculados como arquivos, sem IDs temporários", () => {
  assert.match(pagina, /const prepararArquivosAnexoEmail = async \(ids: string\[\]\)/);
  assert.match(pagina, /carregarDocumentoFinanceiro\(anexo\.url\)/);
  assert.match(pagina, /prepararArquivosAnexo=\{prepararArquivosAnexoEmail\}/);
  assert.match(dialogoEmail, /anexos: prepararArquivos \? \[\] : idsAnexos/);
  assert.match(dialogoEmail, /arquivos,/);
  assert.match(api, /for \(const arquivo of payload\.arquivos \?\? \[\]\) body\.append\("arquivos", arquivo\)/);
});

test("duplicidade informa o usuário e não oferece opção para concluir mesmo assim", () => {
  assert.match(pagina, /envio foi bloqueado para evitar duplicidade/);
  assert.doesNotMatch(pagina, /confirmar_duplicidade|Concluir envio mesmo assim/);
  assert.match(erros, /despesa_origem_ja_enviada/);
  assert.match(erros, /Esta despesa já foi enviada para este cotista/);
});

test("aviso de duplicidade mostra anexos da despesa em modal que pode ser fechado", () => {
  assert.match(pagina, /Despesa já existente/);
  assert.match(pagina, /anexosFinanceiros/);
  assert.match(pagina, /setAnexoDuplicado\(anexo\)/);
  assert.match(pagina, /onClick=\{\(\) => setAnexoDuplicado\(null\)\}/);
  assert.match(pagina, /carregarDocumentoFinanceiro\(anexoDuplicado\.url, controller\.signal\)/);
  assert.match(pagina, /dark:bg-\[#15171c\]/);
});
