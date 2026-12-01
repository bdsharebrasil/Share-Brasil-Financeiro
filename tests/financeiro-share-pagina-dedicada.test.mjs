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

test("Financeiro Share fica no menu lateral do ambiente Financeiro e abre a página dedicada", () => {
  const menuFinanceiro = navegacao.slice(navegacao.indexOf("  financeiro: ["), navegacao.indexOf('  "share-brasil": ['));
  assert.match(menuFinanceiro, /id: "financeiro-share", label: "FINANCEIRO SHARE"/);
  assert.match(layout, /ambiente === "financeiro" && menuAtivo === "financeiro-share"/);
  assert.match(pagina, /rotulo: "Caixa Share"/);
  for (const rotulo of ["Folha de Pagamento", "Recibos e NFs Saída", "Baixa Cotista Portal", "Caixa Holding", "Configurações"]) {
    assert.ok(pagina.includes(rotulo), `a página deve conter a seção ${rotulo}`);
  }
});

test("atalhos financeiros do dashboard abrem a respectiva seção da página dedicada", () => {
  assert.match(dashboard, /entrada:\s*"caixa-share"/);
  assert.match(dashboard, /saida:\s*"caixa-share"/);
  assert.match(dashboard, /baixas:\s*"baixa-cotista-portal"/);
  assert.match(dashboard, /holding:\s*"caixa-holding"/);
  assert.match(dashboard, /folha:\s*"folha-pagamento"/);
  assert.match(dashboard, /"nf-saida":\s*"recibos-nf-saida"/);
  assert.match(dashboard, /aoNavegar\("financeiro-share",\s*ABA_FINANCEIRO_SHARE_POR_MODULO\[id\]\)/);
  assert.match(layout, /setAmbiente\("financeiro"\)[\s\S]*setAbaFinanceiroShareInicial\(aba \|\| "caixa-share"\)/);
  assert.match(pagina, /useState<AbaFinanceiroShare>\(\(\) => normalizarAbaInicial\(abaInicial\)\)/);
});

test("KPIs mensais aplicam o mesmo filtro de segmento usado na tabela e no PDF", () => {
  const resumo = relatorio.slice(relatorio.indexOf("const resumoMes = useMemo"), relatorio.indexOf("const consolidadoPorGrupo"));
  assert.match(resumo, /if \(!correspondeSegmento\(linha, segmento\)\) return acc/);
  assert.match(resumo, /\[linhasMesBase, segmento, statusFiltro\]/);
});
