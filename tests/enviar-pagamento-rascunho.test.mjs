import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagina = await readFile(new URL("../src/pages/EnviarPagamento.tsx", import.meta.url), "utf8");

test("excluir rascunho ativo impede autosaves pendentes e cleanup de recriá-lo", () => {
  assert.match(pagina, /const rascunhosExcluidosRef = useRef\(new Set<string>\(\)\)/);
  assert.match(pagina, /if \(rascunhosExcluidosRef\.current\.has\(id\)\) return null/);
  assert.match(pagina, /rascunhosExcluidosRef\.current\.add\(rascunho\.id\);\s*try \{\s*await filaSalvamento\.current;\s*await excluirRascunhoEnvioPagamento/);
  assert.match(pagina, /setEnvioRecemCriado\(null\)/);
  assert.match(pagina, /rascunhosExcluidosRef\.current\.delete\(rascunho\.id\)/);
});

test("progresso do lote é salvo no servidor depois de cada destinatário e conversão", () => {
  assert.match(pagina, /const progressoLote: Record<string, string> = Object\.fromEntries\(cotistasParaCriar\.map/);
  assert.match(pagina, /dados: \{ \.\.\.construirDadosRascunho\(\), enviosPorCotista: idsEnviosPorCotista\(criados\), progressoLote: \{ \.\.\.progressoLote \} \}/);
  assert.match(pagina, /criados\[cotista\.id\] = criado;\s*progressoLote\[cotista\.id\] = "CRIADO";[\s\S]*?await persistirProgressoLote\(\);/);
  assert.match(pagina, /await converterEnvio\(envio\);[\s\S]*?progressoLote\[cotista\.id\] = "CONVERTIDO";[\s\S]*?await persistirProgressoLote\(\);/);
  assert.match(pagina, /const idsPorCotista = \(dados\.enviosPorCotista \|\| \{\}\) as Record<string, string>/);
});
