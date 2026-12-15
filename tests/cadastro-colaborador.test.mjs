import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  formatarCpf,
  formatarTelefone,
  aplicarMascara,
} from "../src/lib/cadastro-colaborador.ts";
test("cadastro e edição usam listas distintas para departamento e função", async () => {
  const source = await readFile(
    new URL("../src/components/colaboradores/FormularioColaborador.tsx", import.meta.url),
    "utf8",
  );
  const lista = (nome) => {
    const opcoes = source.match(new RegExp(`export const ${nome} = \\[([\\s\\S]*?)\\n\\];`))?.[1] ?? "";
    return [...opcoes.matchAll(/"([^"]+)"/g)].map(([, valor]) => valor);
  };
  assert.deepEqual(lista("departamentos"), [
    "Coordenador de Voo",
    "CTM",
    "Tripulante",
    "Financeiro",
    "Piloto Chefe",
    "Serviços Gerais",
    "Auxiliar Administrativo",
  ]);
  assert.deepEqual(lista("funcoes"), [
    "Coordenador de Voo",
    "CTM",
    "Tripulante",
    "Financeiro",
    "Financeiro Master",
    "Piloto Chefe",
    "Serviços Gerais",
    "Auxiliar Administrativo",
  ]);
  assert.match(source, /values\.departamento = departamento\.toUpperCase\(\)/);
  assert.match(source, /values\.departamentos_email = departamento\.toUpperCase\(\)/);
  assert.match(source, /name="funcao"/);
  assert.match(source, /opcoesFuncao\(funcao\)/);
});
test("confirmação inline de descarte não dispara toast duplicado", async () => {
  const source = await readFile(
    new URL("../src/components/colaboradores/FormularioColaborador.tsx", import.meta.url),
    "utf8",
  );
  const confirmacao = source.match(/\{descartar \? \(([\s\S]*?)\) : null\}/)?.[1];
  assert.ok(confirmacao, "a confirmação de descarte deve continuar presente no formulário");
  assert.match(confirmacao, /Descartar este preenchimento\?/);
  assert.match(confirmacao, /As alterações ainda não foram salvas\./);
  assert.doesNotMatch(confirmacao, /TransientNotice|toast\./);
  assert.match(source, /\{erro && <TransientNotice status="error">/,
    "avisos de erro legítimos continuam usando o toast transitório");
});
test("CPF recebe separadores e preserva zeros durante digitação e colagem", () => {
  assert.equal(formatarCpf("12345678910"), "123.456.789-10");
  assert.equal(formatarCpf("123.456.789-10"), "123.456.789-10");
  assert.equal(formatarCpf("01234567890"), "012.345.678-90");
  assert.equal(formatarCpf("1234"), "123.4");
  assert.equal(formatarCpf(""), "");
});
test("telefone admite fixo, celular e colagem com código do Brasil", () => {
  assert.equal(formatarTelefone("6533221100"), "(65)3322-1100");
  assert.equal(formatarTelefone("65987654321"), "(65)98765-4321");
  assert.equal(formatarTelefone("+55 (65) 98765-4321"), "(65)98765-4321");
  assert.equal(formatarTelefone("(65)3322-1100"), "(65)3322-1100");
  assert.equal(formatarTelefone(""), "");
});
test("edição mantém o cursor em relação à sequência de dígitos", () => {
  let cursor;
  const input = {
    value: "12345678910",
    selectionStart: 5,
    setSelectionRange: (inicio) => (cursor = inicio),
  };
  aplicarMascara(input, formatarCpf);
  assert.equal(input.value, "123.456.789-10");
  assert.equal(cursor, 6);
});
