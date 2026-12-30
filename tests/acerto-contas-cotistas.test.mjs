import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lerAcertoCotistas } from "../src/lib/acerto-contas-cotistas.ts";

const balanco = (saldoA) => ({
  inicio: "2026-08-01", fim: "2026-10-31", matrizBruta: {}, linhas: [], despesas: [], avisos: [], avisosDetalhados: [],
  saldos: [
    { id: "a", nome: "Cotista A", dominio: "CLIENTES", devidoCentavos: 500_000, pagoCentavos: 500_000 + saldoA, emAbertoCentavos: 0, saldoCentavos: saldoA },
    { id: "b", nome: "Cotista B", dominio: "CLIENTES", devidoCentavos: 500_000, pagoCentavos: 500_000 - saldoA, emAbertoCentavos: 0, saldoCentavos: -saldoA },
  ],
  compensacoes: [{ deId: "b", paraId: "a", valorCentavos: saldoA }],
});
const acerto = {
  versao: 1, meses: ["2026-09", "2026-10"], inicio: "2026-09-01", fim: "2026-10-31",
  periodo: balanco(100_000), acumulado: balanco(500_000),
};

test("acerto do período e acumulado chegam prontos do backend, sem alteração", () => {
  const resultado = lerAcertoCotistas(acerto, ["2026-10", "2026-09", "2026-10"]);
  assert.equal(resultado.erro, null);
  assert.equal(resultado.fim, "2026-10-31");
  assert.equal(resultado.balanco, acerto.periodo);
  assert.equal(resultado.acumulado, acerto.acumulado);
});

test("acerto de outros meses não é exibido enquanto o painel recarrega", () => {
  const resultado = lerAcertoCotistas(acerto, ["2026-10"]);
  assert.equal(resultado.balanco, null);
  assert.equal(resultado.acumulado, null);
  assert.match(resultado.erro, /atualizando/i);
});

test("erro informado pelo backend é mostrado no lugar do acerto", () => {
  const resultado = lerAcertoCotistas(null, ["2026-10"], "Falha nos rateios");
  assert.equal(resultado.balanco, null);
  assert.equal(resultado.erro, "Falha nos rateios");
});

test("avisos do fechamento mostram os rateios relacionados sem expandir", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /balancoPeriodo\.avisosDetalhados/);
  assert.doesNotMatch(componente, /<details\b/);
  assert.match(componente, /despesa\.descricao/);
  assert.match(componente, /parte de \{money\(rateio\.valorCentavos\)\}/);
});

test("sem acerto do backend não apresenta resultado como confiável", () => {
  assert.match(lerAcertoCotistas(null, ["2026-10"]).erro, /não está disponível/i);
  assert.match(lerAcertoCotistas(acerto, []).erro, /selecione ao menos um mês/i);
});

test("resumo apresenta transferências ordenadas e simulador sem persistência", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /Quem deve a quem/);
  assert.match(componente, /Quem paga/);
  assert.match(componente, /Quem recebe/);
  assert.match(componente, /Simular próxima despesa/i);
  assert.match(componente, /Prévia sem gravar lançamentos ou pagamentos/);
  assert.ok(componente.includes("z.valorCentavos - a.valorCentavos"));
  assert.ok(componente.includes("simularProximaDespesa(balanco, valorCentavos, pesos)"));
});

test("card Quem deve a quem apresenta matriz devedor por credor", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /const matrizAcerto = participantes\.map/);
  assert.match(componente, /Matriz do acerto: linhas são quem paga e colunas são quem recebe/);
  assert.match(componente, /aria-label="Matriz de acerto entre cotistas"/);
  assert.match(componente, /item\.deId === devedor\.id && item\.paraId === credor\.id/);
  assert.match(componente, /className="overflow-x-auto rounded-lg border border-border"/);
  assert.match(componente, /className="w-full text-xs" aria-label="Matriz de acerto entre cotistas"/);
  assert.match(componente, /rounded-xl border border-border bg-card p-5/);
  assert.doesNotMatch(componente, /\bacx-/);
});

test("simulador de próxima despesa exibe direcionamento e parâmetros da referência", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /DIRECIONAMENTO RECOMENDADO/);
  assert.match(componente, /Categoria/);
  assert.match(componente, /Regra de rateio/);
  assert.match(componente, /Quem paga \(simular\)/);
  assert.match(componente, /Atribuir 100% para um cotista específico/);
  assert.match(componente, /setCategoriaSimulada/);
  assert.match(componente, /className="grid grid-cols-1 gap-3 sm:grid-cols-2"/);
  assert.match(componente, /rounded-xl border border-amber-500\/35 bg-amber-500\/10 p-3\.5/);
  assert.match(componente, /const FIELD_CLS =[\s\S]*?rounded-lg border border-input bg-background/);
});

test("tela informa a base exibida e que o PDF traz só o período", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /Soma os meses anteriores\. O PDF mostra só/);
  assert.match(componente, /Mesmo período do PDF, sem saldo de meses anteriores/);
});

test("balanço final exibe cenários individuais, sem total agregado ou acordeões", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /Acerto do mês/);
  assert.match(componente, /Acerto acumulado/);
  assert.match(componente, /Balanço Final/);
  assert.match(componente, /simulacao\.dados\.cenarios\.map/);
  assert.match(componente, /cenario\.compensacoes/);
  assert.match(componente, /cenario\.saldos/);
  assert.doesNotMatch(componente, /Total de transferências sugeridas|Acerto projetado|<details\b|Concilie os avisos antes de simular/);
});
