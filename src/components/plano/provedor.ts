import type { LayerSpecification, Map as MapLibreMap, SourceSpecification, StyleSpecification } from "maplibre-gl";
import { estiloMapaAgenda, type ModoMapaAgenda } from "@/components/agendamento/MapaAgendaCamadas";

export type EstiloBaseMapa = "padrao" | "terreno" | "satelite";
export type CamadaSobreposicaoId = "enrc_alta" | "enrc_baixa" | "radar_chuva";

export interface SobreposicaoConfig {
  id: CamadaSobreposicaoId;
  rotulo: string;
  opacidadePadrao: number;
  urlTiles: string | null;
  aviso?: string;
}

export interface ProvedorMapa {
  id: string;
  nome: string;
  atribuicao: string;
  estiloBase: (estilo: EstiloBaseMapa) => string | StyleSpecification;
}

function estiloRasterUnico(urlTiles: string, atribuicao: string, maxzoom = 18): StyleSpecification {
  return {
    version: 8,
    sources: {
      base: {
        type: "raster",
        tiles: [urlTiles],
        tileSize: 256,
        maxzoom,
        attribution: atribuicao,
      },
    },
    layers: [
      {
        id: "base",
        type: "raster",
        source: "base",
      },
    ],
  };
}

function modoLegadoParaBase(modo: ModoMapaAgenda): EstiloBaseMapa {
  if (modo === "satelite") return "satelite";
  if (modo === "alta" || modo === "baixa") return "terreno";
  return "padrao";
}

export const provedorGratuito: ProvedorMapa = {
  id: "gratuito-aberto",
  nome: "OpenFreeMap · Maptoolkit · Esri",
  atribuicao: "© OpenStreetMap · © OpenFreeMap · © Maptoolkit · © Esri",
  estiloBase: (estilo) => {
    if (estilo === "satelite") {
      return estiloRasterUnico(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        "© Esri World Imagery",
        18,
      );
    }
    if (estilo === "terreno") {
      return "https://styles.maptoolkit.org/hiking.json";
    }
    return "https://tiles.openfreemap.org/styles/liberty";
  },
};

export function estiloCompartilhadoSeguro(modo: ModoMapaAgenda): string | StyleSpecification {
  const base = modoLegadoParaBase(modo);
  if (base === "padrao") return estiloMapaAgenda("terrestre");
  return provedorGratuito.estiloBase(base);
}

/**
 * Sincroniza uma camada raster de sobreposição no MapLibre.
 * Passar `beforeLayerId` garante que a camada fique ABAIXO da rota e da régua.
 */
export function sincronizarCamadaRaster(
  mapa: MapLibreMap,
  id: string,
  urlTiles: string | null,
  opacidade: number,
  beforeLayerId?: string,
): void {
  const layerId = `overlay-${id}`;
  const sourceId = `overlay-src-${id}`;

  if (!urlTiles) {
    if (mapa.getLayer(layerId)) mapa.removeLayer(layerId);
    if (mapa.getSource(sourceId)) mapa.removeSource(sourceId);
    return;
  }

  const specSource: SourceSpecification = {
    type: "raster",
    tiles: [urlTiles],
    tileSize: 256,
    maxzoom: 18,
  };

  const specLayer: LayerSpecification = {
    id: layerId,
    type: "raster",
    source: sourceId,
    paint: {
      "raster-opacity": Math.max(0.05, Math.min(1, opacidade)),
    },
  };

  const fonteExistente = mapa.getSource(sourceId);
  if (fonteExistente && "setTiles" in fonteExistente && typeof fonteExistente.setTiles === "function") {
    fonteExistente.setTiles([urlTiles]);
  } else {
    if (mapa.getLayer(layerId)) mapa.removeLayer(layerId);
    if (mapa.getSource(sourceId)) mapa.removeSource(sourceId);
    mapa.addSource(sourceId, specSource);
  }

  if (!mapa.getLayer(layerId)) {
    const alvoAntes = beforeLayerId && mapa.getLayer(beforeLayerId) ? beforeLayerId : undefined;
    mapa.addLayer(specLayer, alvoAntes);
  } else {
    mapa.setPaintProperty(layerId, "raster-opacity", Math.max(0.05, Math.min(1, opacidade)));
  }
}