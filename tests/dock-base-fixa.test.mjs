import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
const componente = await readFile(new URL("../src/components/ui/DockFinanceiroMac.tsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/components/ui/dock-share.css", import.meta.url), "utf8");
test("dock usa células fixas e anima somente escala e subida do botão", () => {
  assert.match(componente, /className="share-dock-slot"[\s\S]*?width: `\$\{baseSize\}px`,\s*height: `\$\{baseSize\}px`/);
  assert.match(componente, /visual\.style\.transform = `translate3d\(0, \$\{lStep\.value\.toFixed\(2\)\}px, 0\) scale\(\$\{sStep\.value\.toFixed\(4\)\}\)`/);
  assert.doesNotMatch(componente, /slotRefs\.current\[i\]\.style\.(?:width|height|transform)/);
  assert.match(css, /\.share-dock-slot\s*\{[^}]*flex: 0 0 auto/);
  assert.match(css, /\.share-dock-button\s*\{[^}]*width: 100%;\s*height: 100%/);
  assert.match(css, /\.share-dock-visual\s*\{[^}]*will-change: transform/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
