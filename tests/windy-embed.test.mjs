import assert from "node:assert/strict";
import test from "node:test";
import { criarUrlMapaWindy } from "../src/lib/windy-embed.ts";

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
