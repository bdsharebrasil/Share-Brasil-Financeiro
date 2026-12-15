const classesPorPapel: Array<[string[], string]> = [
  [["tripulante"], "text-blue-400"],
  [["financeiro", "financeiro_master", "financeiromaster"], "text-emerald-400"],
  [["operacoes", "operacao"], "text-orange-400"],
  [["administrativo"], "text-purple-400"],
];

export function classePapelPerfil(papel: string) {
  const chave = papel
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return classesPorPapel.find(([papeis]) => papeis.includes(chave))?.[1] ?? "text-primary";
}
