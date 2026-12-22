export type AbastecimentoAeronaveRef = {
  id: string;
  matricula_registro?: string | null;
  fabricante?: string | null;
  modelo?: string | null;
};

export type AbastecimentoPastaRecord = {
  aeronave_id: string | null;
  matricula_registro?: string | null;
  fabricante?: string | null;
  modelo?: string | null;
};

export type GrupoAbastecimentosAeronave<T> = {
  id: string;
  nome: string;
  registros: T[];
};

const SEM_AERONAVE = "sem-aeronave";

export function agruparAbastecimentosPorAeronave<T extends AbastecimentoPastaRecord>(
  registros: readonly T[],
  aeronaves: readonly AbastecimentoAeronaveRef[] = [],
): { grupos: GrupoAbastecimentosAeronave<T>[]; temMultiplasAeronaves: boolean } {
  const porAeronave = new Map<string, T[]>();
  for (const registro of registros) {
    const id = String(registro.aeronave_id || "").trim();
    const matricula = String(registro.matricula_registro || "").trim();
    const chave = id || (matricula ? `matricula:${matricula.toLocaleUpperCase("pt-BR")}` : SEM_AERONAVE);
    porAeronave.set(chave, [...(porAeronave.get(chave) || []), registro]);
  }

  const aeronavePorId = new Map(aeronaves.map((aeronave) => [aeronave.id, aeronave]));
  const grupos = Array.from(porAeronave.entries()).map(([id, itens]) => {
    const aeronave = aeronavePorId.get(id);
    const matricula = itens.find((item) => item.matricula_registro)?.matricula_registro
      || aeronave?.matricula_registro;
    const fabricante = itens.find((item) => item.fabricante)?.fabricante || aeronave?.fabricante;
    const modelo = itens.find((item) => item.modelo)?.modelo || aeronave?.modelo;
    const nome = matricula
      || [fabricante, modelo].filter(Boolean).join(" ")
      || (id === SEM_AERONAVE ? "Sem aeronave" : "Aeronave sem identificação");
    return { id, nome, registros: itens };
  }).sort((a, b) => {
    if (a.id === SEM_AERONAVE) return 1;
    if (b.id === SEM_AERONAVE) return -1;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });

  const aeronavesIdentificadas = grupos.filter((grupo) => grupo.id !== SEM_AERONAVE);
  return { grupos, temMultiplasAeronaves: aeronavesIdentificadas.length > 1 };
}
