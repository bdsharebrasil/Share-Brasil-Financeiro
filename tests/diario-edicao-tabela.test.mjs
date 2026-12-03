import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../src/pages/DiarioBordo.tsx", import.meta.url), "utf8");

test("eventos do menu portado não iniciam arraste nem bloqueiam a edição da tabela", () => {
  assert.match(page, /const isWithinTable = \(event: React\.SyntheticEvent<HTMLDivElement>\) =>\s*event\.target instanceof Node && event\.currentTarget\.contains\(event\.target\);/);
  assert.equal((page.match(/if \(!isWithinTable\(event\)\) return;/g) || []).length, 4);
  assert.match(page, /DropdownMenuItem onSelect=\{\(\) => onEdit\(entry\)\}>.*Editar/);
});
