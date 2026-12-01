import test from "node:test";
import assert from "node:assert/strict";
import { gerarModeloEmailDocumentoSaida } from "../src/lib/email-documento-saida.ts";

const base = {
  numero: "REC-EDI011/26",
  categoria: "ADM E PILOTAGEM",
  descricao: "Serviços administrativos e pilotagem",
  aeronave: "PR-GJM",
  dataCriacao: "2026-05-03",
  dataVencimento: "2026-05-15",
  valor: 700,
};

test("gera modelo de recibo com ADM e pilotagem e campos do documento", () => {
  const modelo = gerarModeloEmailDocumentoSaida({ ...base, origem: "recibo_saida" });
  assert.equal(modelo.assunto, "RECIBO REC-EDI011/26 - ADM E PILOTAGEM SHARE BRASIL - PR-GJM");
  assert.match(modelo.mensagem, /Prezados,\nBom dia, segue anexo RECIBO REC-EDI011\/26, referente aos Serviços Administrativos da Share Brasil, para a aeronave PR-GJM do mês de maio de 2026\./);
  assert.match(modelo.mensagem, /Vencimento: 15\/05\/2026/);
  assert.match(modelo.mensagem, /Valor: R\$\u00a0700,00|Valor: R\$ 700,00/);
  assert.match(modelo.mensagem, /Fico à disposição para demais esclarecimentos/);
});

test("gera modelo de NFSE e escolhe somente ADM para categoria administrativa", () => {
  const modelo = gerarModeloEmailDocumentoSaida({
    ...base,
    origem: "nf_saida",
    numero: "146",
    categoria: "Serviços Administrativos",
    descricao: "Administração mensal",
    aeronave: "PR-MDL",
    valor: 7190,
  });
  assert.equal(modelo.assunto, "NFSE 146 - ADM SHARE BRASIL - PR-MDL");
  assert.match(modelo.mensagem, /segue anexo NFSE 146,/);
  assert.match(modelo.mensagem, /Valor: R\$\u00a07\.190,00|Valor: R\$ 7\.190,00/);
});
