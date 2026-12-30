import type { ReembolsoVinculado } from './status-pagamento-cotista';
import { chaveAnexoLegadoEmRota, rotaAnexoLegadoAtual, rotaArquivoAbastecimento, rotaProxyDocumentoPublico, tipificarBlobDocumento } from "./documentos-financeiros";
export { tipificarBlobDocumento } from "./documentos-financeiros";
import type {
  ParticipanteBalanco,
  RateioBalanco,
  PagamentoBalanco,
  AjusteBalanco,
} from "./balanco-cotistas";

import { API_BASE } from "./api";
import { connectionError, httpError, httpErrorFromResponse } from "./errors";
import type { Periodicidade } from "@/types/financeiro";

import { supabase } from "./supabase";

import type {

  CategoriaMovimentacaoShare,

  ContaAPagar,

  ContaAReceber,

  FiltrosCaixaEmpresa,

  FiltrosContasAPagar,

  FiltrosContasAReceber,

  FornecedorFavorito,

  Lancamento,

  TipoDocumento,

} from "@/components/financeiro-share/tipos";

import { formatCentavos, formatReais, parseReaisToCentavos } from "@/lib/money";

const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

async function financeiroRequest<T>(path: string, init: RequestInit = {}): Promise<T> {

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();

  if (sessionError) throw new Error("sessao_expirada");

  if (!session?.access_token) throw new Error("sessao_nao_encontrada");

  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type") && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  headers.set("Authorization", `Bearer ${session.access_token}`);

  if (supabasePublishableKey) headers.set("apikey", supabasePublishableKey);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: "omit", cache: "no-store" });
  } catch (error) {
    throw connectionError(error, `API financeira ${path}`);
  }

  if (!response.ok) throw await httpErrorFromResponse(response, `API financeira ${path}`);
  return await response.json() as T;

}

export async function buscarDocumentoFinanceiro(path: string): Promise<Blob> {

  if (!path.startsWith("/api/financeiro/")) throw new Error("url_financeira_invalida");

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();

  if (sessionError) throw new Error("sessao_expirada");

  if (!session?.access_token) throw new Error("sessao_nao_encontrada");

  const headers = new Headers({ Authorization: `Bearer ${session.access_token}` });

  if (supabasePublishableKey) headers.set("apikey", supabasePublishableKey);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { headers, credentials: "omit", cache: "no-store" });
  } catch (error) {
    throw connectionError(error, `Documento financeiro ${path}`);
  }

  if (!response.ok) {

    throw await httpErrorFromResponse(response, `Documento financeiro ${path}`);

  }

  return response.blob();

}

export type AcessoPortalCliente = {

  cotista_id: string;

  cliente_id: string | null;

  socio_id: string | null;

  codigo_cliente: string | null;

  percentual_sociedade: number | null;

  nome: string;

  matricula_registro: string | null;

  possui_acesso: number | boolean;

  login: string | null;

};

export function buscarAcessosPortalCliente(aeronaveId: string) {

  return financeiroRequest<{ cotistas: AcessoPortalCliente[] }>(`/api/financeiro/cotista/portal-cliente?aeronave_id=${encodeURIComponent(aeronaveId)}`);

}

export function criarAcessoPortalCliente(cotistaAeronaveId: string, senha: string) {

	  return financeiroRequest<{ success: boolean; login: string }>(`/api/financeiro/cotista/portal-cliente/${encodeURIComponent(cotistaAeronaveId)}/credenciais`, { method: "POST", body: JSON.stringify({ senha }) });

}

export function atualizarCredenciaisPortalCliente(cotistaAeronaveId: string, credenciais: { login: string; senha: string }) {

  return financeiroRequest<{ success: boolean; login: string }>(`/api/financeiro/cotista/portal-cliente/${encodeURIComponent(cotistaAeronaveId)}/credenciais`, {

    method: "PUT",

    body: JSON.stringify(credenciais),

  });

}

export function enviarAcessoPortalCliente(cotistaAeronaveId: string, dados: { senha: string; destinatario: string }) {

	  return financeiroRequest<{ success: boolean; destinatario: string }>(`/api/financeiro/cotista/portal-cliente/${encodeURIComponent(cotistaAeronaveId)}/enviar-acesso`, { method: "POST", body: JSON.stringify(dados) });

}

function paraQueryString(filtros: Record<string, string | undefined>): string {

  const parametros = new URLSearchParams();

  Object.entries(filtros).forEach(([chave, valor]) => { if (valor) parametros.set(chave, valor); });

  const query = parametros.toString();

  return query ? `?${query}` : "";

}

function resolverUrlDocumento(url: unknown): string | null {

  const valor = String(url ?? "").trim();

  if (!valor) return null;

  if (/^(?:https?:|data:|blob:)/i.test(valor)) return valor;

  return valor.startsWith("/") ? `${API_BASE}${valor}` : valor;

}

function flagFinanceira(valor: unknown): boolean {

  return valor === true || valor === 1 || valor === "1" || valor === "true";

}

export function enviarComprovanteReembolso(id: string, arquivo: File): Promise<{ url: string }> {

  const body = new FormData();

  body.append("arquivo", arquivo, arquivo.name);

  return financeiroRequest<{ url: string }>(`/api/financeiro/contas-apagar/${encodeURIComponent(id)}/comprovante-upload`, { method: "POST", body });

}

// Nome genérico para o mesmo endpoint; mantém compatibilidade com os consumidores antigos.

export const enviarComprovantePagamento = enviarComprovanteReembolso;

/** Busca documentos privados com autenticação apenas no backend conhecido. */

export async function carregarDocumentoFinanceiro(valor: string, signal?: AbortSignal): Promise<Blob> {

  const base = new URL(API_BASE || "/", window.location.origin);

  const resolvida = resolverUrlDocumento(valor);

  if (!resolvida) throw new Error("documento_sem_url");

  const url = new URL(resolvida, window.location.origin);

  if (!["https:", "http:"].includes(url.protocol)) throw new Error("url_documento_invalida");

  const privado = url.origin === base.origin && url.pathname.startsWith("/api/");
  const anexoAbastecimento = rotaArquivoAbastecimento(valor);
  const chavePublica = chaveAnexoLegadoEmRota(resolvida) ?? rotaProxyDocumentoPublico(resolvida)?.key;
  const buscarComAutenticacao = async (destino: URL) => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session?.access_token) throw new Error("sessao_expirada");
    const headers = new Headers();
    headers.set("Authorization", `Bearer ${session.access_token}`);
    if (supabasePublishableKey) headers.set("apikey", supabasePublishableKey);
    try {
      return await fetch(destino.href, { headers, signal, credentials: "omit", redirect: "follow" });
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) {
        throw error;
      }
      throw connectionError(error, "Documento financeiro");
    }
  };

  let response: Response;
  if (anexoAbastecimento) {
    const caminho = `/api/interno/abastecimentos/${encodeURIComponent(anexoAbastecimento.id)}/arquivo/${anexoAbastecimento.tipo}`;
    response = await buscarComAutenticacao(new URL(`${API_BASE}${caminho}`, window.location.origin));
  } else if (chavePublica) {
    let caminho: string | null = null;
    const anexoLegado = rotaAnexoLegadoAtual(chavePublica);
    if (anexoLegado) caminho = `/api/financeiro/notas-saida/anexos/${encodeURIComponent(anexoLegado.id)}/arquivo`;
    else if (/^(?:share\/)?nf-boletos-clients\//i.test(chavePublica)) caminho = "/api/financeiro/envios-pagamento/anexos/arquivo";
    else {
      const comprovante = /^financeiro\/(reembolsos|contas-areceber)\/([^/]+)\/comprovante\//i.exec(chavePublica);
      if (comprovante) caminho = `/api/financeiro/${comprovante[1].toLowerCase() === "reembolsos" ? "contas-apagar" : "contas-areceber"}/${encodeURIComponent(comprovante[2])}/comprovante/arquivo`;
    }
    if (!caminho) throw new Error("url_documento_invalida");
    const proxyUrl = new URL(caminho, base.origin);
    proxyUrl.searchParams.set("key", chavePublica);
    response = await buscarComAutenticacao(proxyUrl);
  } else {
    if (privado) {
      response = await buscarComAutenticacao(url);
    } else {
      try {
        response = await fetch(url.href, { signal, credentials: "omit", redirect: "follow" });
      } catch (error) {
        if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          throw error;
        }
        throw connectionError(error, "Documento financeiro");
      }
    }
  }
  if (!response.ok) throw await httpErrorFromResponse(response, "Documento financeiro");

  const blob = await response.blob();

  if (!blob.size) throw new Error("O documento está vazio.");

  return tipificarBlobDocumento(blob, resolvida);

}

