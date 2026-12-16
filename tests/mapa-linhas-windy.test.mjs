import assert from "node:assert/strict";
import test from "node:test";
import { garantirCamadasLinha } from "../src/lib/mapa-linhas.ts";
import { criarUrlMapaWindy } from "../src/lib/windy-embed.ts";

function mapaFalso(fontes = new Map(), camadas = new Map()) {
  const novasCamadas = [];
  let styleLoaded = true; // começa carregado
  const handlers = new Map();
  return {
    fontes,
    camadas,
    novasCamadas,
    getSource: id => fontes.get(id),
    addSource: (id, especificacao) => fontes.set(id, { dados: especificacao.data, setData(dados) { this.dados = dados; } }),
    getLayer: id => camadas.get(id),
    addLayer: (camada, antesDe) => {
      novasCamadas.push({ id: camada.id, antesDe });
      camadas.set(camada.id, camada);
    },
    isStyleLoaded: () => styleLoaded,
    on: (event, handler) => handlers.set(event, handler),
    off: (event, handler) => { if (handlers.get(event) === handler) handlers.delete(event); },
    triggerIdle: () => { styleLoaded = true; const h = handlers.get("idle"); if (h) { handlers.delete("idle"); h(); } },
    setStyleLoading: () => { styleLoaded = false; },
  };
}

const dados = { type: "FeatureCollection", features: [] };
const camadas = [
  { id: "linha-contorno", type: "line", source: "rota", paint: { "line-width": 8 } },
  { id: "linha", type: "line", source: "rota", paint: { "line-width": 4 } },
];

test("garante fonte e camadas de linha e atualiza fonte existente sem duplicar camadas", () => {
  const mapa = mapaFalso();
  garantirCamadasLinha(mapa, "rota", dados, camadas);
  assert.equal(mapa.fontes.get("rota").dados, dados);
  assert.deepEqual(mapa.novasCamadas.map(item => item.id), ["linha-contorno", "linha"]);

  const atualizado = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[0, 0], [1, 1]] } }] };
  garantirCamadasLinha(mapa, "rota", atualizado, camadas);
  assert.equal(mapa.fontes.get("rota").dados, atualizado);
  assert.equal(mapa.novasCamadas.length, 2);
});

test("recria camada ausente atrás da linha mesmo quando a fonte já existe", () => {
  let dadosAtuais = null;
  const mapa = mapaFalso(
    new Map([["regua", { setData(dados) { dadosAtuais = dados; } }]]),
    new Map([["linha", camadas[1]]]),
  );
  garantirCamadasLinha(mapa, "regua", dados, camadas);
  assert.equal(dadosAtuais, dados);
  assert.deepEqual(mapa.novasCamadas, [{ id: "linha-contorno", antesDe: "linha" }]);
});

test("constrói URL Windy com camada, unidades aeronáuticas e posição da rota", () => {
  const url = new URL(criarUrlMapaWindy({ lat: -15.5, lon: -56.3, overlay: "wind", zoom: 5, marker: false }));
  assert.equal(url.origin, "https://embed.windy.com");
  assert.equal(url.pathname, "/embed.html");
  assert.equal(url.searchParams.get("overlay"), "wind");
  assert.equal(url.searchParams.get("product"), "ecmwf");
  assert.equal(url.searchParams.get("level"), "surface");
  assert.equal(url.searchParams.get("metricWind"), "kt");
  assert.equal(url.searchParams.get("lat"), "-15.5");
  assert.equal(url.searchParams.get("lon"), "-56.3");
  assert.equal(url.searchParams.get("marker"), "false");
});

test("recusa coordenadas fora da faixa geográfica antes de construir o iframe", () => {
  assert.throws(() => criarUrlMapaWindy({ lat: 91, lon: 0, overlay: "temp" }), RangeError);
  assert.throws(() => criarUrlMapaWindy({ lat: 0, lon: Number.NaN, overlay: "temp" }), RangeError);
});

test("aguarda style load quando mapa ainda não está pronto", () => {
  const mapa = mapaFalso();
  mapa.setStyleLoading(); // força a ficar esperando
  garantirCamadasLinha(mapa, "rota", dados, camadas);
  // nada adicionado ainda
  assert.equal(mapa.novasCamadas.length, 0);
  // dispara o idle que resolve
  mapa.triggerIdle();
  assert.equal(mapa.novasCamadas.length, 2);
  assert.equal(mapa.fontes.get("rota").dados, dados);
});