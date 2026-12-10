import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const pagina = ler("../src/pages/DashboardFinanceiro.tsx");
const cotista = ler("../src/components/FinanceiroCotista/FinanceiroCotista.tsx");
const fechamento = ler("../src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx");
const estilos = ler("../src/components/FinanceiroCotista/lancamentos-cotista-table.css");
const compacto = ler("../src/components/FinanceiroCotista/fechamento-compacto.css");
const geral = ler("../src/components/FinanceiroCotista/financeiro-cotista.css");

test("retorno ao dashboard usa a mesma linha do contexto da aeronave", () => {
  assert.match(pagina, /<FinanceiroCotista modoFechamento[^>]*aoVoltarDashboard=/);
  assert.doesNotMatch(pagina, /mb-3 flex justify-end[\s\S]{0,160}Dashboard financeiro/);
  assert.match(cotista, /cotista-contexto-acoes/);
  assert.match(cotista, /onClick=\{aoVoltarDashboard\}/);
});

test("fechamento reúne filtros e PDF acima das abas e totais na aba de lançamentos", () => {
  assert.match(fechamento, /className="fb-page-header"[\s\S]*?filtrosAbas[\s\S]*?Gerar PDF[\s\S]*?className="fb-commandbar"/);
  assert.match(fechamento, /className="fb-controles"[\s\S]*?<span>Lançamentos<\/span>[\s\S]*?<span>Total listado<\/span>/);
});

test("tabela permite redimensionar colunas e restaurar a largura padrão", () => {
  assert.match(fechamento, /role="separator"/);
  assert.match(fechamento, /iniciarRedimensionamentoLancamento\(chave, coluna\.minimo, evento\)/);
  assert.match(fechamento, /Math\.max\(minimo, larguraInicial \+ e\.clientX - inicioX\)/);
  assert.match(fechamento, /onDoubleClick=\{\(\) => setLarguras\(\(atual\) => \(\{ \.\.\.atual, \[chave\]: coluna\.largura \}\)\)\}/);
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

test("o CSS compacto é isolado do restante do Financeiro Cotista", () => {
  assert.match(cotista, /import "\.\/fechamento-compacto\.css"/);
  assert.match(cotista, /modoFechamento \? "financeiro-fechamento-compacto space-y-2"/);
  assert.match(compacto, /\.financeiro-profissional\.financeiro-fechamento-compacto/);
  assert.doesNotMatch(compacto, /\.fb(?:[-\s.{])/);
  assert.doesNotMatch(geral, /\.fb(?:[-\s.{])/);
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
