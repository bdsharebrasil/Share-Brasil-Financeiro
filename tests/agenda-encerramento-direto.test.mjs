import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { statusOperacionalAgenda, permissoesEncerramentoAgenda, destinoFinalJornadaEhBase } from "../src/components/agendamento/agendaOperacionalModel.ts";

test("status de voo não retorna Escalado depois da decolagem", () => {
  assert.equal(statusOperacionalAgenda({status:"aprovada",perna_atual_status:"em_voo"}),"em_voo");
  assert.equal(statusOperacionalAgenda({status:"em_voo",perna_atual_status:"programada"}),"em_voo");
  assert.equal(statusOperacionalAgenda({status:"em_solo"}),"em_solo");
  assert.equal(statusOperacionalAgenda({status:"encerrada",perna_atual_status:"em_voo"}),"encerrada");
});

test("encerrar jornada exige POU/COR de todas as pernas; operação exige jornadas encerradas e ausência de planejamento", () => {
  const op={status:"em_solo"};
  const perna={horario_pouso:"2026-12-09T12:00:00Z",horario_corte:"2026-12-09T12:10:00Z"};
  const j={status:"em_andamento",pernas:[perna]};
  assert.deepEqual(permissoesEncerramentoAgenda(j,op),{jornada:true,operacao:false});
  assert.equal(permissoesEncerramentoAgenda({...j,pernas:[perna,{...perna,horario_corte:null}]},op).jornada,false);
  assert.deepEqual(permissoesEncerramentoAgenda({...j,status:"encerrada"},op),{jornada:false,operacao:true});
  assert.equal(permissoesEncerramentoAgenda({...j,status:"encerrada",historico:[j]},op).operacao,false);
  assert.equal(permissoesEncerramentoAgenda({...j,status:"encerrada"},{...op,pernas_planejadas:[{status:"PLANEJADA"}]}).operacao,false);
  assert.deepEqual(permissoesEncerramentoAgenda(null,op),{jornada:false,operacao:false});
});

test("identifica retorno à base pelo destino da última perna, sem depender de maiúsculas/minúsculas", () => {
  const jornada = { status: "encerrada", pernas: [{ destino: "SN9T" }, { destino: " SIAQ " }] };
  assert.equal(destinoFinalJornadaEhBase(jornada, "siaq"), true);
  assert.equal(destinoFinalJornadaEhBase(jornada, "SN9T"), false);
  assert.equal(destinoFinalJornadaEhBase(jornada, null), false);
  assert.equal(destinoFinalJornadaEhBase({ status: "encerrada", pernas: [] }, "SIAQ"), false);
  assert.equal(destinoFinalJornadaEhBase(null, "SIAQ"), false);
});

test("cards e tabela usam o mesmo AnimatedBadge e a ficha não duplica encerramento", async () => {
  const root=new URL("../src/components/agendamento/",import.meta.url);
  const [cal,lista,ficha,prep,jornada]=await Promise.all(["AgendamentoCalendario.tsx","ListaAgendaOperacional.tsx","FichaAgendaOperacional.tsx","../preparacao/PreparacaoVoo.tsx","JornadaVoo.tsx"].map(p=>readFile(new URL(p,root),"utf8")));
  assert.equal((cal.match(/<StatusAgenda\b(?=[^>]*\bitem=\{flight\})[^>]*\/?\s*>/g)||[]).length,3);
  assert.match(lista,/<AnimatedBadge\b(?=[^>]*\bsize="sm")(?=[^>]*\bstatus=\{cor\})[^>]*>/);
  assert.equal((ficha.match(/Deseja encerrar essa jornada\?/g)||[]).length,1);
  assert.match(ficha,/aoFinalizar\s*\(\s*operacao\s*\)/);
  assert.match(ficha,/const\s+retornoBaseElegivel\s*=\s*dados\.podeEncerrarOperacao\s*&&\s*destinoFinalJornadaEhBase\(\s*dados\.consultaJornada\.data,\s*aeronave\?\.base\s*\)/);
  assert.match(jornada,/!incorporadoNaFicha && !modoHistorico && pernaCortada/);
  assert.match(prep, /\{!abaUnica\s*&&\s*\([\s\S]*?Briefing PDF/);
});
