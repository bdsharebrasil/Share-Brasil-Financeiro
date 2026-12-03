import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_BASE } from "@/lib/api";
import { userFacingMessage } from "@/lib/errors";
import {
  buscarOpcoesCaixaHolding,
  buscarOpcoesFinanceiroShare,
  darBaixaMovimentoHolding,
  editarLancamento,
  editarMovimentoHolding,
  type ContaBancaria,
  type MovimentoHoldingPendente,
} from "@/lib/financeiro-share-api";
import { parseReaisToCentavos } from "@/lib/money";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { movimentoEhEntradaHolding } from "./movimentos";

type Props = {
  movimento: MovimentoHoldingPendente;
  modo: "editar" | "baixa";
  legado?: boolean;
  caixaOrigem?: "SHARE" | "HOLDING";
  aoFechar: () => void;
  aoSalvar: () => Promise<void>;
};

const FLUXOS = { SAIDA: "Saída", ENTRADA: "Entrada", APORTE: "Aporte", ESTORNO: "Estorno", REEMBOLSO: "Reembolso" };
const SELECT = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const HOJE = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });

export function ModalMovimentoHolding({ movimento, modo, legado = false, caixaOrigem = "HOLDING", aoFechar, aoSalvar }: Props) {
  const id = useId();
  const fluxoOriginal = (movimento.fluxo || "SAIDA").toUpperCase();
  const dataOriginal = movimento.data_pagamento?.slice(0, 10) || "";
  const contaOriginal = movimento.conta_bancaria_id || "";
  const diretoOriginal = Number(movimento.pago_diretamente) === 1;
  const editando = modo === "editar";
  const baixado = ["PAGO", "RECEBIDO"].includes(movimento.status.toUpperCase());
  const vinculado = editando && Boolean(movimento.receita_share_lancamento_id);
  const origemInicial = editando && movimento.conta_tipo_caixa?.toUpperCase() === "SHARE" ? "SHARE" : caixaOrigem;
  const mostrarPagamento = !vinculado && (!editando || baixado);
  const [descricao, setDescricao] = useState(movimento.descricao);
  const [fluxo, setFluxo] = useState(fluxoOriginal);
  const [valor, setValor] = useState((movimento.valor_centavos / 100).toFixed(2).replace(".", ","));
  const [emissao, setEmissao] = useState(movimento.data_emissao?.slice(0, 10) || "");
  const [vencimento, setVencimento] = useState(movimento.data_vencimento?.slice(0, 10) || "");
  const [data, setData] = useState(editando ? dataOriginal : dataOriginal || HOJE.format());
  const [contaId, setContaId] = useState(contaOriginal);
  const [origemPagamento, setOrigemPagamento] = useState<"SHARE" | "HOLDING">(origemInicial);
  const [pagamentoDireto, setPagamentoDireto] = useState(diretoOriginal);
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const entrada = movimentoEhEntradaHolding(fluxo);
  const caixaConta = origemPagamento;
  const permiteDireto = caixaConta === "HOLDING" && !entrada && !legado;
  const saidaDireta = permiteDireto && pagamentoDireto;
  const mudouConta = contaId !== contaOriginal;
  const mudouData = data !== dataOriginal;
  const mudouDireto = !legado && caixaConta === "HOLDING" && saidaDireta !== diretoOriginal;

  useEffect(() => {
    if (modo !== "baixa" || entrada || caixaOrigem !== "HOLDING") return;
    setOrigemPagamento(origemInicial);
  }, [caixaOrigem, entrada, modo, origemInicial]);

  useEffect(() => {
    if (caixaConta === "SHARE" && pagamentoDireto) setPagamentoDireto(false);
  }, [caixaConta, pagamentoDireto]);

  useEffect(() => {
    if (!mostrarPagamento) return;
    let ativo = true;
    const consulta = caixaConta === "SHARE" ? buscarOpcoesFinanceiroShare() : buscarOpcoesCaixaHolding();
    void consulta.then((opcoes) => {
      if (!ativo) return;
      const disponiveis = opcoes.contas_bancarias.filter((conta) => {
        const tipo = String(conta.tipo_caixa ?? "").toUpperCase();
        const adequada = caixaConta === "SHARE" ? tipo === "SHARE"
          : (legado || conta.holding_id === movimento.holding_id) && ["HOLDING", "HOLD"].includes(tipo);
        return conta.ativo !== false && conta.ativo !== 0 && adequada;
      });
      setContas(disponiveis);
      if (!editando) setContaId((atual) => disponiveis.some((conta) => conta.id === atual) ? atual : disponiveis[0]?.id || "");
    }).catch((causa) => {
      if (ativo) setErro(userFacingMessage(causa, "Não foi possível carregar as contas bancárias."));
    });
    return () => { ativo = false; };
  }, [caixaConta, editando, legado, mostrarPagamento, movimento.holding_id]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    try {
      if (!editando && (!data || (!saidaDireta && !contaId))) throw new Error("Informe a data e a conta do pagamento ou recebimento.");
      const centavos = parseReaisToCentavos(valor);
      if (editando && (!descricao.trim() || !emissao || !Number.isSafeInteger(centavos) || centavos <= 0)) {
        throw new Error("Informe a descrição, a emissão e um valor válido.");
      }
      const comprovanteUrl = arquivo
        ? (await enviarAnexoDocumentoSaida(arquivo, arquivo.name, { origem: "lancamento", documentoId: movimento.id })).url
        : undefined;
      if (editando) {
        await (legado ? editarLancamento : editarMovimentoHolding)(movimento.id, {
          descricao: descricao.trim(),
          data_emissao: emissao,
          data_vencimento: vencimento || null,
          ...(!vinculado ? { fluxo, valor_centavos: centavos } : {}),
          ...(mostrarPagamento && mudouData ? { data_pagamento: data } : {}),
          ...(mostrarPagamento && (mudouConta || mudouDireto) ? { conta_bancaria_id: saidaDireta ? null : contaId } : {}),
          ...(mostrarPagamento && mudouDireto ? { pago_diretamente: saidaDireta } : {}),
          ...(comprovanteUrl ? { comprovante_url: comprovanteUrl } : {}),
        });
      } else {
        await darBaixaMovimentoHolding(movimento.id, {
          dataPagamento: data,
          contaBancariaId: saidaDireta ? "" : contaId,
          formaPagamento: movimento.forma_pagamento || "TRANSFERENCIA",
          comprovanteUrl,
          caixaOrigem: caixaConta,
          pagoDiretamente: saidaDireta,
        });
      }
      await aoSalvar();
      toast.success(editando ? "Movimento da holding atualizado." : entrada ? "Recebimento da holding registrado." : "Pagamento da holding registrado.");
    } catch (causa) {
      setErro(userFacingMessage(causa, "Não foi possível salvar o movimento da holding."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) aoFechar(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar movimento da holding" : entrada ? "Registrar recebimento" : "Registrar pagamento"}</DialogTitle>
          <DialogDescription>
            {vinculado ? "O valor e a baixa estão vinculados a um recebimento em Recibos e NFs Saída." : movimento.holding_nome || "Movimento da holding"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(evento) => void salvar(evento)} className="space-y-4">
          {editando ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-descricao`}>Descrição</Label>
                <Input id={`${id}-descricao`} value={descricao} onChange={(e) => setDescricao(e.target.value)} required />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-fluxo`}>Fluxo na holding</Label>
                  <select id={`${id}-fluxo`} className={SELECT} value={fluxo} disabled={vinculado} onChange={(e) => setFluxo(e.target.value)}>
                    {!(fluxoOriginal in FLUXOS) && <option value={fluxoOriginal}>{fluxoOriginal}</option>}
                    {Object.entries(FLUXOS).map(([chave, rotulo]) => <option key={chave} value={chave}>{rotulo}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-valor`}>Valor (R$)</Label>
                  <Input id={`${id}-valor`} inputMode="decimal" value={valor} disabled={vinculado} onChange={(e) => setValor(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-emissao`}>Emissão</Label>
                  <Input id={`${id}-emissao`} type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-vencimento`}>Vencimento</Label>
                  <Input id={`${id}-vencimento`} type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
                </div>
              </div>
            </>
          ) : <p className="text-sm font-medium">{movimento.descricao}</p>}

          {mostrarPagamento && (
            <>
              {!editando && caixaOrigem === "HOLDING" && !entrada && (
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-origem`}>Quem realizou o pagamento?</Label>
                  <select id={`${id}-origem`} className={SELECT} value={caixaConta} onChange={(e) => { setOrigemPagamento(e.target.value as "SHARE" | "HOLDING"); setContaId(""); }}>
                    <option value="HOLDING">Conta da Holding</option>
                    <option value="SHARE">Conta da Share Brasil</option>
                  </select>
                  {caixaConta === "SHARE" && <p className="text-xs text-muted-foreground">A despesa permanece da Holding e será criado um reembolso devido à Share Brasil.</p>}
                </div>
              )}
              {permiteDireto && (
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-saida`}>Tipo de saída</Label>
                  <select id={`${id}-saida`} className={SELECT} value={pagamentoDireto ? "CONTA_COTISTA" : "CONTA_HOLDING"} onChange={(e) => setPagamentoDireto(e.target.value === "CONTA_COTISTA")}>
                    <option value="CONTA_HOLDING">Pagamento pela conta da holding</option>
                    <option value="CONTA_COTISTA">Pagamento direto pela conta do sócio</option>
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-data`}>Data do {entrada ? "recebimento" : "pagamento"}</Label>
                <Input id={`${id}-data`} type="date" value={data} onChange={(e) => setData(e.target.value)} required={!editando} />
              </div>
              {!saidaDireta && (
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-conta`}>{caixaConta === "SHARE" ? "Conta bancária da Share" : "Conta bancária da holding"}</Label>
                  <select id={`${id}-conta`} className={SELECT} value={contaId} onChange={(e) => setContaId(e.target.value)} required={!editando}>
                    <option value="">Selecione a conta</option>
                    {editando && contaOriginal && !contas.some((conta) => conta.id === contaOriginal) && (
                      <option value={contaOriginal}>{movimento.conta_bancaria_nome || "Conta registrada"}</option>
                    )}
                    {contas.map((conta) => <option key={conta.id} value={conta.id}>{conta.nome || conta.banco}{conta.numero_conta ? ` · ${conta.numero_conta}` : ""}</option>)}
                  </select>
                </div>
              )}
              <AnexosDinamicos file={arquivo} onFileChange={setArquivo} accept="application/pdf,image/*" maxSizeMb={20} label="Comprovante"
                existingUrl={movimento.comprovante_url} existingName={movimento.comprovante_url ? "Comprovante atual" : null}
                onView={(url) => window.open(url.startsWith("/") ? `${API_BASE}${url}` : url, "_blank", "noopener,noreferrer")} />
            </>
          )}
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? "Salvando…" : editando ? "Salvar" : "Confirmar baixa"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
