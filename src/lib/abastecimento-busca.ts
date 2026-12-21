function normalizarTextoBusca(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export function abastecimentoCorrespondeBusca(registro: object, busca: string) {
  const termos = normalizarTextoBusca(busca).trim().split(/\s+/).filter(Boolean);
  if (!termos.length) return true;

  const campos = Object.entries(registro).flatMap(([chave, valor]) => {
    if (typeof valor !== "string" && typeof valor !== "number") return [];
    if (!String(valor).trim()) return [];
    return [chave.replace(/_/g, " "), String(valor)];
  });
  const texto = normalizarTextoBusca(campos.join(" "));

  return termos.every((termo) => texto.includes(termo));
}
