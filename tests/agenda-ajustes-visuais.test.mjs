import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("ficha consulta o estado persistido do item plano_voo e omite os cards", async () => {
  const ficha = await readFile(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx",import.meta.url),"utf8");
  const estado = await readFile(new URL("../src/components/agendamento/estadoPlanoPreparacao.ts",import.meta.url),"utf8");
  assert.match(estado,/itens\?\.plano_voo\?\.estado === "CONCLUIDO"/);
  assert.match(ficha,/const planoAprovado =\s*Boolean\(plano\) &&\s*!consultaPreparacao\.isError &&\s*planoConferidoNaPreparacao\(consultaPreparacao\.data\)/);
  assert.match(ficha,/planoAprovado\s*\?\s*"Plano conferido no checklist"/);
  assert.doesNotMatch(ficha,/Combustível do plano/);
  assert.match(ficha,/<JornadaVoo\s+incorporadoNaFicha/);
});
test("histórico preserva o retorno às pastas", async () => {
  const historico = await readFile(new URL("../src/components/agendamento/HistoricoAgenda.tsx",import.meta.url),"utf8");
  const pagina = await readFile(new URL("../src/pages/Agendamentos.tsx",import.meta.url),"utf8");
  assert.match(historico,/Voltar às pastas/);
  assert.match(pagina,/<HistoricoAgenda\b[^>]*itens=\{agendaCompleta\}/);
});
test("ficha de voo apresenta a navegação como etapas circulares", async () => {
  const ficha = await readFile(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx",import.meta.url),"utf8");
  const estilos = await readFile(new URL("../src/pages/agendamentos-screen.css",import.meta.url),"utf8");
  assert.match(ficha,/role="tablist"/);
  assert.match(ficha,/data-erp-step=""/);
  assert.doesNotMatch(estilos,/\.agenda-shell button:is\(\[aria-pressed="true"\]/);
  assert.match(ficha,/left-\[12\.5%\] right-\[12\.5%\] top-4 h-px bg-border/);
  assert.match(ficha,/rounded-full border-2/);
  assert.match(ficha,/indice \+ 1/);
  assert.match(ficha,/group-focus-visible:ring-2/);
  assert.match(estilos,/\.agenda-shell button\.agenda-step-button\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none;[^}]*background-color:\s*transparent;/);
});
test("ficha omite o resumo redundante de horários e aeronave", async () => {
  const ficha = await readFile(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx",import.meta.url),"utf8");
  assert.doesNotMatch(ficha,/Janela prevista \(UTC\)|Horários reais \(UTC\)|Aeronave alocada/);
});
test("ficha não sinaliza plano aprovado sem plano salvo nem duplica dados do voo", async () => {
  const ficha = await readFile(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx",import.meta.url),"utf8");
  assert.doesNotMatch(ficha,/Plano de voo aprovado/);
  assert.match(ficha,/Boolean\(plano\) &&/);
  assert.doesNotMatch(ficha,/Ver detalhes do voo/);
  assert.match(ficha,/Dados do voo/);
  assert.match(ficha,/dados\.passo\.rotulo !== "Registrar acionamento"/);
});
test("horários e jornada ficam na aba de pernas, fora da preparação", async () => {
  const ficha = await readFile(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx",import.meta.url),"utf8");
  const inicioJornada = ficha.indexOf("function ConteudoAbaJornada");
  const inicioPerna = ficha.indexOf("function ConteudoAbaPerna", inicioJornada);
  const inicioProxima = ficha.indexOf("function ConteudoAbaProximoVoo", inicioPerna);
  const jornada = ficha.slice(inicioJornada, inicioPerna);
  const perna = ficha.slice(inicioPerna, inicioProxima);
  assert.match(jornada,/Horários e jornada/);
  assert.match(jornada,/<JornadaVoo/);
  assert.doesNotMatch(perna,/Horários e jornada|<JornadaVoo/);
});
test("cartas de alta e baixa não usam mapas genéricos como substituto", async () => {
  const mapa = await readFile(new URL("../src/components/agendamento/MapaAgendaCamadas.tsx",import.meta.url),"utf8");
  const carta = mapa.slice(mapa.indexOf('if (modo === "alta" || modo === "baixa")'), mapa.indexOf('if (modo === "terrestre")'));
  assert.ok(mapa.includes('/api/cartas/enrc/${modo}/{z}/{x}/{y}'));
  assert.match(carta,/sources:\s*\{\s*carta: raster\(TILES_ENRC\(modo\)/);
  assert.doesNotMatch(carta,/OpenStreetMap|arcgisonline/i);
  assert.match(mapa,/Não foi possível carregar a carta/);
});
