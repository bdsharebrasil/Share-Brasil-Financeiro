import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapaLibre } from "maplibre-gl";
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
import { formatarObservacaoMeteo, type CamadaMeteoObservada } from "@/lib/meteo-mapa";
import { provedorContingencia, type EstiloMapa } from "./provedor";
import type { PontoRota } from "@/lib/tipos";
import { CardExpand } from "@/components/ui/card-expand/Component";
import { Checkbox } from "@/components/ui/checkbox";

type CamadaMeteorologica = CamadaMeteoObservada;

const CAMADAS_METEOROLOGICAS: { id: CamadaMeteorologica; rotulo: string }[] = [
  { id: "temperatura", rotulo: "Temperatura" },
  { id: "nuvens", rotulo: "Nuvens" },
  { id: "vento", rotulo: "Vento" },
  { id: "chuva", rotulo: "Chuva" },
  { id: "pressao", rotulo: "Pressão" },
  { id: "visibilidade", rotulo: "Visibilidade" },
];

const ESTILOS: { id: EstiloMapa; rotulo: string }[] = [
  { id: "padrao", rotulo: "Terrestre" },
  { id: "terreno", rotulo: "Terreno" },
  { id: "satelite", rotulo: "Satélite" },
  { id: "aeronautico", rotulo: "Alta (ENRC-H)" },
  { id: "baixa", rotulo: "Baixa (ENRC-L)" },
];

interface Props {
  pontos: PontoRota[];
  velocidadeKt: number;
  icaos?: string[];
  /** Classe de altura do mapa (permite mapa maior na consulta rápida). */
  altura?: string;
  /** Quando informado, exibe o botão de incluir pontos clicando no mapa. */
  aoAdicionarPonto?: (coordenada: Coordenada) => void;
}

