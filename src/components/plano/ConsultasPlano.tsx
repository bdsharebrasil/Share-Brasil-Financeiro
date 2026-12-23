import { TrechosDoVoo } from "./TrechosDoVoo";
import { useState } from "react";
import { Route, MapPin } from "lucide-react";
import type { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import { codigoAerodromoValido } from "@/lib/plano-voo";
import { TituloPlano } from "./Secao";
import { Aviso } from "./AvisoPlano";
import { PlanoVooMap } from "@/components/plano/PlanoVooMap";
import { PainelAerodromos } from "@/components/plano/PainelAerodromos";
import { TabelaSegmentos } from "@/components/plano/TabelaSegmentos";
import { CalculoCombustivel, ParametrosNavegacao } from "@/components/plano/CartoesPlano";

export function CriarRotas({ plano, aoAbrirAerodromo }: { plano: ReturnType<typeof usePlanoVoo>; aoAbrirAerodromo: (icao: string) => void }) {
  const [validacao, setValidacao] = useState("");

  const consultar = () => {
    const adep = plano.formulario.adep.trim().toUpperCase();
    const ades = plano.formulario.ades.trim().toUpperCase();
    if (!codigoAerodromoValido(adep) || !codigoAerodromoValido(ades) || adep === ades) {
      setValidacao("Informe dois códigos ICAO válidos e diferentes para ADEP e ADES.");
      return;
    }
    setValidacao("");
    plano.consultarRotaAisweb();
  };

  const sugerida = plano.rotaAisweb?.routes[0];

  return (
    <div className="grid min-w-0 gap-4">
      <TrechosDoVoo pernas={plano.pernas} selecionada={plano.pernaSelecionadaId} aoSelecionar={plano.selecionarPerna} />
      <PlanoVooMap
        pontos={plano.pontos}
        tasKt={plano.velocidadeKt || undefined}
        consumoLh={plano.consumoHora || undefined}
        carregandoCoordenadas={plano.carregandoCoordenadas || plano.consultandoRota}
        erroCoordenadas={plano.erroCoordenadas}
        aoRepetirConsultaCoordenadas={plano.tentarCoordenadas}
        aoSelecionarAerodromo={aoAbrirAerodromo}
      />

      <div className="plano-rotas">
        <div className="plano-rotas-principal">
          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
            <header className="plano-faixa-cabecalho plano-faixa-interna">
              <TituloPlano titulo="Detalhamento dos trechos da rota" descricao="O EET calculado é aplicado automaticamente ao formulário" icone={Route} />
            </header>
            <TabelaSegmentos segmentos={plano.segmentos} gsKt={plano.velocidadeKt ? plano.velocidadeSolo : 0} consumoHora={plano.consumoHora} />
          </section>
          {(validacao || plano.erro) && <Aviso erro>{validacao || plano.erro}</Aviso>}
          {plano.rotaAisweb?.warning && <Aviso>{plano.rotaAisweb.warning}</Aviso>}
          {plano.rotaAisweb?.rota_direta && (
            <p className="text-xs text-muted-foreground">O formulário ICAO permite montar o rascunho DCT deste trecho.</p>
          )}
          {sugerida && (
            <div className="rounded-xl border border-primary/25 bg-primary/[.06] p-3 text-sm">
              <p className="text-[10px] font-bold uppercase tracking-wide text-primary">Rota sugerida · {plano.rotaAisweb?.source}</p>
              <p className="mt-1 break-words font-mono text-xs">{sugerida.route}</p>
              {sugerida.remarks && <p className="mt-2 text-xs">{sugerida.remarks}</p>}
            </div>
          )}
        </div>
        <div className="plano-rotas-lateral">
          <ParametrosNavegacao plano={plano} aoConsultar={consultar} />
          <CalculoCombustivel plano={plano} />
        </div>
      </div>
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

  const lista = [...icaos, consultado].filter(codigoAerodromoValido);
  const ativo = lista.includes(plano.aerodromoAtivo) ? plano.aerodromoAtivo : lista[0];

  return (
    <section className="grid min-w-0 gap-3">
      <header className="plano-faixa-cabecalho plano-faixa-avulsa"><TituloPlano titulo="Informações do aeródromo" descricao="Ficha, pistas, frequências, meteorologia, NOTAM e cartas do AISWEB/DECEA" icone={MapPin} /></header>
      <form onSubmit={buscar} className="flex gap-2">
        <input value={icao} onChange={(event) => setIcao(event.target.value.toUpperCase())} maxLength={4} placeholder="Código ICAO · ex.: SBGR" aria-label="Código ICAO do aeródromo" className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 font-mono text-xs tracking-widest text-foreground" />
        <button type="submit" className="h-11 rounded-md bg-primary px-3 text-xs font-bold text-primary-foreground">Consultar</button>
      </form>
      {erro && <Aviso erro>{erro}</Aviso>}
      {ativo && (
        <div className="flex flex-wrap items-center gap-2">
          {([["adep", "ADEP"], ["ades", "ADES"], ["alternado1", "ALTN 1"]] as const).map(([campo, rotulo]) => (
            <button key={campo} type="button" onClick={() => plano.atualizar(campo, ativo)} className="rounded-lg border border-border bg-card px-3 py-2 text-[11px] font-semibold text-foreground hover:border-primary/60">
              {plano.formulario[campo] === ativo ? `${ativo} é o ${rotulo}` : `Definir ${ativo} como ${rotulo}`}
            </button>
          ))}
        </div>
      )}
      <PainelAerodromos icaos={[...icaos, consultado]} selecionado={plano.aerodromoAtivo} aoSelecionar={plano.setAerodromoAtivo} />
    </section>
  );
}
