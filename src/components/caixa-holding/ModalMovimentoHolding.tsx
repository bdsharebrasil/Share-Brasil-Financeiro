import "@/components/financeiro-design/baixa-dialog.css";
import { BaixaResumo } from "@/components/financeiro-design/BaixaResumo";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import VisualizadorArquivoPerfil, { type ArquivoPerfil } from "@/components/VisualizadorArquivoPerfil";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { userFacingMessage } from "@/lib/errors";
import { FileText } from "lucide-react";
import {
  buscarOpcoesCaixaHolding,
  buscarOpcoesFinanceiroShare,
  darBaixaMovimentoHolding,
  buscarRateiosMovimentoHolding,
  editarLancamento,
  editarMovimentoHolding,
  type ContaBancaria,
  type MovimentoHoldingPendente,
  type RateioCaixaHolding,
} from "@/lib/financeiro-share-api";
import { parseReaisToCentavos } from "@/lib/money";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { movimentoEhEntradaHolding } from "./movimentos";
import { rotaProxyDocumentoPublico } from "@/lib/documentos-financeiros";
import { EnviarEmailClienteDialog, type AnexoEmail } from "@/components/dashboard/financeiro/EnviarEmailClienteDialog";

type Props = {
  movimento: MovimentoHoldingPendente;
  modo: "editar" | "baixa";
  legado?: boolean;
  caixaOrigem?: "SHARE" | "HOLDING";
  aoFechar: () => void;
  aoSalvar: () => Promise<void>;
};