/** Abre qualquer anexo financeiro usando a mesma sessão autenticada do preview. */
export async function abrirDocumentoFinanceiro(valor: string): Promise<void> {
  const blob = await carregarDocumentoFinanceiro(valor);
  const url = URL.createObjectURL(blob);
  const janela = window.open(url, "_blank", "noopener,noreferrer");
  if (!janela) URL.revokeObjectURL(url);
  else window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function enviarComprovanteRecebimento(id: string, arquivo: File): Promise<{ url: string }> {

  const body = new FormData();

  body.append("arquivo", arquivo, arquivo.name);

  return financeiroRequest<{ url: string }>(`/api/financeiro/contas-areceber/${encodeURIComponent(id)}/comprovante-upload`, { method: "POST", body });

}

const PREFIXOS_TIPO_DOCUMENTO: Array<[string, TipoDocumento]> = [
  ["REC", "RECIBO"], ["REL", "RELATORIO VIAGEM"], ["DEM", "DEMONSTRATIVO"], ["NF", "NOTA FISCAL"], ["COM", "COMANDA"], ["BOL", "BOLETO"],
];

function textoPreenchido(valor: unknown): string | null {
  const texto = typeof valor === "string" ? valor.trim() : "";
  return texto || null;
}

type RegistroApi = Record<string, unknown>;

function ehRegistroApi(valor: unknown): valor is RegistroApi {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function registroApi(valor: unknown): RegistroApi {
  if (!ehRegistroApi(valor)) throw new Error("resposta_financeira_invalida");
  return valor;
}

function textoApi(valor: unknown): string | null {
  return valor == null ? null : String(valor);
}

function textoDaLinha(row: RegistroApi, ...chaves: string[]): string | null {
  for (const chave of chaves) {
    const valor = textoApi(row[chave]);
    if (valor !== null && valor !== "") return valor;
  }
  return null;
}

function naturezaBaixaDaLinha(row: RegistroApi): ContaAPagar["naturezaBaixa"] {
  const natureza = textoDaLinha(row, "naturezaBaixa", "natureza_baixa", "natureza");
  return natureza === "PAGAMENTO_DIRETO" || natureza === "RECEBIMENTO_SHARE" || natureza === "DESPESA_SHARE"
    ? natureza
    : null;
}

function tipoDocumentoDaConta(row: RegistroApi): TipoDocumento | null {
  const tipoInformado = textoPreenchido(row.tipoDocumento ?? row.tipo_documento);
  if (tipoInformado && PREFIXOS_TIPO_DOCUMENTO.some(([, tipo]) => tipo === tipoInformado)) {
    return tipoInformado as TipoDocumento;
  }
  if (textoPreenchido(row.numero_nf ?? row.numeroNf)) return "NOTA FISCAL";
  if (textoPreenchido(row.numero_recibo ?? row.numeroRecibo)) return "RECIBO";
  if (textoPreenchido(row.numero_boleto ?? row.numeroBoleto)) return "BOLETO";
  if (textoPreenchido(row.numero_demonstrativo ?? row.numeroDemonstrativo)) return "DEMONSTRATIVO";
  const numeroDoc = (textoPreenchido(row.numero_doc ?? row.numeroDoc) ?? "").toUpperCase();
  return PREFIXOS_TIPO_DOCUMENTO.find(([prefixo]) => numeroDoc.startsWith(prefixo))?.[1] ?? null;
}

function numerosDocumentoDaConta(row: RegistroApi): string[] {
  return [
    row.numero_nf ?? row.numeroNf,
    row.numero_recibo ?? row.numeroRecibo,
    row.numero_boleto ?? row.numeroBoleto,
    row.numero_demonstrativo ?? row.numeroDemonstrativo,
    row.numero_doc ?? row.numeroDoc,
  ].map(textoPreenchido).filter((numero): numero is string => numero !== null);
}

function grupoCategoriaDaLinha(row: Record<string, unknown>): string | null {
  return textoPreenchido(row.grupoCategoria)
    ?? textoPreenchido(row.grupo_categoria)
    ?? textoPreenchido(row.grupo);
}

function normalizarContaFinanceira(row: RegistroApi): ContaAPagar & ContaAReceber {
  const rateios = Array.isArray(row.rateios) ? row.rateios.filter(ehRegistroApi) : [];
  return {

    ...row,

    id: String(row.id ?? ""),

    dataEmissao: textoDaLinha(row, "dataEmissao", "lancamento_data_emissao", "data_emissao", "data"),

    dataVencimento: textoDaLinha(row, "dataVencimento", "data_vencimento") ?? "",

    periodicidade: (row.periodicidade
      ?? row.lancamento_periodicidade
      ?? row.periodicidade_lancamento
      ?? row.frequencia
      ?? null) as Periodicidade | null,

    valor: Number(row.valor ?? Number(row.valor_centavos ?? 0) / 100),

    categoriaId: textoDaLinha(row, "categoriaId", "categoria_share_id", "categoria_id"),

    categoriaNome: textoDaLinha(row, "categoriaNome", "categoria_nome"),

    grupoCategoria: grupoCategoriaDaLinha(row),

    descricao: textoApi(row.descricao),

    criadoPor: textoDaLinha(row, "criadoPor", "criado_por"),

    registradoPor: textoDaLinha(row, "registradoPor", "lancamento_registrado_por", "movimento_registrado_por", "registrado_por"),

    aeronaveId: textoDaLinha(row, "aeronaveId", "aeronave_id"),

    aeronaveMatricula: textoDaLinha(row, "aeronaveMatricula", "aeronave_matricula"),

    fornecedor: textoDaLinha(row, "fornecedor", "fornecedor_nome"),

    colaboradorId: textoDaLinha(row, "colaboradorId", "colaborador_id"),

    colaboradorNome: textoDaLinha(row, "colaboradorNome", "colaborador_nome"),

    fornecedorId: textoDaLinha(row, "fornecedorId", "fornecedor_id", "fornecedores_favoritos_id"),

    cotistaId: textoDaLinha(row, "cotistaId", "cotista_id", "cliente_id"),

    cotistaNome: textoDaLinha(row, "cotistaNome", "cotista_nome", "clienteNome", "cliente_nome", "nome_cliente"),

    reembolsavel: flagFinanceira(row.reembolsavel),

    reembolsoQuitado: flagFinanceira(row.reembolsoQuitado ?? row.reembolso_quitado),

    naturezaBaixa: naturezaBaixaDaLinha(row),

    rotuloNaturezaBaixa: textoDaLinha(row, "rotuloNaturezaBaixa", "rotulo_natureza_baixa"),

    temContaAReceber: row.temContaAReceber == null && row.tem_conta_areceber == null
      ? undefined
      : flagFinanceira(row.temContaAReceber ?? row.tem_conta_areceber),

    cotista: (textoDaLinha(row, "cotista", "cotistaNome", "cotista_nome", "clienteNome", "cliente_nome", "nome_cliente")
      ?? rateios.map((rateio) => textoDaLinha(rateio, "cotista_nome")).filter((nome): nome is string => nome !== null).join(", "))
      || null,

    holdingId: textoDaLinha(row, "holdingId", "holding_id"),

    holdingNome: textoDaLinha(row, "holdingNome", "holding_nome"),

    boletoUrl: textoDaLinha(row, "boletoUrl", "boleto_url"),

    nfUrl: textoDaLinha(row, "nfUrl", "nf_url"),

    nfSaidaId: textoDaLinha(row, "nfSaidaId", "nf_saida_id"),

    dataPagamento: textoDaLinha(row, "dataPagamento", "data_pagamento"),

    bancoPagamento: textoDaLinha(row, "bancoPagamento", "banco_pagamento"),

    contaBancariaId: textoDaLinha(row, "contaBancariaId", "conta_bancaria_id"),

    tipoCaixa: textoDaLinha(row, "tipoCaixa", "tipo_caixa") ?? (row.movimentos_id ? "HOLDING" : null),

    movimentoHoldingId: textoDaLinha(row, "movimentoHoldingId", "movimentos_id"),

    comprovantePagamentoUrl: textoDaLinha(row, "comprovantePagamentoUrl", "comprovante_pagamento_url"),

    dataRecebimento: textoDaLinha(row, "dataRecebimento", "data_recebimento"),

    email_enviado_em: textoApi(row.email_enviado_em),

    bancoRecebimento: textoDaLinha(row, "bancoRecebimento", "banco_recebimento"),

    comprovanteRecebimentoUrl: textoDaLinha(row, "comprovanteRecebimentoUrl", "comprovante_recebimento_url"),

    documento: textoDaLinha(row, "documento", "numero_nf", "numero_recibo", "numero_doc", "numero_demonstrativo"),

    numeroDoc: textoDaLinha(row, "numeroDoc", "numero_doc"),

    numeroNf: textoDaLinha(row, "numeroNf", "numero_nf"),

    numeroRecibo: textoDaLinha(row, "numeroRecibo", "numero_recibo"),

    numeroDemonstrativo: textoDaLinha(row, "numeroDemonstrativo", "numero_demonstrativo"),

    tipoDocumento: tipoDocumentoDaConta(row),

    numerosDocumento: numerosDocumentoDaConta(row),

    anexos_json: row.anexos ?? row.anexos_json ?? null,

    documentoUrl: resolverUrlDocumento(textoDaLinha(row, "documentoUrl", "relatorio_pdf_url", "url_doc", "url_demonstrativo", "url_nf", "url_recibo", "url_boleto")),

    url_demonstrativo: resolverUrlDocumento(textoDaLinha(row, "url_demonstrativo", "urlDemonstrativo")),

    url_nf: resolverUrlDocumento(textoDaLinha(row, "url_nf", "urlNf")),

    url_recibo: resolverUrlDocumento(textoDaLinha(row, "url_recibo", "urlRecibo")),

    url_boleto: resolverUrlDocumento(textoDaLinha(row, "url_boleto", "urlBoleto")),

    url_doc: resolverUrlDocumento(textoDaLinha(row, "url_doc", "urlDoc")),

    lancamentoId: textoDaLinha(row, "lancamentoId", "lancamento_id", "lancamentos_id"),

    status: String(row.status ?? "EM_ABERTO").toUpperCase(),

    criadoEm: textoDaLinha(row, "criadoEm", "criado_em") ?? "",

    atualizadoEm: textoDaLinha(row, "atualizadoEm", "atualizado_em") ?? "",

  } as ContaAPagar & ContaAReceber;

}

function normalizarLancamentoCaixa(row: RegistroApi): Lancamento {
  const anexos: unknown[] = (() => {
    const valor = row.anexos ?? row.anexos_json;
    if (Array.isArray(valor)) return valor;
    try {
      const parsed: unknown = valor ? JSON.parse(String(valor)) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const dataBruta = row.data_emissao ?? row.dataEmissao ?? row.data ?? row.criado_em ?? "";
  const prazoBruto = row.data_vencimento ?? row.dataVencimento ?? row.prazo ?? null;

  return {
    id: String(row.id ?? ""),
    aeronaveId: textoDaLinha(row, "aeronaveId", "aeronave_id"),
    aeronaveMatricula: textoDaLinha(row, "aeronaveMatricula", "aeronave_matricula", "matricula_registro"),
    cotistaId: textoDaLinha(row, "cotistaId", "cotista_id", "cotista_id"),
    cotistaNome: textoDaLinha(row, "cotistaNome", "cotista_nome"),
    cotista: textoDaLinha(row, "cotista", "cotista_nome"),
    colaboradorId: textoDaLinha(row, "colaboradorId", "colaborador_id"),
    colaboradorNome: textoDaLinha(row, "colaboradorNome", "colaborador_nome"),

    data: String(dataBruta).slice(0, 10),
    dataPagamento: textoDaLinha(row, "dataPagamento", "data_pagamento"),
    comprovanteUrl: textoDaLinha(row, "comprovanteUrl", "comprovante_url", "comprovantePagamentoUrl", "comprovante_pagamento_url"),
    dataRecebimento: textoDaLinha(row, "dataRecebimento", "data_recebimento"),
    descricao: String(row.descricao ?? ""),
    documento: textoDaLinha(row, "documento", "numero_doc", "numero_nf", "numero_recibo", "numero_demonstrativo"),
    numeroDoc: textoDaLinha(row, "numeroDoc", "numero_doc"),
    numeroNf: textoDaLinha(row, "numeroNf", "numero_nf"),
    numeroRecibo: textoDaLinha(row, "numeroRecibo", "numero_recibo"),
    numeroDemonstrativo: textoDaLinha(row, "numeroDemonstrativo", "numero_demonstrativo"),
    documentoUrl: textoDaLinha(row, "documentoUrl", "url_doc"),
    url_demonstrativo: textoDaLinha(row, "url_demonstrativo"),
    url_nf: textoDaLinha(row, "url_nf"),
    url_recibo: textoDaLinha(row, "url_recibo"),
    url_boleto: textoDaLinha(row, "url_boleto"),
    url_doc: textoDaLinha(row, "url_doc"),

    fornecedor: textoDaLinha(row, "fornecedor", "fornecedor_nome"),
    fornecedorId: textoDaLinha(row, "fornecedorId", "fornecedor_id", "fornecedores_favoritos_id"),

    categoria: textoDaLinha(row, "categoria", "categoria_nome") ?? "SEM CATEGORIA",
    categoriaId: textoDaLinha(row, "categoriaId", "categoria_share_id", "categoria_id"),
    categoriaClienteId: textoDaLinha(row, "categoriaClienteId", "categoria_cliente_id"),

    grupoCategoria: grupoCategoriaDaLinha(row) ?? "",
    tipo: textoDaLinha(row, "tipo", "tipo_despesa"),

    prazo: prazoBruto ? String(prazoBruto).slice(0, 10) : null,
    periodicidade: (row.periodicidade ?? null) as Periodicidade | null,
    fluxoOriginal: String(row.fluxo ?? ""),
    fluxo: ["ENTRADA", "RECEITA"].includes(String(row.fluxo ?? "").trim().toUpperCase())
      ? "ENTRADA"
      : "SAIDA",

    valorCentavos: Number(
      row.valorCentavos ??
        row.valor_centavos ??
        Math.round(Number(row.valor_total ?? row.valor ?? 0) * 100),
    ),

    pagoPor: String(row.pagoPor ?? row.pago_por ?? row.pago_por_cotista_id ?? ""),
    caixa: (String(row.caixa ?? row.tipo_caixa ?? "SHARE").toUpperCase() === "CLIENTE" ||
    String(row.caixa ?? row.tipo_caixa ?? "SHARE").toUpperCase() === "HOLDING"
      ? String(row.caixa ?? row.tipo_caixa ?? "SHARE").toUpperCase()
      : "SHARE") as "CLIENTE" | "HOLDING" | "SHARE",
    contaBancariaId: textoDaLinha(row, "contaBancariaId", "conta_bancaria_id"),
    contaBancaria: textoDaLinha(row, "contaBancaria", "conta_bancaria_nome", "nome_conta_bancaria", "banco_pagamento_nome"),

    pagoDiretamente: flagFinanceira(row.pagoDiretamente ?? row.pago_diretamente),
    reembolsavel: flagFinanceira(row.reembolsavel),

    reembolsoQuitado: flagFinanceira(row.reembolsoQuitado ?? row.reembolso_quitado),
    status: String(row.status ?? "EM_ABERTO").toUpperCase() as Lancamento["status"],

    observacoes: textoApi(row.observacoes),
    valorEfetivoBaixaCentavos: row.valor_efetivo_baixa_centavos == null ? null : Number(row.valor_efetivo_baixa_centavos),
    motivoDivergenciaBaixa: textoApi(row.motivo_divergencia_baixa),
    observacoesBaixa: textoApi(row.observacoes_baixa),
    criadoPor: textoDaLinha(row, "criadoPor", "criado_por"),
    registradoPor: textoDaLinha(row, "registradoPor", "registrado_por"),

    criadoEm: String(row.criadoEm ?? row.criado_em ?? ""),
    atualizadoEm: String(row.atualizadoEm ?? row.atualizado_em ?? ""),

    anexos: anexos
      .filter((item): item is RegistroApi => typeof item === "object" && item !== null && "url" in item && Boolean(item.url))
      .map((item) => ({
        id: String(item.id ?? crypto.randomUUID()),
        nome: String(item.nome ?? "Documento"),
        url: String(item.url),
        tipo: textoPreenchido(item.tipo),
        numero: textoPreenchido(item.numero),
      })),
  };
}

function periodoCompetencia(competencia?: string) {

  if (!competencia) return { inicio: undefined, fim: undefined };

  const [ano, mes] = competencia.split("-").map(Number);

  if (!ano || !mes) return { inicio: undefined, fim: undefined };

  return { inicio: `${competencia}-01`, fim: new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10) };

}

export async function buscarCaixaEmpresa(filtros: FiltrosCaixaEmpresa = {}): Promise<Lancamento[]> {

  const periodo = periodoCompetencia(filtros.competencia);

  const resposta = await financeiroRequest<{ lancamentos?: unknown[] }>(`/api/financeiro/lancamentos${paraQueryString({ caixa: filtros.caixa || "SHARE", inicio: periodo.inicio, fim: periodo.fim, escopo: filtros.escopo })}`);

  return (resposta.lancamentos ?? []).map((item) => normalizarLancamentoCaixa(registroApi(item))).filter((item) =>

    (!filtros.fluxo || item.fluxo === filtros.fluxo) && (!filtros.status || item.status === filtros.status) && (!filtros.categoriaId || item.categoriaId === filtros.categoriaId));

}

/** Linha original da tabela `lancamentos`, sem os ajustes de exibição da lista. */
export async function buscarRegistroLancamento(id: string): Promise<Record<string, unknown> | null> {
  const resposta = await financeiroRequest<{ lancamentos?: unknown[] }>("/api/financeiro/lancamentos");
  return (resposta.lancamentos ?? []).map(registroApi).find((row) => String(row.id) === id) ?? null;
}

export type ContaBancariaLancamento = { id: string; nome: string | null };

type LancamentosComContas = { lancamentos: Lancamento[]; contasPorLancamento: Map<string, ContaBancariaLancamento> };
let consultaLancamentosComContas: Promise<LancamentosComContas> | null = null;

function buscarDadosLancamentosComContas(): Promise<LancamentosComContas> {
  if (!consultaLancamentosComContas) {
    const consulta = Promise.all([
      Promise.all((['SHARE', 'CLIENTE', 'HOLDING'] as const).map((caixa) => buscarCaixaEmpresa({ caixa }))),
      buscarOpcoesFinanceiroShare(),
    ]).then(([gruposLancamentos, opcoes]) => {
      const nomesPorConta = new Map(
        opcoes.contas_bancarias.map((conta) => [conta.id, conta.nome?.trim() || null]),
      );
      const lancamentos = gruposLancamentos.flat().map((lancamento) => ({
        ...lancamento,
        contaBancaria: lancamento.contaBancariaId
          ? nomesPorConta.get(lancamento.contaBancariaId) || lancamento.contaBancaria || null
          : lancamento.contaBancaria,
      }));
      const contasPorLancamento = new Map<string, ContaBancariaLancamento>();
      for (const lancamento of lancamentos) {
        if (lancamento.contaBancariaId) {
          contasPorLancamento.set(lancamento.id, {
            id: lancamento.contaBancariaId,
            nome: lancamento.contaBancaria ?? null,
          });
        }
      }
      return { lancamentos, contasPorLancamento };
    });
    consultaLancamentosComContas = consulta;
    void consulta.then(
      () => { if (consultaLancamentosComContas === consulta) consultaLancamentosComContas = null; },
      () => { if (consultaLancamentosComContas === consulta) consultaLancamentosComContas = null; },
    );
  }
  return consultaLancamentosComContas;
}

/** Resolve contas pelo ID gravado em `lancamentos.conta_bancaria_id`. */
export async function buscarContasBancariasPorLancamento(): Promise<Map<string, ContaBancariaLancamento>> {
  return (await buscarDadosLancamentosComContas()).contasPorLancamento;
}

export async function buscarLancamentosComContasBancarias(): Promise<Lancamento[]> {
  return (await buscarDadosLancamentosComContas()).lancamentos;
}

export type SolicitacaoCompraFinanceira = {
  id: string;
  numero_solicitacao?: string | null;
  descricao: string;
  status: string;
  data_solicitacao?: string | null;
  data_necessaria?: string | null;
  envio_id?: string | null;
  envio_status?: string | null;
  valor?: number | null;
  vencimento?: string | null;
  tipo_caixa?: string | null;
  lancamento_id?: string | null;
  solicitante_nome?: string | null;
};

export async function buscarSolicitacoesCompraFinanceiras(): Promise<SolicitacaoCompraFinanceira[]> {
  const resposta = await financeiroRequest<{ solicitacoes?: SolicitacaoCompraFinanceira[] }>("/api/financeiro/solicitacoes-compra");
  return resposta.solicitacoes ?? [];
}

export type CriarLancamentoKernelInput = {
  idempotency_key: string;
  descricao: string;
  valor_centavos: number;
  data_emissao: string;
  data_vencimento?: string | null;
  reference_id?: string;
  descricao_servico?: string;
  aeronave_id?: string | null;
  cotista_id?: string | null;
  socio_id?: string | null;
  holding_id?: string | null;
  categoria_id?: string | null;
  categoria_nome?: string | null;
  grupo_categoria?: string | null;
  categoria_cliente_id?: string | null;
  fornecedor_id?: string | null;
  fornecedor?: string | null;
  fornecedor_nome?: string | null;
  tipo_caixa?: string;
  forma_pagamento?: string | null;
  conta_bancaria_id?: string | null;
  observacoes?: string | null;
  numero_doc?: string | null;
  numero_voo?: string | null;
  subcategoria_1?: string | null;
  subcategoria_2?: string | null;
  subcategoria_3?: string | null;
  subcategoria_4?: string | null;
  pago_diretamente?: boolean;
  pago_por?: string | null;
  rateio_linhas?: Array<{ cotista_id?: string; socio_id?: string | null; percentual: number; valor_centavos: number }>;
  rateios?: Array<{ cotista_id?: string; socio_id?: string | null; percentual: number; valor_centavos: number; pago_por?: string | null }>;
  tipo_rateio?: string;
  periodicidade?: string | null;
  reembolsavel?: boolean;
  colaborador_id?: string | null;
  motivo?: string | null;
};

async function criarLancamentoPeloKernel(
  payload: CriarLancamentoKernelInput,
  fluxo: "SAIDA" | "ENTRADA",
): Promise<Lancamento> {
  const resposta = await financeiroRequest<unknown>(
    fluxo === "ENTRADA"
      ? "/api/financeiro/lancamentos/receita"
      : "/api/financeiro/lancamentos/despesa",
    {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        fluxo,
        valorCentavos: payload.valor_centavos,
        data: payload.data_emissao,
        data_emissao: payload.data_emissao,
        idempotencyKey: payload.idempotency_key,
      }),
    },
  );

  return normalizarLancamentoCaixa(registroApi(resposta));
}

export function criarDespesa(payload: CriarLancamentoKernelInput): Promise<Lancamento> {
  return criarLancamentoPeloKernel(payload, "SAIDA");
}

export function emitirReceita(payload: CriarLancamentoKernelInput): Promise<Lancamento> {
  return criarLancamentoPeloKernel(payload, "ENTRADA");
}

export type PagadorEntradaShare = { id: string; nome: string; tipo: "CLIENTE" | "SOCIO_HOLDING" };
export async function buscarPagadoresEntradaShare(): Promise<PagadorEntradaShare[]> {
  const resposta = await financeiroRequest<{ pagadores?: PagadorEntradaShare[] }>("/api/financeiro/share/pagadores-entrada");
  return resposta.pagadores ?? [];
}

export type CriarEntradaAvulsaInput = {
  idempotency_key: string;
  descricao: string;
  categoria_id: string;
  valor_centavos: number;
  data_emissao: string;
  data_vencimento?: string | null;
  fornecedor_nome?: string | null;
  observacoes?: string | null;
  numero_doc?: string | null;
  periodicidade?: string | null;
};

export async function criarEntradaAvulsa(payload: CriarEntradaAvulsaInput): Promise<Lancamento> {
  const resposta = await financeiroRequest<unknown>("/api/financeiro/lancamentos/entrada-avulsa", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizarLancamentoCaixa(registroApi(resposta));
}

export async function buscarContasAPagar(filtros: FiltrosContasAPagar = {}): Promise<ContaAPagar[]> {
  const contas = await financeiroRequest<unknown[]>(`/api/financeiro/contas-apagar${paraQueryString({ status: filtros.status, vencidasAte: filtros.vencidasAte, fornecedorId: filtros.fornecedorId, incluirReembolsos: filtros.incluirReembolsos ? "true" : undefined })}`);
  return contas.map((conta) => normalizarContaFinanceira(registroApi(conta)));
}

type BaixaLancamentoShare = {
  dataPagamento: string;
  bancoPagamento: string;
  contaBancariaId?: string;
  comprovantePagamentoUrl?: string;
  formaPagamento?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
  observacoes?: string;
  pagoPor?: string;
  tipoRateio?: string;
  descricao?: string;
  dataEmissao?: string;
  dataVencimento?: string;
  rateioLinhas?: Array<{
    id?: string;
    cotistaId: string;
    socioId?: string | null;
    percentual: number;
    valorCentavos: number;
    valorPagoRealCentavos?: number;
    pagoPor?: string | null;
    pagoPorId?: string | null;
    tipoPagador?: "COTISTA" | "HOLDING" | "SHARE";
    dataPagamento?: string | null;
    formaPagamento?: string | null;
    comprovanteUrl?: string | null;
    pagarAgora?: boolean;
  }>;
};

export interface BaixaFornecedorShare {
  idempotency_key: string;
  rateio_id: string;
  valor_centavos: number;
  data_pagamento: string;
  conta_bancaria_id: string;
  forma_pagamento: string;
  comprovante_url?: string;
  observacoes?: string;
  status_reembolso: "PENDENTE" | "PAGO";
  data_recebimento?: string;
  conta_recebimento_id?: string;
  forma_recebimento?: string;
  comprovante_recebimento_url?: string;
}

type BaixaFinanceiroShareInput =
  | { id: string; fluxo: "pagamento" | "recebimento"; dados: BaixaLancamentoShare }
  | { id: string; fluxo: "despesa-cotista"; dados: BaixaFornecedorShare };

export function darBaixaFinanceiroShare(input: BaixaFinanceiroShareInput): Promise<Record<string, unknown>> {
  if (input.fluxo === "despesa-cotista") {
    return financeiroRequest<Record<string, unknown>>(`/api/financeiro/cotista/lancamentos/${encodeURIComponent(input.id)}/baixa-share`, {
      method: "POST",
      body: JSON.stringify(input.dados),
    });
  }

  const endpoint = input.fluxo === "pagamento" ? "pagamento-share" : "recebimento-share";
  const pagamento = input.dados;
  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/lancamentos/${encodeURIComponent(input.id)}/${endpoint}`, {
    method: "POST",
    body: JSON.stringify({
      data_pagamento: pagamento.dataPagamento,
      conta_bancaria_id: pagamento.contaBancariaId || pagamento.bancoPagamento,
      comprovante_url: pagamento.comprovantePagamentoUrl,
      forma_pagamento: pagamento.formaPagamento,
      observacoes: pagamento.observacoes,
      valor_efetivo_baixa_centavos: pagamento.valorEfetivoBaixaCentavos,
      motivo_divergencia_baixa: pagamento.motivoDivergenciaBaixa,
      motivo: pagamento.observacoes,
      pago_por: pagamento.pagoPor,
      ...(pagamento.tipoRateio ? { tipo_rateio: pagamento.tipoRateio } : {}),
      ...(pagamento.descricao ? { descricao: pagamento.descricao } : {}),
      ...(pagamento.dataEmissao ? { data_emissao: pagamento.dataEmissao } : {}),
      ...(pagamento.dataVencimento ? { data_vencimento: pagamento.dataVencimento } : {}),
      ...(pagamento.rateioLinhas?.length
        ? {
            rateio_linhas: pagamento.rateioLinhas.map((linha) => ({
              ...(linha.id && !linha.id.startsWith("novo-") ? { rateio_id: linha.id } : {}),
              cotista_id: linha.cotistaId,
              socio_id: linha.socioId,
              percentual: linha.percentual,
              valor_centavos: linha.valorCentavos,
              ...(linha.valorPagoRealCentavos == null
                ? {}
                : { valor_pago_real_centavos: linha.valorPagoRealCentavos }),
              pago_por: linha.pagoPor,
              ...(linha.tipoPagador ? { tipo_pagador: linha.tipoPagador } : {}),
              ...(linha.tipoPagador === "COTISTA" && linha.pagoPorId ? { pagador_cotista_id: linha.pagoPorId } : {}),
              ...(linha.tipoPagador === "HOLDING" && linha.pagoPorId ? { pagador_holding_id: linha.pagoPorId } : {}),
              ...(linha.dataPagamento ? { data_pagamento: linha.dataPagamento } : {}),
              ...(linha.formaPagamento ? { forma_pagamento: linha.formaPagamento } : {}),
              ...(linha.comprovanteUrl ? { comprovante_url: linha.comprovanteUrl } : {}),
              ...(linha.pagarAgora === false ? { pagar_agora: false } : {}),
            })),
          }
        : {}),
    }),
  });
}

export async function darBaixaContaAPagar(id: string, dados: { dataPagamento: string; bancoPagamento: string; contaBancariaId?: string; comprovantePagamentoUrl?: string; formaPagamento?: string; valorEfetivoBaixaCentavos?: number; motivoDivergenciaBaixa?: string; observacoes?: string }): Promise<ContaAPagar> {

  const resposta = await financeiroRequest<Record<string, unknown>>(`/api/financeiro/contas-apagar/${encodeURIComponent(id)}/baixa`, {

    method: "POST",

    body: JSON.stringify({ data_pagamento: dados.dataPagamento, conta_bancaria_id: dados.contaBancariaId || dados.bancoPagamento, banco_pagamento: dados.bancoPagamento, comprovante_pagamento_url: dados.comprovantePagamentoUrl, forma_pagamento: dados.formaPagamento, observacoes: dados.observacoes, valor_efetivo_baixa_centavos: dados.valorEfetivoBaixaCentavos, motivo_divergencia_baixa: dados.motivoDivergenciaBaixa, motivo: dados.observacoes }),

  });

  return normalizarContaFinanceira(resposta);

}

export async function buscarContasAReceber(filtros: FiltrosContasAReceber & { movimentoHoldingId?: string } = {}): Promise<ContaAReceber[]> {
  const contas = await financeiroRequest<ContaAReceber[]>(`/api/financeiro/contas-areceber${paraQueryString({ status: filtros.status, vencidasAte: filtros.vencidasAte, cotistaId: filtros.cotistaId, movimentoHoldingId: filtros.movimentoHoldingId })}`);
  return contas.map((conta) => normalizarContaFinanceira(registroApi(conta)));
}

export type RateioLinhaBaixa = { id: string; cotistaId: string; socioId?: string | null; percentual: number; valorCentavos: number; valorPagoRealCentavos?: number; pagoPor?: string | null; pagoPorId?: string | null; tipoPagador?: "COTISTA" | "HOLDING" | "SHARE" };

export async function darBaixaContaAReceber(id: string, dados: { rateioLinhas?: RateioLinhaBaixa[]; tipoRateio?: string; descricao?: string; dataEmissao?: string; dataVencimento?: string; dataRecebimento?: string; bancoRecebimento?: string; formaPagamento?: string; comprovanteRecebimentoUrl?: string; observacoes?: string; valorEfetivoBaixaCentavos?: number; motivoDivergenciaBaixa?: string; pagamentos: Array<{ idempotency_key?: string; data_pagamento?: string; conta_bancaria_id?: string; comprovante_url?: string | null; forma_pagamento?: string | null; observacoes?: string | null; tipo_pagador: "COTISTA" | "SHARE" | "HOLDING"; pagador_cotista_id?: string; pagador_holding_id?: string; saida_pagamento?: "DGA_BRADESCO" | "CONTA_COTISTA"; valor_centavos: number; rateios: Array<{ rateio_id: string; valor_centavos: number }> }> }): Promise<ContaAReceber> {

  const resposta = await financeiroRequest<Record<string, unknown>>(`/api/financeiro/contas-areceber/${encodeURIComponent(id)}/baixa`, {

    method: "POST",

    body: JSON.stringify({ data_recebimento: dados.dataRecebimento, banco_recebimento: dados.bancoRecebimento, forma_pagamento: dados.formaPagamento, observacoes: dados.observacoes, valor_efetivo_baixa_centavos: dados.valorEfetivoBaixaCentavos, motivo_divergencia_baixa: dados.motivoDivergenciaBaixa, ...(dados.tipoRateio ? { tipo_rateio: dados.tipoRateio } : {}), ...(dados.descricao ? { descricao: dados.descricao } : {}), ...(dados.dataEmissao ? { data_emissao: dados.dataEmissao } : {}), ...(dados.dataVencimento ? { data_vencimento: dados.dataVencimento } : {}), ...(dados.rateioLinhas?.length ? { rateio_linhas: dados.rateioLinhas.map((linha) => ({ ...(linha.id ? { rateio_id: linha.id } : {}), cotista_id: linha.cotistaId, percentual: linha.percentual, valor_centavos: linha.valorCentavos, ...(linha.pagoPorId ? { pago_por: linha.pagoPorId } : {}) })) } : {}), pagamentos: dados.pagamentos }),

  });

  return normalizarContaFinanceira(resposta);

}

export function buscarFornecedoresFavoritos(): Promise<FornecedorFavorito[]> { return financeiroRequest<FornecedorFavorito[]>("/api/financeiro/fornecedores-favoritos"); }

export async function criarFornecedorFinanceiro(dados: {
  nome_completo: string;
  apelido?: string;
  documento?: string;
  telefone?: string;
  endereco?: string;
  cidade?: string;
  uf?: string;
  pessoa_contato?: string;
  categoria_fornecedor?: string;
}): Promise<FornecedorLancamento> {
  const resposta = await financeiroRequest<{ item: Record<string, unknown> }>("/api/financeiro/configuracoes/fornecedores", {
    method: "POST",
    body: JSON.stringify(dados),
  });
  const item = resposta.item;
  return {
    id: String(item.id),
    nome: String(item.apelido ?? item.nome_completo ?? dados.nome_completo),
    cidade: item.cidade == null ? null : String(item.cidade),
    uf: item.uf == null ? null : String(item.uf),
    origem: "favorito",
  };
}

export async function buscarCategoriasShare(): Promise<CategoriaMovimentacaoShare[]> {

  const resposta = await financeiroRequest<{ categorias?: RegistroApi[] }>("/api/financeiro/share/opcoes");

  return (resposta.categorias ?? []).map((categoria) => ({
    id: String(categoria.id ?? ""),
    nome: String(categoria.nome ?? categoria.descricao ?? ""),
    tipo: textoPreenchido(categoria.tipo),
    reembolsavel: flagFinanceira(categoria.reembolsavel),
    grupoCategoria: textoPreenchido(categoria.grupoCategoria ?? categoria.grupo_categoria ?? categoria.grupo),
    tipoDespesa: textoPreenchido(categoria.tipoDespesa ?? categoria.tipo_despesa ?? categoria.classificacao),
    categoriaClienteId: textoPreenchido(categoria.categoriaClienteId ?? categoria.categoria_cliente_id),
  }));

}

export type CategoriaCaixaShare = {

  id: string;

  nome: string;

  tipo: string | null;

  grupo: string | null;

  classificacao: string | null;

  empresa_id: string | null;

  reembolsavel: boolean;

};

export type ContaBancaria = { id: string; nome?: string | null; banco: string; numero_conta: string | null; tipo_conta: string | null; holding_id?: string | null; tipo_caixa?: string | null; ativo?: number | boolean | null };

export type SolicitacaoBaixaPortal = {
  id: string;
  rateio_id: string;
  valor_centavos: number;
  data_pagamento: string;
  data_vencimento: string | null;
  observacoes: string | null;
  criado_em: string;
  descricao_despesa: string | null;
  valor_rateado_centavos: number;
  valor_pago_real_centavos: number;
  status_rateio: string;
  lancamento_id: string | null;
  nome_cotista: string | null;
  aeronave: string | null;
  natureza: "RECEBIMENTO_SHARE" | "PAGAMENTO_DIRETO" | null;
  erro_contexto?: string;
  comprovante_path: string;
};

export function buscarSolicitacoesBaixaPortal() {
  return financeiroRequest<{ solicitacoes: SolicitacaoBaixaPortal[] }>("/api/financeiro/solicitacoes-baixa-portal");
}

export function aprovarSolicitacaoBaixaPortal(id: string, dados: { data_pagamento: string; conta_bancaria_id?: string }) {
  return financeiroRequest<{ success: boolean }>(`/api/financeiro/solicitacoes-baixa-portal/${encodeURIComponent(id)}/aprovar`, { method: "POST", body: JSON.stringify(dados) });
}

export type EmpresaShare = { id: string; razao_social: string | null; cnpj: string | null };

export type LancamentoShare = {

  id: string;

  descricao: string;

  fluxo: string | null;

  categoria_id: string | null;

  categoria_nome: string | null;

  grupo_categoria: string | null;

  tipo: string | null;

  valor_total: number | null;

  valor_pago_real: number | null;

  data_emissao: string | null;

  data_pagamento: string | null;

  data_vencimento: string | null;

  status: string | null;

  forma_pagamento: string | null;

  conta_bancaria: string | null;

  fornecedor_nome: string | null;

  numero_doc: string | null;

  numero_nf: string | null;

  observacoes: string | null;

  periodicidade: Periodicidade | null;

  criado_em: string | null;

};

export type ResumoShare = {

  entradas: number;

  saidas: number;

  saldo: number;

  total_lancamentos: number;

  pendentes: number;

  valor_pendente: number;

};

export type GrupoShare = { grupo: string; valor: number };

export type FiltrosLancamentos = { mes?: string; inicio?: string; fim?: string; busca?: string; categoria_id?: string; status?: string };

export type DocumentoVinculado = {
  cotistaId?: string | null;
  origemVinculo?: "rateio" | "lancamento";

  id?: string;

  nome: string;

  url: string;

  numero?: string | null;

  tipo?: string | null;

};

export type RateioEconomico = {

  id?: string;

  cotistaId?: string | null;

  cotista: string;

  percentual: number;

  valorCentavos: number;

  percentualSociedade?: number | null;

  valorPagoRealCentavos?: number;

  dataVencimento?: string | null;

  dataPagamento?: string | null;

  subcategorias?: string[];

  tipoRateio?: string | null;

  periodicidade?: Periodicidade | null;

  pagoPor?: string | null;

  pagoDiretamente?: boolean;

  status?: string;

  documentos?: DocumentoVinculado[];

};

export type PagamentoLancamentoCotista = {
  id: string;
  cotista?: string | null;
  pagador: string;
  valorCentavos: number;
  data?: string | null;
  forma?: string | null;
  banco?: string | null;
  comprovante?: string | null;
  observacoes?: string | null;
};

export type ReembolsoShareCotista = ReembolsoVinculado & {
  status: string;
  valor_centavos: number;
  data_pagamento?: string | null;
  forma_pagamento?: string | null;
  banco?: string | null;
  comprovante_url?: string | null;
  observacoes?: string | null;
};

export type LancamentoEconomico = {
  vooEmprestimo?: boolean;
  valorTotalCentavos?: number;
  registradoPor?: string | null;

  id: string;

  lancamentoId?: string | null;

  /** Despesa legada de envios separados agrupada em uma linha só (grupo_envio_legado). */
  grupoEnvioLegado?: string | null;

  baixaDireta?: boolean;
  baixaShare?: boolean;
  pagamentos?: PagamentoLancamentoCotista[];
  reembolsoShare?: ReembolsoShareCotista | null;
  reembolsosShare?: ReembolsoVinculado[];
  naturezaBaixa?: "PAGAMENTO_DIRETO" | "RECEBIMENTO_SHARE" | "DESPESA_SHARE" | null;
  temContaAReceber?: boolean | number | string | null;
  contaReceberId?: string | null;

  aeronaveId?: string | null;

  aeronaveMatricula?: string | null;

  participanteId?: string | null;

  participanteNome?: string | null;

  holdingId?: string | null;

  data: string;

  dataEmissao?: string | null;

  descricao: string;

  documento: string | null;

  documentoNumero?: string | null;

  numeroNf?: string | null;

  numeroRecibo?: string | null;

  numeroBoleto?: string | null;

  numeroDemonstrativo?: string | null;

  numeroDoc?: string | null;

  urlDoc?: string | null;

  urlDemonstrativo?: string | null;

  urlNf?: string | null;

  urlRecibo?: string | null;

  urlBoleto?: string | null;

  dataPagamento?: string | null;

  percentualSociedade?: number | null;

  percentualUso?: number | null;

  valorRateadoCentavos?: number;

  valorPagoRealCentavos?: number;

  emailEnviadoEm?: string | null;

  aeronaveNome?: string | null;

  fornecedor: string | null;

  fornecedorId?: string | null;

  categoria: string;

  categoriaExibicao?: string | null;

  grupoCategoria: string;

  tipo: string | null;

  tipoRateio?: string | null;

  prazo: string | null;

  fluxo: "ENTRADA" | "SAIDA";

  valorCentavos: number;

  valorPagoCentavos?: number;

  pagoPor: string;

  caixa: string;

  pagoDiretamente: boolean;

  reembolsavel: boolean;

  reembolsoQuitado: boolean;

  status: string;

  observacoes: string | null;

  local?: string | null;

  periodicidade?: Periodicidade | null;

  numeroVoo?: string | null;

  subcategorias?: string[];

  documentos?: DocumentoVinculado[];

  rateios: RateioEconomico[];

};

export type SaldoCotista = {

  cotista: string;

  totalPagoCentavos: number;

  totalDevidoCentavos: number;

  saldoCentavos: number;

};

export type HoldingSocioResumo = {

  cotistaId: string;

  nome: string;

  percentual: number;

  totalDepositadoCentavos: number;

  totalConsumidoCentavos: number;

  despesasPagasDiretamenteCentavos: number;

  saldoCentavos: number;

};

export type HoldingResumo = {

  id: string;

  nome: string;

  contaBancaria: string | null;

  saldoContaCentavos: number;

  socios: HoldingSocioResumo[];

};

export type MovimentoHoldingExtrato = {

  id: string;

  holdingId: string | null;

  holdingNome: string | null;

  socioId: string | null;

  socioNome: string | null;

  aeronaveId: string | null;

  data: string;

  dataPagamento: string | null;

  descricao: string;

  categoria: string | null;

  fornecedor?: string | null;

  fornecedorId?: string | null;

  fluxo: string;

  valorCentavos: number;

  status: string;

  contaBancaria: string | null;

  diretamentePago: boolean;

};

export type BalancoEconomico = {

  lancamentos: LancamentoEconomico[];

  movimentos_holding: MovimentoHoldingExtrato[];

  saldos: SaldoCotista[];

  matrizCompensacao: Record<string, Record<string, number>>;

  holdings: HoldingResumo[];

};

export type FechamentoMensalCotista = {

  mes: string;

  entradas: number;

  saidas: number;

  custoRateado: number;

  lancamentos: number;

  saldo: number;

  mediaPorLancamento: number;

};

export type RankingGastoCotista = { categoria: string; grupo: string; valor: number; quantidade: number };

export type RankingCotista = { cotista: string; devido: number; pago: number; quantidade: number };

export type MediasCotista = {

  horas_voadas: number;

  total_voos: number;

  total_pousos: number;

  custo_por_hora_centavos: number;

  dia_mais_utilizado: string | null;

  media_mensal_horas: number;

  custo_medio_por_voo_centavos: number;

};

export type MediasCotistaMensais = MediasCotista & { mes: string };

export type RelatorioGeralMedias = {
  custo_hora_centavos: number;
  custo_km_centavos: number;
  litros_por_hora: number;
  litros_por_nm: number;
  valor_litro_centavos: number;
  velocidade_kt: number;
  horas_por_ciclo: number;
  diarias_por_hora: number;
  custo_dia_centavos: number;
  indice: number;
};

export type RelatorioGeralCotista = {
  ano: number;
  n_cotas: number;
  meses_ativos: number;
  total: {
    total: number;
    operacional: {
      abastecido_l: number;
      distancia_nm: number;
      pousos: number;
      h_voo: number;
      h_ttl: number;
      dias_voo: number;
    };
  };
  medias: RelatorioGeralMedias;
};

type CotistaOperacionalBalanco = { id: string; nome: string; clienteId: string | null; socioId: string | null; holdingId: string | null; percentualSociedade: number | null };
type VooOperacionalBalanco = { id: string; data: string; numero: string | null; numeroSequencial: number | null; trecho: string | null; tempoDep: string | null; tempoPou: string | null; clienteId: string | null; socioId: string | null; horas: number | null; horasVoo: number | null; pousos: number | null; origem: string | null; destino: string | null; consumoEstimadoLitros: number | null; emprestado: boolean; clienteTomadorId: string | null; socioTomadorId: string | null; natureza: string | null; minutosTotal?: number | null; minutosVoo?: number | null; distanciaNm?: number | null; comandante?: string | null; copiloto?: string | null };
type ViagemOperacionalBalanco = { id: string; data: string; numero: string | null; rota: string | null; clienteId: string | null; socioId: string | null; valorCentavos: number | null };
export type BalancoOperacionalCotista = {
  versao: 1; aeronaveId: string; inicio: string | null; fim: string | null;
  fontes: { voos: boolean; abastecimentos: boolean; viagens: boolean; cotistas: boolean };
  cotistas: CotistaOperacionalBalanco[]; voos: VooOperacionalBalanco[];
  abastecimentos: { id: string; data: string; litros: number | null; clienteId: string | null; socioId: string | null }[];
  viagens: ViagemOperacionalBalanco[];
};

export type FontesBalancoCotista = {
  versao: 1;
  aeronaveId: string;
  participantes: ParticipanteBalanco[];
  rateios: RateioBalanco[];
  pagamentos: PagamentoBalanco[];
  ajustes: AjusteBalanco[];
};

export type DashboardCotista = BalancoEconomico & {
  balanco_fontes?: FontesBalancoCotista | null;
  balanco_detalhado_erro?: string | null;
  balanco_operacional?: BalancoOperacionalCotista | null;
  balanco_escopo?: "aeronave" | "cotista" | "geral";
  emprestimos_aeronave?: EmprestimoAeronave[];
  custos_voos_emprestimo?: CustoVooEmprestimo[];


  medias: MediasCotista;

  medias_mensais: MediasCotistaMensais[];

  resumo: {

    entradas: number;

    saidas: number;

    saldo: number;

    custo_rateado: number;

    pendentes: number;

    media_mensal: number;

    media_lancamento: number;

  };

  fechamento_mensal: FechamentoMensalCotista[];

  ranking_gastos: RankingGastoCotista[];

  ranking_cotistas: RankingCotista[];

};

export type CriarLancamentoEconomicoInput = {
  idempotency_key: string;
  fluxo: "ENTRADA" | "SAIDA";
  data_emissao: string;
  descricao: string;
  valor_centavos: number;
  categoria_id?: string;
  categoria_nome?: string;
  conta_bancaria_id?: string;
  grupo_categoria?: string;
  pago_por?: string;
  tipo_caixa?: "SHARE" | "CLIENTE" | "HOLDING";
  tipo_rateio?: string;
  periodicidade?: string;
  aeronave_id?: string | null;
  cotista_id?: string | null;
  holding_id?: string | null;
  socio_id?: string | null;
  reembolsavel?: boolean;
  pago_diretamente?: boolean;
  observacoes?: string | null;
  fornecedor_id?: string | null;
  fornecedor_nome?: string | null;
  rateios?: Array<{
    cotista_id?: string;
    socio_id?: string;
    percentual: number;
    valor_centavos: number;
    pago_por?: string;
  }>;
};

export type CriarMovimentoHoldingInput = {
  idempotency_key: string;
  holding_id: string;
  socio_id?: string;
  aeronave_id?: string;
  data_emissao: string;
  data_vencimento?: string;
  descricao: string;
  fluxo: "SAIDA" | "ENTRADA" | "APORTE" | "ESTORNO" | "REEMBOLSO";
  valor_centavos: number;
  categoria_id?: string | null;
  categoria_nome?: string | null;
  grupo_categoria?: string;
  subcategoria_1?: string | null;
  subcategoria_2?: string | null;
  subcategoria_3?: string | null;
  subcategoria_4?: string | null;
  tipo_rateio?: string;
  periodicidade?: string;
  tipo_caixa?: string;
  fornecedor_id?: string;
  fornecedor_nome?: string | null;
  pago_diretamente?: boolean;
  conta_bancaria_id?: string;
  forma_pagamento?: string;
  observacoes?: string | null;
  anexos_json?: unknown;
  rateios?: Array<{
    cotista_id?: string;
    socio_id?: string;
    percentual: number;
    valor_centavos: number;
  }>;
  modo_lancamento?: string;
};

export type OpcoesLancamento = {

  categorias: CategoriaCaixaShare[];

  contas_bancarias: ContaBancaria[];

  cotistas: Array<{ id: string; nome: string; aeronave_id?: string | null; percentual_sociedade?: number | null }>;

  holdings: Array<{ id: string; nome: string; conta_bancaria: string | null }>;

  pagadores: Array<{ id: string; nome: string }>;

};

export type FornecedorLancamento = { id: string; nome: string; cidade?: string | null; uf?: string | null; origem: string };

export async function buscarOpcoesFinanceiroShare() {

  return (await financeiroRequest("/api/financeiro/share/opcoes")) as {

    categorias: CategoriaCaixaShare[];

    contas_bancarias: ContaBancaria[];

    empresas: EmpresaShare[];

    fornecedores: FornecedorLancamento[];

  };

}

export type CamposLancamento = {
  documentoUrl?: string | null;
  boletoUrl?: string | null;
  nfUrl?: string | null;
  comprovantePagamentoUrl?: string | null;
  relatorio_pdf_url?: string | null;
  anexos_json?: unknown;
  anexos?: unknown;

  numero_nf?: string | null;

  numero_recibo?: string | null;

  numero_doc?: string | null;

  numero_demonstrativo?: string | null;

  data_emissao?: string | null;

  aeronave_id?: string | null;

  aeronave_matricula?: string | null;

  matricula_registro?: string | null;

  cotista_id?: string | null;

  cliente_razao_social?: string | null;

  cliente_nome?: string | null;

  descricao?: string | null;

  categoria_nome?: string | null;

  lancamento_categoria_nome?: string | null;

  grupo_categoria?: string | null;

  fornecedor?: string | null;

  fornecedor_nome?: string | null;

  lancamento_fornecedor_nome?: string | null;

  tipo_caixa?: string | null;
  tipoCaixa?: string | null;
  tipo?: string | null;
  grupoCategoria?: string | null;
  naturezaBaixa?: "PAGAMENTO_DIRETO" | "RECEBIMENTO_SHARE" | "DESPESA_SHARE" | null;
  rotuloNaturezaBaixa?: string | null;
  temContaAReceber?: boolean | number | string | null;
  tem_conta_areceber?: boolean | number | string | null;
  reembolsavel?: number | boolean | null;
  subcategorias?: string[];
  tipoRateio?: string | null;
  categoriaId?: string | null;
  valorEfetivoBaixaCentavos?: number | null;
  motivoDivergenciaBaixa?: string | null;
  observacoesBaixa?: string | null;
  dataEmissao?: string | null;
  dataVencimento?: string | null;
  aeronaveMatricula?: string | null;
  fornecedorId?: string | null;
  cotistaNome?: string | null;
  colaboradorId?: string | null;
  colaboradorNome?: string | null;

  fluxo?: string | null;

  data_vencimento?: string | null;

  data_pagamento?: string | null;

  pago_por?: string | null;

  pago_diretamente?: number | boolean | null;

  reembolso_quitado?: number | boolean | null;
  observacoes?: string | null;

  valor_centavos?: number | null;

  aeronave?: string | null;

  numero_boleto?: string | null;

  email_enviado_em?: string | null;

  numero_voo?: string | null;

  numero_voo_exibicao?: string | null;

  url_demonstrativo?: string | null;

  url_nf?: string | null;

  url_recibo?: string | null;

  url_boleto?: string | null;

  url_doc?: string | null;

  comprovante_url?: string | null;

};

export type SolicitacaoPagamento = CamposLancamento & {

  id: string;

  tipo: string;

  descricao: string;

  valor: number;

  data_despesa: string | null;

  vencimento: string | null;

  status: string;

  criado_por: string | null;

  criado_em: string;

  fornecedor?: string | null;

  fornecedor_id?: string | null;

  fornecedor_nome?: string | null;

  solicitante_nome: string | null;

  cliente_razao_social?: string | null;

  cliente_nome?: string | null;

  razao_social?: string | null;

  socio_nome?: string | null;

  hold_socios_nome?: string | null;

  hold_socios?: { nome?: string | null } | null;

  holding_nome?: string | null;

  cotista_nome?: string | null;

  lancamento_id?: string | null;

  conta_a_pagar_id?: string | null;

  conta_a_pagar_status?: string | null;

};

export type ReembolsoColaborador = CamposLancamento & {

  id: string;

  dataEmissao?: string | null;

  dataVencimento: string;

  valor: number;

  descricao: string | null;

  categoriaNome?: string | null;

  aeronaveId: string | null;

  documento?: string | null;

  documentoUrl?: string | null;

  fornecedor?: string | null;

  numeroVoo?: string | null;

  cotistaNome?: string | null;

  fornecedorId: string | null;

  status: string;

  lancamentoId: string | null;

  solicitanteNome?: string | null;

  nome_completo?: string | null;

  user_profiles?: { nome_completo?: string | null } | null;

  tipoCaixa?: "SHARE" | "HOLDING" | string | null;

  holdingId?: string | null;

  movimentoHoldingId?: string | null;

};

export type MovimentoHoldingPendente = {
  naturezaBaixa?: "PAGAMENTO_DIRETO" | "RECEBIMENTO_SHARE" | "DESPESA_SHARE" | null;
  rotuloNaturezaBaixa?: string | null;
  temContaAReceber?: boolean | number | string | null;
  subcategorias?: string[];
  tipoRateio?: string | null;
  valorEfetivoBaixaCentavos?: number | null;
  motivoDivergenciaBaixa?: string | null;
  observacoesBaixa?: string | null;
  aeronaveMatricula?: string | null;
  anexos?: unknown;
  anexos_json?: unknown;
  documentos?: Array<{ tipo: string; numero?: string | null; url?: string | null }>;
  origem_pagamento?: string | null;
  numero_comanda?: string | null;
  comanda_url?: string | null;


  receita_share_lancamento_id?: string | null;

  id: string;

  holding_id: string | null;

  holding_nome: string | null;

  socio_id: string | null;

  socio_nome: string | null;

  aeronave_id: string | null;

  aeronave: string | null;

  data_emissao: string | null;

  data_vencimento: string | null;

  periodicidade?: Periodicidade | string | null;

  numero_doc?: string | null;

  url_doc?: string | null;

  numero_nf?: string | null;

  url_nf?: string | null;

  numero_recibo?: string | null;

  url_recibo?: string | null;

  numero_boleto?: string | null;

  url_boleto?: string | null;

  numero_demonstrativo?: string | null;

  url_demonstrativo?: string | null;

  descricao: string;

  categoria_nome: string | null;

  grupo_categoria?: string | null;

  observacoes?: string | null;

  valor_centavos: number;

  status: string;

  fornecedor_nome: string | null;

  rateado_centavos: number;

  pago_centavos: number;

  pago_banco_holding_centavos?: number | null;

  pago_direto_centavos?: number | null;

  forma_pagamento?: string | null;

  fluxo?: string | null;

  fornecedor_id?: string | null;

  conta_bancaria_id?: string | null;

  conta_tipo_caixa?: string | null;

  conta_bancaria_nome?: string | null;

  data_pagamento?: string | null;

  comprovante_url?: string | null;

  pago_diretamente?: number | boolean | null;

  criado_em?: string | null;

  atualizado_em?: string | null;

};

export async function buscarSolicitacoesPagamento() {

  return financeiroRequest<{ envios: SolicitacaoPagamento[]; holdings: MovimentoHoldingPendente[]; reembolsos: ReembolsoColaborador[] }>("/api/financeiro/solicitacoes-pagamento");

}

export async function buscarResumoPagamentosHolding() {
  return financeiroRequest<{ quantidade: number }>("/api/financeiro/movimentos-holding/resumo-pagamentos");
}

export async function buscarMovimentosHoldingPendentes() {

  const resposta = await financeiroRequest<{ movimentos?: MovimentoHoldingPendente[] }>("/api/financeiro/movimentos-holding/pendentes");

  return resposta.movimentos ?? [];

}

export async function buscarMovimentosHolding({ historico = false, escopo }: { historico?: boolean; escopo?: "share" } = {}) {

  const resposta = await financeiroRequest<{ movimentos?: MovimentoHoldingPendente[] }>(`/api/financeiro/movimentos-holding${paraQueryString({ historico: historico ? "true" : undefined, escopo })}`);

  return resposta.movimentos ?? [];

}

export type RateioCaixaHolding = {
  id: string;
  socio_id: string;
  socio_nome: string | null;
  tipo_rateio?: string | null;
  percentual_sociedade?: number | null;
  percentual_uso?: number | null;
  valor_rateado_centavos: number;
  valor_pago_real_centavos: number | null;
  pago_diretamente: boolean | number | null;
  status: string;
};

export function buscarOpcoesCaixaHolding() {
  return financeiroRequest<{
    holdings: Array<{ id: string; nome: string; conta_bancaria?: string | null; socios?: Array<{ id?: string; socio_id?: string; cotista_id?: string; nome?: string; nome_completo?: string; nome_socio?: string; holding_id?: string | null; holdingId?: string | null }> }>;
    hold_socios?: Array<{ id?: string; socio_id?: string; socioId?: string; cotista_id?: string; cotistaId?: string; nome?: string; nome_completo?: string; nome_socio?: string; holding_id?: string | null; holdingId?: string | null }>;
    socios?: Array<{ id?: string; socio_id?: string; socioId?: string; cotista_id?: string; cotistaId?: string; nome?: string; nome_completo?: string; nome_socio?: string; holding_id?: string | null; holdingId?: string | null }>;
    contas_bancarias: ContaBancaria[];
  }>("/api/financeiro/movimentos-holding/opcoes");
}

export async function buscarRateiosMovimentoHolding(id: string) {
  const resposta = await financeiroRequest<{ rateios: RateioCaixaHolding[] }>(`/api/financeiro/movimentos-holding/${encodeURIComponent(id)}/rateios`);
  return resposta.rateios;
}

export function editarMovimentoHolding(id: string, dados: Record<string, unknown>) {
  return financeiroRequest<MovimentoHoldingPendente>(`/api/financeiro/movimentos-holding/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(dados),
  });
}

export function darBaixaMovimentoHolding(id: string, dados: { dataPagamento: string; contaBancariaId: string; formaPagamento?: string; comprovanteUrl?: string; caixaOrigem?: "SHARE" | "HOLDING"; pagoDiretamente?: boolean }) {

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/movimentos-holding/${encodeURIComponent(id)}/baixa`, {

    method: "POST",

    body: JSON.stringify({ data_pagamento: dados.dataPagamento, conta_bancaria_id: dados.contaBancariaId || null, forma_pagamento: dados.formaPagamento, comprovante_url: dados.comprovanteUrl, caixa_origem: dados.caixaOrigem ?? "HOLDING", pago_diretamente: dados.pagoDiretamente ?? false }),

  });

}

export function criarMovimentoHolding(dados: CriarMovimentoHoldingInput): Promise<{ id: string }> {

  return financeiroRequest<{ id: string }>("/api/financeiro/movimentos-holding", {

    method: "POST",

    body: JSON.stringify(dados),

  });

}

export async function buscarContasBancariasHolding() {

  const resposta = await financeiroRequest<{ contas_bancarias?: ContaBancaria[] }>("/api/financeiro/share/opcoes?tipo_caixa=HOLDING");

  return resposta.contas_bancarias ?? [];

}

function normalizarOpcoesLancamento(payload: Partial<OpcoesLancamento> | null | undefined): OpcoesLancamento {

  return {

    categorias: Array.isArray(payload?.categorias) ? payload.categorias.map((categoria) => ({

      ...categoria,

      grupo: categoria.grupo ?? (categoria as CategoriaCaixaShare & { grupo_categoria?: string | null }).grupo_categoria ?? null,

      classificacao: categoria.classificacao ?? (categoria as CategoriaCaixaShare & { tipo_despesa?: string | null }).tipo_despesa ?? null,

      reembolsavel: categoria.reembolsavel ?? false,

    })) : [],

    contas_bancarias: Array.isArray(payload?.contas_bancarias) ? payload.contas_bancarias : [],

    cotistas: Array.isArray(payload?.cotistas) ? payload.cotistas : [],

    holdings: Array.isArray(payload?.holdings) ? payload.holdings : [],

    pagadores: Array.isArray(payload?.pagadores) ? payload.pagadores : [],

  };

}

type RateioBalancoBruto = Partial<RateioEconomico> & {
  cotista_id?: string | null;
  cotista_nome?: string | null;
  percentual_uso?: number | string | null;
  percentual_sociedade?: number | string | null;
  valor_rateado_centavos?: number | string | null;
  valor_pago_real_centavos?: number | string | null;
  data_vencimento?: string | null;
  data_pagamento?: string | null;
  pago_por?: string | null;
  pago_por_cotista_id?: string | null;
  pago_por_socio_id?: string | null;
  pago_diretamente?: boolean | number | string | null;
};

type LancamentoBalancoBruto = LancamentoEconomico & {
  aeronave_id?: string | null;
  registrado_por?: string | null;
  lancamento_registrado_por?: string | null;
  movimento_registrado_por?: string | null;
  data_emissao?: string | null;
  aeronave_matricula?: string | null;
  matricula_registro?: string | null;
  documento_numero?: string | null;
  numero_doc?: string | null;
  numero_nf?: string | null;
  numero_recibo?: string | null;
  numero_boleto?: string | null;
  numero_demonstrativo?: string | null;
  tipo_caixa?: string | null;
  grupo_categoria?: string | null;
  pago_por?: string | null;
  origem_rateio?: string | null;
  rateio_linhas?: RateioBalancoBruto[] | null;
  baixa_direta?: boolean | number | string | null;
  baixa_share?: boolean | number | string | null;
  pago_diretamente?: boolean | number | string | null;
  reembolso_quitado?: boolean | number | null;
  reembolso_share?: ReembolsoShareCotista | null;
  reembolsos_share?: ReembolsoVinculado[];
  natureza_baixa?: "PAGAMENTO_DIRETO" | "RECEBIMENTO_SHARE" | "DESPESA_SHARE" | null;
  tem_conta_areceber?: boolean | number | string | null;
  conta_receber_id?: string | null;
};

function normalizarBalanco(payload: Partial<BalancoEconomico> | null | undefined): BalancoEconomico {

  return {

    lancamentos: Array.isArray(payload?.lancamentos) ? payload.lancamentos.map((item: LancamentoBalancoBruto) => ({

      ...item,

      dataEmissao: item.dataEmissao ?? item.data_emissao ?? item.data,

      aeronaveId: item.aeronaveId ?? item.aeronave_id ?? null,

      registradoPor: item.registradoPor
        ?? item.lancamento_registrado_por
        ?? item.movimento_registrado_por
        ?? item.registrado_por
        ?? null,

      aeronaveMatricula: item.aeronaveMatricula ?? item.aeronave_matricula ?? item.matricula_registro ?? null,

      documentoNumero: item.documentoNumero ?? item.documento_numero ?? null,

      numeroDoc: item.numeroDoc ?? item.numero_doc ?? null,

      numeroNf: item.numeroNf ?? item.numero_nf ?? null,

      numeroRecibo: item.numeroRecibo ?? item.numero_recibo ?? null,

      numeroBoleto: item.numeroBoleto ?? item.numero_boleto ?? null,

      numeroDemonstrativo: item.numeroDemonstrativo ?? item.numero_demonstrativo ?? null,

      caixa: String(item.caixa ?? item.tipo_caixa ?? "SHARE").toUpperCase(),

      grupoCategoria: String(item.grupoCategoria ?? item.grupo_categoria ?? ""),

      categoriaExibicao: item.categoriaExibicao ?? (item as LancamentoBalancoBruto & { categoriaExibicao?: string | null }).categoriaExibicao ?? null,

      tipo: item.tipo ?? item.origem_rateio ?? null,

      pagoPor: String(item.pagoPor ?? item.pago_por ?? ""),

      baixaDireta: flagFinanceira(item.baixaDireta ?? item.baixa_direta),

      baixaShare: flagFinanceira(item.baixaShare ?? item.baixa_share),

      pagoDiretamente: flagFinanceira(item.pagoDiretamente ?? item.pago_diretamente),

      reembolsavel: flagFinanceira(item.reembolsavel),

      reembolsoQuitado: flagFinanceira(item.reembolsoQuitado ?? item.reembolso_quitado),

      reembolsoShare: item.reembolsoShare ?? item.reembolso_share ?? null,

      reembolsosShare: Array.isArray(item.reembolsosShare)
        ? item.reembolsosShare
        : Array.isArray(item.reembolsos_share)
          ? item.reembolsos_share
          : [],

      naturezaBaixa: item.naturezaBaixa ?? item.natureza_baixa ?? null,

      temContaAReceber: item.temContaAReceber ?? item.tem_conta_areceber,

      contaReceberId: item.contaReceberId ?? item.conta_receber_id ?? null,

      rateios: (Array.isArray(item.rateios) ? item.rateios : Array.isArray(item.rateio_linhas) ? item.rateio_linhas : [])
        .map((rateio) => {
          const bruto = rateio as RateioBalancoBruto;
          return {
            ...bruto,
            id: bruto.id ? String(bruto.id) : undefined,
            cotistaId: bruto.cotistaId ?? bruto.cotista_id ?? null,
            cotista: String(bruto.cotista ?? bruto.cotista_nome ?? bruto.cotista_id ?? "Cotista não informado"),
            percentual: Number(bruto.percentual ?? bruto.percentual_uso ?? bruto.percentual_sociedade ?? 0),
            percentualSociedade: bruto.percentualSociedade ?? (bruto.percentual_sociedade == null ? null : Number(bruto.percentual_sociedade)),
            valorCentavos: Number(bruto.valorCentavos ?? bruto.valor_rateado_centavos ?? 0),
            valorPagoRealCentavos: bruto.valorPagoRealCentavos ?? (bruto.valor_pago_real_centavos == null ? undefined : Number(bruto.valor_pago_real_centavos)),
            dataVencimento: bruto.dataVencimento ?? bruto.data_vencimento ?? null,
            dataPagamento: bruto.dataPagamento ?? bruto.data_pagamento ?? null,
            pagoPor: bruto.pagoPor ?? bruto.pago_por ?? bruto.pago_por_cotista_id ?? bruto.pago_por_socio_id ?? null,
            pagoDiretamente: flagFinanceira(bruto.pagoDiretamente ?? bruto.pago_diretamente),
            status: String(bruto.status ?? "EM_ABERTO").toUpperCase(),
          };
        }),

    })) : [],

    movimentos_holding: Array.isArray(payload?.movimentos_holding) ? payload.movimentos_holding : [],

    saldos: Array.isArray(payload?.saldos) ? payload.saldos : [],

    matrizCompensacao: payload?.matrizCompensacao && typeof payload.matrizCompensacao === "object" ? payload.matrizCompensacao : {},

    holdings: Array.isArray(payload?.holdings) ? payload.holdings.map((holding) => ({ ...holding, saldoContaCentavos: Number(holding.saldoContaCentavos ?? 0), socios: Array.isArray(holding.socios) ? holding.socios : [] })) : [],

  };

}

function normalizarMediasCotista(medias: Partial<MediasCotista> | null | undefined): MediasCotista {

  return {

    horas_voadas: Number(medias?.horas_voadas ?? 0),

    total_voos: Number(medias?.total_voos ?? 0),

    total_pousos: Number(medias?.total_pousos ?? 0),

    custo_por_hora_centavos: Number(medias?.custo_por_hora_centavos ?? 0),

    dia_mais_utilizado: medias?.dia_mais_utilizado ? String(medias.dia_mais_utilizado) : null,

    media_mensal_horas: Number(medias?.media_mensal_horas ?? 0),

    custo_medio_por_voo_centavos: Number(medias?.custo_medio_por_voo_centavos ?? 0),

  };

}

export async function buscarOpcoesLancamento() {

  return normalizarOpcoesLancamento(await financeiroRequest<Partial<OpcoesLancamento>>("/api/financeiro/lancamentos/opcoes"));

}

export async function buscarBalancoEconomico(inicio?: string, fim?: string) {

  const parametros = new URLSearchParams();

  if (inicio) parametros.set("inicio", inicio);

  if (fim) parametros.set("fim", fim);

  const sufixo = parametros.toString() ? `?${parametros.toString()}` : "";

  return normalizarBalanco(await financeiroRequest<Partial<BalancoEconomico>>(`/api/financeiro/balanco${sufixo}`));

}

export type VooEmprestimo = {

  id: string;

  numero_voo: string | null;

  data: string | null;

  trecho: string | null;

  local: string | null;

  local_icao: string | null;

  litros: number | null;

  valor_total: number | null;

  status: string | null;

  numero_comanda: string | null;

  numero_nf: string | null;

  aeronave_id: string;

  matricula_registro: string | null;

  fabricante: string | null;

  modelo: string | null;

};

export type CustoVooEmprestimo = { id:string; competencia:string; data_vencimento:string|null; data_pagamento:string|null; valor_centavos:number; status:string; descricao:string; numero_recibo:string|null; numero_doc:string|null; url_recibo:string|null; tomador_nome:string|null; data_voo_inicio:string|null; data_voo_fim:string|null; trecho:string|null };
export type EmprestimoAeronave = {
  id: string;
  numero_voo: string | null;
  data: string | null;
  trecho: string | null;
  local: string | null;
  local_icao: string | null;
  litros: number | null;
  valor_total: number | null;
  numero_comanda: string | null;
  numero_nf: string | null;
  aeronave_id: string;
  matricula_registro: string | null;
  lancamento_id: string | null;
  status_abastecimento: string | null;
  status_lancamento: string | null;
  status_reembolso: string | null;
  tomador_nome: string | null;
  emprestador_nome: string | null;
  emprestador_cliente_id: string | null;
  emprestador_socio_id: string | null;
  tomador_cliente_id?: string | null;
  tomador_socio_id?: string | null;
};

export async function buscarVoosEmprestimos(cotistaId: string, tipo: "cliente" | "socio", aeronaveAtualId?: string, inicio?: string, fim?: string, meses?: string[]) {

  const query = paraQueryString({ cotista_id: cotistaId, tipo, excluir_aeronave_id: aeronaveAtualId, inicio, fim, meses: meses ? (meses.length ? meses.join(",") : "__nenhum__") : undefined });

  const payload = await financeiroRequest<{ voos_emprestimos?: VooEmprestimo[] }>(`/api/financeiro/cotista/voos-emprestimos${query}`);

  return Array.isArray(payload.voos_emprestimos) ? payload.voos_emprestimos : [];

}

export async function buscarDashboardCotista(inicio?: string, fim?: string, aeronaveId?: string, cotistaId?: string, meses?: string[]) {

  const parametros = new URLSearchParams();

  if (inicio) parametros.set("inicio", inicio);

  if (fim) parametros.set("fim", fim);

  if (aeronaveId) parametros.set("aeronave_id", aeronaveId);

  if (cotistaId) parametros.set("cotista_id", cotistaId);

  if (meses) parametros.set("meses", meses.length ? meses.join(",") : "__nenhum__");

  const sufixo = parametros.toString() ? `?${parametros.toString()}` : "";

  const payload = await financeiroRequest<Partial<DashboardCotista>>(`/api/financeiro/cotista/dashboard${sufixo}`);

  return {

    ...normalizarBalanco(payload),
    // A normalização legada seleciona os campos; preserve as extensões do balanço.
    balanco_fontes: payload.balanco_fontes ?? null,
    balanco_detalhado_erro: payload.balanco_detalhado_erro ?? null,
    balanco_operacional: payload.balanco_operacional ?? null,
    balanco_escopo: payload.balanco_escopo,
    emprestimos_aeronave: Array.isArray(payload.emprestimos_aeronave) ? payload.emprestimos_aeronave : [],
    custos_voos_emprestimo: Array.isArray(payload.custos_voos_emprestimo) ? payload.custos_voos_emprestimo : [],

    medias: normalizarMediasCotista(payload.medias),

    medias_mensais: Array.isArray(payload.medias_mensais)

      ? payload.medias_mensais.map((item) => ({ mes: String(item.mes ?? ''), ...normalizarMediasCotista(item) })).filter((item) => /^\d{4}-\d{2}$/.test(item.mes))

      : [],

    resumo: {

      entradas: Number(payload.resumo?.entradas ?? 0),

      saidas: Number(payload.resumo?.saidas ?? 0),

      saldo: Number(payload.resumo?.saldo ?? 0),

      custo_rateado: Number(payload.resumo?.custo_rateado ?? 0),

      pendentes: Number(payload.resumo?.pendentes ?? 0),

      media_mensal: Number(payload.resumo?.media_mensal ?? 0),

      media_lancamento: Number(payload.resumo?.media_lancamento ?? 0),

    },

    fechamento_mensal: Array.isArray(payload.fechamento_mensal) ? payload.fechamento_mensal : [],

    ranking_gastos: Array.isArray(payload.ranking_gastos) ? payload.ranking_gastos : [],

    ranking_cotistas: Array.isArray(payload.ranking_cotistas) ? payload.ranking_cotistas : [],

  } as DashboardCotista;

}

export async function buscarLancamentosEconomicos(inicio?: string, fim?: string) {

  const parametros = new URLSearchParams();

  if (inicio) parametros.set("inicio", inicio);

  if (fim) parametros.set("fim", fim);

  const sufixo = parametros.toString() ? `?${parametros.toString()}` : "";

  const resposta = await financeiroRequest<{ lancamentos?: LancamentoEconomico[] }>(`/api/financeiro/lancamentos${sufixo}`);

  return { lancamentos: Array.isArray(resposta?.lancamentos) ? resposta.lancamentos : [] };

}

export async function criarLancamentoEconomico(dados: CriarLancamentoEconomicoInput) {
  const endpoint = dados.fluxo === "ENTRADA" ? "receita" : "despesa";
  return financeiroRequest<{ id: string }>(`/api/financeiro/lancamentos/${endpoint}`, {
    method: "POST",
    body: JSON.stringify(dados),
  });
}

export function parseValorReais(valor: string): number {

  return parseReaisToCentavos(valor);

}

export function formatarMoeda(valor: number | null | undefined) {

  return formatReais(valor);

}

export function formatarCentavos(valorCentavos: number | null | undefined) {

  return formatCentavos(valorCentavos);

}

export function formatarData(valor: string | null | undefined) {

  if (!valor) return "—";

  const data = valor.slice(0, 10).split("-");

  if (data.length !== 3) return valor;

  return `${data[2]}/${data[1]}/${data[0]}`;

}

export type DashboardShare = {

  live?: boolean;

  kpis: Array<{ label: string; value: string; delta: string; helper: string; tone?: string }>;

  cashFlow: Array<{ mes: string; entradas: number; saidas: number; saldo: number }>;

  categories: Array<{ name: string; value: number; fill: string }>;

  payables: unknown[];

  receivables: unknown[];

  reimbursements: unknown[];

  salaries: unknown[];

};

export type DashboardCotistaRequest = { periodo?: string; visao?: string; cotista?: string; aeronave?: string };

export function buscarDashboardShare(periodo?: string, aeronave?: string): Promise<DashboardShare> {

  const query = paraQueryString({ periodo, aeronave });

  return financeiroRequest<DashboardShare>(`/api/financeiro/share${query}`);

}

export async function buscarDashboardCotistaReal(filtros: DashboardCotistaRequest = {}) {

  const query = paraQueryString({ inicio: filtros.periodo?.match(/^\d{4}-\d{2}$/) ? `${filtros.periodo}-01` : undefined, aeronave_id: filtros.aeronave && filtros.aeronave !== "Todas as aeronaves" ? filtros.aeronave : undefined, cotista_id: filtros.cotista && filtros.cotista !== "Todos os cotistas" ? filtros.cotista : undefined });

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/cotista/dashboard${query}`);

}

