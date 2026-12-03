import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const temaBase = ler("../src/index.css");

function cor(css, token) {
  const nome = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`^\\s*${nome}:\\s*(#[a-fA-F0-9]{6});`, "m"));
  assert.ok(match, `Token ${token} deve ter valor hexadecimal`);
  return match[1];
}

function luminancia(hex) {
  const canais = [1, 3, 5].map((indice) => parseInt(hex.slice(indice, indice + 2), 16) / 255);
  const linear = canais.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
function contraste(a, b) {
  const [maisClara, maisEscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (maisClara + 0.05) / (maisEscura + 0.05);
}

test("modo claro não reintroduz tokens escuros em cartões e tabelas", () => {
  assert.doesNotMatch(temaBase, /Modo light: cards e tabelas usam #0D1317/);
  assert.doesNotMatch(temaBase, /background-color:\s*#DADDDD/);
  assert.match(temaBase.split("\n.dark {", 1)[0], /--card:\s*0 0% 100%/);
});

test("ações e estados da agenda mantêm contraste de texto nos dois temas", () => {
  const [claro, escuro] = temaBase.split("\n.dark {");
  const textoAcao = cor(claro, "--app-action-text");
  for (const tema of [claro, escuro]) {
    for (const token of ["--app-action", "--app-action-hover"]) {
      assert.ok(contraste(cor(tema, token), textoAcao) >= 4.5, token);
    }
    for (const estado of ["info", "success", "warning", "danger"]) {
      assert.ok(contraste(cor(tema, `--app-${estado}`), cor(tema, `--app-${estado}-soft`)) >= 4.5, estado);
    }
  }
});
