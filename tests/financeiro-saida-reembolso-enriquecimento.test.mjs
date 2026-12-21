import test from "node:test";
import assert from "node:assert/strict";
import { enriquecerSaidaComReembolso } from "../src/components/financeiro-share/linhas-contas.ts";

const saida = {
  id: "saida-1",
  lancamentoId: "saida-1",
  descricao: "Frete do cartão de memória",
  aeronaveId: null,
  aeronaveMatricula: null,
  cotistaId: null,
  cotistaNome: null,
  reembolsavel: true,
  grupoCategoria: "DESPESAS REEMBOLSÁVEIS",
  tipoCaixa: "SHARE",
};

const recebivel = {
  id: "rec-1",
  aeronaveMatricula: "PT-WSR",
  cotistaNome: "GRF INCORPORADORA E CONSTRUTORA LTDA",
  cotista: null,
};

test("saída sem vínculo de reembolso volta inalterada", () => {
  const resultado = enriquecerSaidaComReembolso(saida, [], [recebivel]);
  assert.equal(resultado, saida);
});

test("saída vinculada herda aeronave, cliente e vínculos do recebível de reembolso", () => {
  const vinculos = [{ id: "v-1", saida_ids: ["saida-1"], conta_receber_id: "rec-1", status: "EM_ABERTO", valor_centavos: 8497 }];
  const resultado = enriquecerSaidaComReembolso(saida, vinculos, [recebivel]);
  assert.equal(resultado.aeronaveMatricula, "PT-WSR");
  assert.equal(resultado.cotistaNome, "GRF INCORPORADORA E CONSTRUTORA LTDA");
  assert.deepEqual(resultado.reembolsosShare, vinculos);
});

test("dados já preenchidos na saída são preservados", () => {
  const vinculos = [{ id: "v-1", saida_ids: ["saida-1"], conta_receber_id: "rec-1", status: "EM_ABERTO", valor_centavos: 8497 }];
  const comDados = { ...saida, aeronaveMatricula: "PT-OUT", cotistaNome: "COTISTA X" };
  const resultado = enriquecerSaidaComReembolso(comDados, vinculos, [recebivel]);
  assert.equal(resultado.aeronaveMatricula, "PT-OUT");
  assert.equal(resultado.cotistaNome, "COTISTA X");
});
