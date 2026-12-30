import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calcularAcertoContasCotistas, calcularAcertoAcumuladoCotistas } from "../src/lib/acerto-contas-cotistas.ts";

const fontes = {
  versao: 1,
  aeronaveId: "aeronave-1",
  participantes: [
    { id: "a", nome: "Cotista A", dominio: "CLIENTES" },
    { id: "b", nome: "Cotista B", dominio: "CLIENTES" },
  ],
  rateios: [
    {
      id: "CLIENTE:rateio-a", participanteId: "a", dominio: "CLIENTES", origemChave: "CLIENTE:lancamento-1",
      competencia: "2026-08-01", categoria: "Hangaragem", descricao: "Hangaragem", tipo: "FIXO",
      devido: 500_000, pagoReal: 500_000, pagadorId: "a", direto: true, dataPagamento: "2026-08-10", status: "PAGO_DIRETAMENTE",
    },
    {
      id: "CLIENTE:rateio-b", participanteId: "b", dominio: "CLIENTES", origemChave: "CLIENTE:lancamento-1",
      competencia: "2026-08-01", categoria: "Hangaragem", descricao: "Hangaragem", tipo: "FIXO",
      devido: 500_000, pagoReal: 500_000, pagadorId: "a", direto: true, dataPagamento: "2026-08-10", status: "PAGO_DIRETAMENTE",
    },
  ],
  pagamentos: [
    { id: "pagamento-a", rateioId: "CLIENTE:rateio-a", pagadorId: "a", valor: 500_000, data: "2026-08-10", status: "CONFIRMADO", tipoPagador: "COTISTA" },
    { id: "pagamento-b", rateioId: "CLIENTE:rateio-b", pagadorId: "a", valor: 500_000, data: "2026-08-10", status: "CONFIRMADO", tipoPagador: "COTISTA" },
    { id: "pagamento-fora-do-corte", rateioId: "CLIENTE:rateio-b", pagadorId: "b", valor: 1, data: "2026-11-01", status: "CONFIRMADO", tipoPagador: "COTISTA" },
  ],
  ajustes: [],
};

test("acerto acumulado identifica quem pagou a parcela do outro cotista no período selecionado", () => {
  const resultado = calcularAcertoContasCotistas(fontes, ["2026-08", "2026-09", "2026-10"]);
  assert.equal(resultado.erro, null);
  assert.equal(resultado.fim, "2026-10-31");
  assert.ok(resultado.balanco);
  assert.equal(resultado.balanco.saldos.find((item) => item.id === "a")?.saldoCentavos, 500_000);
  assert.equal(resultado.balanco.saldos.find((item) => item.id === "b")?.saldoCentavos, -500_000);
  assert.deepEqual(resultado.balanco.compensacoes, [{ deId: "b", paraId: "a", valorCentavos: 500_000 }]);
});

test("acerto respeita mais de um mês selecionado e não inclui competência fora do período", () => {
  const resultado = calcularAcertoContasCotistas(fontes, ["2026-09", "2026-10"]);
  assert.equal(resultado.erro, null);
  assert.equal(resultado.balanco?.linhas.length, 0);
  assert.equal(resultado.balanco?.custoTotalCentavos, 0);
});

test("aviso de despesa repetida identifica a despesa, o cotista e o valor do rateio", () => {
  const duplicado = { ...fontes.rateios[0], id: "CLIENTE:rateio-a-duplicado" };
  const resultado = calcularAcertoContasCotistas({ ...fontes, rateios: [...fontes.rateios, duplicado] }, ["2026-08"]);
  const aviso = resultado.balanco?.avisosDetalhados.find((item) => item.mensagem.startsWith("Mesma despesa repetida"));

  assert.equal(aviso?.despesas.length, 1);
  assert.equal(aviso?.despesas[0].descricao, "Hangaragem");
  assert.equal(aviso?.despesas[0].categoria, "Hangaragem");
  assert.deepEqual(aviso?.despesas[0].rateios.map(({ participante, valorCentavos }) => ({ participante, valorCentavos })), [
    { participante: "Cotista A", valorCentavos: 500_000 },
    { participante: "Cotista A", valorCentavos: 500_000 },
  ]);
});

test("avisos do fechamento mostram os rateios relacionados sem expandir", async () => {
  const componente = await readFile(new URL("../src/components/FinanceiroCotista/AcertoContasCotistasResumo.tsx", import.meta.url), "utf8");
  assert.match(componente, /balancoPeriodo\.avisosDetalhados/);
  assert.doesNotMatch(componente, /<details\b/);
  assert.match(componente, /despesa\.descricao/);
  assert.match(componente, /parte de \{money\(rateio\.valorCentavos\)\}/);
});

test("sem fontes detalhadas não apresenta a matriz legada como resultado confiável", () => {
  const resultado = calcularAcertoContasCotistas(null, ["2026-10"]);
  assert.equal(resultado.balanco, null);
  assert.match(resultado.erro, /fonte detalhada/i);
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

test("acerto mensal e acumulado até o corte são separados, inclusive meses não selecionados", () => {
  const periodo = calcularAcertoContasCotistas(fontes, ["2026-09", "2026-11"]);
  const acumulado = calcularAcertoAcumuladoCotistas(fontes, periodo.fim);
  assert.deepEqual(periodo.balanco?.compensacoes, []);
  assert.deepEqual(acumulado.balanco?.compensacoes, [{ deId: "b", paraId: "a", valorCentavos: 500_000 }]);
  const agosto = calcularAcertoAcumuladoCotistas(fontes, "2026-07-31");
  assert.deepEqual(agosto.balanco?.compensacoes, []);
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
