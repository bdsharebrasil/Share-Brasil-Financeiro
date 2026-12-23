import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CloudRain,
  Compass,
  Copy,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Ruler,
  Satellite,
  TriangleAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react";

import {
  arcoCirculoMaximo,
  distanciaNM,
  proaVerdadeira,
} from "@/lib/navegacao";
import type { PontoRota } from "@/lib/tipos";
import {
  buscarConfigCarto,
  buscarRadarRedemet,
  buscarSigwxRedemet,
  buscarSigmetsRedemet,
  type RedemetRadarFrame,
  type RedemetSigmet,
} from "@/lib/flightplan-api";

/**
 * Mapa do plano de voo — modelo enxuto da referência (Leaflet).
 *
 * Recebe os pontos REAIS já resolvidos pelo hook `usarPlanoVoo` (coordenadas
 * oficiais AISWEB/ROTAER). Nenhuma coordenada é inventada: sem pontos, o mapa
 * mostra apenas o Brasil e aguarda ADEP/ADES.
 *
 * Camadas: base escuro/claro/satélite, cartas DECEA ENRC-L/ENRC-H, espaço
 * aéreo (TMA/CTR/ATZ) e aeródromos/fixos AISWEB via WMS oficial, nuvens
 * GOES-East (NASA GIBS) e radar RainViewer. Régua náutica multi-pontos com
 * snap para os aeródromos da rota.
 */

const DECEA_WMS_URL = "https://geoaisweb.decea.mil.br/geoserver/ICA/wms";

type BaseMapMode = "escuro" | "claro" | "satelite";

interface RulerPoint {
  id: string;
  lat: number;
  lon: number;
  label: string;
  icao?: string;
}

interface RadarFrame {
  time: number;
  path: string;
}

interface PlanoVooMapProps {
  /** Pontos da rota já resolvidos (ADEP, intermediários, ADES e alternados). */
  pontos: PontoRota[];
  tasKt?: number;
  consumoLh?: number;
  carregandoCoordenadas?: boolean;
  erroCoordenadas?: boolean;
  aoRepetirConsultaCoordenadas?: () => void;
  aoSelecionarAerodromo?: (icao: string) => void;
  aoNotificar?: (msg: string, kind?: "info" | "success" | "error") => void;
}

/** Declinação magnética aproximada no Brasil (Oeste/negativa) — só referência rápida. */
function approxMagDeclinationDeg(lat: number, lon: number): number {
  return -19.0 - (lon + 50) * 0.24 + (lat + 15) * 0.11;
}

function formatBearing(deg: number): string {
  const n = ((Math.round(deg) % 360) + 360) % 360;
  return `${String(n === 0 ? 360 : n).padStart(3, "0")}°`;
}

function formatMinutesReadable(totalMin: number): string {
  if (!Number.isFinite(totalMin) || totalMin <= 0) return "00:00";
  const m = Math.round(totalMin);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

const BASES: Record<BaseMapMode, { url: string; attribution: string }> = {
  escuro: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
  },
  claro: {
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
  },
  satelite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
  },
};

/** Aplica `?key=` do CARTO Basemaps nas bases CARTO; satélite Esri fica intacto. */
function urlBaseComChaveCarto(modo: BaseMapMode, chave: string | null): string {
  const base = BASES[modo];
  if (!chave || modo === "satelite") return base.url;
  return `${base.url}?key=${encodeURIComponent(chave)}`;
}

