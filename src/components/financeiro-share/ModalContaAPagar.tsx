import { useRef, useState } from "react";
import { FlipCardBaixa, type FlipBaixaForm } from "@/components/financeiro-design/FlipCardBaixa";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { ehDespesaSoShare, ehReembolso, varianteDaBaixa } from "@/lib/regras-baixa";
import {
  enviarComprovantePagamento,
  enviarComprovanteRecebimento,
  type ContaBancaria,
} from "@/lib/financeiro-share-api";
import { enviarAnexoEnvioPagamento } from "@/lib/colaborador-api";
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
    grupoCategoria: String(conta.grupoCategoria ?? contaBruta.grupo_categoria ?? ""),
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
  const variante = !ehEntrada && varianteClassificada !== "BLOQUEADA" ? varianteClassificada : undefined;
  const rotuloBaixa = ehSaidaReembolsavel ? "Despesa Share (saída reembolsável)" : undefined;
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const trava = useRef(false);
  const ocupada = enviando || enviandoComprovante || agendando;
  const originalCentavos = Math.round(Number(conta.valor || 0) * 100);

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
      const resultado = ehLancamentoDireto
        ? await enviarAnexoEnvioPagamento(arquivo, `baixa-${conta.id}`)
        : ehEntrada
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
            rotuloBaixa={rotuloBaixa}
            conta={{
              ...conta,
              aeronave: conta.aeronaveMatricula,
              direcionadaPara:
                conta.cotistaNome
                || conta.cotista
                || String(contaBruta.clienteNome ?? contaBruta.cliente_nome ?? contaBruta.nome_cliente ?? "")
                || conta.colaboradorNome,
              direcionadaParaId: conta.cotistaId || String(contaBruta.cliente_id ?? conta.colaboradorId ?? ""),
              subcategoria: conta.subcategorias?.filter(Boolean).join(" / ") || conta.grupoCategoria,
              periodicidade:
                conta.periodicidade
                || String(contaBruta.lancamento_periodicidade ?? contaBruta.periodicidade_lancamento ?? contaBruta.frequencia ?? "")
                || null,
              tipoRateio: conta.tipoRateio,
              anexos: conta.anexos,
            }}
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