export const getShareFinance = buscarDashboardShare;

export const getCotistaFinance = (periodo: string, visao: string, cotista: string, aeronave: string) => financeiroRequest<Record<string, unknown>>(`/api/financeiro/cotista${paraQueryString({ periodo, visao, cotista, aeronave })}`);

export async function editarLancamento(
  id: string,
  dados: Record<string, unknown>,
): Promise<Lancamento> {
  const payload: Record<string, unknown> = { ...dados };

  if ("data" in payload || "data_emissao" in payload || "dataEmissao" in payload) {
    const dataEmissao = textoPreenchido(
      payload.data_emissao ?? payload.dataEmissao ?? payload.data,
    );
    payload.data = dataEmissao;
    payload.data_emissao = dataEmissao;
  }

  if (
    "prazo" in payload ||
    "data_vencimento" in payload ||
    "dataVencimento" in payload ||
    "vencimento" in payload
  ) {
    const dataVencimento = textoPreenchido(
      payload.data_vencimento ?? payload.dataVencimento ?? payload.prazo ?? payload.vencimento,
    );
    payload.prazo = dataVencimento;
    payload.data_vencimento = dataVencimento;
    payload.vencimento = dataVencimento;
  }

  if ("data_pagamento" in payload || "dataPagamento" in payload) {
    payload.data_pagamento = textoPreenchido(payload.data_pagamento ?? payload.dataPagamento);
  }

  if (
    "valor_centavos" in payload ||
    "valorCentavos" in payload ||
    "valor_total" in payload ||
    "valor" in payload
  ) {
    const valor = payload.valor_centavos ?? payload.valorCentavos ?? payload.valor_total ?? payload.valor;
    if (typeof valor !== "number" && typeof valor !== "string") {
      throw new TypeError("O valor do lançamento deve ser numérico.");
    }
    const centavos = "valor_centavos" in payload || "valorCentavos" in payload
      ? Math.round(Number(valor))
      : parseReaisToCentavos(valor);
    payload.valor_centavos = centavos;
    payload.valorCentavos = centavos;
    payload.valor_total = centavos / 100;
    payload.valor = centavos / 100;
  }

  if ("categoriaId" in payload && !("categoria_id" in payload)) {
    payload.categoria_id = payload.categoriaId;
  }
  if ("fornecedorId" in payload && !("fornecedor_id" in payload)) {
    payload.fornecedor_id = payload.fornecedorId;
  }
  if ("numeroDoc" in payload && !("numero_doc" in payload)) {
    payload.numero_doc = payload.numeroDoc;
  }
  if ("categoriaClienteId" in payload && !("categoria_cliente_id" in payload)) {
    payload.categoria_cliente_id = payload.categoriaClienteId;
  }
  if ("contaBancariaId" in payload && !("conta_bancaria_id" in payload)) {
    payload.conta_bancaria_id = payload.contaBancariaId;
  }
  if ("formaPagamento" in payload && !("forma_pagamento" in payload)) {
    payload.forma_pagamento = payload.formaPagamento;
  }
  if ("comprovanteUrl" in payload && !("comprovante_url" in payload)) {
    payload.comprovante_url = payload.comprovanteUrl;
  }
  if ("pagoPor" in payload && !("pago_por" in payload)) {
    payload.pago_por = payload.pagoPor;
  }

  const resposta = await financeiroRequest<Record<string, unknown>>(
    `/api/financeiro/lancamentos/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );

  const bruto =
    resposta && typeof resposta === "object" && "lancamento" in resposta && resposta.lancamento
      ? resposta.lancamento
      : resposta;

  return normalizarLancamentoCaixa(registroApi(bruto));
}

export function darBaixaLancamento(id: string, dados: { dataPagamento?: string; valorPagoRealCentavos?: number; pagoPor?: string | null; contaBancariaId?: string | null; comprovanteUrl?: string | null } = {}) {

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/baixa`, {

    method: "POST",

    body: JSON.stringify({ data_pagamento: dados.dataPagamento, valor_pago_real_centavos: dados.valorPagoRealCentavos, pago_por: dados.pagoPor, conta_bancaria_id: dados.contaBancariaId, comprovante_url: dados.comprovanteUrl }),

  });

}

