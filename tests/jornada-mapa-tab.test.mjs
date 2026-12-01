import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL("../src/components/agendamento/", import.meta.url);

test("jornada prioriza horários/checklist e mantém mapa e rastreio apenas na aba Mapa ao vivo", async () => {
  const [jornada, acompanhamento] = await Promise.all([
    readFile(new URL("JornadaVoo.tsx", base), "utf8"),
    readFile(new URL("AcompanhamentoVooAgendado.tsx", base), "utf8"),
  ]);

  assert.match(jornada, /useState<"mapa" \| "jornada">\("jornada"\)/);
  assert.match(jornada, /label: "Horários e checklist"/);
  assert.match(jornada, /label: "Mapa ao vivo"/);
  assert.doesNotMatch(jornada, /label: "Histórico de voo"|label: "MAPA TRAJETO"/);
  assert.match(jornada, /abaHistorico === "jornada" && <HistoricoJornadas/);
  assert.match(jornada, /abaHistorico === "mapa" && <AcompanhamentoVooAgendado/);
  assert.doesNotMatch(jornada, /AcompanhamentoVooAgendado[^>]*secao="historico"/);

  assert.match(acompanhamento, /<HistoricoRastreioVoo voo=\{voo\} \/>/);
  assert.match(acompanhamento, /<MapaVoo key=/);
  assert.match(acompanhamento, /aria-label="Mapa ao vivo e histórico de rastreio do voo selecionado"/);
});
