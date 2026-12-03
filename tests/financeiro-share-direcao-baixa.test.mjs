import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  linhasDeContasAPagar,
  linhasDeContasAReceber,
  linhasDeLancamentosEntradaShare,
} from "../src/components/financeiro-share/linhas-contas.ts";

const [modal, lancamentos] = await Promise.all([
  readFile(new URL("../src/components/financeiro-share/ModalContaAPagar.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/components/financeiro-share/LancamentosUnificados.tsx", import.meta.url), "utf8"),
]);

const baseConta = {
  dataEmissao: "2026-12-01",
  dataVencimento: "2026-12-10",
  valor: 2405.66,
  categoriaNome: "REEMBOLSO RELATORIO DE DESPESA DE VIAGENS recebido",
  descricao: "Relatório de despesa de viagem",
  status: "EM_ABERTO",
};

test("contas a receber e lançamentos Share diretos são classificados como entrada; contas a pagar permanecem saída", () => {
  const entradaConta = linhasDeContasAReceber([{ ...baseConta, id: "receber-1", cotistaId: null }])[0];
  const entradaRelatorioShare = linhasDeContasAReceber([{
    ...baseConta,
    id: "receber-relatorio",
    cotistaId: "cotista-1",
    tipoCaixa: "SHARE",
    lancamentoId: "lancamento-share-1",
    fonteLancamento: true,
  }])[0];
  const entradaCliente = linhasDeContasAReceber([{
    ...baseConta,
    id: "receber-cliente",
    cotistaId: "cotista-1",
    tipoCaixa: "CLIENTE",
  }])[0];
  const entradaDireta = linhasDeLancamentosEntradaShare([{
    id: "lancamento-entrada-1",
    caixa: "SHARE",
    fluxo: "ENTRADA",
    valorCentavos: 240566,
    data: "2026-12-01",
    prazo: "2026-12-10",
    categoria: baseConta.categoriaNome,
    descricao: baseConta.descricao,
    status: "EM_ABERTO",
  }])[0];
  const saidaConta = linhasDeContasAPagar([{ ...baseConta, id: "pagar-1" }])[0];

  assert.equal(entradaConta.fluxo, "ENTRADA");
  assert.equal(entradaRelatorioShare.caixa, "SHARE");
  assert.equal(entradaCliente.caixa, "CLIENTE");
  assert.equal(entradaDireta.fluxo, "ENTRADA");
  assert.equal((entradaDireta.raw).fonteLancamento, true);
  assert.equal(saidaConta.fluxo, "SAIDA");
});

test("baixa de entrada usa rótulos de recebimento e o handler de entrada; baixa de saída continua no handler de pagamento", () => {
  assert.match(modal, /direcao\?: "ENTRADA" \| "SAIDA"/);
  assert.match(modal, /direcao = "SAIDA"/);
  assert.match(modal, /rotuloValor=\{ehEntrada \? "Valor da entrada" : "Valor da saída"\}/);
  assert.match(modal, /Registrar \{acao\}/);
  assert.match(modal, /Confirmar \{acao\}/);
  assert.match(modal, /enviarComprovanteRecebimento\(conta\.id, arquivoSelecionado\)/);

  const inicioSaida = lancamentos.indexOf('contaBaixaReal && fluxoRelatorio(contaBaixa) === "SAIDA"');
  const blocoEntrada = lancamentos.slice(
    lancamentos.indexOf('fluxoRelatorio(contaBaixa) === "ENTRADA" && !(contaBaixa.raw as ContaAReceber).rateios'),
    inicioSaida,
  );
  const blocoSaida = lancamentos.slice(inicioSaida);

  assert.match(blocoEntrada, /direcao="ENTRADA"/);
  assert.match(blocoEntrada, /darBaixaRecebimentoShare\(/);
  assert.match(blocoSaida, /darBaixaPagamentoShare\(/);
  assert.match(blocoSaida, /darBaixaContaAPagar\(/);
});
