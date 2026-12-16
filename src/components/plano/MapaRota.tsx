import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapaLibre } from "maplibre-gl";
import { CloudRain, CloudSun, Satellite } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  arcoCirculoMaximo,
  distanciaKm,
  distanciaNM,
  proaVerdadeira,
  tempoMinutos,
  type Coordenada,
} from "@/lib/navegacao";
import { formatarNumero, formatarProa, minutosParaHoraMinuto } from "@/lib/format";
import { buscarClima, type WeatherResponse } from "@/lib/flightplan-api";
import { buscarQuadrosClima, type QuadroClima } from "@/lib/camadas-clima";
import { formatarObservacaoMeteo, type CamadaMeteoObservada } from "@/lib/meteo-mapa";
import { garantirCamadasLinha, type ColecaoLinhasGeoJSON } from "@/lib/mapa-linhas";
import { criarUrlMapaWindy, type WindyOverlay } from "@/lib/windy-embed";
import {
  provedorGratuito,
  sincronizarCamadaRaster,
  type EstiloBaseMapa,
} from "./provedor";
import type { PontoRota } from "@/lib/tipos";
import { CardExpand } from "@/components/ui/card-expand/Component";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CamadaMeteorologica = CamadaMeteoObservada;

const CAMADAS_METEOROLOGICAS: { id: CamadaMeteorologica; rotulo: string }[] = [
  { id: "temperatura", rotulo: "Temperatura" },
  { id: "nuvens", rotulo: "Nuvens" },
  { id: "vento", rotulo: "Vento" },
  { id: "chuva", rotulo: "Chuva" },
  { id: "pressao", rotulo: "Pressão" },
  { id: "visibilidade", rotulo: "Visibilidade" },
];

const ESTILOS_BASE: { id: EstiloBaseMapa; rotulo: string }[] = [
  { id: "padrao", rotulo: "Terrestre" },
  { id: "terreno", rotulo: "Terreno" },
  { id: "satelite", rotulo: "Satélite" },
];

const CAMADAS_WINDY: { id: WindyOverlay; rotulo: string }[] = [
  { id: "temp", rotulo: "Temperatura" },
  { id: "clouds", rotulo: "Nuvens" },
  { id: "wind", rotulo: "Vento" },
  { id: "rain", rotulo: "Chuva" },
  { id: "pressure", rotulo: "Pressão" },
  { id: "visibility", rotulo: "Visibilidade" },
];

interface Props {
  pontos: PontoRota[];
  velocidadeKt: number;
  icaos?: string[];
  /** Classe de altura do mapa (permite mapa maior na consulta rápida). */
  altura?: string;
  /** Quando informado, exibe o botão de incluir pontos clicando no mapa. */
  aoAdicionarPonto?: (coordenada: Coordenada) => void;
  carregandoCoordenadas?: boolean;
  erroCoordenadas?: boolean;
  aoRepetirConsultaCoordenadas?: () => void;
}

const COR_CONDICAO_METEO: Record<string, string> = {
  clear: "#22c55e",
  cloudy: "#94a3b8",
  rain: "#3b82f6",
  storm: "#ef4444",
  snow: "#e0f2fe",
};

async function obterQuadrosClima(produto: "radar" | "satelite"): Promise<QuadroClima[]> {
  try {
    return await buscarQuadrosClima(produto);
  } catch {
    return [];
  }
}

function limparMarcadores(listaRef: React.MutableRefObject<maplibregl.Marker[]>): void {
  listaRef.current.forEach((m) => m.remove());
  listaRef.current = [];
}

