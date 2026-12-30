import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { filtrarAgenda, agruparHistoricoAgenda, proximoAgenda, emVooAgenda, horaAgenda, instanteAgenda, duracaoAgenda, trechoExibidoAgenda } from "../src/components/agendamento/agendaOperacionalModel.ts";
import { vooEmAbertoAgenda, vooVisivelNoPeriodo, vooVisivelForaDoPeriodo, vooNaoEncerradoAgenda, acoesVooProgramado, CLASSE_TOM_STATUS } from "../src/components/agendamento/agendamentoFluxo.ts";

const voo = (id, overrides = {}) => ({
  id, status: "aprovada", aeronave_id: "a1", cliente_id: "c1", cliente_razao_social: "Cliente A",
  origem: "SBGR", destino: "SBRJ", data_agendada: "2026-11-27", data_fim: "2026-11-27",
  horario_previsto_agendamento: "14:00", ...overrides,
});
test("lista inicial não mistura histórico com agenda e filtros respeitam status reais", () => {
  const itens = [voo("p",{status:"PENDENTE"}),voo("f",{data_agendada:"2026-11-28",data_fim:"2026-11-28"}),voo("c"),voo("h",{status:"encerrada"}),voo("o",{status:"em_voo"})];
  assert.deepEqual(filtrarAgenda(itens,"todos","2026-11-27").map(v=>v.id),["c","o","p","f"]);
  assert.deepEqual(filtrarAgenda(itens,"dia","2026-11-27").map(v=>v.id),["c","o"]);
  assert.deepEqual(filtrarAgenda(itens,"confirmados","2026-11-27").map(v=>v.id),["c","f"]);
  assert.deepEqual(filtrarAgenda(itens,"pendentes","2026-11-27").map(v=>v.id),["p"]);
  assert.equal(emVooAgenda(voo("h",{status:"encerrada",perna_atual_status:"em_voo"})),false);
});
test("agenda abre no calendário em lista e mantém operações abertas fora do período", async () => {
  const emOperacao = voo("op", {
    status: "em_voo",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  const checklistPendente = voo("checklist", {
    status: "aprovada",
    checklist_status: "rascunho",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  const checklistConcluido = voo("checklist-concluido", {
    status: "aprovada",
    checklist_status: "concluido",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  const vooAntigo = voo("antigo", {
    status: "encerrada",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  const vooComPernaAtiva = voo("perna-ativa", {
    status: "pendente",
    perna_atual_status: "em_solo",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  const vooEncerradoComStatusDesatualizado = voo("encerrado-perna-ativa", {
    status: "encerrada",
    perna_atual_status: "em_solo",
    data_agendada: "2026-11-20",
    data_fim: "2026-11-20",
  });
  assert.equal(vooVisivelNoPeriodo(emOperacao, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooVisivelNoPeriodo(emOperacao, "2026-11-20", "2026-11-20"), true);
  assert.equal(vooVisivelNoPeriodo(checklistPendente, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooVisivelNoPeriodo(checklistPendente, "2026-11-20", "2026-11-20"), true);
  assert.equal(vooVisivelNoPeriodo(checklistConcluido, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooVisivelNoPeriodo(vooAntigo, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooVisivelForaDoPeriodo(emOperacao, "2026-12-09", "2026-12-09"), true);
  assert.equal(vooVisivelForaDoPeriodo(checklistPendente, "2026-12-09", "2026-12-09"), true);
  assert.equal(vooVisivelForaDoPeriodo(checklistConcluido, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooVisivelForaDoPeriodo(vooAntigo, "2026-12-09", "2026-12-09"), false);
  assert.equal(vooEmAbertoAgenda(emOperacao), true);
  assert.equal(vooEmAbertoAgenda(checklistPendente), true);
  assert.equal(vooEmAbertoAgenda(checklistConcluido), false);
  assert.equal(vooEmAbertoAgenda(vooAntigo), false);
  assert.equal(vooEmAbertoAgenda(vooComPernaAtiva), true);
  assert.equal(vooEmAbertoAgenda(vooEncerradoComStatusDesatualizado), false);

  const pagina = await readFile(new URL("../src/pages/Agendamentos.tsx", import.meta.url), "utf8");
  const calendario = await readFile(new URL("../src/components/agendamento/AgendamentoCalendario.tsx", import.meta.url), "utf8");
  const shell = await readFile(new URL("../src/components/agendamento/AgendamentoShell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(pagina, /visualizacaoAgenda|<ListaAgenda\b/);
  assert.match(calendario, /useState<"lista-periodos" \| "grade-calendario">\("lista-periodos"\)/);
  assert.match(calendario, /Aprovados e escalados/);
  assert.match(calendario, /Tripulação definida e confirmada/);
  assert.match(calendario, /<th[^>]*>Partida<\/th>/);
  assert.match(calendario, /<th[^>]*>Chegada<\/th>/);
  assert.match(calendario, /Operações abertas fora do período/);
  assert.match(calendario, /periodo === "Em aberto"\s*\?\s*todosVoos\.filter\(\(voo\) => voo\.status !== "pendente" && vooNaoEncerradoAgenda\(voo\)\)/);
  const listaEmAberto = [emOperacao, checklistPendente, checklistConcluido, vooAntigo, vooComPernaAtiva, vooEncerradoComStatusDesatualizado]
    .filter((item) => item.status !== "pendente" && vooNaoEncerradoAgenda(item));
  assert.deepEqual(listaEmAberto.map((item) => item.id), ["op", "checklist", "checklist-concluido"]);
  assert.equal(vooNaoEncerradoAgenda(checklistConcluido), true);
  assert.equal(vooNaoEncerradoAgenda(vooAntigo), false);
  assert.doesNotMatch(calendario, /Lista operacional/);
  assert.ok(calendario.indexOf('aria-label={mostrarBusca ? "Fechar busca"') < calendario.indexOf('aria-label="Período dos voos"'));
  assert.match(calendario, /<MenuOpcoesAgenda/);
  assert.doesNotMatch(calendario, /Detalhes/);
  assert.match(shell, /area === "agenda" && !detalhe/);
  assert.match(shell, /Novo agendamento/);
  assert.doesNotMatch(pagina, /Visualização da agenda de voos/);
});
test("próximo agendamento usa a aeronave e ordem temporal, sem incluir pendências ou voo anterior", () => {
  const atual = voo("atual");
  const seguinte = voo("seguinte",{horario_previsto_agendamento:"17:00",solicitacao_origem_id:"atual"});
  const itens = [atual,voo("cedo",{horario_previsto_agendamento:"12:00"}),voo("outra",{aeronave_id:"a2",horario_previsto_agendamento:"15:00"}),voo("p",{status:"pendente",horario_previsto_agendamento:"15:30"}),seguinte,voo("tarde",{horario_previsto_agendamento:"19:00"})];
  assert.equal(proximoAgenda(atual,itens)?.id,"seguinte");
  assert.equal(proximoAgenda(voo("sem",{aeronave_id:null}),itens),null);
  const futuroSemHora=voo("amanha",{data_agendada:"2026-11-28",data_fim:"2026-11-28",horario_previsto_agendamento:null});
  assert.equal(proximoAgenda(voo("sem-hora",{horario_previsto_agendamento:null}),[seguinte,futuroSemHora])?.id,"amanha");
});
test("cards de voo escalado mostram o trecho agendado, não a perna atual da operação", async () => {
  const ida = voo("ida", {
    origem: "SIAQ", destino: "SWHP", horario_previsto_agendamento: "10:30Z",
    trecho_agendado_origem: "SIAQ", trecho_agendado_destino: "SWHP",
    trecho_agendado_dep: "10:30Z", trecho_agendado_pouso: "11:14Z",
    perna_atual_origem: "SWHP", perna_atual_destino: "SIAQ",
    perna_atual_horario_dep: "15:47Z", perna_atual_horario_pouso: null,
  });
  assert.deepEqual(trechoExibidoAgenda(ida), {
    origem: "SIAQ", destino: "SWHP", dep: "10:30Z", pouso: "11:14Z",
  });
  const calendario = await readFile(new URL("../src/components/agendamento/AgendamentoCalendario.tsx", import.meta.url), "utf8");
  assert.match(calendario, /const trecho = trechoExibidoAgenda\(flight\);\s*const operacaoRaiz/);
  assert.match(calendario, /<StatusAgenda item=\{flight\} trecho operacao=\{operacaoRaiz\} \/>/);
  assert.match(calendario, /statusLinhaAgenda\(voo, raiz\)/);
  assert.match(calendario, /\["jornada_encerrada", "trecho_encerrado"/);
});
test("histórico agrupa clientes e sócios por suas identidades, sem misturar cotistas", () => {
  const grupos = agruparHistoricoAgenda([voo("a",{status:"concluida"}),voo("b",{status:"encerrada",cliente_id:null,socio_id:"s1"}),voo("c",{status:"cancelada",cliente_id:"c2",cliente_razao_social:"Cliente A"}),voo("ativo")],[{id:"c1",nome:"Cliente A"},{id:"c2",nome:"Cliente A"}],[{id:"s1",cliente_id:"c1"}]);
  assert.deepEqual(grupos.find(([id])=>id==="cliente:c1")[1].reservas.map(reserva=>reserva.solicitacao.id),["a"]);
  assert.deepEqual(grupos.find(([id])=>id==="socio:s1")[1].reservas.map(reserva=>reserva.solicitacao.id),["b"]);
  assert.equal(grupos.find(([id])=>id==="cliente:c2")[1].reservas.length,1);
  assert.equal(grupos.length,3);
});
test("histórico reúne os agendamentos da reserva sob a solicitação original", () => {
  const grupos = agruparHistoricoAgenda([
    voo("reserva",{status:"concluida"}),
    voo("perna-1",{status:"encerrada",solicitacao_origem_id:"reserva",data_agendada:"2026-11-28",origem:"SBRJ",destino:"SBSP"}),
    voo("perna-2",{status:"aprovada",solicitacao_origem_id:"reserva",data_agendada:"2026-11-29",origem:"SBSP",destino:"SBCF"}),
    voo("outra",{status:"cancelada"}),
  ]);
  const reservas = grupos.find(([id])=>id==="cliente:c1")[1].reservas;
  assert.equal(reservas.length,2);
  assert.equal(reservas[0].id,"reserva");
  assert.equal(reservas[0].solicitacao.id,"reserva");
  assert.deepEqual(reservas[0].agendamentos.map(item=>item.id),["reserva","perna-1","perna-2"]);
});
test("histórico apresenta cada cliente como uma pasta em grade responsiva", async () => {
  const tela = await readFile(new URL("../src/components/agendamento/HistoricoAgenda.tsx", import.meta.url), "utf8");
  assert.match(tela, /grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4/);
  assert.match(tela, /<Folder size=\{24\}/);
  assert.match(tela, /Voltar às pastas/);
  assert.match(tela, /pasta\?\.reservas\.flatMap\(r => r\.agendamentos\)/);
  assert.match(tela, /historicoAgenda\(item\)\s*&&\s*!cobertos\.has\(item\.id\)/);
});
test("UTC e duração sem dados permanecem explícitos", () => {
  assert.equal(horaAgenda("2026-11-27T14:00:00-03:00"),"17:00Z");
  assert.equal(instanteAgenda("2026-11-27","14:00"),Date.parse("2026-11-27T14:00:00Z"));
  assert.equal(instanteAgenda("2026-11-27",null),null);
  assert.equal(duracaoAgenda(null),"—");
  assert.equal(duracaoAgenda(65),"1h 05min");
});

test("opções dos voos programados respeitam o status e não reabrem operações encerradas", () => {
  const nenhum = { agendarProxima:false, encerrarOperacao:false, registrarHorarios:false, atualizarHorarios:false, escalar:false };
  const escalado = voo("v", { piloto_id:"pic" });
  assert.deepEqual(acoesVooProgramado(escalado), { ...nenhum, registrarHorarios:true });
  const jornadaEncerrada = voo("v", { status:"em_solo", jornadas_abertas:0, jornadas_encerradas:1, piloto_id:"pic" });
  assert.deepEqual(acoesVooProgramado(jornadaEncerrada), { ...nenhum, agendarProxima:true, encerrarOperacao:true });
  assert.deepEqual(acoesVooProgramado({ ...jornadaEncerrada, status:"encerrada" }), nenhum);
  assert.deepEqual(acoesVooProgramado(escalado, { ...jornadaEncerrada, status:"encerrada" }), nenhum);
  assert.deepEqual(acoesVooProgramado(voo("f", { solicitacao_origem_id:"v", piloto_id:"pic" }), jornadaEncerrada), { ...nenhum, registrarHorarios:true });
  assert.deepEqual(acoesVooProgramado({ ...jornadaEncerrada, pernas_planejadas:[{ status:"PLANEJADA" }] }), { ...nenhum, agendarProxima:true });
  assert.deepEqual(acoesVooProgramado(voo("v", { status:"em_voo", jornadas_abertas:1 })), { ...nenhum, atualizarHorarios:true });
  assert.deepEqual(acoesVooProgramado(voo("v", { status:"aprovada" })), { ...nenhum, escalar:true });
});

test("calendário neutro e cabeçalhos usam pares de cores do tema; lista não exibe tempo de voo", async () => {
  const calendario = await readFile(new URL("../src/components/agendamento/AgendamentoCalendario.tsx", import.meta.url), "utf8");
  const escala = await readFile(new URL("../src/components/agendamento/EscalaCalendario.tsx", import.meta.url), "utf8");
  const historico = await readFile(new URL("../src/components/agendamento/HistoricoAgenda.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../src/pages/agendamentos-screen.css", import.meta.url), "utf8");
  assert.equal(CLASSE_TOM_STATUS.neutro, "border-border bg-secondary text-foreground");
  assert.match(escala, /agenda-escala-cabecalho/);
  assert.doesNotMatch(escala, /bg-\[rgba\(171,194,240/);
  assert.match(css, /background: var\(--erp-section-head\);\s*color: var\(--erp-section-text\)/);
  assert.doesNotMatch(calendario, />Tempo de voo<\/th>/);
  assert.match(calendario, /colSpan=\{8\}/);
  assert.match(historico, /primeiroNome\(p.nome\)/);
  assert.doesNotMatch(historico, /sobrenome\(p.nome\)/);
  assert.match(calendario, /acoesVooProgramado\(flight, raiz\)/);
  assert.match(calendario, /acoesVooProgramado\(flight, operacaoRaiz\)/);
});
