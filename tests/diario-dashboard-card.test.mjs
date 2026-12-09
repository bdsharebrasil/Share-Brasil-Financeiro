import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../src/pages/DiarioBordo.tsx", import.meta.url), "utf8");
const card = await readFile(new URL("../src/components/diario/DiarioAeronaveCard.tsx", import.meta.url), "utf8");
const theme = await readFile(new URL("../src/styles/theme-unificado.css", import.meta.url), "utf8");

test("o ano da aeronave da frota chega ao cabeçalho do diário", () => {
  assert.match(page, /ano: aircraft\.ano \?\? complemento\?\.ano \?\? null/);
  assert.match(page, /const aircraftYear = selected\.ano_fabricacao \?\? selected\.ano \?\? null;/);
});

test("o card explica as horas e minutos e usa elevação semântica do app", () => {
  assert.match(card, /formatHoras\(aeronave\.horas_ano\)[\s\S]*horas voadas em \{ano\}/);
  assert.match(card, /shadow-\[var\(--app-elevation-card\)\]/);
  assert.match(card, /className="dark group -my-px flex/);
  assert.match(card, /Disponível no mês[\s\S]*formatHoras\(Math\.abs\(restante\)\)/);
});

test("Novo Voo usa azul forte e hover mais claro", () => {
  assert.match(page, /className="btn btn-primary db-new-flight"/);
  assert.match(theme, /\.app-page \.db-new-flight\s*\{[^}]*background-color: var\(--app-action-hover\)/s);
  assert.match(theme, /color-mix\(in srgb, var\(--app-action-hover\) 85%, white\)/);
});
