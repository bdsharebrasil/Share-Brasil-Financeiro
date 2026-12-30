import test from "node:test";
import assert from "node:assert/strict";
import { ehEntradaReembolsoShare, ehReembolso, podeDarBaixa, varianteDaBaixa } from "../src/lib/regras-baixa.ts";

const direto = {
  tipo: "rateio_despesas",
  caixa: "CLIENTE",
  grupoCategoria: "CAIXA CLIENTE",
  baixaDireta: true,
  status: "EM_ABERTO",
};

test("rateio_despesas do caixa Cliente é baixa direta do financeiro cotista", () => {
  assert.equal(varianteDaBaixa(direto), "PAGAMENTO_DIRETO_COTISTA");
  assert.equal(podeDarBaixa(direto, "FINANCEIRO_COTISTA"), true);
  assert.equal(podeDarBaixa(direto, "DASHBOARD_FINANCEIRO"), true);
  assert.equal(podeDarBaixa(direto, "CAIXA_SHARE"), false);
});

test("despesa do caixa Cliente vinculada ao cotista permite baixa direta da sua parte", () => {
  const hangar = {
    tipo: "lancamentos",
    caixa: "CLIENTE",
    fluxo: "SAIDA",
    grupoCategoria: "HANGAR FIXO MENSAL",
    cotistaId: "cotista-1",
    baixaDireta: false,
    status: "EM_ABERTO",
  };
  assert.equal(varianteDaBaixa(hangar), "PAGAMENTO_DIRETO_COTISTA");
  assert.equal(podeDarBaixa(hangar, "FINANCEIRO_COTISTA"), true);
  assert.equal(podeDarBaixa(hangar, "CAIXA_SHARE"), false);
  assert.equal(podeDarBaixa({ ...hangar, cotistaId: null }, "FINANCEIRO_COTISTA"), false);
});

test("rateio_hold pode baixar no dashboard, mas não no financeiro cotista", () => {
  const holding = { ...direto, tipo: "rateio_hold", caixa: "HOLD" };
  assert.equal(varianteDaBaixa(holding), "HOLDING");
  assert.equal(podeDarBaixa(holding, "DASHBOARD_FINANCEIRO"), true);
  assert.equal(podeDarBaixa(holding, "FINANCEIRO_COTISTA"), false);
});

test("despesa reembolsável do caixa Share pode ter baixa no financeiro cotista", () => {
  const reembolso = {
    tipo: "lancamentos",
    caixa: "SHARE",
    grupoCategoria: "DESPESAS REEMBOLSÁVEIS",
    reembolsavel: true,
    baixaDireta: true,
    status: "EM_ABERTO",
  };
  assert.equal(ehReembolso(reembolso), false);
  assert.equal(varianteDaBaixa(reembolso), "DESPESA_SHARE");
  assert.equal(podeDarBaixa(reembolso, "FINANCEIRO_COTISTA"), true);
  assert.equal(podeDarBaixa(reembolso, "DASHBOARD_FINANCEIRO"), false);
  assert.equal(podeDarBaixa(reembolso, "CAIXA_SHARE"), true);
});

test("DESPESAS EMPRESA/PARTICULARES são despesas Share sem rateio cotista", () => {
  for (const grupoCategoria of ["DESPESAS EMPRESA", "DESPESAS PARTICULARES"]) {
    const despesaShare = { caixa: "SHARE", grupoCategoria, status: "PENDENTE" };
    assert.equal(varianteDaBaixa(despesaShare), "DESPESA_SHARE");
    assert.equal(podeDarBaixa(despesaShare, "CAIXA_SHARE"), true);
    assert.equal(podeDarBaixa(despesaShare, "FINANCEIRO_COTISTA"), false);
  }
});

test("marcador reembolsável sem conta a receber continua despesa Share", () => {
  for (const grupoCategoria of ["DESPESAS EMPRESA", "DESPESAS PARTICULARES"]) {
    const reembolsoEmpresa = { caixa: "SHARE", grupoCategoria, reembolsavel: true, status: "EM_ABERTO" };
    assert.equal(varianteDaBaixa(reembolsoEmpresa), "DESPESA_SHARE");
    assert.equal(podeDarBaixa(reembolsoEmpresa, "CAIXA_SHARE"), true);
  }
});

test("rateio aberto sem conta a receber permanece pagamento direto mesmo marcado reembolsável", () => {
  const semRecebivel = { ...direto, reembolsavel: true };
  assert.equal(ehReembolso(semRecebivel), false);
  assert.equal(varianteDaBaixa(semRecebivel), "PAGAMENTO_DIRETO_COTISTA");
});

