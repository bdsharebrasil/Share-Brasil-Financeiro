import type { TripulanteAgendamento } from "@/lib/colaborador-api";
export function identidadeTripulante(t: Pick<TripulanteAgendamento,"id"|"canac">) {
  const codigo = String(t.canac ?? "").trim().replace(/[.\s-]/g,"");
  const canac = /^\d+$/.test(codigo) ? codigo.replace(/^0+/,"") : "";
  return canac ? "canac:"+canac : "cadastro:"+t.id.trim().toLowerCase();
}
export function selecionarTripulacaoAtiva(cadastro: TripulanteAgendamento[]) {
  const mapa = new Map<string,TripulanteAgendamento>();
  for(const t of cadastro) {
    if(!["ativo","ativa","active"].includes(String(t.status??"").trim().toLowerCase())) continue;
    const chave = identidadeTripulante(t);
    const anterior=mapa.get(chave);
    if(!anterior || (anterior.origem==="freelancer" && t.origem==="tripulacao")) mapa.set(chave,t);
  }
  return [...mapa.values()].sort((a,b)=>a.nome_completo.localeCompare(b.nome_completo,"pt-BR"));
}
