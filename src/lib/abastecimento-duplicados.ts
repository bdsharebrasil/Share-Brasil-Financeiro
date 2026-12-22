import type { Abastecimento } from "@/lib/colaborador-api";

const normalizar = (valor: unknown) => String(valor ?? "").trim().toLocaleLowerCase("pt-BR");

export function chaveDuplicidadeAbastecimento(item: Abastecimento) {
  const aeronave = normalizar(item.aeronave_id || item.matricula_registro);
  const fornecedor = normalizar(item.fornecedor_id || item.fornecedor_nome || item.fornecedor_apelido);
  return [
    aeronave,
    String(item.data || "").slice(0, 10),
    fornecedor,
    normalizar(item.numero_nf),
    normalizar(item.numero_comanda),
    Number(item.litros || 0).toFixed(6),
    Number(item.valor_total || 0).toFixed(2),
  ].join("|");
}

export function identificarDuplicadosAbastecimento(registros: Abastecimento[]) {
  const contagem = new Map<string, number>();
  registros.forEach((item) => {
    const chave = chaveDuplicidadeAbastecimento(item);
    contagem.set(chave, (contagem.get(chave) || 0) + 1);
  });
  return new Set(Array.from(contagem.entries()).filter(([, quantidade]) => quantidade > 1).map(([chave]) => chave));
}

export function contarDuplicadosAbastecimentoPorMes(
  registros: Abastecimento[],
  chavesDuplicadas: Set<string>,
) {
  const contagem = new Map<string, number>();
  registros.filter((item) => chavesDuplicadas.has(chaveDuplicidadeAbastecimento(item))).forEach((item) => {
    const mes = String(item.data || "").slice(0, 7) || "sem-data";
    contagem.set(mes, (contagem.get(mes) || 0) + 1);
  });
  return contagem;
}