export default function MapaRota({
  pontos,
  velocidadeKt,
  altura,
  aoAdicionarPonto,
  icaos = [],
  carregandoCoordenadas = false,
  erroCoordenadas = false,
  aoRepetirConsultaCoordenadas,
}: Props) {
  const [modoPonto, setModoPonto] = useState(false);
  const container = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const marcadoresRota = useRef<maplibregl.Marker[]>([]);
  const marcadoresRegua = useRef<maplibregl.Marker[]>([]);
  const marcadoresMeteo = useRef<maplibregl.Marker[]>([]);

  const [estilo, setEstilo] = useState<EstiloBaseMapa>("padrao");
  const [estiloCarregado, setEstiloCarregado] = useState(false);
  const [radarAtivo, setRadarAtivo] = useState(false);
  const [sateliteAtivo, setSateliteAtivo] = useState(false);
  const [quadrosClima, setQuadrosClima] = useState<QuadroClima[]>([]);
  const [indiceQuadro, setIndiceQuadro] = useState(0);
  const [semQuadrosClima, setSemQuadrosClima] = useState(false);
  const [opacidadeRadar, setOpacidadeRadar] = useState(0.65);

  const [reguaAtiva, setReguaAtiva] = useState(false);
  const [painelMedicaoRecolhido, setPainelMedicaoRecolhido] = useState(false);
  const [windyAberto, setWindyAberto] = useState(false);
  const [camadaWindy, setCamadaWindy] = useState<WindyOverlay>("temp");
  const [camadasMeteorologicas, setCamadasMeteorologicas] = useState<Set<CamadaMeteorologica>>(
    () => new Set(),
  );
  const meteoAtiva = camadasMeteorologicas.size > 0;
  const [observacoesAisweb, setObservacoesAisweb] = useState<Record<string, WeatherResponse | null>>({});
  const [carregandoAisweb, setCarregandoAisweb] = useState(false);
  const [erroAisweb, setErroAisweb] = useState(false);
  const [medidas, setMedidas] = useState<Coordenada[]>([]);
  const [erroBase, setErroBase] = useState(false);
  const [erroMapa, setErroMapa] = useState<string | null>(null);
  const [modoNavegacao, setModoNavegacao] = useState<"alta" | "baixa">("alta");

  const enquadramento = useRef("");
  const estiloAplicado = useRef<EstiloBaseMapa>(estilo);
  const acoes = useRef({ reguaAtiva, modoPonto, aoAdicionarPonto });
  acoes.current = { reguaAtiva, modoPonto, aoAdicionarPonto };

  useEffect(() => {
    if (!aoAdicionarPonto && modoPonto) {
      setModoPonto(false);
    }
  }, [aoAdicionarPonto, modoPonto]);

  const chaveIcaosSolicitados = useMemo(
    () => icaos.map((icao) => icao.trim().toUpperCase()).filter(Boolean).join("|"),
    [icaos],
  );

  const codigosIcao = useMemo(() => {
    const solicitados = new Set(chaveIcaosSolicitados.split("|").filter(Boolean));
    if (!solicitados.size) return [];
    return [
      ...new Set(
        pontos
          .map((ponto) => ponto.nome.trim().toUpperCase())
          .filter((icao) => solicitados.has(icao)),
      ),
    ];
  }, [chaveIcaosSolicitados, pontos]);

  const chaveCodigosIcao = codigosIcao.join("|");
  const camadaDisponivel = codigosIcao.length > 0;
  const consultaAiswebAtiva = meteoAtiva && codigosIcao.length > 0;

  const origemRota = useMemo(() => pontos.find((ponto) => ponto.tipo === "adep"), [pontos]);
  const destinoRota = useMemo(() => pontos.find((ponto) => ponto.tipo === "ades"), [pontos]);

  const meioRotaWindy = useMemo(() => {
    if (!origemRota || !destinoRota) return null;
    const arco = arcoCirculoMaximo(origemRota, destinoRota, 48);
    return arco[Math.floor(arco.length / 2)] ?? null;
  }, [origemRota, destinoRota]);

  const centroWindy = meioRotaWindy ? { lat: meioRotaWindy[1], lon: meioRotaWindy[0] } : null;
  const distanciaRotaNM =
    origemRota && destinoRota ? distanciaNM(origemRota, destinoRota) : null;

  const zoomWindy =
    distanciaRotaNM == null
      ? 5
      : distanciaRotaNM > 900
        ? 3
        : distanciaRotaNM > 400
          ? 4
          : distanciaRotaNM > 150
            ? 5
            : distanciaRotaNM > 60
              ? 6
              : 7;

  const urlWindy = centroWindy
    ? criarUrlMapaWindy({ ...centroWindy, overlay: camadaWindy, zoom: zoomWindy, marker: false })
    : "";

  const medir = useCallback((ponto: Coordenada) => {
    const { modoPonto: ativoPonto, aoAdicionarPonto: incluir, reguaAtiva: ativaRegua } = acoes.current;
    if (ativoPonto && incluir) {
      incluir(ponto);
    } else if (ativaRegua) {
      setMedidas((atuais) => [...atuais, ponto]);
    }
  }, []);

  const estiloInicial = useRef(estilo);
  const classeAltura = altura ?? "h-[360px] min-h-[280px] sm:h-[390px]";

  // Criação única da instância MapLibre
  useEffect(() => {
    const alvo = container.current;
    if (!alvo || mapa.current) return;

    let instancia: MapaLibre;
    try {
      instancia = new maplibregl.Map({
        container: alvo,
        style: provedorGratuito.estiloBase(estiloInicial.current),
        center: [-47.9, -15.8],
        zoom: 3.4,
        attributionControl: { compact: true },
      });
    } catch {
      setErroMapa("Este navegador não conseguiu abrir o mapa (aceleração gráfica indisponível).");
      return;
    }

    instancia.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    instancia.addControl(new maplibregl.FullscreenControl(), "bottom-right");
    instancia.addControl(new maplibregl.ScaleControl({ unit: "nautical" }), "bottom-left");
    instancia.touchZoomRotate.enable();

    const aoCarregarEstilo = () => {
      setErroBase(false);
      setEstiloCarregado(true);
    };

    const aoCarregarFonte = (evento: maplibregl.MapSourceDataEvent) => {
      if (
        evento.sourceDataType === "content" &&
        (evento.sourceId === "base" || evento.sourceId === "imagem")
      ) {
        setErroBase(false);
      }
    };

    const aoErroMapa = (evento: maplibregl.ErrorEvent) => {
      const err = evento.error as { name?: string } | undefined;
      if (err?.name === "AbortError") return;
      const sourceId = (evento as { sourceId?: string }).sourceId;
      if (sourceId === "base" || sourceId === "imagem" || sourceId === "rotulos") {
        setErroBase(true);
      }
    };

    instancia.on("load", aoCarregarEstilo);
    instancia.on("style.load", aoCarregarEstilo);
    // "idle" como rede de segurança: o estilo pode resolver antes/depois dos
    // eventos acima conforme cache da base; sem este sinal nenhum traço desenha
    instancia.on("idle", aoCarregarEstilo);
    instancia.on("sourcedata", aoCarregarFonte);
    instancia.on("error", aoErroMapa);

    mapa.current = instancia;
    const observador = new ResizeObserver(() => instancia.resize());
    observador.observe(alvo);

    return () => {
      observador.disconnect();
      limparMarcadores(marcadoresRota);
      limparMarcadores(marcadoresRegua);
      limparMarcadores(marcadoresMeteo);
      setEstiloCarregado(false);
      enquadramento.current = "";
      instancia.off("load", aoCarregarEstilo);
      instancia.off("style.load", aoCarregarEstilo);
      instancia.off("idle", aoCarregarEstilo);
      instancia.off("sourcedata", aoCarregarFonte);
      instancia.off("error", aoErroMapa);
      instancia.remove();
      mapa.current = null;
    };
  }, []);

  // Troca de mapa base sem recriar a instância
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia) return;
    if (estiloAplicado.current === estilo) return;
    estiloAplicado.current = estilo;
    setEstiloCarregado(false);
    setErroBase(false);
    instancia.setStyle(provedorGratuito.estiloBase(estilo), { diff: false });
  }, [estilo]);

  // Quadros ao vivo de radar/satélite (RainViewer, sem chave) + animação
  useEffect(() => {
    const produto = radarAtivo ? "radar" : sateliteAtivo ? "satelite" : null;
    if (!produto) {
      setQuadrosClima([]);
      setIndiceQuadro(0);
      setSemQuadrosClima(false);
      return;
    }
    let vivo = true;
    const carregar = async () => {
      const quadros = await obterQuadrosClima(produto);
      if (!vivo) return;
      setQuadrosClima(quadros);
      setIndiceQuadro(0);
      setSemQuadrosClima(quadros.length === 0);
    };
    void carregar();
    const atualizar = window.setInterval(() => void carregar(), 5 * 60 * 1000);
    return () => {
      vivo = false;
      window.clearInterval(atualizar);
    };
  }, [radarAtivo, sateliteAtivo]);

  useEffect(() => {
    if (quadrosClima.length < 2) return;
    const animar = window.setInterval(() => {
      setIndiceQuadro((atual: number) => (atual + 1) % quadrosClima.length);
    }, 900);
    return () => window.clearInterval(animar);
  }, [quadrosClima.length]);

  // Observações pontuais METAR/TAF AISWEB/DECEA
  useEffect(() => {
    if (!consultaAiswebAtiva || !chaveCodigosIcao) {
      setCarregandoAisweb(false);
      return;
    }
    const listaIcao = chaveCodigosIcao.split("|").filter(Boolean);
    let vivo = true;

    const consultar = async () => {
      setCarregandoAisweb(true);
      setErroAisweb(false);
      const resultados = await Promise.all(
        listaIcao.map(async (icao) => {
          try {
            return [icao, await buscarClima(icao)] as const;
          } catch {
            return [icao, null] as const;
          }
        }),
      );
      if (!vivo) return;
      setObservacoesAisweb(Object.fromEntries(resultados));
      setErroAisweb(resultados.some(([, observacao]) => !observacao));
      setCarregandoAisweb(false);
    };

    void consultar();
    const intervalo = window.setInterval(() => void consultar(), 5 * 60 * 1000);
    return () => {
      vivo = false;
      window.clearInterval(intervalo);
    };
  }, [consultaAiswebAtiva, chaveCodigosIcao]);

  // Desenho de sobreposições vetoriais (rota e régua) e raster (radar)
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloCarregado) return;

    const pontosRota = pontos.filter((ponto) => ponto.tipo !== "alternado");
    const linha: [number, number][] = [];
    for (let i = 0; i < pontosRota.length - 1; i += 1) {
      const a = pontosRota[i]!;
      const b = pontosRota[i + 1]!;
      linha.push(...arcoCirculoMaximo(a, b, 48));
    }

    const geojsonRota: ColecaoLinhasGeoJSON = {
      type: "FeatureCollection",
      features: linha.length
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates: linha },
            },
          ]
        : [],
    };

    garantirCamadasLinha(instancia, "rota", geojsonRota, [
      {
        id: "rota-linha-contorno",
        type: "line",
        paint: { "line-color": "#07131f", "line-width": 8, "line-opacity": 0.85 },
        layout: { "line-cap": "round", "line-join": "round" },
      },
      {
        id: "rota-linha",
        type: "line",
        paint: {
          "line-color": "#17c3a2",
          "line-width": 5,
          "line-opacity": 1,
          "line-dasharray": [2.5, 1.5],
        },
        layout: { "line-cap": "round", "line-join": "round" },
      },
    ]);

    const urlQuadroClima =
      quadrosClima.length > 0 ? (quadrosClima[indiceQuadro % quadrosClima.length]?.url ?? null) : null;

    sincronizarCamadaRaster(
      instancia,
      "radar_chuva",
      radarAtivo ? urlQuadroClima : null,
      opacidadeRadar,
      "rota-linha-contorno",
    );
    sincronizarCamadaRaster(
      instancia,
      "satelite_nuvens",
      sateliteAtivo ? urlQuadroClima : null,
      opacidadeRadar,
      "rota-linha-contorno",
    );

    const coordenadasRegua =
      medidas.length === 2 ? arcoCirculoMaximo(medidas[0]!, medidas[1]!, 48) : [];
    const geojsonRegua: ColecaoLinhasGeoJSON = {
      type: "FeatureCollection",
      features:
        medidas.length === 2
          ? [
              {
                type: "Feature",
                properties: {},
                geometry: { type: "LineString", coordinates: coordenadasRegua },
              },
            ]
          : [],
    };

    garantirCamadasLinha(instancia, "regua", geojsonRegua, [
      {
        id: "regua-linha-contorno",
        type: "line",
        paint: { "line-color": "#111827", "line-width": 8, "line-opacity": 0.9 },
        layout: { "line-cap": "round", "line-join": "round" },
      },
      {
        id: "regua-linha",
        type: "line",
        paint: {
          "line-color": "#ffc247",
          "line-width": 5,
          "line-opacity": 1,
          "line-dasharray": [3, 1.5],
        },
        layout: { "line-cap": "round", "line-join": "round" },
      },
    ]);
  }, [pontos, medidas, estiloCarregado, radarAtivo, sateliteAtivo, quadrosClima, indiceQuadro, opacidadeRadar]);

  // Marcadores dos pontos da rota
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloCarregado) return;

    limparMarcadores(marcadoresRota);

    pontos.forEach((ponto) => {
      const el = document.createElement("div");
      el.className = `marcador marcador--${ponto.tipo}`;
      el.textContent = ponto.nome;
      el.style.pointerEvents = "auto";
      el.addEventListener("click", (event) => {
        if (acoes.current.reguaAtiva || acoes.current.modoPonto) {
          event.stopPropagation();
          medir(ponto);
        }
      });
      marcadoresRota.current.push(
        new maplibregl.Marker({ element: el }).setLngLat([ponto.lon, ponto.lat]).addTo(instancia),
      );
    });

    return () => {
      limparMarcadores(marcadoresRota);
    };
  }, [pontos, estiloCarregado, medir]);

  // Marcadores da régua (A, B e distância)
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloCarregado) return;

    limparMarcadores(marcadoresRegua);

    medidas.forEach((ponto, indice) => {
      const el = document.createElement("div");
      el.className = "marcador marcador--regua";
      el.textContent = indice === 0 ? "A" : "B";
      el.style.pointerEvents = "none";
      marcadoresRegua.current.push(
        new maplibregl.Marker({ element: el }).setLngLat([ponto.lon, ponto.lat]).addTo(instancia),
      );
    });

    if (medidas.length === 2) {
      const coordenadasRegua = arcoCirculoMaximo(medidas[0]!, medidas[1]!, 48);
      const distanciaRegua = distanciaNM(medidas[0]!, medidas[1]!);
      if (coordenadasRegua.length) {
        const rotulo = document.createElement("div");
        rotulo.className = "marcador marcador--regua-distancia";
        rotulo.textContent = `${formatarNumero(distanciaRegua)} NM`;
        rotulo.setAttribute(
          "aria-label",
          `Distância da régua: ${formatarNumero(distanciaRegua)} milhas náuticas`,
        );
        rotulo.style.pointerEvents = "none";
        const meio = coordenadasRegua[Math.floor(coordenadasRegua.length / 2)]!;
        marcadoresRegua.current.push(
          new maplibregl.Marker({ element: rotulo }).setLngLat(meio).addTo(instancia),
        );
      }
    }

    return () => {
      limparMarcadores(marcadoresRegua);
    };
  }, [medidas, estiloCarregado]);

  // Marcadores meteorológicos METAR/TAF AISWEB
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloCarregado) return;

    limparMarcadores(marcadoresMeteo);

    if (consultaAiswebAtiva) {
      const camadasObservadas = CAMADAS_METEOROLOGICAS.filter((camada) =>
        camadasMeteorologicas.has(camada.id),
      );

      codigosIcao.forEach((icao) => {
        const ponto = pontos.find((item) => item.nome.trim().toUpperCase() === icao);
        const observacao = observacoesAisweb[icao];
        if (!ponto || !observacao) return;

        const valores = camadasObservadas
          .map((camada) => formatarObservacaoMeteo(camada.id, observacao))
          .filter((valor): valor is string => Boolean(valor));
        if (!valores.length) return;

        const el = document.createElement("div");
        el.className = "marcador marcador--meteo";
        el.textContent = `${icao} · ${valores.join(" · ")}`;
        const corCondicao = COR_CONDICAO_METEO[observacao.weather_condition ?? ""];
        if (corCondicao) el.style.borderColor = corCondicao;
        el.title = [
          `${icao} · ${observacao.source || "AISWEB/DECEA"}`,
          observacao.observed_at ? `Horário do relatório (UTC): ${observacao.observed_at}` : "",
          observacao.metar ? `METAR ${observacao.metar}` : "METAR indisponível",
          observacao.taf ? `TAF ${observacao.taf}` : "TAF indisponível",
        ]
          .filter(Boolean)
          .join("\n");
        el.setAttribute(
          "aria-label",
          `${icao}: ${valores.join(", ")}. Fonte: Departamento de Controle do Espaço Aéreo - DECEA`,
        );
        el.style.pointerEvents = "auto";
        marcadoresMeteo.current.push(
          new maplibregl.Marker({ element: el, offset: [0, -26] })
            .setLngLat([ponto.lon, ponto.lat])
            .addTo(instancia),
        );
      });
    }

    return () => {
      limparMarcadores(marcadoresMeteo);
    };
  }, [
    pontos,
    estiloCarregado,
    camadasMeteorologicas,
    consultaAiswebAtiva,
    codigosIcao,
    observacoesAisweb,
  ]);

  // Enquadramento automático apenas quando os pontos da rota mudam
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloCarregado) return;
    const chave = pontos.map((p) => `${p.nome}:${p.lat}:${p.lon}`).join("|");
    if (enquadramento.current === chave) return;
    enquadramento.current = chave;

    if (pontos.length >= 2) {
      const limites = new maplibregl.LngLatBounds();
      pontos.forEach((p) => limites.extend([p.lon, p.lat]));
      instancia.fitBounds(limites, { padding: 70, maxZoom: 8, duration: 600 });
    } else if (pontos.length === 1) {
      instancia.easeTo({ center: [pontos[0]!.lon, pontos[0]!.lat], zoom: 9 });
    }
  }, [pontos, estiloCarregado]);

  useEffect(() => {
    if (medidas.length === 2) setPainelMedicaoRecolhido(false);
  }, [medidas]);

  // Clique para régua ou inclusão de ponto
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia) return;

    const aoClicar = (evento: maplibregl.MapMouseEvent) => {
      medir({ lat: evento.lngLat.lat, lon: evento.lngLat.lng });
    };

    instancia.on("click", aoClicar);
    const interacaoAtiva = reguaAtiva || modoPonto;
    if (interacaoAtiva) instancia.doubleClickZoom.disable();
    else instancia.doubleClickZoom.enable();
    instancia.getCanvas().style.cursor = interacaoAtiva ? "crosshair" : "";

    return () => {
      instancia.off("click", aoClicar);
      instancia.getCanvas().style.cursor = "";
    };
  }, [reguaAtiva, modoPonto, medir]);

  const medicao = useMemo(() => {
    if (medidas.length !== 2) return null;
    const nm = distanciaNM(medidas[0]!, medidas[1]!);
    return {
      nm,
      km: distanciaKm(medidas[0]!, medidas[1]!),
      proa: proaVerdadeira(medidas[0]!, medidas[1]!),
      minutos: tempoMinutos(nm, velocidadeKt),
      dLat: medidas[1]!.lat - medidas[0]!.lat,
      dLon: medidas[1]!.lon - medidas[0]!.lon,
    };
  }, [medidas, velocidadeKt]);

  const rotaComCoordenadas = Boolean(origemRota && destinoRota);

  return (
    <div className="grid min-w-0 gap-2">
      <div
        className={`plano-mapa relative w-full overflow-hidden rounded-xl border border-border ${classeAltura}`}
      >
        <div data-superficie-mapa ref={container} className="h-full w-full" />

        <div
          data-ferramentas-mapa
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-2 sm:p-3"
        >
          <div className="pointer-events-auto flex flex-wrap gap-1 rounded-lg bg-card/90 p-1 backdrop-blur">
            {ESTILOS_BASE.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={estilo === item.id}
                onClick={() => setEstilo(item.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  estilo === item.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                {item.rotulo}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex flex-wrap gap-1 rounded-lg bg-card/90 p-1 backdrop-blur">
            {aoAdicionarPonto && (
              <button
                type="button"
                aria-pressed={modoPonto}
                onClick={() => {
                  setModoPonto((v) => !v);
                  setReguaAtiva(false);
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  modoPonto
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent"
                }`}
              >
                Incluir ponto
              </button>
            )}

            <button
              type="button"
              aria-pressed={radarAtivo}
              onClick={() => {
                setSateliteAtivo(false);
                setRadarAtivo((v) => !v);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                radarAtivo
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              <CloudRain size={14} /> Radar
            </button>

            <button
              type="button"
              aria-pressed={sateliteAtivo}
              onClick={() => {
                setRadarAtivo(false);
                setSateliteAtivo((v) => !v);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                sateliteAtivo
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              <Satellite size={14} /> Satélite
            </button>

            <CardExpand
              label="Observações METAR/TAF AISWEB"
              className="w-[124px] grid-cols-1 gap-0"
              items={[
                {
                  id: "meteorologia",
                  title: "METAR/TAF AISWEB",
                  summary: (
                    <span
                      className={`block text-[10px] ${
                        meteoAtiva ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {meteoAtiva
                        ? `${camadasMeteorologicas.size} observação(ões)`
                        : "Observações pontuais"}
                    </span>
                  ),
                  description:
                    "Valores observados nos aeródromos da rota. Isto não é uma grade meteorológica nem substitui o briefing aeronáutico.",
                  detail: (
                    <div className="grid gap-2">
                      <p className="text-xs text-muted-foreground">
                        Os marcadores exibem apenas informações publicadas nos relatórios METAR/TAF do AISWEB/DECEA, sem interpolação.
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {CAMADAS_METEOROLOGICAS.map((camada) => (
                          <label
                            key={camada.id}
                            className="flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground"
                          >
                            <Checkbox
                              checked={camadasMeteorologicas.has(camada.id)}
                              disabled={!camadaDisponivel}
                              onCheckedChange={(marcada) => {
                                setCamadasMeteorologicas((atuais) => {
                                  const proximas = new Set(atuais);
                                  if (marcada === true) proximas.add(camada.id);
                                  else proximas.delete(camada.id);
                                  return proximas;
                                });
                              }}
                              aria-label={camada.rotulo}
                            />
                            <span>
                              {camada.rotulo}
                              <small className="block text-muted-foreground">
                                {camadaDisponivel
                                  ? "METAR AISWEB · por aeródromo"
                                  : "Sem aeródromo com coordenadas na rota"}
                              </small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ),
                },
              ]}
            />

            <button
              type="button"
              onClick={() => setWindyAberto(true)}
              disabled={!centroWindy}
              title={
                centroWindy
                  ? "Abrir mapa Windy em tela cheia"
                  : "Aguarde as coordenadas oficiais de ADEP e ADES"
              }
              aria-label="Abrir mapa meteorológico Windy em tela cheia"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CloudSun size={14} /> Windy
            </button>

            <button
              type="button"
              aria-pressed={reguaAtiva}
              onClick={() => {
                setReguaAtiva((v) => !v);
                setModoPonto(false);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                reguaAtiva
                  ? "bg-warning text-warning-foreground"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              Régua
            </button>

            <button
              type="button"
              onClick={() => setMedidas([])}
              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent"
            >
              Limpar
            </button>
          </div>
        </div>

        {radarAtivo && (
          <div className="pointer-events-auto absolute bottom-8 right-3 flex items-center gap-2 rounded-md border border-border bg-card/95 px-2.5 py-1.5 text-[11px] backdrop-blur">
            <span className="font-semibold text-foreground">Radar</span>
            <input
              type="range"
              min={0.15}
              max={0.95}
              step={0.05}
              value={opacidadeRadar}
              onChange={(e) => setOpacidadeRadar(Number(e.target.value))}
              aria-label="Opacidade do radar meteorológico"
              className="h-1.5 w-20 cursor-pointer accent-primary"
            />
          </div>
        )}

        {modoPonto && (
          <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-3">
            <p className="rounded-full bg-primary/90 px-3 py-1.5 text-xs font-semibold text-primary-foreground backdrop-blur">
              Toque no mapa para incluir pontos da rota
            </p>
          </div>
        )}

        {reguaAtiva && medidas.length < 2 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-3">
            <p className="rounded-full bg-card/90 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
              {medidas.length
                ? "Selecione o segundo ponto para medir"
                : "Selecione dois pontos no mapa para medir"}
            </p>
          </div>
        )}

        {!rotaComCoordenadas && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 justify-center px-3">
            <div
              role="status"
              className="pointer-events-auto max-w-md rounded-xl border border-border bg-card/95 p-3 text-center shadow-lg backdrop-blur"
            >
              <p className="text-sm font-semibold text-foreground">
                {carregandoCoordenadas
                  ? "Consultando coordenadas oficiais de ADEP e ADES…"
                  : erroCoordenadas
                    ? "Não foi possível resolver as coordenadas oficiais da rota."
                    : "Aguardando as coordenadas de origem e destino…"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                A linha só será traçada com coordenadas válidas do AISWEB/ROTAER; nenhuma posição é estimada.
              </p>
              {erroCoordenadas && aoRepetirConsultaCoordenadas && (
                <button
                  type="button"
                  onClick={aoRepetirConsultaCoordenadas}
                  className="pointer-events-auto mt-2 min-h-10 rounded-md border border-primary/40 px-3 text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  Tentar novamente
                </button>
              )}
            </div>
          </div>
        )}

        {erroBase && !erroMapa && (
          <p
            role="status"
            className="absolute left-3 top-24 max-w-[18rem] rounded-md bg-card/95 px-3 py-2 text-xs text-foreground"
          >
            Não foi possível carregar esta base do mapa. Selecione outra visualização.
          </p>
        )}

        {(meteoAtiva || radarAtivo || sateliteAtivo) && (
          <div className="pointer-events-auto absolute bottom-8 left-3 max-w-[min(22rem,75%)] rounded-md bg-card/95 px-2 py-1 text-[10px] font-medium text-card-foreground">
            {(radarAtivo || sateliteAtivo) && (
              <span>
                {radarAtivo ? "Radar de precipitação animado" : "Satélite infravermelho"} (RainViewer, ao vivo) · Sobreposição visual complementar.{" "}
              </span>
            )}
            {semQuadrosClima && (
              <span className="block text-destructive">
                Camada ao vivo indisponível no momento. Tente de novo em instantes.
              </span>
            )}
            {meteoAtiva && (
              <>
                {CAMADAS_METEOROLOGICAS.filter((c) => camadasMeteorologicas.has(c.id))
                  .map((c) => c.rotulo)
                  .join(" · ")}{" "}
                · Consulta complementar
                {consultaAiswebAtiva && (
                  <span className="block">
                    METAR/TAF AISWEB/DECEA por aeródromo, sem interpolação. Fonte: Departamento de Controle do Espaço Aéreo - DECEA.
                  </span>
                )}
                {carregandoAisweb && <span className="block">Atualizando observações AISWEB…</span>}
                {erroAisweb && (
                  <span role="status" className="block text-destructive">
                    Dados AISWEB indisponíveis para um ou mais aeródromos. Consulte o briefing oficial.
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {erroMapa && (
          <div className="absolute inset-0 grid place-items-center bg-card/95 p-6 text-center">
            <p className="max-w-sm text-sm text-muted-foreground">{erroMapa}</p>
          </div>
        )}
      </div>

      {medicao && (
        <section className="rounded-xl border border-border bg-card p-3" aria-label="Resultado da régua">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                Medição da régua
              </p>
              <p className="font-mono text-sm font-bold text-primary">
                {formatarNumero(medicao.nm)} NM
              </p>
            </div>
            <button
              type="button"
              aria-expanded={!painelMedicaoRecolhido}
              onClick={() => setPainelMedicaoRecolhido((atual) => !atual)}
              className="min-h-10 rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-accent"
            >
              {painelMedicaoRecolhido ? "Mostrar medidas" : "Recolher medidas"}
            </button>
          </header>
          {!painelMedicaoRecolhido && (
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
              <Medida rotulo="Em km" valor={`${formatarNumero(medicao.km)} km`} />
              <Medida rotulo="Proa verdadeira" valor={formatarProa(medicao.proa)} />
              <Medida rotulo="Tempo estimado" valor={minutosParaHoraMinuto(medicao.minutos)} />
              <Medida
                rotulo="Ponto A · lat, long"
                valor={`${formatarNumero(medidas[0]!.lat, 4)}, ${formatarNumero(medidas[0]!.lon, 4)}`}
              />
              <Medida
                rotulo="Ponto B · lat, long"
                valor={`${formatarNumero(medidas[1]!.lat, 4)}, ${formatarNumero(medidas[1]!.lon, 4)}`}
              />
              <Medida rotulo="Δ Lat" valor={`${formatarNumero(medicao.dLat, 3)}°`} />
              <Medida rotulo="Δ Long" valor={`${formatarNumero(medicao.dLon, 3)}°`} />
            </div>
          )}
        </section>
      )}

      <Dialog open={windyAberto} onOpenChange={setWindyAberto}>
        {windyAberto && (
          <DialogContent className="!fixed !inset-0 !m-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-0 !bg-background !p-0 !flex flex-col gap-2 overflow-hidden">
            <DialogHeader className="shrink-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-12 text-left sm:text-left">
              <DialogTitle>Mapa meteorológico Windy</DialogTitle>
              <DialogDescription>
                Visualização em tela cheia centrada na rota. O Windy é um iframe independente; a linha e a régua MapLibre não são sobrepostas a este mapa. Feche para voltar à rota.
              </DialogDescription>
            </DialogHeader>
            <div
              className="flex shrink-0 flex-wrap gap-2 px-3"
              role="group"
              aria-label="Camadas meteorológicas Windy"
            >
              {CAMADAS_WINDY.map((camada) => (
                <button
                  key={camada.id}
                  type="button"
                  aria-pressed={camadaWindy === camada.id}
                  onClick={() => setCamadaWindy(camada.id)}
                  className={`min-h-10 rounded-md px-3 text-xs font-semibold ${
                    camadaWindy === camada.id
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {camada.rotulo}
                </button>
              ))}
            </div>
            <iframe
              key={urlWindy}
              src={urlWindy}
              title="Mapa meteorológico Windy da rota"
              allowFullScreen
              loading="eager"
              className="min-h-0 flex-1 border-0"
            />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function Medida({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="truncate font-mono text-sm font-semibold text-foreground">{valor}</p>
    </div>
  );
}