export function PlanoVooMap({
  pontos,
  tasKt = 240,
  consumoLh = 150,
  carregandoCoordenadas = false,
  erroCoordenadas = false,
  aoRepetirConsultaCoordenadas,
  aoSelecionarAerodromo,
  aoNotificar,
}: PlanoVooMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const enrcHighRef = useRef<L.TileLayer.WMS | null>(null);
  const enrcLowRef = useRef<L.TileLayer.WMS | null>(null);
  const airspaceRef = useRef<L.TileLayer.WMS | null>(null);
  const fixesRef = useRef<L.TileLayer.WMS | null>(null);
  const cloudSatRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const sigmetGroupRef = useRef<L.LayerGroup | null>(null);
  const redemetRadarGroupRef = useRef<L.LayerGroup | null>(null);
  const routeGroupRef = useRef<L.LayerGroup | null>(null);
  const rulerGroupRef = useRef<L.LayerGroup | null>(null);

  const [baseMap, setBaseMap] = useState<BaseMapMode>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "escuro"
      : "claro",
  );
  const [showEnrcHigh, setShowEnrcHigh] = useState(false);
  const [showEnrcLow, setShowEnrcLow] = useState(true);
  const [showAirspace, setShowAirspace] = useState(false);
  const [showFixes, setShowFixes] = useState(false);
  const [showRadar, setShowRadar] = useState(false);
  const [showCloudSat, setShowCloudSat] = useState(false);
  const [chartOpacity, setChartOpacity] = useState(0.88);
  const [weatherOpacity, setWeatherOpacity] = useState(0.65);
  const [panelOpen, setPanelOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [radarHost, setRadarHost] = useState("");
  const [radarFrames, setRadarFrames] = useState<RadarFrame[]>([]);
  const [radarIdx, setRadarIdx] = useState(0);
  const [radarPlaying, setRadarPlaying] = useState(false);
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarError, setRadarError] = useState<string | null>(null);
  // Chave pública CARTO vinda do backend (/api/carto/config); sem ela, as
  // URLs públicas atuais continuam sendo usadas.
  const [chaveCarto, setChaveCarto] = useState<string | null>(null);

  // Produtos REDMET/DECEA via backend (chave server-side): SIGMET, radar e SIGWX.
  const [showSigmet, setShowSigmet] = useState(false);
  const [sigmets, setSigmets] = useState<RedemetSigmet[]>([]);
  const [sigmetLoading, setSigmetLoading] = useState(false);
  const [sigmetError, setSigmetError] = useState<string | null>(null);
  const [showRedemetRadar, setShowRedemetRadar] = useState(false);
  const [redemetRadarFrames, setRedemetRadarFrames] = useState<RedemetRadarFrame[]>([]);
  const [redemetRadarLoading, setRedemetRadarLoading] = useState(false);
  const [redemetRadarError, setRedemetRadarError] = useState<string | null>(null);
  const [sigwxUrl, setSigwxUrl] = useState<string | null>(null);
  const [sigwxLoading, setSigwxLoading] = useState(false);
  const [sigwxError, setSigwxError] = useState<string | null>(null);
  const [sigwxAberta, setSigwxAberta] = useState(false);

  const [rulerActive, setRulerActive] = useState(false);
  const [rulerPoints, setRulerPoints] = useState<RulerPoint[]>([]);
  const rulerActiveRef = useRef(rulerActive);
  rulerActiveRef.current = rulerActive;
  const pontosRef = useRef(pontos);
  pontosRef.current = pontos;
  const aoSelecionarRef = useRef(aoSelecionarAerodromo);
  aoSelecionarRef.current = aoSelecionarAerodromo;

  const routeKey = useMemo(
    () => pontos.map((p) => `${p.nome}:${p.lat}:${p.lon}:${p.tipo}`).join("|"),
    [pontos],
  );
  const fittedKeyRef = useRef("");

  const rulerSegments = useMemo(() => {
    const out: {
      from: RulerPoint;
      to: RulerPoint;
      distNm: number;
      cumDistNm: number;
      trueDeg: number;
      magDeg: number;
      eteMin: number;
      fuelL: number;
    }[] = [];
    let cum = 0;
    for (let i = 0; i < rulerPoints.length - 1; i++) {
      const a = rulerPoints[i]!;
      const b = rulerPoints[i + 1]!;
      const distNm = distanciaNM(a, b);
      const tDeg = proaVerdadeira(a, b);
      const declDeg = approxMagDeclinationDeg((a.lat + b.lat) / 2, (a.lon + b.lon) / 2);
      cum += distNm;
      const eteMin = (distNm / Math.max(80, tasKt)) * 60;
      out.push({
        from: a,
        to: b,
        distNm,
        cumDistNm: cum,
        trueDeg: tDeg,
        magDeg: tDeg - declDeg,
        eteMin,
        fuelL: (eteMin / 60) * consumoLh,
      });
    }
    return out;
  }, [rulerPoints, tasKt, consumoLh]);

  const rulerTotals = useMemo(
    () => ({
      totalNm: rulerSegments.reduce((s, x) => s + x.distNm, 0),
      totalEte: rulerSegments.reduce((s, x) => s + x.eteMin, 0),
      totalFuel: rulerSegments.reduce((s, x) => s + x.fuelL, 0),
    }),
    [rulerSegments],
  );

  // Inicializa o mapa Leaflet uma única vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let cancelado = false;
    void buscarConfigCarto()
      .then((config) => {
        if (!cancelado && config.key) setChaveCarto(config.key);
      })
      .catch(() => undefined);

    const map = L.map(containerRef.current, {
      center: [-16.5, -51.5],
      zoom: 5,
      minZoom: 3,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ metric: true, imperial: false, position: "bottomleft" }).addTo(map);

    routeGroupRef.current = L.layerGroup().addTo(map);
    rulerGroupRef.current = L.layerGroup().addTo(map);
    sigmetGroupRef.current = L.layerGroup().addTo(map);
    redemetRadarGroupRef.current = L.layerGroup().addTo(map);

    // Clique no mapa adiciona ponto quando a régua está ativa (snap p/ aeródromo da rota)
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!rulerActiveRef.current) return;
      const { lat, lng } = e.latlng;
      let snapped: string | undefined;
      let finalLat = lat;
      let finalLon = lng;
      const zoom = map.getZoom();
      const thresholdNm = Math.max(4, 320 / Math.pow(2, zoom));
      for (const p of pontosRef.current) {
        if (distanciaNM({ lat, lon: lng }, p) <= thresholdNm) {
          snapped = p.nome;
          finalLat = p.lat;
          finalLon = p.lon;
          break;
        }
      }
      setRulerPoints((prev) => [
        ...prev,
        {
          id: `rp-${Date.now()}-${Math.random()}`,
          lat: finalLat,
          lon: finalLon,
          label: snapped || `P${prev.length + 1}`,
          icao: snapped,
        },
      ]);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      fittedKeyRef.current = "";
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 120);
    return () => clearTimeout(t);
  }, [isFullscreen]);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.style.cursor = rulerActive ? "crosshair" : "";
  }, [rulerActive]);

  // Base escuro / claro / satélite
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    const base = BASES[baseMap];
    baseLayerRef.current = L.tileLayer(urlBaseComChaveCarto(baseMap, chaveCarto), {
      maxZoom: 18,
      attribution: base.attribution,
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [baseMap, chaveCarto]);

  // WMS DECEA: ENRC-L (baixa)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (enrcLowRef.current) {
      map.removeLayer(enrcLowRef.current);
      enrcLowRef.current = null;
    }
    if (!showEnrcLow) return;
    enrcLowRef.current = L.tileLayer.wms(DECEA_WMS_URL, {
      layers: "ICA:vw_aerovia_baixa_v2",
      format: "image/png",
      transparent: true,
      version: "1.1.1",
      opacity: chartOpacity,
      zIndex: 250,
      attribution: "DECEA / GeoAISWEB (ENRC-L)",
    }).addTo(map);
  }, [showEnrcLow, chartOpacity]);

  // WMS DECEA: ENRC-H (alta)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (enrcHighRef.current) {
      map.removeLayer(enrcHighRef.current);
      enrcHighRef.current = null;
    }
    if (!showEnrcHigh) return;
    enrcHighRef.current = L.tileLayer.wms(DECEA_WMS_URL, {
      layers: "ICA:vw_aerovia_alta_v2",
      format: "image/png",
      transparent: true,
      version: "1.1.1",
      opacity: chartOpacity,
      zIndex: 260,
      attribution: "DECEA / GeoAISWEB (ENRC-H)",
    }).addTo(map);
  }, [showEnrcHigh, chartOpacity]);

  // WMS DECEA: espaço aéreo TMA/CTR/ATZ
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (airspaceRef.current) {
      map.removeLayer(airspaceRef.current);
      airspaceRef.current = null;
    }
    if (!showAirspace) return;
    airspaceRef.current = L.tileLayer.wms(DECEA_WMS_URL, {
      layers: "ICA:TMA,ICA:CTR,ICA:ATZ",
      format: "image/png",
      transparent: true,
      version: "1.1.1",
      opacity: Math.min(0.75, chartOpacity),
      zIndex: 240,
      attribution: "DECEA / GeoAISWEB (Espaço Aéreo)",
    }).addTo(map);
  }, [showAirspace, chartOpacity]);

  // WMS DECEA: aeródromos e fixos AISWEB
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (fixesRef.current) {
      map.removeLayer(fixesRef.current);
      fixesRef.current = null;
    }
    if (!showFixes) return;
    fixesRef.current = L.tileLayer.wms(DECEA_WMS_URL, {
      layers: "ICA:airport,ICA:waypoint_aisweb",
      format: "image/png",
      transparent: true,
      version: "1.1.1",
      opacity: chartOpacity,
      zIndex: 270,
      attribution: "DECEA / AISWEB",
    }).addTo(map);
  }, [showFixes, chartOpacity]);

  // Nuvens GOES-East (NASA GIBS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (cloudSatRef.current) {
      map.removeLayer(cloudSatRef.current);
      cloudSatRef.current = null;
    }
    if (!showCloudSat) return;
    const utcDate = new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10);
    cloudSatRef.current = L.tileLayer(
      `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_GeoColor/default/${utcDate}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`,
      {
        maxNativeZoom: 7,
        maxZoom: 14,
        opacity: Math.min(0.55, weatherOpacity * 0.8),
        zIndex: 290,
        attribution: "NASA GIBS / GOES-East",
      },
    ).addTo(map);
  }, [showCloudSat, weatherOpacity]);

  // Radar RainViewer
  const fetchRadar = async () => {
    setRadarLoading(true);
    setRadarError(null);
    try {
      const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
      if (!res.ok) throw new Error("Falha ao consultar radar.");
      const data = (await res.json()) as {
        host?: string;
        radar?: { past?: RadarFrame[]; nowcast?: RadarFrame[] };
      };
      const all = [...(data?.radar?.past ?? []), ...(data?.radar?.nowcast ?? [])];
      setRadarHost(data.host || "https://tilecache.rainviewer.com");
      setRadarFrames(all);
      if (all.length > 0) setRadarIdx(all.length - 1);
    } catch {
      setRadarError("Radar ao vivo indisponível no momento.");
    } finally {
      setRadarLoading(false);
    }
  };

  useEffect(() => {
    if (showRadar && radarFrames.length === 0 && !radarLoading) void fetchRadar();
    if (!showRadar) setRadarPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRadar]);

  useEffect(() => {
    if (!radarPlaying || !showRadar || radarFrames.length < 2) return;
    const timer = setInterval(() => {
      setRadarIdx((prev) => (prev + 1) % radarFrames.length);
    }, 650);
    return () => clearInterval(timer);
  }, [radarPlaying, showRadar, radarFrames.length]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }
    if (!showRadar || !radarHost || !radarFrames[radarIdx]) return;
    const frame = radarFrames[radarIdx]!;
    radarLayerRef.current = L.tileLayer(`${radarHost}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`, {
      maxZoom: 16,
      maxNativeZoom: 7,
      opacity: weatherOpacity,
      zIndex: 310,
      attribution: "Radar &copy; RainViewer",
    }).addTo(map);
  }, [showRadar, radarHost, radarFrames, radarIdx, weatherOpacity]);

  // SIGMETs REDMET: busca sob demanda e desenha os polígonos oficiais.
  useEffect(() => {
    if (!showSigmet) return;
    let cancelado = false;
    setSigmetLoading(true);
    setSigmetError(null);
    buscarSigmetsRedemet()
      .then((resposta) => {
        if (!cancelado) setSigmets(resposta.sigmets ?? []);
      })
      .catch(() => {
        if (!cancelado) setSigmetError("SIGMETs REDMET indisponíveis no momento.");
      })
      .finally(() => {
        if (!cancelado) setSigmetLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [showSigmet]);

  useEffect(() => {
    const group = sigmetGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showSigmet) return;
    for (const sigmet of sigmets) {
      if (sigmet.poligono.length < 3) continue;
      const cor = sigmet.cor && /^#[0-9a-f]{6}$/i.test(sigmet.cor) ? sigmet.cor : "#FF0000";
      const polygon = L.polygon(sigmet.poligono, {
        color: cor,
        weight: 2,
        opacity: 0.9,
        fillColor: cor,
        fillOpacity: 0.18,
      });
      polygon.bindPopup(
        `<div style="font-family:monospace;font-size:11px;white-space:pre-wrap;max-width:320px">${sigmet.mensagem.replace(/[<>&"]/g, "")}</div>`,
      );
      polygon.addTo(group);
    }
  }, [showSigmet, sigmets]);

  // Radar REDMET: busca os ecos e projeta cada imagem nos seus bounds oficiais.
  useEffect(() => {
    if (!showRedemetRadar) return;
    let cancelado = false;
    setRedemetRadarLoading(true);
    setRedemetRadarError(null);
    buscarRadarRedemet("maxcappi")
      .then((resposta) => {
        if (!cancelado) setRedemetRadarFrames(resposta.frames ?? []);
      })
      .catch(() => {
        if (!cancelado) setRedemetRadarError("Radar REDMET indisponível no momento.");
      })
      .finally(() => {
        if (!cancelado) setRedemetRadarLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [showRedemetRadar]);

  useEffect(() => {
    const group = redemetRadarGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showRedemetRadar) return;
    for (const frame of redemetRadarFrames) {
      if (!frame.limites || !frame.imagem) continue;
      const bounds: L.LatLngBoundsExpression = [
        [frame.limites.latMin, frame.limites.lonMin],
        [frame.limites.latMax, frame.limites.lonMax],
      ];
      const overlay = L.imageOverlay(frame.imagem, bounds, { opacity: weatherOpacity });
      overlay.bindPopup(
        `<div style="font-family:monospace;font-size:11px">${(frame.nome || `Radar ${frame.localidade}`).replace(/[<>&"]/g, "")}${frame.data ? `<br/>${frame.data.replace(/[<>&"]/g, "")}` : ""}</div>`,
      );
      overlay.addTo(group);
    }
  }, [showRedemetRadar, redemetRadarFrames, weatherOpacity]);

  // Rota principal + alternados (pontos reais do hook)
  useEffect(() => {
    const map = mapRef.current;
    const group = routeGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const principais = pontos.filter((p) => p.tipo !== "alternado");
    const alternados = pontos.filter((p) => p.tipo === "alternado");

    // Alternado: tracejado a partir do ADES
    const ades = principais.find((p) => p.tipo === "ades") ?? principais[principais.length - 1];
    if (ades) {
      for (const alt of alternados) {
        L.polyline(
          [
            [ades.lat, ades.lon],
            [alt.lat, alt.lon],
          ],
          { color: "#E6B84C", weight: 2.2, dashArray: "6 6", opacity: 0.9 },
        ).addTo(group);
        const altMarker = L.circleMarker([alt.lat, alt.lon], {
          radius: 6,
          color: "#09111B",
          weight: 1.5,
          fillColor: "#E6B84C",
          fillOpacity: 1,
        });
        altMarker.bindTooltip(
          `<div style="font-family:monospace;font-size:11px;font-weight:700">${alt.nome} (ALTN)</div>`,
          { permanent: true, direction: "right", offset: [8, 0] },
        );
        altMarker.on("click", (e) => {
          if (rulerActiveRef.current) {
            L.DomEvent.stopPropagation(e);
            setRulerPoints((prev) => [
              ...prev,
              { id: `rp-${Date.now()}-${Math.random()}`, lat: alt.lat, lon: alt.lon, label: alt.nome, icao: alt.nome },
            ]);
            return;
          }
          aoSelecionarRef.current?.(alt.nome);
        });
        altMarker.addTo(group);
      }
    }

    // Segmentos principais com rótulo NM · proa
    for (let i = 0; i < principais.length - 1; i++) {
      const a = principais[i]!;
      const b = principais[i + 1]!;
      const arco = arcoCirculoMaximo(a, b, 32).map(([lon, lat]) => [lat, lon] as [number, number]);
      L.polyline(arco, { color: "#16C75E", weight: 3.5, opacity: 0.95 }).addTo(group);

      const dist = distanciaNM(a, b);
      const course = proaVerdadeira(a, b);
      const pill = L.divIcon({
        className: "share-route-label",
        html: `<div style="background:rgba(9,17,27,0.9);color:#2EE076;border:1px solid rgba(46,224,118,0.55);border-radius:6px;padding:2px 7px;font-family:monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.45);transform:translate(-50%,-50%)">${Math.round(dist)} NM · ${formatBearing(course)}T</div>`,
        iconSize: [0, 0],
      });
      L.marker([(a.lat + b.lat) / 2, (a.lon + b.lon) / 2], { icon: pill, interactive: false }).addTo(group);
    }

    // Marcadores ADEP / pontos / ADES
    principais.forEach((p, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === principais.length - 1 && principais.length > 1;
      const color = isStart ? "#38BDF8" : isEnd ? "#2EE076" : "#A78BFA";
      const marker = L.circleMarker([p.lat, p.lon], {
        radius: 7,
        color: "#09111B",
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      });
      marker.bindTooltip(
        `<div style="font-family:monospace;font-size:11px;font-weight:700">${p.nome}${isStart ? " · ADEP" : isEnd ? " · ADES" : ""}</div>`,
        { permanent: true, direction: "top", offset: [0, -9] },
      );
      marker.on("click", (e) => {
        if (rulerActiveRef.current) {
          L.DomEvent.stopPropagation(e);
          setRulerPoints((prev) => [
            ...prev,
            { id: `rp-${Date.now()}-${Math.random()}`, lat: p.lat, lon: p.lon, label: p.nome, icao: p.nome },
          ]);
          return;
        }
        aoSelecionarRef.current?.(p.nome);
      });
      marker.addTo(group);
    });

    // Enquadra quando a rota muda
    if (principais.length >= 2 && fittedKeyRef.current !== routeKey) {
      fittedKeyRef.current = routeKey;
      map.fitBounds(
        L.latLngBounds(principais.map((p) => [p.lat, p.lon] as [number, number])).pad(0.35),
      );
    } else if (principais.length === 1 && fittedKeyRef.current !== routeKey) {
      fittedKeyRef.current = routeKey;
      map.setView([principais[0]!.lat, principais[0]!.lon], 8);
    }
  }, [pontos, routeKey]);

  // Régua náutica desenhada
  useEffect(() => {
    const group = rulerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    rulerSegments.forEach((seg) => {
      L.polyline(
        [
          [seg.from.lat, seg.from.lon],
          [seg.to.lat, seg.to.lon],
        ],
        { color: "#F59E0B", weight: 3, dashArray: "7 5", opacity: 0.95 },
      ).addTo(group);

      const label = L.divIcon({
        className: "share-ruler-label",
        html: `<div style="background:rgba(15,23,42,0.94);color:#FCD34D;border:1px solid rgba(245,158,11,0.75);border-radius:6px;padding:3px 8px;font-family:monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.5);transform:translate(-50%,-50%)">${seg.distNm.toFixed(1)} NM · ${formatBearing(seg.trueDeg)}T / ${formatBearing(seg.magDeg)}M</div>`,
        iconSize: [0, 0],
      });
      L.marker([(seg.from.lat + seg.to.lat) / 2, (seg.from.lon + seg.to.lon) / 2], {
        icon: label,
        interactive: false,
      }).addTo(group);
    });

    rulerPoints.forEach((pt, idx) => {
      const pin = L.divIcon({
        className: "share-ruler-pin",
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%)"><div style="width:18px;height:18px;border-radius:9999px;background:#F59E0B;border:2px solid #09111B;color:#09111B;font-family:monospace;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.5)">${idx + 1}</div><div style="margin-top:2px;background:rgba(9,17,27,0.88);color:#FEF08A;border-radius:3px;padding:0 4px;font-family:monospace;font-size:9px;font-weight:700;white-space:nowrap">${pt.label}</div></div>`,
        iconSize: [0, 0],
      });
      L.marker([pt.lat, pt.lon], { icon: pin, interactive: false }).addTo(group);
    });
  }, [rulerPoints, rulerSegments]);

  const fitActiveRoute = () => {
    const map = mapRef.current;
    if (!map) return;
    const principais = pontos.filter((p) => p.tipo !== "alternado");
    if (principais.length >= 2) {
      map.fitBounds(
        L.latLngBounds(principais.map((p) => [p.lat, p.lon] as [number, number])).pad(0.35),
      );
    } else if (principais.length === 1) {
      map.setView([principais[0]!.lat, principais[0]!.lon], 8);
    } else {
      map.setView([-16.5, -51.5], 5);
    }
  };

  const copiarRegua = () => {
    if (rulerSegments.length === 0) return;
    const lines = rulerSegments.map(
      (s, i) =>
        `#${i + 1} ${s.from.label} -> ${s.to.label}: ${s.distNm.toFixed(1)} NM | RV ${formatBearing(s.trueDeg)} | RM ${formatBearing(s.magDeg)} (est.) | ETE ${formatMinutesReadable(s.eteMin)}`,
    );
    lines.push(
      `TOTAL: ${rulerTotals.totalNm.toFixed(1)} NM | ETE ${formatMinutesReadable(rulerTotals.totalEte)} | Comb. est. ${Math.round(rulerTotals.totalFuel)} L`,
    );
    navigator.clipboard?.writeText(lines.join("\n")).then(
      () => aoNotificar?.("Medição da régua náutica copiada.", "success"),
      () => aoNotificar?.("Não foi possível copiar a medição.", "error"),
    );
  };

  const radarTimestampText = useMemo(() => {
    const frame = radarFrames[radarIdx];
    if (!frame) return "";
    const d = new Date(frame.time * 1000);
    return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}Z`;
  }, [radarFrames, radarIdx]);

  const semCoordenadas = pontos.filter((p) => p.tipo !== "alternado").length === 0;
  const btnBase = (ativo: boolean) =>
    `px-2.5 py-1.5 cursor-pointer transition-colors ${
      ativo
        ? "bg-[#173f78] text-white dark:bg-[#16C75E]/22 dark:text-[#2EE076]"
        : "bg-white dark:bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
    }`;
  const btnToggle = (ativo: boolean, ativa: string) =>
    `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
      ativo
        ? ativa
        : "border-slate-300 dark:border-white/[0.1] bg-white dark:bg-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
    }`;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-3 z-50 flex flex-col rounded-2xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#07101B] shadow-2xl overflow-hidden"
          : "space-y-3"
      }
    >
      <div
        className={`relative overflow-hidden border border-slate-300/80 dark:border-white/[0.1] bg-[#0B1420] ${
          isFullscreen ? "flex-1 flex flex-col rounded-none border-0" : "rounded-xl"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-300/70 dark:border-white/[0.08] bg-white/95 dark:bg-[#0B1522]/95 backdrop-blur-sm z-20">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-white/[0.1] overflow-hidden text-[11px] font-semibold">
              {(
                [
                  { id: "escuro", label: "Escuro" },
                  { id: "claro", label: "Claro" },
                  { id: "satelite", label: "Satélite" },
                ] as const
              ).map((m) => (
                <button key={m.id} type="button" onClick={() => setBaseMap(m.id)} className={btnBase(baseMap === m.id)}>
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowEnrcLow((v) => !v)}
              className={btnToggle(showEnrcLow, "border-sky-500/60 bg-sky-500/15 text-sky-800 dark:text-sky-300")}
              title="Carta de Baixa Oficial DECEA (ENRC-L)"
            >
              Baixa
            </button>
            <button
              type="button"
              onClick={() => setShowEnrcHigh((v) => !v)}
              className={btnToggle(showEnrcHigh, "border-violet-500/60 bg-violet-500/15 text-violet-800 dark:text-violet-300")}
              title="Carta de Alta Oficial DECEA (ENRC-H)"
            >
              Alta
            </button>
            <button
              type="button"
              onClick={() => setShowCloudSat((v) => !v)}
              className={btnToggle(showCloudSat, "border-cyan-500/60 bg-cyan-500/15 text-cyan-800 dark:text-cyan-300")}
              title="Satélite Meteorológico GOES-East ao vivo"
            >
              <Satellite className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nuvens</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRadar((v) => !v)}
              className={btnToggle(showRadar, "border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-[#2EE076]")}
              title="Radar meteorológico ao vivo (RainViewer)"
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Radar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSigmet((v) => !v)}
              className={btnToggle(showSigmet, "border-red-500/60 bg-red-500/15 text-red-800 dark:text-red-300")}
              title="SIGMETs vigentes REDMET/DECEA (polígonos oficiais)"
            >
              <TriangleAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SIGMET</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRedemetRadar((v) => !v)}
              className={btnToggle(showRedemetRadar, "border-teal-500/60 bg-teal-500/15 text-teal-800 dark:text-teal-300")}
              title="Radar meteorológico REDMET/DECEA (MaxCAPPI)"
            >
              <Radar className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Radar REDMET</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRulerActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                rulerActive
                  ? "border-amber-500 bg-amber-500 text-slate-950 shadow-sm"
                  : "border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-[#FCD34D] hover:bg-amber-500/20"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              {rulerActive ? "Régua ativa" : "Régua NM / Proa"}
            </button>

            <button
              type="button"
              onClick={fitActiveRoute}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              title="Enquadrar rota ativa"
            >
              <Compass className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                panelOpen
                  ? "border-[#173f78]/40 bg-[#173f78]/10 text-[#173f78] dark:border-[#2EE076]/40 dark:bg-[#16C75E]/15 dark:text-[#2EE076]"
                  : "border-slate-300 dark:border-white/[0.1] text-slate-600 dark:text-slate-300"
              }`}
              title="Abrir/fechar camadas"
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              title={isFullscreen ? "Sair da tela cheia" : "Expandir mapa"}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className={`relative w-full z-0 ${isFullscreen ? "flex-1 min-h-0" : "h-[480px]"}`}>
          <div ref={containerRef} className="w-full h-full z-0" />

          {semCoordenadas && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[450] flex -translate-y-1/2 justify-center px-3">
              <div className="pointer-events-auto max-w-md rounded-xl border border-slate-300/80 dark:border-white/[0.14] bg-white/95 dark:bg-[#0A131E]/95 p-3 text-center shadow-lg backdrop-blur">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {carregandoCoordenadas
                    ? "Consultando coordenadas oficiais de ADEP e ADES…"
                    : erroCoordenadas
                      ? "Não foi possível resolver as coordenadas oficiais da rota."
                      : "Aguardando as coordenadas de origem e destino…"}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  A linha só será traçada com coordenadas válidas do AISWEB/ROTAER; nenhuma posição é estimada.
                </p>
                {erroCoordenadas && aoRepetirConsultaCoordenadas && (
                  <button
                    type="button"
                    onClick={aoRepetirConsultaCoordenadas}
                    className="mt-2 min-h-10 rounded-md border border-[#173f78]/40 px-3 text-xs font-semibold text-[#173f78] hover:bg-[#173f78]/10 dark:border-[#2EE076]/40 dark:text-[#2EE076] dark:hover:bg-[#16C75E]/15"
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            </div>
          )}

          {rulerActive && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[450] flex items-center gap-2 rounded-full border border-amber-500/70 bg-slate-950/90 text-amber-200 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-semibold shadow-lg">
              <Ruler className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Clique no mapa ou em aeródromos para marcar pontos ({rulerPoints.length})</span>
              {rulerPoints.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setRulerPoints((p) => p.slice(0, -1))}
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2 py-0.5 text-[10px] text-white cursor-pointer"
                    title="Desfazer último ponto"
                  >
                    <Undo2 className="w-3 h-3" /> Desfazer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulerPoints([])}
                    className="inline-flex items-center gap-1 rounded-full bg-red-500/20 hover:bg-red-500/35 px-2 py-0.5 text-[10px] text-red-200 cursor-pointer"
                    title="Limpar régua"
                  >
                    <Trash2 className="w-3 h-3" /> Limpar
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setRulerActive(false)}
                className="p-0.5 rounded-full hover:bg-white/15 text-slate-300 cursor-pointer"
                title="Fechar modo régua"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {panelOpen && (
            <div className="absolute top-3 right-3 z-[440] w-60 rounded-xl border border-slate-300/80 dark:border-white/[0.12] bg-white/95 dark:bg-[#0A131E]/95 backdrop-blur-md p-3 shadow-xl text-[11px] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#173f78] dark:text-[#2EE076]" />
                  Camadas DECEA &amp; Meteo
                </span>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 text-slate-700 dark:text-slate-200">
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Carta de Baixa (ENRC-L)</span>
                  <input type="checkbox" checked={showEnrcLow} onChange={(e) => setShowEnrcLow(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Carta de Alta (ENRC-H)</span>
                  <input type="checkbox" checked={showEnrcHigh} onChange={(e) => setShowEnrcHigh(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Espaço Aéreo (TMA/CTR/ATZ)</span>
                  <input type="checkbox" checked={showAirspace} onChange={(e) => setShowAirspace(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Aeródromos e Fixos AISWEB</span>
                  <input type="checkbox" checked={showFixes} onChange={(e) => setShowFixes(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                </label>
                <div className="pt-1.5 border-t border-slate-200 dark:border-white/[0.08] space-y-1.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Satélite Nuvens (GOES-East)</span>
                    <input type="checkbox" checked={showCloudSat} onChange={(e) => setShowCloudSat(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Radar Chuva (RainViewer)</span>
                    <input type="checkbox" checked={showRadar} onChange={(e) => setShowRadar(e.target.checked)} className="accent-[#173f78] dark:accent-[#2EE076]" />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>SIGMETs (REDMET/DECEA)</span>
                    <input type="checkbox" checked={showSigmet} onChange={(e) => setShowSigmet(e.target.checked)} className="accent-red-600" />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Radar MaxCAPPI (REDMET)</span>
                    <input type="checkbox" checked={showRedemetRadar} onChange={(e) => setShowRedemetRadar(e.target.checked)} className="accent-teal-600" />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSigwxAberta((v) => !v);
                      if (!sigwxUrl && !sigwxLoading) {
                        setSigwxLoading(true);
                        setSigwxError(null);
                        buscarSigwxRedemet()
                          .then((resposta) => setSigwxUrl(resposta.imagemInferior ?? resposta.imagemSuperior ?? null))
                          .catch(() => setSigwxError("Carta SIGWX REDMET indisponível no momento."))
                          .finally(() => setSigwxLoading(false));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/[0.12] px-2 py-1.5 text-left font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    Carta SIGWX (REDMET/DECEA)
                  </button>
                  {(sigmetLoading || sigmetError || (showSigmet && sigmets.length > 0)) && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {sigmetLoading ? "Consultando SIGMETs REDMET…" : sigmetError ?? `${sigmets.length} SIGMET(s) no mapa — clique no polígono para ler.`}
                    </p>
                  )}
                  {(redemetRadarLoading || redemetRadarError) && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {redemetRadarLoading ? "Consultando radar REDMET…" : redemetRadarError}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-200 dark:border-white/[0.08] space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                    <span>Opacidade cartas</span>
                    <span className="font-mono">{Math.round(chartOpacity * 100)}%</span>
                  </div>
                  <input type="range" min={0.25} max={1} step={0.05} value={chartOpacity} onChange={(e) => setChartOpacity(Number(e.target.value))} className="w-full accent-[#173f78] dark:accent-[#2EE076]" />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                    <span>Opacidade meteo</span>
                    <span className="font-mono">{Math.round(weatherOpacity * 100)}%</span>
                  </div>
                  <input type="range" min={0.2} max={0.95} step={0.05} value={weatherOpacity} onChange={(e) => setWeatherOpacity(Number(e.target.value))} className="w-full accent-cyan-500 dark:accent-[#38BDF8]" />
                </div>
              </div>
            </div>
          )}

          {showRadar && (
            <div className="absolute bottom-8 left-3 z-[440] flex items-center gap-2 rounded-xl border border-slate-300/80 dark:border-white/[0.14] bg-white/95 dark:bg-[#0A131E]/95 backdrop-blur-md px-3 py-2 shadow-xl text-[11px] max-w-[92%]">
              <button
                type="button"
                onClick={() => setRadarPlaying((p) => !p)}
                disabled={radarFrames.length < 2}
                className="w-7 h-7 rounded-lg bg-[#173f78] dark:bg-[#16C75E]/22 text-white dark:text-[#2EE076] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45"
                title={radarPlaying ? "Pausar radar" : "Animar radar"}
              >
                {radarPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <div className="flex flex-col min-w-[140px]">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">Radar ao vivo</span>
                  <span className="font-mono font-bold text-[#173f78] dark:text-[#2EE076]">
                    {radarLoading ? "Carregando…" : radarError ? "Indisp." : radarTimestampText || "—"}
                  </span>
                </div>
                {radarFrames.length > 0 && (
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, radarFrames.length - 1)}
                    value={radarIdx}
                    onChange={(e) => {
                      setRadarPlaying(false);
                      setRadarIdx(Number(e.target.value));
                    }}
                    className="w-full accent-[#173f78] dark:accent-[#2EE076]"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => void fetchRadar()}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Atualizar frames de radar"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${radarLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          )}

          {sigwxAberta && (
            <div className="absolute bottom-8 right-3 z-[440] w-[min(92vw,420px)] rounded-xl border border-slate-300/80 dark:border-white/[0.14] bg-white/97 dark:bg-[#0A131E]/97 backdrop-blur-md p-3 shadow-xl text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">Carta SIGWX · REDMET/DECEA</span>
                <button
                  type="button"
                  onClick={() => setSigwxAberta(false)}
                  className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-white/[0.08] text-slate-500 cursor-pointer"
                  title="Fechar carta SIGWX"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {sigwxLoading && <p className="mt-2 text-slate-500 dark:text-slate-400">Consultando carta SIGWX na REDMET…</p>}
              {!sigwxLoading && sigwxError && <p className="mt-2 text-red-600 dark:text-red-300">{sigwxError}</p>}
              {!sigwxLoading && !sigwxError && sigwxUrl && (
                <img
                  src={sigwxUrl}
                  alt="Carta de tempo significativo (SIGWX) da REDMET/DECEA"
                  className="mt-2 max-h-[52vh] w-full rounded-lg border border-slate-200 dark:border-white/[0.1] object-contain bg-white"
                  loading="lazy"
                />
              )}
              {!sigwxLoading && !sigwxError && !sigwxUrl && (
                <p className="mt-2 text-slate-500 dark:text-slate-400">A REDMET não retornou imagem SIGWX no momento.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {(rulerActive || rulerPoints.length > 0) && (
        <section className="rounded-xl border border-amber-500/40 dark:border-amber-500/35 bg-white dark:bg-[#0C131B] overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-amber-500/10">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Ruler className="w-4 h-4 text-amber-600 dark:text-[#FCD34D]" />
              <span>Régua náutica — Distância e Proa</span>
              <span className="font-mono text-[10px] font-normal text-slate-600 dark:text-slate-400">
                ({rulerPoints.length} {rulerPoints.length === 1 ? "ponto" : "pontos"} · TAS {tasKt} kt)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {rulerSegments.length > 0 && (
                <button type="button" onClick={copiarRegua} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/[0.12] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer">
                  <Copy className="w-3 h-3" /> Copiar
                </button>
              )}
              {rulerPoints.length > 0 && (
                <>
                  <button type="button" onClick={() => setRulerPoints((p) => p.slice(0, -1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/[0.12] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer">
                    <Undo2 className="w-3 h-3" /> Desfazer
                  </button>
                  <button type="button" onClick={() => setRulerPoints([])} className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-500/15 cursor-pointer">
                    <Trash2 className="w-3 h-3" /> Limpar
                  </button>
                </>
              )}
            </div>
          </header>

          {rulerSegments.length === 0 ? (
            <div className="px-4 py-4 text-xs text-slate-600 dark:text-slate-400">
              {rulerPoints.length === 0
                ? "Clique em qualquer ponto do mapa (ou diretamente em um aeródromo) para iniciar a medição em milhas náuticas e proa."
                : `Ponto inicial marcado (${rulerPoints[0]!.label}). Clique no próximo ponto para calcular distância e proa.`}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-white/[0.03] text-left text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-4">Trecho</th>
                    <th className="py-2 px-3 text-right">Distância</th>
                    <th className="py-2 px-3 text-right">Acumulado</th>
                    <th className="py-2 px-3 text-right">Proa Verd. (RV)</th>
                    <th className="py-2 px-3 text-right">Proa Mag. (est.)</th>
                    <th className="py-2 px-3 text-right">ETE</th>
                    <th className="py-2 px-4 text-right">Comb. est.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] font-mono tabular-nums">
                  {rulerSegments.map((seg, i) => (
                    <tr key={`${seg.from.id}-${seg.to.id}`}>
                      <td className="py-2 px-4 font-semibold text-slate-900 dark:text-white">
                        #{i + 1} · {seg.from.label} → {seg.to.label}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-amber-700 dark:text-[#FCD34D]">{seg.distNm.toFixed(1)} NM</td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">{seg.cumDistNm.toFixed(1)} NM</td>
                      <td className="py-2 px-3 text-right text-slate-900 dark:text-white">{formatBearing(seg.trueDeg)}T</td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">{formatBearing(seg.magDeg)}M</td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">{formatMinutesReadable(seg.eteMin)}</td>
                      <td className="py-2 px-4 text-right text-slate-700 dark:text-slate-300">{Math.round(seg.fuelL)} L</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-white/[0.04] font-mono font-bold text-xs tabular-nums border-t border-slate-200 dark:border-white/[0.1]">
                    <td className="py-2.5 px-4 font-sans text-slate-900 dark:text-white">
                      Total ({rulerSegments.length} {rulerSegments.length === 1 ? "perna" : "pernas"})
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-700 dark:text-[#FCD34D]">{rulerTotals.totalNm.toFixed(1)} NM</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">—</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">—</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">—</td>
                    <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white">{formatMinutesReadable(rulerTotals.totalEte)}</td>
                    <td className="py-2.5 px-4 text-right text-slate-900 dark:text-white">{Math.round(rulerTotals.totalFuel)} L</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
