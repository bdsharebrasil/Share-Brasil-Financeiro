import { Plane, Radio, Navigation, Clock, FileText, Route, MapPin, ShieldCheck, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { montarRascunhoDct } from "@/lib/plano-voo";
import { Input as InputCalendario } from "@/components/ui/input";
import { Campo, TituloPlano } from "./Secao";
import type { FormularioIcao } from "@/lib/tipos";

export const classeEntrada =
  "min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-2.5 py-1 text-base md:text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary";

interface Props {
  formulario: FormularioIcao;
  avisoCruzeiro?: string;
  observacoesRota?: string;
  oferecerRotaDireta?: boolean;
  consultandoRota?: boolean;
  atualizar: <C extends keyof FormularioIcao>(campo: C, valor: FormularioIcao[C]) => void;
}

export function PlanoIcao({ formulario, atualizar, avisoCruzeiro, observacoesRota, consultandoRota, oferecerRotaDireta }: Props) {
  const texto = (campo: keyof FormularioIcao, placeholder = "", extra?: string) => (
    <input
      value={formulario[campo]}
      onChange={(e) => atualizar(campo, e.target.value.toUpperCase() as never)}
      placeholder={placeholder}
      className={`${classeEntrada} ${extra ?? ""}`}
    />
  );

  return (
    <div className="grid gap-3">
      <Bloco titulo="Item 7 — Identificação da aeronave" descricao="Matrícula ou identificação do voo" icone={Plane}>
        <Campo rotulo="Identificação / número do voo">{texto("identificacao", "SB123")}</Campo>
      </Bloco>

      <Bloco titulo="Item 8 — Regra e tipo de voo" descricao="Classificação operacional" icone={Route}>
        <Campo rotulo="Regra de voo">
          <select
            value={formulario.regraVoo}
            onChange={(e) => atualizar("regraVoo", e.target.value as FormularioIcao["regraVoo"])}
            className={classeEntrada}
          >
            <option value="I">I — IFR</option>
            <option value="V">V — VFR</option>
            <option value="Y">Y — IFR seguido de VFR</option>
            <option value="Z">Z — VFR seguido de IFR</option>
          </select>
        </Campo>
        <Campo rotulo="Tipo de voo">
          <select
            value={formulario.tipoVoo}
            onChange={(e) => atualizar("tipoVoo", e.target.value as FormularioIcao["tipoVoo"])}
            className={classeEntrada}
          >
            <option value="S">S — Regular</option>
            <option value="N">N — Não regular</option>
            <option value="G">G — Aviação geral</option>
            <option value="M">M — Militar</option>
            <option value="X">X — Outros</option>
          </select>
        </Campo>
      </Bloco>

      <Bloco titulo="Item 9 — Número, tipo e esteira" descricao="Quantidade, tipo ICAO e categoria de esteira" icone={Plane}>
        <Campo rotulo="Número de aeronaves">{texto("numeroAeronaves", "1")}</Campo>
        <Campo rotulo="Tipo da aeronave">{texto("tipoAeronave", "C56X")}</Campo>
        <Campo rotulo="Categoria de esteira">
          <select
            value={formulario.esteira}
            onChange={(e) => atualizar("esteira", e.target.value as FormularioIcao["esteira"])}
            className={classeEntrada}
          >
            <option value="">Selecione</option>
            <option value="L">L — Leve</option>
            <option value="M">M — Média</option>
            <option value="H">H — Pesada</option>
            <option value="J">J — Super</option>
          </select>
        </Campo>
      </Bloco>

      <Bloco titulo="Item 10 — Equipamento" descricao="Comunicação, navegação e vigilância" icone={Radio}>
        <Campo
          rotulo="Equipamento e capacidades"
          ajuda="Formato: equipamento de comunicação/navegação, barra, vigilância. Exemplo: SDFG/LB1. Preencha conforme o equipamento real da aeronave."
        >
          {texto("equipamento", "SDFG/LB1")}
        </Campo>
      </Bloco>

      <Bloco titulo="Item 13 — Partida" descricao="Aeródromo e horário estimado" icone={Clock}>
        <Campo rotulo="ADEP">{texto("adep", "SBMT")}</Campo>
        <Campo rotulo="Data do voo">
          <InputCalendario
            type="date"
            value={formulario.dataVoo}
            onChange={(e) => atualizar("dataVoo", e.target.value)}
            className={classeEntrada}
          />
        </Campo>
        <Campo rotulo="EOBT (UTC)" ajuda="Sempre em UTC, formato HH:MM.">
          <SeletorHorario valor={formulario.eobt} formato="HH:MM" aoMudar={valor => atualizar("eobt", valor)} />
        </Campo>
      </Bloco>

      <Bloco titulo="Item 15 — Cruzeiro" descricao="Velocidade, nível e rota" icone={Navigation}>
        <Campo rotulo="Velocidade">{texto("velocidade", "N0250")}</Campo>
        <Campo rotulo="Nível">{texto("nivel", "F250")}</Campo>
        <Campo rotulo="Rota" extra="col-span-full">
          <textarea
            value={formulario.rota}
            onChange={(e) => atualizar("rota", e.target.value.toUpperCase())}
            rows={2}
            className={`${classeEntrada} resize-y`}
            placeholder="DCT ..."
          />
        </Campo>
        {(consultandoRota || avisoCruzeiro) && (
          <p role="status" className="col-span-full text-xs text-muted-foreground">
            {consultandoRota ? "Consultando rota e nível de cruzeiro…" : avisoCruzeiro}
          </p>
        )}
        {oferecerRotaDireta && (
          <EditorRotaDireta
            key={`${formulario.adep}-${formulario.ades}-${formulario.regraVoo}`}
            origem={formulario.adep}
            destino={formulario.ades}
            aoAplicar={rota => atualizar("rota", rota)}
          />
        )}
        {observacoesRota && <p className="col-span-full text-xs text-muted-foreground">{observacoesRota}</p>}
      </Bloco>

      <Bloco titulo="Item 16 — Destino, EET e alternados" descricao="Destino, duração estimada e alternativas" icone={MapPin}>
        <Campo rotulo="ADES">{texto("ades", "SBBR")}</Campo>
        <Campo rotulo="EET (HHMM)"><SeletorHorario valor={formulario.eet} formato="HHMM" aoMudar={valor => atualizar("eet", valor)} /></Campo>
        <Campo rotulo="Alternado 1">{texto("alternado1", "SBGO")}</Campo>
        <Campo rotulo="Alternado 2">{texto("alternado2")}</Campo>
      </Bloco>

      <Bloco titulo="Item 18 — Outras informações" descricao="Dados complementares" icone={FileText}>
        <Campo
          rotulo="Outras informações"
          ajuda="OPR/ é preenchido pelo campo Operador do cadastro da aeronave, quando informado. Revise antes do lançamento; confirme os demais indicadores (RMK/ RALT/ TYP/ REG/ PBN/ NAV/ DAT/)."
          extra="col-span-full"
        >
          <textarea
            value={formulario.outrasInformacoes}
            onChange={(e) => atualizar("outrasInformacoes", e.target.value.toUpperCase())}
            rows={3}
            className={`${classeEntrada} resize-y`}
            placeholder="REG/PRMDL TYP/C56X RMK/..."
          />
        </Campo>
      </Bloco>

      <Bloco titulo="Item 19 — Informação suplementar" descricao="Autonomia, pessoas a bordo e emergência" icone={ShieldCheck}>
        <Campo rotulo="Autonomia (HH:MM)" ajuda="Confirme a autonomia para o combustível a bordo neste voo."><SeletorHorario valor={formulario.autonomia} formato="HH:MM" aoMudar={valor => atualizar("autonomia", valor)} /></Campo>
        <Campo rotulo="Pessoas a bordo">{texto("pessoasABordo", "6")}</Campo>
        <Campo rotulo="Rádio de emergência">{texto("radioEmergencia", "UHF VHF ELT")}</Campo>
        <Campo rotulo="Equipamento de sobrevivência">{texto("sobrevivencia", "P D M J")}</Campo>
        <Campo rotulo="Coletes salva-vidas">{texto("coletes", "J L F U V")}</Campo>
        <Campo rotulo="Botes">{texto("botes")}</Campo>
        <Campo rotulo="Cor e marcas da aeronave">{texto("corAeronave")}</Campo>
        <Campo rotulo="Piloto em comando">{texto("piloto")}</Campo>
        <Campo rotulo="Observações" extra="col-span-full">
          <textarea
            value={formulario.observacoes}
            onChange={(e) => atualizar("observacoes", e.target.value.toUpperCase())}
            rows={2}
            className={`${classeEntrada} resize-y`}
          />
        </Campo>
      </Bloco>
    </div>
  );
}

function EditorRotaDireta({ origem, destino, aoAplicar }: {
  origem: string;
  destino: string;
  aoAplicar: (rota: string) => void;
}) {
  const [fixos, setFixos] = useState("");
  const [aplicada, setAplicada] = useState(false);
  const codigo = montarRascunhoDct(fixos, origem.trim().toUpperCase(), destino.trim().toUpperCase());
  return (
    <details className="col-span-full rounded-lg border border-border p-3">
      <summary className="cursor-pointer text-sm font-semibold">Montar rascunho de rota direta</summary>
      <div className="mt-3 space-y-2">
        <p className="text-xs text-muted-foreground">
          Confirme se o trecho permite DCT e revise cartas, corredores, mínimos e NOTAM. A rota gerada é um rascunho.
        </p>
        <Campo rotulo="Fixos publicados entre origem e destino (opcional)">
          <input value={fixos} className={classeEntrada} maxLength={180} aria-invalid={codigo === null}
            onChange={event => { setFixos(event.target.value.toUpperCase()); setAplicada(false); }} placeholder="Fixos separados por espaços" />
        </Campo>
        {codigo ? <p className="break-words font-mono text-xs">{origem} · {codigo} · {destino}</p> : (
          <p className="text-xs text-destructive">Use fixos distintos, sem incluir origem ou destino.</p>
        )}
        <Button size="sm" variant="outline" type="button" disabled={!codigo} onClick={() => {
          if (codigo) { aoAplicar(codigo); setAplicada(true); }
        }}>Inserir no item 15</Button>
        {aplicada && <p role="status" className="text-xs text-muted-foreground">Rascunho inserido. Confira o nível para os fixos escolhidos.</p>}
      </div>
    </details>
  );
}

function SeletorHorario({ valor, aoMudar, formato }: { valor: string; aoMudar: (valor: string) => void; formato: "HH:MM" | "HHMM" }) {
  const digitos = valor.replace(/\D/g, "");
  const hora = digitos.slice(0, 2);
  const minuto = digitos.slice(2, 4);
  const alterar = (parte: "hora" | "minuto", novo: string) => {
    if (!novo) return aoMudar("");
    const h = parte === "hora" ? novo : hora || "00";
    const m = parte === "minuto" ? novo : minuto || "00";
    aoMudar(formato === "HHMM" ? `${h}${m}` : `${h}:${m}`);
  };
  const opcoes = (total: number) => Array.from({ length: total }, (_, i) => String(i).padStart(2, "0"));
  const classeParte = "h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-center font-mono text-base md:text-sm outline-none";
  return (
    <div className={`${classeEntrada} flex items-center gap-1 focus-within:border-primary`}>
      <select aria-label="Hora" value={hora} onChange={e => alterar("hora", e.target.value)} className={`${classeParte} ${hora ? "text-foreground" : "text-muted-foreground"}`}>
        <option value="">HH</option>
        {opcoes(24).map(item => <option key={item} value={item}>{item}</option>)}
      </select>
      <span aria-hidden="true" className="text-muted-foreground">:</span>
      <select aria-label="Minuto" value={minuto} onChange={e => alterar("minuto", e.target.value)} className={`${classeParte} ${minuto ? "text-foreground" : "text-muted-foreground"}`}>
        <option value="">MM</option>
        {opcoes(60).map(item => <option key={item} value={item}>{item}</option>)}
      </select>
    </div>
  );
}

function Bloco({ titulo, descricao, icone, children }: { titulo: string; descricao: string; icone: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-background">
      <header className="plano-faixa-cabecalho plano-faixa-interna"><TituloPlano nivel="h3" titulo={titulo} descricao={descricao} icone={icone} /></header>
      <div className="plano-campos p-3">{children}</div>
    </div>
  );
}
