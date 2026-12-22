import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { classificarPastaFinanceira, deduplicarPastasMovimentacoes } from "../src/lib/pastas-movimentacoes-financeiras.ts";

const despesa = (id) => ({
  id,
  data: "2026-12-01",
  descricao: "Despesa",
  numero_doc: null,
  tipo_caixa: "CLIENTE",
  valor: 100,
  status: "pago",
  email: "",
});

const pasta = (id, nome, tipo, vooId, despesaId, aeronaveId = "aeronave-1") => ({
  id,
  nome,
  tipo,
  quantidade: 1,
  aeronaves: [{
    id: aeronaveId,
    aeronave_id: aeronaveId,
    aeronave: aeronaveId,
    quantidade: 1,
    voos: [{
      id: vooId,
      numero_voo: "GRF-0104/26",
      periodo: null,
      quantidade: 1,
      despesas: [despesa(despesaId)],
    }],
  }],
});

test("deduplica pastas por nome e categoria, mesclando voos e despesas sem colapsar holding", () => {
  const pastas = deduplicarPastasMovimentacoes([
    pasta("cliente:1", "Cliente Árvore", "cliente", "voo-1", "despesa-1"),
    pasta("cliente:1-duplicado", "  CLIENTE ARVORE  ", "cliente", "voo-1", "despesa-1"),
    pasta("cliente:1-outro-voo", "Cliente Árvore", "cliente", "voo-2", "despesa-2"),
    pasta("holding:1", "Cliente Árvore", "holding", "voo-3", "despesa-3"),
    pasta("socio_hold:1", "Sócio Árvore", "socio hold", "voo-4", "despesa-4"),
  ]);

  assert.equal(pastas.length, 3);
  const cliente = pastas.find((item) => item.id.startsWith("cliente:"));
  const holding = pastas.find((item) => item.id.startsWith("holding:"));
  const socioHold = pastas.find((item) => item.id.startsWith("socio_hold:"));

  assert.equal(cliente?.quantidade, 2);
  assert.equal(cliente?.aeronaves.length, 1);
  assert.equal(cliente?.aeronaves[0].voos.length, 2);
  assert.equal(holding?.quantidade, 1);
  assert.equal(socioHold?.quantidade, 1);
  assert.equal(classificarPastaFinanceira(cliente), "cliente");
  assert.equal(classificarPastaFinanceira(holding), "holding");
  assert.equal(classificarPastaFinanceira(socioHold), "socio_hold");
});

test("deduplica variações com complemento após vírgula quando o nome principal existe", () => {
  const pares = [
    ["WATT - DISTRIBUIDORA BRASIL", "WATT - DISTRIBUIDORA BRASIL,CARVALIMA TRANSPORTE"],
    [
      "JOSMEYR OLIVEIRA SOCIEDADE UNIPESSOAL DE ADVOCACIA",
      "JOSMEYR OLIVEIRA SOCIEDADE UNIPESSOAL DE ADVOCACIA, OUTRO NOME",
    ],
    [
      "AGRITEX COMERCIAL AGRICOLA LTDA",
      "AGRITEX COMERCIAL AGRICOLA LTDA,AGRICULTURA E PECUARIA",
    ],
  ];
  const pastas = deduplicarPastasMovimentacoes(
    pares.flatMap(([principal, variacao], index) => [
      pasta(`cliente:${index}:principal`, principal, "cliente", `voo:${index}:1`, `despesa:${index}:1`),
      pasta(`cliente:${index}:variacao`, variacao, "cliente", `voo:${index}:2`, `despesa:${index}:2`),
    ]),
  );

  assert.equal(pastas.length, pares.length);
  for (const [nomePrincipal] of pares) {
    const cliente = pastas.find((item) => item.nome === nomePrincipal);
    assert.ok(cliente);
    assert.equal(cliente.quantidade, 2);
    assert.equal(cliente.aeronaves[0].voos.length, 2);
  }
});

test("mantém aeronaves distintas dentro da mesma pasta de cotista", () => {
  const [cliente] = deduplicarPastasMovimentacoes([
    pasta("cliente:1", "Cliente Árvore", "cliente", "voo-1", "despesa-1", "aeronave-550"),
    pasta("cliente:1", "Cliente Árvore", "cliente", "voo-2", "despesa-2", "aeronave-cheyenne"),
  ]);

  assert.equal(cliente.aeronaves.length, 2);
  assert.deepEqual(cliente.aeronaves.map((item) => item.aeronave_id), ["aeronave-550", "aeronave-cheyenne"]);
  assert.equal(cliente.quantidade, 2);
});

