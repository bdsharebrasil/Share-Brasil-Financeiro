import { apiFetch } from "@/lib/api";
import type { FormularioIcao } from "./tipos";

export type AerodromoOption = {
  id: string;
  label: string;
  name: string;
  city?: string | null;
  coordenadas?: string | null;
};

export type WeatherResponse = {
  loc: string;
  metar: string;
  taf: string;
  weather_condition?: "clear" | "cloudy" | "rain" | "storm" | "snow";
  observed_at?: string | null;
  temperature_c?: number | null;
  dew_point_c?: number | null;
  qnh_hpa?: number | null;
  wind?: {
    direction_deg?: number | null;
    speed_kt?: number | null;
    gust_kt?: number | null;
    variable?: boolean;
  };
  source?: string;
};

export type ChartResponse = {
  title: string;
  tipo: string;
  descricao: string;
  url: string;
};

export type AirportOperationalData = {
  opea?: unknown;
  obstacles?: unknown[];
  other_lighting?: unknown;
  secondary_power?: unknown;
  local_regulations?: unknown;
};

export type AirportDetail = {
  icao: string;
  name?: string;
  city?: string | null;
  state?: string | null;
  elevation?: string | number | null;
  coordinates?: { lat: number; lng: number } | null;
  runways?: unknown[];
  frequencies?: unknown[];
  restrictions?: unknown[];
  operational?: AirportOperationalData;
  opea?: unknown;
  obstacles?: unknown[];
  other_lighting?: unknown;
  secondary_power?: unknown;
  local_regulations?: unknown;
  raw_data?: Record<string, unknown>;
};

export type SolarDay = {
  date: string;
  sunrise: string;
  sunset: string;
  civil_twilight_begin?: string;
  civil_twilight_end?: string;
};

export type SolarResponse = {
  icao: string;
  solar: SolarDay[];
};

export type FlightPlanResponse = {
  flightplan: {
    adep: string;
    ades: string;
    route: string;
    route_source: "AISWEB/DECEA" | "GeoAISWEB/DECEA" | "fallback";
    distance_nm: number;
    estimated_time: string;
    flight_minutes: number;
    cruise_speed: number;
    sugestao_icao?: { rota: string; nivel: string; observacoes: string; aviso: string; rota_direta?: boolean; ciclo_aeronautico?: string; fixos?: string[]; aerovias?: string[]; distancia_nm?: number; route_points?: Array<{ ident: string; lat: number; lon: number }> };
  };
  performance?: {
    source: "performance_aeronave" | "aeronave";
    fabricante: string | null;
    modelo: string | null;
    tipo_aeronave: string | null;
    velocidade_cruzeiro_kt: number;
    consumo_combustivel_lh: number;
    categoria: string | null;
    teto_servico_ft: number | null;
    taxa_subida_fpm: number | null;
    taxa_descida_fpm: number | null;
  } | null;
  fuel: {
    burn_lh: number;
    trip_liters: number;
    reserve_liters: number;
    taxi_liters: number;
    total_required: number;
    reserve_min: number;
  };
  departure: { icao: string; name: string; lat: number; lon: number };
  destination: { icao: string; name: string; lat: number; lon: number };
  alternates: Array<{ icao: string; name: string; distance_km: number }>;
  notam_alerts: Array<{ id: string; number?: string | null; message: string; start?: string | null; end?: string | null }>;
  notam_count: number;
};

export async function buscarAerodromos(): Promise<{ aerodromos: AerodromoOption[] }> {
  return apiFetch("/api/aerodromos") as Promise<{ aerodromos: AerodromoOption[] }>;
}

export async function buscarClima(icao: string): Promise<WeatherResponse> {
  return apiFetch(`/api/weather/${encodeURIComponent(icao)}`) as Promise<WeatherResponse>;
}

export type RedemetSigmet = {
  fir: string;
  numero: string | null;
  validadeInicial: string | null;
  validadeFinal: string | null;
  mensagem: string;
  fenomeno: string | null;
  fenomenoCompleto: string | null;
  cor: string | null;
  transparencia: string | null;
  /** Polígono [[lat, lon], ...] oficial da REDMET. */
  poligono: Array<[number, number]>;
};

export type RedemetSigwxResponse = {
  imagemInferior: string | null;
  imagemSuperior: string | null;
  source?: string;
};

