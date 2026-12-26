import assert from "node:assert/strict";
import test from "node:test";
import { sugerirPeriodicidadeCategoria } from "../src/lib/categoria-periodicidade.ts";

test("categorias recorrentes sugerem mensal ou anual ignorando caixa e acentos", () => {
  for (const categoria of ["HANGAR FIXO MENSAL", "ADM", "TRIPULANTES", "CONTABILIDADE"]) {
    assert.deepEqual(sugerirPeriodicidadeCategoria(categoria), { periodicidade: "MENSAL", exigeEscolha: false });
  }
  for (const categoria of ["SEGUROS", "ASSINATURAS", "C.M.A", "HABILITAÇÕES"]) {
    assert.deepEqual(sugerirPeriodicidadeCategoria(categoria), { periodicidade: "ANUAL", exigeEscolha: false });
  }
  assert.deepEqual(sugerirPeriodicidadeCategoria("habilitações"), { periodicidade: "ANUAL", exigeEscolha: false });
});

test("manutenção de aeronave não recebe padrão e exige escolha explícita", () => {
  assert.deepEqual(sugerirPeriodicidadeCategoria("MANUTENÇÃO AERONAVE"), { periodicidade: null, exigeEscolha: true });
  assert.deepEqual(sugerirPeriodicidadeCategoria("Manutenção de Aeronave"), { periodicidade: null, exigeEscolha: true });
});

test("categoria sem regra não força nem substitui a periodicidade atual", () => {
  assert.deepEqual(sugerirPeriodicidadeCategoria("Combustível"), { periodicidade: null, exigeEscolha: false });
});


test("os cinco fluxos financeiros verificam e gravam a subcategoria no índice correto", async () => {
  const { readFile } = await import("node:fs/promises");
  const [envio, programacao, novoShare, destino, holding] = await Promise.all([
    readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/financeiro-share/ProgramarContaAPagarDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/financeiro-share/NovoLancamentoShareDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/dashboard/DespesaDestinoDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/caixa-holding/NovoMovimentoHoldingDialog.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(envio, /subcategoriaObrigatoria && !temSubcategoriaSelecionada/);
  assert.match(envio, /subcategoria_4: id === "subcategoria_4"/);
  assert.match(programacao, /if \(subcategorias\.length > 0 && !subcategoriaCampo\) return null/);
  assert.match(programacao, /base\[subcategoriaCampo\] = alvo/);
  assert.match(novoShare, /opcoesSubcategoriaCliente\.length > 0 && !opcoesSubcategoriaCliente\.some/);
  assert.match(novoShare, /subcategoria_4: categoriaClienteSubcategoriaCampo === "subcategoria_4"/);
  assert.match(destino, /subcategoria_4: subcategoriaCampo === "subcategoria_4"/);
  assert.match(holding, /subcategoria_4: subcategoriaCampo === "subcategoria_4"/);
});
