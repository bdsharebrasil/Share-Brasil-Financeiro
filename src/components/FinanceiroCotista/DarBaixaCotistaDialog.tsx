import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { TransientNotice } from "@/components/ui/transient-notice";
import { BaixaStepperCard, type FlipBaixaForm, type FlipCotista, type FlipPagador } from "@/components/financeiro-design/BaixaStepperCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import "@/components/financeiro-design/baixa-dialog.css";
import {
  avisarAtualizacaoFinanceiro,
  buscarContextoBaixa,
  confirmarBaixasCotistas,
  type ContextoBaixa,
  type PagamentoConciliado,
  type RateioBaixa,
  type TabelaBaixaFechamento,
} from "@/lib/baixa-conciliada-api";
import { buscarAeronavesShare, enviarAnexoEnvioPagamento, type AeronaveShare, type CotistaAeronave } from "@/lib/colaborador-api";
import { UserFacingError, userFacingMessage } from "@/lib/errors";
import type { VarianteBaixa } from "@/lib/regras-baixa";
import {
  buscarOpcoesLancamento,
  darBaixaFinanceiroShare,
  editarLancamento,
  consultarAnexosCotista,
  salvarAnexosCotista,
  type ContextoAnexosCotista,
  type BaixaFornecedorShare,
  type DocumentoVinculado,
  type LancamentoEconomico,
  type OpcoesLancamento,
} from "@/lib/financeiro-share-api";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

interface Props {
  lancamento: LancamentoEconomico | null;
  onFechar: () => void;
  onConcluido?: () => Promise<void>;
  fechamento?: { tabela: TabelaBaixaFechamento; cotistas: CotistaAeronave[]; cotistaId?: string };
  permiteBaixaShare?: boolean;
}

type AnexoDespesa = DocumentoVinculado & { responsaveis?: string[] };

const QUITADOS = new Set(["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO", "RECEBIDO", "CONFIRMADO", "LIQUIDADO", "CANCELADO", "ESTORNO"]);
const ACEITES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const COTISTAS_VAZIOS: CotistaAeronave[] = [];
const HOJE = () => {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
};
const valorEmAberto = (rateio: RateioBaixa) =>
  Math.max(0, Number(rateio.valor_rateado_centavos) - Number(rateio.valor_pago_real_centavos || 0));
const rateioPendente = (rateio: RateioBaixa) =>
  valorEmAberto(rateio) > 0 && !QUITADOS.has(String(rateio.status).toUpperCase());
const flagFinanceira = (valor: unknown) =>
  valor === true || valor === 1 || valor === "1" || String(valor ?? "").trim().toUpperCase() === "TRUE";
