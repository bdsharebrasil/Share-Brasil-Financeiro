import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const css = readFileSync(new URL("../src/styles/plano-de-voo.css", import.meta.url), "utf8");
const rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
const lum = h => rgb(h).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
const cor = k => css.match(new RegExp("--plano-cabecalho-"+k+": (#[0-9a-f]{6});","i"))[1];
test("títulos, subtítulos e ícones contrastam sobre o cabeçalho", () => {
  for (const k of ["titulo","subtitulo","icone"]) {
    const [clara, escura] = [lum(cor(k)), lum(cor("fundo"))].sort((a, b) => b - a);
    assert.ok((clara+.05)/(escura+.05) >= 4.5, k);
  }
});
