import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import {
  linhasDeContasAPagar,
  linhasDeContasAReceber,
  linhasDeLancamentosEntradaShare,
} from "../src/components/financeiro-share/linhas-contas.ts";
import { podeDarBaixa } from "../src/lib/regras-baixa.ts";
import { statusPagamentoCotista } from "../src/lib/status-pagamento-cotista.ts";

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
test.after(() => vite.close());
const [{ supabase }, { anexarDocumentoLancamento, buscarDashboardCotista, criarDespesa, criarLancamentoEconomico, criarMovimentoHolding, darBaixaFinanceiroShare, editarLancamento, emitirReceita, criarEntradaAvulsa }, baixaCotista] = await Promise.all([
  vite.ssrLoadModule("/src/lib/supabase.ts"),
  vite.ssrLoadModule("/src/lib/financeiro-share-api.ts"),
  vite.ssrLoadModule("/src/lib/baixa-conciliada-api.ts"),
]);

const baseConta = {
  dataEmissao: "2026-12-01",
  dataVencimento: "2026-12-10",
  valor: 2405.66,
  categoriaNome: "REEMBOLSO RELATORIO DE DESPESA DE VIAGENS recebido",
  descricao: "Relatório de despesa de viagem",
  status: "EM_ABERTO",
};

test("dashboard preserva a classificação financeira individual enviada em snake_case", async t => {
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async () => Response.json({
    lancamentos: [
      {
        id: "cliente-em-aberto",
        status: "EM_ABERTO",
        fluxo: "SAIDA",
        data_emissao: "2026-12-01",
        aeronave_id: "aeronave-1",
        tipo_caixa: "CLIENTE",
        pago_diretamente: 0,
        reembolsavel: 0,
        baixa_direta: 1,
        baixa_share: 0,
        registrado_por: "Financeiro",
      },
      {
        id: "reembolso-share",
        status: "PAGO_DIRETAMENTE",
        tipo_caixa: "SHARE",
        pago_diretamente: 1,
        reembolsavel: 1,
        baixa_share: 1,
      },
      {
        id: "rateio-direto-consolidado",
        tipo: "rateio_despesas",
        status: "PAGO",
        tipo_caixa: "CLIENTE",
        grupo_categoria: "CAIXA CLIENTE",
        pago_diretamente: 0,
        rateio_linhas: [
          { id: "rateio-1", cotista_id: "cotista-1", cotista_nome: "Cotista Um", percentual_sociedade: 50, valor_rateado_centavos: 50000, pago_diretamente: 1, pago_por: null, status: "PAGO_DIRETAMENTE" },
          { id: "rateio-2", cotista_id: "cotista-2", cotista_nome: "Cotista Dois", percentual_sociedade: 50, valor_rateado_centavos: 50000, pago_diretamente: 0, pago_por: null, status: "PAGO" },
        ],
      },
    ],
  }));

  const { lancamentos } = await buscarDashboardCotista();
  const cliente = lancamentos.find(item => item.id === "cliente-em-aberto");
  const reembolso = lancamentos.find(item => item.id === "reembolso-share");
  const rateioDireto = lancamentos.find(item => item.id === "rateio-direto-consolidado");

  assert.equal(cliente.caixa, "CLIENTE");
  assert.equal(cliente.pagoDiretamente, false);
  assert.equal(cliente.reembolsavel, false);
  assert.equal(cliente.baixaDireta, true);
  assert.equal(cliente.baixaShare, false);
  assert.equal(cliente.dataEmissao, "2026-12-01");
  assert.equal(cliente.aeronaveId, "aeronave-1");
  assert.equal(cliente.registradoPor, "Financeiro");
  assert.equal(podeDarBaixa(cliente, "FINANCEIRO_COTISTA"), true);
  assert.equal(statusPagamentoCotista(cliente).tom, "neutro");

  assert.equal(reembolso.reembolsavel, true);
  assert.equal(reembolso.baixaShare, true);
  assert.equal(statusPagamentoCotista(reembolso).rotulo, "Reembolso Share");
  assert.equal(statusPagamentoCotista(reembolso).tom, "neutro");

  assert.equal(rateioDireto.grupoCategoria, "CAIXA CLIENTE");
  assert.equal(rateioDireto.rateios[0].cotistaId, "cotista-1");
  assert.equal(rateioDireto.rateios[0].pagoDiretamente, true);
  assert.equal(statusPagamentoCotista(rateioDireto).rotulo, "Pago diretamente");
  assert.equal(statusPagamentoCotista(rateioDireto).tom, "azul");
});

