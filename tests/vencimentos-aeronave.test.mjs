import assert from "node:assert/strict";
import test from "node:test";
import {
  estadoVencimentoAeronave,
  grupoDocumentoAeronave,
  grupoItemVencimentoAeronave,
  ordenarPorUrgenciaAeronave,
  resumirVencimentosAeronave,
  validadeDocumentoAeronave,
} from "../src/lib/vencimentos-aeronave.ts";

const HOJE = "2026-12-30";

test("classifica vencido, atenção, em dia e sem vencimento pela data local", () => {
  assert.equal(estadoVencimentoAeronave("2026-12-29", HOJE), "VENCIDO");
  assert.equal(estadoVencimentoAeronave("2027-01-29", HOJE), "ATENCAO");
  assert.equal(estadoVencimentoAeronave("2027-01-30", HOJE), "EM_DIA");
  assert.equal(estadoVencimentoAeronave(null, HOJE), "SEM_VENCIMENTO");
  assert.equal(estadoVencimentoAeronave("2027-02-10", HOJE, 60), "ATENCAO");
});

test("contadores ignoram documentos sem validade, como o Cartão CNPJ", () => {
  const documentos = [
    { id: "1", nome: "Certificado", tipo_documento: "certificado_aeronavegabilidade", data_validade: "2026-12-29", dias_alerta: 30 },
    { id: "2", nome: "Seguro", tipo_documento: "seguro", data_validade: "2027-01-05", dias_alerta: 30 },
    { id: "3", nome: "Licença", tipo_documento: "licenca", data_validade: "2027-04-10", dias_alerta: 30 },
    { id: "4", nome: "Cartão CNPJ", tipo_documento: "cartao_cnpj", data_validade: "2027-01-05", dias_alerta: 30 },
    { id: "5", nome: "Documento sem validade", tipo_documento: "outro", data_validade: null, dias_alerta: 30 },
  ];

  assert.equal(validadeDocumentoAeronave(documentos[3]), null);
  assert.deepEqual(resumirVencimentosAeronave(documentos, HOJE), { vencidos: 1, atencao: 1, emDia: 1 });
});

test("ordena primeiro os mais urgentes e deixa sem validade no fim", () => {
  const itens = [
    { id: "em-dia", nome: "Em dia", data_vencimento: "2027-03-01" },
    { id: "sem-data", nome: "Sem validade", data_vencimento: "" },
    { id: "atenção", nome: "Atenção", data_vencimento: "2027-01-02" },
    { id: "vencido-recentemente", nome: "Vencido há 1 dia", data_vencimento: "2026-12-29" },
    { id: "vencido-antigo", nome: "Vencido há 10 dias", data_vencimento: "2026-12-20" },
  ];

  assert.deepEqual(ordenarPorUrgenciaAeronave(itens, HOJE).map((item) => item.id), [
    "vencido-antigo", "vencido-recentemente", "atenção", "em-dia", "sem-data",
  ]);
});

test("separa documentos de painel e manutenção sem confundir cartão CNPJ com vencimento", () => {
  assert.equal(grupoDocumentoAeronave("certificado_aeronavegabilidade"), "DOCUMENTOS");
  assert.equal(grupoDocumentoAeronave("cartao_cnpj"), "DOCUMENTOS");
  assert.equal(grupoDocumentoAeronave("painel"), "PAINEL");
  assert.equal(grupoDocumentoAeronave("inspeção"), "MANUTENCAO");
  assert.equal(grupoDocumentoAeronave("micca"), "MANUTENCAO");
  assert.equal(grupoItemVencimentoAeronave("PAINEL"), "PAINEL");
  assert.equal(grupoItemVencimentoAeronave("OUTRO"), "MANUTENCAO");
});
