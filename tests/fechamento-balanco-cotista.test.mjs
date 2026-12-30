import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL("../src/components/FinanceiroCotista/", import.meta.url);
const [financeiro, pdf, calculo, referencia, acertoResumo, acertoHelper] = await Promise.all([
  readFile(new URL("FinanceiroCotista.tsx", base), "utf8"),
  readFile(new URL("BalancoClientePdf.tsx", base), "utf8"),
  readFile(new URL("../../lib/balanco-aeronave.ts", base), "utf8"),
  readFile(new URL("FechamentoBalancoReferencia.tsx", base), "utf8"),
  readFile(new URL("AcertoContasCotistasResumo.tsx", base), "utf8"),
  readFile(new URL("../../lib/acerto-contas-cotistas.ts", base), "utf8"),
]);
const lancamentosUi = await import("../src/lib/financeiro-cotista-lancamentos.ts");

test("aba Fechamento Balanço usa dados do dashboard e transmite cotista e competências selecionados", () => {
  assert.match(financeiro, /abaAtiva === "fechamento-balanco"[\s\S]*?<FechamentoBalancoReferencia/);
  assert.match(financeiro, /cotistaId=\{cotistaVisaoId === "__todos__" \? undefined : cotistaVisaoId\}/);
  assert.match(financeiro, /fornecedores=\{fornecedoresEdicao\}/);
  assert.match(financeiro, /mesesSelecionados=\{mesesAplicados\}/);
  assert.doesNotMatch(financeiro, /<FechamentoBalancoCotista\s*\/>/);
});