test("baixa da conta a receber é recebimento do reembolso pela Share", () => {
  const comRecebivel = {
    ...direto,
    caixa: "SHARE",
    fluxo: "ENTRADA",
    naturezaBaixa: "RECEBIMENTO_SHARE",
    temContaAReceber: true,
    contaReceberId: "cr-1",
  };
  assert.equal(ehReembolso(comRecebivel), true);
  assert.equal(varianteDaBaixa(comRecebivel), "REEMBOLSO_SHARE");
  assert.equal(podeDarBaixa(comRecebivel, "CAIXA_SHARE"), true);
});

test("entrada vinculada a despesa reembolsável é identificada como reembolso Share", () => {
  assert.equal(ehEntradaReembolsoShare({
    caixa: "SHARE",
    fluxo: "ENTRADA",
    grupoCategoria: "DESPESAS REEMBOLSÁVEIS",
  }), true);
  assert.equal(ehEntradaReembolsoShare({ caixa: "SHARE", fluxo: "ENTRADA", grupoCategoria: "RECEITAS" }), false);
  assert.equal(ehEntradaReembolsoShare({ caixa: "SHARE", fluxo: "SAIDA", reembolsavel: true }), false);
  assert.equal(ehEntradaReembolsoShare({ caixa: "CLIENTE", fluxo: "ENTRADA", reembolsavel: true }), false);
});

test("recibo de receita Share sem rateio não vira reembolso só por ter natureza de recebimento", () => {
  const recibo = {
    tipo: "RECIBO_SAIDA",
    caixa: "SHARE",
    fluxo: "ENTRADA",
    grupoCategoria: "RECEITAS OPERACIONAIS",
    reembolsavel: false,
    naturezaBaixa: "RECEBIMENTO_SHARE",
    temContaAReceber: true,
  };
  assert.equal(ehEntradaReembolsoShare(recibo), false);
  assert.equal(ehEntradaReembolsoShare({ ...recibo, reembolsavel: true }), true);
  assert.equal(ehEntradaReembolsoShare({ ...recibo, reembolsavel: false, grupoCategoria: "REEMBOLSOS ENTRADAS" }), true);
});

test("baixa da conta a pagar segue como saída Share mesmo ligada ao recebível", () => {
  const saidaReembolsavel = {
    tipo: "lancamentos",
    caixa: "SHARE",
    fluxo: "SAIDA",
    naturezaBaixa: "RECEBIMENTO_SHARE",
    temContaAReceber: true,
    status: "EM_ABERTO",
  };
  assert.equal(ehReembolso(saidaReembolsavel), true);
  assert.equal(varianteDaBaixa(saidaReembolsavel), "DESPESA_SHARE");
  assert.equal(podeDarBaixa(saidaReembolsavel, "CAIXA_SHARE"), true);
});

test("classificação canônica do backend prevalece sobre flags locais contraditórias", () => {
  const despesaShare = {
    ...direto,
    caixa: "SHARE",
    tipo: "lancamentos",
    naturezaBaixa: "DESPESA_SHARE",
    reembolsavel: true,
    temContaAReceber: false,
  };
  assert.equal(varianteDaBaixa(despesaShare), "DESPESA_SHARE");

  const holding = {
    ...direto,
    caixa: "HOLDING",
    naturezaBaixa: "PAGAMENTO_DIRETO",
  };
  assert.equal(varianteDaBaixa(holding), "HOLDING");
});

test("pagamento direto exige rateio, caixa Cliente e grupo CAIXA CLIENTE", () => {
  assert.equal(varianteDaBaixa({ ...direto, grupoCategoria: "DESPESAS EMPRESA" }), "BLOQUEADA");
  assert.equal(varianteDaBaixa({ ...direto, tipo: "lancamentos" }), "BLOQUEADA");
  assert.equal(varianteDaBaixa({ ...direto, caixa: "SHARE" }), "BLOQUEADA");
  assert.equal(varianteDaBaixa({ ...direto, reembolsavel: true }), "PAGAMENTO_DIRETO_COTISTA");
  assert.equal(podeDarBaixa({ ...direto, reembolsavel: true }, "FINANCEIRO_COTISTA"), true);
});

test("registros pagos ou cancelados nunca podem ser baixados novamente", () => {
  assert.equal(podeDarBaixa({ ...direto, status: "PAGO" }, "FINANCEIRO_COTISTA"), false);
  assert.equal(podeDarBaixa({ ...direto, status: "CANCELADO" }, "DASHBOARD_FINANCEIRO"), false);
});
