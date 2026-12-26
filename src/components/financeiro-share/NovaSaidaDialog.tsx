import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Layers, Plane, Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import AnexosDinamicosField, { anexoTipoLabel, type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { opcoesPeriodicidade } from "@/data/opcoes";
import type { Periodicidade } from "@/types/financeiro";
import { sugerirPeriodicidadeCategoria } from "@/lib/categoria-periodicidade";
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";
import type { Lancamento } from "@/components/financeiro-share/tipos";
import {
  anexarDocumentoLancamento,
  criarDespesa,
  darBaixaFinanceiroShare,
  editarLancamento,
  type CategoriaCaixaShare,
  type ContaBancaria,
  type FornecedorLancamento,
} from "@/lib/financeiro-share-api";
import {
  buscarAeronavesShare,
  buscarCotistasAeronave,
  type AeronaveShare,
  type CotistaAeronave,
} from "@/lib/colaborador-api";
import {
  buscarOpcoesNotasSaida,
  enviarAnexoDocumentoSaida,
  type CategoriaDespesaOpcao,
} from "@/lib/nfSaidaApi";
import { allocateCentavos, formatCentavos } from "@/lib/money";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import { userFacingMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  ACCEPT_ANEXO_LANCAMENTO,
  FORMAS_BAIXA,
  INPUT_CLASS,
  LABEL_CLASS,
  LIMITE_ANEXO_LANCAMENTO,
  SELECT_ITEM_CLASS,
  SELECT_TRIGGER_CLASS,
  camposDosDocumentos,
  formatarTextoUi,
  sanitizarDigitacao,
} from "@/components/financeiro-share/NovoLancamentoShareDialog";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

const GRUPOS_DESPESA_EMPRESA = [
  "DESPESAS EMPRESA",
  "DESPESAS PARTICULARES",
  "IMPOSTOS",
  "FOLHA DE PAGAMENTO",
];
const GRUPO_REEMBOLSAVEL = "DESPESAS REEMBOLSÁVEIS";
const OPCOES_PAGO_POR = ["FINANCEIRO MASTER", "GESTOR MASTER", "OUTRO"];
const TIPOS_RATEIO = [
  { id: "FIXO", label: "FIXO" },
  { id: "VARIAVEL_POR_VOO", label: "VARIÁVEL POR VOO" },
  { id: "VARIAVEL_POR_HORA", label: "VARIÁVEL POR HORA" },
  { id: "VARIAVEL_POR_USO", label: "VARIÁVEL POR USO" },
  { id: "EXTRA", label: "EXTRA" },
];
const CAMPOS_SUBCATEGORIA = ["subcategoria_1", "subcategoria_2", "subcategoria_3", "subcategoria_4"] as const;
const BORDA_CLIENTE = "border border-[#d0021b]";

export type TipoNovaSaida = "EMPRESA" | "CLIENTE";

type OpcaoCategoria = { valor: string; nome: string };
type LinhaRateio = { id: string; cotistaId: string; percentual: string };

let sequenciaLinhaRateio = 0;

function ehCategoriaDeSaida(categoria: CategoriaCaixaShare) {
  const tipo = String(categoria.tipo ?? "").trim().toUpperCase();
  return !tipo || tipo === "DESPESA" || tipo === "SAIDA";
}

function lerPercentual(valor: string) {
  return Number(valor.replace(",", ".")) || 0;
}

type Props = {
  tipo: TipoNovaSaida;
  aoFechar: () => void;
  aoCriar: (lancamento: Lancamento) => void;
  categorias: CategoriaCaixaShare[];
  fornecedores: FornecedorLancamento[];
  contasBancarias: ContaBancaria[];
};

export function NovaSaidaDialog({
  tipo,
  aoFechar,
  aoCriar,
  categorias,
  fornecedores,
  contasBancarias,
}: Props) {
  const cliente = tipo === "CLIENTE";
  const botaoCliente = cliente ? BORDA_CLIENTE : "";
  const [salvando, setSalvando] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const [pago, setPago] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [fornecedorId, setFornecedorId] = useState("");
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [categoriaValor, setCategoriaValor] = useState("");
  const [categoriaShareClienteId, setCategoriaShareClienteId] = useState("");
  const [categoriaClienteSelecionadaId, setCategoriaClienteSelecionadaId] = useState("");
  const [subcategoriaCampo, setSubcategoriaCampo] = useState("");
  const [periodicidade, setPeriodicidade] = useState<Periodicidade>("ÚNICO");
  const [dataEmissao, setDataEmissao] = useState(() => new Date().toISOString().slice(0, 10));
  const [dataVencimento, setDataVencimento] = useState("");
  const [dataPagamento, setDataPagamento] = useState("");
  const [contaBancariaId, setContaBancariaId] = useState("nenhuma");
  const [formaPagamento, setFormaPagamento] = useState("nenhuma");
  const [pagoPorOpcao, setPagoPorOpcao] = useState("");
  const [pagoPorOutro, setPagoPorOutro] = useState("");
  const [anexos, setAnexos] = useState<AnexoLinha[]>([]);
  const [observacoes, setObservacoes] = useState("");
  const [categoriasCliente, setCategoriasCliente] = useState<CategoriaDespesaOpcao[]>([]);
  const [aeronaves, setAeronaves] = useState<AeronaveShare[]>([]);
  const [aeronaveId, setAeronaveId] = useState("");
  const [numeroVoo, setNumeroVoo] = useState("");
  const [tipoRateio, setTipoRateio] = useState("FIXO");
  const [cotistas, setCotistas] = useState<CotistaAeronave[]>([]);
  const [carregandoCotistas, setCarregandoCotistas] = useState(false);
  const [linhasRateio, setLinhasRateio] = useState<LinhaRateio[]>([]);

  useEffect(() => {
    if (!cliente) return;
    let ativo = true;
    void Promise.all([buscarOpcoesNotasSaida(), buscarAeronavesShare("ativa")])
      .then(([opcoes, resposta]) => {
        if (!ativo) return;
        setCategoriasCliente(opcoes.categoriasDespesa ?? []);
        setAeronaves(resposta.aeronaves ?? []);
      })
      .catch(() => {
        if (ativo) toast.error("Não foi possível carregar as categorias e aeronaves do cliente.");
      });
    return () => {
      ativo = false;
    };
  }, [cliente]);

  useEffect(() => {
    setLinhasRateio([]);
    if (!cliente || !aeronaveId) {
      setCotistas([]);
      return;
    }
    let ativo = true;
    setCarregandoCotistas(true);
    void buscarCotistasAeronave(aeronaveId)
      .then((resposta) => {
        if (ativo) setCotistas(resposta.cotistas ?? []);
      })
      .catch((erro) => {
        if (ativo) toast.error(userFacingMessage(erro, "Não foi possível carregar os cotistas da aeronave."));
      })
      .finally(() => {
        if (ativo) setCarregandoCotistas(false);
      });
    return () => {
      ativo = false;
    };
  }, [aeronaveId, cliente]);

  const categoriasReembolsaveis = useMemo(
    () => categorias.filter((categoria) => formatarTextoUi(categoria.grupo) === GRUPO_REEMBOLSAVEL && ehCategoriaDeSaida(categoria)),
    [categorias],
  );

  useEffect(() => {
    if (!cliente || categoriaShareClienteId || categoriasReembolsaveis.length === 0) return;
    const padrao =
      categoriasReembolsaveis.find((categoria) => formatarTextoUi(categoria.nome) === "TODOS") ??
      (categoriasReembolsaveis.length === 1 ? categoriasReembolsaveis[0] : undefined);
    if (padrao) setCategoriaShareClienteId(padrao.id);
  }, [cliente, categoriaShareClienteId, categoriasReembolsaveis]);

  const gruposCategoria = useMemo<Array<[string, OpcaoCategoria[]]>>(() => {
    if (!cliente) {
      return GRUPOS_DESPESA_EMPRESA.map((grupo) => [
        grupo,
        categorias
          .filter((categoria) => formatarTextoUi(categoria.grupo) === grupo && ehCategoriaDeSaida(categoria))
          .map((categoria) => ({ valor: `share:${categoria.id}`, nome: formatarTextoUi(categoria.nome) })),
      ] as [string, OpcaoCategoria[]]).filter(([, itens]) => itens.length > 0);
    }
    return [];
  }, [categorias, cliente]);

  const categoriaShare = cliente
    ? categoriasReembolsaveis.find((item) => item.id === categoriaShareClienteId)
    : categorias.find((item) => categoriaValor === `share:${item.id}`);
  const categoriaCliente = cliente
    ? categoriasCliente.find((item) => item.id === categoriaClienteSelecionadaId)
    : undefined;
  const periodicidadeExigeEscolha = sugerirPeriodicidadeCategoria(categoriaCliente?.nome).exigeEscolha || sugerirPeriodicidadeCategoria(categoriaShare?.nome).exigeEscolha;
  const opcoesSubcategoria = CAMPOS_SUBCATEGORIA.flatMap((campo) => {
    const nome = categoriaCliente?.[campo]?.trim();
    return nome ? [{ campo, nome }] : [];
  });

  const valorNumerico = Number(valor.replace(/\./g, "").replace(",", "."));
  const valorCentavos = Number.isFinite(valorNumerico) ? Math.round(valorNumerico * 100) : 0;
  const percentuaisRateio = linhasRateio.map((linha) => lerPercentual(linha.percentual));
  const valoresRateio = allocateCentavos(valorCentavos, percentuaisRateio);
  const totalPercentual = percentuaisRateio.reduce((soma, percentual) => soma + percentual, 0);
  const totalRateadoCentavos = valoresRateio.reduce((soma, centavos) => soma + centavos, 0);
  const percentualOk = Math.abs(totalPercentual - 100) < 0.01;
  const cotistasDisponiveis = cotistas.filter((cotista) => !linhasRateio.some((linha) => linha.cotistaId === cotista.id));

  function cotistasDaLinha(linha: LinhaRateio) {
    return cotistas
      .filter((cotista) => cotista.id === linha.cotistaId || !linhasRateio.some((item) => item.cotistaId === cotista.id))
      .map((cotista) => ({ id: cotista.id, label: formatarTextoUi(cotista.nome) }));
  }

  function adicionarLinhaRateio() {
    sequenciaLinhaRateio += 1;
    setLinhasRateio((atual) => [...atual, { id: `rateio-${sequenciaLinhaRateio}`, cotistaId: "", percentual: "" }]);
  }

  function atualizarLinhaRateio(id: string, alteracao: Partial<Omit<LinhaRateio, "id">>) {
    setLinhasRateio((atual) => atual.map((linha) => (linha.id === id ? { ...linha, ...alteracao } : linha)));
  }

  function removerLinhaRateio(id: string) {
    setLinhasRateio((atual) => atual.filter((linha) => linha.id !== id));
  }

  function alternarStatus(valorStatus: string) {
    const proximoPago = valorStatus === "pago";
    setPago(proximoPago);
    if (proximoPago && !dataPagamento) setDataPagamento(new Date().toISOString().slice(0, 10));
  }

  async function salvar() {
    if (anexos.some((anexo) => anexo.uploading || (anexo.file && !anexo.url))) {
      return toast.error("Aguarde o término do upload dos documentos antes de salvar.");
    }
    const fornecedorSelecionado = fornecedores.find((item) => item.id === fornecedorId);
    const pagoPorFinal = pagoPorOpcao === "OUTRO" ? formatarTextoUi(pagoPorOutro) : pagoPorOpcao;
    const opcaoSubcategoria = opcoesSubcategoria.find((opcao) => opcao.campo === subcategoriaCampo);
    const categoriaPayload = categoriaShare
      ? {
          categoria_id: categoriaShare.id,
          categoria_nome: formatarTextoUi(categoriaShare.nome),
          grupo_categoria: formatarTextoUi(categoriaShare.grupo),
          ...(cliente && categoriaCliente
            ? {
                categoria_cliente_id: categoriaCliente.id,
                ...(opcaoSubcategoria ? { [opcaoSubcategoria.campo]: formatarTextoUi(opcaoSubcategoria.nome) } : {}),
              }
            : {}),
        }
      : null;

    if (!descricao.trim()) return toast.error("Informe a descrição do lançamento.");
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) return toast.error("Informe um valor válido.");
    if (!dataEmissao) return toast.error("Informe a data de emissão.");
    if (cliente && !categoriaShare) return toast.error("Selecione a categoria Share.");
    if (cliente && !categoriaCliente) return toast.error("Selecione a categoria do cliente.");
    if (periodicidadeExigeEscolha && !periodicidade) return toast.error("Selecione a periodicidade para esta categoria.");
    if (!categoriaPayload) return toast.error("Selecione a categoria.");
    if (opcoesSubcategoria.length > 0 && !opcaoSubcategoria) return toast.error("Selecione a subcategoria.");
    if (cliente) {
      if (!aeronaveId) return toast.error("Selecione a aeronave.");
      if (linhasRateio.length === 0) return toast.error("Adicione ao menos um cotista no rateio.");
      if (linhasRateio.some((linha) => !linha.cotistaId || lerPercentual(linha.percentual) <= 0)) {
        return toast.error("Informe o cotista e o percentual de cada linha do rateio.");
      }
      if (new Set(linhasRateio.map((linha) => linha.cotistaId)).size !== linhasRateio.length) {
        return toast.error("Cada cotista deve aparecer uma única vez no rateio.");
      }
      if (!percentualOk) return toast.error(`O rateio deve somar 100%. Atual: ${totalPercentual.toFixed(2)}%.`);
    }
    if (pago && !dataPagamento) return toast.error("Informe a data do pagamento.");
    if (pago && contaBancariaId === "nenhuma") return toast.error("Selecione o banco do pagamento.");
    if (pagoPorOpcao === "OUTRO" && !pagoPorFinal) return toast.error("Informe quem realizou o pagamento.");

    setSalvando(true);
    try {
      const fornecedorFinal = formatarTextoUi(fornecedorSelecionado?.nome ?? fornecedorNome) || null;
      const camposCliente = cliente
        ? {
            aeronave_id: aeronaveId,
            numero_voo: formatarTextoUi(numeroVoo) || null,
            tipo_rateio: tipoRateio,
            reembolsavel: true,
            rateios: linhasRateio.map((linha, indice) => ({
              cotista_id: linha.cotistaId,
              percentual: lerPercentual(linha.percentual),
              valor_centavos: valoresRateio[indice],
            })),
          }
        : {};

      const lancamento = await criarDespesa({
        idempotency_key: idempotencyKeyRef.current ??= crypto.randomUUID(),
        descricao: formatarTextoUi(descricao),
        tipo_caixa: "SHARE",
        ...categoriaPayload,
        valor_centavos: valorCentavos,
        data_emissao: dataEmissao,
        data_vencimento: dataVencimento || null,
        fornecedor_id: fornecedorId || null,
        fornecedor_nome: fornecedorFinal,
        periodicidade,
        observacoes: formatarTextoUi(observacoes) || null,
        ...camposCliente,
      });

      const errosUpload: string[] = [];
      const documentos = anexos.filter((anexo): anexo is AnexoLinha & { url: string; file: File } => Boolean(anexo.url && anexo.file));
      for (const anexo of documentos) {
        try {
          await anexarDocumentoLancamento(lancamento.id, {
            nome: `${anexoTipoLabel(anexo.tipo)}${anexo.numero.trim() ? ` · ${anexo.numero.trim()}` : ""}`,
            url: anexo.url,
            tipo: anexo.tipo,
            numero: anexo.numero.trim() || undefined,
          }, anexo.file);
        } catch {
          errosUpload.push(anexoTipoLabel(anexo.tipo));
        }
      }

      const camposDocumentos = camposDosDocumentos(anexos);
      if (Object.keys(camposDocumentos).length) {
        try {
          await editarLancamento(lancamento.id, camposDocumentos);
        } catch {
          errosUpload.push("documentos");
        }
      }

      let erroBaixa: string | null = null;
      if (pago) {
        try {
          await darBaixaFinanceiroShare({ id: lancamento.id, fluxo: "pagamento", dados: {
            dataPagamento,
            bancoPagamento: contaBancariaId,
            contaBancariaId,
            formaPagamento: formaPagamento === "nenhuma" ? undefined : formaPagamento,
            pagoPor: pagoPorFinal || undefined,
          } });
        } catch (erro) {
          erroBaixa = userFacingMessage(erro, "Não foi possível confirmar o pagamento.");
        }
      }

      if (errosUpload.length) {
        toast.error(`Lançamento salvo, mas não foi possível anexar: ${errosUpload.join(", ")}. Edite o lançamento para tentar novamente.`);
      } else if (erroBaixa) {
        toast.error(`Lançamento criado em aberto, mas o pagamento não foi confirmado: ${erroBaixa}. Registre a baixa pela tabela.`);
      } else {
        toast.success(pago ? "Saída registrada como paga." : "Saída registrada em aberto.");
      }

      aoCriar(lancamento);
      idempotencyKeyRef.current = null;
      aoFechar();
    } catch (erro) {
      toast.error(userFacingMessage(erro, "Não foi possível salvar o lançamento."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(estado) => {
        if (!estado) aoFechar();
      }}
    >
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[992px] overflow-y-auto rounded-[24px] border-border bg-background px-px py-0 text-foreground uppercase shadow-2xl sm:w-full [&>button]:right-5 [&>button]:top-5">
        <DialogHeader className="border-b border-border/60 bg-transparent px-5 pb-5 pt-0 text-left font-extralight text-[11px] sm:px-6">
          <DialogTitle className="text-[13px] font-bold uppercase tracking-[-0.02em] text-[rgba(50,56,56,1)]">
            {cliente ? "Saída · Despesa cliente" : "Saída · Despesa empresa"}
          </DialogTitle>
          <DialogDescription className="text-[11px] font-medium uppercase tracking-wide text-black">
            {cliente
              ? "Despesas de clientes lançadas no Caixa Share com rateio por cotista."
              : "Despesas da Share Brasil lançadas no Caixa Share."}
          </DialogDescription>
        </DialogHeader>

        <div className="-my-1 space-y-4 bg-muted/30 px-[7px] py-0 dark:bg-background">
          <section className="space-y-4 rounded-2xl border border-border bg-card px-4 pb-[7px] pt-[7px] shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Receipt size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                Identificação
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className={LABEL_CLASS}>Status *</Label>
              <Select value={pago ? "pago" : "aberto"} onValueChange={alternarStatus}>
                <SelectTrigger className={`${SELECT_TRIGGER_CLASS} sm:w-1/2`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="uppercase">
                  <SelectItem value="aberto" className={SELECT_ITEM_CLASS}>Em aberto</SelectItem>
                  <SelectItem value="pago" className={SELECT_ITEM_CLASS}>Pago</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {pago && (
              <div className="sm:w-1/2">
                <DataLancamentoField
                  id="nse-data-pagamento"
                  label="Data do pagamento"
                  required
                  value={dataPagamento}
                  onChange={setDataPagamento}
                  inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                />
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <DataLancamentoField
                id="nse-data-emissao"
                label="Data de emissão"
                value={dataEmissao}
                onChange={setDataEmissao}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

              <DataLancamentoField
                id="nse-data-vencimento"
                label="Vencimento"
                value={dataVencimento}
                onChange={setDataVencimento}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="space-y-1.5">
                <Label htmlFor="nse-descricao" className={LABEL_CLASS}>Descrição *</Label>
                <Input
                  id="nse-descricao"
                  className={INPUT_CLASS}
                  value={descricao}
                  onChange={(evento) => setDescricao(sanitizarDigitacao(evento.target.value))}
                  placeholder="Ex.: aluguel da sede — setembro"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nse-valor" className={LABEL_CLASS}>Valor (R$) *</Label>
                <Input
                  id="nse-valor"
                  className={`${INPUT_CLASS} font-mono text-base font-bold tabular-nums`}
                  inputMode="decimal"
                  value={valor}
                  onChange={(evento) => setValor(evento.target.value)}
                  placeholder="0,00"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className={LABEL_CLASS}>Favorecido (fornecedor)</Label>
              <div className="!mt-[5px] font-extralight text-[10px] leading-[16.5px] uppercase [&_span]:!text-xs [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-input [&_button]:bg-background [&_button]:text-xs [&_button]:font-semibold [&_button]:uppercase [&_button]:text-foreground [&_input]:uppercase">
                <SearchableCombobox
                  items={fornecedores.map((item) => ({
                    id: item.id,
                    label: `${formatarTextoUi(item.nome)}${item.cidade ? ` · ${formatarTextoUi(item.cidade)}` : ""}`,
                  }))}
                  value={fornecedorId}
                  onChange={(id, label) => {
                    setFornecedorId(id);
                    setFornecedorNome(formatarTextoUi(label.split(" · ")[0]));
                  }}
                  placeholder="Selecione o fornecedor"
                  searchPlaceholder="Buscar fornecedor..."
                  emptyMessage="Nenhum fornecedor encontrado."
                  clearable
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Layers size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                Classificação
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {cliente ? (
                <>
                  <div className="space-y-1.5">
                    <Label className={LABEL_CLASS}>Categoria Share *</Label>
                    <Select value={categoriaShareClienteId} onValueChange={(id) => { setCategoriaShareClienteId(id); const sugestao = sugerirPeriodicidadeCategoria(categoriasReembolsaveis.find((item) => item.id === id)?.nome); if (sugestao.periodicidade) setPeriodicidade(sugestao.periodicidade); else if (sugestao.exigeEscolha) setPeriodicidade("" as Periodicidade); else setPeriodicidade((atual) => atual || "ÚNICO"); }}>
                      <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                        <SelectValue placeholder="Selecione a categoria Share" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] uppercase">
                        {categoriasReembolsaveis.length === 0 && (
                          <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                            Nenhuma categoria reembolsável configurada.
                          </div>
                        )}
                        {categoriasReembolsaveis.map((item) => (
                          <SelectItem key={item.id} value={item.id} className={SELECT_ITEM_CLASS}>
                            {formatarTextoUi(item.nome)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className={LABEL_CLASS}>Categoria Cliente *</Label>
                    <Select
                      value={categoriaClienteSelecionadaId}
                      onValueChange={(proximoValor) => {
                        setCategoriaClienteSelecionadaId(proximoValor);
                        setSubcategoriaCampo("");
                        const sugestao = sugerirPeriodicidadeCategoria(categoriasCliente.find((item) => item.id === proximoValor)?.nome);
                        if (sugestao.periodicidade) setPeriodicidade(sugestao.periodicidade);
                        else if (sugestao.exigeEscolha) setPeriodicidade("" as Periodicidade); else setPeriodicidade((atual) => atual || "ÚNICO");
                      }}
                    >
                      <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                        <SelectValue placeholder="Selecione a categoria do cliente" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] uppercase">
                        {categoriasCliente.length === 0 && (
                          <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                            Nenhuma categoria de cliente configurada.
                          </div>
                        )}
                        {categoriasCliente.map((item) => (
                          <SelectItem key={item.id} value={item.id} className={SELECT_ITEM_CLASS}>
                            {formatarTextoUi(item.nome)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : (
              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Categoria *</Label>
                <Select
                  value={categoriaValor}
                  onValueChange={(proximoValor) => {
                    setCategoriaValor(proximoValor);
                    setSubcategoriaCampo("");
                  }}
                >
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione a categoria" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px] uppercase">
                    {gruposCategoria.length === 0 && (
                      <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                        Nenhuma categoria configurada para este tipo de saída.
                      </div>
                    )}
                    {gruposCategoria.map(([grupo, itens]) => (
                      <div key={grupo}>
                        <p className="bg-muted/70 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                          {grupo}
                        </p>
                        {itens.map((item) => (
                          <SelectItem key={item.valor} value={item.valor} className={SELECT_ITEM_CLASS}>
                            {item.nome}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Periodicidade{periodicidadeExigeEscolha ? " *" : ""}</Label>
                <Select value={periodicidade} onValueChange={(valorSelecionado) => setPeriodicidade(valorSelecionado as Periodicidade)}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione a periodicidade" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    {opcoesPeriodicidade.map((opcao) => (
                      <SelectItem key={opcao.id} value={opcao.id} className={SELECT_ITEM_CLASS}>
                        {formatarTextoUi(opcao.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {opcoesSubcategoria.length > 0 && (
                <div className="space-y-1.5">
                  <Label className={LABEL_CLASS}>Subcategoria *</Label>
                  <Select value={subcategoriaCampo} onValueChange={setSubcategoriaCampo}>
                    <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                      <SelectValue placeholder="Selecione a subcategoria" />
                    </SelectTrigger>
                    <SelectContent className="uppercase">
                      {opcoesSubcategoria.map((opcao) => (
                        <SelectItem key={opcao.campo} value={opcao.campo} className={SELECT_ITEM_CLASS}>
                          {formatarTextoUi(opcao.nome)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </section>

          {cliente && (
            <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Plane size={13} />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                  Aeronave e rateio
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className={LABEL_CLASS}>Aeronave *</Label>
                  <div className="uppercase [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-input [&_button]:bg-background [&_button]:text-xs [&_button]:font-semibold [&_button]:uppercase [&_button]:text-foreground">
                    <SearchableCombobox
                      items={aeronaves.map((aeronave) => ({ id: aeronave.id, label: formatarTextoUi(aeronave.matricula_registro) }))}
                      value={aeronaveId}
                      onChange={(id) => setAeronaveId(id)}
                      placeholder="Selecione a aeronave"
                      searchPlaceholder="Buscar aeronave..."
                      emptyMessage="Nenhuma aeronave encontrada."
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nse-numero-voo" className={LABEL_CLASS}>Número de voo</Label>
                  <Input
                    id="nse-numero-voo"
                    className={INPUT_CLASS}
                    value={numeroVoo}
                    onChange={(evento) => setNumeroVoo(sanitizarDigitacao(evento.target.value))}
                    placeholder="Ex.: SHR1234"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={LABEL_CLASS}>Tipo de rateio</Label>
                  <Select value={tipoRateio} onValueChange={setTipoRateio}>
                    <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                      <SelectValue placeholder="Selecione o tipo" />
                    </SelectTrigger>
                    <SelectContent className="uppercase">
                      {TIPOS_RATEIO.map((tipoOpcao) => (
                        <SelectItem key={tipoOpcao.id} value={tipoOpcao.id} className={SELECT_ITEM_CLASS}>
                          {tipoOpcao.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">Rateio por cotista</h4>
                    <p className="text-[10px] font-medium uppercase text-muted-foreground">
                      Cotistas vinculados à aeronave selecionada. O valor é calculado sobre o total da despesa.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={adicionarLinhaRateio}
                    disabled={!aeronaveId || carregandoCotistas || cotistasDisponiveis.length === 0}
                    className={cn("min-h-9 gap-2 rounded-full bg-background px-4 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted", botaoCliente)}
                  >
                    <Plus size={14} />
                    Adicionar cotista
                  </Button>
                </div>

                {!aeronaveId ? (
                  <p className="py-2 text-[11px] font-semibold uppercase text-muted-foreground">Selecione a aeronave para listar os cotistas.</p>
                ) : carregandoCotistas ? (
                  <p className="py-2 text-[11px] font-semibold uppercase text-muted-foreground">Carregando cotistas...</p>
                ) : cotistas.length === 0 ? (
                  <p className="py-2 text-[11px] font-semibold uppercase text-muted-foreground">Nenhum cotista vinculado a esta aeronave.</p>
                ) : linhasRateio.length === 0 ? (
                  <p className="py-2 text-[11px] font-semibold uppercase text-muted-foreground">Nenhum cotista adicionado ao rateio.</p>
                ) : (
                  linhasRateio.map((linha, indice) => (
                    <div key={linha.id} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_120px_150px_40px] sm:items-center">
                      <div className="uppercase [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-input [&_button]:bg-background [&_button]:text-xs [&_button]:font-semibold [&_button]:uppercase [&_button]:text-foreground">
                        <SearchableCombobox
                          items={cotistasDaLinha(linha)}
                          value={linha.cotistaId}
                          onChange={(id) => atualizarLinhaRateio(linha.id, { cotistaId: id })}
                          placeholder="Selecione o cotista"
                          searchPlaceholder="Buscar cotista..."
                          emptyMessage="Nenhum cotista disponível."
                        />
                      </div>
                      <div className="relative">
                        <Input
                          className={`${INPUT_CLASS} pr-7 text-right tabular-nums`}
                          inputMode="decimal"
                          value={linha.percentual}
                          onChange={(evento) => atualizarLinhaRateio(linha.id, { percentual: evento.target.value })}
                          placeholder="% USO"
                          aria-label="Percentual de uso do cotista"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                      </div>
                      <Input
                        readOnly
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                        value={formatCentavos(valoresRateio[indice])}
                        aria-label="Valor rateado do cotista"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => removerLinhaRateio(linha.id)}
                        aria-label="Remover cotista do rateio"
                        className={cn("h-10 w-10 rounded-xl bg-background", botaoCliente)}
                      >
                        <Trash2 size={15} className="text-[#d0021b]" />
                      </Button>
                    </div>
                  ))
                )}

                <p className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] font-semibold uppercase text-muted-foreground">
                  <span>
                    Total rateado: <strong className="text-foreground">{formatCentavos(totalRateadoCentavos)}</strong> de{" "}
                    <strong className="text-foreground">{formatCentavos(valorCentavos)}</strong>
                  </span>
                  <span className={percentualOk ? "text-emerald-600" : "text-amber-600"}>{totalPercentual.toFixed(2)}%</span>
                </p>
              </div>
            </section>
          )}

          {pago && (
            <section className="grid gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-3">
              <div className="flex items-start gap-2.5 border-b border-border/70 pb-2.5 sm:col-span-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CheckCircle2 size={13} />
                </span>
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                    Dados do pagamento
                  </h3>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Banco *</Label>
                <Select value={contaBancariaId} onValueChange={setContaBancariaId}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione o banco" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    <SelectItem value="nenhuma" className={SELECT_ITEM_CLASS}>Não informado</SelectItem>
                    {contasBancarias.map((conta) => (
                      <SelectItem key={conta.id} value={conta.id} className={SELECT_ITEM_CLASS}>
                        {formatarTextoUi(conta.banco)}
                        {conta.numero_conta ? ` · ${formatarTextoUi(conta.numero_conta)}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Forma de pagamento</Label>
                <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione a forma" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    <SelectItem value="nenhuma" className={SELECT_ITEM_CLASS}>Não informada</SelectItem>
                    {FORMAS_BAIXA.map((forma) => (
                      <SelectItem key={forma} value={forma} className={SELECT_ITEM_CLASS}>
                        {forma}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Pago por</Label>
                <Select value={pagoPorOpcao} onValueChange={setPagoPorOpcao}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione quem pagou" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    {OPCOES_PAGO_POR.map((opcao) => (
                      <SelectItem key={opcao} value={opcao} className={SELECT_ITEM_CLASS}>
                        {opcao}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {pagoPorOpcao === "OUTRO" && (
                  <Input
                    className={INPUT_CLASS}
                    value={pagoPorOutro}
                    onChange={(evento) => setPagoPorOutro(sanitizarDigitacao(evento.target.value))}
                    placeholder="Nome de quem pagou"
                    aria-label="Nome de quem pagou"
                  />
                )}
              </div>
            </section>
          )}

          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Layers size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                Documentos e observações
              </span>
            </div>

            <div className={cn("space-y-2 rounded-xl border border-border bg-muted/35 p-3", cliente && "[&_button]:border [&_button]:border-[#f97316]")}>
              <AnexosDinamicosField
                anexos={anexos}
                onChange={setAnexos}
                heading="Documentos do lançamento"
                accept={ACCEPT_ANEXO_LANCAMENTO}
                maxSizeMb={20}
                uploadFile={async (arquivo, id) => {
                  if (!tipoAnexoLancamentoPermitido(arquivo) || arquivo.size > LIMITE_ANEXO_LANCAMENTO) {
                    throw new Error("Selecione um PDF ou uma imagem compatível de até 20 MB.");
                  }
                  const enviado = await enviarAnexoDocumentoSaida(arquivo, arquivo.name, {
                    origem: "lancamento",
                    documentoId: id,
                  });
                  return enviado.url;
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nse-obs" className={LABEL_CLASS}>Observações</Label>
              <Textarea
                id="nse-obs"
                rows={2}
                className="rounded-xl border-input bg-background text-xs font-semibold uppercase tracking-wide text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/20"
                value={observacoes}
                onChange={(evento) => setObservacoes(sanitizarDigitacao(evento.target.value))}
                placeholder="Anotações internas opcionais..."
              />
            </div>
          </section>
        </div>

        <DialogFooter className="sticky bottom-0 z-10 gap-2 border-t border-border bg-card/95 px-5 pb-[2px] pt-[6px] backdrop-blur sm:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={aoFechar}
            disabled={salvando}
            className={cn("min-h-10 rounded-full border-border bg-background px-5 py-[2px] text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted", botaoCliente)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => void salvar()}
            disabled={salvando}
            className={cn("min-h-10 gap-2 rounded-full bg-primary px-6 py-[1px] text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90", cliente && "border border-[#d0021b]")}
          >
            {salvando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Salvar lançamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