export default function MapaRota({ pontos, velocidadeKt, altura, aoAdicionarPonto, icaos = [] }: Props) {
  const [modoPonto, setModoPonto] = useState(false);
  const container = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const marcadores = useRef<maplibregl.Marker[]>([]);
  const [estilo, setEstilo] = useState<EstiloMapa>("padrao");
  const [reguaAtiva, setReguaAtiva] = useState(false);
  const [camadasMeteorologicas, setCamadasMeteorologicas] = useState<Set<CamadaMeteorologica>>(() => new Set());
  const meteoAtiva = camadasMeteorologicas.size > 0;
  const [observacoesAisweb, setObservacoesAisweb] = useState<Record<string, WeatherResponse | null>>({});
  const [carregandoAisweb, setCarregandoAisweb] = useState(false);
  const [erroAisweb, setErroAisweb] = useState(false);
  const [medidas, setMedidas] = useState<Coordenada[]>([]);
  const [revisaoEstilo, setRevisaoEstilo] = useState(0);
  const [erroBase, setErroBase] = useState(false);
  const [erroCarta, setErroCarta] = useState(false);
  const estiloPronto = useRef(false);
  const enquadramento = useRef("");
  const estiloAplicado = useRef(`${provedorContingencia.id}:padrao`);
  const acoes = useRef({ reguaAtiva, modoPonto, aoAdicionarPonto });
  acoes.current = { reguaAtiva, modoPonto, aoAdicionarPonto };
  const chaveIcaosSolicitados = icaos.map(icao => icao.trim().toUpperCase()).join("|");
  const codigosIcao = useMemo(() => {
    const solicitados = new Set(chaveIcaosSolicitados.split("|").filter(Boolean));
    return [...new Set(pontos
      .map(ponto => ponto.nome.trim().toUpperCase())
      .filter(icao => solicitados.has(icao)))];
  }, [chaveIcaosSolicitados, pontos]);
  const camadaDisponivel = codigosIcao.length > 0;
  const consultaAiswebAtiva = meteoAtiva && codigosIcao.length > 0;
  const medir = (ponto: Coordenada) => {
    if (acoes.current.modoPonto && acoes.current.aoAdicionarPonto) acoes.current.aoAdicionarPonto(ponto);
    else if (acoes.current.reguaAtiva) setMedidas(atuais => atuais.length >= 2 ? [ponto] : [...atuais, ponto]);
  };
  const [erroMapa, setErroMapa] = useState<string | null>(null);
  const provedor = useMemo(() => provedorContingencia, []);
  const estiloRef = useRef(estilo);
  estiloRef.current = estilo;
  const classeAltura = altura ?? "h-[360px] min-h-[280px] sm:h-[390px]";
  // Criação do mapa (uma única vez; o estilo é trocado sem recriar o mapa)
  useEffect(() => {
    const alvo = container.current;
    if (!alvo || mapa.current) return;
    let instancia: MapaLibre;
    try {
      instancia = new maplibregl.Map({
        container: alvo,
        style: provedorContingencia.estilo(estiloRef.current),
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
    instancia.on("style.load", () => {
      estiloPronto.current = true;
      setRevisaoEstilo(atual => atual + 1);
    });
    instancia.on("sourcedata", evento => {
      if (evento.sourceDataType !== "content") return;
      if (evento.sourceId === "carta") setErroCarta(false);
      if (evento.sourceId === "base" || evento.sourceId === "imagem") setErroBase(false);
    });
    instancia.on("error", (evento: { sourceId?: string; error?: { name?: string; message?: string; status?: number } }) => {
      if (evento.error?.name === "AbortError") return;
      if (evento.sourceId === "carta") { setErroCarta(true); return; }
      if (evento.sourceId === "base" || evento.sourceId === "imagem" || evento.sourceId === "rotulos") setErroBase(true);
    });
    mapa.current = instancia;

    // Garante o tamanho correto quando o cartão termina de abrir
    const observador = new ResizeObserver(() => instancia.resize());
    observador.observe(alvo);

    return () => {
      observador.disconnect();
      marcadores.current.forEach(m => m.remove());
      marcadores.current = [];
      estiloPronto.current = false;
      enquadramento.current = "";
      instancia.remove();
      mapa.current = null;
    };
  }, []);

  // Troca de estilo / provedor
  useEffect(() => {
    if (!mapa.current) return;
    const chave = `${provedor.id}:${estilo}`;
    if (estiloAplicado.current === chave) return;
    estiloAplicado.current = chave;
    estiloPronto.current = false;
    setErroBase(false);
    setErroCarta(false);
    mapa.current.setStyle(provedor.estilo(estilo), { diff: false });
  }, [estilo, provedor]);

  useEffect(() => {
    if (!consultaAiswebAtiva) {
      setCarregandoAisweb(false);
      return;
    }
    let vivo = true;
    const consultar = async () => {
      setCarregandoAisweb(true);
      setErroAisweb(false);
      const resultados = await Promise.all(codigosIcao.map(async icao => {
        try { return [icao, await buscarClima(icao)] as const; }
        catch { return [icao, null] as const; }
      }));
      if (!vivo) return;
      setObservacoesAisweb(Object.fromEntries(resultados));
      setErroAisweb(resultados.some(([, observacao]) => !observacao));
      setCarregandoAisweb(false);
    };
    void consultar();
    const intervalo = window.setInterval(() => void consultar(), 5 * 60 * 1000);
    return () => { vivo = false; window.clearInterval(intervalo); };
  }, [consultaAiswebAtiva, codigosIcao]);

  // Rota, pontos, camadas e medições
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia) return;

    const desenhar = () => {
      if (!estiloPronto.current) return;
      marcadores.current.forEach((m) => m.remove());
      marcadores.current = [];

      const pontosRota = pontos.filter((ponto) => ponto.tipo !== "alternado");
      const linha: [number, number][] = [];
      for (let i = 0; i < pontosRota.length - 1; i += 1) {
        const a = pontosRota[i]!;
        const b = pontosRota[i + 1]!;
        linha.push(...arcoCirculoMaximo(a, b, 48));
      }

      const geojsonRota = {
        type: "FeatureCollection" as const,
        features: linha.length
          ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: linha } }]
          : [],
      };

      const fonteRota = instancia.getSource("rota") as maplibregl.GeoJSONSource | undefined;
      if (fonteRota) fonteRota.setData(geojsonRota);
      else {
        instancia.addSource("rota", { type: "geojson", data: geojsonRota });
        instancia.addLayer({
          id: "rota-linha",
          type: "line",
          source: "rota",
          paint: { "line-color": "#17c3a2", "line-width": 4, "line-opacity": 1, "line-dasharray": [2, 1.5] },
          layout: { "line-cap": "round", "line-join": "round" },
        });
      }

      const coordenadasRegua = medidas.length === 2
        ? arcoCirculoMaximo(medidas[0]!, medidas[1]!, 48)
        : [];
      const distanciaRegua = medidas.length === 2 ? distanciaNM(medidas[0]!, medidas[1]!) : null;
      const geojsonRegua = {
        type: "FeatureCollection" as const,
        features:
          medidas.length === 2
            ? [
                {
                  type: "Feature" as const,
                  properties: {},
                  geometry: {
                    type: "LineString" as const,
                    coordinates: coordenadasRegua,
                  },
                },
              ]
            : [],
      };
      const fonteRegua = instancia.getSource("regua") as maplibregl.GeoJSONSource | undefined;
      if (fonteRegua) fonteRegua.setData(geojsonRegua);
      else {
        instancia.addSource("regua", { type: "geojson", data: geojsonRegua });
        instancia.addLayer({
          id: "regua-linha",
          type: "line",
          source: "regua",
          paint: { "line-color": "#f5a524", "line-width": 2.5, "line-dasharray": [2, 1.5] },
        });
      }

      pontos.forEach((ponto) => {
        const el = document.createElement("div");
        el.className = `marcador marcador--${ponto.tipo}`;
        el.textContent = ponto.nome;
        el.style.pointerEvents = "auto";
        el.addEventListener("click", event => { if (acoes.current.reguaAtiva || acoes.current.modoPonto) { event.stopPropagation(); medir(ponto); } });
        const marcador = new maplibregl.Marker({ element: el })
          .setLngLat([ponto.lon, ponto.lat])
          .addTo(instancia);
        marcadores.current.push(marcador);
      });

      medidas.forEach((ponto) => {
        const el = document.createElement("div");
        el.className = "marcador marcador--regua";
        el.textContent = medidas.indexOf(ponto) === 0 ? "A" : "B";
        el.style.pointerEvents = "none";
        marcadores.current.push(
          new maplibregl.Marker({ element: el }).setLngLat([ponto.lon, ponto.lat]).addTo(instancia),
        );
      });

      if (distanciaRegua !== null && coordenadasRegua.length) {
        const rotulo = document.createElement("div");
        rotulo.className = "marcador marcador--regua-distancia";
        rotulo.textContent = `${formatarNumero(distanciaRegua)} NM`;
        rotulo.setAttribute("aria-label", `Distância da régua: ${formatarNumero(distanciaRegua)} milhas náuticas`);
        rotulo.style.pointerEvents = "none";
        const meio = coordenadasRegua[Math.floor(coordenadasRegua.length / 2)]!;
        marcadores.current.push(new maplibregl.Marker({ element: rotulo }).setLngLat(meio).addTo(instancia));
      }

      if (consultaAiswebAtiva) {
        const camadasObservadas = CAMADAS_METEOROLOGICAS.filter(camada => camadasMeteorologicas.has(camada.id));
        codigosIcao.forEach(icao => {
          const ponto = pontos.find(item => item.nome.trim().toUpperCase() === icao);
          const observacao = observacoesAisweb[icao];
          if (!ponto || !observacao) return;
          const valores = camadasObservadas
            .map(camada => formatarObservacaoMeteo(camada.id, observacao))
            .filter((valor): valor is string => Boolean(valor));
          if (!valores.length) return;
          const el = document.createElement("div");
          el.className = "marcador marcador--meteo";
          el.textContent = `${icao} · ${valores.join(" · ")}`;
          el.title = [
            `${icao} · ${observacao.source || "AISWEB/DECEA"}`,
            observacao.observed_at ? `Horário do relatório (UTC): ${observacao.observed_at}` : "",
            observacao.metar ? `METAR ${observacao.metar}` : "METAR indisponível",
            observacao.taf ? `TAF ${observacao.taf}` : "TAF indisponível",
          ].filter(Boolean).join("\n");
          el.setAttribute("aria-label", `${icao}: ${valores.join(", ")}. Fonte: Departamento de Controle do Espaço Aéreo - DECEA`);
          el.style.pointerEvents = "auto";
          marcadores.current.push(new maplibregl.Marker({ element: el, offset: [0, -26] }).setLngLat([ponto.lon, ponto.lat]).addTo(instancia));
        });
      }

    };
    desenhar();
  }, [pontos, medidas, revisaoEstilo, camadasMeteorologicas, consultaAiswebAtiva, codigosIcao, observacoesAisweb]);

  // A câmera acompanha mudanças da rota, nunca cliques da régua ou troca de estilo.
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || !estiloPronto.current) return;
    const cartaAerea = estilo === "aeronautico" || estilo === "baixa";
    const chave = pontos.map(p => `${p.nome}:${p.lat}:${p.lon}`).join("|");
    if (enquadramento.current === chave) return;
    enquadramento.current = chave;
    if (pontos.length >= 2) {
      const limites = new maplibregl.LngLatBounds();
      pontos.forEach(p => limites.extend([p.lon, p.lat]));
      instancia.fitBounds(limites, { padding: 70, maxZoom: cartaAerea ? 6 : 8, duration: 600 });
    } else if (pontos.length === 1) instancia.easeTo({ center: [pontos[0]!.lon, pontos[0]!.lat], zoom: cartaAerea ? 6 : 9 });
  }, [pontos, revisaoEstilo, estilo]);

  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || (estilo !== "aeronautico" && estilo !== "baixa")) return;
    if (instancia.getZoom() > 6) instancia.easeTo({ zoom: 6, duration: 450 });
  }, [estilo, revisaoEstilo]);

  // Régua de navegação
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia) return;
    const aoClicar = (evento: maplibregl.MapMouseEvent) => {
      const ponto = { lat: evento.lngLat.lat, lon: evento.lngLat.lng };
      medir(ponto);
    };
    instancia.on("click", aoClicar);
    if (reguaAtiva || modoPonto) instancia.doubleClickZoom.disable();
    else instancia.doubleClickZoom.enable();
    instancia.getCanvas().style.cursor = reguaAtiva || modoPonto ? "crosshair" : "";
    return () => {
      instancia.off("click", aoClicar);
    };
  }, [reguaAtiva, modoPonto, aoAdicionarPonto]);

  const medicao =
    medidas.length === 2
      ? (() => {
          const nm = distanciaNM(medidas[0]!, medidas[1]!);
          return {
            nm,
            km: distanciaKm(medidas[0]!, medidas[1]!),
            proa: proaVerdadeira(medidas[0]!, medidas[1]!),
            minutos: tempoMinutos(nm, velocidadeKt),
            dLat: medidas[1]!.lat - medidas[0]!.lat,
            dLon: medidas[1]!.lon - medidas[0]!.lon,
          };
        })()
      : null;

  return (
    <div className={`plano-mapa relative w-full overflow-hidden rounded-xl border border-border ${classeAltura}`}>
      <div data-superficie-mapa ref={container} className="h-full w-full" />

      <div data-ferramentas-mapa className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-2 sm:p-3">
        <div className="pointer-events-auto flex flex-wrap gap-1 rounded-lg bg-card/90 p-1 backdrop-blur">
          {ESTILOS.map((item) => (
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

        <div className="pointer-events-auto flex gap-1 rounded-lg bg-card/90 p-1 backdrop-blur">
          {aoAdicionarPonto && (
            <button
              type="button"
              onClick={() => {
                setModoPonto((v) => !v);
                setReguaAtiva(false);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                modoPonto ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
              }`}
            >
              Incluir ponto
            </button>
          )}
          <CardExpand
            label="Camadas meteorológicas"
            className="w-[100px] grid-cols-1 gap-0"
            items={[{
              id: "meteorologia",
              title: "Meteorologia",
              summary: <span className={`block text-[10px] ${meteoAtiva ? "text-primary" : "text-muted-foreground"}`}>{meteoAtiva ? `${camadasMeteorologicas.size} camada(s)` : "Desativada"}</span>,
              description: "Todas as camadas mostram somente observações METAR AISWEB nos aeródromos da rota, sem interpolação ou cobertura contínua. Não substituem o briefing meteorológico aeronáutico.",
              detail: (
                <div className="grid gap-2 sm:grid-cols-2">
                  {CAMADAS_METEOROLOGICAS.map((camada) => (
                    <label key={camada.id} className="flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground">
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
                      <span>{camada.rotulo}<small className="block text-muted-foreground">{camadaDisponivel ? "METAR AISWEB · por aeródromo" : "Sem aeródromo com coordenadas na rota"}</small></span>
                    </label>
                  ))}
                </div>
              ),
            }]}
          />
          <button
            type="button"
            aria-pressed={reguaAtiva}
            onClick={() => {
              setReguaAtiva((v) => !v);
              setModoPonto(false);
            }}
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              reguaAtiva ? "bg-warning text-warning-foreground" : "text-muted-foreground hover:bg-accent"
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
            {medidas.length ? "Selecione o segundo ponto para medir" : "Selecione dois pontos no mapa para medir"}
          </p>
        </div>
      )}

      {medicao && (
        <div className="absolute bottom-3 left-3 right-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-border bg-card/95 p-3 text-sm backdrop-blur sm:right-auto sm:w-72">
          <Medida rotulo="Distância" valor={`${formatarNumero(medicao.nm)} NM`} />
          <Medida rotulo="Em km" valor={`${formatarNumero(medicao.km)} km`} />
          <Medida rotulo="Proa verdadeira" valor={formatarProa(medicao.proa)} />
          <Medida rotulo="Tempo estimado" valor={minutosParaHoraMinuto(medicao.minutos)} />
          <Medida rotulo="Ponto A · lat, long" valor={`${formatarNumero(medidas[0]!.lat, 4)}, ${formatarNumero(medidas[0]!.lon, 4)}`} />
          <Medida rotulo="Ponto B · lat, long" valor={`${formatarNumero(medidas[1]!.lat, 4)}, ${formatarNumero(medidas[1]!.lon, 4)}`} />
          <Medida rotulo="Δ Lat" valor={`${formatarNumero(medicao.dLat, 3)}°`} />
          <Medida rotulo="Δ Long" valor={`${formatarNumero(medicao.dLon, 3)}°`} />
        </div>
      )}

      {erroCarta && (
        <p role="status" className="absolute left-3 top-24 max-w-[20rem] rounded-md bg-card/95 px-3 py-2 text-xs text-foreground">Não foi possível carregar a carta {estilo === "baixa" ? "ENRC-L" : "ENRC-H"}. Consulte a carta vigente no <a className="underline" href="https://geoaisweb.decea.mil.br/" target="_blank" rel="noopener noreferrer">GeoAISWEB</a>.</p>
      )}
      {erroBase && !erroMapa && (
        <p role="status" className="absolute left-3 top-24 max-w-[18rem] rounded-md bg-card/95 px-3 py-2 text-xs text-foreground">
          Não foi possível carregar esta base do mapa. Selecione outra visualização.
        </p>
      )}

      {meteoAtiva && (
        <div className="pointer-events-auto absolute bottom-8 left-3 max-w-[min(22rem,75%)] rounded-md bg-card/95 px-2 py-1 text-[10px] font-medium text-card-foreground">
          {CAMADAS_METEOROLOGICAS.filter(c => camadasMeteorologicas.has(c.id)).map(c => c.rotulo).join(" · ")} · Consulta complementar
          {consultaAiswebAtiva && <span className="block">METAR/TAF AISWEB/DECEA por aeródromo, sem interpolação. Fonte: Departamento de Controle do Espaço Aéreo - DECEA.</span>}
          {carregandoAisweb && <span className="block">Atualizando observações AISWEB…</span>}
          {erroAisweb && <span role="status" className="block text-destructive">Dados AISWEB indisponíveis para um ou mais aeródromos. Consulte o briefing oficial.</span>}
        </div>
      )}

      {erroMapa && (
        <div className="absolute inset-0 grid place-items-center bg-card/95 p-6 text-center">
          <p className="max-w-sm text-sm text-muted-foreground">{erroMapa}</p>
        </div>
      )}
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