test("classifica recebimentos Share e Cliente como entradas e contas a pagar como saída", () => {
  const entradaConta = linhasDeContasAReceber([{ ...baseConta, id: "receber-1", cotistaId: null }])[0];
  const entradaRelatorioShare = linhasDeContasAReceber([{
    ...baseConta,
    id: "receber-relatorio",
    cotistaId: "cotista-1",
    tipoCaixa: "SHARE",
    lancamentoId: "lancamento-share-1",
    fonteLancamento: true,
  }])[0];
  const entradaCliente = linhasDeContasAReceber([{ ...baseConta, id: "receber-cliente", cotistaId: "cotista-1", tipoCaixa: "CLIENTE" }])[0];
  const entradaDireta = linhasDeLancamentosEntradaShare([{
    id: "lancamento-entrada-1", caixa: "SHARE", fluxo: "ENTRADA", valorCentavos: 240566,
    data: "2026-12-01", prazo: "2026-12-10", categoria: baseConta.categoriaNome,
    descricao: baseConta.descricao, status: "EM_ABERTO",
  }])[0];
  const saidaConta = linhasDeContasAPagar([{ ...baseConta, id: "pagar-1" }])[0];

  assert.equal(entradaConta.fluxo, "ENTRADA");
  assert.equal(entradaRelatorioShare.caixa, "SHARE");
  assert.equal(entradaCliente.caixa, "CLIENTE");
  assert.equal(entradaDireta.fluxo, "ENTRADA");
  assert.equal(entradaDireta.raw.fonteLancamento, true);
  assert.equal(saidaConta.fluxo, "SAIDA");
});

test("grava despesa/receita em centavos e envia baixa pelo endpoint correspondente ao fluxo", async (t) => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), method: init.method || "GET", body: init.body ? JSON.parse(String(init.body)) : null });
    return Response.json({ id: "gravado", status: "PAGO", valor_centavos: 240566 });
  });

  await criarDespesa({
    idempotency_key: "despesa-idempotencia",
    valor_centavos: 240566,
    descricao: "Combustível",
    data_emissao: "2026-12-01",
  });
  await emitirReceita({
    idempotency_key: "receita-idempotencia",
    valor_centavos: 240566,
    descricao: "Reembolso",
    data_emissao: "2026-12-01",
  });
  await darBaixaFinanceiroShare({ id: "receita/1", fluxo: "recebimento", dados: {
    dataPagamento: "2026-12-06", bancoPagamento: "Conta Share", contaBancariaId: "conta-1",
    formaPagamento: "PIX", comprovantePagamentoUrl: "/recibo.pdf", pagoPor: "CLIENTE",
    rateioLinhas: [{ cotistaId: "cotista-1", socioId: "socio-1", percentual: 100, valorCentavos: 240566, valorPagoRealCentavos: 240566, pagoPor: "Cotista Um" }],
  } });
  await darBaixaFinanceiroShare({ id: "despesa/1", fluxo: "pagamento", dados: {
    dataPagamento: "2026-12-06", bancoPagamento: "Conta Share", contaBancariaId: "conta-1",
    formaPagamento: "PIX", comprovantePagamentoUrl: "/pagamento.pdf", pagoPor: "HOLDING",
  } });

  assert.equal(chamadas[0].url.endsWith("/api/financeiro/lancamentos/despesa"), true);
  assert.equal(chamadas[0].method, "POST");
  assert.equal(chamadas[0].body.valorCentavos, 240566);
  assert.equal(chamadas[0].body.idempotency_key, "despesa-idempotencia");
  assert.equal(chamadas[1].url.endsWith("/api/financeiro/lancamentos/receita"), true);
  assert.equal(chamadas[1].body.valorCentavos, 240566);
  assert.equal(chamadas[1].body.idempotency_key, "receita-idempotencia");
  assert.equal(chamadas[2].url.endsWith("/api/financeiro/lancamentos/receita%2F1/recebimento-share"), true);
  assert.deepEqual(chamadas[2].body, {
    data_pagamento: "2026-12-06", conta_bancaria_id: "conta-1", comprovante_url: "/recibo.pdf",
    forma_pagamento: "PIX", pago_por: "CLIENTE",
    rateio_linhas: [{ cotista_id: "cotista-1", socio_id: "socio-1", percentual: 100, valor_centavos: 240566, valor_pago_real_centavos: 240566, pago_por: "Cotista Um" }],
  });
  assert.equal(chamadas[3].url.endsWith("/api/financeiro/lancamentos/despesa%2F1/pagamento-share"), true);
  assert.deepEqual(chamadas[3].body, {
    data_pagamento: "2026-12-06", conta_bancaria_id: "conta-1", comprovante_url: "/pagamento.pdf",
    forma_pagamento: "PIX", pago_por: "HOLDING",
  });
});

