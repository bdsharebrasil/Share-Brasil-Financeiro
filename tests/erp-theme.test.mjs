import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const temaBase = ler("../src/styles/theme-unificado.css");
const infraestrutura = ler("../src/index.css");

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
  assert.doesNotMatch(infraestrutura, /Modo light: cards e tabelas usam #0D1317/);
  assert.doesNotMatch(infraestrutura, /background-color:\s*#DADDDD/);
  const card = temaBase.split("\n.dark {", 1)[0].match(/--card:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  assert.ok(card, "Token --card deve usar o formato HSL");
  assert.deepEqual(card.slice(1).map(Number), [0, 0, 100]);
});

test("ações e estados da agenda mantêm contraste de texto no tema claro", () => {
  const [claro] = temaBase.split("\n.dark {");
  const textoAcao = cor(claro, "--app-action-text");
  for (const tema of [claro]) {
    for (const token of ["--app-action", "--app-action-hover"]) {
      assert.ok(contraste(cor(tema, token), textoAcao) >= 4.5, token);
    }
    for (const estado of ["info", "success", "warning", "danger"]) {
      assert.ok(contraste(cor(tema, `--app-${estado}`), cor(tema, `--app-${estado}-soft`)) >= 4.5, estado);
    }
  }
});

test("componentes partilham tokens e estados de seleção legíveis", () => {
  const erp = ler("../src/styles/erp-system.css");
  const agenda = ler("../src/pages/agendamentos-screen.css");
  const abas = ler("../src/components/ui/animated-sliding-tabs/src/components/sliding-tabs/Component.tsx");
  const financeiro = ler("../src/components/FinanceiroCotista/fechamento-balanco.css");
  const claro = temaBase.split("/* 02. TOKENS")[0];
  assert.match(claro, /--app-font-size: \.9375rem/);
  assert.match(claro, /--app-font-small: \.875rem/);
  assert.match(claro, /--app-control-radius: \.75rem/);
  assert.match(temaBase, /--app-font-sans: var\(--app-font\)/);
  assert.match(temaBase, /--erp-table-head: var\(--app-table-head\)/);
  assert.match(erp, /\[data-erp-tabs-trigger\]\[data-state="active"\] \{[^}]*background-color: var\(--app-action\);[^}]*color: var\(--app-action-text\)/);
  assert.match(abas, /bg-\[var\(--app-action\)\]/);
  assert.match(abas, /text-\[var\(--app-action-text\)\]/);
  assert.doesNotMatch(agenda, /#A9C0F1/i);
  assert.doesNotMatch(infraestrutura, /\.agenda-jornada-modal/);
  assert.match(financeiro, /font-size: var\(--app-font-size\)/);
  assert.match(financeiro, /\.fb #fb-panel-balanco \.fb-card \{[^}]*box-shadow: var\(--app-elevation\)/);
  assert.doesNotMatch(temaBase, /html:not\(\.dark\) \.diario-ref \{/);
});
