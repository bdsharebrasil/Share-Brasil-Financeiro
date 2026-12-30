import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, api] = await Promise.all([
  readFile(new URL("../src/pages/GerenciarCotistas.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/lib/colaborador-api.ts", import.meta.url), "utf8"),
]);

test("exclusão no cadastro de cotistas remove o vínculo cotista-aeronave", () => {
  assert.match(page, /await excluirVinculoAeronaveShare\(vinculoId\)/);
  assert.doesNotMatch(page, /excluirParticipacaoCotista/);
  assert.match(api, /excluirVinculoAeronaveShare[\s\S]{0,220}cotista-aeronave\/\$\{id\}[\s\S]{0,80}method: "DELETE"/);
});
