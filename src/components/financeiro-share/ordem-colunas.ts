import { useEffect, useMemo, useState } from "react";

function lerOrdemSalva<T extends string>(chaveArmazenamento: string, padrao: readonly T[]): T[] {
  try {
    const salva: unknown = JSON.parse(window.localStorage.getItem(chaveArmazenamento) ?? "[]");
    return Array.isArray(salva) ? salva.filter((item): item is T => padrao.includes(item as T)) : [];
  } catch {
    return [];
  }
}

export function useOrdemColunas<T extends string>(chaveArmazenamento: string, padrao: readonly T[]) {
  const [salva, setSalva] = useState<T[]>(() => lerOrdemSalva(chaveArmazenamento, padrao));
  useEffect(() => {
    window.localStorage.setItem(chaveArmazenamento, JSON.stringify(salva));
  }, [chaveArmazenamento, salva]);
  const ordem = useMemo(() => [...salva, ...padrao.filter((chave) => !salva.includes(chave))], [salva, padrao]);
  return [ordem, setSalva] as const;
}
