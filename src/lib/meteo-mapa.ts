export type CamadaMeteoObservada = "temperatura" | "nuvens" | "vento" | "chuva" | "pressao" | "visibilidade";

export interface ObservacaoMeteoAisweb {
  metar?: string;
  temperature_c?: number | null;
  qnh_hpa?: number | null;
  wind?: {
    direction_deg?: number | null;
    speed_kt?: number | null;
    gust_kt?: number | null;
    variable?: boolean;
  };
}

function tokensMetar(metar: string | undefined): string[] {
  return (metar ?? "").trim().toUpperCase().split(/\s+/).filter(Boolean);
}

function grupoDeVento(tokens: string[]): number {
  return tokens.findIndex(token => /^(?:VRB|\d{3})\d{2,3}(?:G\d{2,3})?KT$/.test(token));
}

function grupoDeVisibilidade(tokens: string[]): string | null {
  if (tokens.includes("CAVOK")) return "CAVOK";
  const indiceVento = grupoDeVento(tokens);
  const depoisDoVento = indiceVento >= 0 ? tokens.slice(indiceVento + 1) : tokens;
  return depoisDoVento.find(token => /^(?:\d{4}|\d{1,2}SM)$/.test(token)) ?? null;
}

function gruposDeNuvens(tokens: string[]): string[] {
  const camadas = tokens.filter(token => /^(?:FEW|SCT|BKN|OVC|VV)\d{3}(?:CB|TCU)?$/.test(token));
  if (camadas.length) return camadas;
  const resumo = tokens.find(token => /^(?:CAVOK|NSC|NCD|SKC|CLR)$/.test(token));
  return resumo ? [resumo] : [];
}

function fenomenosDeTempo(tokens: string[]): string[] {
  return tokens.filter(token => /^(?:[-+])?(?:VC)?(?:MI|BC|PR|DR|BL|SH|TS)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP)$/.test(token));
}

function numero(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, useGrouping: false }).format(valor);
}

/** Valor exato ou resumido diretamente de um METAR AISWEB; nunca interpola entre aeródromos. */
export function formatarObservacaoMeteo(camada: CamadaMeteoObservada, observacao: ObservacaoMeteoAisweb): string | null {
  const tokens = tokensMetar(observacao.metar);
  switch (camada) {
    case "temperatura":
      return typeof observacao.temperature_c === "number" && Number.isFinite(observacao.temperature_c)
        ? `T ${numero(observacao.temperature_c)} °C`
        : null;
    case "vento": {
      const vento = observacao.wind;
      if (typeof vento?.speed_kt !== "number" || !Number.isFinite(vento.speed_kt)) return null;
      const direcao = vento.variable
        ? "VRB"
        : typeof vento.direction_deg === "number" && Number.isFinite(vento.direction_deg)
          ? `${String(Math.round(vento.direction_deg) % 360).padStart(3, "0")}°`
          : "";
      const rajada = typeof vento.gust_kt === "number" && Number.isFinite(vento.gust_kt)
        ? ` G${numero(vento.gust_kt)}`
        : "";
      return `V ${[direcao, `${numero(vento.speed_kt)} kt${rajada}`].filter(Boolean).join(" ")}`;
    }
    case "pressao":
      return typeof observacao.qnh_hpa === "number" && Number.isFinite(observacao.qnh_hpa)
        ? `QNH ${numero(observacao.qnh_hpa)} hPa`
        : null;
    case "nuvens": {
      const grupos = gruposDeNuvens(tokens);
      return grupos.length ? `Nuvens ${grupos.join(" ")}` : null;
    }
    case "visibilidade": {
      const grupo = grupoDeVisibilidade(tokens);
      return grupo ? `Vis ${grupo}` : null;
    }
    case "chuva": {
      const fenomenos = fenomenosDeTempo(tokens);
      return fenomenos.length ? `METAR ${fenomenos.join(" ")}` : null;
    }
  }
}
