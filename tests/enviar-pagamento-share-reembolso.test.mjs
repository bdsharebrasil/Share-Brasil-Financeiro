import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8");
const api = await readFile(new URL("../src/lib/colaborador-api.ts", import.meta.url), "utf8");

test("modo Share oferece busca de perfis user_profiles e persiste o ID do colaborador", () => {
  assert.match(pagina, /buscarOpcoesRecibos\(\)/);
  assert.match(pagina, /recibos\.recebedores\.filter\(\(perfil\) => perfil\.origem === "user_profiles"\)/);
  assert.match(pagina, /Colaborador a reembolsar/);
  assert.match(pagina, /colaborador_id: form\.colaborador_id \|\| null/);
  assert.match(pagina, /colaborador_id: string/);
  assert.match(api, /export async function buscarOpcoesRecibos/);
});

test("reembolso Share para colaborador permanece sem cliente e sem rateio", () => {
  assert.match(pagina, /tipo, descricao: form\.descricao[\s\S]*colaborador_id: form\.colaborador_id \|\| null/);
  assert.doesNotMatch(pagina, /tipo: form\.colaborador_id \? "reembolso" : tipo/);
  assert.doesNotMatch(pagina, /\? \{ rateio_linhas: montarRateioLinhas\(\) \} : \{\}/);
  assert.doesNotMatch(pagina, /tipo === "share" && form\.colaborador_id && \(!form\.aeronave_id \|\| form\.cotista_ids\.length !== 1\)/);
  assert.match(pagina, /O colaborador ficará associado à despesa e ao respectivo pagamento/);
});

test("categoria Share usa o grupo retornado pelo cadastro em vez de forçar DESPESAS EMPRESA", () => {
  assert.match(pagina, /categoriaShareSelecionada\?\.grupo_categoria \|\| form\.grupo_categoria/);
  assert.match(pagina, /grupo_categoria: \(categoria\?\.grupo_categoria \|\| "DESPESAS EMPRESA"\)/);
  assert.match(pagina, /label: c\.grupo_categoria \? `\$\{c\.grupo_categoria\} · \$\{c\.nome\}` : c\.nome/);
  assert.match(pagina, /categoria_nome: categoria\?\.nome \|\| ""/);
  assert.doesNotMatch(pagina, /categoria_nome: form\.categoria_nome, grupo_categoria: "DESPESAS EMPRESA"/);
});
