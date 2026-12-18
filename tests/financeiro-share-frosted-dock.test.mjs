import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ler = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("dock do Caixa Share recebe novos ícones sem substituir sua UI nem os cards da página", async () => {
  const [pagina, lancamentos, dock] = await Promise.all([
    ler("src/pages/FinanceiroShare.tsx"),
    ler("src/components/financeiro-share/LancamentosUnificados.tsx"),
    ler("src/components/ui/DockFinanceiroMac.tsx"),
  ]);

  assert.match(pagina, /max-w-\[560px\] grid-cols-3/);
  assert.match(pagina, /ABAS_PRINCIPAIS\.filter\(\(item\) => item\.id !== "inicio"\)/);
  assert.match(lancamentos, /<DockFinanceiroMac itens=\{itensDock\} \/>/);
  assert.match(dock, /import \{ IconesDock \} from "\.\/IconesDock"/);
  assert.match(dock, /const configuracao = IconesDock\[item\.id\]/);
  assert.match(dock, /configuracao\?\.icone \?\? item\.icone/);
  assert.match(dock, /configuracao\?\.paleta/);
  assert.match(dock, /className="share-dock-stage"/);
  assert.match(dock, /className="share-dock-row"/);
  assert.match(dock, /share-dock-tooltip/);
  assert.doesNotMatch(lancamentos, /DockFinanceiroShare/);
});
