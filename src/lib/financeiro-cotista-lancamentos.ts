import { reembolsosDoLancamento } from "./status-pagamento-cotista";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import type { DocumentoVinculado, LancamentoEconomico } from "@/lib/financeiro-share-api";

export type OpcaoFornecedorLancamento = { id: string; label: string };

const normalizarNome = (valor: string) =>
  valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

export function cotistaPagouLancamento(
  item: LancamentoEconomico,
  cotista: CotistaAeronave,
  rateio: { pagoPor?: string | null; pagoDiretamente?: boolean; cotistaId?: string | null; cotista?: string; percentual?: number; valorCentavos?: number } | null,
) {
  const idsCotista = new Set(
    [cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids ?? [])].filter(Boolean),
  );
  const nomeCotista = normalizarNome(cotista.nome);
  const corresponde = (valor?: string | null) => {
    if (!valor) return false;
    return idsCotista.has(valor) || normalizarNome(valor) === nomeCotista;
  };
  if (corresponde(rateio?.pagoPor) || corresponde(item.pagoPor)) return true;
  if (item.pagamentos?.some((pagamento) => corresponde(pagamento.pagador))) return true;
  const temPagadorRegistrado = Boolean(rateio?.pagoPor?.trim() || item.pagoPor?.trim());
  const rateioDesteCotista = Boolean(rateio?.cotistaId && idsCotista.has(rateio.cotistaId))
    || Boolean(rateio?.cotista && normalizarNome(rateio.cotista) === nomeCotista);
  return Boolean(rateio?.pagoDiretamente && !temPagadorRegistrado && rateioDesteCotista);
}

/** Percentual de uso define o custo; o valor efetivamente pago segue separado. */
export function rateiosComValoresProporcionais(lancamento: LancamentoEconomico) {
  const rateios = lancamento.rateios ?? [];
  const tipo = lancamento.tipoRateio || rateios[0]?.tipoRateio || "";
  if (!tipo.startsWith("VARIAVEL_POR_") || !rateios.length) return rateios;
  const soma = rateios.reduce((total, linha) => total + Number(linha.percentual), 0);
  if (!Number.isFinite(soma) || soma <= 0 || (Math.abs(soma - 100) > 0.01 && lancamento.valorTotalCentavos == null)
    || rateios.some(linha => linha.percentual == null || !Number.isFinite(Number(linha.percentual)) || Number(linha.percentual) < 0)) return rateios;
  const total = lancamento.valorTotalCentavos ?? lancamento.valorCentavos;
  if (!Number.isSafeInteger(total) || total < 0) return rateios;
  if (Math.abs(soma - 100) > 0.01) return rateios.map(linha => ({
    ...linha, valorCentavos: Math.round(total * Number(linha.percentual) / 100),
  }));
  const exatos = rateios.map(linha => total * Number(linha.percentual) / soma);
  const valores = exatos.map(Math.floor);
  const ordem = exatos.map((valor, indice) => ({ indice, resto: valor - valores[indice] }))
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice);
  const restante = total - valores.reduce((a, b) => a + b, 0);
  for (let i = 0; i < restante; i++) valores[ordem[i % ordem.length].indice]++;
  return rateios.map((linha, indice) => ({ ...linha, valorCentavos: valores[indice] }));
}

export function rateioDoCotista(
  lancamento: LancamentoEconomico,
  cotista: CotistaAeronave,
  cotistas: CotistaAeronave[],
) {
  if (lancamento.vooEmprestimo || lancamento.id?.startsWith('emprestimo:')) return null;
  const ids = [cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids ?? [])];
  const rateios = rateiosComValoresProporcionais(lancamento);
  const porId = rateios.find((rateio) => rateio.cotistaId && ids.includes(rateio.cotistaId));
  if (porId) return porId;

  const nome = normalizarNome(cotista.nome.trim());
  const nomesIguais = cotistas.filter((item) => normalizarNome(item.nome.trim()) === nome);
  if (nomesIguais.length === 1) {
    const porNome = rateios.find((rateio) => normalizarNome(rateio.cotista.trim()) === nome);
    if (porNome) return porNome;
  }

  if (!rateios.length) {
    const participanteId = lancamento.participanteId;
    const participanteNome = lancamento.participanteNome;
    const pertence = Boolean(participanteId && ids.includes(participanteId))
      || (!participanteId && participanteNome && nomesIguais.length === 1
        && normalizarNome(participanteNome.trim()) === nome);
    if (pertence) {
      return {
        percentual: lancamento.percentualUso ?? lancamento.percentualSociedade ?? cotista.percentual_sociedade,
        valorCentavos: lancamento.valorRateadoCentavos ?? lancamento.valorCentavos,
      };
    }
  }
  return null;
}

