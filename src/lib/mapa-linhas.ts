import type { GeoJSONSource, LineLayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { FeatureCollection, LineString } from "geojson";

export type ColecaoLinhasGeoJSON = FeatureCollection<LineString>;

type MapaDesenhavel = Pick<
  MapLibreMap,
  "getSource" | "addSource" | "getLayer" | "addLayer" | "on" | "off" | "isStyleLoaded"
>;

const COLECAO_VAZIA: ColecaoLinhasGeoJSON = {
  type: "FeatureCollection",
  features: [],
};

/**
 * Garante que uma fonte GeoJSON exista e as camadas de linha sejam adicionadas.
 * Função idempotentes: se fonte ou camada já existirem, atualiza em vez de criar.
 * Se o estilo ainda não estiver carregado, aguarda o próximo 'idle' e tenta novamente.
 */
export function garantirCamadasLinha(
  mapa: MapaDesenhavel,
  idFonte: string,
  dados: ColecaoLinhasGeoJSON | null | undefined,
  camadas: readonly Omit<LineLayerSpecification, "source">[],
): void {
  const estiloPronto = mapa.isStyleLoaded();
  if (!estiloPronto) {
    const handler = () => {
      mapa.off("idle", handler);
      garantirCamadasLinha(mapa, idFonte, dados, camadas);
    };
    mapa.on("idle", handler);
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