import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { normalizarStatusCotista } from "../src/lib/cadastro-cotista.ts";

const page = await readFile(new URL("../src/pages/GerenciarCotistas.tsx", import.meta.url), "utf8");

test("normaliza o status do D1 antes de exibir cotistas e sócios", () => {
  assert.equal(normalizarStatusCotista({ status: "INATIVO" }), "inativo");
  assert.equal(normalizarStatusCotista({ ativo: 0 }), "inativo");
  assert.equal(normalizarStatusCotista({ status: "ATIVO", ativo: 0 }), "inativo");
  assert.equal(normalizarStatusCotista({ status: "ATIVO", ativo: 1 }), "ativo");
  assert.match(page, /data\.clientes\.map\(\(cliente\) => \(\{[\s\S]*?normalizarStatusCotista\(cliente\)/);
  assert.match(page, /data\.socios\.map\(\(socio\) => \(\{[\s\S]*?normalizarStatusCotista\(socio\)/);
  assert.match(page, /data\.vinculos\.map\(\(vinculo\) => \(\{[\s\S]*?normalizarStatusCotista\(vinculo\)/);
  assert.match(page, /vinculos\.filter\(\s*\(item\) =>\s*item\.status !== "inativo" &&/);
});