const FLUXOS = { SAIDA: "Saída", ENTRADA: "Entrada", APORTE: "Aporte", ESTORNO: "Estorno", REEMBOLSO: "Reembolso" };
const TIPOS_RATEIO = { FIXO: "Fixo", VARIAVEL_POR_VOO: "Variável por voo", VARIAVEL_POR_HORA: "Variável por hora", VARIAVEL_POR_USO: "Variável por uso", EXTRA: "Extra" };
const PERIODICIDADES = ["ÚNICO", "EVENTUAL", "MENSAL", "BIMESTRAL", "TRIMESTRAL", "SEMESTRAL", "ANUAL", "A CADA 50 H", "A CADA 100 H"];
type LinhaRateioEdicao = RateioCaixaHolding & { percentualTexto: string; valorTexto: string };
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
  const reembolsoTripulante = movimento.id.startsWith("relatorio-holding-reembolso:");
  const origemInicial = reembolsoTripulante ? "HOLDING" : editando && movimento.conta_tipo_caixa?.toUpperCase() === "SHARE" ? "SHARE" : caixaOrigem;
  const mostrarPagamento = !vinculado && (!editando || baixado);
  const [descricao, setDescricao] = useState(movimento.descricao);
  const [fluxo, setFluxo] = useState(fluxoOriginal);
  const [valor, setValor] = useState((movimento.valor_centavos / 100).toFixed(2).replace(".", ","));
  const [tipoRateio, setTipoRateio] = useState("FIXO");
  const [rateios, setRateios] = useState<LinhaRateioEdicao[]>([]);
  const [carregandoRateios, setCarregandoRateios] = useState(false);
  const [periodicidade, setPeriodicidade] = useState<string>(movimento.periodicidade || "EVENTUAL");
  const [categoriaNome, setCategoriaNome] = useState(movimento.categoria_nome || "");
  const [fornecedorNome, setFornecedorNome] = useState(movimento.fornecedor_nome || "");
  const [observacoes, setObservacoes] = useState(movimento.observacoes || "");
  const [numeroDoc, setNumeroDoc] = useState(movimento.numero_doc || "");
  const [numeroNf, setNumeroNf] = useState(movimento.numero_nf || "");
  const [numeroRecibo, setNumeroRecibo] = useState(movimento.numero_recibo || "");
  const [numeroBoleto, setNumeroBoleto] = useState(movimento.numero_boleto || "");
  const [numeroDemonstrativo, setNumeroDemonstrativo] = useState(movimento.numero_demonstrativo || "");
  const [emissao, setEmissao] = useState(movimento.data_emissao?.slice(0, 10) || "");
  const [vencimento, setVencimento] = useState(movimento.data_vencimento?.slice(0, 10) || "");
  const [data, setData] = useState(editando ? dataOriginal : dataOriginal || HOJE.format());
  const [contaId, setContaId] = useState(contaOriginal);
  const [origemPagamento, setOrigemPagamento] = useState<"SHARE" | "HOLDING">(origemInicial);
  const [pagamentoDireto, setPagamentoDireto] = useState(diretoOriginal);
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [baixaConcluida, setBaixaConcluida] = useState(false);
  const [emailAberto, setEmailAberto] = useState(false);
  const [comprovanteUrlSalvo, setComprovanteUrlSalvo] = useState<string | null>(movimento.comprovante_url || null);
  const entrada = movimentoEhEntradaHolding(fluxo);
  const caixaConta = origemPagamento;
  const permiteDireto = !reembolsoTripulante && caixaConta === "HOLDING" && !entrada && !legado;
  const saidaDireta = permiteDireto && pagamentoDireto;
  const mudouConta = contaId !== contaOriginal;
  const mudouData = data !== dataOriginal;
  const mudouDireto = !legado && caixaConta === "HOLDING" && saidaDireta !== diretoOriginal;

  useEffect(() => {
    if (legado) return;
    let ativo = true;
    setCarregandoRateios(true);
    void buscarRateiosMovimentoHolding(movimento.id).then((linhas) => {
      if (!ativo) return;
      const inicial = linhas.map((linha) => ({
        ...linha,
        percentualTexto: String(linha.percentual_uso ?? linha.percentual_sociedade ?? 0),
        valorTexto: (linha.valor_rateado_centavos / 100).toFixed(2).replace(".", ","),
      }));
      setRateios(inicial);
      if (linhas[0]?.tipo_rateio) setTipoRateio(String(linhas[0].tipo_rateio).toUpperCase());
    }).catch((cause) => {
      if (ativo) setErro(userFacingMessage(cause, "Não foi possível carregar o rateio por sócio."));
    }).finally(() => { if (ativo) setCarregandoRateios(false); });
    return () => { ativo = false; };
  }, [legado, movimento.id]);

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

  const resumoRateio = useMemo(() => {
    const valores = rateios.map((linha) => parseReaisToCentavos(linha.valorTexto));
    const percentuais = rateios.map((linha) => Number(linha.percentualTexto.replace(",", ".")));
    return {
      somaCentavos: valores.reduce((soma, item) => soma + (Number.isSafeInteger(item) ? item : 0), 0),
      somaPercentual: percentuais.reduce((soma, item) => soma + (Number.isFinite(item) ? item : 0), 0),
      valoresValidos: valores.every((item) => Number.isSafeInteger(item) && item > 0),
      percentuaisValidos: percentuais.every((item) => Number.isFinite(item) && item > 0),
    };
  }, [rateios]);
  const valorTotalCentavos = parseReaisToCentavos(valor);
  const rateioValido = rateios.length > 0 && resumoRateio.valoresValidos && resumoRateio.percentuaisValidos
    && resumoRateio.somaCentavos === valorTotalCentavos && Math.abs(resumoRateio.somaPercentual - 100) <= 0.01;
  const rateioBloqueado = baixado || Number(movimento.pago_centavos || 0) > 0;
  const anexosDocumento = [
    ...(movimento.documentos ?? []).map((documento) => ({ rotulo: [documento.tipo, documento.numero].filter(Boolean).join(" "), url: documento.url })),
    { rotulo: "Documento", url: movimento.url_doc },
    { rotulo: "Nota fiscal", url: movimento.url_nf },
    { rotulo: "Recibo", url: movimento.url_recibo },
    { rotulo: "Boleto", url: movimento.url_boleto },
    { rotulo: "Demonstrativo", url: movimento.url_demonstrativo },
  ].filter((anexo): anexo is { rotulo: string; url: string } => Boolean(anexo.url))
    .filter((anexo, indice, lista) => lista.findIndex((item) => item.url === anexo.url) === indice);
  const numerosDocumento = [...new Set([
    ...(movimento.documentos ?? []).map((documento) => documento.numero),
    movimento.numero_doc,
    movimento.numero_nf,
    movimento.numero_recibo,
    movimento.numero_boleto,
    movimento.numero_demonstrativo,
  ].map((numero) => numero?.trim()).filter((numero): numero is string => Boolean(numero)))];
  const anexosEmail: AnexoEmail[] = [
    ...anexosDocumento.map((anexo) => ({ id: anexo.url, url: anexo.url, label: anexo.rotulo, filename: anexo.rotulo })),
    ...(comprovanteUrlSalvo ? [{ id: comprovanteUrlSalvo, url: comprovanteUrlSalvo, label: "Comprovante de pagamento", filename: "comprovante-pagamento" }] : []),
  ].filter((anexo, indice, lista) => lista.findIndex((item) => item.id === anexo.id) === indice);
  const socioEmail = (movimento as MovimentoHoldingPendente & { socio_email?: string | null }).socio_email || "";
  const dataPagamentoEmail = data || movimento.data_pagamento?.slice(0, 10) || "";
  const contaEmail = contas.find((conta) => conta.id === contaId)?.nome || movimento.conta_bancaria_nome || "Bradesco";
  const valorEmail = (movimento.valor_centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const assuntoEmail = `Comunicado de Pagamento | ${movimento.holding_nome || "Holding"} | ${movimento.descricao || "Despesa"}`;
  const mensagemEmail = `Prezados,\n\nInformamos que foi realizado o pagamento da despesa abaixo, por meio da conta bancária Bradesco.\n\nDEMONSTRATIVO DA DESPESA\n\n- Holding: ${movimento.holding_nome || "—"}\n- Descrição: ${movimento.descricao || "—"}\n- Fornecedor / Favorecido: ${movimento.fornecedor_nome || "—"}\n- Data do pagamento: ${dataPagamentoEmail ? new Date(`${dataPagamentoEmail}T12:00:00`).toLocaleDateString("pt-BR") : "—"}\n- Valor pago: R$ ${valorEmail}\n- Forma de pagamento: ${movimento.forma_pagamento || "—"}\n- Conta de origem: ${contaEmail}\n- Referência: ${movimento.data_emissao ? new Date(`${movimento.data_emissao.slice(0, 7)}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : "—"}\n\nSTATUS: PAGAMENTO EFETUADO\n\nO comprovante bancário da transação segue anexado a este e-mail, juntamente com o demonstrativo da despesa, para fins de registro, transparência e acompanhamento financeiro.\nEm caso de dúvidas ou necessidade de esclarecimentos, nossa equipe permanece à disposição.\nAtenciosamente,`;

  const secaoRateio = (
    <section aria-label="Rateio da movimentação por sócio" className="space-y-3 rounded-lg border border-border p-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-tipo-rateio`}>Tipo de rateio</Label>
        <select id={`${id}-tipo-rateio`} className={SELECT} value={tipoRateio} disabled={rateioBloqueado || carregandoRateios} onChange={(e) => setTipoRateio(e.target.value)}>
          {Object.entries(TIPOS_RATEIO).map(([chave, rotulo]) => <option key={chave} value={chave}>{rotulo}</option>)}
        </select>
      </div>
      <p className="text-xs text-muted-foreground">A soma dos valores deve ser igual ao total; os percentuais devem fechar em 100%.</p>
      {carregandoRateios ? <p className="text-sm text-muted-foreground">Carregando rateios…</p> : rateios.length ? (
        <div className="space-y-2">
          {rateios.map((linha, indice) => (
            <div key={linha.id} className="grid grid-cols-[minmax(0,1fr)_5rem_7rem] items-end gap-2">
              <div className="min-w-0"><Label htmlFor={`${id}-socio-${indice}`}>Sócio</Label><Input id={`${id}-socio-${indice}`} value={linha.socio_nome || "Sócio"} disabled /></div>
              <div><Label htmlFor={`${id}-percentual-${indice}`}>%</Label><Input id={`${id}-percentual-${indice}`} inputMode="decimal" value={linha.percentualTexto} disabled={rateioBloqueado} onChange={(e) => setRateios((atual) => atual.map((item, i) => i === indice ? { ...item, percentualTexto: e.target.value } : item))} /></div>
              <div><Label htmlFor={`${id}-valor-socio-${indice}`}>Valor (R$)</Label><Input id={`${id}-valor-socio-${indice}`} inputMode="decimal" value={linha.valorTexto} disabled={rateioBloqueado} onChange={(e) => setRateios((atual) => atual.map((item, i) => i === indice ? { ...item, valorTexto: e.target.value } : item))} /></div>
            </div>
          ))}
          <p className={`text-xs ${rateioValido ? "text-muted-foreground" : "text-destructive"}`} aria-live="polite">
            Rateado: {(resumoRateio.somaCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · {resumoRateio.somaPercentual.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
            {rateioBloqueado && " · bloqueado após pagamento confirmado"}
          </p>
        </div>
      ) : <p className="text-sm text-muted-foreground">Não há rateio por sócio neste movimento.</p>}
    </section>
  );

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    const rateioPayload = {
      tipo_rateio: tipoRateio,
      rateios: rateios.map((linha) => ({
        socio_id: linha.socio_id,
        percentual_uso: Number(linha.percentualTexto.replace(",", ".")),
        valor_rateado_centavos: parseReaisToCentavos(linha.valorTexto),
      })),
    };
    try {
      if (!editando && (!data || (!saidaDireta && !contaId))) throw new Error("Informe a data e a conta do pagamento ou recebimento.");
      const centavos = parseReaisToCentavos(valor);
      if (editando && (!descricao.trim() || !emissao || !Number.isSafeInteger(centavos) || centavos <= 0)) {
        throw new Error("Informe a descrição, a emissão e um valor válido.");
      }
      if (!legado && !vinculado && rateios.length && !rateioBloqueado && !rateioValido) {
        throw new Error("O rateio precisa somar o valor total e 100% entre os sócios.");
      }
      const comprovanteUrl = arquivo
        ? (await enviarAnexoDocumentoSaida(arquivo, arquivo.name, { origem: "lancamento", documentoId: movimento.id })).url
        : undefined;
      if (editando) {
        await (legado ? editarLancamento : editarMovimentoHolding)(movimento.id, {
          descricao: descricao.trim(),
          data_emissao: emissao,
          data_vencimento: vencimento || null,
          periodicidade,
          categoria_nome: categoriaNome.trim() || null,
          fornecedor_nome: fornecedorNome.trim() || null,
          observacoes: observacoes.trim() || null,
          numero_doc: numeroDoc.trim() || null,
          numero_nf: numeroNf.trim() || null,
          numero_recibo: numeroRecibo.trim() || null,
          numero_boleto: numeroBoleto.trim() || null,
          numero_demonstrativo: numeroDemonstrativo.trim() || null,
          ...(!vinculado ? { fluxo, valor_centavos: centavos } : {}),
          ...(mostrarPagamento && mudouData ? { data_pagamento: data } : {}),
          ...(mostrarPagamento && (mudouConta || mudouDireto) ? { conta_bancaria_id: saidaDireta ? null : contaId } : {}),
          ...(mostrarPagamento && mudouDireto ? { pago_diretamente: saidaDireta } : {}),
          ...(!vinculado && !rateioBloqueado && rateios.length ? rateioPayload : {}),
          ...(comprovanteUrl ? { comprovante_url: comprovanteUrl } : {}),
        });
      } else {
        if (!legado && !rateioBloqueado && rateios.length) {
          await editarMovimentoHolding(movimento.id, rateioPayload);
        }
        await darBaixaMovimentoHolding(movimento.id, {
          dataPagamento: data,
          contaBancariaId: saidaDireta ? "" : contaId,
          formaPagamento: movimento.forma_pagamento || "TRANSFERENCIA",
          comprovanteUrl,
          caixaOrigem: caixaConta,
          pagoDiretamente: saidaDireta,
        });
        setComprovanteUrlSalvo(comprovanteUrl || movimento.comprovante_url || null);
        setBaixaConcluida(true);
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
    <>
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) aoFechar(); }}>
      <DialogContent aria-busy={salvando} onEscapeKeyDown={event => { if (salvando) event.preventDefault(); }} onPointerDownOutside={event => { if (salvando) event.preventDefault(); }} className={editando ? "max-h-[90dvh] overflow-y-auto sm:max-w-lg" : "despesas-theme baixa-dialog"}>
        <DialogHeader className={editando ? undefined : "baixa-header"}>
          <DialogTitle className={editando ? undefined : "baixa-titulo"}>{editando ? "Editar movimento da holding" : entrada ? "Registrar recebimento" : "Registrar pagamento"}</DialogTitle>
          <DialogDescription>
            {vinculado ? "O valor e a baixa estão vinculados a um recebimento em Recibos e NFs Saída." : movimento.holding_nome || "Movimento da holding"}
          </DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} onSubmit={(evento) => void salvar(evento)} className={editando ? "space-y-4" : "baixa-body"}>
          <fieldset disabled={salvando} className="min-w-0 space-y-3">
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
                    {!(fluxoOriginal in FLUXOS) && <option value={fluxoOriginal}>{rotuloFinanceiro(fluxoOriginal)}</option>}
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
                <div className="space-y-1.5"><Label htmlFor={`${id}-periodicidade`}>Periodicidade</Label>
                  <select id={`${id}-periodicidade`} className={SELECT} value={periodicidade} onChange={(e) => setPeriodicidade(e.target.value)}>
                    {!PERIODICIDADES.includes(periodicidade) && <option value={periodicidade}>{rotuloFinanceiro(periodicidade)}</option>}
                    {PERIODICIDADES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-categoria`}>Categoria</Label><Input id={`${id}-categoria`} value={categoriaNome} onChange={(e) => setCategoriaNome(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-fornecedor`}>Fornecedor / favorecido</Label><Input id={`${id}-fornecedor`} value={fornecedorNome} onChange={(e) => setFornecedorNome(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-documento`}>Documento</Label><Input id={`${id}-documento`} value={numeroDoc} onChange={(e) => setNumeroDoc(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-nota`}>Nota fiscal</Label><Input id={`${id}-nota`} value={numeroNf} onChange={(e) => setNumeroNf(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-recibo`}>Recibo</Label><Input id={`${id}-recibo`} value={numeroRecibo} onChange={(e) => setNumeroRecibo(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-boleto`}>Boleto</Label><Input id={`${id}-boleto`} value={numeroBoleto} onChange={(e) => setNumeroBoleto(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor={`${id}-demonstrativo`}>Demonstrativo</Label><Input id={`${id}-demonstrativo`} value={numeroDemonstrativo} onChange={(e) => setNumeroDemonstrativo(e.target.value)} /></div>
                <div className="space-y-1.5 sm:col-span-2"><Label htmlFor={`${id}-observacoes`}>Observações</Label><Input id={`${id}-observacoes`} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} /></div>
              </div>
            </>
          ) : <BaixaResumo descricao={movimento.descricao || "Movimento da holding"} detalhe={movimento.holding_nome || undefined}
            valor={(Number(movimento.valor_centavos) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            vencimento={movimento.data_vencimento?.slice(0, 10).split("-").reverse().join("/") || "—"}
            categoria={movimento.categoria_nome || "—"} situacao={movimento.status} />}

          {!editando && (
            <section aria-label="Documento da movimentação" className="baixa-campo-inteiro space-y-3 rounded-xl border border-border bg-background/40 p-3">
              <div>
                <span className="baixa-rotulo">Número do documento</span>
                <p className="text-sm font-medium">{numerosDocumento.join(" · ") || "Não informado"}</p>
              </div>
              <div>
                <span className="baixa-rotulo">Anexos</span>
                {anexosDocumento.length ? (
                  <div className="flex flex-wrap gap-2">
                    {anexosDocumento.map((anexo) => (
                      <button key={anexo.url} type="button" onClick={() => setArquivoAberto({ url: anexo.url, nome: anexo.rotulo, pessoal: false, direto: /^https:\/\//i.test(anexo.url) && !rotaProxyDocumentoPublico(anexo.url) })}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent">
                        <FileText size={14} aria-hidden="true" />{anexo.rotulo}
                      </button>
                    ))}
                  </div>
                ) : <p className="text-xs text-muted-foreground">Nenhum anexo vinculado.</p>}
              </div>
            </section>
          )}

          {!legado && !vinculado && secaoRateio}

          {mostrarPagamento && (
            <div className={editando ? "space-y-3" : "baixa-campos"}>
              {!reembolsoTripulante && !editando && caixaOrigem === "HOLDING" && !entrada && (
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
              <AnexosDinamicos inline className="baixa-campo-inteiro rounded-xl border border-border bg-background/40 p-3" file={arquivo} onFileChange={setArquivo} accept="application/pdf,image/*" maxSizeMb={20} label="Comprovante"
                existingUrl={movimento.comprovante_url} existingName={movimento.comprovante_url ? "Comprovante atual" : null}
                onView={(url) => setArquivoAberto({ url, nome: "Comprovante", pessoal: false })} />
            </div>
          )}
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          </fieldset>
        </form>
          <DialogFooter className={editando ? undefined : "baixa-footer"}>
            <Button type="button" variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button>
            {!editando && baixaConcluida && anexosEmail.length > 0 && <Button type="button" variant="secondary" onClick={() => setEmailAberto(true)}><FileText size={15} aria-hidden="true" /> Enviar por e-mail</Button>}
            <Button type="submit" form={`${id}-form`} disabled={salvando || carregandoRateios || (!legado && !vinculado && rateios.length > 0 && !rateioBloqueado && !rateioValido)}>{salvando ? "Salvando…" : editando ? "Salvar" : "Confirmar baixa"}</Button>
          </DialogFooter>
      </DialogContent>
    </Dialog>
    <VisualizadorArquivoPerfil
      arquivo={arquivoAberto}
      onClose={() => setArquivoAberto(null)}
    />
    <EnviarEmailClienteDialog
      open={emailAberto}
      onOpenChange={setEmailAberto}
      destinatarioInicial={socioEmail}
      assuntoSugerido={assuntoEmail}
      mensagemSugerida={mensagemEmail}
      anexos={anexosEmail}
      referencias={[movimento.id]}
      exigirAnexo
      envioExtra={{ nome_destinatario: movimento.socio_nome || undefined, cotista_id: movimento.socio_id || undefined }}
    />
    </>
  );
}
