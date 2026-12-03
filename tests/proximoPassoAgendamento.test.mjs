import test from "node:test";
import assert from "node:assert/strict";
import { proximoPassoAgendamento } from "../src/components/agendamento/proximoPassoAgendamento.ts";

const confirmado = {
  status: "aprovada", encerrado: false, planejada: false, podeHorarios: false,
  mostraChecklist: true, checklistIniciado: false, podeFinalizar: false, pernaAnteriorEmCurso: false,
};
const passo = (estado) => proximoPassoAgendamento({ ...confirmado, ...estado });

test("depois da aprovação direciona para checklist e libera o acionamento após a preparação", () => {
  assert.equal(passo({ status: "pendente" }).rotulo, "Analisar solicitação");
  assert.equal(passo({}).rotulo, "Iniciar checklist");
  assert.equal(passo({ checklistIniciado: true }).rotulo, "Continuar checklist");
  assert.equal(passo({ podeHorarios: true }).rotulo, "Registrar acionamento");
});

test("a jornada aberta orienta DEP, pouso, corte e encerramento na ordem registrada", () => {
  const horarios = ["horario_ac", "horario_dep", "horario_pouso", "horario_corte"];
  const rotulos = ["Registrar decolagem", "Registrar pouso", "Registrar corte", "Abrir encerramento da jornada"];
  const ultimaPerna = {};
  for (const [i, campo] of horarios.entries()) {
    ultimaPerna[campo] = "2026-12-02T12:00:00Z";
    assert.equal(passo({ podeHorarios: true, ultimaPerna }).rotulo, rotulos[i]);
  }
  assert.equal(passo({ podeHorarios: true, podeFinalizar: true, ultimaPerna }).acao, "finalizar");
  assert.equal(passo({ podeFinalizar: true, temPlanejamento: true }).acao, "planejamento");
  assert.equal(passo({ encerrado: true, podeFinalizar: true }).etapa, "Histórico");
});

test("o próximo voo usa a própria preparação e aguarda pouso e corte da perna anterior", () => {
  assert.equal(passo({ planejada: true, pernaAnteriorEmCurso: true }).acao, "checklist");
  assert.equal(passo({ planejada: true, pernaAnteriorEmCurso: true, podeHorarios: true }).rotulo, "Ver jornada anterior");
  assert.equal(passo({ planejada: true, podeHorarios: true }).rotulo, "Registrar acionamento");
});
