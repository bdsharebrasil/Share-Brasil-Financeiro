import { TrechosDoVoo } from "./TrechosDoVoo";
import { useState } from "react";
import { Route, Map, Calculator, Radio, MapPin } from "lucide-react";
import type { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import { codigoAerodromoValido } from "@/lib/plano-voo";
import { Secao, TituloPlano } from "./Secao";
import { Aviso } from "./AvisoPlano";
import MapaRota from "@/components/plano/MapaRota";
import { PainelAerodromos } from "@/components/plano/PainelAerodromos";
import { TabelaSegmentos } from "@/components/plano/TabelaSegmentos";

export function CriarRotas({ plano, icaos }: { plano: ReturnType<typeof usePlanoVoo>; icaos: string[] }) {
  const origem = plano.formulario.adep;
  const destino = plano.formulario.ades;
  const origemValida = codigoAerodromoValido(origem);
  const destinoValido = codigoAerodromoValido(destino);
  const rotaValida = origemValida && destinoValido && origem.trim().toUpperCase() !== destino.trim().toUpperCase();
  const [validacao, setValidacao] = useState("");

  const consultar = (event: React.FormEvent) => {
    event.preventDefault();
    const adep = origem.trim().toUpperCase();
    const ades = destino.trim().toUpperCase();
    if (!codigoAerodromoValido(adep) || !codigoAerodromoValido(ades) || adep === ades) {
      setValidacao("Informe dois códigos ICAO válidos e diferentes para os pontos A e B.");
      return;
    }
    setValidacao("");
    plano.atualizar("adep", adep);
    plano.atualizar("ades", ades);
    plano.consultarRotaAisweb();
  };

  return (
    <div className="grid min-w-0 gap-3">
      <TrechosDoVoo pernas={plano.pernas} selecionada={plano.pernaSelecionadaId} aoSelecionar={plano.selecionarPerna} />
      <Secao titulo="Pontos A e B" descricao="Informe os códigos ICAO de origem e destino" icone={Route}>
        <form onSubmit={consultar} className="plano-rota-form">
          <label className="text-xs font-semibold text-muted-foreground">Ponto A · ADEP
            <input value={origem} onChange={(e) => plano.atualizar("adep", e.target.value.toUpperCase())} maxLength={4} placeholder="SBGR" className="mt-1 h-11 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs tracking-widest text-foreground" />
          </label>
          <Route className="plano-rota-icone h-5 w-5 text-primary" />
          <label className="text-xs font-semibold text-muted-foreground">Ponto B · ADES
            <input value={destino} onChange={(e) => plano.atualizar("ades", e.target.value.toUpperCase())} maxLength={4} placeholder="SBRJ" className="mt-1 h-11 w-full rounded-md border border-input bg-background px-2.5 font-mono text-xs tracking-widest text-foreground" />
          </label>
          <button type="submit" disabled={plano.consultandoRota} className="h-11 rounded-md bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-50">{plano.consultandoRota ? "Consultando..." : "Consultar rota"}</button>
        </form>
        {(validacao || plano.erro) && <Aviso erro>{validacao || plano.erro}</Aviso>}
        {plano.rotaAisweb?.warning && <Aviso>{plano.rotaAisweb.warning}</Aviso>}
        {plano.rotaAisweb?.rota_direta && (
          <p className="mt-2 text-xs text-muted-foreground">O formulário ICAO permite montar o rascunho DCT deste trecho.</p>
        )}
        {plano.rotaAisweb?.routes[0] && (
          <div className="mt-4 rounded-lg border border-primary/25 bg-primary/[.06] p-3 text-sm">
            <p className="text-[10px] font-bold uppercase tracking-wide text-primary">Rota sugerida · {plano.rotaAisweb.source}</p>
            <p className="mt-1 break-words font-mono text-xs">{plano.rotaAisweb.routes[0].route}</p>
            {plano.rotaAisweb.routes[0].remarks && <p className="mt-2 text-xs">{plano.rotaAisweb.routes[0].remarks}</p>}
          </div>
        )}
      </Secao>

      {plano.segmentos.length > 0 && (
        <div className="plano-metricas">
          <Metric label="Distância" value={`${plano.distanciaTotalNM.toFixed(1)} NM`} />
          <Metric label="Tempo estimado" value={`${Math.floor(plano.minutosVoo / 60).toString().padStart(2, "0")}:${Math.round(plano.minutosVoo % 60).toString().padStart(2, "0")}`} />
          <Metric label="Velocidade" value={plano.velocidadeKt ? `${plano.velocidadeKt} kt` : "—"} />
        </div>
      )}
      <Secao titulo="Mapa, régua e coordenadas" descricao="Visualize a rota, cartas, meteorologia e medições" icone={Map}>
        {rotaValida ? (
          <MapaRota
            altura="h-[clamp(24rem,62dvh,40rem)]"
            pontos={plano.pontos}
            velocidadeKt={plano.velocidadeKt}
            icaos={icaos}
            carregandoCoordenadas={plano.carregandoCoordenadas || plano.consultandoRota}
            erroCoordenadas={plano.erroCoordenadas}
            aoRepetirConsultaCoordenadas={plano.tentarCoordenadas}
          />
        ) : (
          <p className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">Informe códigos ICAO diferentes para ADEP e ADES para abrir o mapa da rota.</p>
        )}
      </Secao>
      {plano.segmentos.length > 0 && <Secao titulo="Cálculo do trecho" icone={Calculator} descricao="Distância, proa e tempo calculados a partir das coordenadas disponíveis"><TabelaSegmentos segmentos={plano.segmentos} /></Secao>}
      <Secao titulo="Informações AISWEB/DECEA da rota" descricao="Aeródromos, NOTAM, cartas e meteorologia" icone={Radio}>
        <PainelAerodromos icaos={icaos} selecionado={plano.aerodromoAtivo} aoSelecionar={plano.setAerodromoAtivo} />
      </Secao>
    </div>
  );
}

export function ConsultaAerodromo({ plano, icaos }: { plano: ReturnType<typeof usePlanoVoo>; icaos: string[] }) {
  const [icao, setIcao] = useState(plano.consultaAerodromo);
  const consultado = plano.consultaAerodromo;
  const [erro, setErro] = useState("");

  const buscar = (event: React.FormEvent) => {
    event.preventDefault();
    const codigo = icao.trim().toUpperCase();
    if (!codigoAerodromoValido(codigo)) {
      setErro("Informe um código de aeródromo com quatro letras ou números, por exemplo SN9T.");
      return;
    }
    setErro("");
    plano.setConsultaAerodromo(codigo);
    plano.setAerodromoAtivo(codigo);
  };

  return (
    <section className="grid min-w-0 gap-3">
      <header className="plano-faixa-cabecalho plano-faixa-avulsa"><TituloPlano titulo="Informações do aeródromo" descricao="Ficha, pistas, frequências, meteorologia, NOTAM e cartas do AISWEB/DECEA" icone={MapPin} /></header>
      <form onSubmit={buscar} className="flex gap-2">
        <input value={icao} onChange={(event) => setIcao(event.target.value.toUpperCase())} maxLength={4} placeholder="Código ICAO · ex.: SBGR" aria-label="Código ICAO do aeródromo" className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 font-mono text-xs tracking-widest text-foreground" />
        <button type="submit" className="h-11 rounded-md bg-primary px-3 text-xs font-bold text-primary-foreground">Consultar</button>
      </form>
      {erro && <Aviso erro>{erro}</Aviso>}
      <PainelAerodromos icaos={[...icaos, consultado]} selecionado={plano.aerodromoAtivo} aoSelecionar={plano.setAerodromoAtivo} />
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border bg-card px-3 py-1.5"><p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p><p className="font-mono text-base font-bold text-primary">{value}</p></div>;
}