export type RedemetRadarFrame = {
  localidade: string;
  nome: string | null;
  raioKm: number | null;
  centro: [number, number] | null;
  limites: { latMin: number; latMax: number; lonMin: number; lonMax: number } | null;
  imagem: string;
  data: string | null;
};

export type RedemetRadarResponse = {
  tipo: string;
  frames: RedemetRadarFrame[];
  total?: number;
  source?: string;
};

/** SIGMETs vigentes (Brasil) via proxy backend REDMET — a chave fica no servidor. */
export async function buscarSigmetsRedemet(pais = "Brasil"): Promise<{ sigmets: RedemetSigmet[] }> {
  return apiFetch(`/api/redemet/sigmet?pais=${encodeURIComponent(pais)}`) as Promise<{ sigmets: RedemetSigmet[] }>;
}

/** Carta SIGWX atual via proxy backend REDMET. */
export async function buscarSigwxRedemet(): Promise<RedemetSigwxResponse> {
  return apiFetch("/api/redemet/sigwx") as Promise<RedemetSigwxResponse>;
}

/** Ecos de radar REDMET (maxcappi por padrão), opcionalmente de uma área. */
export async function buscarRadarRedemet(
  tipo = "maxcappi",
  area?: string,
): Promise<RedemetRadarResponse> {
  const query = new URLSearchParams({ tipo });
  if (area) query.set("area", area);
  return apiFetch(`/api/redemet/radar?${query.toString()}`) as Promise<RedemetRadarResponse>;
}

export type CartoConfigResponse = {
  configured: boolean;
  key: string | null;
};

/**
 * Chave pública do CARTO Basemaps entregue pelo backend (`CARTO_API_KEY` no
 * Worker). É chave de navegador por design do CARTO (vai na URL do tile);
 * a chave REDMET nunca passa por aqui — ela fica só no servidor.
 * Fallback para `VITE_CARTO_API_KEY` quando o backend não a fornece.
 */
export async function buscarConfigCarto(): Promise<CartoConfigResponse> {
  try {
    const config = (await apiFetch("/api/carto/config")) as CartoConfigResponse;
    if (config?.key?.trim()) return { configured: true, key: config.key.trim() };
  } catch {
    // Backend sem a rota/chave: usa o fallback de ambiente abaixo.
  }
  const envKey = (import.meta.env.VITE_CARTO_API_KEY as string | undefined)?.trim();
  return envKey ? { configured: true, key: envKey } : { configured: false, key: null };
}

export async function buscarCartas(icao: string): Promise<{ charts?: ChartResponse[] }> {
  return apiFetch(`/api/charts/${encodeURIComponent(icao)}`) as Promise<{ charts?: ChartResponse[] }>;
}

export async function buscarNotams(icao: string): Promise<{ notams?: Array<{ id: string; number?: string | null; type?: string | null; message?: string; start?: string | null; end?: string | null }> }> {
  return apiFetch(`/api/notam/${encodeURIComponent(icao)}`) as Promise<{ notams?: Array<{ id: string; number?: string | null; type?: string | null; message?: string; start?: string | null; end?: string | null }> }>;
}

export async function buscarRotaer(icao: string): Promise<{ airport: AirportDetail }> {
  return apiFetch(`/api/rotaer/${encodeURIComponent(icao)}`) as Promise<{ airport: AirportDetail }>;
}

export async function buscarSol(icao: string, date?: string): Promise<SolarResponse> {
  const query = date ? `?date=${encodeURIComponent(date.replace(/-/g, ''))}` : '';
  return apiFetch(`/api/solar/${encodeURIComponent(icao)}${query}`) as Promise<SolarResponse>;
}

export async function calcularPlanoVoo(params: {
  adep: string;
  ades: string;
  speed?: number;
  fuelBurn?: number;
  regraVoo?: FormularioIcao["regraVoo"];
  dataVoo?: string;
  reserveMin: number;
  aircraftId?: string;
}): Promise<FlightPlanResponse> {
  const query = new URLSearchParams({
    adep: params.adep,
    ades: params.ades,
    reserve: String(params.reserveMin),
  });
  if (params.speed) query.set("speed", String(params.speed));
  if (params.fuelBurn) query.set("fuel_burn", String(params.fuelBurn));
  if (params.dataVoo) query.set("data_voo", params.dataVoo);
  if (params.regraVoo) query.set("regra_voo", params.regraVoo);
  if (params.aircraftId) query.set("aeronave_id", params.aircraftId);
  return apiFetch(`/api/flightplan?${query.toString()}`) as Promise<FlightPlanResponse>;
}