test("mantém a chave canônica ao mesclar aeronave sem ID entre registros identificados", () => {
  const identificado = pasta("cliente:1", "Cliente Árvore", "cliente", "voo-1", "despesa-1", "air-550");
  identificado.aeronaves[0].aeronave = "PT-OJG";
  const semId = pasta("cliente:1", "Cliente Árvore", "cliente", "voo-2", "despesa-2", "");
  semId.aeronaves[0].aeronave = "PT-OJG";
  semId.aeronaves[0].aeronave_id = null;
  const repetido = pasta("cliente:1", "Cliente Árvore", "cliente", "voo-3", "despesa-3", "air-550");
  repetido.aeronaves[0].aeronave = "PT-OJG";
  const [cliente] = deduplicarPastasMovimentacoes([identificado, semId, repetido]);

  assert.equal(cliente.aeronaves.length, 1);
  assert.equal(cliente.aeronaves[0].aeronave_id, "air-550");
  assert.equal(cliente.aeronaves[0].voos.length, 3);
  assert.equal(cliente.quantidade, 3);
});

test("mescla competências mensais duplicadas mesmo quando período e ID têm formatos diferentes", () => {
  const mensal = (id, periodo, despesaId) => ({
    id,
    numero_voo: "Sem número de voo",
    periodo,
    quantidade: 1,
    despesas: [despesa(despesaId)],
  });
  const [cliente] = deduplicarPastasMovimentacoes([{
    ...pasta("cliente:1", "Cliente Árvore", "cliente", "voo:1", "despesa:1"),
    aeronaves: [{
      id: "air:1", aeronave_id: "air-550", aeronave: "PT-OJG", quantidade: 2,
      voos: [mensal("month:2026-10", "2026-10", "out-1"), mensal("month:duplicate", "10/2026", "out-2")],
    }],
  }]);

  assert.equal(cliente.aeronaves[0].voos.length, 1);
  assert.equal(cliente.aeronaves[0].voos[0].quantidade, 2);
  assert.equal(cliente.aeronaves[0].voos[0].despesas.length, 2);
});

test("mantém separados nomes parecidos sem correspondência exata antes da vírgula", () => {
  const pastas = deduplicarPastasMovimentacoes([
    pasta("cliente:1", "WATT - DISTRIBUIDORA BRASIL", "cliente", "voo-1", "despesa-1"),
    pasta("cliente:2", "WATT - DISTRIBUIDORA BRASIL S/A", "cliente", "voo-2", "despesa-2"),
  ]);

  assert.equal(pastas.length, 2);
});

test("classifica pastas com socio_id como sócio hold, sem misturá-las com clientes", () => {
  const socioHold = pasta("socio:armando", "ARMANDO", "cliente", "voo-socio", "despesa-socio");
  socioHold.socio_id = "armando-id";
  const cliente = pasta("cliente:armando", "ARMANDO", "cliente", "voo-cliente", "despesa-cliente");
  const pastas = deduplicarPastasMovimentacoes([cliente, socioHold]);

  assert.equal(pastas.length, 2);
  assert.equal(classificarPastaFinanceira(socioHold), "socio_hold");
  assert.equal(classificarPastaFinanceira(cliente), "cliente");
});

test("reconhece a categoria socio_hold enviada pelo endpoint", () => {
  const socioHold = pasta("socio_hold:armando", "ARMANDO", "cliente", "voo-1", "despesa-1");
  socioHold.tipo_cotista = "socio_hold";

  assert.equal(classificarPastaFinanceira(socioHold), "socio_hold");
});

test("pastas de cotistas usam tamanho compacto e grade de quatro colunas sem caixa redundante", async () => {
  const [tela, folder] = await Promise.all([
    readFile(new URL("../src/components/dashboard/financeiro/MovimentacoesFinanceiras.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/ui/Folder.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(tela, /sm:grid-cols-3 lg:grid-cols-4/);
  assert.match(tela, /pastaSelecionada\.aeronaves\.map/);
  assert.match(tela, /aeronaveSelecionada\.voos\.map/);
  assert.match(tela, /<Folder color=\{corPasta\} size="xs"/);
  assert.match(tela, /<th[^>]*>Descrição<\/th>[\s\S]*?<th[^>]*>Valor<\/th>/);
  assert.match(tela, /aria-label=\{`Abrir \$\{anexo\.numero \|\| anexo\.nome\}`\}/);
  assert.match(tela, /<FileText size=\{17\} aria-hidden="true" \/>/);
  assert.doesNotMatch(tela, /<th[^>]*>Caixa<\/th>/);
  assert.match(folder, /container: "size-20 rounded-\[20px\]"/);
});