export type ResultadoExclusaoLancamentos = {
  excluidos: string[];
  caixaShare: string[];
  reembolsos: number;
  contasApagar: number;
  contasReceber: number;
  rateios: number;
  recebidosNaoEncontrados: string[];
};

/** Exclui definitivamente (cascata) os lançamentos e, se houver reembolso, a saída/entrada do Caixa Share. */
export function excluirLancamentosEmLote(ids: string[]) {
  return financeiroRequest<ResultadoExclusaoLancamentos>("/api/financeiro/lancamentos/exclusao-em-lote", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function excluirLancamento(id: string) {

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}`, { method: "DELETE" });

}

export function alterarStatusLancamento(id: string, status: "PAGO" | "RECEBIDO" | "CANCELADO") {

  return status === "CANCELADO" ? excluirLancamento(id) : darBaixaLancamento(id, { dataPagamento: new Date().toISOString().slice(0, 10) });

}

export function duplicarLancamento(id: string, dados: Record<string, unknown> = {}) {

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/duplicar`, { method: "POST", body: JSON.stringify(dados) });

}

export function agendarContaAPagar(id: string, dados: { observacoes?: string } = {}) {

  return financeiroRequest<Record<string, unknown>>(`/api/financeiro/contas-apagar/${encodeURIComponent(id)}/agendar`, { method: "POST", body: JSON.stringify(dados) });

}

