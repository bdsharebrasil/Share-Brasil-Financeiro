import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ficha = readFileSync(new URL("../src/components/agendamento/FichaAgendaOperacional.tsx", import.meta.url), "utf8");
const pagina = readFileSync(new URL("../src/pages/Agendamentos.tsx", import.meta.url), "utf8");

test("peso e balanceamento aparece uma única vez no cabeçalho após checklist concluído", () => {
  const cabecalho = ficha.split("function CabecalhoFichaVoo(")[1].split("function MapaPlanejado(")[0];
  assert.match(cabecalho, /dados\.acoes\.checklistConcluido && !dados\.encerrado && \([\s\S]*?<PesoBalanceamentoFicha/);
  assert.equal((ficha.match(/<PesoBalanceamentoFicha\b/g) ?? []).length, 1);
});

test("ficha não oferece novo agendamento, opções ou remoção; calendário mantém novo trecho", () => {
  assert.doesNotMatch(ficha, /Novo agendamento|MenuOpcoesAgenda|aoExcluir|aoNovaPerna|aoNovoAgendamento/);
  assert.match(pagina, /aoNovoTrecho=\{setProximoTrecho\}/);
  assert.match(pagina, /aoNovoAgendamento=\{\(\) => abrirNovoAgendamento\(\)\}/);
});
