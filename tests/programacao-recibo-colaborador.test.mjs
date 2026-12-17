import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EmissaoRecibo.tsx", import.meta.url), "utf8");
const programacao = await readFile(new URL("../src/components/financeiro-share/ProgramarContaAPagarDialog.tsx", import.meta.url), "utf8");
const historico = await readFile(new URL("../src/components/financeiro-share/HistoricoRecibos.tsx", import.meta.url), "utf8");
const api = await readFile(new URL("../src/lib/colaborador-api.ts", import.meta.url), "utf8");
const erros = await readFile(new URL("../src/lib/errors.ts", import.meta.url), "utf8");

test("recibo de colaborador vai direto para programação financeira Share, sem e-mail", () => {
  const fluxo = pagina.slice(pagina.indexOf("const programarEmail"), pagina.indexOf("const fecharPdfPreview"));

  assert.match(fluxo, /if \(recibo\.tipo_recibo === "recibo_colaborador"\)[\s\S]*?setModalEmail\(false\);[\s\S]*?enviarParaProgramacaoShare\(recibo\);[\s\S]*?return;/);
  assert.match(pagina, /programarContaAPagarRecibo\(recibo\.id,[\s\S]*?data_vencimento: dataVencimento,[\s\S]*?categoria_id: categoriaId,[\s\S]*?linhas: \[\]/);
  assert.match(pagina, /"Enviar para programação Share"/);
  assert.match(pagina, /reciboProgramacaoAtivo\.tipo_recibo !== "recibo_colaborador"/);
  assert.match(pagina, /open=\{dialogProgramacaoAberto\}/);
  assert.match(historico, /"Enviar para programação Share"/);
  assert.match(historico, /recibo\.tipo_recibo !== "recibo_colaborador" \|\|[\s\S]*?"EMITIDO", "EMAIL_ENVIADO"/);
  assert.match(historico, /disabled=\{Boolean\(programandoReciboId\)\}/);
});

test("recibo de colaborador não abre o formulário genérico de rateio", () => {
  assert.doesNotMatch(programacao, /colaboradorShare/);
  assert.match(pagina, /setReciboProgramacao\(null\);[\s\S]*?setModalEmail\(false\);[\s\S]*?enviarParaProgramacaoShare\(recibo\)/);
  assert.match(api, /aeronave_id: string \| null/);
});

test("programação Share usa categorias Share para despesa de empresa", () => {
  assert.match(pagina, /form\.natureza_despesa === "aeronave"[\s\S]*?items=\{opcoes\.categorias_cliente\.map/);
  assert.match(pagina, /form\.natureza_despesa === "empresa"[\s\S]*?items=\{opcoes\.categorias[\s\S]*?CATEGORIAS_EMPRESA\.has/);
});

test("programação de colaborador exige vencimento e envia indicação explícita de sem rateio", () => {
  assert.match(pagina, /\['recibo_colaborador', 'recibo_pagamento'\]\.includes\(form\.tipo\) \|\| form\.data_vencimento/);
  assert.match(pagina, /obrigatorio=\{form\.tipo === "recibo_pagamento" \|\| form\.tipo === "recibo_colaborador"\}/);
  assert.match(pagina, /sem_rateio: true,[\s\S]*?linhas: \[\]/);
  assert.match(api, /sem_rateio\?: boolean/);
});

test("feedback da emissão é exibido em um canal e explica categoria Cliente sem vínculo Share", () => {
  assert.doesNotMatch(pagina, /TransientNotice/);
  assert.match(erros, /categoria_share_vinculada_nao_encontrada:[\s\S]*?categoria do Caixa Share/);
});