export type NotificacaoDespesaShare = {
  id: string;
  valor_centavos: number;
  data_vencimento: string | null;
  lembrete_dias_antes: number | null;
  descricao: string | null;
  categoria_nome: string | null;
  lancamento_descricao: string | null;
  aeronave: string | null;
  socio_nome: string | null;
  beneficiario: string | null;
};

export function buscarNotificacoesDespesasShare() {
  return financeiroRequest<{ despesas: NotificacaoDespesaShare[] }>("/api/financeiro/notificacoes");
}

export function adiarNotificacaoDespesaShare(id: string) {
  return financeiroRequest<{ success: boolean; conta_pagar_id: string; lembrete_em: string }>(
    `/api/financeiro/notificacoes/${encodeURIComponent(id)}/lembrar`,
    { method: "POST" },
  );
}

export function agendarLembreteVencimentoDespesaShare(id: string, diasAntes: 1 | 2 | 3) {
  return financeiroRequest<{ success: boolean; conta_pagar_id: string; dias_antes: 1 | 2 | 3 }>(
    `/api/financeiro/notificacoes/${encodeURIComponent(id)}/lembrete-vencimento`,
    { method: "PATCH", body: JSON.stringify({ dias_antes: diasAntes }) },
  );
}

export function agendarDataPagamentoDespesaShare(id: string, dataVencimento: string) {
  return financeiroRequest<{ success: boolean; conta_pagar_id: string; data_vencimento: string }>(
    `/api/financeiro/notificacoes/${encodeURIComponent(id)}/agendar-pagamento`,
    { method: "PATCH", body: JSON.stringify({ data_vencimento: dataVencimento }) },
  );
}

