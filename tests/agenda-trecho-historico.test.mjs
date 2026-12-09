import test from "node:test";
import assert from "node:assert/strict";
import { trechoExibidoAgenda, statusLinhaAgenda, historicoAgenda, statusOperacionalAgenda } from "../src/components/agendamento/agendaOperacionalModel.ts";
test("primeiro trecho encerrado não usa rota e horários da última jornada", () => {
 const voo={status:"em_solo",origem:"SIAQ",destino:"SN9T",trecho_agendado_origem:"SIAQ",trecho_agendado_destino:"SBQG",trecho_agendado_dep:"13:13",trecho_agendado_pouso:"13:53",trecho_agendado_status:"concluida",perna_atual_horario_dep:"13:05",perna_atual_horario_pouso:"13:30"};
 assert.deepEqual(trechoExibidoAgenda(voo),{origem:"SIAQ",destino:"SBQG",dep:"13:13",pouso:"13:53"});
 assert.equal(statusLinhaAgenda(voo),"jornada_encerrada");
 assert.equal(historicoAgenda(voo),false);
 assert.equal(statusOperacionalAgenda({...voo,status:"decolado"}),"decolado");
 assert.equal(statusLinhaAgenda({...voo,status:"encerrada"}),"encerrada");
});

test("status distingue jornada encerrada de operação encerrada", () => {
 const operacao={id:"raiz",status:"em_solo",jornadas_encerradas:1,jornadas_abertas:0};
 const trecho={id:"trecho",solicitacao_origem_id:"raiz",status:"encerrada"};
 assert.equal(statusLinhaAgenda(trecho,operacao),"jornada_encerrada");
 assert.equal(statusLinhaAgenda(trecho,{...operacao,status:"encerrada"}),"encerrada");
});
