import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Layers, Loader2, Plus, Receipt } from "lucide-react";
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
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";
import type { Lancamento } from "@/components/financeiro-share/tipos";
import {
  anexarDocumentoLancamento,
  criarDespesa,
  darBaixaPagamentoShare,
  editarLancamento,
  type CategoriaCaixaShare,
  type ContaBancaria,
  type FornecedorLancamento,
} from "@/lib/financeiro-share-api";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import { userFacingMessage } from "@/lib/errors";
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

const GRUPOS_DESPESA_EMPRESA = [
  "DESPESAS EMPRESA",
  "DESPESAS PARTICULARES",
  "IMPOSTOS",
  "FOLHA DE PAGAMENTO",
];
const OPCOES_PAGO_POR = ["FINANCEIRO MASTER", "GESTOR MASTER", "OUTRO"];

type Props = {
  aoFechar: () => void;
  aoCriar: (lancamento: Lancamento) => void;
  categorias: CategoriaCaixaShare[];
  fornecedores: FornecedorLancamento[];
  contasBancarias: ContaBancaria[];
};

export function NovaSaidaEmpresaDialog({
  aoFechar,
  aoCriar,
  categorias,
  fornecedores,
  contasBancarias,
}: Props) {
  const [salvando, setSalvando] = useState(false);
  const [pago, setPago] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [fornecedorId, setFornecedorId] = useState("");
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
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

  const gruposCategoria = useMemo(
    () =>
      GRUPOS_DESPESA_EMPRESA.map((grupo) => {
        const itens = categorias.filter((categoria) => {
          const tipo = String(categoria.tipo ?? "").trim().toUpperCase();
          return (
            formatarTextoUi(categoria.grupo) === grupo &&
            (!tipo || tipo === "DESPESA" || tipo === "SAIDA")
          );
        });
        return [grupo, itens] as const;
      }).filter(([, itens]) => itens.length > 0),
    [categorias],
  );

  function alternarStatus(valorStatus: string) {
    const proximoPago = valorStatus === "pago";
    setPago(proximoPago);
    if (proximoPago && !dataPagamento) setDataPagamento(new Date().toISOString().slice(0, 10));
  }

  async function salvar() {
    if (anexos.some((anexo) => anexo.uploading || (anexo.file && !anexo.url))) {
      return toast.error("Aguarde o término do upload dos documentos antes de salvar.");
    }
    const categoria = categorias.find((item) => item.id === categoriaId);
    const fornecedorSelecionado = fornecedores.find((item) => item.id === fornecedorId);
    const valorNumerico = Number(valor.replace(/\./g, "").replace(",", "."));
    const pagoPorFinal = pagoPorOpcao === "OUTRO" ? formatarTextoUi(pagoPorOutro) : pagoPorOpcao;

    if (!descricao.trim()) return toast.error("Informe a descrição do lançamento.");
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) return toast.error("Informe um valor válido.");
    if (!categoria) return toast.error("Selecione a categoria.");
    if (pago && !dataPagamento) return toast.error("Informe a data do pagamento.");
    if (pago && contaBancariaId === "nenhuma") return toast.error("Selecione o banco do pagamento.");
    if (pagoPorOpcao === "OUTRO" && !pagoPorFinal) return toast.error("Informe quem realizou o pagamento.");

    setSalvando(true);
    try {
      const fornecedorFinal = formatarTextoUi(fornecedorSelecionado?.nome ?? fornecedorNome) || null;
      const lancamento = await criarDespesa({
        descricao: formatarTextoUi(descricao),
        tipo_caixa: "SHARE",
        categoria_id: categoria.id,
        categoria_nome: formatarTextoUi(categoria.nome),
        grupo_categoria: formatarTextoUi(categoria.grupo),
        valor_total: valorNumerico,
        data: dataEmissao || null,
        data_emissao: dataEmissao || null,
        prazo: dataVencimento || null,
        data_vencimento: dataVencimento || null,
        fornecedor_id: fornecedorId || null,
        fornecedor: fornecedorFinal,
        fornecedor_nome: fornecedorFinal,
        periodicidade,
        observacoes: formatarTextoUi(observacoes) || null,
      });

      const errosUpload: string[] = [];
      const documentos = anexos.filter((anexo): anexo is AnexoLinha & { url: string } => Boolean(anexo.url));
      for (const anexo of documentos) {
        try {
          await anexarDocumentoLancamento(lancamento.id, {
            nome: `${anexoTipoLabel(anexo.tipo)}${anexo.numero.trim() ? ` · ${anexo.numero.trim()}` : ""}`,
            url: anexo.url,
            tipo: anexo.tipo,
            numero: anexo.numero.trim() || undefined,
          });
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
          await darBaixaPagamentoShare(lancamento.id, {
            dataPagamento,
            bancoPagamento: contaBancariaId,
            contaBancariaId,
            formaPagamento: formaPagamento === "nenhuma" ? undefined : formaPagamento,
            pagoPor: pagoPorFinal || undefined,
          });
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
        <DialogHeader className="border-b border-border/60 bg-transparent px-5 pb-5 pt-5 text-left sm:px-6">
          <DialogTitle className="text-xl font-bold uppercase tracking-[-0.02em] text-[rgba(50,56,56,1)]">
            Saída · Despesa empresa
          </DialogTitle>
          <DialogDescription className="text-[11px] font-medium uppercase tracking-wide text-black">
            Despesas da Share Brasil lançadas no Caixa Share.
          </DialogDescription>
        </DialogHeader>

        <div className="-my-1 space-y-4 bg-muted/30 px-[7px] py-0 dark:bg-background">
          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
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
              <div className="uppercase [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-input [&_button]:bg-background [&_button]:text-xs [&_button]:font-semibold [&_button]:uppercase [&_button]:text-foreground [&_input]:uppercase">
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
              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Categoria *</Label>
                <Select value={categoriaId} onValueChange={setCategoriaId}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="Selecione a categoria" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px] uppercase">
                    {gruposCategoria.length === 0 && (
                      <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                        Nenhuma categoria de despesa empresa configurada.
                      </div>
                    )}
                    {gruposCategoria.map(([grupo, itens]) => (
                      <div key={grupo}>
                        <p className="bg-muted/70 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                          {grupo}
                        </p>
                        {itens.map((categoria) => (
                          <SelectItem key={categoria.id} value={categoria.id} className={SELECT_ITEM_CLASS}>
                            {formatarTextoUi(categoria.nome)}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Periodicidade</Label>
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
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Calendar size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                Datas
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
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

              {pago && (
                <DataLancamentoField
                  id="nse-data-pagamento"
                  label="Data do pagamento"
                  required
                  value={dataPagamento}
                  onChange={setDataPagamento}
                  inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                />
              )}
            </div>
          </section>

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

            <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-3">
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

        <DialogFooter className="sticky bottom-0 z-10 gap-2 border-t border-border bg-card/95 px-5 py-3.5 backdrop-blur sm:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={aoFechar}
            disabled={salvando}
            className="min-h-10 rounded-full border-border bg-background px-5 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => void salvar()}
            disabled={salvando}
            className="min-h-10 gap-2 rounded-full bg-primary px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            {salvando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Salvar lançamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