const ehUuid = (valor: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor);

export function nomeFornecedorLancamento(
  item: LancamentoEconomico,
  fornecedores: OpcaoFornecedorLancamento[],
) {
  const fornecedor = opcaoFornecedorLancamento(item, fornecedores);
  if (fornecedor) return fornecedor.label;
  const nome = item.fornecedor?.trim() ?? "";
  if (nome && !ehUuid(nome)) return nome;
  return nome ? "Fornecedor não identificado" : "";
}

export function opcaoFornecedorLancamento(
  item: LancamentoEconomico,
  fornecedores: OpcaoFornecedorLancamento[],
) {
  const registro = item as LancamentoEconomico & {
    fornecedor_id?: string | null;
    fornecedores_favoritos_id?: string | null;
  };
  const nomeOuId = item.fornecedor?.trim() ?? "";
  const identificador = (registro.fornecedorId || registro.fornecedor_id || registro.fornecedores_favoritos_id || nomeOuId).trim();
  const fornecedorPorId = fornecedores.find((fornecedor) =>
    fornecedor.id === identificador || fornecedor.id.endsWith(`:${identificador}`),
  );
  if (fornecedorPorId) return fornecedorPorId;

  const nomeNormalizado = normalizarNome(nomeOuId);
  return fornecedores.find((fornecedor) =>
    normalizarNome(fornecedor.label) === nomeNormalizado,
  );
}

export function pagadoresDoLancamento(
  item: LancamentoEconomico,
  cotistas: CotistaAeronave[],
) {
  if (reembolsosDoLancamento(item).some(r => r.saida_paga !== false)) return ["SHARE BRASIL"];
  const resolveNome = (valor: string) => {
    const id = valor.trim();
    if (!id) return "";
    const cotista = cotistas.find((candidato) =>
      [candidato.id, candidato.cliente_id, candidato.socio_id, ...(candidato.cotista_ids ?? [])].includes(id),
    );
    if (cotista) return cotista.nome;
    return ehUuid(id) ? "Cotista não identificado" : id;
  };
  const pagadores = (item.rateios ?? []).flatMap((rateio) => {
    const pagador = rateio.pagoPor?.trim();
    if (pagador) return [pagador];
    if (rateio.pagoDiretamente) return [rateio.cotistaId || rateio.cotista].filter((valor): valor is string => Boolean(valor));
    return [];
  });
  if (!pagadores.length && item.pagoPor?.trim()) pagadores.push(item.pagoPor.trim());
  pagadores.push(...(item.pagamentos ?? []).map((pagamento) => pagamento.pagador?.trim()).filter((pagador): pagador is string => Boolean(pagador)));
  return [...new Set(pagadores.map(resolveNome).filter(Boolean))];
}

export function nomePagadoresDoLancamento(item: LancamentoEconomico, cotistas: CotistaAeronave[]) {
  const pagadores = pagadoresDoLancamento(item, cotistas);
  if (!pagadores.length) return "—";
  // Despesa rateada em que cada cotista pagou a própria cota (ou todos os
  // cotistas do rateio aparecem como pagadores): exibição coletiva correta,
  // sem inventar um pagador único. Subconjunto continua nomeando quem pagou.
  const cotistasDoRateio = [...new Set((item.rateios ?? []).map((rateio) => rateio.cotista?.trim()).filter((nome): nome is string => Boolean(nome)))];
  const todosPagaramPropriaCota =
    cotistasDoRateio.length > 1 &&
    pagadores.length >= cotistasDoRateio.length &&
    cotistasDoRateio.every((nome) => pagadores.includes(nome)) &&
    (item.rateios ?? []).every((rateio) =>
      Boolean(rateio.pagoDiretamente) || Boolean(rateio.pagoPor?.trim()) ||
      (item.pagamentos ?? []).some((pagamento) => pagamento.pagador?.trim() === rateio.cotista?.trim()),
    );
  if (todosPagaramPropriaCota) return "Todos os cotistas";
  return pagadores.join(", ");
}

export function documentoDoLancamento(lancamento: LancamentoEconomico) {
  return (
    lancamento.numeroDemonstrativo ||
    lancamento.documentoNumero ||
    lancamento.numeroNf ||
    lancamento.numeroRecibo ||
    lancamento.numeroDoc ||
    lancamento.documento ||
    null
  );
}

