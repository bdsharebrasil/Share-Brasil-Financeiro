import type { JornadaVoo, PlanoVooSalvo, SolicitacaoVooInterna } from "@/lib/colaborador-api";
import { operacaoNaData } from "../../lib/agendamentos-hoje";

export type FiltroAgenda = "todos" | "dia" | "confirmados" | "pendentes";
export const statusNormalizado = (status: string | null | undefined) => String(status || "").trim().toLowerCase().replace(/\s+/g, "_");
const ENCERRADOS = ["encerrada", "concluida"];
export const historicoAgenda = (item: SolicitacaoVooInterna) => ["encerrada", "concluida", "cancelada", "reprovada"].includes(statusNormalizado(item.status));
/** Status operacional compartilhado pelos cards, tabela e ficha. */
export function statusOperacionalAgenda(item: SolicitacaoVooInterna): string {
  const raiz = statusNormalizado(item.status);
  if (historicoAgenda(item) || raiz === "pendente") return raiz;
  const fase = statusNormalizado(item.perna_atual_status || "");
  if (["acionado", "decolado", "em_rota", "em_voo", "em_solo"].includes(raiz)) return raiz;
  if (["decolado", "em_rota", "em_voo"].includes(fase)) return "em_voo";
  if (["pousado", "cortado", "em_solo"].includes(fase)) return "em_solo";
  if (fase === "acionado") return fase;
  return raiz;
}
export const emVooAgenda = (item: SolicitacaoVooInterna) => !historicoAgenda(item) && ["decolado", "em_rota", "em_voo"].includes(statusOperacionalAgenda(item));
export const dataAgenda = (valor?: string | null) => /^\d{4}-\d{2}-\d{2}/.test(valor || "") ? String(valor).slice(0, 10).split("-").reverse().join("/") : "—";
export function horaAgenda(valor?: string | null) {
  if (!valor) return "—";
  if (/^\d{4}-\d{2}-\d{2}/.test(valor) && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor)) {
    const ms = Date.parse(valor.replace(" ", "T"));
    if (Number.isFinite(ms)) return new Date(ms).toISOString().slice(11,16) + "Z";
  }
  const m = valor.match(/(?:^|T|\s)(\d{1,2}):(\d{2})/);
  return m ? m[1].padStart(2, "0") + ":" + m[2] + "Z" : "—";
}
export function instanteAgenda(data?: string | null, hora?: string | null): number | null {
  if (!hora) return null;
  const texto = /^\d{4}-\d{2}-\d{2}/.test(hora) ? hora.replace(" ", "T") : data ? data.slice(0,10) + "T" + hora : "";
  if (!texto) return null;
  const ms = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto) ? texto : texto + "Z");
  return Number.isFinite(ms) ? ms : null;
}
export function duracaoAgenda(minutos?: number | null) {
  if (minutos == null || !Number.isFinite(minutos) || minutos < 0) return "—";
  const m = Math.round(minutos);
  return Math.floor(m / 60) + "h " + String(m % 60).padStart(2,"0") + "min";
}
export function filtrarAgenda(itens: SolicitacaoVooInterna[], filtro: FiltroAgenda, hoje: string) {
  return itens.filter(item => !historicoAgenda(item) && (filtro === "todos" ||
    (filtro === "dia" && operacaoNaData(item, hoje)) ||
    (filtro === "confirmados" && statusNormalizado(item.status) === "aprovada") ||
    (filtro === "pendentes" && statusNormalizado(item.status) === "pendente")))
    .sort((a,b) => Number(operacaoNaData(b, hoje)) - Number(operacaoNaData(a, hoje)) || a.data_agendada.localeCompare(b.data_agendada) || (horaAgenda(a.horario_previsto_agendamento) === "—" ? "99:99" : horaAgenda(a.horario_previsto_agendamento)).localeCompare(horaAgenda(b.horario_previsto_agendamento) === "—" ? "99:99" : horaAgenda(b.horario_previsto_agendamento)) || a.id.localeCompare(b.id));
}
/** A equipe registrada pertence à jornada da perna, não à escala atual da operação. */
export function tripulacaoDaJornada(jornada: JornadaVoo | undefined, agendado?: Pick<SolicitacaoVooInterna, "piloto_id" | "piloto_nome" | "copiloto_id" | "copiloto_nome">) {
  const registros = jornada?.equipe_registrada?.length ? jornada.equipe_registrada
    : jornada?.tripulantes?.length ? jornada.tripulantes
    : jornada?.tripulante_id || jornada?.tripulante_nome ? [jornada] : [];
  const equipe = registros.filter(reg => reg.tripulante_id || reg.tripulante_nome);
  if (equipe.length) {
    const vistos = new Set<string>();
    return { registrada: true, pessoas: equipe.flatMap(reg => {
      const nome = reg.tripulante_nome?.trim();
      const chave = reg.tripulante_id || nome || "";
      if (!chave || vistos.has(chave)) return [];
      vistos.add(chave);
      return [{ id: chave, nome: nome || "Nome não identificado", funcao: reg.funcao_tripulante }];
    }).sort((a,b) => Number(b.funcao === "PIC") - Number(a.funcao === "PIC")) };
  }
  const previstos = [
    { id: agendado?.piloto_id || "PIC", nome: agendado?.piloto_nome?.trim(), funcao: "PIC" as const },
    { id: agendado?.copiloto_id || "SIC", nome: agendado?.copiloto_nome?.trim(), funcao: "SIC" as const },
  ];
  return { registrada: false, pessoas: previstos.filter(p => Boolean(p.nome)).map(p => ({ ...p, nome: p.nome! })) };
}

