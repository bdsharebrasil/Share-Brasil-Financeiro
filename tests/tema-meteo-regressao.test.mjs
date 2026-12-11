import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const ler = p => readFileSync(new URL(p, import.meta.url), "utf8");
test("tema padrão escuro e preferência isolada pelo identificador autenticado", () => {
  assert.match(ler("../index.html"), /<html[^>]*class="dark"/);
  const tema = ler("../src/lib/tema-usuario.ts");
  assert.match(tema, /getItem\(PREFIXO \+ usuarioId\)/);
  assert.match(tema, /setItem\(PREFIXO \+ usuarioId, tema\)/);
  assert.match(tema, /return "dark"/);
  assert.doesNotMatch(ler("../src/components/layout/LayoutInterno.tsx"), /share-brasil-theme-v2/);
});
test("meteorologia é camada raster, não iframe, e mantém a rota em primeiro plano", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.doesNotMatch(mapa, /<iframe|embed\.windy\.com/);
  assert.match(mapa, /type: "raster", source: fonteId/);
  assert.match(mapa, /getLayer\("rota-linha"\) \? "rota-linha"/);
  assert.match(mapa, /removeLayer\(camadaId\)/);
  assert.match(mapa, /removeSource\(fonteId\)/);
});
test("tema claro não força cor de todos os títulos nem sombra branca sobre texto", () => {
  const css = ler("../src/styles/theme-unificado.css");
  assert.doesNotMatch(css, /html:not\(\.dark\) :is\(h1, h2, h3, h4, h5, h6\) \{\s*color:/);
  assert.match(css, /\.hero-panel h1 \{ color: white; text-shadow: none;/);
});
