import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// MapLibre GL JS v6 requer setWorkerUrl() com bundler (Vite) para processar fontes GeoJSON
// (rota prevista tracejada e trilha ADS-B) no Web Worker. Sem isso, apenas tiles raster e Markers HTML aparecem.
if (typeof window !== "undefined") {
  setWorkerUrl(maplibreWorkerUrl);
}