export type AnexoCotistaEditavel = { url: string; nome: string; numero: string | null; compartilhado: boolean };
export type ContextoAnexosCotista = { anexos: AnexoCotistaEditavel[]; versao: string };

export function consultarAnexosCotista(id: string) {
  return financeiroRequest<ContextoAnexosCotista>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/anexos`);
}
export function salvarAnexosCotista(id: string, dados: {
  versao: string;
  alteracoes: Array<{ url: string; numero: string | null; excluir: boolean; novo_url?: string }>;
  novos: Array<{ url: string; nome: string; tipo: string; numero: string | null }>;
}) {
  return financeiroRequest<{ ok: boolean }>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/anexos`, {
    method: "PATCH", body: JSON.stringify(dados),
  });
}

const chavesAnexoLancamento = new WeakMap<File, Map<string, string>>();

export function anexarDocumentoLancamento(
  id: string,
  dados: { nome: string; url: string; tipo?: string; numero?: string },
  arquivo: File,
) {
  let chavesPorLancamento = chavesAnexoLancamento.get(arquivo);
  if (!chavesPorLancamento) {
    chavesPorLancamento = new Map();
    chavesAnexoLancamento.set(arquivo, chavesPorLancamento);
  }
  const idempotencyKey = chavesPorLancamento.get(id) ?? crypto.randomUUID();
  chavesPorLancamento.set(id, idempotencyKey);

  return financeiroRequest<Record<string, unknown>>(
    `/api/financeiro/lancamentos/${encodeURIComponent(id)}/anexos`,
    {
      method: "POST",
      body: JSON.stringify({ ...dados, idempotency_key: idempotencyKey }),
    },
  );
}

