import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { anexosSelecionadosDoCotista, compartilharAnexos, selecionouTodosCotistas } from "../src/components/envio-pagamento/email-cotista.ts";

const pagina = await readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8");
const campo = await readFile(new URL("../src/components/ui/AnexosDinamicosField.tsx", import.meta.url), "utf8");

test("anexo sem cotista individual fica compartilhado somente com os cotistas selecionados para o envio", () => {
  assert.match(campo, /id: "__todos__", label: "Todos os cotistas da aeronave"/);
  assert.match(campo, /value=\{a\.cotista_id \|\| "__todos__"\}/);
  assert.match(pagina, /function anexoAplicaAoCotista\(anexo: AnexoLinha, cotistaId: string\)[\s\S]*return !anexo\.cotista_id \|\| anexo\.cotista_id === cotistaId/);
  assert.match(pagina, /const cotistasParaEmail = cotistasParaCriar\.filter/);
  assert.match(pagina, /anexosSelecionadosDoCotista\(anexosEnvioEmail, cotistaEmailDialogo\.id/);
});

test("selecionar todos cria payload individual por cotista preservando os mesmos anexos e números", () => {
  assert.match(pagina, /const todosCotistasSelecionados = selecionouTodosCotistas/);
  assert.match(pagina, /const anexosDoCotista = todosCotistasSelecionados[\s\S]*compartilharAnexos\(payload\.anexos\)/);
  assert.match(pagina, /idempotency_key: `\$\{idempotency_key\}:\$\{cotistaId\}`/);
  assert.match(pagina, /cotista_aeronave_id: cotistaId/);
});

test("modo somente programar não inicia o fluxo de e-mail", () => {
  assert.match(pagina, /Somente programar pagamento/);
  assert.match(pagina, /Programar e enviar por email/);
  assert.match(pagina, /if \(exigeCliente && modoConclusao === "programar_email" && !vinculoRelatorio\)/);
  assert.match(pagina, /modoConclusao === "programar_email" && envioRecemCriado && envioRecemCriado\.tipo !== "share"/);
});

test("programação direta sem e-mail converte cotistas Holding em despesas abertas", () => {
  assert.match(pagina, /if \(\(modoConclusao === "programar" && tipo === "cliente"\) \|\| vinculoRelatorio\) \{\s*for \(const cotista of cotistasParaCriar\)[\s\S]*?await converterEnvio\(envio\)/);
});

test("reabre e reenvia os mesmos anexos para todos sem perder números ou IDs", () => {
  const cotistas = [{ id: "a" }, { id: "b" }];
  const arquivos = [
    { id: "comum", numero: "01" },
    { id: "individual-a", numero: "02", cotista_id: "a" },
    { id: "individual-b", numero: "03", cotista_id: "b" },
  ];
  const ids = arquivos.map(({ id }) => id);
  assert.equal(selecionouTodosCotistas(cotistas, ["a", "b"]), true);
  assert.equal(selecionouTodosCotistas(cotistas, ["a"]), false);
  const rascunhoReaberto = JSON.parse(JSON.stringify(compartilharAnexos(arquivos)));
  for (const cotista of cotistas) {
    assert.deepEqual(anexosSelecionadosDoCotista(rascunhoReaberto, cotista.id, ids, {}), [
      { id: "comum", numero: "01" },
      { id: "individual-a", numero: "02" },
      { id: "individual-b", numero: "03" },
    ]);
  }
  assert.deepEqual(anexosSelecionadosDoCotista(arquivos, "a", ids, {}).map(({ id }) => id), ["comum", "individual-a"]);
});
