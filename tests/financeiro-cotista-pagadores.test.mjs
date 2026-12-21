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
