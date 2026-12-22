export type RateioDraft = { cotista: string; percentual: string };

type CotistaComParticipacao = {
  id: string;
  percentual_sociedade?: number | null;
};

export function percentualNumerico(valor: string) {
  const normalizado = valor.trim().replace(",", ".");
  return normalizado ? Number(normalizado) : Number.NaN;
}

export function dividirPorSociedade(
  ids: string[],
  cotistas: CotistaComParticipacao[],
): RateioDraft[] {
  if (!ids.length) return [{ cotista: "", percentual: "100" }];
  const pesos = ids.map((id) =>
    Number(cotistas.find((cotista) => cotista.id === id)?.percentual_sociedade || 0),
  );
  const soma = pesos.reduce((total, peso) => total + peso, 0);
  if (soma <= 0) return dividirPercentuais(ids);
  return ids.map((cotista, index) => ({
    cotista,
    percentual: String((pesos[index] / soma) * 100),
  }));
}

export function dividirPercentuais(ids: string[]): RateioDraft[] {
  if (!ids.length) return [{ cotista: "", percentual: "100" }];
  const unidades = 1000000;
  const base = Math.floor(unidades / ids.length);
  const resto = unidades % ids.length;
  return ids.map((cotista, index) => ({
    cotista,
    percentual: ((base + (index < resto ? 1 : 0)) / 10000).toFixed(4),
  }));
}