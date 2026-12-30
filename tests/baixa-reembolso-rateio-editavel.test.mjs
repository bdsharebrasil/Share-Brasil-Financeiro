import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ler = (arquivo) => readFile(arquivo, 'utf8');

test('pílula ao lado do cotista mostra o percentual do rateio e mantém o atalho 100%', async () => {
  const cartao = await ler('src/components/financeiro-design/BaixaStepperCard.tsx');
  assert.match(cartao, /const textoPercentualPill = \(valor: unknown\)/);
  assert.match(cartao, /onClick=\{\(\) => definirCemPorCento\(r\.id\)\}/);
  assert.match(cartao, /\{textoPercentualPill\(r\.percentual\)\}/);
});

test('normaliza o tipo legado EXTRA para VOO_EMPRESTIMO ao inicializar a baixa', async () => {
  const cartao = await ler('src/components/financeiro-design/BaixaStepperCard.tsx');
  assert.match(cartao, /function normalizarTipoRateio\(valor\?: string \| null\)/);
  assert.match(cartao, /informado === "EXTRA" \? "VOO_EMPRESTIMO" : informado/);
  assert.match(cartao, /useState\(\(\) => normalizarTipoRateio\(conta\.tipoRateio\)\)/);
});

test('cartão de recebimento de reembolso mostra total e recebido e exige fechar o valor', async () => {
  const cartao = await ler('src/components/financeiro-design/BaixaStepperCard.tsx');
  assert.match(cartao, /role="group"\s+aria-label="Resumo da baixa"/);
  assert.match(cartao, /\{\s*rotulo: "Valor total", valor: moeda\(valorCentavos\) \}/);
  assert.match(cartao, /rotulo: exigirCotistaCadastrado \? "Recebido" : "Rateado"/);
  assert.match(cartao, /\(exigirCotistaCadastrado && valorPagoRateioCentavos !== valorCentavos\)/);
  assert.match(cartao, /Faltam \{moeda\(Math\.abs\(valorCentavos - valorPagoRateioCentavos\)\)\} para fechar o recebimento/);
});

test('modal do reembolso usa percentual_uso e repassa tipo de rateio, descrição e datas', async () => {
  const modal = await ler('src/components/financeiro-share/ModalContaAPagar.tsx');
  assert.match(modal, /Number\(rateio\.percentual_uso \?\? rateio\.percentual\)/);
  assert.match(modal, /String\(rateio\.pago_por \?\? ""\) \|\| cotistaId/);
  assert.match(modal, /tipoRateio: dados\.tipoRateio/);
  assert.match(modal, /dataEmissao: dados\.dataEmissao/);
  assert.doesNotMatch(modal, /registradoPor|registrado_por/);
});

test('API envia tipo de rateio, datas e dados de pagador de cada linha', async () => {
  const api = await ler('src/lib/financeiro-share-api.ts');
  assert.match(api, /\.\.\.\(pagamento\.tipoRateio \? \{ tipo_rateio: pagamento\.tipoRateio \} : \{\}\)/);
  assert.match(api, /\.\.\.\(pagamento\.dataVencimento \? \{ data_vencimento: pagamento\.dataVencimento \} : \{\}\)/);
  assert.match(api, /\? \{ pagador_cotista_id: linha\.pagoPorId \} : \{\}/);
  assert.match(api, /\? \{ pagar_agora: false \} : \{\}/);
  const serializador = api.slice(api.indexOf('export function darBaixaFinanceiroShare'), api.indexOf('export async function darBaixaContaAPagar'));
  assert.doesNotMatch(serializador, /registradoPor|registrado_por/);
});

test('baixa da conta a receber do reembolso envia o rateio editado e a cobertura paga por outro cotista', async () => {
  const pagina = await ler('src/components/financeiro-share/LancamentosUnificados.tsx');
  assert.match(pagina, /const sobras = coberturas\.map\(\(c\) => Math\.max\(0, c\.pago - c\.rateado\)\)/);
  assert.match(pagina, /const porPagador = new Map<string,/);
  assert.match(pagina, /rateioLinhas: linhas\.map\(\(rateio\) => \(\{/);
  assert.match(pagina, /tipoRateio: dados\.tipoRateio,\s*descricao: dados\.descricao\?\.trim\(\) \|\| undefined,/);
});
