import type { GeoJSONSource, LineLayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { FeatureCollection } from "geojson";

export function garantirCamadasLinha(
  mapa: Pick<MapLibreMap, "getSource" | "addSource" | "getLayer" | "addLayer">,
  idFonte: string,
  dados: FeatureCollection,
  camadas: readonly LineLayerSpecification[],
): void {
  const fonte = mapa.getSource(idFonte) as GeoJSONSource | undefined;
  if (fonte) fonte.setData(dados);
  else mapa.addSource(idFonte, { type: "geojson", data: dados });

  camadas.forEach((camada, indice) => {
    if (mapa.getLayer(camada.id)) return;
    const proximaCamadaExistente = camadas.slice(indice + 1).find(proxima => mapa.getLayer(proxima.id));
    mapa.addLayer(camada, proximaCamadaExistente?.id);
  });
}
