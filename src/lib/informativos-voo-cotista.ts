export const NM_EM_KM = 1.852;
export const CIRCUNFERENCIA_TERRA_KM = 40075;


type VooLido = {
  chave: string;
  origem: string;
  destino: string;
  trecho: string;
  distanciaNm: number;
  horas: number;
  horasNoturnas: number;
  pousos: number;
};

const numero = (valor: unknown) => {
  const convertido =
    typeof valor === "string" ? Number(valor.replace(",", ".")) : Number(valor);
  return Number.isFinite(convertido) ? convertido : 0;
};

const texto = (valor: unknown) =>
  typeof valor === "string" ? valor.trim() : "";

function escolher(registro: Record<string, unknown>, ...chaves: string[]) {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (valor !== undefined && valor !== null && valor !== "") return valor;
  }
  return undefined;
}

/** Único ponto de acoplamento com o formato dos dados. */
function lerVoo(bruto: unknown, indice: number): VooLido | null {
  if (!bruto || typeof bruto !== "object") return null;
  const v = bruto as Record<string, unknown>;
  return {
    chave: String(escolher(v, "id") ?? `voo-${indice}`),
    origem: texto(
      escolher(v, "aerodromoPartida", "aerodromo_partida", "origem", "partida"),
    ).toUpperCase(),
    destino: texto(
      escolher(v, "aerodromoChegada", "aerodromo_chegada", "destino", "chegada"),
    ).toUpperCase(),
    trecho: texto(escolher(v, "trecho")),
    distanciaNm: numero(escolher(v, "distanciaNm", "distancia_nm", "distancia")),
    horas: numero(
      escolher(v, "horasVoo", "tempoVoo", "tempo_voo", "tempoTotal", "tempo_total", "horas"),
    ),
    horasNoturnas: numero(escolher(v, "horasNoturnas", "horas_noturnas")),
    pousos: numero(escolher(v, "pousos", "pousosTotal", "pousos_total")),
  };
}

export const formatar = (valor: number, casas = 0) =>
  valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });

export function formatarHoras(decimal: number) {
  const total = Math.max(0, decimal);
  let h = Math.floor(total);
  let m = Math.round((total - h) * 60);
  if (m === 60) {
    h += 1;
    m = 0;
  }
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : `${m}min`;
}


/** Indicadores do período: a base é excluída apenas do ranking, nunca das horas ou da distância. */
export function calcularInformativosVoo(voos: readonly unknown[], ignorarAerodromos: readonly string[] = []) {
    const lidos = [...new Map(voos.map(lerVoo).filter((voo): voo is VooLido => voo !== null).map((voo) => [voo.chave, voo])).values()];
    const ignorados = new Set(
      ignorarAerodromos.map((s) => s.trim().toUpperCase()).filter(Boolean),
    );

    // O trecho já vem como "CUIABÁ x USINAS ITAMARATI": aproveitamos para dar nome ao ICAO.
    const nomes = new Map<string, string>();
    for (const voo of lidos) {
      const partes = voo.trecho.split(/\s+x\s+/i);
      if (partes.length === 2) {
        if (voo.origem && !nomes.has(voo.origem)) nomes.set(voo.origem, partes[0]);
        if (voo.destino && !nomes.has(voo.destino)) nomes.set(voo.destino, partes[1]);
      }
    }

    const visitas = new Map<string, number>();
    for (const voo of lidos) {
      if (!voo.destino || ignorados.has(voo.destino)) continue;
      visitas.set(voo.destino, (visitas.get(voo.destino) ?? 0) + 1);
    }
    const destinos = [...visitas.entries()]
      .map(([icao, quantidade]) => ({
        icao,
        nome: nomes.get(icao) ?? "",
        quantidade,
      }))
      .sort(
        (a, b) => b.quantidade - a.quantidade || a.icao.localeCompare(b.icao),
      )
      .slice(0, 5);

    const distanciaNm = lidos.reduce((s, v) => s + v.distanciaNm, 0);
    const horasVoo = lidos.reduce((s, v) => s + v.horas, 0);
    const horasNoturnas = lidos.reduce((s, v) => s + v.horasNoturnas, 0);
    const pousos = lidos.reduce((s, v) => s + v.pousos, 0);
    const maisLongo = lidos.reduce<VooLido | null>(
      (maior, voo) =>
        voo.distanciaNm > (maior?.distanciaNm ?? 0) ? voo : maior,
      null,
    );

    return {
      quantidade: lidos.length,
      destinos,
      distanciaNm,
      horasVoo,
      horasNoturnas,
      pousos,
      maisLongo,
    };

}
