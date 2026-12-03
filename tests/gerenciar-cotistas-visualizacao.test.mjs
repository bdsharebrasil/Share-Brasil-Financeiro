import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../src/pages/GerenciarCotistas.tsx", import.meta.url), "utf8");

test("cotista existente abre em visualização e só libera edição pelo botão", () => {
  assert.match(page, /const \[editando, setEditando\] = useState\(false\);/);
  assert.match(page, /setEditando\(id === null\)/);
  assert.match(page, /readOnly=\{!novo && !editando\}/);
  assert.match(page, /!novo && selecionado && !editando[\s\S]*Editar cotista/);
});

test("cabeçalho do cotista reúne logo, voltar à lista e controle de status", () => {
  assert.match(page, /src=\{selecionado\?\.url_logo \|\| "\/icon\.png"\}/);
  assert.match(page, /Voltar à lista/);
  assert.match(page, /Tornar inativo/);
});
