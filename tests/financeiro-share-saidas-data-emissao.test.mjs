import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { linhasDeContasAPagar } from "../src/components/financeiro-share/linhas-contas.ts";

function carregarApiFinanceira() {
  const source = readFileSync(new URL("../src/lib/financeiro-share-api.ts", import.meta.url), "utf8")
    .replaceAll("import.meta.env", "({})");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const modulo = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (nome) => {
      if (nome === "./documentos-financeiros") return {};
      if (nome === "./api") return { API_BASE: "https://api.test" };
      if (nome === "./errors") return {};
      if (nome === "./supabase") return {
        supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "teste" } } }) } },
      };
      if (nome === "@/lib/money") return {};
      throw new Error(`Dependência não simulada: ${nome}`);
    },
    modulo,
    modulo.exports,
  );
  return modulo.exports;
}

test("saídas usam data_emissao da API para filtrar todos os lançamentos do mês", async () => {
  const fetchOriginal = globalThis.fetch;
  const saidas = [
    { id: "saida-1", data_emissao: "2026-12-02", criado_em: "2026-11-30T12:00:00Z", valor_centavos: 12500, descricao: "Combustível", status: "EM_ABERTO", grupoCategoria: "", grupo_categoria: "DESPESAS EMPRESA" },
    { id: "saida-2", data_emissao: "2026-12-18", criado_em: "2026-11-29T12:00:00Z", valor_centavos: 8500, descricao: "Manutenção", status: "PAGO", grupo_categoria: "DESPESAS EMPRESA" },
  ];
  const requisicoes = [];
  globalThis.fetch = async (url) => {
    requisicoes.push(new URL(String(url)));
    return String(url).includes("/api/financeiro/lancamentos")
      ? Response.json({
        lancamentos: [
          ...saidas,
          { id: "entrada-1", data_emissao: "2026-12-03", fluxo: "ENTRADA", tipo_caixa: "SHARE" },
        ],
      })
      : Response.json(saidas);
  };

  try {
    const api = carregarApiFinanceira();
    const contas = await api.buscarContasAPagar({ incluirReembolsos: true });
    const linhasDezembro = linhasDeContasAPagar(contas)
      .filter((linha) => linha.dataLancamento.slice(0, 7) === "2026-12");

    assert.deepEqual(linhasDezembro.map((linha) => linha.id), ["saida-1", "saida-2"]);

    const lancamentosDoCaixa = await api.buscarCaixaEmpresa({
      caixa: "SHARE",
      fluxo: "SAIDA",
      competencia: "2026-12",
    });
    assert.deepEqual(lancamentosDoCaixa.map((lancamento) => lancamento.id), ["saida-1", "saida-2"]);
    assert.deepEqual(lancamentosDoCaixa.map((lancamento) => lancamento.grupoCategoria), [
      "DESPESAS EMPRESA",
      "DESPESAS EMPRESA",
    ]);
    assert.equal(requisicoes.at(-1).searchParams.get("caixa"), "SHARE");
    assert.equal(requisicoes.at(-1).searchParams.get("inicio"), "2026-12-01");
    assert.equal(requisicoes.at(-1).searchParams.get("fim"), "2026-12-31");
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
