import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const pagina = ler("../src/pages/DashboardFinanceiro.tsx");
const cotista = ler("../src/components/FinanceiroCotista/FinanceiroCotista.tsx");
const fechamento = ler("../src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx");
const estilos = ler("../src/components/FinanceiroCotista/lancamentos-cotista-table.css");
const compacto = ler("../src/components/FinanceiroCotista/fechamento-compacto.css");
const fechamentoCss = ler("../src/components/FinanceiroCotista/fechamento-balanco.css");

test("contexto do financeiro cotista organiza os controlos numa topbar responsiva", () => {
  assert.match(pagina, /<FinanceiroCotista modoFechamento[^>]*aoVoltarDashboard=/);
  assert.doesNotMatch(pagina, /mb-3 flex justify-end[\s\S]{0,160}Dashboard financeiro/);
  assert.match(cotista, /aria-label="Contexto do financeiro cotista"/);
  assert.match(cotista, /className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"/);
  assert.match(cotista, /className="flex min-w-0 flex-1 flex-wrap items-center gap-2"/);
  assert.match(cotista, /onClick=\{aoVoltarDashboard\}/);
});

test("fechamento reúne filtros e PDF acima das abas e totais na aba de lançamentos", () => {
  assert.match(fechamento, /className="fb-page-header"[\s\S]*?filtrosAbas[\s\S]*?Gerar PDF[\s\S]*?className="fb-commandbar"/);
  assert.match(fechamento, /className="fb-controles"[\s\S]*?<span>Lançamentos<\/span>[\s\S]*?<span>Total listado<\/span>/);
});

test("tabela permite redimensionar colunas e restaurar a largura padrão", () => {
  assert.match(fechamento, /role="separator"/);
  assert.match(fechamento, /iniciarRedimensionamentoLancamento\(chave, coluna\.minimo, evento\)/);
  assert.match(fechamento, /limitarLarguraExcel\(larguraInicial \+ e\.clientX - inicioX, minimo\)/);
  assert.match(fechamento, /onDoubleClick=\{\(\) => setLarguras\(\(atual\) => \(\{ \.\.\.atual, \[chave\]: coluna\.largura \}\)\)\}/);
  assert.match(fechamento, /ajustarLarguraPorTeclado/);
  assert.match(fechamento, /aria-valuenow=/);
});

test("tabelas do fechamento usam grade visível estilo Excel", () => {
  assert.match(fechamento, /className="fb-excel-table cotista-grid-table text-xs"/);
  assert.match(fechamento, /className="fb-excel-table text-xs"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("categoria"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("custosMensais"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("usoMensal"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("sensibilidade"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("diario"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("emprestimoCustos"/);
  assert.match(fechamento, /renderizarRedimensionadorExcel\("emprestimoVoos"/);
  assert.match(fechamentoCss, /\.fb \.fb-excel-table\s*\{[^}]*table-layout: fixed/);
  assert.match(fechamentoCss, /\.fb \.fb-excel-table :is\(th, td\)\s*\{[^}]*border: 1px solid/);
  assert.match(fechamentoCss, /\.fb \.fb-column-resizer::after/);
});

test("larguras de colunas são calculadas sem ocultar dados, com rolagem horizontal como fallback", () => {
  assert.match(fechamento, /<colgroup>/);
  assert.match(fechamento, /Object\.entries\(COLUNAS_LANCAMENTOS\)\.map/);
  assert.match(fechamento, /cotistas\.map\(\(cotista\) =>\s*\(?\s*<col/);
  assert.match(fechamento, /style=\{\{ width: larguraTabelaLancamentos \}\}/);
  assert.match(estilos, /table-layout: fixed/);
  assert.match(estilos, /overflow: auto/);
});

test("a tabela usa rolagem própria com cabeçalho fixo e limite responsivo", () => {
  assert.match(estilos, /\.cotista-table-viewport\s*\{[^}]*max-height: 68dvh/);
  assert.match(estilos, /\.cotista-grid-table thead th\s*\{[^}]*position: sticky/);
  assert.match(compacto, /\.app-main-scroll main:has\(\.balanco-cotista-workspace\)/);
});

test("Financeiro Cotista dispensa CSS local e mantém os layouts responsivos", () => {
  assert.doesNotMatch(cotista, /^import .*\.(?:css|scss|sass)/m);
  assert.doesNotMatch(fechamento, /^import .*\.(?:css|scss|sass)/m);
  assert.match(cotista, /modoFechamento \? "space-y-3" : "space-y-4"/);
  assert.match(cotista, /grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4/);
  assert.match(fechamento, /grid grid-cols-1 gap-4 lg:grid-cols-12/);
  assert.match(fechamento, /overflow-x-auto/);
  assert.match(fechamento, /sticky left-0 z-10 bg-card/);
  assert.match(fechamento, /print:hidden/);
  assert.match(fechamento, /print:shadow-none/);
});

test("cartão de combustível mostra preço médio por litro e consumo por hora de voo", () => {
  assert.match(fechamento, /Preço médio por litro/);
  assert.match(fechamento, /money\(b\.precoMedioLitro\)\}\/L/);
  assert.match(fechamento, /Consumo por hora de voo/);
  assert.match(fechamento, /participante \? participante\.consumoHora : b\.consumoHora/);
  assert.match(fechamento, /L\/h/);
});

test("balanço distingue custos reais e de empréstimos e mantém acerto independente", () => {
  const painel = fechamento.split('{aba === "balanco" && (')[1].split('{aba === "acerto" && (')[0];
  assert.match(painel, /Gastos sem empréstimo/);
  assert.match(painel, /Adicional de empréstimos/);
  assert.match(painel, /Total da aeronave/);
  assert.match(painel, /money\(b\.total\.total\)/);
  assert.match(painel, /fb-grid fb-g2 fb-analysis/);
  assert.equal((painel.match(/className="fb-legend"/g) || []).length, 1);
  assert.match(fechamento, /id="fb-panel-acerto"[\s\S]*?<AcertoContasCotistasResumo/);
});

test("Novo lançamento usa o par de cores de ação do tema unificado", () => {
  assert.match(estilos, /\.cotista-ledger-shell \.cotista-btn-primary\s*\{[^}]*background: var\(--app-action\);[^}]*color: var\(--app-action-text\)/);
  assert.match(estilos, /\.cotista-ledger-shell \.cotista-btn-primary:hover:not\(:disabled\)\s*\{[^}]*background: var\(--app-action-hover\);[^}]*color: var\(--app-action-text\)/);
  assert.doesNotMatch(estilos, /\.cotista-btn-primary\s*\{[^}]*background: var\(--grid-accent\)/);
});

test("baixa de responsabilidade da Share fica identificada sem habilitar a ação", () => {
  const lancamentos = ler("../src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx");
  assert.match(lancamentos, /disabled=\{!podeDarBaixa\(item\)\}[\s\S]*?item\.reembolsavel && !podeDarBaixa\(item\) \? "Baixa Share" : "Dar baixa"/);
  assert.match(fechamento, /const baixaResponsabilidadeShare = origem\.reembolsavel && !podeDarBaixa/);
  assert.match(fechamento, /baixaResponsabilidadeShare && <DropdownMenuItem disabled>Baixa Share<\/DropdownMenuItem>/);
});
