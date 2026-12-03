import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
const componente = await readFile(new URL("../src/components/ui/DockFinanceiroMac.tsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/components/ui/dock-share.css", import.meta.url), "utf8");
test("dock usa células fixas e anima somente escala e subida do botão", () => {
  assert.match(componente, /useRef<HTMLDivElement>\(null\)/);
  assert.match(componente, /<motion\.div ref=\{ref\} className="share-dock-slot group"/);
  assert.match(componente, /scale: reduzirMovimento \? 1 : escala, y: reduzirMovimento \? 0 : subida/);
  assert.match(componente, /\[1, 1\.10, 1\.52, 1\.10, 1\]/);
  assert.match(componente, /\[0, -3, -9, -3, 0\]/);
  assert.doesNotMatch(componente, /(?:width|height): reduzirMovimento/);
  assert.match(css, /\.share-dock-track\s*\{[^}]*height: 64px/);
  assert.match(css, /\.share-dock-slot\s*\{[^}]*flex: 0 0 var\(--dock-item\)/);
  assert.match(css, /\.share-dock-button\s*\{[^}]*width: var\(--dock-item\); height: var\(--dock-item\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
