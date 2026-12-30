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
test("mapa Leaflet da rota usa cartas DECEA, nuvens GOES e radar sem iframe Windy", () => {
  const mapa = ler("../src/components/plano/PlanoVooMap.tsx");
  assert.match(mapa, /from "leaflet"/);
  assert.match(mapa, /geoaisweb\.decea\.mil\.br\/geoserver\/ICA\/wms/);
  assert.match(mapa, /vw_aerovia_baixa_v2/);
  assert.match(mapa, /vw_aerovia_alta_v2/);
  assert.match(mapa, /GOES-East_ABI_GeoColor/);
  assert.match(mapa, /api\.rainviewer\.com\/public\/weather-maps\.json/);
  assert.doesNotMatch(mapa, /embed\.windy\.com|criarUrlMapaWindy|<iframe/);
  const meteo = ler("../src/components/plano/ConsultaMeteorologia.tsx");
  assert.match(meteo, /criarUrlMapaWindy/);
  assert.match(meteo, /buscarClima\(codigo\)/);
});
test("rota e régua náutica mostram distância NM e proa no mapa", () => {
  const mapa = ler("../src/components/plano/PlanoVooMap.tsx");
  assert.match(mapa, /arcoCirculoMaximo/);
  assert.match(mapa, /distanciaNM\(a, b\)/);
  assert.match(mapa, /proaVerdadeira\(a, b\)/);
  assert.match(mapa, /Régua náutica/);
  assert.match(mapa, /NM ·/);
  assert.match(mapa, /dashArray/);
});
test("abertura a partir de reserva vai ao mapa e mantém-no visível durante a busca de coordenadas", () => {
  const pagina = ler("../src/pages/PlanoDeVoo.tsx");
  const consultas = ler("../src/components/plano/ConsultasPlano.tsx");
  const hook = ler("../src/hooks/usarPlanoVoo.ts");
  assert.match(pagina, /setAbaCompleto\("rotas"\)/);
  assert.match(consultas, /<PlanoVooMap[\s\S]*?carregandoCoordenadas=/);
  assert.match(consultas, /pontos=\{plano\.pontos\}/);
  assert.match(hook, /setErroCoordenadas/);
  assert.match(hook, /pendentes\.some/);
  assert.match(hook, /tentarCoordenadas/);
});
test("mapa sem coordenadas oficiais não inventa linha da rota", () => {
  const mapa = ler("../src/components/plano/PlanoVooMap.tsx");
  assert.match(mapa, /semCoordenadas/);
  assert.match(mapa, /nenhuma posição é estimada/);
  assert.match(mapa, /aoRepetirConsultaCoordenadas/);
  assert.doesNotMatch(mapa, /VITE_OPENWEATHER_MAP_KEY|Provedor não configurado/);
});
test("tema claro não força cor de todos os títulos nem sombra branca sobre texto", () => {
  const css = ler("../src/styles/theme-unificado.css");
  const titulosDashboard = ler("../src/components/dashboard/ComponentesDashboard.tsx");
  assert.doesNotMatch(css, /html:not\(\.dark\) :is\(h1, h2, h3, h4, h5, h6\) \{\s*color:/);
  assert.match(titulosDashboard, /<h1[^>]*className="[^"]*text-white/);
  assert.match(css, /html:not\(\.dark\) :where\(h1, h2, h3, h4, h5, h6\) \{[^}]*text-shadow: none;/);
});