test("baixa da Share centralizada preserva a baixa de despesas rateadas do cotista", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ success: true });
  });

  await darBaixaFinanceiroShare({
    id: "lancamento-cotista",
    fluxo: "despesa-cotista",
    dados: {
      idempotency_key: "share-fornecedor-key",
      rateio_id: "rateio-1",
      valor_centavos: 12000,
      data_pagamento: "2026-12-06",
      conta_bancaria_id: "conta-share",
      forma_pagamento: "PIX",
      status_reembolso: "PENDENTE",
    },
  });

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/cotista/lancamentos/lancamento-cotista/baixa-share"));
  assert.equal(chamadas[0].body.conta_bancaria_id, "conta-share");
  assert.equal(chamadas[0].body.status_reembolso, "PENDENTE");
});

test("baixa direta de cotista usa a rota correspondente, inclusive no fechamento", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ success: true });
  });
  const pagamento = {
    idempotency_key: "cotista-idempotencia",
    tipo_pagador: "COTISTA",
    pagador_cotista_id: "cotista-1",
    valor_centavos: 12000,
    data_pagamento: "2026-12-06",
    forma_pagamento: "PIX",
    rateios: [{ rateio_id: "rateio-1", valor_centavos: 12000 }],
  };

  await baixaCotista.confirmarBaixaCotista("lancamento/1", pagamento);
  await baixaCotista.confirmarBaixaCotista("rateio/1", pagamento, "rateio_despesas");

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/lancamentos/lancamento%2F1/baixa-conciliada"));
  assert.deepEqual(chamadas[0].body, { pagamentos: [pagamento] });
  assert.ok(chamadas[1].url.endsWith("/api/financeiro/fechamento-cotista/baixa/rateio_despesas/rateio%2F1"));
  assert.deepEqual(chamadas[1].body, { pagamentos: [pagamento] });
});

test("baixa em lote registra vários cotistas em uma única requisição", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ success: true });
  });
  const pagamentos = [
    {
      idempotency_key: "cotista-1",
      tipo_pagador: "COTISTA",
      pagador_cotista_id: "cotista-1",
      valor_centavos: 12000,
      data_pagamento: "2026-12-06",
      forma_pagamento: "PIX",
      rateios: [{ rateio_id: "rateio-1", valor_centavos: 12000 }],
    },
    {
      idempotency_key: "cotista-2",
      tipo_pagador: "COTISTA",
      pagador_cotista_id: "cotista-2",
      valor_centavos: 8000,
      data_pagamento: "2026-12-07",
      forma_pagamento: "PIX",
      rateios: [{ rateio_id: "rateio-2", valor_centavos: 8000 }],
    },
  ];

  await baixaCotista.confirmarBaixasCotistas("lancamento/2", pagamentos);

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/lancamentos/lancamento%2F2/baixa-conciliada"));
  assert.deepEqual(chamadas[0].body, { pagamentos });
});

test("edição do lançamento persiste dados e cria rateios ausentes", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), method: init.method, body: JSON.parse(String(init.body)) });
    return Response.json({ id: "lancamento-1", valor_centavos: 10000, aeronave_matricula: "PR-ABC" });
  });
  await editarLancamento("lancamento-1", {
    descricao: "Revisão",
    data_emissao: "2026-12-01",
    aeronave_matricula: "PR-ABC",
    valor_centavos: 10000,
    anexos_json: [{ nome: "Nota fiscal", url: "/nota.pdf", numero: "145" }],
    rateios: [{ cotista_id: "cotista-1", percentual: 100, valor_centavos: 10000 }],
  });

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/lancamentos/lancamento-1"));
  assert.equal(chamadas[0].method, "PATCH");
  assert.equal(chamadas[0].body.aeronave_matricula, "PR-ABC");
  assert.deepEqual(chamadas[0].body.rateios, [{ cotista_id: "cotista-1", percentual: 100, valor_centavos: 10000 }]);
  assert.deepEqual(chamadas[0].body.anexos_json, [{ nome: "Nota fiscal", url: "/nota.pdf", numero: "145" }]);
});

