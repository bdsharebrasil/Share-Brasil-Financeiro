/** Mesma chave canônica utilizada no backend para PIC/SIC. Nunca usa o nome. */
export function chaveHorasEscala(tripulante: { id: string; canac?: string | null }) {
  const codigo = String(tripulante.canac ?? "").trim().replace(/[.\s-]/g, "");
  const canac = /^\d+$/.test(codigo) ? codigo.replace(/^0+/, "") : "";
  return canac ? "canac:" + canac : "cadastro:" + tripulante.id.trim().toLowerCase();
}
export function formatarMinutosEscala(valor: number) {
  const minutos = Math.max(0, Math.round(Number(valor) || 0));
  return `${Math.floor(minutos / 60)}h ${String(minutos % 60).padStart(2, "0")}min`;
}
