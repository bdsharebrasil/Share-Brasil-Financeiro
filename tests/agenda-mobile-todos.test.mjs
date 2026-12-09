import test from "node:test";
import assert from "node:assert/strict";
import { vooNaoEncerradoAgenda } from "../src/components/agendamento/agendamentoFluxo.ts";
import { readFileSync } from "node:fs";
test("Todos inclui voos ativos independentemente de data, checklist e jornada", () => {
 for (const status of ["pendente","aprovada","escalada","em_voo","em_solo","acionado"]) {
  assert.equal(vooNaoEncerradoAgenda({status, data_agendada:"2020-01-01", checklist_status:"concluido", jornadas_abertas:0}), true, status);
 }
 for (const status of ["ENCERRADA","encerrado","concluída","concluida","cancelada","reprovada","excluida"]) assert.equal(vooNaoEncerradoAgenda({status}),false,status);
});
test("agenda mobile tem lista de cartões sem tabela horizontal e Todos usa status", () => {
 const f=readFileSync(new URL("../src/components/agendamento/AgendamentoCalendario.tsx",import.meta.url),"utf8");
 const c=readFileSync(new URL("../src/pages/agendamentos-screen.css",import.meta.url),"utf8");
 assert.match(f,/todosVoos.filter\(vooNaoEncerradoAgenda\)/);
 assert.match(f,/agenda-voos-mobile/);
 assert.match(c,/\.agenda-voos-desktop \{ display: none; \}/);
});
