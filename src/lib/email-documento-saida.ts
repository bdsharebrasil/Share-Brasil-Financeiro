export interface DadosEmailDocumentoSaida {
  origem: "recibo_saida" | "nf_saida";
  numero: string | null;
  categoria: string | null;
  descricao: string | null;
  aeronave: string | null;
  dataCriacao: string | null;
  dataVencimento: string | null;
  valor: string | number | null;
}

export interface ModeloEmailDocumentoSaida {
  assunto: string;
  mensagem: string;
}

function formatarData(data: string | null, opcoes: Intl.DateTimeFormatOptions): string {
  if (!data) return "";
  const valor = /^\d{4}-\d{2}-\d{2}/.test(data) ? `${data.slice(0, 10)}T12:00:00` : data;
  const parsed = new Date(valor);
  return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat("pt-BR", opcoes).format(parsed);
}

function servicoDoDocumento(categoria: string | null, descricao: string | null): string {
  const texto = `${categoria ?? ""} ${descricao ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleUpperCase("pt-BR");
  return texto.includes("PILOT") ? "ADM E PILOTAGEM" : "ADM";
}

function formatarValor(valor: string | number | null): string {
  const numero = Number(valor);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number.isFinite(numero) ? numero : 0);
}

export function gerarModeloEmailDocumentoSaida(dados: DadosEmailDocumentoSaida): ModeloEmailDocumentoSaida {
  const recibo = dados.origem === "recibo_saida";
  const tipoDocumento = recibo ? "RECIBO" : "NFSE";
  const numero = dados.numero?.trim() || "XXX";
  const servico = servicoDoDocumento(dados.categoria, dados.descricao);
  const matricula = dados.aeronave?.trim().toLocaleUpperCase("pt-BR") || "AERONAVE";
  const tituloServico = `${servico} SHARE BRASIL`;
  const competencia = formatarData(dados.dataCriacao, { month: "long", year: "numeric" });
  const vencimento = formatarData(dados.dataVencimento, { day: "2-digit", month: "2-digit", year: "numeric" });
  const assunto = recibo
    ? `RECIBO ${numero} - ${tituloServico} - ${matricula}`
    : `NFSE ${numero} - ${tituloServico} - ${matricula}`;
  const identificacaoDocumento = `${tipoDocumento} ${numero}`;
  const mensagem = [
    "Prezados,",
    "Bom dia, segue anexo " + identificacaoDocumento + `, referente aos Serviços Administrativos da Share Brasil, para a aeronave ${matricula} do mês de${competencia ? ` ${competencia}` : ""}.`,
    "",
    `Vencimento: ${vencimento}`,
    "",
    `Valor: ${formatarValor(dados.valor)}`,
    "",
    "Favor realizar o envio do comprovante de pagamento.",
    "",
    "Fico à disposição para demais esclarecimentos, tenha uma ótima semana.",
    "",
    "Atenciosamente,",
  ].join("\n");
  return { assunto, mensagem };
}