const dataValida = (data: string) => {
  const date = new Date(`${data}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === data;
};

function extrairAnexos(lancamento: LancamentoEconomico | null, cotistas: CotistaAeronave[]): AnexoDespesa[] {
  if (!lancamento) return [];
  const mapa = new Map<string, AnexoDespesa>();
  const extra = lancamento as LancamentoEconomico & {
    documentoUrl?: string | null;
    nfUrl?: string | null;
    boletoUrl?: string | null;
    anexos?: DocumentoVinculado[];
  };
  const adicionar = (documento: DocumentoVinculado, responsavel?: string) => {
    const url = String(documento.url || "").trim();
    if (!url) return;
    const anterior = mapa.get(url);
    mapa.set(url, {
      ...anterior,
      ...documento,
      url,
      nome: documento.nome || anterior?.nome || "Anexo",
      numero: documento.numero?.trim() || anterior?.numero || null,
      tipo: documento.tipo || anterior?.tipo || null,
      responsaveis: [...new Set([...(anterior?.responsaveis || []), ...(responsavel ? [responsavel] : [])])],
    });
  };

  const documentos = [
    { nome: "Documento", tipo: "documento", url: lancamento.urlDoc || extra.documentoUrl, numero: lancamento.numeroDoc },
    { nome: "Nota fiscal", tipo: "nota_fiscal", url: lancamento.urlNf || extra.nfUrl, numero: lancamento.numeroNf },
    { nome: "Recibo", tipo: "recibo", url: lancamento.urlRecibo, numero: lancamento.numeroRecibo },
    { nome: "Demonstrativo", tipo: "demonstrativo", url: lancamento.urlDemonstrativo, numero: lancamento.numeroDemonstrativo },
    { nome: "Boleto", tipo: "boleto", url: lancamento.urlBoleto || extra.boletoUrl, numero: lancamento.numeroBoleto },
  ];
  documentos.forEach((documento) => {
    if (documento.url) adicionar({ ...documento, url: documento.url });
  });
  (lancamento.documentos || []).forEach((documento) => adicionar(documento));
  (extra.anexos || []).forEach((documento) => adicionar(documento));
  (lancamento.rateios || []).forEach((rateio) => {
    const cotista = cotistas.find((item) =>
      [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids || [])].includes(rateio.cotistaId || ""),
    );
    (rateio.documentos || []).forEach((documento) => adicionar(documento, cotista?.nome || rateio.cotista));
  });
  return [...mapa.values()];
}

function taxaDeParticipacao(cotistas: CotistaAeronave[], contexto: ContextoBaixa | null, id: string) {
  const item = cotistas.find((cotista) =>
    [cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids || [])].includes(id),
  );
  if (item) return item;
  const rateio = contexto?.rateios.find((linha) => linha.cotista_id === id || linha.socio_id === id);
  return rateio ? cotistas.find((cotista) => cotista.nome === rateio.cotista_nome) : undefined;
}

export function DarBaixaCotistaDialog({
  lancamento,
  onFechar,
  onConcluido,
  fechamento,
  permiteBaixaShare = false,
}: Props) {
  const [contexto, setContexto] = useState<ContextoBaixa | null>(null);
  const [opcoes, setOpcoes] = useState<OpcoesLancamento | null>(null);
  const [aeronaves, setAeronaves] = useState<AeronaveShare[]>([]);
  const [erroAeronaves, setErroAeronaves] = useState("");
  const [contextoAnexos, setContextoAnexos] = useState<ContextoAnexosCotista | null>(null);
  const [erroAnexos, setErroAnexos] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [uploadAtivo, setUploadAtivo] = useState(false);
  const sessao = useRef(0);
  const trava = useRef(false);
  const tentativas = useRef<Record<string, { chave: string; snapshot: string }>>({});
  const lancamentoId = lancamento?.id;
  const tabela = fechamento?.tabela;
  const cotistas = fechamento?.cotistas ?? COTISTAS_VAZIOS;

  useEffect(() => {
    const versao = ++sessao.current;
    if (!lancamentoId) return;
    setContexto(null);
    setOpcoes(null);
    setAeronaves([]);
    setErroAeronaves("");
    setContextoAnexos(null);
    setErroAnexos("");
    setErro("");
    setCarregando(true);
    tentativas.current = {};
    const carregarAnexos = tabela
      ? Promise.resolve(null)
      : consultarAnexosCotista(lancamentoId).catch((error) => {
          if (sessao.current === versao) {
            setErroAnexos(userFacingMessage(error, "Não foi possível carregar os anexos para edição."));
          }
          return null;
        });
    const carregarAeronaves = Promise.allSettled([
      buscarAeronavesShare("ativa"),
      buscarAeronavesShare("inativa"),
    ]).then((resultados) => {
      const falha = resultados.find((resultado) => resultado.status === "rejected");
      if (falha?.status === "rejected" && sessao.current === versao) {
        setErroAeronaves(userFacingMessage(falha.reason, "Não foi possível carregar a matrícula da aeronave."));
      }
      return resultados.flatMap((resultado) => resultado.status === "fulfilled" ? resultado.value.aeronaves : []);
    });
    Promise.all([buscarContextoBaixa(lancamentoId, tabela), buscarOpcoesLancamento(), carregarAnexos, carregarAeronaves])
      .then(([ctx, opts, anexosCtx, aeronavesCarregadas]) => {
        if (sessao.current !== versao) return;
        setContexto(ctx);
        setOpcoes(opts);
        setAeronaves(aeronavesCarregadas);
        setContextoAnexos(anexosCtx);
      })
      .catch((error) => {
        if (sessao.current === versao) setErro(userFacingMessage(error, "Falha ao carregar os dados da despesa."));
      })
      .finally(() => {
        if (sessao.current === versao) setCarregando(false);
      });
    return () => {
      sessao.current = versao + 1;
    };
  }, [lancamentoId, tabela]);

  const participantes = useMemo(() => {
    if (cotistas.length) {
      const aeronaveId = contexto?.lancamento.aeronave_id;
      return cotistas.filter((cotista) => !aeronaveId || cotista.aeronave_id === aeronaveId);
    }
    return (opcoes?.cotistas || [])
      .filter((cotista) => !contexto?.lancamento.aeronave_id || !cotista.aeronave_id || cotista.aeronave_id === contexto.lancamento.aeronave_id)
      .map((cotista) => ({
      ...cotista,
      aeronave_id: cotista.aeronave_id || contexto?.lancamento.aeronave_id || "",
      cliente_id: null,
      socio_id: null,
      cotista_ids: [],
      holding_id: null,
      eh_holding: 0,
      percentual_sociedade: cotista.percentual_sociedade || 0,
      }));
  }, [cotistas, opcoes, contexto]);

  const valorTotalInicial = lancamento?.valorTotalCentavos ?? lancamento?.valorCentavos ?? 0;
  const anexos = useMemo(() => {
    const lista = extrairAnexos(lancamento, participantes);
    for (const anexo of contextoAnexos?.anexos || []) {
      const atual = lista.find((item) => item.url === anexo.url);
      if (atual) {
        atual.nome = anexo.nome || atual.nome;
        atual.numero = anexo.numero || atual.numero;
      } else {
        lista.push({ ...anexo });
      }
    }
    return lista;
  }, [lancamento, participantes, contextoAnexos]);
  const anexosEditaveis = Boolean(contextoAnexos) &&
    anexos.every((anexo) => contextoAnexos?.anexos.some((original) => original.url === anexo.url));
  const cotistasDisponiveis = useMemo(
    () => participantes.map((cotista) => ({ id: cotista.id, nome: cotista.nome, socioId: cotista.socio_id })),
    [participantes],
  );
  const pagadoresDisponiveis = useMemo<FlipPagador[]>(() => {
    const pagadores: FlipPagador[] = [
      ...participantes.map((cotista) => ({ id: cotista.id, nome: cotista.nome, tipo: "COTISTA" as const })),
      ...(opcoes?.holdings || []).map((holding) => ({ id: holding.id, nome: holding.nome, tipo: "HOLDING" as const })),
    ];
    const baixaDiretaCliente = contexto?.natureza === "PAGAMENTO_DIRETO" && lancamento?.caixa?.toUpperCase() === "CLIENTE";
    const despesaReembolsavel =
      flagFinanceira(lancamento?.reembolsavel)
      || String(lancamento?.grupoCategoria || "").toUpperCase().includes("REEMBOLS");
    if (permiteBaixaShare && (baixaDiretaCliente || despesaReembolsavel)) {
      // Pagador sintético: encaminha a baixa ao fluxo atômico de reembolso Share.
      pagadores.push({ id: "SHARE", nome: "Share Brasil", tipo: "SHARE" });
    }
    return pagadores;
  }, [participantes, opcoes, contexto?.natureza, lancamento?.caixa, lancamento?.reembolsavel, lancamento?.grupoCategoria, permiteBaixaShare]);
  const contas = (opcoes?.contas_bancarias || []).filter((conta) => conta.ativo !== false && conta.ativo !== 0);
  const contasShare = contas.filter((conta) => conta.tipo_caixa?.toUpperCase() === "SHARE");

  const rateiosDoCard = useMemo<FlipCotista[]>(() => {
    const total = valorTotalInicial;
    if (contexto?.rateios.length) {
      const programacao = contexto.programacao_pagamento;
      const pagadorProgramadoId = programacao?.pagador_cotista_id || null;
      const deveAplicarProgramacao =
        Boolean(pagadorProgramadoId) &&
        (programacao?.pagamento_unico === true ||
          (programacao?.rateio_linhas?.length || 0) > 1 ||
          contexto.rateios.length > 1);
      const existentes = contexto.rateios.map((rateio) => {
        const cotista = taxaDeParticipacao(participantes, contexto, rateio.cotista_id || rateio.socio_id || "");
        const extra = rateio as RateioBaixa & { pago_por?: string | null; pagador_cotista_id?: string | null };
        const valorCentavos = Number(rateio.valor_rateado_centavos || 0);
        const pagamento = contexto.pagamentos?.find((item) => item.rateio_id === rateio.id);
        const pendente = rateioPendente(rateio);
        // Pagamento já confirmado tem prioridade. Na falta dele, a programação
        // do envio apenas pré-preenche o pagador; o usuário pode ajustar.
        const pagoPorId =
          pagamento?.pagador_cotista_id || pagamento?.pagador_holding_id ||
          extra.pagador_cotista_id || extra.pago_por ||
          (deveAplicarProgramacao ? pagadorProgramadoId : null) ||
          rateio.cotista_id || rateio.socio_id || "";
        const cotistaPagador = participantes.find((item) =>
          [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids || [])].includes(pagoPorId),
        );
        const pagador = pagadoresDisponiveis.find((item) => item.id === pagoPorId) ||
          pagadoresDisponiveis.find((item) => item.tipo === "COTISTA" && item.id === cotistaPagador?.id);
        return {
          id: rateio.id,
          nome: cotista?.nome || rateio.cotista_nome || "Cotista não identificado",
          cotistaId: cotista?.id || rateio.cotista_id || null,
          socioId: rateio.socio_id || cotista?.socio_id || null,
          percentual: total > 0 ? (valorCentavos * 100) / total : 0,
          valorCentavos,
          registradoPor: rateio.registrado_por || null,
          pagoPor: pagador?.nome || extra.pago_por || "",
          pagoPorId: pagador?.id || pagoPorId,
          tipoPagador: pagador?.tipo || ("COTISTA" as const),
          dataPagamento: pendente ? HOJE() : pagamento?.data_pagamento || rateio.data_pagamento || HOJE(),
          dataInformadaCotista: Boolean(rateio.data_pagamento),
          valorPagoRealCentavos: Number(rateio.valor_pago_real_centavos || 0),
          comprovanteUrl: pendente ? null : pagamento?.comprovante_url || null,
          pagarAgora: pendente,
          saldoPendente: pendente,
        };
      });
      const vinculados = new Set(existentes.flatMap((rateio) => [rateio.cotistaId, rateio.socioId].filter(Boolean)));
      return [
        ...existentes,
        ...participantes
          .filter((cotista) =>
            ![cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids || [])].some((id) => id && vinculados.has(id)),
          )
          .map((cotista) => ({
            id: `novo-${cotista.id}`,
            nome: cotista.nome,
            cotistaId: cotista.id,
            socioId: cotista.socio_id,
            percentual: 0,
            valorCentavos: 0,
            pagoPor: cotista.nome,
            pagoPorId: cotista.id,
            tipoPagador: "COTISTA" as const,
            dataPagamento: HOJE(),
            pagarAgora: true,
            saldoPendente: true,
          })),
      ];
    }
    if (lancamento?.rateios?.length) {
      const existentes = lancamento.rateios.map((rateio, index) => {
        const cotista = taxaDeParticipacao(participantes, contexto, rateio.cotistaId || "");
        return {
          id: rateio.id || `novo-${cotista?.id || index}`,
          nome: cotista?.nome || rateio.cotista,
          cotistaId: cotista?.id || rateio.cotistaId || null,
          socioId: cotista?.socio_id || null,
          percentual: Number(rateio.percentual || 0),
          valorCentavos: Number(rateio.valorCentavos || 0),
          pagoPor: rateio.pagoPor || cotista?.nome || "",
          pagoPorId: rateio.cotistaId || cotista?.id || null,
          tipoPagador: "COTISTA" as const,
          dataPagamento: rateio.dataPagamento || HOJE(),
          dataInformadaCotista: Boolean(rateio.dataPagamento),
          valorPagoRealCentavos: Number((rateio as { valorPagoRealCentavos?: number }).valorPagoRealCentavos || 0),
          pagarAgora: !rateio.status || !QUITADOS.has(String(rateio.status).toUpperCase()),
          saldoPendente: !rateio.status || !QUITADOS.has(String(rateio.status).toUpperCase()),
        };
      });
      const vinculados = new Set(existentes.flatMap((rateio) => [rateio.cotistaId, rateio.socioId].filter(Boolean)));
      return [
        ...existentes,
        ...participantes
          .filter((cotista) =>
            ![cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids || [])].some((id) => id && vinculados.has(id)),
          )
          .map((cotista) => ({
            id: `novo-${cotista.id}`,
            nome: cotista.nome,
            cotistaId: cotista.id,
            socioId: cotista.socio_id,
            percentual: 0,
            valorCentavos: 0,
            pagoPor: cotista.nome,
            pagoPorId: cotista.id,
            tipoPagador: "COTISTA" as const,
            dataPagamento: HOJE(),
            pagarAgora: true,
            saldoPendente: true,
          })),
      ];
    }
    return participantes.map((cotista) => ({
      id: `novo-${cotista.id}`,
      nome: cotista.nome,
      cotistaId: cotista.id,
      socioId: cotista.socio_id,
      percentual: 0,
      valorCentavos: 0,
      pagoPor: cotista.nome,
      pagoPorId: cotista.id,
      tipoPagador: "COTISTA",
      dataPagamento: HOJE(),
      pagarAgora: true,
      saldoPendente: true,
    }));
  }, [contexto, lancamento, participantes, pagadoresDisponiveis, valorTotalInicial]);

  async function anexarComprovante(rateioId: string, arquivo: File) {
    if (arquivo.size > 20 * 1024 * 1024 || !ACEITES.includes(arquivo.type)) {
      setErro("Use PDF, JPG, PNG ou WebP de até 20 MB.");
      return undefined;
    }
    setErro("");
    setUploadAtivo(true);
    try {
      const resultado = await enviarAnexoEnvioPagamento(
        arquivo,
        `baixa-cotista-${lancamentoId}-${rateioId}-${crypto.randomUUID()}`,
      );
      return resultado.url;
    } catch (error) {
      setErro(userFacingMessage(error, "Falha ao enviar o comprovante."));
      return undefined;
    } finally {
      setUploadAtivo(false);
    }
  }

  async function salvarBaixa(dados: FlipBaixaForm) {
    if (!lancamentoId || !contexto || trava.current) return;
    trava.current = true;
    setEnviando(true);
    setErro("");
    let pagamentosSalvos = 0;
    try {
      const total = dados.valorEfetivoBaixaCentavos;
      if (!Number.isSafeInteger(total) || total <= 0) throw new UserFacingError("Informe um valor total válido.");
      if (!dados.descricao.trim()) throw new UserFacingError("Informe a descrição da despesa.");
      if (dados.dataEmissao && !dataValida(dados.dataEmissao)) throw new UserFacingError("Informe uma data de emissão válida.");
      if (dados.dataVencimento && !dataValida(dados.dataVencimento)) throw new UserFacingError("Informe uma data de vencimento válida.");
      if (!dados.rateios.length || dados.rateios.some((rateio) => !rateio.cotistaId)) {
        throw new UserFacingError("Selecione o cotista de cada linha do rateio.");
      }
      const somaPercentuais = dados.rateios.reduce((soma, rateio) => soma + Number(rateio.percentual || 0), 0);
      // Tolerância de arredondamento: 33,33 + 33,33 + 33,33 = 99,99 deve passar.
      // A soma dos VALORES é a validação que fecha a conta (abaixo).
      if (Math.abs(somaPercentuais - 100) > 0.5) {
        throw new UserFacingError("A soma dos percentuais dos cotistas deve ser 100%.");
      }
      const somaValores = dados.rateios.reduce((soma, rateio) => soma + Number(rateio.valorCentavos || 0), 0);
      if (Math.abs(somaValores - total) > 50) {
        throw new UserFacingError("Os valores individuais do rateio devem corresponder ao valor total da despesa.");
      }
      // Ajusta a diferença de arredondamento (ex.: 15765+15765+15765=47295
      // para um total de 47300) na última linha, para a soma fechar exata.
      const diferencaArredondamento = total - somaValores;
      const rateiosAjustados = diferencaArredondamento !== 0 && dados.rateios.length
        ? dados.rateios.map((rateio, index) =>
            index === dados.rateios.length - 1
              ? { ...rateio, valorCentavos: Number(rateio.valorCentavos || 0) + diferencaArredondamento }
              : rateio,
          )
        : dados.rateios;
      const identificadores = dados.rateios.map((rateio) => rateio.cotistaId);
      if (new Set(identificadores).size !== identificadores.length) {
        throw new UserFacingError("O mesmo cotista não pode aparecer mais de uma vez no rateio.");
      }
      const linhasParaBaixa = rateiosAjustados.filter((rateio) => rateio.percentual > 0 && rateio.pagarAgora !== false);
      if (!linhasParaBaixa.length) throw new UserFacingError("Selecione ao menos uma parte para dar baixa.");
      // Pagamento único: um só cotista paga 100% da despesa rateada. As cotas
      // continuam no rateio, mas o desembolso é enviado em um único pagamento.
      const pagadorUnicoId = dados.pagamentoUnico ? dados.pagadorUnicoId || null : null;
      const pagadorUnicoTipo = dados.pagamentoUnico
        ? dados.pagadorUnicoTipo || "COTISTA"
        : null;
      const pagadorUnicoValido = Boolean(
        pagadorUnicoId &&
          pagadoresDisponiveis.some(
            (pagador) => pagador.id === pagadorUnicoId && pagador.tipo === pagadorUnicoTipo,
          ),
      );
      if (dados.pagamentoUnico && !pagadorUnicoValido) {
        throw new UserFacingError("Selecione o cotista que paga 100% desta despesa.");
      }
      const linhasEfetivas = dados.pagamentoUnico && pagadorUnicoId
        ? linhasParaBaixa.map((rateio) => ({
            ...rateio,
            tipoPagador: pagadorUnicoTipo || "COTISTA",
            pagoPorId: pagadorUnicoId,
            pagoPor:
              pagadoresDisponiveis.find(
                (pagador) => pagador.id === pagadorUnicoId && pagador.tipo === pagadorUnicoTipo,
              )?.nome || rateio.pagoPor,
          }))
        : linhasParaBaixa;
      for (const linha of linhasEfetivas) {
        if (!dataValida(linha.dataPagamento || "")) {
          throw new UserFacingError(`Informe uma data de pagamento válida para ${linha.nome}.`);
        }
        const tipoPagador = linha.tipoPagador || "COTISTA";
        const pagadorId = linha.pagoPorId || linha.cotistaId || "";
        if (tipoPagador !== "SHARE" && !pagadoresDisponiveis.some((pagador) => pagador.id === pagadorId && pagador.tipo === tipoPagador)) {
          throw new UserFacingError(`Selecione quem pagou a parte de ${linha.nome}.`);
        }
        if (tipoPagador === "SHARE" && !contasShare.some((conta) => conta.id === dados.contaBancariaId)) {
          throw new UserFacingError("Selecione a conta da Share usada no pagamento ao fornecedor.");
        }
        if (tipoPagador === "HOLDING" && !dados.contaBancariaId) {
          throw new UserFacingError("Selecione a conta bancária usada pela Holding.");
        }
        if (tipoPagador !== "SHARE" && contexto.natureza !== "PAGAMENTO_DIRETO" && !dados.contaBancariaId) {
          throw new UserFacingError("Selecione a conta bancária usada no pagamento.");
        }
      }

      const direcao = participantes.find((cotista) => cotista.id === dados.direcionadaParaId);
      const subcategorias = dados.subcategoria.split("/").map((subcategoria) => subcategoria.trim()).filter(Boolean);
      const anexosOriginais = contextoAnexos?.anexos || [];
      const alteracoesAnexos = anexosOriginais.flatMap((original) => {
        const atualizado = dados.anexos.find((anexo) => anexo.url === original.url);
        if (!atualizado) return [{ url: original.url, numero: original.numero, excluir: true }];
        const numero = atualizado.numero?.trim() || null;
        return numero !== original.numero ? [{ url: original.url, numero, excluir: false }] : [];
      });
      if (alteracoesAnexos.length && !anexosEditaveis) {
        throw new UserFacingError("Não foi possível validar os anexos para edição. Reabra a baixa antes de alterar os documentos.");
      }
      await editarLancamento(lancamentoId, {
        descricao: dados.descricao.trim(),
        data_emissao: dados.dataEmissao || null,
        data_vencimento: dados.dataVencimento || null,
        aeronave_matricula: dados.aeronaveMatricula.trim() || null,
        cotista_id: direcao?.id || null,
        socio_id: direcao?.socio_id || null,
        cotista_nome: dados.direcionadaPara.trim() || null,
        fornecedor_nome: dados.fornecedor.trim() || null,
        categoria_nome: dados.categoriaNome.trim() || null,
        subcategorias,
        subcategoria_1: subcategorias[0] || null,
        subcategoria_2: subcategorias[1] || null,
        subcategoria_3: subcategorias[2] || null,
        subcategoria_4: subcategorias[3] || null,
        periodicidade: dados.periodicidade || null,
        tipo_rateio: dados.tipoRateio || null,
        valor_centavos: total,
        rateios: rateiosAjustados.map((rateio) => ({
          ...(!rateio.id.startsWith("novo-") ? { id: rateio.id } : {}),
          cotista_id: rateio.cotistaId || undefined,
          socio_id: rateio.socioId || undefined,
          percentual: Number(rateio.percentual),
          valor_centavos: Number(rateio.valorCentavos),
          pago_por:
            dados.pagamentoUnico && pagadorUnicoId && Number(rateio.percentual) > 0
              ? pagadorUnicoId
              : rateio.pagoPorId || null,
        })),
      });
      avisarAtualizacaoFinanceiro();
      if (alteracoesAnexos.length && contextoAnexos) {
        await salvarAnexosCotista(lancamentoId, {
          versao: contextoAnexos.versao,
          alteracoes: alteracoesAnexos,
          novos: [],
        });
      }

      const contextoAtual = await buscarContextoBaixa(lancamentoId, tabela);
      const pagamentosDiretos: PagamentoConciliado[] = [];
      const pagamentosShare: Array<{ rateio: RateioBaixa; linha: FlipCotista; valor: number; chave: string }> = [];

      for (const linha of linhasEfetivas) {
        const rateioAtual = contextoAtual.rateios.find((rateio) =>
          rateio.id === linha.id ||
          rateio.cotista_id === linha.cotistaId ||
          (linha.socioId && rateio.socio_id === linha.socioId),
        );
        if (!rateioAtual) {
          throw new UserFacingError("O rateio não foi criado na despesa. Confira os cotistas e tente novamente.");
        }
        const valor = valorEmAberto(rateioAtual);
        if (valor <= 0) throw new UserFacingError(`Não há saldo em aberto para ${linha.nome}.`);
        if (!dataValida(linha.dataPagamento || "")) {
          throw new UserFacingError(`Informe uma data de pagamento válida para ${linha.nome}.`);
        }
        const tipoPagador = linha.tipoPagador || "COTISTA";
        const pagadorId = linha.pagoPorId || linha.cotistaId || "";
        if (tipoPagador !== "SHARE" && !pagadoresDisponiveis.some((pagador) => pagador.id === pagadorId && pagador.tipo === tipoPagador)) {
          throw new UserFacingError(`Selecione quem pagou a parte de ${linha.nome}.`);
        }
        const chave = tentativas.current[linha.id]?.chave || crypto.randomUUID();
        if (tipoPagador === "SHARE") {
          if (!contasShare.some((conta) => conta.id === dados.contaBancariaId)) {
            throw new UserFacingError("Selecione a conta da Share usada no pagamento ao fornecedor.");
          }
          const tentativaAnterior = tentativas.current[linha.id];
          const snapshot = JSON.stringify({
            rateio_id: rateioAtual.id,
            valor_centavos: valor,
            data_pagamento: linha.dataPagamento,
            conta_bancaria_id: dados.contaBancariaId,
            forma_pagamento: dados.formaPagamento,
            comprovante_url: linha.comprovanteUrl,
          });
          if (tentativaAnterior && tentativaAnterior.snapshot !== snapshot) {
            throw new UserFacingError("Reabra a baixa para conferir os dados antes de enviar uma nova tentativa.");
          }
          tentativas.current[linha.id] = { chave, snapshot };
          pagamentosShare.push({ rateio: rateioAtual, linha, valor, chave });
          continue;
        }
        if (tipoPagador === "HOLDING" && !dados.contaBancariaId) {
          throw new UserFacingError("Selecione a conta bancária usada pela Holding.");
        }
        if (!contextoAtual.natureza || (contextoAtual.natureza !== "PAGAMENTO_DIRETO" && !dados.contaBancariaId)) {
          throw new UserFacingError("Selecione a conta bancária usada no pagamento.");
        }
        const pagamento: PagamentoConciliado = {
          idempotency_key: chave,
          tipo_pagador: tipoPagador,
          ...(tipoPagador === "COTISTA" ? { pagador_cotista_id: pagadorId } : { pagador_holding_id: pagadorId }),
          valor_centavos: valor,
          data_pagamento: linha.dataPagamento || HOJE(),
          conta_bancaria_id: dados.contaBancariaId || null,
          forma_pagamento: dados.formaPagamento,
          comprovante_url: linha.comprovanteUrl || undefined,
          observacoes: dados.observacoes,
          rateios: [{ rateio_id: rateioAtual.id, valor_centavos: valor }],
        };
        const tentativaAnterior = tentativas.current[linha.id];
        const snapshot = JSON.stringify(pagamento);
        if (tentativaAnterior && tentativaAnterior.snapshot !== snapshot) {
          throw new UserFacingError("Reabra a baixa para conferir os dados antes de enviar uma nova tentativa.");
        }
        tentativas.current[linha.id] = { chave, snapshot };
        pagamentosDiretos.push(pagamento);
      }

      // Pagamento único: consolida as cotas do mesmo pagador em um só
      // pagamento (ex.: R$ 473,00), mantendo a distribuição por rateio.
      if (dados.pagamentoUnico && pagadorUnicoId && pagamentosDiretos.length > 1) {
        const agrupados = new Map<string, PagamentoConciliado>();
        for (const pagamento of pagamentosDiretos) {
          const chaveGrupo = `${pagamento.tipo_pagador}:${pagamento.pagador_cotista_id || pagamento.pagador_holding_id || ""}`;
          const atual = agrupados.get(chaveGrupo);
          if (!atual) {
            agrupados.set(chaveGrupo, { ...pagamento, rateios: [...pagamento.rateios] });
            continue;
          }
          atual.valor_centavos += pagamento.valor_centavos;
          atual.rateios = [...atual.rateios, ...pagamento.rateios];
          atual.comprovante_url = atual.comprovante_url || pagamento.comprovante_url;
        }
        pagamentosDiretos.splice(0, pagamentosDiretos.length, ...agrupados.values());
      }

      for (const item of pagamentosShare) {
        const pagamento: BaixaFornecedorShare = {
          idempotency_key: item.chave,
          rateio_id: item.rateio.id,
          valor_centavos: item.valor,
          data_pagamento: item.linha.dataPagamento || HOJE(),
          conta_bancaria_id: dados.contaBancariaId,
          forma_pagamento: dados.formaPagamento,
          comprovante_url: item.linha.comprovanteUrl || undefined,
          observacoes: dados.observacoes,
          status_reembolso: "PENDENTE",
        };
        const tentativa = tentativas.current[item.linha.id];
        if (tentativa && tentativa.snapshot !== JSON.stringify({
          rateio_id: pagamento.rateio_id,
          valor_centavos: pagamento.valor_centavos,
          data_pagamento: pagamento.data_pagamento,
          conta_bancaria_id: pagamento.conta_bancaria_id,
          forma_pagamento: pagamento.forma_pagamento,
          comprovante_url: pagamento.comprovante_url,
        })) {
          throw new UserFacingError("Reabra a baixa para conferir os dados antes de enviar uma nova tentativa.");
        }
        await darBaixaFinanceiroShare({ id: lancamentoId, fluxo: "despesa-cotista", dados: pagamento });
        pagamentosSalvos++;
      }
      if (pagamentosDiretos.length) {
        await confirmarBaixasCotistas(lancamentoId, pagamentosDiretos, tabela);
        pagamentosSalvos += pagamentosDiretos.length;
      }

      avisarAtualizacaoFinanceiro();
      await onConcluido?.();
      onFechar();
    } catch (error) {
      const mensagemErro = userFacingMessage(error, "Falha ao salvar os dados e registrar a baixa.");
      setErro(pagamentosSalvos
        ? `${mensagemErro} ${pagamentosSalvos} pagamento(s) já foi/foram registrado(s); feche e reabra a baixa antes de continuar.`
        : mensagemErro);
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  const todosQuitados = Boolean(contexto?.rateios.length) && contexto!.rateios.every((rateio) => !rateioPendente(rateio));
  const contaAeronaveMatricula = lancamento as (LancamentoEconomico & {
    aeronaveMatricula?: string | null;
    matricula_registro?: string | null;
  }) | null;
  const lancamentoDadosAdicionais = lancamento as (LancamentoEconomico & {
    cotistaId?: string | null;
    contaBancariaId?: string | null;
    grupo_categoria?: string | null;
  }) | null;
  const grupoDespesa = String(
    lancamento?.grupoCategoria
      || lancamentoDadosAdicionais?.grupo_categoria
      || contexto?.lancamento.grupo_categoria
      || contexto?.lancamento.grupoCategoria
      || "",
  ).trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const despesaReembolsavel = flagFinanceira(lancamento?.reembolsavel)
    || flagFinanceira(contexto?.lancamento.reembolsavel)
    || grupoDespesa.includes("REEMBOLS");
  const tipoCaixa = tabela === "rateio_hold" || lancamento?.caixa?.toUpperCase().includes("HOLD")
    ? "HOLDING"
    : contexto?.natureza === "RECEBIMENTO_SHARE" || despesaReembolsavel
      ? "REEMBOLSO_SHARE"
      : null;
  const variante: VarianteBaixa = tipoCaixa === "HOLDING"
    ? "HOLDING"
    : tipoCaixa === "REEMBOLSO_SHARE"
      ? "REEMBOLSO_SHARE"
      : "PAGAMENTO_DIRETO_COTISTA";
  const rateiosPositivos = rateiosDoCard.filter((rateio) => Number(rateio.percentual || 0) > 0);
  const rateioCotistaUnico = rateiosPositivos.length === 1 && Number(rateiosPositivos[0].percentual) >= 99.95
    ? rateiosPositivos[0]
    : null;
  const idsCotistaRateioUnico = new Set(
    [rateioCotistaUnico?.cotistaId, rateioCotistaUnico?.socioId].filter((id): id is string => Boolean(id)),
  );
  const cotistaRateioUnico = rateioCotistaUnico
    ? participantes.find((cotista) =>
        [cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids || [])]
          .some((id) => Boolean(id && idsCotistaRateioUnico.has(id))),
      )
    : undefined;
  const direcionadaPara = rateioCotistaUnico
    ? cotistaRateioUnico?.nome || rateioCotistaUnico.nome
    : lancamento?.participanteNome || "";
  const aeronaveId = lancamento?.aeronaveId || contexto?.lancamento.aeronave_id;
  const aeronaveMatricula = contaAeronaveMatricula?.matricula_registro?.trim()
    || contaAeronaveMatricula?.aeronaveMatricula?.trim()
    || aeronaves.find((aeronave) => aeronave.id === aeronaveId)?.matricula_registro?.trim()
    || "";
  const direcionadaParaId = rateioCotistaUnico
    ? cotistaRateioUnico?.id || rateioCotistaUnico.cotistaId || ""
    : participantes.find((cotista) =>
        [cotista.id, cotista.cliente_id, cotista.socio_id, ...(cotista.cotista_ids || [])].some((id) =>
          [lancamento?.participanteId, lancamentoDadosAdicionais?.cotistaId].includes(id || ""),
        ),
      )?.id || "";
  const detalhesPrincipais = contexto?.lancamento;
  const subcategoriasPrincipais = [1, 2, 3, 4]
    .map((numero) => detalhesPrincipais?.[`subcategoria_${numero}`])
    .filter((valor): valor is string => typeof valor === "string" && Boolean(valor.trim()));
  const fornecedorPrincipal = detalhesPrincipais?.fornecedor_nome ?? detalhesPrincipais?.fornecedor;
  const categoriaPrincipal = detalhesPrincipais?.categoria_nome ?? detalhesPrincipais?.categoria;

  return (
    <Dialog
      open={Boolean(lancamento)}
      onOpenChange={(aberto) => {
        if (!aberto && !enviando && !uploadAtivo) onFechar();
      }}
    >
      <DialogContent
        className="despesas-theme baixa-dialog financeiro-cotista-tipografia"
        aria-busy={enviando || uploadAtivo}
        onEscapeKeyDown={(event) => {
          if (enviando || uploadAtivo) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (enviando || uploadAtivo) event.preventDefault();
        }}
      >
        <DialogTitle className="sr-only">Dar baixa na despesa</DialogTitle>
        <DialogDescription className="sr-only">{lancamento?.descricao || "Despesa do cotista"}</DialogDescription>
        <div className="baixa-body">
          {carregando && (
            <div role="status" className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--fin-border)] bg-[var(--fin-surface)] py-10 text-sm text-[var(--fin-muted)]">
              <Loader2 size={18} className="animate-spin" /> Carregando dados da obrigação…
            </div>
          )}
          {erroAeronaves && aeronaveId && !aeronaveMatricula && (
            <p role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-100">
              Matrícula da aeronave indisponível: {erroAeronaves}
            </p>
          )}
          {lancamento && contexto && !carregando && (
            <>
              {todosQuitados ? (
                <TransientNotice status="info">
                  <div role="status" className="rounded-xl border border-[var(--fin-border)] bg-[var(--fin-surface)] p-3 text-xs text-[var(--fin-muted)]">
                    Não há pagamentos pendentes para esta despesa.
                  </div>
                </TransientNotice>
              ) : (
                <BaixaStepperCard
                  key={lancamentoId}
                  variante={variante}
                  conta={{
                    id: lancamentoId || "baixa",
                    descricao: lancamento.descricao || contexto.lancamento.descricao,
                    valorCentavos: valorTotalInicial || Number(detalhesPrincipais?.valor_centavos ?? detalhesPrincipais?.valor_total_centavos ?? 0) || contexto.rateios.reduce((soma, rateio) => soma + Number(rateio.valor_rateado_centavos || 0), 0),
                    dataEmissao: lancamento.dataEmissao || lancamento.data || String(detalhesPrincipais?.data_emissao ?? detalhesPrincipais?.data ?? ""),
                    dataVencimento: lancamento.prazo || contexto.rateios[0]?.data_vencimento,
                    aeronave: aeronaveMatricula || aeronaveId,
                    aeronaveMatricula,
                    direcionadaPara,
                    direcionadaParaId,
                    fornecedor: lancamento.fornecedor || (typeof fornecedorPrincipal === "string" ? fornecedorPrincipal : null),
                    categoriaNome: lancamento.categoria || (typeof categoriaPrincipal === "string" ? categoriaPrincipal : ""),
                    subcategoria: lancamento.subcategorias?.filter(Boolean).join(" / ") || subcategoriasPrincipais.join(" / "),
                    periodicidade: lancamento.periodicidade,
                    tipoRateio: lancamento.tipoRateio || (typeof detalhesPrincipais?.tipo_rateio === "string" ? detalhesPrincipais.tipo_rateio : undefined) || lancamento.rateios?.[0]?.tipoRateio,
                    anexos: anexos.map((anexo) => ({ nome: anexo.nome, url: anexo.url, numero: anexo.numero, tipo: anexo.tipo })),
                    rateios: rateiosDoCard,
                    tipoCaixa,
                    contaBancariaId: lancamentoDadosAdicionais?.contaBancariaId,
                    formaPagamento: "PIX",
                  }}
                  contasBancarias={tipoCaixa === "REEMBOLSO_SHARE" ? contasShare : contas}
                  cotistasDisponiveis={cotistasDisponiveis}
                  pagadoresDisponiveis={pagadoresDisponiveis}
                  pagamentoPorRateio
                  permitirRemoverCotistaRateio={contexto.natureza === "PAGAMENTO_DIRETO"}
                  anexosEditaveis={anexosEditaveis}
                  onComprovanteIndividual={(rateioId, arquivo) => anexarComprovante(rateioId, arquivo)}
                  disabled={enviando || uploadAtivo}
                  tituloBotao={enviando ? "Salvando e registrando baixa…" : "Salvar alterações e dar baixa"}
                  onSalvar={salvarBaixa}
                  onFechar={() => {
                    if (!enviando && !uploadAtivo) onFechar();
                  }}
                />
              )}
            </>
          )}
          {erro && (
            <TransientNotice status="error">
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-[var(--fin-danger-border)] bg-[var(--fin-danger-soft)] p-3 text-xs text-[var(--fin-danger)]">
                <AlertCircle size={16} /> {erro}
              </div>
            </TransientNotice>
          )}
          {erroAnexos && (
            <TransientNotice status="error">
              <div role="alert" className="rounded-xl border border-[var(--fin-warning-border)] bg-[var(--fin-warning-soft)] p-3 text-xs text-[var(--fin-warning)]">
                Os anexos não puderam ser carregados para edição e permanecerão somente para consulta. {erroAnexos}
              </div>
            </TransientNotice>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
