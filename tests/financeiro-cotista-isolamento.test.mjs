import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const [unificados, espelho, layout] = await Promise.all([
  ler("../src/components/financeiro-share/LancamentosUnificados.tsx"),
  ler("../src/components/financeiro-share/EspelhoLancamentosCotista.tsx"),
  ler("../src/components/layout/LayoutInterno.tsx"),
]);

test("selecionar Financeiro Cotista substitui a tabela Caixa Share, sem sobreposição", () => {
  const modoExclusivo = unificados.indexOf("espelhoCotista && espelhoCotistaAberto ? (");
  const tabelaShare = unificados.indexOf('className="erp-tela"', modoExclusivo);
  assert.notEqual(modoExclusivo, -1, "o modo Cotista deve ter uma condição explícita de renderização exclusiva");
  assert.ok(tabelaShare > modoExclusivo, "a tabela Caixa Share deve ficar no ramo alternativo");
  assert.match(unificados.slice(modoExclusivo, tabelaShare), /<EspelhoLancamentosCotista\s*\/>/);
  assert.equal((unificados.match(/<EspelhoLancamentosCotista\s*\/>/g) || []).length, 1,
    "o espelho não deve ser renderizado novamente junto com a tabela Share");
});

test("dock fecha o espelho ao navegar para outra lista", () => {
  const dock = unificados.slice(unificados.indexOf("const itensDock"), unificados.indexOf("useEffect(() => { setPagina"));
  assert.equal((dock.match(/setEspelhoCotistaAberto\(false\)/g) || []).length, 4);
  assert.match(dock, /aoClicar: \(\) => setEspelhoCotistaAberto\(\(atual\) => !atual\)/);
});

test("o espelho apresenta somente lançamentos econômicos cotista nos meses e aeronave selecionados", () => {
  assert.match(espelho, /buscarDashboardCotista\(periodo\.inicio, periodo\.fim, aeronave\.id, undefined, meses\)/);
  assert.match(espelho, /lancamento\.aeronaveId === aeronave\.id && meses\.includes\(lancamento\.data\.slice\(0, 7\)\)/);
  assert.match(espelho, /lancamento\.aeronaveId === aeronaveFiltro/);
  assert.match(espelho, /cotista\.aeronave_id === aeronaveFiltro/);
  assert.match(espelho, /cotistasAeronave=\{cotistasVisiveis\}/);
  assert.match(espelho, /somenteLeitura/);
});

test("a rota dedicada Financeiro Cotista seleciona seu menu e não o módulo Financeiro Share", () => {
  assert.match(layout, /const rotaFinanceiroCotista = localizacao\.pathname === "\/gestor\/financeiro-cotista"/);
  assert.match(layout, /else if \(rotaFinanceiroCotista\) \{ setAmbiente\("gestor"\); setMenuAtivo\("financeiro-cotista"\); \}/);
  assert.match(layout, /else if \(ambiente === "gestor" && menu === "financeiro-cotista"\) navegar\("\/gestor\/financeiro-cotista"\)/);
  assert.match(layout, /if \(ambiente === "gestor" && menuAtivo === "financeiro-cotista"\) return <FinanceiroCotista \/>/);
  assert.ok(layout.indexOf('return <FinanceiroCotista />') < layout.indexOf('return <FinanceiroShare'),
    "a resolução do menu Cotista deve preceder a do Share");
});
