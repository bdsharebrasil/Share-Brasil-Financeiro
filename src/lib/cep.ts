export interface EnderecoPorCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export function formatarCep(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 8);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

export async function consultarCep(
  cep: string,
  signal?: AbortSignal,
): Promise<EnderecoPorCep | null> {
  const digitos = cep.replace(/\D/g, "");
  if (digitos.length !== 8) return null;

  // 1. Tentativa principal: ViaCEP
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, { signal });
    if (res.ok) {
      const data = await res.json();
      if (!data.erro) {
        return {
          cep: formatarCep(digitos),
          logradouro: String(data.logradouro || ""),
          bairro: String(data.bairro || ""),
          cidade: String(data.localidade || ""),
          uf: String(data.uf || ""),
        };
      }
      return null; // CEP inexistente
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return null;
  }

  // 2. Fallback: BrasilAPI
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cep/v1/${digitos}`, { signal });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      cep: formatarCep(digitos),
      logradouro: String(data.street || ""),
      bairro: String(data.neighborhood || ""),
      cidade: String(data.city || ""),
      uf: String(data.state || ""),
    };
  } catch {
    return null;
  }
}