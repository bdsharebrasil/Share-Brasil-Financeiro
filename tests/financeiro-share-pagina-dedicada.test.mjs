import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");

const [navegacao, layout, dashboard, pagina, relatorio] = await Promise.all([
  ler("../src/types/navegacao.ts"),
  ler("../src/components/layout/LayoutInterno.tsx"),
  ler("../src/components/dashboard/gestor/DashboardGestorResumo.tsx"),
  ler("../src/pages/FinanceiroShare.tsx"),
  ler("../src/components/financeiro-share/RelatorioMensalCaixaShare.tsx"),
]);

test("Financeiro Share fica no sidebar do Gestor e abre a página dedicada", () => {
  const menuFinanceiro = navegacao.slice(navegacao.indexOf("  financeiro: ["), navegacao.indexOf('  "share-brasil": ['));
  const menuGestor = navegacao.slice(navegacao.indexOf("  gestor: ["), navegacao.indexOf("  portal: ["));
  assert.doesNotMatch(menuFinanceiro, /financeiro-share/i);
  assert.match(menuGestor, /id: "financeiro-share", label: "Financeiro Share"/);
  assert.match(layout, /ambiente === "gestor" && menuAtivo === "financeiro-share"/);
  assert.match(layout, /\/gestor\/financeiro-share\/\$\{aba \|\| "inicio"\}/);
  assert.match(pagina, /aoSelecionarAba\?\.\(id\)/);
  assert.match(pagina, /IndicadorPagina[^>]*>Gestor \/ Financeiro Share/);
  assert.match(pagina, /rotulo: "Caixa Share"/);
  for (const rotulo of ["Folha de Pagamento", "Recibos e NFs Saída", "Baixa Cotista Portal", "Caixa Holding", "Configurações"]) {
    assert.ok(pagina.includes(rotulo), `a página deve conter a seção ${rotulo}`);
  }
});

test("atalhos da Visão Geral continuam abrindo os módulos originais", () => {
  assert.match(dashboard, /onClick=\{\(\) => abrir\(id\)\}/);
  assert.doesNotMatch(dashboard, /aoNavegar\("financeiro-share"/);
  assert.match(dashboard, /const params = new URLSearchParams\(\{ modulo: id \}\)/);
  assert.match(dashboard, /navigate\(`\/\?\$\{params\.toString\(\)\}`\)/);
  assert.match(layout, /navegar\(`\/gestor\/financeiro-share\/\$\{aba \|\| "inicio"\}`\)/);
  assert.match(layout, /aoSelecionarAba=\{\(aba\) => navegar\(`\/gestor\/financeiro-share\/\$\{aba\}`\)\}/);
  assert.match(pagina, /useState<AbaFinanceiroShare>\(\(\) => normalizarAbaInicial\(abaInicial\)\)/);
});

test("Caixa Holding mantém as abas do Financeiro Share visíveis", () => {
  assert.doesNotMatch(layout, /const CaixaHolding = lazy/);
  assert.doesNotMatch(layout, /abaFinanceiroShareInicial === "caixa-holding"/);
  assert.match(pagina, /abaAtiva === "caixa-holding"/);
  assert.match(pagina, /<CaixaHolding aoVoltar=/);
});

test("KPIs mensais aplicam o mesmo filtro de segmento usado na tabela e no PDF", () => {
  const resumo = relatorio.slice(relatorio.indexOf("const resumoMes = useMemo"), relatorio.indexOf("const consolidadoPorGrupo"));
  assert.match(resumo, /if \(!correspondeSegmento\(linha, segmento\)\) return acc/);
  assert.match(resumo, /\[linhasMesBase, segmento, statusFiltro\]/);
});
