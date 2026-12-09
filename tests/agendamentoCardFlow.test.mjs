import assert from "node:assert/strict";
import test from "node:test";
import {
  obterAcoesAgendamento,
  statusPermiteAbrirJornada,
  statusPermiteChecklist,
} from "../src/components/agendamento/agendamentoCardFlow.ts";

test("voo aprovado libera checklist, e checklist concluído libera início da jornada", () => {
  const aprovado = { status: "aprovada", checklist_status: null, jornadas_abertas: 0, jornadas_encerradas: 0 };
  assert.equal(statusPermiteChecklist(aprovado.status), true);
  assert.equal(statusPermiteAbrirJornada(aprovado.status), true);
  assert.equal(obterAcoesAgendamento(aprovado, 0).mostrarChecklist, true);
  assert.equal(obterAcoesAgendamento(aprovado, 0).mostrarJornada, false);

  const checklistConcluido = { ...aprovado, checklist_status: "concluido", checklist_itens_respondidos: 12 };
  const acoes = obterAcoesAgendamento(checklistConcluido, 100);
  assert.equal(acoes.mostrarChecklist, true);
  assert.equal(acoes.checklistConcluido, true);
  assert.equal(acoes.mostrarJornada, true);
  assert.equal(acoes.jornadaLabel, "INICIAR JORNADA");
});

test("etapas operacionais mantêm checklist e jornada acessíveis após acionamento e decolagem", () => {
  for (const status of ["acionado", "decolado", "em_rota", "em_voo", "em_solo"]) {
    assert.equal(statusPermiteAbrirJornada(status), true);
    assert.equal(statusPermiteChecklist(status), true);
    const acoes = obterAcoesAgendamento({ status, jornadas_abertas: 1 }, 50);
    assert.equal(acoes.mostrarJornada, true);
    assert.equal(acoes.mostrarChecklist, true);
    assert.equal(acoes.jornadaLabel, "ATUALIZAR HORARIOS");
  }
});

test("solicitação pendente não libera etapas de voo e encerramento preserva somente o histórico", () => {
  assert.equal(statusPermiteAbrirJornada("pendente"), false);
  assert.equal(statusPermiteChecklist("pendente"), false);
  assert.equal(obterAcoesAgendamento({ status: "pendente", jornadas_abertas: 0 }, 0).mostrarJornada, false);
  assert.equal(obterAcoesAgendamento({ status: "pendente", jornadas_abertas: 0 }, 0).mostrarChecklist, false);

  const encerrado = obterAcoesAgendamento({ status: "encerrada", jornadas_encerradas: 1 }, 100);
  assert.equal(statusPermiteAbrirJornada("encerrada"), true);
  assert.equal(statusPermiteAbrirJornada("concluida"), true);
  assert.equal(encerrado.historico, true);
  assert.equal(encerrado.mostrarChecklist, false);
  assert.equal(encerrado.mostrarJornada, false);
});

test("operação só pode ser finalizada após encerrar jornada aberta", () => {
  const aindaAberta = obterAcoesAgendamento({ status: "em_solo", jornadas_abertas: 1, jornadas_encerradas: 0 }, 100);
  const encerrada = obterAcoesAgendamento({ status: "em_solo", jornadas_abertas: 0, jornadas_encerradas: 1 }, 100);
  assert.equal(aindaAberta.podeFinalizar, false);
  assert.equal(encerrada.podeFinalizar, true);
  assert.equal(encerrada.jornadaLabel, "ENCERRAR OPERAÇÃO");
});

test("checklist usa amarelo para fazer, laranja para iniciado e azul para finalizado", () => {
  assert.equal(obterAcoesAgendamento({ status: "aprovada" }, 0).corChecklist, "yellow");
  assert.equal(obterAcoesAgendamento({ status: "aprovada", checklist_status: "em_andamento" }, 35).corChecklist, "orange");
  assert.equal(obterAcoesAgendamento({ status: "aprovada", checklist_status: "concluido", preparacao_pendencias: 2 }, 100).corChecklist, "blue");
});
