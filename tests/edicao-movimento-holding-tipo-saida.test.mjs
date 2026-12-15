import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = await readFile(new URL('../src/components/caixa-holding/ModalMovimentoHolding.tsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../src/lib/financeiro-share-api.ts', import.meta.url), 'utf8');
const caixa = await readFile(new URL('../src/components/financeiro-share/LancamentosUnificados.tsx', import.meta.url), 'utf8');
const novo = await readFile(new URL('../src/components/caixa-holding/NovoMovimentoHoldingDialog.tsx', import.meta.url), 'utf8');
const holding = await readFile(new URL('../src/pages/CaixaHolding.tsx', import.meta.url), 'utf8');
const pendentes = await readFile(new URL('../src/components/financeiro-share/AbaMovimentosHolding.tsx', import.meta.url), 'utf8');

test('edição de movimento pago oferece saída por holding ou pagamento direto do sócio', () => {
  assert.match(source, /Tipo de saída/);
  assert.match(source, /Pagamento pela conta da holding/);
  assert.match(source, /Pagamento direto pela conta do sócio/);
  assert.match(source, /pago_diretamente: saidaDireta/);
});

test('pagamento direto não exige nem mantém vinculada uma conta bancária da holding', () => {
  assert.match(source, /!saidaDireta && !contaId/);
  assert.match(source, /conta_bancaria_id: saidaDireta \? null : contaId/);
  assert.match(source, /!saidaDireta && \(\s*<div[\s\S]*?<Label[^>]*>\{caixaConta/);
});

test('a baixa aberta no caixa Share usa o caixa Share e contas Share', () => {
  assert.match(caixa, /caixaOrigem="SHARE"/);
  assert.match(source, /caixaConta === "SHARE" \? tipo === "SHARE"/);
  assert.match(api, /caixa_origem: dados\.caixaOrigem \?\? "HOLDING"/);
});

test('o caixa Holding permite pagamento direto na baixa e criação de movimentos', () => {
  assert.match(source, /const permiteDireto = !reembolsoTripulante && caixaConta === "HOLDING" && !entrada && !legado/);
  assert.match(novo, /criarMovimentoHolding\(/);
  assert.match(novo, /holding_id: holdingId/);
  assert.match(novo, /Criar lançamento/);
  assert.match(holding, /Novo movimento/);
  assert.doesNotMatch(holding, /LancamentosUnificados|buscarBalancoEconomico/);
  assert.doesNotMatch(caixa, /NovoMovimentoHoldingDialog|recarregarHolding|ehHolding/);
  assert.match(pendentes, /Novo lançamento/);
  assert.match(pendentes, /Pagamento direto pela conta do sócio/);
});

test('novo lançamento da Holding usa tipo primeiro e comboboxes de categoria e fornecedor', () => {
  assert.match(novo, /const FLUXOS = \["SAIDA", "ENTRADA", "APORTE", "ESTORNO"\]/);
  assert.match(novo, /buscarOpcoesEnvioPagamento\(\)/);
  assert.match(novo, /categorias_cliente/);
  assert.match(novo, /fornecedores_combustivel/);
  assert.match(novo, /categoria_id: categoriaId/);
  assert.match(novo, /fornecedor_id: fornecedorId/);
  assert.match(novo, /fluxo === "ENTRADA" \|\| fluxo === "APORTE/);
  assert.match(novo, /!entradaOuAporte && \(/);
});

test('novo lançamento da Holding seleciona sócios da holding', () => {
  assert.match(novo, /hold_socios/);
  assert.match(novo, /socio_id: socioId \|\| undefined/);
  assert.match(novo, /socio\.holding_id === holdingId/);
  assert.match(novo, /<Label htmlFor="novo-holding-socio"/);
});

test('sócios da holding aceitam nomes e identificadores retornados pela API', () => {
  assert.match(novo, /function normalizarSociosHolding/);
  assert.match(novo, /socio\.nome_completo/);
  assert.match(novo, /socio\.nome_socio/);
  assert.match(novo, /socio\.socio_id[\s\S]*?socio\.cotista_id/);
  assert.match(novo, /socio\.socioId[\s\S]*?socio\.cotistaId/);
  assert.match(novo, /setSocios\(normalizarSociosHolding\(opcoes\)\)/);
  assert.match(novo, /sociosAninhados/);
});

test('holding e sócio ficam na mesma linha', () => {
  assert.match(novo, /grid gap-4 sm:col-span-2 sm:grid-cols-2/);
  assert.match(novo, /<Label htmlFor="novo-holding-id"[\s\S]*?<Label htmlFor="novo-holding-socio"/);
});

test('tipo da conta e conta ficam na mesma linha', () => {
  assert.match(novo, /<Label htmlFor="novo-holding-tipo-caixa"[\s\S]*?<Label htmlFor="novo-holding-conta"/);
  assert.match(novo, /grid gap-4 sm:col-span-2 sm:grid-cols-2[\s\S]*?novo-holding-tipo-caixa/);
});

test('entrada e aporte usam sempre a conta da holding sem mostrar tipo da conta', () => {
  assert.match(novo, /!entradaOuAporte && \([\s\S]*?<Label htmlFor="novo-holding-tipo-caixa"/);
  assert.match(novo, /tipo_caixa: entradaOuAporte \? "HOLDING" : tipoCaixa/);
  assert.match(novo, /tipoCaixaEfetivo = entradaOuAporte \? "HOLDING" : tipoCaixa/);
});

test('valor fica junto aos campos de data do lançamento', () => {
  assert.match(novo, /<SecaoFormulario titulo="Datas do lançamento"[\s\S]*?<Label htmlFor="novo-holding-valor"/);
  const classificacao = novo.slice(
    novo.indexOf('<SecaoFormulario titulo="Holding e classificação"'),
    novo.indexOf('<SecaoFormulario titulo="Datas do lançamento"'),
  );
  assert.doesNotMatch(classificacao, /novo-holding-valor/);
});

test('novo lançamento inclui conta, tipo de caixa, periodicidade, forma e anexos', () => {
  assert.match(novo, /tipoCaixa, setTipoCaixa/);
  assert.match(novo, /conta_bancaria_id: contaId/);
  assert.match(novo, /tipo_caixa: entradaOuAporte \? "HOLDING" : tipoCaixa/);
  assert.match(novo, /periodicidade, setPeriodicidade/);
  assert.match(novo, /forma_pagamento: formaPagamento/);
  assert.match(novo, /<AnexosDinamicosField/);
  assert.match(novo, /enviarAnexoDocumentoSaida/);
  assert.match(novo, /anexos_json: anexos/);
});

test('forma de pagamento inclui débito automático', async () => {
  const opcoes = await readFile(new URL('../src/data/opcoes.ts', import.meta.url), 'utf8');
  assert.match(opcoes, /id: 'Débito automático', label: 'Débito automático'/);
});

test('detalhes do lançamento alinham categoria e fornecedor à esquerda dos documentos', () => {
  assert.match(novo, /<div className="grid gap-4 sm:grid-cols-2">[\s\S]*?<Label htmlFor="novo-holding-categoria"/);
  assert.match(novo, /<Label htmlFor="novo-holding-categoria"[\s\S]*?<Label htmlFor="novo-holding-fornecedor"/);
  assert.match(novo, /<Label htmlFor="novo-holding-fornecedor"[\s\S]*?<AnexosDinamicosField/);
  assert.match(novo, /<AnexosDinamicosField[\s\S]*?<div className="space-y-1\.5">[\s\S]*?novo-holding-observacoes/);
});

test('a edição do Caixa Holding carrega rateios e permite ajustar tipo, percentuais e valor por sócio', () => {
  assert.match(source, /buscarRateiosMovimentoHolding\(movimento\.id\)/);
  assert.match(source, /Tipo de rateio/);
  assert.match(source, /Rateio da movimentação por sócio/);
  assert.match(source, /percentual_uso: Number\(linha\.percentualTexto/);
  assert.match(source, /valor_rateado_centavos: parseReaisToCentavos\(linha\.valorTexto\)/);
  assert.match(api, /socio_id: string/);
  assert.match(api, /percentual_sociedade\?: number \| null/);
  assert.match(api, /percentual_uso\?: number \| null/);
});

test('o formulário de edição Holding inclui os dados operacionais e documentais', () => {
  for (const campo of ['Periodicidade', 'Categoria', 'Fornecedor / favorecido', 'Documento', 'Nota fiscal', 'Recibo', 'Boleto', 'Demonstrativo', 'Observações']) {
    assert.ok(source.includes(campo), `faltou campo ${campo}`);
  }
});
