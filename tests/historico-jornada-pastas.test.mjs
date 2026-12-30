import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL("../src/components/agendamento/", import.meta.url);

test("histórico de jornadas usa pastas visuais e lista as pernas como itens internos", async () => {
  const jornada = await readFile(new URL("JornadaVoo.tsx", base), "utf8");
  assert.match(jornada, /FolderOpen/);
  assert.match(jornada, /Folder size=\{48\}/);
  assert.match(jornada, /grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4/);
  assert.match(jornada, /Itens da jornada/);
  assert.match(jornada, /FileText size=\{15\}/);
  assert.match(jornada, /\{perna\.origem\} → \{perna\.destino\}/);
});

test("histórico somente leitura mostra trechos e total sem o resumo de operação concluída", async () => {
  const jornada = await readFile(new URL("JornadaVoo.tsx", base), "utf8");

  assert.match(jornada, /somenteLeitura\s*\?\s*<TabelaHistoricoJornadas jornadas=\{jornadas\} item=\{item\} \/>/);
  assert.match(jornada, /aria-expanded=\{expandida\}/);
  assert.match(jornada, /Trecho \{perna\.numero\} · \{perna\.origem\} → \{perna\.destino\}/);
  assert.match(jornada, /Total de horas da jornada/);
  assert.doesNotMatch(jornada, /ResumoJornadaOperacaoCard|Operação concluída · histórico|Jornada realizada/);
});

test("tabela do histórico replica as colunas do painel e mantém os dados sem apuração explícita", async () => {
  const jornada = await readFile(new URL("JornadaVoo.tsx", base), "utf8");

  for (const coluna of [
    "Data",
    "Tripulante / base",
    "Aeronave / etapa",
    "Apres. → encerr. (local)",
    "Voo / noturno",
    "Jornada / limite",
    "Repouso (Art. 48)",
    "Fora / pernoite",
    "Origem",
    "Status",
  ]) {
    assert.ok(jornada.includes(coluna), `coluna ausente: ${coluna}`);
  }
  assert.match(jornada, /Noturno não aferido/);
  assert.match(jornada, /Pernoite não aferido/);
  assert.match(jornada, /horaLocalHistorico\(apresentacao\)/);
});

test("acompanhamento informa rota e horários da última perna registrada", async () => {
  const acompanhamento = await readFile(new URL("AcompanhamentoVooAgendado.tsx", base), "utf8");
  assert.match(acompanhamento, /const ultimaPerna = voo\?\.pernas\?\.length \? voo\.pernas\[voo\.pernas\.length - 1\] : voo\?\.perna_atual/);
  assert.match(acompanhamento, /Última perna registrada/);
  assert.match(acompanhamento, /ultimaPerna\?\.origem \|\| item\.origem/);
  assert.match(acompanhamento, /ultimaPerna\?\.destino \|\| item\.destino/);
  for (const horario of ["horario_ac", "horario_dep", "horario_pouso", "horario_corte"]) {
    assert.ok(acompanhamento.includes(`ultimaPerna?.${horario}`), `deve mostrar ${horario}`);
  }
});
