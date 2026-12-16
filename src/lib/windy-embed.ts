export type WindyOverlay = "temp" | "clouds" | "wind" | "rain" | "pressure" | "visibility";

export interface WindyEmbedOptions {
  lat: number;
  lon: number;
  overlay: WindyOverlay;
  zoom?: number;
  marker?: boolean;
}

export function criarUrlMapaWindy({ lat, lon, overlay, zoom = 8, marker = true }: WindyEmbedOptions): string {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) {
    throw new RangeError("Coordenadas inválidas para posicionar o mapa Windy.");
  }

  const parametros = new URLSearchParams({
    type: "map",
    location: "coordinates",
    metricRain: "mm",
    metricTemp: "°C",
    metricWind: "kt",
    zoom: String(Math.max(2, Math.min(18, Math.round(zoom)))),
    overlay,
    product: "ecmwf",
    level: "surface",
    lat: String(lat),
    lon: String(lon),
    detailLat: String(lat),
    detailLon: String(lon),
    marker: String(marker),
  });

  return `https://embed.windy.com/embed.html?${parametros.toString()}`;
}
