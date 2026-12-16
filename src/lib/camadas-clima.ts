/**
 * Camadas meteorológicas ao vivo sobre o mapa (gratuitas, sem chave de API).
 * Fonte: RainViewer (radar + satélite infravermelho), mesmos dados usados por
 * apps de acompanhamento em tempo real. Nada aqui substitui o briefing AIS.
 */

export type ProdutoClimaRaster = "radar" | "satelite";

export interface QuadroClima {
  tempo: number;
  url: string;
}

interface RespostaRainViewer {
  host?: string;
  radar?: { past?: Array<{ time?: number; path?: string }> };
  satellite?: { infrared?: Array<{ time?: number; path?: string }> };
}

const URL_MANIFESTO = "https://api.rainviewer.com/public/weather-maps.json";
const VALIDADE_MS = 5 * 60 * 1000;

let cacheManifesto: { lidoEm: number; dados: RespostaRainViewer } | null = null;

async function lerManifesto(): Promise<RespostaRainViewer | null> {
  if (cacheManifesto && Date.now() - cacheManifesto.lidoEm < VALIDADE_MS) {
    return cacheManifesto.dados;
  }
  try {
    const resposta = await fetch(URL_MANIFESTO);
    if (!resposta.ok) return cacheManifesto?.dados ?? null;
    const dados = (await resposta.json()) as RespostaRainViewer;
    cacheManifesto = { lidoEm: Date.now(), dados };
    return dados;
  } catch {
    return cacheManifesto?.dados ?? null;
  }
}

function montarQuadros(
  itens: Array<{ time?: number; path?: string }> | undefined,
  host: string,
  cor: number,
): QuadroClima[] {
  if (!itens?.length) return [];
  return itens
    .filter((item) => typeof item.path === "string" && item.path.length > 0)
    .map((item) => ({
      tempo: Number(item.time ?? 0),
      url: `${host}${item.path}/256/{z}/{x}/{y}/${cor}/1_1.png`,
    }));
}

/**
 * Quadros de animação do produto pedido (passado + nowcast na ordem).
 * Radar usa a paleta universal (cor 2); satélite usa a escala de cinza (cor 0).
 * Retorna lista vazia quando o produto está indisponível no momento.
 */
export async function buscarQuadrosClima(produto: ProdutoClimaRaster): Promise<QuadroClima[]> {
  const manifesto = await lerManifesto();
  if (!manifesto) return [];
  const host = manifesto.host || "https://tilecache.rainviewer.com";
  if (produto === "radar") {
    return montarQuadros(manifesto.radar?.past, host, 2);
  }
  return montarQuadros(manifesto.satellite?.infrared, host, 0);
}
