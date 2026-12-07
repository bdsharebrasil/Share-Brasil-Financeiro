import type { AtualizacaoAgendamento, SolicitacaoVooInterna } from "@/lib/colaborador-api";

export type DadosEdicaoAgendamento = AtualizacaoAgendamento;

function dataSomenteIso(valor: string | null | undefined) {
  const texto = String(valor || "").trim();
  const match = texto.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function horaParaCampo(valor: string | null | undefined) {
  if (!valor) return "";
  const parte = String(valor).trim().match(/(?:T|\s|^)(\d{1,2}):(\d{2})/);
  return parte ? `${parte[1].padStart(2, "0")}:${parte[2]}` : "";
}

function horarioUtc(data: string, hora?: string) {
  if (!hora) return undefined;
  const instante = new Date(`${data}T${hora}:00Z`);
  return Number.isFinite(instante.getTime()) ? instante.toISOString() : undefined;
}

export function podeEditarAgendamento(somenteLeitura: boolean) {
  return !somenteLeitura;
}

export function montarPatchAgendamento(
  selecionada: SolicitacaoVooInterna,
  dados: DadosEdicaoAgendamento,
): AtualizacaoAgendamento {
  const dataSaida = dataSomenteIso(dados.data_agendada) || dataSomenteIso(selecionada.data_agendada);
  const dataFimBruta = dataSomenteIso(dados.data_fim) || dataSaida;
  const dataFim = dataFimBruta >= dataSaida ? dataFimBruta : dataSaida;
  const payload: AtualizacaoAgendamento = {};
  const aeronaveId = dados.aeronave_id || selecionada.aeronave_id || "";
  const origem = String(dados.origem || selecionada.origem || "").trim().toUpperCase();
  const destino = String(dados.destino || selecionada.destino || "").trim().toUpperCase();
  const passageiros = Number(dados.numero_passageiros);
  const pilotoId = dados.piloto_id || "";
  const copilotoId = dados.copiloto_id || "";
  const observacoes = dados.observacoes || "";
  const horario = dados.horario_previsto_agendamento
    ? horarioUtc(dataSaida, dados.horario_previsto_agendamento) || null
    : null;

  if (aeronaveId !== (selecionada.aeronave_id || "")) payload.aeronave_id = aeronaveId;
  if (origem !== String(selecionada.origem || "").trim().toUpperCase()) payload.origem = origem;
  if (destino !== String(selecionada.destino || "").trim().toUpperCase()) payload.destino = destino;
  if (dataSaida !== dataSomenteIso(selecionada.data_agendada)) payload.data_agendada = dataSaida;
  const dataFimAtual = dataSomenteIso(selecionada.data_fim) || dataSomenteIso(selecionada.data_agendada);
  if (dataFim !== dataFimAtual) payload.data_fim = dataFim;
  if (dados.horario_previsto_agendamento !== horaParaCampo(selecionada.horario_previsto_agendamento)) {
    payload.horario_previsto_agendamento = horario;
  }
  if (passageiros !== Number(selecionada.numero_passageiros || 1)) payload.numero_passageiros = passageiros;
  const nomes = (dados.passageiros ?? []).slice(0, passageiros).map((nome) => nome.trim()).filter(Boolean);
  if (JSON.stringify(nomes) !== JSON.stringify(selecionada.passageiros ?? [])) payload.passageiros = nomes;
  if (pilotoId !== (selecionada.piloto_id || "")) payload.piloto_id = pilotoId;
  if (copilotoId !== (selecionada.copiloto_id || "")) payload.copiloto_id = copilotoId;
  if (observacoes !== (selecionada.observacoes || "")) payload.observacoes = observacoes;
  return payload;
}