test("contexto de baixa de cotista usa a rota unificada e mantém o caminho do fechamento", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), method: init.method || "GET" });
    return Response.json({ natureza: "PAGAMENTO_DIRETO", conta_id: null, cotista_id: "cotista-1", lancamento: { descricao: "Despesa", aeronave_id: "aeronave-1" }, rateios: [] });
  });

  await baixaCotista.buscarContextoBaixa("lancamento/1");
  await baixaCotista.buscarContextoBaixa("rateio/1", "rateio_despesas");

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/lancamentos/lancamento%2F1/contexto-baixa"));
  assert.ok(chamadas[1].url.endsWith("/api/financeiro/fechamento-cotista/baixa/rateio_despesas/rateio%2F1"));
  assert.deepEqual(chamadas.map(chamada => chamada.method), ["GET", "GET"]);
});

test("entrada avulsa usa endpoint próprio e não carrega vínculos do cliente", async t => {
 const chamadas=[];
 t.mock.method(supabase.auth,"getSession",async()=>({data:{session:{access_token:"teste"}},error:null}));
 t.mock.method(globalThis,"fetch",async(url,init={})=>{chamadas.push({url:String(url),body:JSON.parse(String(init.body))});return Response.json({id:"avulsa",status:"EM_ABERTO",valor_centavos:350});});
 await criarEntradaAvulsa({idempotency_key:"11111111-1111-4111-8111-111111111111",valor_centavos:350,descricao:"Tarifa boleto",categoria_id:"tarifa",data_emissao:"2026-12-08"});
 assert.ok(chamadas[0].url.endsWith("/lancamentos/entrada-avulsa"));
 assert.equal(chamadas[0].body.valor_centavos,350);
 assert.equal(chamadas[0].body.cotista_id,undefined);
 assert.equal(chamadas[0].body.rateios,undefined);
 const linha=linhasDeContasAReceber([{...baseConta,id:"avulsa",origemTipo:"ENTRADA_AVULSA",grupoCategoria:"OUTRAS ENTRADAS",categoriaNome:"TARIFA DE BOLETO",tipoCaixa:"SHARE",valor:3.5}])[0];
 assert.equal(linha.fluxo,"ENTRADA");assert.equal(linha.natureza,"OUTRAS ENTRADAS");assert.equal(linha.caixa,"SHARE");
});

test("anexo de lançamento reutiliza a chave de idempotência por arquivo e lançamento", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ id: "anexo-1" });
  });

  const arquivo = new File(["arquivo"], "recibo.pdf", { type: "application/pdf" });
  const documento = { nome: "Recibo", url: "/recibo.pdf", tipo: "recibo" };
  await anexarDocumentoLancamento("lancamento-1", documento, arquivo);
  await anexarDocumentoLancamento("lancamento-1", documento, arquivo);
  await anexarDocumentoLancamento("lancamento-2", documento, arquivo);

  assert.equal(chamadas[0].body.idempotency_key, chamadas[1].body.idempotency_key);
  assert.notEqual(chamadas[0].body.idempotency_key, chamadas[2].body.idempotency_key);
});

test("payload econômico envia o contrato financeiro estrito para a API", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ id: "despesa-1" });
  });

  await criarLancamentoEconomico({
    idempotency_key: "idempotencia-1",
    fluxo: "SAIDA",
    data_emissao: "2026-12-08",
    descricao: "Combustível",
    categoria_id: "combustivel",
    categoria_nome: "Combustível",
    valor_centavos: 12550,
  });

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/lancamentos/despesa"));
  assert.equal(chamadas[0].body.data_emissao, "2026-12-08");
  assert.equal(chamadas[0].body.valor_centavos, 12550);
  assert.equal(chamadas[0].body.categoria_nome, "Combustível");
  assert.equal(chamadas[0].body.idempotency_key, "idempotencia-1");
  assert.equal("valorCentavos" in chamadas[0].body, false);
  assert.equal("idempotencyKey" in chamadas[0].body, false);
});

test("movimentos de holding usam endpoint e contrato próprios", async t => {
  const chamadas = [];
  t.mock.method(supabase.auth, "getSession", async () => ({ data: { session: { access_token: "teste" } }, error: null }));
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    chamadas.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ id: "movimento-holding-1" });
  });

  await criarMovimentoHolding({
    idempotency_key: "idempotencia-holding",
    holding_id: "holding-1",
    socio_id: "socio-1",
    fluxo: "APORTE",
    descricao: "Aporte na holding",
    data_emissao: "2026-12-08",
    valor_centavos: 50000,
  });

  assert.ok(chamadas[0].url.endsWith("/api/financeiro/movimentos-holding"));
  assert.equal(chamadas[0].body.holding_id, "holding-1");
  assert.equal(chamadas[0].body.fluxo, "APORTE");
  assert.equal(chamadas[0].body.valor_centavos, 50000);
  assert.equal(chamadas[0].body.idempotency_key, "idempotencia-holding");
});
