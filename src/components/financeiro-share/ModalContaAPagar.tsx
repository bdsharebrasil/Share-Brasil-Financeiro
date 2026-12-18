import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { FlipCardBaixa } from "@/components/financeiro-design/FlipCardBaixa";
import { useState } from "react";
import { ArrowDownToLine, CalendarClock, CircleDollarSign } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContaBancaria } from "@/lib/financeiro-share-api";
import type { ContaAPagar } from "./tipos";

export interface DadosBaixa {
  dataPagamento: string;
  bancoPagamento: string;
  contaBancariaId: string;
  formaPagamento: string;
  comprovantePagamentoUrl?: string;
  observacoes?: string;
  valorEfetivoBaixaCentavos?: number;
  motivoDivergenciaBaixa?: string;
  registradoPorId?: string;
  registradoPorNome?: string;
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
  userId?: string;
  userNomeExibicao?: string;
}

function hoje() {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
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
  userId,
  userNomeExibicao,
}: ModalContaAPagarProps) {
  const ehEntrada = direcao === "ENTRADA";
  const acao = ehEntrada ? "recebimento" : "pagamento";
  const [dataNovoVencimento, setDataNovoVencimento] = useState(conta.dataVencimento?.slice(0, 10) || hoje());
  const [agendando, setAgendando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function agendarPagamento() {
    if (!onAgendarPagamento) return;
    const dataValida = new Date(`${dataNovoVencimento}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNovoVencimento) || !Number.isFinite(dataValida.getTime()) || dataValida.toISOString().slice(0, 10) !== dataNovoVencimento) {
      setErro("Informe uma data prevista válida.");
      return;
    }
    if (dataNovoVencimento === conta.dataVencimento?.slice(0, 10)) {
      setErro("Escolha uma data diferente do vencimento atual.");
      return;
    }
    setAgendando(true);
    setErro(null);
    try {
      await onAgendarPagamento(dataNovoVencimento);
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível agendar o pagamento."));
    } finally {
      setAgendando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(valor) => { if (!valor && !agendando) onFechar(); }}>
      <DialogContent className="despesas-theme baixa-dialog" aria-busy={agendando}>
        <DialogHeader className="baixa-header">
          <p className="baixa-kicker">Financeiro Share · {ehEntrada ? "Entrada" : "Saída"}{progresso ? ` · ${progresso}` : ""}</p>
          <DialogTitle className="baixa-titulo">
            {ehEntrada ? <ArrowDownToLine size={20} /> : <CircleDollarSign size={20} />}Registrar {acao}
          </DialogTitle>
          <DialogDescription>Informe os dados do {acao} e confirme a baixa.</DialogDescription>
        </DialogHeader>

        <div className="baixa-body">
          <FlipCardBaixa
            conta={conta}
            direcao={direcao}
            contasBancarias={contasBancarias}
            onSalvar={onConfirmar}
            ocupada={agendando}
            userId={userId}
            userNomeExibicao={userNomeExibicao}
          />

          {!ehEntrada && onAgendarPagamento && (
            <section className="baixa-secao space-y-3">
              <div className="flex items-start gap-2">
                <CalendarClock size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Não vai pagar hoje?</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Agende outra data. A despesa continuará em aberto e não será baixada.</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1">
                  <Label htmlFor={`novo-vencimento-${conta.id}`} className="baixa-rotulo">Nova data prevista</Label>
                  <Input id={`novo-vencimento-${conta.id}`} type="date" min={hoje()} value={dataNovoVencimento} onChange={(evento) => setDataNovoVencimento(evento.target.value)} disabled={agendando} className="min-h-11 bg-card text-foreground" />
                </div>
                <Button type="button" variant="outline" onClick={() => void agendarPagamento()} disabled={agendando || !dataNovoVencimento} className="min-h-11 shrink-0">
                  {agendando ? "Salvando..." : "Agendar outra data"}
                </Button>
              </div>
            </section>
          )}

          {erro && <TransientNotice status="error"><p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{erro}</p></TransientNotice>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
