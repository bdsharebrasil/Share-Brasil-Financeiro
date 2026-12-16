import type { GeoJSONSource, LineLayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { FeatureCollection, LineString } from "geojson";

export type ColecaoLinhasGeoJSON = FeatureCollection<LineString>;

type MapaDesenhavel = Pick<
  MapLibreMap,
  "getSource" | "addSource" | "getLayer" | "addLayer"
> &
  Partial<Pick<MapLibreMap, "isStyleLoaded" | "once">>;

interface DesenhoPendente {
  dados: ColecaoLinhasGeoJSON;
  camadas: readonly Omit<LineLayerSpecification, "source">[];
}

const COLECAO_VAZIA: ColecaoLinhasGeoJSON = {
  type: "FeatureCollection",
  features: [],
};

/**
 * Último desenho pedido por fonte, usado quando o estilo ainda não carregou.
 * Garante que nenhum traço se perca se o pedido chegar antes do estilo estar
 * pronto (estilo em cache, troca de base, aba recém-aberta).
 */
const pendentes = new WeakMap<MapaDesenhavel, Map<string, DesenhoPendente>>();

export function garantirCamadasLinha(
  mapa: MapaDesenhavel,
  idFonte: string,
  dados: ColecaoLinhasGeoJSON | null | undefined,
  camadas: readonly Omit<LineLayerSpecification, "source">[],
): void {
  const estiloPronto =
    typeof mapa.isStyleLoaded === "function" ? mapa.isStyleLoaded() : true;
  if (!estiloPronto) {
    if (typeof mapa.once !== "function") return;
    let porFonte = pendentes.get(mapa);
    if (!porFonte) {
      porFonte = new Map();
      pendentes.set(mapa, porFonte);
    }
    porFonte.set(idFonte, { dados: dados ?? COLECAO_VAZIA, camadas });
    mapa.once?.("idle", () => {
      const atual = pendentes.get(mapa)?.get(idFonte);
      pendentes.get(mapa)?.delete(idFonte);
      if (atual) garantirCamadasLinha(mapa, idFonte, atual.dados, atual.camadas);
    });
    return;
  }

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

  for (const [indice, camada] of camadas.entries()) {
    if (!mapa.getLayer(camada.id)) {
      // Insere antes da próxima camada da lista que já exista: mantém a
      // ordem de empilhamento (ex.: contorno sempre atrás da linha), mesmo
      // quando só parte das camadas sobreviveu à troca de estilo.
      const proximaExistente = camadas
        .slice(indice + 1)
        .find((candidata) => mapa.getLayer(candidata.id));
      mapa.addLayer(
        {
          ...camada,
          source: idFonte,
        } as LineLayerSpecification,
        proximaExistente?.id,
      );
    }
  }
}
