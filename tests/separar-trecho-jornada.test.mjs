import test from "node:test";
import assert from "node:assert/strict";
import { dataDoTrecho, podeAbrirJornadaNoTrecho } from "../src/components/agendamento/agendaOperacionalModel.ts";

const cortada = (id, dia) => ({ id, horario_ac: `${dia}T12:25:00Z`, horario_dep: `${dia}T12:32:00Z`, horario_pouso: `${dia}T13:15:00Z`, horario_corte: `${dia}T13:20:00Z` });

test("o trecho mostra o dia em que voou, não o dia em que a jornada começou", () => {
  assert.equal(dataDoTrecho(cortada("t2", "2026-12-30"), "2026-12-26"), "2026-12-30");
  assert.equal(dataDoTrecho({ horario_ac: null }, "2026-12-26"), "2026-12-26");
  assert.equal(dataDoTrecho({ horario_ac: "12:25" }, "2026-12-26T00:00:00Z"), "2026-12-26");
});

test("só abre nova jornada a partir do segundo trecho, com os anteriores cortados e a jornada aberta", () => {
  const pernas = [cortada("t1", "2026-12-26"), cortada("t2", "2026-12-30")];
  assert.equal(podeAbrirJornadaNoTrecho({ status: "em_solo", pernas }, "t2"), true);
  assert.equal(podeAbrirJornadaNoTrecho({ status: "em_solo", pernas }, "t1"), false);
  assert.equal(podeAbrirJornadaNoTrecho({ status: "encerrada", pernas }, "t2"), false);
  assert.equal(podeAbrirJornadaNoTrecho({ status: "em_solo", pernas: [{ ...pernas[0], horario_corte: null }, pernas[1]] }, "t2"), false);
  assert.equal(podeAbrirJornadaNoTrecho({ status: "em_solo", pernas: [pernas[0], { id: "t2", horario_ac: null }] }, "t2"), false);
  assert.equal(podeAbrirJornadaNoTrecho(null, "t2"), false);
});
