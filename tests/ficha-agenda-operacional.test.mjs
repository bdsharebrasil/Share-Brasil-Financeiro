import test from "node:test";
import assert from "node:assert/strict";
import { listarPernasOperacao, proximoAgenda, tripulacaoDaJornada } from "../src/components/agendamento/agendaOperacionalModel.ts";

const voo = (id, extra = {}) => ({ id, aeronave_id: "a1", status: "aprovada", data_agendada: "2026-12-09", horario_previsto_agendamento: "12:00", criado_em: "2026-12-08T12:00:00Z", ...extra });

test("lista pernas reais da operação em várias datas, sem duplicar registros do histórico", () => {
  const j1 = { id: "j1", numero_jornada: 1, data: "2026-12-08", pernas: [{ id: "p1", numero: 1 }] };
  const j2 = { id: "j2", numero_jornada: 2, data: "2026-12-09", pernas: [{ id: "p2", numero: 1 }, { id: "p3", numero: 2 }] };
  assert.deepEqual(listarPernasOperacao([j2, j1, j2]).map(p => p.id), ["p1", "p2", "p3"]);
});

test("próximo voo inclui etapa confirmada da mesma operação com horário igual ou ausente", () => {
  const raiz = voo("raiz");
  const igual = voo("p1", { solicitacao_origem_id: raiz.id });
  const semHorario = voo("p2", { solicitacao_origem_id: raiz.id, horario_previsto_agendamento: null, criado_em: "2026-12-09T10:00:00Z" });
  assert.equal(proximoAgenda(raiz, [raiz, igual]).id, igual.id);
  assert.equal(proximoAgenda(raiz, [raiz, semHorario]).id, semHorario.id);
  assert.equal(proximoAgenda(igual, [raiz, igual, semHorario]).id, semHorario.id);
});

test("não confunde aeronaves, voos anteriores ou cancelados com o próximo agendamento", () => {
  const raiz = voo("raiz");
  const proximo = voo("p3", { horario_previsto_agendamento: "15:00" });
  assert.equal(proximoAgenda(raiz, [raiz, voo("outro", { aeronave_id: "a2", horario_previsto_agendamento: "13:00" }), voo("cancelado", { status: "cancelada", horario_previsto_agendamento: "13:00" }), voo("antes", { horario_previsto_agendamento: "11:00" }), proximo]).id, proximo.id);
});

test("cada perna mostra a tripulação registrada na sua própria jornada histórica", () => {
  const pic = { tripulante_id: "p1", tripulante_nome: "Comandante A", funcao_tripulante: "PIC" };
  const sic = { tripulante_id: "p2", tripulante_nome: "Copiloto B", funcao_tripulante: "SIC" };
  const j1 = { id: "j1", numero_jornada: 1, data: "2026-12-08", equipe_registrada: [sic, pic, pic], pernas: [{ id: "perna1", numero: 1 }] };
  const j2 = { id: "j2", numero_jornada: 2, data: "2026-12-09", equipe_registrada: [{ ...pic, tripulante_id: "p3", tripulante_nome: "Comandante C" }], pernas: [{ id: "perna2", numero: 1 }] };
  const jornadas = [j2, j1];
  const resultado = listarPernasOperacao(jornadas).map(p => tripulacaoDaJornada(jornadas.find(j => j.id === p.jornadaRegistroId), { piloto_nome: "Escala atual", copiloto_nome: "Outro copiloto" }));
  assert.deepEqual(resultado.map(r => r.pessoas.map(p => p.nome)), [["Comandante A", "Copiloto B"], ["Comandante C"]]);
  assert.ok(resultado.every(r => r.registrada));
});

test("sem tripulação registrada, mostra escala disponível como previsão, sem inventar copiloto", () => {
  const resultado = tripulacaoDaJornada(undefined, { piloto_id: "p1", piloto_nome: "Piloto escalado" });
  assert.equal(resultado.registrada, false);
  assert.deepEqual(resultado.pessoas, [{ id: "p1", nome: "Piloto escalado", funcao: "PIC" }]);
  assert.deepEqual(tripulacaoDaJornada(undefined).pessoas, []);
});

test("compatibilidade com tripulantes da jornada atual antes da atualização do backend", () => {
  const j = { tripulantes: [{ tripulante_id: "p1", tripulante_nome: "Comandante", funcao_tripulante: "PIC" }] };
  assert.equal(tripulacaoDaJornada(j).pessoas[0].nome, "Comandante");
});
