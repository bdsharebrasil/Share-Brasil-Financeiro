import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [topBar, css] = await Promise.all([
  readFile(new URL("../src/components/layout/TopBar.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/index.css", import.meta.url), "utf8"),
]);

test("relógios local e UTC compartilham o tamanho visual do controle METAR", () => {
  const relogios = [...topBar.matchAll(/tophead-control hidden items-center gap-2 rounded-\[9px\] border bg-card\/65 px-2\.5 py-2 text-\[11px\] font-mono/g)];
  assert.equal(relogios.length, 2);
  assert.match(topBar, /tophead-control flex items-center gap-2 overflow-hidden rounded-\[9px\].*px-2\.5 py-2 text-left text-\[11px\]/);
});

test("menus do TopHead em light mode usam fundo escuro e texto com contraste", () => {
  assert.match(css, /html:not\(\.dark\) \.app-topbar \.menu-cabecalho\s*\{[^}]*--menu-hover-bg:\s*#263746;[^}]*--menu-hover-fg:\s*#f8fafc;/s);
  assert.match(css, /html:not\(\.dark\) \.app-topbar \.menu-cabecalho\[aria-pressed="true"\]\s*\{[^}]*background-color:\s*#173247;[^}]*color:\s*#f8fafc;/s);
});
