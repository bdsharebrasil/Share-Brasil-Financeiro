import test from "node:test";
import assert from "node:assert/strict";
import { vooNaoEncerradoAgenda } from "../src/components/agendamento/agendamentoFluxo.ts";
import { readFileSync } from "node:fs";

test("Em aberto mantém os estados activos, mas exclui pendentes e encerrados", () => {
  const voos = [
    { id: "pendente", status: "pendente" },
    { id: "aprovada", status: "aprovada" },
    { id: "escalada", status: "escalada" },
    { id: "em-voo", status: "em_voo" },
    { id: "em-solo", status: "em_solo" },
    { id: "acionado", status: "acionado" },
    { id: "encerrado", status: "encerrada" },
  ];
  const emAberto = voos.filter((voo) => voo.status !== "pendente" && vooNaoEncerradoAgenda(voo));
  assert.deepEqual(emAberto.map((voo) => voo.id), ["aprovada", "escalada", "em-voo", "em-solo", "acionado"]);
  assert.equal(vooNaoEncerradoAgenda({ status: "pendente" }), true);
  for (const status of ["ENCERRADA", "encerrado", "concluída", "concluida", "cancelada", "reprovada", "excluida"]) {
    assert.equal(vooNaoEncerradoAgenda({ status }), false, status);
  }
});

test("agenda mobile mostra cartões e aplica a lista Em aberto sem tabela horizontal", () => {
  const f = readFileSync(new URL("../src/components/agendamento/AgendamentoCalendario.tsx", import.meta.url), "utf8");
  const c = readFileSync(new URL("../src/pages/agendamentos-screen.css", import.meta.url), "utf8");
  assert.match(f, /periodo === "Em aberto"\s*\?\s*todosVoos\.filter\(\(voo\) => voo\.status !== "pendente" && vooNaoEncerradoAgenda\(voo\)\)/);
  assert.match(f, /voosPorPeriodo\[periodoFiltro\]/);
  assert.match(f, /agenda-voos-mobile/);
  assert.match(c, /\.agenda-voos-desktop \{ display: none; \}/);
});
