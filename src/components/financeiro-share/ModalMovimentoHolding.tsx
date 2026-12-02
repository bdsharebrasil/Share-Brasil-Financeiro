import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { buscarOpcoesFinanceiroShare, darBaixaMovimentoHolding, editarLancamento, type ContaBancaria, type MovimentoHoldingPendente } from "@/lib/financeiro-share-api";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { userFacingMessage } from "@/lib/errors";
import { API_BASE } from "@/lib/api";

type Props = { movimento: MovimentoHoldingPendente; modo: "editar" | "baixa"; caixaOrigem?: "SHARE" | "HOLDING"; aoFechar: () => void; aoSalvar: () => Promise<void> };
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export function ModalMovimentoHolding({ movimento, modo, caixaOrigem = "HOLDING", aoFechar, aoSalvar }: Props) {
  const [descricao, setDescricao] = useState(movimento.descricao);
  const [fluxo, setFluxo] = useState(String(movimento.fluxo ?? "SAIDA").toUpperCase());
  const [valor, setValor] = useState((movimento.valor_centavos / 100).toFixed(2));
  const [emissao, setEmissao] = useState(movimento.data_emissao?.slice(0, 10) ?? "");
  const [vencimento, setVencimento] = useState(movimento.data_vencimento?.slice(0, 10) ?? "");
  const [data, setData] = useState(movimento.data_pagamento?.slice(0, 10) || hoje());
  const [contaId, setContaId] = useState(movimento.conta_bancaria_id ?? "");
  const [pagamentoDireto, setPagamentoDireto] = useState(movimento.pago_diretamente === true || Number(movimento.pago_diretamente) === 1);
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const baixado = ["PAGO", "RECEBIDO"].includes(movimento.status.toUpperCase());
  const entrada = ["ENTRADA", "APORTE", "ESTORNO", "REEMBOLSO"].includes(fluxo);
  const mostrarBaixa = modo === "baixa" || baixado;
  const saidaDireta = caixaOrigem === "HOLDING" && !entrada && pagamentoDireto;
  useEffect(() => {
    let ativo = true;
    void buscarOpcoesFinanceiroShare().then(opcoes => {
      if (!ativo) return;
      const disponiveis = opcoes.contas_bancarias.filter(c => {
        const tipo = String(c.tipo_caixa ?? "").toUpperCase();
        const adequada = caixaOrigem === "SHARE" ? tipo === "SHARE" : c.holding_id === movimento.holding_id && ["HOLDING", "HOLD"].includes(tipo);
        return c.ativo !== false && c.ativo !== 0 && adequada;
      });
      setContas(disponiveis);
      setContaId(atual => disponiveis.some(c => c.id === atual) ? atual : disponiveis[0]?.id ?? "");
    })
      .catch(e => { if (ativo) setErro(userFacingMessage(e, "Não foi possível carregar as contas da holding.")); });
    return () => { ativo = false; };
  }, [movimento.holding_id, movimento.conta_bancaria_id, baixado, caixaOrigem]);
  async function salvar() {
    if (salvando) return;
    setSalvando(true); setErro(null);
    try {
      if (mostrarBaixa && (!data || (!saidaDireta && !contaId))) throw new Error(saidaDireta ? "Informe a data do pagamento." : `Informe a data e a conta bancária ${caixaOrigem === "SHARE" ? "da Share" : "da holding"}.`);
      const centavos = Math.round(Number(valor.replace(",", ".")) * 100);
      if (modo === "editar" && (!descricao.trim() || !emissao || !Number.isSafeInteger(centavos) || centavos <= 0)) throw new Error("Informe a descrição, a emissão e um valor válido.");
      let comprovanteUrl = movimento.comprovante_url || undefined;
      if (arquivo) comprovanteUrl = (await enviarAnexoDocumentoSaida(arquivo, arquivo.name, { origem: "lancamento", documentoId: movimento.id })).url;
      if (modo === "baixa") await darBaixaMovimentoHolding(movimento.id, { dataPagamento: data, contaBancariaId: saidaDireta ? "" : contaId, comprovanteUrl, caixaOrigem, pagoDiretamente: saidaDireta });
      else await editarLancamento(movimento.id, {
        descricao: descricao.trim(), fluxo, valor_centavos: centavos, data_emissao: emissao, data_vencimento: vencimento || null,
        ...(baixado ? { data_pagamento: data, conta_bancaria_id: saidaDireta ? null : contaId, ...(!entrada ? { pago_diretamente: caixaOrigem === "HOLDING" && pagamentoDireto } : {}) } : {}),
        ...(comprovanteUrl ? { comprovante_url: comprovanteUrl } : {}),
      });
      await aoSalvar(); toast.success(modo === "editar" ? "Movimento da holding atualizado." : entrada ? "Recebimento da holding registrado." : "Pagamento da holding registrado.");
    } catch (e) { setErro(userFacingMessage(e, "Não foi possível salvar o movimento da holding.")); }
    finally { setSalvando(false); }
  }
  const classeSelect = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";
  return <Dialog open onOpenChange={aberto => { if (!aberto && !salvando) aoFechar(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>{modo === "editar" ? "Editar movimento da holding" : entrada ? (caixaOrigem === "SHARE" ? "Registrar entrada no caixa Share" : "Receber na holding") : (caixaOrigem === "SHARE" ? "Registrar saída do caixa Share" : "Dar baixa na holding")}</DialogTitle>
        <DialogDescription>{movimento.holding_nome || "Movimento Holding"} · {caixaOrigem === "SHARE" ? "A baixa será registrada no caixa da Share." : "A baixa será registrada no caixa da holding ou diretamente pelo sócio."}</DialogDescription></DialogHeader>
      <div className="space-y-4">
        {modo === "editar" ? <>
          <div className="space-y-1.5"><Label htmlFor="mh-descricao">Descrição</Label><Input id="mh-descricao" value={descricao} onChange={e => setDescricao(e.target.value)} /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="mh-fluxo">Fluxo na holding</Label><select id="mh-fluxo" className={classeSelect} value={fluxo} onChange={e => setFluxo(e.target.value)}>{["SAIDA", "ENTRADA", "APORTE", "ESTORNO", "REEMBOLSO"].map(f => <option key={f} value={f}>{f === "SAIDA" ? "SAÍDA" : f}</option>)}</select></div>
            <div className="space-y-1.5"><Label htmlFor="mh-valor">Valor (R$)</Label><Input id="mh-valor" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="mh-emissao">Emissão</Label><Input id="mh-emissao" type="date" value={emissao} onChange={e => setEmissao(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="mh-vencimento">Vencimento</Label><Input id="mh-vencimento" type="date" value={vencimento} onChange={e => setVencimento(e.target.value)} /></div>
          </div>
        </> : <p className="text-sm font-medium">{movimento.descricao}</p>}
        {(modo === "editar" ? baixado : modo === "baixa") && caixaOrigem === "HOLDING" && !entrada && <div className="space-y-1.5"><Label htmlFor="mh-saida-pagamento">Tipo de saída</Label><select id="mh-saida-pagamento" className={classeSelect} value={pagamentoDireto ? "CONTA_COTISTA" : "DGA_BRADESCO"} onChange={e => setPagamentoDireto(e.target.value === "CONTA_COTISTA")}><option value="DGA_BRADESCO">Pagamento pela conta da holding</option><option value="CONTA_COTISTA">Pagamento direto pela conta do sócio</option></select></div>}
        {mostrarBaixa && <>
          <div className="space-y-1.5"><Label htmlFor="mh-data">Data do {entrada ? "recebimento" : "pagamento"}</Label><Input id="mh-data" type="date" value={data} onChange={e => setData(e.target.value)} /></div>
          {!saidaDireta && <div className="space-y-1.5"><Label htmlFor="mh-conta">{caixaOrigem === "SHARE" ? "Conta bancária da Share" : "Conta bancária da holding"}</Label><select id="mh-conta" className={classeSelect} value={contaId} onChange={e => setContaId(e.target.value)}><option value="">Selecione a conta</option>{contas.map(c => <option key={c.id} value={c.id}>{c.banco}{c.numero_conta ? ` · ${c.numero_conta}` : ""}</option>)}</select></div>}
          <AnexosDinamicos file={arquivo} onFileChange={setArquivo} accept="application/pdf,image/*" maxSizeMb={20} label="Comprovante" existingUrl={movimento.comprovante_url} existingName={movimento.comprovante_url ? "Comprovante atual" : null} onView={url => window.open(url.startsWith("/") ? `${API_BASE}${url}` : url, "_blank", "noopener,noreferrer")} />
        </>}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </div>
      <DialogFooter><Button variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button><Button disabled={salvando || (mostrarBaixa && !saidaDireta && !contaId)} onClick={() => void salvar()}>{salvando ? "Salvando…" : modo === "baixa" ? entrada ? "Confirmar recebimento" : "Confirmar baixa" : "Salvar"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
