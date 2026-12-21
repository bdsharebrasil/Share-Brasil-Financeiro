export function tryParseReaisToCentavos(value: string): number | null {
  const cleaned = value.trim().replace(/R\$\s*/gi, "").replace(/\s/g, "");
  if (!cleaned || !/^-?[\d.,]+$/.test(cleaned)) return null;

  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (!unsigned || unsigned.includes("-")) return null;

  let normalized: string;
  if (unsigned.includes(",")) {
    if ((unsigned.match(/,/g) || []).length !== 1) return null;
    const [integer, fraction] = unsigned.split(",");
    if (!/^\d+(?:\.\d{3})*$/.test(integer) || !/^\d*$/.test(fraction)) return null;
    normalized = `${integer.replace(/\./g, "")}.${fraction}`;
  } else if (unsigned.includes(".")) {
    if ((unsigned.match(/\./g) || []).length > 1) {
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(unsigned)) return null;
      normalized = unsigned.replace(/\./g, "");
    } else {
      const [integer, fraction] = unsigned.split(".");
      if (!/^\d+$/.test(integer) || !/^\d*$/.test(fraction)) return null;
      normalized = fraction.length === 3 && integer.length <= 3
        ? `${integer}${fraction}`
        : `${integer}.${fraction}`;
    }
  } else {
    if (!/^\d+$/.test(unsigned)) return null;
    normalized = unsigned;
  }

  const number = Number(`${negative ? "-" : ""}${normalized}`);
  return Number.isFinite(number) ? Math.round(number * 100) : null;
}

export function parseReaisToCentavos(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 100) : 0;
  return tryParseReaisToCentavos(String(value ?? "")) ?? 0;
}

export function formatReais(value: number | null | undefined): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value || 0));
}

export function formatCentavos(value: number | null | undefined): string {
  return formatReais(Number(value || 0) / 100);
}

export function allocateCentavos(totalCentavos: number, percentages: number[]): number[] {
  const total = Math.round(totalCentavos);
  if (!percentages.length) return [];
  const denominator = percentages.reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  if (!denominator) return percentages.map(() => 0);
  const result: number[] = [];
  let allocated = 0;
  percentages.forEach((percentage, index) => {
    const value = index === percentages.length - 1
      ? total - allocated
      : Math.round(total * Math.max(0, Number(percentage) || 0) / denominator);
    result.push(value);
    allocated += value;
  });
  return result;
}
