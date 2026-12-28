import test from "node:test";
import assert from "node:assert/strict";
import { cotistaPagouLancamento, nomePagadoresDoLancamento } from "../src/lib/financeiro-cotista-lancamentos.ts";

const cotista = {
  id: "cotista-1",
  cliente_id: "cliente-1",
  socio_id: null,
  cotista_ids: [],
  nome: "Cotista Um",
  percentual_sociedade: 50,
};

test("célula do cotista identifica rateio com baixa direta mesmo sem nome do pagador", () => {
  const item = {
    id: "lancamento-1",
    pagamentos: [],
    rateios: [{ id: "rateio-1", cotistaId: cotista.id, cotista: cotista.nome, pagoDiretamente: true, pagoPor: null }],
  };
  assert.equal(cotistaPagouLancamento(item, cotista, item.rateios[0]), true);
});

test("coluna Pago Por usa o histórico confirmado quando o campo pagoPor do rateio está vazio", () => {
  const item = {
    id: "lancamento-2",
    rateios: [],
    pagamentos: [{ id: "pagamento-1", cotista: cotista.nome, pagador: cotista.nome, valorCentavos: 50000 }],
  };
  assert.equal(nomePagadoresDoLancamento(item, [cotista]), cotista.nome);
});

const cotistasHangaragem = [
  { id: "cotista-a", cliente_id: "cliente-a", socio_id: null, cotista_ids: [], nome: "Cotista A", percentual_sociedade: 33.333 },
  { id: "cotista-b", cliente_id: "cliente-b", socio_id: null, cotista_ids: [], nome: "Cotista B", percentual_sociedade: 33.333 },
  { id: "cotista-c", cliente_id: "cliente-c", socio_id: null, cotista_ids: [], nome: "Cotista C", percentual_sociedade: 33.334 },
];

test("hangaragem paga por todos exibe Todos os cotistas, sem pagador único", () => {
  const item = {
    id: "grupo-legado:e7523d6e-c345-4072-9592-55642419405c",
    grupoEnvioLegado: "e7523d6e-c345-4072-9592-55642419405c",
    valorTotalCentavos: 1000000,
    valorCentavos: 1000000,
    pagoPor: "",
    pagamentos: cotistasHangaragem.map((c, i) => ({ id: `p-${i}`, cotista: c.nome, pagador: c.nome, valorCentavos: 333333 })),
    rateios: cotistasHangaragem.map((c) => ({
      cotistaId: c.id, cotista: c.nome, pagoPor: c.nome, pagoDiretamente: true, percentual: 33.333, valorCentavos: 333333,
    })),
  };
  assert.equal(nomePagadoresDoLancamento(item, cotistasHangaragem), "Todos os cotistas");
});

test("hangaragem paga só por dois cotistas nomeia os dois pagadores", () => {
  const item = {
    id: "grupo-legado:e7523d6e-c345-4072-9592-55642419405c",
    grupoEnvioLegado: "e7523d6e-c345-4072-9592-55642419405c",
    valorTotalCentavos: 1000000,
    valorCentavos: 1000000,
    pagoPor: "",
    pagamentos: [],
    rateios: [
      { cotistaId: "cotista-a", cotista: "Cotista A", pagoPor: "Cotista A", pagoDiretamente: true, percentual: 33.333, valorCentavos: 333334 },
      { cotistaId: "cotista-b", cotista: "Cotista B", pagoPor: "Cotista B", pagoDiretamente: true, percentual: 33.333, valorCentavos: 333333 },
      { cotistaId: "cotista-c", cotista: "Cotista C", pagoPor: null, pagoDiretamente: false, percentual: 33.333, valorCentavos: 333333 },
    ],
  };
  assert.equal(nomePagadoresDoLancamento(item, cotistasHangaragem), "Cotista A, Cotista B");
});

test("despesa paga por um único cotista continua exibindo só o nome dele", () => {
  const item = {
    id: "grupo-legado:4c54a8a5-dd27-4225-8c4e-5888442aa537",
    grupoEnvioLegado: "4c54a8a5-dd27-4225-8c4e-5888442aa537",
    valorTotalCentavos: 47300,
    valorCentavos: 47300,
    pagoPor: "",
    pagamentos: [{ id: "p-unico", cotista: "Cotista A", pagador: "Cotista A", valorCentavos: 47300 }],
    rateios: cotistasHangaragem.map((c) => ({
      cotistaId: c.id, cotista: c.nome, pagoPor: "Cotista A", pagoDiretamente: false, percentual: 33.333, valorCentavos: 15767,
    })),
  };
  assert.equal(nomePagadoresDoLancamento(item, cotistasHangaragem), "Cotista A");
});

test("hangaragem em aberto sem pagador registrado exibe travessão", () => {
  const item = {
    id: "grupo-legado:ca2e6e78-136a-4d1c-b331-2eba8b0eb6d5",
    grupoEnvioLegado: "ca2e6e78-136a-4d1c-b331-2eba8b0eb6d5",
    valorTotalCentavos: 800000,
    valorCentavos: 800000,
    pagoPor: "",
    pagamentos: [],
    rateios: [
      { cotistaId: "cotista-a", cotista: "Cotista A", pagoPor: null, pagoDiretamente: false, percentual: 50, valorCentavos: 400000 },
      { cotistaId: "cotista-b", cotista: "Cotista B", pagoPor: null, pagoDiretamente: false, percentual: 50, valorCentavos: 400000 },
    ],
  };
  assert.equal(nomePagadoresDoLancamento(item, cotistasHangaragem), "—");
});
