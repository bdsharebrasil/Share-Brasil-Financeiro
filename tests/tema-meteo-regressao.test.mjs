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
test("meteorologia do mapa mostra observações pontuais AISWEB e não simula uma grade meteorológica", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.doesNotMatch(mapa, /<iframe|embed\.windy\.com/);
  assert.match(mapa, /buscarClima\(icao\)/);
  assert.match(mapa, /marcador--meteo/);
  assert.match(mapa, /sem interpolação ou cobertura contínua/);
  assert.doesNotMatch(mapa, /rainviewer\.com|openweathermap\.org|type: "raster", source: fonteId/);
});
test("rota e régua são tracejadas e a distância NM fica no meio do traçado", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.match(mapa, /id: "rota-linha"[\s\S]*?"line-dasharray": \[2, 1\.5\]/);
  assert.match(mapa, /id: "regua-linha"[\s\S]*?"line-dasharray": \[2, 1\.5\]/);
  assert.match(mapa, /marcador--regua-distancia/);
  assert.match(mapa, /formatarNumero\(distanciaRegua\)} NM/);
  assert.match(mapa, /distanciaNM\(medidas\[0\]!, medidas\[1\]!\)/);
});
test("camadas meteorológicas sem chave usam observações pontuais AISWEB e não mostram provedor ausente", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.match(mapa, /buscarClima\(icao\)/);
  assert.match(mapa, /formatarObservacaoMeteo/);
  assert.match(mapa, /Fonte: Departamento de Controle do Espaço Aéreo - DECEA/);
  assert.doesNotMatch(mapa, /VITE_OPENWEATHER_MAP_KEY|VITE_METEO_VISIBILIDADE_TILES|Provedor não configurado/);
});
test("tema claro não força cor de todos os títulos nem sombra branca sobre texto", () => {
  const css = ler("../src/styles/theme-unificado.css");
  assert.doesNotMatch(css, /html:not\(\.dark\) :is\(h1, h2, h3, h4, h5, h6\) \{\s*color:/);
  assert.match(css, /\.hero-panel h1 \{ color: white; text-shadow: none;/);
});
