import { ACEITOS_DOCUMENTOS_FINANCEIROS, CAMPOS_DOCUMENTAIS_HOLDING, LIMITE_DOCUMENTO_FINANCEIRO, TIPOS_DOCUMENTAIS_HOLDING, camposDosDocumentosHolding, hoje } from "./lancamento-cotista-utils";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { type OpcaoEdicao } from "./LancamentosDespesaCotista";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CircleAlert, Plus, Building2, User, ReceiptText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import AnexosDinamicosField, { type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { Button } from "@/components/ui/button";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { CamposClienteCotista, ResponsavelClienteCotista } from "./FormularioClienteCotista";
import { CamposHoldingCotista, DocumentosHoldingCotista, ResponsavelHoldingCotista } from "./FormularioHoldingCotista";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { criarLancamentoEconomico, criarMovimentoHolding, parseValorReais, formatarCentavos, editarMovimentoHolding } from "@/lib/financeiro-share-api";
import type { OpcoesLancamento, ContaBancaria } from "@/lib/financeiro-share-api";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { allocateCentavos } from "@/lib/money";
import { opcoesFormaPagamento, opcoesPeriodicidade } from "@/data/opcoes";
import type { Periodicidade } from "@/types/financeiro";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { dividirPorSociedade, dividirPercentuais, percentualNumerico, type RateioDraft } from "./rateio";

export function NovoLancamentoCotistaDialog({
  aberto,
  aoFechar,
  opcoes,
  categoriasHolding,
  fornecedoresHolding,
  cotistasAeronave,
  aeronaveId,
  aoCriar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  opcoes: OpcoesLancamento | null;
  categoriasHolding: OpcaoEdicao[];
  fornecedoresHolding: OpcaoEdicao[];
  cotistasAeronave: CotistaAeronave[];
  aeronaveId: string;
  aoCriar: () => Promise<void>;
}) {
  const [holdingId, setHoldingId] = useState("");
  const cotistasCliente = useMemo(
    () => cotistasAeronave.filter((c) => !c.eh_holding),
    [cotistasAeronave],
  );
  const cotistasHolding = useMemo(
    () => cotistasAeronave.filter((c) => Boolean(c.eh_holding)),
    [cotistasAeronave],
  );
  const holdingsAeronave = useMemo(
    () => (opcoes?.holdings ?? []).filter((holding) => cotistasHolding.some((cotista) => cotista.holding_id === holding.id)),
    [opcoes, cotistasHolding],
  );
  const sociosDaHolding = useMemo(
    () => cotistasHolding.filter((cotista) => cotista.holding_id === holdingId),
    [cotistasHolding, holdingId],
  );
  const possuiCliente = cotistasCliente.length > 0;
  const possuiHolding = cotistasHolding.length > 0;
  const [modo, setModo] = useState<"CLIENTE" | "HOLDING">("CLIENTE");

  const [salvando, setSalvando] = useState(false);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hoje);
  const [categoriaId, setCategoriaId] = useState("");
  const [fornecedorId, setFornecedorId] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [anexosDocumentos, setAnexosDocumentos] = useState<AnexoLinha[]>([]);
  const [arquivoComprovante, setArquivoComprovante] = useState<File | null>(null);
  const [rateios, setRateios] = useState<RateioDraft[]>([]);
  const [periodicidade, setPeriodicidade] = useState<Periodicidade>("ÚNICO");

  const [fluxoCliente, setFluxoCliente] = useState<"SAIDA" | "ENTRADA">(
    "SAIDA",
  );
  const [pagoPorCotista, setPagoPorCotista] = useState("");
  const [pagoDiretamenteCliente, setPagoDiretamenteCliente] = useState(false);

  const [tipoMovimentoHold, setTipoMovimentoHold] = useState<
    "APORTE" | "DESPESA"
  >("DESPESA");
  const [pagoDiretamenteHold, setPagoDiretamenteHold] = useState(false);
  const [pagoPorSocioAporteId, setPagoPorSocioAporteId] = useState("");
  const [contaBancariaAporteId, setContaBancariaAporteId] = useState("");
  const [formaPagamentoAporte, setFormaPagamentoAporte] = useState("");

  const socioAporte = sociosDaHolding.find(
    (cotista) => cotista.id === pagoPorSocioAporteId,
  );
  const contasBancariasAporte: ContaBancaria[] = (
    opcoes?.contas_bancarias ?? []
  ).filter(
    (conta) =>
      (!conta.tipo_caixa ||
        ["HOLD", "HOLDING"].includes(conta.tipo_caixa.toUpperCase())) &&
      (!conta.holding_id || conta.holding_id === holdingId),
  );

  const inicializado = useRef<string | null>(null);
  const salvandoRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const abertoAnteriorRef = useRef(false);

  useEffect(() => {
    if (aberto && !abertoAnteriorRef.current) idempotencyKeyRef.current = null;
    abertoAnteriorRef.current = aberto;
  }, [aberto]);

  useEffect(() => {
    if (aberto && modo === "HOLDING" && categoriasHolding.length && !categoriasHolding.some((categoria) => categoria.id === categoriaId)) {
      setCategoriaId(categoriasHolding[0].id);
    }
  }, [aberto, modo, categoriasHolding, categoriaId]);

  useEffect(() => {
    if (!aberto) {
      inicializado.current = null;
      return;
    }
    if (
      !opcoes ||
      !cotistasAeronave.length ||
      inicializado.current === aeronaveId
    )
      return;
    inicializado.current = aeronaveId;
    const modoInicial = possuiCliente ? "CLIENTE" : "HOLDING";
    setModo(modoInicial);
    setErroLocal(null);
    setData(hoje());
    setDescricao("");
    setValor("");
    setObservacoes("");
    setAnexosDocumentos([]);
    setArquivoComprovante(null);
    setPeriodicidade("ÚNICO");
    setFornecedorId("");
    setFluxoCliente("SAIDA");
    setTipoMovimentoHold("DESPESA");
    setPagoDiretamenteCliente(false);
    setPagoDiretamenteHold(false);
    setPagoPorSocioAporteId(
      cotistasHolding.find(
        (cotista) => cotista.holding_id === holdingsAeronave[0]?.id,
      )?.id || "",
    );
    setContaBancariaAporteId("");
    setFormaPagamentoAporte("");
    setCategoriaId(modoInicial === "HOLDING" ? (categoriasHolding[0]?.id || "") : (opcoes.categorias[0]?.id || ""));
    setPagoPorCotista(cotistasCliente[0]?.id || "");
    setHoldingId(holdingsAeronave[0]?.id || "");
    setRateios(
      dividirPorSociedade(
        (modoInicial === "CLIENTE" ? cotistasCliente : cotistasHolding.filter((cotista) => cotista.holding_id === holdingsAeronave[0]?.id)).map(
          (c) => c.id,
        ),
        cotistasAeronave,
      ),
    );
  }, [
    aberto,
    aeronaveId,
    opcoes,
    cotistasAeronave,
    cotistasCliente,
    cotistasHolding,
    holdingsAeronave,
    possuiCliente,
    categoriasHolding,
  ]);

  const alterarModo = (proximo: "CLIENTE" | "HOLDING") => {
    if (proximo === modo) return;
    const holdingSelecionada = holdingId || holdingsAeronave[0]?.id || "";
    setModo(proximo);
    setErroLocal(null);
    setAnexosDocumentos([]);
    setArquivoComprovante(null);
    if (proximo === "HOLDING") {
      setHoldingId(holdingSelecionada);
      setCategoriaId(categoriasHolding[0]?.id || "");
    }
    setFornecedorId("");
    setRateios(
      dividirPorSociedade(
        (proximo === "CLIENTE"
          ? cotistasCliente
          : cotistasHolding.filter((cotista) => cotista.holding_id === holdingSelecionada)
        ).map(
          (c) => c.id,
        ),
        cotistasAeronave,
      ),
    );
  };
  const totalPercentual = rateios.reduce(
    (total, r) => total + (percentualNumerico(r.percentual) || 0),
    0,
  );
  const totalCentavos = parseValorReais(valor);
  const pesosRateio = rateios.map((r) => percentualNumerico(r.percentual));
  const valorPreviewRateios =
    Number.isInteger(totalCentavos) &&
    totalCentavos > 0 &&
    pesosRateio.length > 0 &&
    pesosRateio.every((p) => Number.isFinite(p) && p >= 0) &&
    pesosRateio.some((p) => p > 0)
      ? allocateCentavos(totalCentavos, pesosRateio)
      : null;

  const salvar = async () => {
    if (salvandoRef.current) return;
    const categoria = opcoes?.categorias?.find((c) => c.id === categoriaId);
    const categoriaHolding = categoriasHolding.find((c) => c.id === categoriaId);
    const categoriaAporte = categoriasHolding.find(
      (c) => c.label.trim().toLocaleUpperCase("pt-BR") === "ENTRADA BANCARIA",
    );
    const valorCentavos = parseValorReais(valor);

    setErroLocal(null);
    if (modo === "HOLDING" && anexosDocumentos.some((anexo) => anexo.uploading || (anexo.file && !anexo.url))) return setErroLocal("Aguarde o término do upload dos documentos antes de salvar.");
    if (modo === "HOLDING") {
      const destinos = anexosDocumentos.filter((anexo) => anexo.file && anexo.url).map((anexo) => CAMPOS_DOCUMENTAIS_HOLDING[anexo.tipo]?.url ?? "url_doc");
      if (new Set(destinos).size !== destinos.length) return setErroLocal("Use um arquivo por tipo documental; cada categoria tem um campo próprio no lançamento da Holding.");
    }
    if (!data) return setErroLocal("Informe a data do lançamento.");
    if (!descricao.trim()) return setErroLocal("Informe a descrição.");
    if (!Number.isInteger(valorCentavos) || valorCentavos <= 0)
      return setErroLocal("Valor inválido.");
    const aporteHolding =
      modo === "HOLDING" && tipoMovimentoHold === "APORTE";
    if (modo === "CLIENTE" && !categoria) return setErroLocal("Selecione uma categoria.");
    if (modo === "HOLDING" && !aporteHolding && !categoriaHolding)
      return setErroLocal("Selecione uma categoria da Holding.");
    if (modo === "CLIENTE" && !pagoPorCotista)
      return setErroLocal("Informe o pagador.");
    if (modo === "HOLDING" && !holdingId)
      return setErroLocal("Selecione a Holding.");
    if (aporteHolding && !socioAporte)
      return setErroLocal("Selecione o sócio que fez o aporte.");
    if (aporteHolding && !socioAporte?.socio_id)
      return setErroLocal("O sócio selecionado não está vinculado a esta aeronave.");
    if (aporteHolding && !aeronaveId)
      return setErroLocal("Selecione uma aeronave para registrar o aporte.");
    if (aporteHolding && !contaBancariaAporteId)
      return setErroLocal("Selecione a conta bancária do aporte.");
    if (aporteHolding && !formaPagamentoAporte)
      return setErroLocal("Selecione a forma de pagamento do aporte.");

    if (
      modo === "CLIENTE" ||
      (modo === "HOLDING" && tipoMovimentoHold === "DESPESA")
    ) {
      if (!rateios.length)
        return setErroLocal("Adicione ao menos um participante no rateio.");
      if (
        rateios.some(
          (r) =>
            !Number.isFinite(percentualNumerico(r.percentual)) ||
            percentualNumerico(r.percentual) <= 0 ||
            percentualNumerico(r.percentual) > 100,
        )
      )
        return setErroLocal("Informe percentuais maiores que zero e até 100%.");
      if (new Set(rateios.map((r) => r.cotista)).size !== rateios.length)
        return setErroLocal("Não repita participantes no rateio.");
      if (rateios.some((r) => !r.cotista))
        return setErroLocal("Todos os rateios precisam de um cotista/sócio.");
      if (Math.abs(totalPercentual - 100) > 0.0001)
        return setErroLocal(
          `Rateio deve somar 100%. Atual: ${totalPercentual.toFixed(4)}%`,
        );
    }

    salvandoRef.current = true;
    setSalvando(true);
    try {
      const idempotencyKey = idempotencyKeyRef.current ??= crypto.randomUUID();
      const criado = modo === "HOLDING"
        ? await criarMovimentoHolding({
            idempotency_key: idempotencyKey,
            holding_id: holdingId,
            socio_id: aporteHolding
              ? socioAporte?.socio_id || undefined
              : cotistasAeronave.find((item) => item.id === rateios[0]?.cotista)?.socio_id || undefined,
            aeronave_id: aeronaveId || undefined,
            data_emissao: data,
            data_vencimento: data,
            descricao: descricao.trim(),
            fluxo: tipoMovimentoHold === "APORTE" ? "APORTE" : "SAIDA",
            valor_centavos: valorCentavos,
            categoria_id: aporteHolding
              ? categoriaAporte?.id ?? null
              : categoriaHolding?.id ?? null,
            categoria_nome: aporteHolding
              ? "ENTRADA BANCARIA"
              : categoriaHolding?.label ?? null,
            grupo_categoria: aporteHolding ? "APORTE CLIENTE" : undefined,
            tipo_rateio: aporteHolding ? "FIXO" : "EXTRA",
            periodicidade,
            tipo_caixa: "HOLDING",
            conta_bancaria_id: aporteHolding
              ? contaBancariaAporteId
              : undefined,
            forma_pagamento: aporteHolding
              ? formaPagamentoAporte
              : undefined,
            fornecedor_id: fornecedorId || undefined,
            fornecedor_nome: fornecedoresHolding.find((f) => f.id === fornecedorId)?.label || undefined,
            pago_diretamente: pagoDiretamenteHold,
            observacoes: observacoes.trim() || undefined,
            rateios: aporteHolding && socioAporte
              ? [
                  {
                    cotista_id: socioAporte.id,
                    socio_id: socioAporte.socio_id || undefined,
                    percentual: 100,
                    valor_centavos: valorCentavos,
                  },
                ]
              : tipoMovimentoHold === "DESPESA"
                ? rateios.map((r, i) => ({
                  cotista_id: r.cotista,
                  socio_id: cotistasAeronave.find((item) => item.id === r.cotista)?.socio_id || undefined,
                  percentual: percentualNumerico(r.percentual),
                  valor_centavos: valorPreviewRateios?.[i] ?? 0,
                }))
                : [],
          })
        : await criarLancamentoEconomico({
                idempotency_key: idempotencyKey,
                fluxo: fluxoCliente,
                data_emissao: data,
                descricao: descricao.trim(),
                categoria_id: categoria?.id,
                categoria_nome: categoria?.nome,
                grupo_categoria: categoria?.grupo || undefined,
                tipo_rateio: "EXTRA",
                periodicidade,
                valor_centavos: valorCentavos,
                observacoes: observacoes.trim() || undefined,
                aeronave_id: aeronaveId || undefined,
                cotista_id: pagoPorCotista,
                pago_diretamente: pagoDiretamenteCliente,
                rateios: rateios.map((r, i) => ({
                  cotista_id: r.cotista,
                  percentual: percentualNumerico(r.percentual),
                  valor_centavos: valorPreviewRateios?.[i] ?? 0,
                })),
          });
      const lancamentoId = String(criado?.id ?? "").trim();
      if (!lancamentoId) throw new Error("O lançamento foi criado sem retornar um identificador para anexar os arquivos.");

      const falhasUpload: string[] = [];
      let urlComprovante: string | null = null;
      if (modo === "HOLDING" && arquivoComprovante) {
        try {
          urlComprovante = (await enviarAnexoDocumentoSaida(arquivoComprovante, arquivoComprovante.name, {
            origem: "lancamento",
            documentoId: lancamentoId,
          })).url;
        } catch {
          falhasUpload.push("comprovante");
        }
      }
      if (modo === "HOLDING") {
        const camposArquivos: Record<string, unknown> = {
          ...camposDosDocumentosHolding(anexosDocumentos),
          ...(urlComprovante ? { comprovante_url: urlComprovante } : {}),
        };
        if (Object.keys(camposArquivos).length) {
          try {
            await editarMovimentoHolding(lancamentoId, camposArquivos);
          } catch {
            falhasUpload.push("gravação dos documentos/comprovante");
          }
        }
      }
      if (falhasUpload.length) {
        toast.error(`Lançamento salvo, mas não foi possível anexar/gravar: ${falhasUpload.join(", ")}.`);
      } else {
        toast.success("Lançamento registrado com sucesso.");
      }
      aoFechar();
      await aoCriar();
      idempotencyKeyRef.current = null;
    } catch (error) {
      setErroLocal(
        userFacingMessage(error, "Erro ao registrar lançamento."),
      );
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  };

  const fechar = () => {
    if (salvandoRef.current) return;
    aoFechar();
  };

  return (
    <Dialog
      open={aberto}
      onOpenChange={(estado) => {
        if (!estado) fechar();
      }}
    >
      <DialogContent className="despesas-theme despesa-dialog flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-6xl sm:max-w-6xl flex-col gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 sm:w-[calc(100%-2rem)]">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-3 pr-12 sm:px-7">
          <DialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ReceiptText size={16} />
            </span>
            Novo lançamento
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Registre a despesa e defina os responsáveis pelo pagamento e pelo
            rateio.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar();
          }}
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-7">
            {erroLocal && (
              <TransientNotice status="error"><div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
              >
                <CircleAlert size={18} className="mt-0.5 shrink-0" />
                <span>{erroLocal}</span>
              </div></TransientNotice>
            )}
            <fieldset
              disabled={salvando}
              className="min-w-0 space-y-6 disabled:opacity-70"
            >
              <legend className="sr-only">Dados do lançamento</legend>
              {possuiCliente && possuiHolding ? (
                <div
                  className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-muted/30 p-1.5 sm:grid-cols-2"
                  role="group"
                  aria-label="Origem do lançamento"
                >
                  <button
                    type="button"
                    aria-pressed={modo === "CLIENTE"}
                    onClick={() => alterarModo("CLIENTE")}
                    className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${modo === "CLIENTE" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:bg-background/60"}`}
                  >
                    <User size={17} />
                    Cliente / direto
                  </button>
                  <button
                    type="button"
                    aria-pressed={modo === "HOLDING"}
                    onClick={() => alterarModo("HOLDING")}
                    className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${modo === "HOLDING" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:bg-background/60"}`}
                  >
                    <Building2 size={17} />
                    Holding / conta conjunta
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-3 text-sm font-medium">
                  {modo === "HOLDING" ? (
                    <Building2 size={17} />
                  ) : (
                    <User size={17} />
                  )}
                  {modo === "HOLDING"
                    ? "Holding / conta conjunta"
                    : "Cliente / direto"}
                </div>
              )}

              <section className="min-w-0 space-y-4">
                <div>
                  <h3 className="text-base font-semibold">Dados da despesa</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Descreva o lançamento com todos os detalhes necessários.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lancamento-descricao">
                    Descrição <span className="text-primary">*</span>
                  </Label>
                  <Textarea
                    id="lancamento-descricao"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    required
                    rows={4}
                    placeholder="Ex.: Manutenção preventiva da aeronave, incluindo revisão dos componentes e substituição dos filtros."
                    className="min-h-[112px] resize-y rounded-xl text-base leading-relaxed sm:text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    O texto será exibido por completo na lista de lançamentos.
                  </p>
                </div>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="lancamento-valor">
                      Valor (R$) <span className="text-primary">*</span>
                    </Label>
                    <Input
                      id="lancamento-valor"
                      inputMode="decimal"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      required
                      placeholder="0,00"
                      className="h-12 rounded-xl text-lg font-semibold tabular-nums"
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="lancamento-data">
                      Data <span className="text-primary">*</span>
                    </Label>
                    <Input
                      id="lancamento-data"
                      type="date"
                      value={data}
                      onChange={(e) => setData(e.target.value)}
                      required
                      className="h-12 min-w-0 rounded-xl text-base sm:text-sm"
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="lancamento-periodicidade">Periodicidade</Label>
                    <Select value={periodicidade} onValueChange={(value) => setPeriodicidade(value as Periodicidade)}>
                      <SelectTrigger id="lancamento-periodicidade" className="h-12 min-w-0 rounded-xl">
                        <SelectValue placeholder="Selecione a periodicidade" />
                      </SelectTrigger>
                      <SelectContent className="despesas-theme despesa-dialog max-h-72">
                        {opcoesPeriodicidade.map((opcao) => (
                          <SelectItem key={opcao.id} value={opcao.id}>{opcao.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {modo === "CLIENTE" ? (
                    <CamposClienteCotista
                      categorias={opcoes?.categorias ?? []}
                      categoriaId={categoriaId}
                      onCategoriaChange={setCategoriaId}
                      fluxo={fluxoCliente}
                      onFluxoChange={setFluxoCliente}
                    />
                  ) : (
                    <CamposHoldingCotista
                      aporte={tipoMovimentoHold === "APORTE"}
                      categorias={categoriasHolding}
                      categoriaId={categoriaId}
                      onCategoriaChange={setCategoriaId}
                      fornecedores={fornecedoresHolding}
                      fornecedorId={fornecedorId}
                      onFornecedorChange={setFornecedorId}
                      tipoMovimento={tipoMovimentoHold}
                      onTipoMovimentoChange={setTipoMovimentoHold}
                    />
                  )}
                </div>
              </section>

              {modo === "HOLDING" && (
                <DocumentosHoldingCotista
                  anexos={anexosDocumentos}
                  onAnexosChange={setAnexosDocumentos}
                  comprovante={arquivoComprovante}
                  onComprovanteChange={setArquivoComprovante}
                />
              )}

              {modo === "CLIENTE" ? (
                <ResponsavelClienteCotista
                  cotistas={cotistasCliente}
                  pagadorId={pagoPorCotista}
                  onPagadorChange={setPagoPorCotista}
                  pagoDiretamente={pagoDiretamenteCliente}
                  onPagoDiretamenteChange={setPagoDiretamenteCliente}
                />
              ) : (
                <ResponsavelHoldingCotista
                  holdings={holdingsAeronave}
                  holdingId={holdingId}
                  onHoldingChange={(value) => {
                    setHoldingId(value);
                    setPagoPorSocioAporteId(cotistasHolding.find((cotista) => cotista.holding_id === value)?.id || "");
                    setRateios(dividirPorSociedade(cotistasHolding.filter((cotista) => cotista.holding_id === value).map((cotista) => cotista.id), cotistasAeronave));
                  }}
                  ehDespesa={tipoMovimentoHold === "DESPESA"}
                  pagoDiretamente={pagoDiretamenteHold}
                  onPagoDiretamenteChange={setPagoDiretamenteHold}
                  socios={sociosDaHolding}
                  socioAporteId={pagoPorSocioAporteId}
                  onSocioAporteChange={setPagoPorSocioAporteId}
                  contasBancarias={contasBancariasAporte}
                  contaBancariaId={contaBancariaAporteId}
                  onContaBancariaChange={setContaBancariaAporteId}
                  formaPagamento={formaPagamentoAporte}
                  onFormaPagamentoChange={setFormaPagamentoAporte}
                  socioAporteNome={socioAporte?.nome}
                />
              )}

              {(modo === "CLIENTE" || tipoMovimentoHold === "DESPESA") && (
                <section className="min-w-0 space-y-4 border-t border-border pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">
                        Divisão da despesa
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Defina a participação de cada{" "}
                        {modo === "CLIENTE" ? "cotista" : "sócio"}.
                      </p>
                    </div>
                    <span
                      aria-live="polite"
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums ${Math.abs(totalPercentual - 100) <= 0.0001 ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}
                    >
                      {totalPercentual.toLocaleString("pt-BR", {
                        maximumFractionDigits: 4,
                      })}
                      % de 100%
                    </span>
                  </div>
                  <div className="space-y-3">
                    {rateios.map((rateio, index) => (
                      <div
                        key={index}
                        className="grid min-w-0 grid-cols-[minmax(0,1fr)_44px] items-end gap-3 rounded-xl border border-border bg-muted/10 p-3 sm:grid-cols-[minmax(0,1fr)_120px_44px] sm:p-4"
                      >
                        <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1">
                          <Label
                            htmlFor={`rateio-cotista-${index}`}
                            className="text-xs text-muted-foreground"
                          >
                            {modo === "CLIENTE" ? "Cotista" : "Sócio"}{" "}
                            {index + 1}
                          </Label>
                          <SearchableCombobox
                            id={`rateio-cotista-${index}`}
                            items={(modo === "CLIENTE" ? cotistasCliente : sociosDaHolding)
                              .filter((cotista) => !rateios.some((linha, li) => li !== index && linha.cotista === cotista.id))
                              .map((cotista) => ({ id: cotista.id, label: cotista.nome }))}
                            value={rateio.cotista}
                            onChange={(value) =>
                              setRateios((atual) =>
                                atual.map((linha, li) =>
                                  li === index ? { ...linha, cotista: value } : linha,
                                ),
                              )
                            }
                            placeholder="Selecione"
                            searchPlaceholder={`Buscar ${modo === "CLIENTE" ? "cotista" : "sócio"}...`}
                            className="h-11 rounded-lg bg-background"
                            popoverClassName="despesas-theme despesa-dialog"
                          />
                        </div>
                        <div className="min-w-0 space-y-2">
                          <Label
                            htmlFor={`rateio-percentual-${index}`}
                            className="text-xs text-muted-foreground"
                          >
                            Participação (%)
                          </Label>
                          <Input
                            id={`rateio-percentual-${index}`}
                            inputMode="decimal"
                            value={rateio.percentual}
                            onChange={(e) =>
                              setRateios((atual) =>
                                atual.map((linha, li) =>
                                  li === index
                                    ? { ...linha, percentual: e.target.value }
                                    : linha,
                                ),
                              )
                            }
                            className="h-11 rounded-lg bg-background text-base sm:text-sm"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={rateios.length === 1}
                          aria-label={`Remover participante ${index + 1}`}
                          onClick={() =>
                            setRateios((atual) =>
                              atual.filter((_, li) => li !== index),
                            )
                          }
                          className="h-11 w-11 rounded-lg text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 size={17} />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                    <p className="text-xs font-semibold">
                      Prévia do valor rateado por participante
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {rateios.map((rateio, index) => {
                        const pessoa = (
                          modo === "CLIENTE" ? cotistasCliente : sociosDaHolding
                        ).find((item) => item.id === rateio.cotista);
                        return (
                          <div
                            key={`${rateio.cotista}-${index}`}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="min-w-0 truncate text-muted-foreground">
                              {pessoa?.nome ||
                                `${modo === "CLIENTE" ? "Cotista" : "Sócio"} ${index + 1}`}{" "}
                              · {rateio.percentual || "0"}%
                            </span>
                            <strong className="shrink-0 tabular-nums">
                              {valorPreviewRateios
                                ? formatarCentavos(valorPreviewRateios[index])
                                : "—"}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                    {valorPreviewRateios &&
                      valorPreviewRateios.some(
                        (parte) => parte !== valorPreviewRateios[0],
                      ) && (
                        <p className="mt-2 text-[11px] text-muted-foreground">
                          Os centavos residuais são distribuídos para que a soma
                          seja exatamente o valor total da despesa.
                        </p>
                      )}
                    {pagoDiretamenteCliente && modo === "CLIENTE" && (
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        O pagador indicado permanece responsável pelo pagamento
                        integral; os demais rateios registram apenas sua parte e
                        continuam sem valor pago.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        rateios.length >=
                        (modo === "CLIENTE" ? cotistasCliente : sociosDaHolding).length
                      }
                      onClick={() =>
                        setRateios((atual) => [
                          ...atual,
                          { cotista: "", percentual: "0" },
                        ])
                      }
                      className="h-10 gap-2 rounded-xl border-dashed text-xs"
                    >
                      <Plus size={16} />
                      Adicionar participante
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        setRateios((atual) =>
                          dividirPercentuais(atual.map((r) => r.cotista)),
                        )
                      }
                      className="h-10 rounded-xl text-xs"
                    >
                      Dividir igualmente
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        setRateios((atual) =>
                          dividirPorSociedade(
                            atual.map((r) => r.cotista),
                            cotistasAeronave,
                          ),
                        )
                      }
                      className="h-10 rounded-xl text-xs"
                    >
                      Dividir pela sociedade
                    </Button>
                  </div>
                </section>
              )}
              <section className="space-y-2 border-t border-border pt-5">
                <Label htmlFor="lancamento-observacoes">
                  Observações{" "}
                  <span className="font-normal text-muted-foreground">
                    (opcional)
                  </span>
                </Label>
                <Textarea
                  id="lancamento-observacoes"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Informações complementares para conferência."
                  className="resize-y rounded-xl text-base leading-relaxed sm:text-sm"
                />
              </section>
            </fieldset>
          </div>
          <DialogFooter className="shrink-0 gap-3 border-t border-border bg-muted/20 px-5 py-4 sm:items-center sm:px-7">
            <div className="min-w-0 text-left sm:mr-auto">
              <p className="text-xs text-muted-foreground">
                Valor do lançamento
              </p>
              <p className="break-words text-lg font-semibold tabular-nums">
                {formatarCentavos(
                  Number.isFinite(parseValorReais(valor))
                    ? parseValorReais(valor)
                    : 0,
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={fechar}
              disabled={salvando}
              className="h-11 rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                salvando ||
                !opcoes ||
                !(modo === "CLIENTE" ? possuiCliente : possuiHolding)
              }
              className="despesa-primary h-11 gap-2 rounded-xl px-5"
              style={{
                backgroundColor: "rgba(9, 50, 71, 1)",
                borderColor: "rgba(6, 54, 78, 1)",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              {salvando ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Check size={17} />
              )}
              {salvando ? "Registrando…" : "Registrar lançamento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