export function gerarReembolso(dados: Record<string, unknown>) {

  return financeiroRequest<Record<string, unknown>>("/api/financeiro/reembolsos", { method: "POST", body: JSON.stringify(dados) });

}

export type ResumoSalarios = { disponivel: boolean; folha: Record<string, unknown> | null; itens: Array<Record<string, unknown>>; resumo: { folha_mes: number; salarios_pagos: number; salarios_pendentes: number; beneficios: number; encargos: number; impostos: number; total_folha: number } };

export function buscarResumoSalarios() { return financeiroRequest<ResumoSalarios>("/api/financeiro/salarios/resumo"); }




export async function buscarVinculosReembolso(): Promise<ReembolsoVinculado[]> {
  const resposta = await financeiroRequest<{ reembolsos: ReembolsoVinculado[] }>("/api/financeiro/reembolsos/vinculos");
  return resposta.reembolsos ?? [];
}

export type PreviaConciliacaoBaixaDireta = {
  token: string; totalCentavos: number; historicoCentavos: number; pagadorId: string; dataPagamento: string;
  parcelas: Array<{id:string;cotistaId:string;valorCentavos:number;pagoRegistradoCentavos:number;historicoCentavos:number;pagadorId:string;dataPagamento:string}>;
};
export function consultarConciliacaoBaixaDireta(id: string) {
  return financeiroRequest<PreviaConciliacaoBaixaDireta>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/conciliar-baixa-direta`);
}
export function confirmarConciliacaoBaixaDireta(id: string, previa: PreviaConciliacaoBaixaDireta, motivo: string) {
  return financeiroRequest<{ok:boolean}>(`/api/financeiro/lancamentos/${encodeURIComponent(id)}/conciliar-baixa-direta`, {
    method: "POST", body: JSON.stringify({token:previa.token, confirmado:true, motivo, valor_pago_centavos:previa.totalCentavos, pagador_id:previa.pagadorId}),
  });
}

/** Grava o "Pago por" de uma despesa ainda sem baixa; null volta a cada um pagar a sua parte. */
export function definirResponsavelConta(aeronaveId: string, rateioIds: string[], responsavelId: string | null) {
  return financeiroRequest<{ success: boolean; atualizados: number }>("/api/financeiro/cotista/balanco-responsavel", {
    method: "POST",
    body: JSON.stringify({ aeronave_id: aeronaveId, rateio_ids: rateioIds, responsavel_conta_id: responsavelId }),
  });
}


export async function buscarRelatorioGeralCotista(aeronaveId: string, ano: number): Promise<RelatorioGeralCotista> {
  const query = paraQueryString({ aeronave_id: aeronaveId, ano: String(ano) });
  const payload = await financeiroRequest<Partial<RelatorioGeralCotista>>(`/api/financeiro/cotista/relatorio-geral${query}`);
  const operacional = payload.total?.operacional;
  const medias = payload.medias;
  return {
    ano: Number(payload.ano ?? ano),
    n_cotas: Number(payload.n_cotas ?? 0),
    meses_ativos: Number(payload.meses_ativos ?? 0),
    total: {
      total: Number(payload.total?.total ?? 0),
      operacional: {
        abastecido_l: Number(operacional?.abastecido_l ?? 0),
        distancia_nm: Number(operacional?.distancia_nm ?? 0),
        pousos: Number(operacional?.pousos ?? 0),
        h_voo: Number(operacional?.h_voo ?? 0),
        h_ttl: Number(operacional?.h_ttl ?? 0),
        dias_voo: Number(operacional?.dias_voo ?? 0),
      },
    },
    medias: {
      custo_hora_centavos: Number(medias?.custo_hora_centavos ?? 0),
      custo_km_centavos: Number(medias?.custo_km_centavos ?? 0),
      litros_por_hora: Number(medias?.litros_por_hora ?? 0),
      litros_por_nm: Number(medias?.litros_por_nm ?? 0),
      valor_litro_centavos: Number(medias?.valor_litro_centavos ?? 0),
      velocidade_kt: Number(medias?.velocidade_kt ?? 0),
      horas_por_ciclo: Number(medias?.horas_por_ciclo ?? 0),
      diarias_por_hora: Number(medias?.diarias_por_hora ?? 0),
      custo_dia_centavos: Number(medias?.custo_dia_centavos ?? 0),
      indice: Number(medias?.indice ?? 0),
    },
  };
}
