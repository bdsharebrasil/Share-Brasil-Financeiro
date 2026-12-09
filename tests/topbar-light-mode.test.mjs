import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [topBar, css, tema, html] = await Promise.all([
  readFile(new URL("../src/components/layout/TopBar.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/index.css", import.meta.url), "utf8"),
  readFile(new URL("../src/styles/theme-unificado.css", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
]);

test("relógios local e UTC e o controle METAR mantêm o estilo compacto do cabeçalho", () => {
  const relogios = [...topBar.matchAll(/tophead-control hidden items-center gap-2 rounded-\[9px\] border bg-card\/65 px-2\.5 py-2 text-\[11px\] font-mono/g)];
  assert.equal(relogios.length, 2);
  assert.match(topBar, /aria-label="Abrir condições meteorológicas"[^\n]*tophead-control[^\n]*rounded-\[9px\][^\n]*text-\[11px\]/);
});

test("a barra do iOS fica acima da página e a barra do app respeita a área segura", () => {
  assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="black"/);
  const classes = topBar.match(/<header className="(app-topbar [^"]+)"/)?.[1];
  assert.ok(classes);
  assert.doesNotMatch(classes, /(?:^|:|\s)!?p[tyb]-|(?:^|:|\s)!?min-h-|(?:^|:|\s)-?m[tyb]-/);
  assert.match(tema, /--app-header-height: calc\(var\(--app-header-content-height\) \+ var\(--safe-area-top\)\)/);
  assert.match(tema, /\.app-shell \.app-topbar\s*\{[^}]*height: var\(--app-header-height\);[^}]*padding-block: calc\(var\(--safe-area-top\) \+/);
  assert.match(tema, /@media \(max-width: 767px\)[\s\S]*?\.app-shell \.app-topbar\s*\{\s*padding-block: calc\(var\(--safe-area-top\) \+/);
});

test("menus do TopHead em light mode usam fundo escuro e texto com contraste", () => {
  assert.match(css, /html:not\(\.dark\) \.app-topbar \.menu-cabecalho\s*\{[^}]*--menu-hover-bg:\s*#263746;[^}]*--menu-hover-fg:\s*#f8fafc;/s);
  assert.match(css, /html:not\(\.dark\) \.app-topbar \.menu-cabecalho\[aria-pressed="true"\]\s*\{[^}]*background-color:\s*#173247;[^}]*color:\s*#f8fafc;/s);
});

test("menus do avatar e notificações fecham fora, com Esc e após inatividade", () => {
  assert.match(topBar, /useDismiss\(notificacoesAbertas,[\s\S]*?notificacoesRef\)/);
  assert.match(topBar, /useDismiss\(perfilAberto,[\s\S]*?perfilRef\)/);
  assert.match(topBar, /}, 30_000\)/);
  assert.match(topBar, /onPointerDownCapture=\{registrarAtividadeMenu\}/);
  assert.match(topBar, /onKeyDownCapture=\{registrarAtividadeMenu\}/);
  assert.match(topBar, /onFocusCapture=\{registrarAtividadeMenu\}/);
});
