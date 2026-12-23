import { TituloPlano } from "./Secao";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { codigoAerodromoValido } from "@/lib/plano-voo";
import { criarUrlMapaWindy } from "@/lib/windy-embed";
import { useState } from "react";
import { CloudSun, Map, MapPin, Wind, CalendarDays, type LucideIcon } from "lucide-react";

import { buscarClima, buscarRotaer, type AirportDetail, type WeatherResponse } from "@/lib/flightplan-api";
import { AirplaneLoader as LoaderCircle } from "@/components/ui/airplane-loader";

type Camada = "temp" | "clouds" | "wind" | "rain" | "pressure" | "visibility";
const CAMADAS: { id: Camada; nome: string }[] = [
  { id: "temp", nome: "Temperatura" },
  { id: "clouds", nome: "Nuvens" },
  { id: "wind", nome: "Vento" },
  { id: "rain", nome: "Chuva" },
  { id: "pressure", nome: "Pressão" },
  { id: "visibility", nome: "Visibilidade" },
];

export default function ConsultaMeteorologia({ icaos = [] }: { icaos?: string[] }) {
  const [icao, setIcao] = useState("");
  const [dados, setDados] = useState<{ icao: string; met: WeatherResponse; aeroporto: AirportDetail } | null>(null);
  const [camada, setCamada] = useState<Camada>("temp");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function consultar(valor: string) {
    const codigo = valor.trim().toUpperCase();
    if (!codigoAerodromoValido(codigo)) {
      setErro("Informe um código de aeródromo com quatro letras ou números, por exemplo SN9T.");
      setDados(null);
      return;
    }

    setCarregando(true);
    setErro("");
    try {
      const [met, ficha] = await Promise.all([buscarClima(codigo), buscarRotaer(codigo)]);
      setDados({ icao: codigo, met, aeroporto: ficha.airport });
    } catch (error) {
      setDados(null);
      setErro(userFacingMessage(error, "Não foi possível consultar a meteorologia do aeródromo."));
    } finally {
      setCarregando(false);
    }
  }

  const coordenadas = dados?.aeroporto.coordinates;
  const mapaUrl = dados && coordenadas
    ? criarUrlMapaWindy({ lat: coordenadas.lat, lon: coordenadas.lng, overlay: camada })
    : "";

  return (
    <section className="space-y-4">
      <header className="plano-faixa-cabecalho plano-faixa-avulsa"><TituloPlano titulo="Meteorologia do aeródromo" descricao="Consulte METAR, TAF e camadas meteorológicas" icone={CloudSun} /></header>
      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <form onSubmit={(event) => { event.preventDefault(); void consultar(icao); }} className="flex flex-wrap items-center gap-2">
          <input value={icao} onChange={(event) => setIcao(event.target.value.toUpperCase())} maxLength={4} placeholder="Código ICAO · ex.: SBGR" aria-label="Código ICAO para meteorologia" className="h-11 min-w-[9rem] max-w-xs flex-1 rounded-lg border border-input bg-background px-3 font-mono text-sm tracking-widest text-foreground" />
          <button type="submit" disabled={carregando} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-50">
            {carregando ? <LoaderCircle size={15} className="animate-spin" /> : <CloudSun size={15} />} Consultar
          </button>
          {icaos.map((codigo) => (
            <button key={codigo} type="button" disabled={carregando} aria-pressed={dados?.icao === codigo} onClick={() => { setIcao(codigo); void consultar(codigo); }}
              className={`rounded-lg border px-3 py-2 font-mono text-xs font-semibold ${dados?.icao === codigo ? "border-primary/60 bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {codigo}
            </button>
          ))}
        </form>
        <p className="text-[11px] text-muted-foreground">Confirme sempre METAR, TAF e SIGMET oficiais na REDEMET/AISWEB antes da decolagem.</p>
      </div>
      {erro && <TransientNotice status="error"><p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{erro}</p></TransientNotice>}

      {dados && (
        <div className="space-y-4">
          <header className="plano-faixa-cabecalho plano-faixa-avulsa"><TituloPlano nivel="h3" titulo={`${dados.icao} · ${dados.aeroporto.name || dados.icao}`} descricao={[dados.met.source || "AISWEB/DECEA", [dados.aeroporto.city, dados.aeroporto.state].filter(Boolean).join(" / "), dados.met.observed_at ? `Observado ${dados.met.observed_at}` : ""].filter(Boolean).join(" · ")} icone={MapPin} /></header>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Resumo rotulo="Temperatura" valor={dados.met.temperature_c == null ? "—" : `${dados.met.temperature_c} °C`} />
            <Resumo rotulo="Ponto de orvalho" valor={dados.met.dew_point_c == null ? "—" : `${dados.met.dew_point_c} °C`} />
            <Resumo rotulo="Vento" valor={dados.met.wind?.speed_kt == null ? "—" : `${dados.met.wind.variable ? "Variável" : `${dados.met.wind.direction_deg ?? "—"}°`} · ${dados.met.wind.speed_kt} kt${dados.met.wind.gust_kt ? ` G${dados.met.wind.gust_kt}` : ""}`} />
            <Resumo rotulo="QNH" valor={dados.met.qnh_hpa == null ? "—" : `${dados.met.qnh_hpa} hPa`} />
          </div>

          <div className="grid gap-3">
            <Bloco titulo={`METAR · ${dados.met.source || "AISWEB/DECEA"}`} descricao="Observação meteorológica" icone={Wind}>{dados.met.metar || "METAR indisponível."}</Bloco>
            <Bloco titulo={`TAF · ${dados.met.source || "AISWEB/DECEA"}`} descricao="Previsão do aeródromo" icone={CalendarDays}>{dados.met.taf || "TAF indisponível."}</Bloco>
          </div>

          <section className="space-y-3">
            <header className="plano-faixa-cabecalho plano-faixa-avulsa"><TituloPlano nivel="h3" titulo="Mapa meteorológico" descricao="Camadas de visualização do Windy; confirme os dados nas fontes oficiais" icone={Map} /></header>
            <div className="flex flex-wrap gap-2">
              {CAMADAS.map((item) => (
                <button key={item.id} type="button" aria-pressed={camada === item.id} onClick={() => setCamada(item.id)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${camada === item.id ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground hover:text-foreground"}`}>
                  {item.nome}
                </button>
              ))}
            </div>
            {mapaUrl ? (
              <iframe key={mapaUrl} src={mapaUrl} title={`Mapa meteorológico de ${dados.icao}`} loading="lazy" className="h-[clamp(18rem,55dvh,32rem)] w-full rounded-xl border border-border" />
            ) : (
              <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">O AISWEB não retornou coordenadas para este aeródromo; não foi possível posicionar o mapa.</p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return <div className="rounded-xl border border-border bg-card p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{rotulo}</p><p className="mt-1 font-mono text-sm font-semibold text-primary">{valor}</p></div>;
}

function Bloco({ titulo, descricao, icone, children }: { titulo: string; descricao: string; icone: LucideIcon; children: React.ReactNode }) {
  return <section className="rounded-xl border border-border bg-card"><header className="plano-faixa-cabecalho plano-faixa-interna"><TituloPlano nivel="h3" titulo={titulo} descricao={descricao} icone={icone} /></header><p className="p-4 break-words whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">{children}</p></section>;
}