/** Dia em que o trecho voou. Só usa a data da jornada quando ainda não há horário real. */
export function dataDoTrecho(perna: Pick<JornadaVoo["pernas"][number], "horario_ac" | "horario_dep" | "horario_pouso" | "horario_corte">, dataJornada?: string | null) {
  const real = [perna.horario_ac, perna.horario_dep, perna.horario_pouso, perna.horario_corte].find(h => /^\d{4}-\d{2}-\d{2}/.test(h || ""));
  return (real || dataJornada || "").slice(0, 10);
}

/** Um trecho pode iniciar nova jornada quando a atual está aberta e tudo antes dele já foi cortado. */
export function podeAbrirJornadaNoTrecho(jornada: Pick<JornadaVoo, "status" | "pernas"> | null | undefined, pernaId: string) {
  if (!jornada || statusNormalizado(jornada.status) === "encerrada") return false;
  const posicao = jornada.pernas.findIndex(p => p.id === pernaId);
  return posicao > 0 && Boolean(jornada.pernas[posicao].horario_ac) &&
    jornada.pernas.slice(0, posicao).every(p => p.horario_pouso && p.horario_corte);
}

/** Pernas reais de todas as jornadas da mesma operação, sem duplicar PIC/SIC ou histórico. */
export function listarPernasOperacao(jornadas: JornadaVoo[]) {
  return jornadas
    .flatMap(j => (j.pernas || []).map(p => ({ ...p, jornada: j.numero_jornada, dataJornada: j.data, jornadaRegistroId: j.id })))
    .filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i)
    .sort((a, b) => a.jornada - b.jornada || a.numero - b.numero);
}

export function proximoAgenda(item: SolicitacaoVooInterna, itens: SolicitacaoVooInterna[]) {
  const inicio = instanteAgenda(item.data_agendada, item.horario_previsto_agendamento);
  if (!item.aeronave_id || !item.data_agendada) return null;
  const dia = item.data_agendada.slice(0,10);
  const operacao = item.solicitacao_origem_id || item.id;
  const posteriorNaOperacao = (v: SolicitacaoVooInterna) =>
    v.solicitacao_origem_id === operacao && (!item.solicitacao_origem_id ||
      (v.criado_em ?? "").localeCompare(item.criado_em ?? "") > 0 ||
      (v.criado_em === item.criado_em && v.id > item.id));
  const candidatos = itens.filter(v => v.id !== item.id && v.aeronave_id === item.aeronave_id &&
      v.id !== item.solicitacao_origem_id && statusNormalizado(v.status) === "aprovada" && Boolean(v.data_agendada))
    .map(v => ({ voo: v, inicio: instanteAgenda(v.data_agendada, v.horario_previsto_agendamento), dia: v.data_agendada.slice(0,10) }))
    .filter(v => {
      if (v.dia !== dia) return v.dia > dia;
      if (v.inicio != null && inicio != null && v.inicio !== inicio) return v.inicio > inicio;
      // Um horário opcional ou igual não elimina uma próxima etapa confirmada da operação.
      return posteriorNaOperacao(v.voo);
    })
    .sort((a,b) => a.dia.localeCompare(b.dia) || (a.inicio ?? Infinity) - (b.inicio ?? Infinity) ||
      (a.voo.criado_em ?? "").localeCompare(b.voo.criado_em ?? "") || a.voo.id.localeCompare(b.voo.id));
  return candidatos[0]?.voo ?? null;
}
export type ReservaHistoricoAgenda = {
  id: string;
  solicitacao: SolicitacaoVooInterna;
  agendamentos: SolicitacaoVooInterna[];
};

