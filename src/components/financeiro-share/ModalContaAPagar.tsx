import { useEffect, useRef, useState } from "react";
import { FlipCardBaixa, type FlipBaixaForm } from "@/components/financeiro-design/FlipCardBaixa";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { ehDespesaSoShare, ehEntradaReembolsoShare as ehEntradaReembolsoShareRegra, ehReembolso, varianteDaBaixa } from "@/lib/regras-baixa";
import {
  anexarDocumentoLancamento,
  enviarComprovantePagamento,
  enviarComprovanteRecebimento,
  type ContaBancaria,
} from "@/lib/financeiro-share-api";
import { buscarCotistasAeronave, buscarOpcoesRecibos, type CotistaAeronave } from "@/lib/colaborador-api";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { anexosFinanceiros, tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import type { ContaAPagar } from "./tipos";

interface DadosBaixa {
  dataPagamento: string;
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovantePagamentoUrl?: string;
  observacoes?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
  pagoPor?: string;
  registradoPor?: string;
  rateioLinhas?: Array<{
    id: string;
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
}

interface ModalContaAPagarProps {
  conta: ContaAPagar;
  direcao?: "ENTRADA" | "SAIDA";
  aberto: boolean;
  onFechar: () => void;
  onConfirmar: (dados: DadosBaixa) => Promise<void>;
  onAgendarPagamento?: (dataVencimento: string) => Promise<void>;
  contasBancarias: ContaBancaria[];
  progresso?: string;
  entradaReembolsoShare?: boolean;
}

const TIPOS_COMPROVANTE = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const LIMITE_COMPROVANTE = 10 * 1024 * 1024;

function nomeConta(conta: ContaBancaria) {
  return [conta.banco, conta.numero_conta].filter(Boolean).join(" · ") || "Conta bancária";
}

export function ModalContaAPagar({
  conta,
  direcao = "SAIDA",
  aberto,
  onFechar,
  onConfirmar,
  onAgendarPagamento,
  contasBancarias,
  progresso,
  entradaReembolsoShare = false,
}: ModalContaAPagarProps) {
  const ehEntrada = direcao === "ENTRADA";
  const acao = ehEntrada ? "recebimento" : "pagamento";
  const ehLancamentoDireto =
    conta.fonteLancamento === true && (conta.lancamentoId ?? conta.id) === conta.id;
  const contaBruta = conta as ContaAPagar & Record<string, unknown>;
  const itemBaixa = {
    tipo: String(conta.tipo ?? contaBruta.origemTipo ?? contaBruta.origem_tipo ?? (conta.tipoCaixa === "HOLDING" ? "rateio_hold" : "")),
    caixa: String(conta.tipoCaixa ?? (conta.holdingId ? "HOLDING" : "SHARE")),
    fluxo: ehEntrada ? "ENTRADA" : "SAIDA",
    grupoCategoria: String(conta.grupoCategoria ?? contaBruta.grupo_categoria ?? contaBruta.grupo ?? ""),
    categoria: String(conta.categoriaNome ?? ""),
    cotistaId: conta.cotistaId,
    reembolsavel: conta.reembolsavel,
    reembolsoShare: contaBruta.reembolsoShare,
    reembolsosShare: contaBruta.reembolsosShare as readonly unknown[] | undefined,
    naturezaBaixa: conta.naturezaBaixa,
    temContaAReceber: conta.temContaAReceber,
    contaReceberId: typeof contaBruta.contaReceberId === "string" ? contaBruta.contaReceberId : null,
    status: conta.status,
  };
  const varianteClassificada = varianteDaBaixa(itemBaixa);
  const ehSaidaReembolsavel = !ehEntrada && ehReembolso(itemBaixa);
  const ehEntradaReembolso = ehEntrada && (
    entradaReembolsoShare
    || ehEntradaReembolsoShareRegra(itemBaixa)
    || Boolean(contaBruta.baixaShare ?? contaBruta.baixa_share)
  );
  const variante = !ehEntrada && varianteClassificada !== "BLOQUEADA" ? varianteClassificada : undefined;
  const rotuloBaixa = ehSaidaReembolsavel ? "Despesa Share (saída reembolsável)" : undefined;
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const [cotistasAeronave, setCotistasAeronave] = useState<CotistaAeronave[]>([]);
  const [carregandoCotistas, setCarregandoCotistas] = useState(false);
  const [registradosPor, setRegistradosPor] = useState<string[]>([]);
  const [carregandoRegistradosPor, setCarregandoRegistradosPor] = useState(false);
  const [opcoesEdicao, setOpcoesEdicao] = useState<Awaited<ReturnType<typeof buscarOpcoesRecibos>> | null>(null);
  const trava = useRef(false);
  const ocupada = enviando || enviandoComprovante || agendando;
  const originalCentavos = Math.round(Number(conta.valor || 0) * 100);
  const cotistasDisponiveis = cotistasAeronave.map((cotista) => ({
    id: cotista.id,
    nome: cotista.nome,
    socioId: cotista.socio_id,
  }));
  const pagadoresDisponiveis = [
    ...cotistasAeronave.map((cotista) => ({
      id: cotista.id,
      nome: cotista.nome,
      tipo: "COTISTA" as const,
    })),
    ...(!ehEntrada ? [{ id: "SHARE", nome: "Share Brasil", tipo: "SHARE" as const }] : []),
  ];
  const catalogosEdicao = opcoesEdicao ? {
    clientes: [
      ...opcoesEdicao.cotistas.map((item) => ({
        id: `cotista:${item.id}`,
        label: `${item.nome} · Cotista`,
      })),
      ...opcoesEdicao.clientes.map((item) => ({
        id: `cliente:${item.id}`,
        label: `${item.razao_social} · Cliente`,
      })),
    ],
    aeronaves: opcoesEdicao.aeronaves.map((item) => ({
      id: item.id,
      label: item.matricula_registro,
    })),
    categorias: [
      ...opcoesEdicao.categorias.map((item) => ({
        id: `share:${item.id}`,
        label: item.nome,
      })),
      ...opcoesEdicao.categorias_cliente.map((item) => ({
        id: `cliente:${item.id}`,
        label: `${item.nome} · Cliente`,
      })),
    ],
    subcategorias: [...new Set(opcoesEdicao.categorias_cliente.flatMap((item) => [
      item.subcategoria_1,
      item.subcategoria_2,
      item.subcategoria_3,
      item.subcategoria_4,
    ]).filter((item): item is string => Boolean(item?.trim())))].map((label) => ({ id: label, label })),
    fornecedores: opcoesEdicao.fornecedores.map((item) => ({
      id: `${item.origem}:${item.id}`,
      label: `${item.nome} · ${item.origem}`,
    })),
  } : undefined;
  const anexosDaConta = [
    ...anexosFinanceiros(contaBruta),
    ...(conta.anexos ?? []),
  ].filter((anexo, index, lista) => lista.findIndex((item) => item.url === anexo.url) === index);
  const rateiosRecebivel = ehEntradaReembolso && !ehLancamentoDireto && Array.isArray(contaBruta.rateios)
    ? (contaBruta.rateios as Array<Record<string, unknown>>).map((rateio, index) => {
      const rateioCentavos = Number(rateio.valor_rateado_centavos ?? rateio.valor_centavos ?? 0);
      const recebidoCentavos = Number(rateio.valor_pago_real_centavos ?? 0);
      const cotistaId = String(rateio.cotista_id ?? "");
      const cotista = cotistasDisponiveis.find((item) => item.id === cotistaId);
      return {
        id: String(rateio.id ?? `rateio-${index + 1}`),
        nome: String(rateio.cotista_nome ?? cotista?.nome ?? ""),
        cotistaId,
        percentual: originalCentavos > 0 ? (rateioCentavos * 100) / originalCentavos : 0,
        valorCentavos: rateioCentavos,
        valorPagoRealCentavos: Math.max(0, rateioCentavos - recebidoCentavos),
        valorPagoRealEditado: true,
        pagoPor: cotista?.nome ?? String(rateio.cotista_nome ?? ""),
        pagoPorId: cotistaId,
        tipoPagador: "COTISTA" as const,
        dataPagamento: "",
        formaPagamento: "PIX",
        comprovanteUrl: null,
        pagarAgora: rateioCentavos > recebidoCentavos,
        saldoPendente: rateioCentavos > recebidoCentavos,
      };
    })
    : Array.isArray(contaBruta.rateios)
      ? contaBruta.rateios as FlipBaixaForm["rateios"]
      : undefined;

  useEffect(() => {
    if (!aberto || !ehEntradaReembolso) return;
    if (!conta.aeronaveId) {
      setCotistasAeronave([]);
      setCarregandoCotistas(false);
      setErro("Não foi possível carregar os cotistas: a aeronave não está informada.");
      return;
    }

    let ativo = true;
    setErro(null);
    setCotistasAeronave([]);
    setCarregandoCotistas(true);
    void buscarCotistasAeronave(conta.aeronaveId)
      .then(({ cotistas }) => {
        if (ativo) setCotistasAeronave(cotistas);
      })
      .catch((error) => {
        if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar os cotistas da aeronave."));
      })
      .finally(() => {
        if (ativo) setCarregandoCotistas(false);
      });

    return () => {
      ativo = false;
    };
  }, [aberto, ehEntradaReembolso, conta.aeronaveId]);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    setRegistradosPor([]);
    setCarregandoRegistradosPor(ehEntradaReembolso);
    void buscarOpcoesRecibos()
      .then((opcoes) => {
        if (!ativo) return;
        setOpcoesEdicao(opcoes);
        const papeisPermitidos = new Set([
          "financeiro",
          "financeiro_master",
          "financeiromaster",
          "admin",
          "administrador",
          "gestor_master",
          "gestormaster",
          // A API nem sempre expõe o papel; perfis autorizados podem vir como colaborador.
          "colaborador",
        ]);
        const nomes = [...new Set(opcoes.recebedores
          .filter((perfil) => {
            const papel = String(perfil.tipo_user || "")
              .trim()
              .toLocaleLowerCase("pt-BR")
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[ -]+/g, "_");
            return perfil.origem === "user_profiles" && papeisPermitidos.has(papel);
          })
          .map((perfil) => (perfil.nome_exibicao || perfil.nome).trim())
          .filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
        setRegistradosPor(nomes);
        if (ehEntradaReembolso && !nomes.length) setErro("Nenhum perfil financeiro autorizado foi encontrado para o campo Registrado por.");
      })
      .catch((error) => {
        if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar as opções do lançamento."));
      })
      .finally(() => {
        if (ativo && ehEntradaReembolso) setCarregandoRegistradosPor(false);
      });

    return () => {
      ativo = false;
    };
  }, [aberto, ehEntradaReembolso]);

  async function selecionarComprovante(arquivo: File): Promise<string | undefined> {
    if (!TIPOS_COMPROVANTE.includes(arquivo.type)) {
      setErro(`O comprovante deve ser ${TIPOS_COMPROVANTE.join(", ")}.`);
      return undefined;
    }
    if (arquivo.size > LIMITE_COMPROVANTE) {
      setErro(`O comprovante deve ter no máximo ${LIMITE_COMPROVANTE / (1024 * 1024)} MB.`);
      return undefined;
    }
    setErro(null);
    setEnviandoComprovante(true);
    try {
      const resultado = ehEntrada
          ? await enviarComprovanteRecebimento(conta.id, arquivo)
          : await enviarComprovantePagamento(conta.id, arquivo);
      return resultado.url;
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível enviar o comprovante."));
      return undefined;
    } finally {
      setEnviandoComprovante(false);
    }
  }

  async function selecionarAnexo(arquivo: File): Promise<string | undefined> {
    if (!tipoAnexoLancamentoPermitido(arquivo)) {
      setErro("O anexo deve ser um PDF ou uma imagem compatível.");
      return undefined;
    }
    if (arquivo.size > LIMITE_COMPROVANTE) {
      setErro(`O anexo deve ter no máximo ${LIMITE_COMPROVANTE / (1024 * 1024)} MB.`);
      return undefined;
    }
    const lancamentoId = conta.lancamentoId || (ehLancamentoDireto ? conta.id : "");
    if (!lancamentoId) {
      setErro("Não foi possível localizar o lançamento ao qual anexar o arquivo.");
      return undefined;
    }
    setErro(null);
    setEnviandoComprovante(true);
    try {
      const upload = await enviarAnexoDocumentoSaida(arquivo, arquivo.name, {
        origem: "lancamento",
        documentoId: lancamentoId,
      });
      await anexarDocumentoLancamento(lancamentoId, {
        nome: arquivo.name,
        url: upload.url,
        tipo: arquivo.type,
      }, arquivo);
      return upload.url;
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível anexar o documento ao lançamento."));
      return undefined;
    } finally {
      setEnviandoComprovante(false);
    }
  }

  async function confirmar(dados: FlipBaixaForm) {
    if (trava.current) return;
    const dataValida = new Date(`${dados.dataPagamento}T12:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dados.dataPagamento) ||
      !Number.isFinite(dataValida.getTime()) ||
      dataValida.toISOString().slice(0, 10) !== dados.dataPagamento
    ) {
      setErro(`Informe uma data de ${acao} válida.`);
      return;
    }
    const contaSelecionada = contasBancarias.find(
      (item) =>
        item.id === dados.contaBancariaId &&
        item.ativo !== false &&
        item.ativo !== 0,
    );
    if (!contaSelecionada) {
      setErro(`Selecione a conta bancária usada no ${acao}.`);
      return;
    }
    const diferencaCentavos = dados.valorEfetivoBaixaCentavos - originalCentavos;
    if (
      !Number.isSafeInteger(dados.valorEfetivoBaixaCentavos) ||
      dados.valorEfetivoBaixaCentavos <= 0 ||
      (diferencaCentavos !== 0 && !dados.motivoDivergenciaBaixa?.trim())
    ) {
      setErro(
        dados.valorEfetivoBaixaCentavos <= 0
          ? "Informe um valor efetivo válido e maior que zero."
          : "Explique o motivo da divergência do valor.",
      );
      return;
    }

    trava.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await onConfirmar({
        dataPagamento: dados.dataPagamento,
        bancoPagamento: nomeConta(contaSelecionada),
        contaBancariaId: dados.contaBancariaId,
        formaPagamento: dados.formaPagamento,
        comprovantePagamentoUrl: dados.comprovanteUrl || undefined,
        observacoes: dados.observacoes?.trim() || undefined,
        pagoPor: dados.pagoPor,
        registradoPor: dados.registradoPor,
        rateioLinhas: dados.rateios
          .filter((rateio) => Number(rateio.percentual) > 0)
          .map((rateio) => ({
            id: rateio.id,
            cotistaId: rateio.cotistaId || "",
            socioId: rateio.socioId || null,
            percentual: Number(rateio.percentual),
            valorCentavos: Number(rateio.valorCentavos),
            valorPagoRealCentavos: !ehEntradaReembolso || rateio.valorPagoRealCentavos == null
              ? undefined
              : Number(rateio.valorPagoRealCentavos),
            pagoPor: rateio.pagoPor || null,
            pagoPorId: rateio.pagoPorId || null,
            tipoPagador: rateio.tipoPagador,
            dataPagamento: rateio.dataPagamento,
            formaPagamento: rateio.formaPagamento,
            comprovanteUrl: rateio.comprovanteUrl,
            pagarAgora: rateio.pagarAgora,
          })),
        valorEfetivoBaixaCentavos:
          diferencaCentavos !== 0 ? dados.valorEfetivoBaixaCentavos : undefined,
        motivoDivergenciaBaixa:
          diferencaCentavos !== 0 ? dados.motivoDivergenciaBaixa?.trim() : undefined,
      });
    } catch (error) {
      setErro(userFacingMessage(error, "Falha ao dar baixa na conta."));
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  async function agendarPagamento(dataVencimento: string) {
    if (!onAgendarPagamento) return;
    setAgendando(true);
    setErro(null);
    try {
      await onAgendarPagamento(dataVencimento);
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível agendar o pagamento."));
    } finally {
      setAgendando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(open) => {
      if (!open && !ocupada) onFechar();
    }}>
      <DialogContent
        className="despesas-theme baixa-dialog"
        aria-busy={ocupada}
        onEscapeKeyDown={(event) => {
          if (ocupada) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (ocupada) event.preventDefault();
        }}
      >
        <DialogTitle className="sr-only">Registrar {acao}</DialogTitle>
        <DialogDescription className="sr-only">
          Financeiro Share · {ehEntrada ? "Entrada" : "Saída"}
          {progresso ? ` · ${progresso}` : ""}. Revise os dados no cartão e confirme.
        </DialogDescription>
        <div className="baixa-body">
          <FlipCardBaixa
            variante={variante}
            despesaSoShare={!ehEntrada && ehDespesaSoShare(itemBaixa)}
            destaqueReembolso={ehEntradaReembolso}
            entradaCaixaShare={ehEntrada}
            permitirMultiplosAnexos={ehEntrada && Boolean(conta.lancamentoId || ehLancamentoDireto)}
            exigirCotistaCadastrado={ehEntradaReembolso}
            cotistasCarregando={carregandoCotistas}
            registradosPor={registradosPor}
            carregandoRegistradosPor={carregandoRegistradosPor}
            rotuloBaixa={ehEntrada
              ? ehEntradaReembolso ? "Entrada de reembolso Share" : "Entrada Caixa Share"
              : rotuloBaixa}
            cotistasDisponiveis={ehEntradaReembolso ? cotistasDisponiveis : []}
            pagadoresDisponiveis={ehEntradaReembolso ? pagadoresDisponiveis : []}
            conta={{
              ...conta,
              aeronave: conta.aeronaveMatricula,
              aeronaveId: conta.aeronaveId || String(contaBruta.aeronave_id ?? ""),
              direcionadaPara:
                String(contaBruta.cliente_nome ?? contaBruta.cliente_razao_social ?? contaBruta.nome_cliente ?? "")
                || conta.cotistaNome
                || conta.cotista
                || conta.colaboradorNome,
              direcionadaParaId: conta.cotistaId
                ? `cotista:${conta.cotistaId}`
                : contaBruta.cliente_id
                  ? `cliente:${String(contaBruta.cliente_id)}`
                  : String(contaBruta.colaboradorId ?? ""),
              subcategoria: conta.subcategorias?.filter(Boolean).join(" / ") || conta.grupoCategoria,
              periodicidade:
                conta.periodicidade
                || String(contaBruta.lancamento_periodicidade ?? contaBruta.periodicidade_lancamento ?? contaBruta.frequencia ?? "")
                || null,
              tipoRateio: conta.tipoRateio,
              categoriaId: conta.categoriaId || String(contaBruta.categoria_id ?? ""),
              fornecedorId: conta.fornecedorId || String(contaBruta.fornecedor_id ?? ""),
              rateios: rateiosRecebivel,
              anexos: anexosDaConta,
              registradoPor: String(conta.registradoPor ?? contaBruta.lancamento_registrado_por ?? contaBruta.movimento_registrado_por ?? contaBruta.registrado_por ?? contaBruta.registradoPor ?? ""),
            }}
            catalogosEdicao={catalogosEdicao}
            contasBancarias={contasBancarias}
            exigirContaBancaria
            comprovanteMaxSizeMb={LIMITE_COMPROVANTE / (1024 * 1024)}
            disabled={ocupada}
            tituloBotao={
              enviando
                ? "Confirmando..."
                : `Confirmar ${ehEntrada ? "recebimento" : "pagamento"}`
            }
            onComprovante={selecionarComprovante}
            onComprovanteIndividual={async (_rateioId, arquivo) => selecionarComprovante(arquivo)}
            onAnexo={conta.lancamentoId || ehLancamentoDireto ? selecionarAnexo : undefined}
            onAgendarPagamento={!ehEntrada ? agendarPagamento : undefined}
            onSalvar={confirmar}
          />
          {erro && (
            <TransientNotice status="error">
              <p
                role="alert"
                className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200"
              >
                {erro}
              </p>
            </TransientNotice>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