test("custo por hora e resumo ficam em subabas de Seu período em voo", () => {
  const blocoAbas = /const ABAS:[\s\S]*?;\n/.exec(referencia)?.[0];
  assert.ok(blocoAbas, "lista principal de abas não encontrada");
  assert.deepEqual(
    [...blocoAbas.matchAll(/nome: "([^"]+)"/g)].map(([, nome]) => nome),
    ["Resumo Geral", "Acerto entre cotistas", "Centro de Custo", "Diário de bordo", "Seu período em voo"],
  );
  assert.match(referencia, /<TabsTrigger value="resumo-voo">Resumo do período/);
  assert.match(referencia, /<TabsTrigger value="custo-hora">Custo por hora/);
  assert.match(referencia, /<TabsContent value="resumo-voo"[\s\S]*?<CuriosidadesVooCotista/);
  assert.match(referencia, /<TabsContent value="custo-hora"[\s\S]*?Projeção por hora/);
  assert.match(referencia, /montarBalanco\(d, cotistas, mesesSelecionados\)/);
  assert.match(referencia, /projetarCustos\(total, totalHoras, b\.meses\.length/);
  assert.match(referencia, /d\?\.lancamentos/);
  assert.match(referencia, /voosDoCotistaComFallback/);
  assert.doesNotMatch(referencia, /\["08\/01\/2026"|CF\s*=\s*17226\.49|5000\]/);
});

test("BALANÇO COTISTA abre direto o fechamento, sem navegação de módulos externos", async () => {
  const dashboardFinanceiro = await readFile(new URL("../src/pages/DashboardFinanceiro.tsx", import.meta.url), "utf8");
  assert.match(dashboardFinanceiro, /label="BALANÇO COTISTA"/);
  assert.match(dashboardFinanceiro, /<FinanceiroCotista modoFechamento[^>]*aoVoltarDashboard=/);
  assert.match(financeiro, /export default function FinanceiroCotista\(\{ modoFechamento = false,[^}]*aoVoltarDashboard \}/);
  assert.match(financeiro, /setPaginaAberta\(modoFechamento\)/);
  assert.match(financeiro, /paginaAberta && !modoFechamento/);
  assert.match(financeiro, /modoFechamento \? \[\{[\s\S]*?id: "fechamento-balanco"/);
  assert.doesNotMatch(financeiro, /rotulo: "Voos de empréstimo"/);
});

test("voos empréstimo são uma subaba do Diário de bordo e respeitam cotista e meses selecionados", () => {
  assert.match(referencia, /aria-label="Diário de bordo e voos de empréstimo"/);
  assert.match(referencia, /id="fb-subtab-emprestimos"[\s\S]*?>\s*Voos de empréstimo/);
  assert.match(referencia, /dashboard\?\.emprestimos_aeronave/);
  assert.match(referencia, /b\?\.meses\.includes\(String\(voo\.data/);
  assert.match(referencia, /voo\.tomador_socio_id === cadastroCotista\.socio_id/);
  assert.match(referencia, /voo\.tomador_cliente_id === cadastroCotista\.cliente_id/);
  assert.doesNotMatch(referencia, /Filtrar voos de empréstimo por cotista/);
});

test("Tela e PDF exibem o mesmo acerto calculado pelo backend, sem refazer a conta", () => {
  assert.match(referencia, /<AcertoContasCotistasResumo/);
  assert.match(referencia, /resultado=\{acerto\}/);
  assert.match(referencia, /lerAcertoCotistas\(d\?\.acerto_cotistas, mesesAcerto/);
  assert.match(referencia, /resultadoAcerto=\{acerto\}/);
  assert.match(pdf, /Somente \$\{periodo\}, sem saldo de meses anteriores/);
  for (const fonte of [referencia, pdf, acertoResumo, acertoHelper]) {
    assert.doesNotMatch(fonte, /calcularBalancoMensal|balanco_fontes/);
  }
  assert.match(acertoResumo, /item\.deId/);
  assert.match(acertoResumo, /item\.paraId/);
  assert.match(acertoResumo, /Quem paga/i);
  assert.match(acertoResumo, /Quem recebe/i);
  assert.match(acertoResumo, /Nenhuma transferência identificada/);
  assert.doesNotMatch(referencia, /const compensacoes = \(b\?\.compensacoes/);
});

test("Custo por hora mostra valores efetivos da aeronave e do cotista além da projeção", () => {
  assert.match(referencia, /Custo\/hora da aeronave no período/);
  assert.match(referencia, /money\(b\.custoHora\)/);
  assert.match(referencia, /Custo\/hora do cotista selecionado/);
  assert.match(referencia, /money\(participante\?\.custoHora \?\? null\)/);
  assert.match(referencia, /Projeção por hora/);
});

test("diário lista voos operacionais com dados detalhados e linhas expansíveis", () => {
  assert.match(referencia, /const voos = voosOperacionais\s*\.slice\(\)/);
  assert.match(referencia, /b\?\.fonteVoos \|\| voosOperacionais\.length/);
  assert.match(referencia, /buscarDetalhesDiario\(aeronaveIdRelatorio, ano, mes\)/);
  assert.match(referencia, /detalheDiarioDoVoo\(voo\)/);
  assert.match(referencia, /voos\.map\(\(voo, index\) => \{/);
  assert.match(referencia, /aria-expanded=\{expandido\}/);
  for (const coluna of ["Rota", "Part/corte Z", "Tempo Voo"]) {
    assert.ok(referencia.includes(coluna), `coluna ausente do Diário de bordo: ${coluna}`);
  }
});

test("lançamentos incluem despesas da aeronave e exibem uma coluna rateio por cotista", () => {
  assert.match(referencia, /d\?\.lancamentos \?\?/);
  assert.match(referencia, /numerosDocumentosDoLancamento\(lancamento\)/);
  assert.match(referencia, /\{numeroDocLancamento\(origem\) \|\| "—"\}/);
  assert.match(referencia, /renderizarOrdenacao\(`cotista:\$\{cotista\.id\}`, cotista\.nome, "Rateio · % \/ valor"\)/);
  assert.match(referencia, /rateioDoCotista\(origem, cotista, cotistas\)/);
});

test("tabela de lançamentos resolve fornecedor, pagador e valor e permite abrir os detalhes", () => {
  assert.match(referencia, /renderizarOrdenacao\("tipoRateio", "Tipo Rateio"\)/);
  assert.match(referencia, /nomeFornecedorLancamento\(origem, fornecedores\)/);
  assert.match(referencia, /nomePagadoresDoLancamento\(origem, cotistas\)/);
  assert.match(referencia, /formatarCentavos\(origem\.valorTotalCentavos \?\? origem\.valorCentavos\)/);
  assert.match(referencia, /aria-expanded=\{expandido\}/);
  assert.match(referencia, /documentosDoLancamento\(lancamento, cotistas\)/);
  assert.match(referencia, /origem\.baixaDireta[\s\S]*?<DropdownMenuItem onSelect=\{\(\) => setAlvoBaixa\(origem\)\}>Dar baixa/);

  const uuidFornecedor = "71dc1815-86bd-48a7-82aa-b59e7aa7c341";
  const uuidCotista = "9bac2d07-e847-4f74-8c64-7c654de5d58c";
  const lancamento = {
    id: "lancamento-1",
    fornecedor: uuidFornecedor,
    fornecedorId: `agenda:${uuidFornecedor}`,
    pagoPor: uuidCotista,
    rateios: [{ pagoPor: uuidCotista }],
    tipoRateio: "VARIAVEL_POR_HORA",
    tipo: null,
    status: "PAGO",
    valorCentavos: 10000,
    valorPagoCentavos: 0,
  };
  assert.equal(
    lancamentosUi.nomeFornecedorLancamento(lancamento, [{ id: `agenda:${uuidFornecedor}`, label: "Oficina Central" }]),
    "Oficina Central",
  );
  assert.equal(
    lancamentosUi.nomePagadoresDoLancamento(lancamento, [{
      id: uuidCotista,
      cliente_id: null,
      socio_id: null,
      cotista_ids: [],
      nome: "Marina Costa",
    }]),
    "Marina Costa",
  );
  assert.equal(lancamentosUi.tipoRateioLancamento(lancamento), "VARIAVEL POR HORA");
  assert.equal(lancamentosUi.valorPagoLancamento(lancamento), 10000);

  const cotista = { id: uuidCotista, cliente_id: null, socio_id: null, cotista_ids: [], nome: "Marina Costa", percentual_sociedade: 50 };
  const lancamentoRateado = {
    ...lancamento,
    rateios: [{ cotistaId: uuidCotista, cotista: "Marina Costa", percentual: 50, valorCentavos: 5000 }],
  };
  const rateio = lancamentosUi.rateioDoCotista(lancamentoRateado, cotista, [cotista]);
  assert.equal(rateio?.percentual, 50);
  assert.equal(rateio?.valorCentavos, 5000);
});

test("valor pago considera o total agregado mesmo com status atrasado obsoleto", () => {
  assert.equal(lancamentosUi.valorPagoLancamento({
    id: "despesa-rateada-integral", status: "EM_ATRASO", valorCentavos: 6098, valorPagoCentavos: 0, valorPagoRealCentavos: 6098,
  }), 6098);
});

test("PDF do fechamento ativo usa a seleção de cotistas e os cálculos consolidados", () => {
  assert.match(referencia, /montarBalanco\(d, cotistas, mesesSelecionados\)/);
  assert.match(referencia, /participantesDoRelatorio = b\.participantes\.filter/);
  assert.match(referencia, /participantes=\{participantesDoRelatorio\}/);
  assert.match(referencia, /Gerar PDF/);
  assert.match(calculo, /export function montarBalanco/);
  assert.match(calculo, /const acertos = new Map/);
  assert.match(calculo, /export function destaques/);
  assert.match(pdf, /export function BalancoClientePdf/);
  assert.match(pdf, /participantLaunchRows\(participante, balanco, dashboard, cotistas, fornecedores, lancamentos\)/);
  assert.match(pdf, /participante\.custo\.total/);
  assert.match(pdf, /rows: linhas\.map/);
});

test("fechamento usa um único PDF consolidado, com seleção de cotistas e quatro seções", async () => {
  const [atual, gerador] = await Promise.all([
    readFile(new URL("FechamentoBalancoReferencia.tsx", base), "utf8"),
    readFile(new URL("BalancoClientePdf.tsx", base), "utf8"),
  ]);
  assert.match(atual, /<DialogTitle(?:\s[^>]*)?>[^\n]*Gerar relatório do fechamento/);
  assert.match(atual, /Selecionar todos os cotistas/);
  assert.match(atual, /Incluir \$\{item\.nome\} no PDF/);
  assert.match(atual, /pdf\(\s*<BalancoClientePdf/);
  assert.doesNotMatch(atual, /window\.print\(\)/);
  assert.doesNotMatch(atual, /RelatorioFechamentoPdf/);
  for (const secao of ["01 · Balanço", "02 · Lançamentos", "03 · Custo por hora", "04 · Diário de bordo"]) {
    assert.ok(gerador.includes(secao), `seção ausente do PDF: ${secao}`);
  }
  assert.match(gerador, /Balanço financeiro/);
  assert.match(gerador, /orientation="landscape"/);
  assert.match(gerador, /render=\{\(\{ pageNumber, totalPages \}\)/);
});

test("aba Holdings mantém a baixa e dispõe de busca, tabela desktop e cartões para mobile", async () => {
  const holding = await readFile(new URL("../src/components/financeiro-share/AbaMovimentosHolding.tsx", import.meta.url), "utf8");
  assert.match(holding, /darBaixaMovimentoHolding\(alvo\.id/);
  assert.match(holding, /type="search"/);
  assert.match(holding, /hidden overflow-x-auto md:block/);
  assert.match(holding, /divide-y divide-border md:hidden/);
  assert.match(holding, /Holding \/ cotista/);
  assert.match(holding, /Aeronave/);
  assert.match(holding, /Vencimento/);
  assert.match(holding, /Valor/);
});

test("todos os usuários encontram o fechamento em Share Brasil e abrem a visão de balanço", async () => {
  const navegacao = await readFile(new URL("../src/types/navegacao.ts", import.meta.url), "utf8");
  const layout = await readFile(new URL("../src/components/layout/LayoutInterno.tsx", import.meta.url), "utf8");
  const dashboardFinanceiro = await readFile(new URL("../src/pages/DashboardFinanceiro.tsx", import.meta.url), "utf8");
  const menuShareBrasil = navegacao.split('"share-brasil": [')[1]?.split("  ],")[0];
  assert.ok(menuShareBrasil, "menu Share Brasil não encontrado");
  assert.match(menuShareBrasil, /id: "balanco-cotista", label: "Fechamento Balanço"/);
  assert.match(layout, /menuAtivo === "balanco-cotista" && \["financeiro", "share-brasil"\]\.includes\(ambiente\)[\s\S]*?balancoCotistaAberto/);
  assert.match(dashboardFinanceiro, /<FinanceiroCotista modoFechamento permiteEditarLancamentos=\{podeEditarLancamentos\}/);
  assert.match(dashboardFinanceiro, /setPodeEditarLancamentos\(papeis\.some/);
});

test("edição no Centro de Custo é habilitada no menu do gestor inclusive para lançamentos pagos", async () => {
  const layout = await readFile(new URL("../src/components/layout/LayoutInterno.tsx", import.meta.url), "utf8");
  assert.match(layout, /menuAtivo === "financeiro-cotista"\) return <FinanceiroCotista permiteBaixaShare permiteEditarLancamentos \/>/);
  assert.match(financeiro, /permiteEditarLancamentos=\{permiteEditarLancamentos\}/);
  assert.match(referencia, /const podeEditarLancamento = \(item: LancamentoDoBalanco\) =>[\s\S]*?permiteEditarLancamentos &&[\s\S]*?!item\.id\.startsWith\("emprestimo:"\)[\s\S]*?\["lancamentos", "rateio_despesas", "rateio_hold"\]\.includes\(norm\(item\.tipo\)\.toLowerCase\(\)\)/);
  assert.match(referencia, /const podeEditar = podeEditarLancamento\(origem\)/);
  assert.match(referencia, /if \(!podeEditarLancamento\(alvoEdicao\.item\)\)/);
});