export function agruparHistoricoAgenda(itens: SolicitacaoVooInterna[], clientes: { id: string; nome: string }[] = [], socios: { id: string; nome?: string; cliente_id?: string | null }[] = []) {
  const porId = new Map(itens.map(item => [item.id, item]));
  const grupos = new Map<string, { nome: string; reservas: Map<string, ReservaHistoricoAgenda> }>();
  for (const item of itens.filter(historicoAgenda).sort((a,b) => b.data_agendada.localeCompare(a.data_agendada))) {
    const reservaId = item.solicitacao_origem_id || item.id;
    const solicitacao = porId.get(reservaId) || item;
    const socioId = solicitacao.socio_id || item.socio_id;
    const clienteId = solicitacao.cliente_id || item.cliente_id;
    const chave = socioId ? "socio:" + socioId : clienteId ? "cliente:" + clienteId : "sem-cliente";
    const nome = socioId
      ? socios.find(s => s.id === socioId)?.nome || solicitacao.socio_nome || item.socio_nome
      : clientes.find(c => c.id === clienteId)?.nome || solicitacao.cliente_razao_social || item.cliente_razao_social;
    const grupo = grupos.get(chave) || { nome: nome || "Cotista não informado", reservas: new Map<string, ReservaHistoricoAgenda>() };
    if (!grupo.reservas.has(reservaId)) {
      const agendamentos = itens
        .filter(registro => registro.id === reservaId || registro.solicitacao_origem_id === reservaId)
        .sort((a, b) => a.data_agendada.localeCompare(b.data_agendada) || a.id.localeCompare(b.id));
      grupo.reservas.set(reservaId, { id: reservaId, solicitacao, agendamentos });
    }
    grupos.set(chave, grupo);
  }
  return [...grupos.entries()]
    .map(([id, grupo]) => [id, { nome: grupo.nome, reservas: [...grupo.reservas.values()].sort((a, b) => b.solicitacao.data_agendada.localeCompare(a.solicitacao.data_agendada)) }] as const)
    .sort((a,b) => a[1].nome.localeCompare(b[1].nome, "pt-BR"));
}

export function planoAgenda(planos: PlanoVooSalvo[], item: SolicitacaoVooInterna) {
  return planos.filter(p => p.payload?.contexto?.solicitacao?.id === item.id &&
    p.adep?.toUpperCase() === item.origem?.toUpperCase() && p.ades?.toUpperCase() === item.destino?.toUpperCase() &&
    (!p.data_voo || p.data_voo.slice(0,10) === item.data_agendada.slice(0,10)))
    .sort((a,b) => b.created_at.localeCompare(a.created_at))[0];
}

/** Encerramento direto só usa jornadas persistidas; o backend mantém a validação final. */
export function permissoesEncerramentoAgenda(jornada: import("@/lib/colaborador-api").JornadaVoo | null | undefined, operacao: SolicitacaoVooInterna) {
  if (!jornada || historicoAgenda(operacao)) return { jornada: false, operacao: false };
  const encerrada = statusNormalizado(jornada.status) === "encerrada";
  return {
    jornada: !encerrada && Boolean(jornada.pernas.length && jornada.pernas.every(p => p.horario_pouso && p.horario_corte)),
    operacao: encerrada && (jornada.historico || []).every(j => statusNormalizado(j.status) === "encerrada") &&
      !(operacao.pernas_planejadas || []).some(p => p.status === "PLANEJADA"),
  };
}

/** Compara o destino da última perna registrada com a base cadastrada da aeronave. */
export function destinoFinalJornadaEhBase(jornada: import("@/lib/colaborador-api").JornadaVoo | null | undefined, base?: string | null): boolean {
  const destinoFinal = jornada?.pernas?.at(-1)?.destino?.trim().toUpperCase();
  const baseNormalizada = base?.trim().toUpperCase();
  return Boolean(destinoFinal && baseNormalizada && destinoFinal === baseNormalizada);
}

/** A linha da agenda representa o trecho original, não a última perna da operação. */
export function trechoExibidoAgenda(item: SolicitacaoVooInterna) {
  const original = !item.solicitacao_origem_id && Boolean(item.trecho_agendado_origem);
  return {
    origem: original ? item.trecho_agendado_origem : item.origem,
    destino: original ? item.trecho_agendado_destino : item.destino,
    dep: original ? item.trecho_agendado_dep || item.horario_previsto_agendamento : item.perna_atual_horario_dep || item.horario_previsto_agendamento,
    pouso: original ? item.trecho_agendado_pouso : item.perna_atual_horario_pouso,
  };
}
export function statusLinhaAgenda(item: SolicitacaoVooInterna, operacao: SolicitacaoVooInterna = item) {
  const statusItem = statusOperacionalAgenda(item);
  const statusOperacao = statusOperacionalAgenda(operacao);
  const raizNormalizada = statusNormalizado(operacao.status);
  if (["cancelada", "reprovada"].includes(raizNormalizada)) return statusOperacao;
  if (ENCERRADOS.includes(raizNormalizada)) return statusOperacao;
  if (["cancelada", "reprovada"].includes(statusItem)) return statusItem;

  const jornadasEncerradas = Number(operacao.jornadas_encerradas ?? item.jornadas_encerradas ?? 0);
  const jornadasAbertas = Number(operacao.jornadas_abertas ?? item.jornadas_abertas ?? 0);
  if (
    ENCERRADOS.includes(statusNormalizado(item.status)) ||
    ENCERRADOS.includes(statusNormalizado(item.jornada_status)) ||
    statusNormalizado(item.trecho_agendado_status) === "concluida" ||
    (jornadasEncerradas > 0 && jornadasAbertas === 0)
  ) return "jornada_encerrada";

  return statusItem;
}
