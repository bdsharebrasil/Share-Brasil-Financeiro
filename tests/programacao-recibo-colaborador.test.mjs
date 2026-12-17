import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EmissaoRecibo.tsx", import.meta.url), "utf8");
const programacao = await readFile(new URL("../src/components/financeiro-share/ProgramarContaAPagarDialog.tsx", import.meta.url), "utf8");
const historico = await readFile(new URL("../src/components/financeiro-share/HistoricoRecibos.tsx", import.meta.url), "utf8");
const api = await readFile(new URL("../src/lib/colaborador-api.ts", import.meta.url), "utf8");

test("recibo de colaborador vai direto para programação financeira Share, sem e-mail", () => {
  const fluxo = pagina.slice(pagina.indexOf("const programarEmail"), pagina.indexOf("const fecharPdfPreview"));

  assert.match(fluxo, /if \(recibo\.tipo_recibo === "recibo_colaborador"\)[\s\S]*?setModalEmail\(false\);[\s\S]*?setReciboProgramacao\(recibo\);[\s\S]*?return;/);
  assert.match(historico, /recibo\.tipo_recibo === "recibo_colaborador" \? "Programar despesa Share"/);
});

test("programação de colaborador cria conta Share sem exigir nem enviar rateio de cotistas", () => {
  assert.match(programacao, /const colaboradorShare = recibo\?\.tipo_recibo === "recibo_colaborador"/);
  assert.match(programacao, /if \(!dataVencimento \|\| \(!colaboradorShare && \(!aeronaveId \|\| !selecionados\.length \|\| !percentualOk\)\)\)/);
  assert.match(programacao, /linhas: colaboradorShare \? \[\] : selecionados\.map/);
  assert.match(programacao, /colaboradorShare \? \([\s\S]*?Rateio na baixa[\s\S]*?\) : <Secao\s+titulo="Cotistas e percentual de uso"/);
  assert.match(api, /aeronave_id: string \| null/);
});

test("programação Share usa categorias Share para despesa de empresa", () => {
  assert.match(pagina, /alvo\?\.tipo_recibo === "recibo_colaborador" && alvo\.natureza_despesa === "empresa"[\s\S]*?opcoes\.categorias\.map/);
});
