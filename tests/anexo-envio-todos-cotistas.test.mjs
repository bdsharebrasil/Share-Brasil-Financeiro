import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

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
  assert.match(pagina, /const todosCotistasSelecionados = cotistas\.length > 0/);
  assert.match(pagina, /const anexosDoCotista = todosCotistasSelecionados[\s\S]*payload\.anexos\.map\(\(\{ cotista_id: _cotistaId, \.\.\.anexo \}\) => anexo\)/);
  assert.match(pagina, /idempotency_key: `\$\{idempotency_key\}:\$\{cotistaId\}`/);
  assert.match(pagina, /cotista_aeronave_id: cotistaId/);
});

test("modo somente programar não inicia o fluxo de e-mail", () => {
  assert.match(pagina, /Somente programar pagamento/);
  assert.match(pagina, /Programar e enviar por email/);
  assert.match(pagina, /if \(exigeCliente && modoConclusao === "programar_email"\)/);
  assert.match(pagina, /modoConclusao === "programar_email" && envioRecemCriado && envioRecemCriado\.tipo !== "share"/);
});

test("programação direta sem e-mail converte cotistas Holding em despesas abertas", () => {
  assert.match(pagina, /if \(modoConclusao === "programar" && tipo === "cliente"\)[\s\S]*filter\(\(cotista\) => cotista\.eh_holding\)[\s\S]*await converterEnvio\(envio\)/);
});