export type DocumentoDoLancamento = DocumentoVinculado & { responsaveis: string[] };

/** Reúne os anexos sem perder o vínculo quando a API também os traz no lançamento. */
export function documentosDoLancamento(
  lancamento: LancamentoEconomico,
  cotistas: CotistaAeronave[] = [],
): DocumentoDoLancamento[] {
  const documentos = new Map<string, DocumentoDoLancamento>();
  const nomeTitular = (id: string) => {
    const cadastro = cotistas.find(item => [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].includes(id));
    if (cadastro) return cadastro.nome;
    const rateio = (lancamento.rateios ?? []).find(item => item.cotistaId === id);
    return rateio?.cotista || (lancamento.participanteId === id ? lancamento.participanteNome : null) || "";
  };
  const adicionar = (documento: DocumentoVinculado, responsavel?: string) => {
    if (documento.cotistaId) responsavel = nomeTitular(documento.cotistaId);
    else if (documento.origemVinculo === "lancamento") responsavel = undefined;
    if (!documento.url && !documento.numero?.trim()) return;
    const chave = documento.url || `${documento.tipo || documento.nome}:${documento.numero}`;
    const anterior = documentos.get(chave);
    documentos.set(chave, {
      ...anterior,
      ...documento,
      nome: documento.nome || anterior?.nome || "Documento",
      numero: documento.numero?.trim() || anterior?.numero || null,
      tipo: documento.tipo || anterior?.tipo || null,
      responsaveis: [...new Set([...(anterior?.responsaveis ?? []), ...(responsavel ? [responsavel] : [])])],
    });
  };
  const legados = [
    { nome: "Documento", tipo: "documento", url: lancamento.urlDoc, numero: lancamento.numeroDoc },
    { nome: "Nota fiscal", tipo: "nota_fiscal", url: lancamento.urlNf, numero: lancamento.numeroNf },
    { nome: "Recibo", tipo: "recibo", url: lancamento.urlRecibo, numero: lancamento.numeroRecibo },
    { nome: "Demonstrativo", tipo: "demonstrativo", url: lancamento.urlDemonstrativo, numero: lancamento.numeroDemonstrativo },
    { nome: "Boleto", tipo: "boleto", url: lancamento.urlBoleto, numero: lancamento.numeroBoleto },
  ];
  for (const documento of legados) {
    if (documento.url) adicionar({ ...documento, url: documento.url });
  }
  for (const documento of lancamento.documentos ?? []) adicionar(documento);
  for (const rateio of lancamento.rateios ?? []) {
    const cotista = rateio.cotistaId ? cotistas.find((item) =>
      [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].includes(rateio.cotistaId ?? null),
    ) : undefined;
    const responsavel = cotista?.nome || rateio.cotista || "Cotista não identificado";
    for (const documento of rateio.documentos ?? []) adicionar(documento, responsavel);
  }
  return [...documentos.values()];
}

/** Resumo para leitura/busca; a edição continua usando o campo original individual. */
export function numerosDocumentosDoLancamento(lancamento: LancamentoEconomico) {
  const numeros = [
    lancamento.numeroDemonstrativo, lancamento.documentoNumero, lancamento.numeroNf,
    lancamento.numeroRecibo, lancamento.numeroDoc, lancamento.numeroBoleto,
    ...(lancamento.documentos ?? []).map((documento) => documento.numero),
    ...(lancamento.rateios ?? []).flatMap((rateio) => (rateio.documentos ?? []).map((documento) => documento.numero)),
  ].map((numero) => numero == null ? null : String(numero).trim()).filter((numero): numero is string => Boolean(numero));
  return [...new Set(numeros)].join(" / ") || documentoDoLancamento(lancamento);
}

export function tipoRateioLancamento(lancamento: LancamentoEconomico) {
  return String(lancamento.tipoRateio || lancamento.tipo || "—")
    .replace(/_/g, " ")
    .toLocaleUpperCase("pt-BR");
}

export function valorPagoLancamento(lancamento: LancamentoEconomico) {
  const pagoInformado = Math.max(0, Number(lancamento.valorPagoCentavos || lancamento.valorPagoRealCentavos || 0));
  const status = (lancamento.status ?? "").trim().toUpperCase();
  if (["PAGO", "PAGO_DIRETAMENTE"].includes(status)) {
    return Math.min(lancamento.valorCentavos, pagoInformado || lancamento.valorCentavos);
  }
  return Math.min(lancamento.valorCentavos, pagoInformado);
}
