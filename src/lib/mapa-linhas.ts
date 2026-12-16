import type { GeoJSONSource, LineLayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { FeatureCollection, LineString } from "geojson";

export type ColecaoLinhasGeoJSON = FeatureCollection<LineString>;

const COLECAO_VAZIA: ColecaoLinhasGeoJSON = {
  type: "FeatureCollection",
  features: [],
};

export function garantirCamadasLinha(
  mapa: Pick<MapLibreMap, "isStyleLoaded" | "getSource" | "addSource" | "getLayer" | "addLayer">,
  idFonte: string,
  dados: ColecaoLinhasGeoJSON | null | undefined,
  camadas: readonly Omit<LineLayerSpecification, "source">[],
): void {
  if (!mapa.isStyleLoaded()) return;

  const colecao = dados ?? COLECAO_VAZIA;
  const fonteExistente = mapa.getSource(idFonte) as GeoJSONSource | undefined;

  if (fonteExistente && typeof fonteExistente.setData === "function") {
    fonteExistente.setData(colecao);
  } else if (!fonteExistente) {
    mapa.addSource(idFonte, {
      type: "geojson",
      data: colecao,
    });
  }

  for (const camada of camadas) {
    if (!mapa.getLayer(camada.id)) {
      mapa.addLayer({
        ...camada,
        source: idFonte,
      } as LineLayerSpecification);
    }
  }
}