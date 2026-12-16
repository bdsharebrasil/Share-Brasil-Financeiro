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
test("meteorologia separa observações pontuais AISWEB do mapa Windy em tela cheia", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.match(mapa, /criarUrlMapaWindy/);
  assert.match(mapa, /Mapa meteorológico Windy/);
  assert.match(mapa, /iframe independente; a linha e a régua MapLibre não são sobrepostas/);
  assert.match(mapa, /!fixed !inset-0 !m-0 !h-\[100dvh\]/);
  assert.match(mapa, /buscarClima\(icao\)/);
  assert.match(mapa, /marcador--meteo/);
  assert.match(mapa, /sem interpolação/);
  assert.doesNotMatch(mapa, /rainviewer\.com|openweathermap\.org|type: "raster", source: fonteId/);
});
test("rota e régua têm contorno contrastante, traçado tracejado e distância NM no meio", () => {
  const mapa = ler("../src/components/plano/MapaRota.tsx");
  assert.match(mapa, /id: "rota-linha-contorno"/);
  assert.match(mapa, /id: "rota-linha"[\s\S]*?"line-dasharray": \[2\.5, 1\.5\]/);
  assert.match(mapa, /id: "regua-linha-contorno"/);
  assert.match(mapa, /id: "regua-linha"[\s\S]*?"line-dasharray": \[3, 1\.5\]/);
  assert.match(mapa, /marcador--regua-distancia/);
  assert.match(mapa, /formatarNumero\(distanciaRegua\)} NM/);
  assert.match(mapa, /distanciaNM\(medidas\[0\]!, medidas\[1\]!\)/);
  assert.match(mapa, /Recolher medidas/);
  assert.doesNotMatch(mapa, /absolute bottom-3 left-3 right-3 grid grid-cols-2/);
});
test("abertura a partir de reserva vai ao mapa e mantém-no visível durante a busca de coordenadas", () => {
  const pagina = ler("../src/pages/PlanoDeVoo.tsx");
  const consultas = ler("../src/components/plano/ConsultasPlano.tsx");
  const hook = ler("../src/hooks/usarPlanoVoo.ts");
  assert.match(pagina, /setAbaCompleto\("rotas"\)/);
  assert.match(consultas, /const rotaValida = origemValida && destinoValido/);
  assert.match(consultas, /<MapaRota[\s\S]*?carregandoCoordenadas=/);
  assert.match(hook, /setErroCoordenadas/);
  assert.match(hook, /pendentes\.some/);
  assert.match(hook, /tentarCoordenadas/);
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
