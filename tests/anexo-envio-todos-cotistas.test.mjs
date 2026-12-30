import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { anexosDoCotista, anexosSelecionadosDoCotista, selecionouTodosCotistas } from "../src/components/envio-pagamento/email-cotista.ts";

const pagina = await readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8");
const campo = await readFile(new URL("../src/components/ui/AnexosDinamicosField.tsx", import.meta.url), "utf8");

test("anexo sem cotista individual fica compartilhado somente com os cotistas selecionados para o envio", () => {
  assert.match(campo, /id: "__todos__", label: "Todos os cotistas da aeronave"/);
  assert.match(campo, /value=\{a\.cotista_id \|\| "__todos__"\}/);
  assert.match(pagina, /function anexoAplicaAoCotista\(anexo: AnexoLinha, cotistaId: string\)[\s\S]*return filtrarAnexosDoCotista\(\[anexo\], cotistaId\)\.length > 0/);
  assert.match(pagina, /const cotistasParaEmail = cotistasParaCriar\.filter/);
  assert.match(pagina, /anexosSelecionadosDoCotista\(anexosEnvioEmail, cotistaEmailDialogo\.id/);
});

test("selecionar todos os destinatários não transforma anexos exclusivos em compartilhados", () => {
  assert.match(pagina, /const anexosDoCotista = filtrarAnexosDoCotista\(payload\.anexos, cotistaId\)/);
  assert.doesNotMatch(pagina, /selecionouTodosCotistas\(cotistas, form\.cotista_ids\)/);
  assert.match(pagina, /idempotency_key: `\$\{idempotency_key\}:\$\{cotistaId\}`/);
  assert.match(pagina, /cotista_id: cotistaId/);
  assert.match(pagina, /const documentosEmail = form\.anexos/);
});

test("modo somente programar não inicia o fluxo de e-mail", () => {
  assert.match(pagina, /Somente programar pagamento/);
  assert.match(pagina, /Programar e enviar por email/);
  assert.match(pagina, /if \(exigeCliente && modoConclusao === "programar_email" && !vinculoRelatorio\)/);
  assert.match(pagina, /modoConclusao === "programar_email" && envioRecemCriado && envioRecemCriado\.tipo !== "share"/);
});

test("programação direta sem e-mail converte cotistas Holding em despesas abertas", () => {
  assert.match(pagina, /const registroUnico: EnvioPagamento = jaCriado \?\? \{ \...\(await criarEnvioPagamento\(payload\)\), tipo \}/);
  assert.match(pagina, /if \(chaveEnvioUnico\) \{[\s\S]*?cotistasParaCriar\.forEach\(\(cotista\) => \{[\s\S]*?criados\[cotista\.id\] = registroUnico;[\s\S]*?registros = \[registroUnico\];/);
  assert.match(pagina, /if \(tipo === "cliente" && !vinculoRelatorio\) \{\s*\/\/ Envio único: converte uma só vez; todos os cotistas compartilham o registro\.[\s\S]*?for \(const envio of registros\.filter\(Boolean\)\) \{\s*await converterEnvio\(envio\)/);
  assert.match(pagina, /else \{\s*for \(const cotista of cotistasParaCriar\) \{\s*const envio = criados\[cotista\.id\]/);
  assert.match(pagina, /if \(\(modoConclusao === "programar" && \(tipo === "cliente" \|\| tipo === "reembolso"\)\) \|\| vinculoRelatorio\)/);
});

test("reabre e reenvia anexos mantendo a titularidade individual", () => {
  const cotistas = [{ id: "a" }, { id: "b" }];
  const arquivos = [
    { id: "comum", numero: "01" },
    { id: "individual-a", numero: "02", cotista_id: "a" },
    { id: "individual-b", numero: "03", cotista_id: "b" },
  ];
  const ids = arquivos.map(({ id }) => id);
  assert.equal(selecionouTodosCotistas(cotistas, ["a", "b"]), true);
  assert.equal(selecionouTodosCotistas(cotistas, ["a"]), false);
  const rascunhoReaberto = JSON.parse(JSON.stringify(arquivos));
  for (const cotista of cotistas) {
    const esperados = cotista.id === "a" ? ["comum", "individual-a"] : ["comum", "individual-b"];
    assert.deepEqual(anexosSelecionadosDoCotista(rascunhoReaberto, cotista.id, ids, {}).map(({ id }) => id), esperados);
    assert.deepEqual(anexosDoCotista(rascunhoReaberto, cotista.id).map(({ id }) => id), esperados);
  }
  assert.deepEqual(anexosSelecionadosDoCotista(arquivos, "a", ids, {}).map(({ id }) => id), ["comum", "individual-a"]);
});
