import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Layers,
  Plus,
  Receipt,
} from "lucide-react";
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
import {
  anexarDocumentoLancamento,
  abrirDocumentoFinanceiro,
  criarFornecedorFinanceiro,
  criarDespesa,
  criarEntradaAvulsa,
  buscarPagadoresEntradaShare,
  type PagadorEntradaShare,
  darBaixaFinanceiroShare,
  editarLancamento,
  emitirReceita,
  type CategoriaCaixaShare,
  type ContaBancaria,
  type FornecedorLancamento,
} from "@/lib/financeiro-share-api";
import {
  buscarOpcoesNotasSaida,
  enviarAnexoDocumentoSaida,
  type CategoriaDespesaOpcao,
} from "@/lib/nfSaidaApi";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import AnexosDinamicosField, { anexoTipoLabel, type AnexoLinha, type AnexoTipoId } from "@/components/ui/AnexosDinamicosField";
import type { Lancamento } from "@/components/financeiro-share/tipos";
import { opcoesPeriodicidade } from "@/data/opcoes";
import type { Periodicidade } from "@/types/financeiro";
import { sugerirPeriodicidadeCategoria } from "@/lib/categoria-periodicidade";
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

export type LancamentoEdicao = {
  id: string;
  descricao?: string | null;
  fluxo?: string | null;
  categoriaId?: string | null;
  categoria?: string | null;
  grupoCategoria?: string | null;
  valorCentavos?: number | null;
  data?: string | null;
  dataEmissao?: string | null;
  data_emissao?: string | null;
  prazo?: string | null;
  dataVencimento?: string | null;
  periodicidade?: Periodicidade | null;
  data_vencimento?: string | null;
  fornecedorId?: string | null;
  fornecedor?: string | null;
  numeroDoc?: string | null;
  observacoes?: string | null;
  categoriaClienteId?: string | null;
  dataPagamento?: string | null;
  data_pagamento?: string | null;
  contaBancariaId?: string | null;
  contaBancariaRotulo?: string | null;
  formaPagamento?: string | null;
  comprovanteUrl?: string | null;
  documentoUrl?: string | null;
  pagoPor?: string | null;
  status?: string | null;
  anexos?: Array<{ id?: string; nome: string; url: string; tipo?: string | null }>;
};

type Props = {
  aberto: boolean;
  aoFechar: () => void;
  categorias: CategoriaCaixaShare[];
  aoCriar: (lancamento: Lancamento) => void;
  somenteDespesa?: boolean;
  fluxoInicial?: "entrada" | "saida";
  somenteEntrada?: boolean;
  fornecedores?: FornecedorLancamento[];
  contasBancarias?: ContaBancaria[];
  lancamentoInicial?: LancamentoEdicao;
};

const FORNECEDOR_VAZIO = {
  nome_completo: "",
  apelido: "",
  documento: "",
  telefone: "",
  endereco: "",
  cidade: "",
  uf: "",
  pessoa_contato: "",
  categoria_fornecedor: "nenhum",
};

export const FORMAS_BAIXA = ["PIX", "TRANSFERÊNCIA", "BOLETO", "DINHEIRO", "CARTÃO", "DÉBITO AUTOMÁTICO"];
export const LIMITE_ANEXO_LANCAMENTO = 20 * 1024 * 1024;
export const ACCEPT_ANEXO_LANCAMENTO = "application/pdf,image/jpeg,image/png,image/apng,image/gif,image/webp,image/avif,image/bmp,image/svg+xml,image/x-icon,.pdf,.jpg,.jpeg,.png,.apng,.gif,.webp,.avif,.bmp,.svg,.ico";
type ClassificacaoEntrada = "OUTRAS ENTRADAS" | "RECEITA" | "ESTORNO" | "ENTRADA REEMBOLSO";
const CLASSIFICACOES_ENTRADA: ClassificacaoEntrada[] = ["OUTRAS ENTRADAS"];
function classificacaoEntrada(categoria: CategoriaCaixaShare): ClassificacaoEntrada {
  const texto = [categoria.grupo, categoria.nome, categoria.classificacao, categoria.tipo]
    .filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  if (String(categoria.grupo ?? "").trim().toUpperCase() === "OUTRAS ENTRADAS") return "OUTRAS ENTRADAS";
  if (texto.includes("ESTORNO")) return "ESTORNO";
  if (texto.includes("REEMBOLS")) return "ENTRADA REEMBOLSO";
  return "RECEITA";
}

const TIPOS_DOCUMENTAIS: AnexoTipoId[] = ["recibo", "nf", "boleto", "demonstrativo", "comanda", "outro"];
const CAMPOS_DOCUMENTAIS: Record<AnexoTipoId, { numero: string; url: string }> = {
  comprovante: { numero: "numero_doc", url: "url_doc" },
  recibo: { numero: "numero_recibo", url: "url_recibo" },
  nf: { numero: "numero_nf", url: "url_nf" },
  boleto: { numero: "numero_boleto", url: "url_boleto" },
  demonstrativo: { numero: "numero_demonstrativo", url: "url_demonstrativo" },
  comanda: { numero: "numero_doc", url: "url_doc" },
  outro: { numero: "numero_doc", url: "url_doc" },
};

export function camposDosDocumentos(anexos: AnexoLinha[]) {
  const campos: Record<string, unknown> = {};
  for (const anexo of anexos) {
    if (!anexo.file || !anexo.url) continue;
    const destino = CAMPOS_DOCUMENTAIS[anexo.tipo] ?? CAMPOS_DOCUMENTAIS.outro;
    if (campos[destino.url] === undefined) {
      campos[destino.numero] = anexo.numero.trim() || null;
      campos[destino.url] = anexo.url;
    }
  }
  return campos;
}

/** Remove underscores e padroniza textos exibidos na UI em MAIÚSCULAS */
export function formatarTextoUi(valor?: string | null): string {
  if (!valor) return "";
  return String(valor).replace(/_/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
}

/** Padroniza digitação em tempo real (maiúsculas e sem underscores, preservando espaços) */
export function sanitizarDigitacao(valor: string): string {
  return valor.replace(/_/g, " ").toUpperCase();
}

/** Converte ISO (YYYY-MM-DD...) ou BR (DD/MM/YYYY) para YYYY-MM-DD exigido pelo <input type="date"> */
function normalizarDataInput(valor?: string | null): string {
  if (!valor) return "";
  const limpo = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(limpo)) {
    return limpo.slice(0, 10);
  }
  const matchBr = limpo.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (matchBr) {
    return `${matchBr[3]}-${matchBr[2]}-${matchBr[1]}`;
  }
  return "";
}

export const LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground";
export const INPUT_CLASS =
  "h-10 rounded-xl border-input bg-background text-xs font-semibold uppercase tracking-wide text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/20";
export const SELECT_TRIGGER_CLASS =
  "h-10 rounded-xl border-input bg-background text-xs font-semibold uppercase tracking-wide text-foreground focus:ring-primary/20";
export const SELECT_ITEM_CLASS = "text-xs font-semibold uppercase tracking-wide";

export function NovoLancamentoShareDialog({
  aberto,
  aoFechar,
  categorias,
  aoCriar,
  somenteDespesa = false,
  fluxoInicial,
  somenteEntrada = false,
  fornecedores = [],
  contasBancarias = [],
  lancamentoInicial,
}: Props) {
  const editando = Boolean(lancamentoInicial);
  const temBaixaEditavel = Boolean(
    editando &&
      (lancamentoInicial?.dataPagamento ||
        lancamentoInicial?.data_pagamento ||
        ["PAGO", "RECEBIDO"].includes(String(lancamentoInicial?.status ?? "").toUpperCase())),
  );

  const [salvando, setSalvando] = useState(false);
  const [fluxo, setFluxo] = useState("saida");
  const [tipoEntrada, setTipoEntrada] = useState<ClassificacaoEntrada>("OUTRAS ENTRADAS");
  const chaveEntrada = useRef(crypto.randomUUID());
  const novaEntrada = somenteEntrada && !editando;
  const [descricao, setDescricao] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [valor, setValor] = useState("");
  const [dataEmissao, setDataEmissao] = useState(() => new Date().toISOString().slice(0, 10));
  const [dataVencimento, setDataVencimento] = useState("");
  const [periodicidade, setPeriodicidade] = useState<Periodicidade>("ÚNICO");
  const [fornecedor, setFornecedor] = useState("");
  const [pagadoresEntrada, setPagadoresEntrada] = useState<PagadorEntradaShare[]>([]);
  const [carregandoPagadores, setCarregandoPagadores] = useState(false);
  const [erroPagadores, setErroPagadores] = useState(false);
  const [fornecedorId, setFornecedorId] = useState("");
  const [fornecedoresExtras, setFornecedoresExtras] = useState<FornecedorLancamento[]>([]);
  const [novoFornecedorAberto, setNovoFornecedorAberto] = useState(false);
  const [salvandoFornecedor, setSalvandoFornecedor] = useState(false);
  const [dadosNovoFornecedor, setDadosNovoFornecedor] = useState(FORNECEDOR_VAZIO);
  const [observacoes, setObservacoes] = useState("");
  const [valorEfetivoBaixa, setValorEfetivoBaixa] = useState("");
  const [motivoDivergencia, setMotivoDivergencia] = useState("");
  const [categoriaClienteId, setCategoriaClienteId] = useState("");
  const [categoriaClienteSubcategoriaCampo, setCategoriaClienteSubcategoriaCampo] = useState<"subcategoria_1" | "subcategoria_2" | "subcategoria_3" | "subcategoria_4" | "">("");
  const [dataPagamento, setDataPagamento] = useState("");
  const [registrarBaixaInicial, setRegistrarBaixaInicial] = useState(false);
  const [contaBancariaId, setContaBancariaId] = useState("nenhuma");
  const [formaPagamento, setFormaPagamento] = useState("nenhuma");
  const [pagoPor, setPagoPor] = useState("");
  const [categoriasCliente, setCategoriasCliente] = useState<CategoriaDespesaOpcao[]>([]);
  const [anexosDocumentos, setAnexosDocumentos] = useState<AnexoLinha[]>([]);
  const [arquivoComprovante, setArquivoComprovante] = useState<File | null>(null);

  useEffect(() => {
    if (!aberto || !novaEntrada) return;
    let ativo = true;
    setCarregandoPagadores(true);
    setErroPagadores(false);
    buscarPagadoresEntradaShare()
      .then(lista => { if (ativo) setPagadoresEntrada(lista); })
      .catch(() => { if (ativo) { setPagadoresEntrada([]); setErroPagadores(true); } })
      .finally(() => { if (ativo) setCarregandoPagadores(false); });
    return () => { ativo = false; };
  }, [aberto, novaEntrada]);

  const opcoesPagadoresEntrada = useMemo(() => pagadoresEntrada.map(p => ({
    id:p.id, label:p.nome + (p.tipo === "CLIENTE" ? " · Cliente" : " · Sócio de holding")
  })), [pagadoresEntrada]);

  const fornecedoresDisponiveis = useMemo(() => {
    const porId = new Map(fornecedores.map((item) => [item.id, item]));
    fornecedoresExtras.forEach((item) => porId.set(item.id, item));
    return [...porId.values()];
  }, [fornecedores, fornecedoresExtras]);

  // Evita que re-renderizações do pai sobrescrevam campos editados pelo usuário
  const chaveInicializacaoRef = useRef<string | null>(null);

  const limpar = useCallback(() => {
    setFluxo(somenteEntrada ? "entrada" : fluxoInicial ?? "saida");
    setTipoEntrada("OUTRAS ENTRADAS");
    chaveEntrada.current = crypto.randomUUID();
    setDescricao("");
    setCategoriaId("");
    setValor("");
    setDataEmissao(new Date().toISOString().slice(0, 10));
    setDataVencimento("");
    setPeriodicidade("ÚNICO");
    setFornecedor("");
    setFornecedorId("");
    setObservacoes("");
    setValorEfetivoBaixa("");
    setMotivoDivergencia("");
    setCategoriaClienteId("");
    setCategoriaClienteSubcategoriaCampo("");
    setDataPagamento("");
    setRegistrarBaixaInicial(false);
    setContaBancariaId("nenhuma");
    setFormaPagamento("nenhuma");
    setPagoPor("");
    setAnexosDocumentos([]);
    setArquivoComprovante(null);
  }, [fluxoInicial, somenteEntrada]);

  useEffect(() => {
    if (!aberto) {
      chaveInicializacaoRef.current = null;
      return;
    }
    void buscarOpcoesNotasSaida()
      .then((opcoes) => setCategoriasCliente(opcoes.categoriasDespesa ?? []))
      .catch(() => setCategoriasCliente([]));
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;

    const chaveAtual = lancamentoInicial ? `edit:${lancamentoInicial.id}` : "create";
    if (chaveInicializacaoRef.current === chaveAtual) return;
    chaveInicializacaoRef.current = chaveAtual;

    if (!lancamentoInicial) {
      limpar();
      return;
    }

    const fluxoResolvido =
      somenteDespesa
        ? "saida"
        : somenteEntrada
          ? "entrada"
          : ["entrada", "receita", "entrada reembolso"].includes(String(lancamentoInicial.fluxo ?? fluxoInicial ?? "saida").toLowerCase().replace(/_/g, " "))
            ? "entrada"
            : "saida";

    setFluxo(fluxoResolvido);
    setDescricao(lancamentoInicial.descricao ?? "");
    setCategoriaId(lancamentoInicial.categoriaId ?? "");
    setValor(
      lancamentoInicial.valorCentavos != null
        ? (lancamentoInicial.valorCentavos / 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
          })
        : "",
    );
    setDataEmissao(
      normalizarDataInput(
        lancamentoInicial.dataEmissao ?? lancamentoInicial.data_emissao ?? lancamentoInicial.data,
      ),
    );
    setDataVencimento(
      normalizarDataInput(
        lancamentoInicial.dataVencimento ??
          lancamentoInicial.data_vencimento ??
          lancamentoInicial.prazo,
      ),
    );
    setPeriodicidade(lancamentoInicial.periodicidade ?? ("" as Periodicidade));
    setFornecedorId(lancamentoInicial.fornecedorId ?? "");
    setFornecedor(lancamentoInicial.fornecedor ?? "");
    setObservacoes(lancamentoInicial.observacoes ?? "");
    setCategoriaClienteId(lancamentoInicial.categoriaClienteId ?? "");
    setDataPagamento(
      normalizarDataInput(lancamentoInicial.dataPagamento ?? lancamentoInicial.data_pagamento),
    );
    setContaBancariaId(lancamentoInicial.contaBancariaId || "nenhuma");
    setFormaPagamento(lancamentoInicial.formaPagamento || "nenhuma");
    setPagoPor(lancamentoInicial.pagoPor ?? "");
    setAnexosDocumentos([]);
    setArquivoComprovante(null);
  }, [aberto, lancamentoInicial, limpar, fluxoInicial, somenteDespesa, somenteEntrada]);

  const gruposCategoria = useMemo(() => {
    const mapa = new Map<string, CategoriaCaixaShare[]>();
    const tiposDoFluxo = fluxo === "saida" ? ["DESPESA", "SAIDA"] : ["RECEITA", "ENTRADA", "ESTORNO", "ENTRADA REEMBOLSO"];
    const categoriasVisiveis = categorias.filter((categoria) => {
      const tipo = String(categoria.tipo ?? "").trim().toUpperCase().replace(/_/g, " ");
      return (
        (!tipo || tiposDoFluxo.includes(tipo)) && (!novaEntrada || classificacaoEntrada(categoria) === tipoEntrada) ||
        (editando && categoria.id === lancamentoInicial?.categoriaId)
      );
    });

    categoriasVisiveis.forEach((categoria) => {
      const grupo = formatarTextoUi(categoria.grupo) || "OUTRAS";
      mapa.set(grupo, [...(mapa.get(grupo) ?? []), categoria]);
    });
    return [...mapa.entries()];
  }, [categorias, editando, fluxo, lancamentoInicial?.categoriaId, novaEntrada, tipoEntrada]);

  const categoriaClienteSelecionada = categoriasCliente.find((item) => item.id === categoriaClienteId);
  const camposSubcategoriaCliente = ["subcategoria_1", "subcategoria_2", "subcategoria_3", "subcategoria_4"] as const;
  const opcoesSubcategoriaCliente = camposSubcategoriaCliente.flatMap((campo) => {
    const nome = categoriaClienteSelecionada?.[campo]?.trim();
    return nome ? [{ campo, nome }] : [];
  });
  const periodicidadeExigeEscolha = sugerirPeriodicidadeCategoria(categorias.find((item) => item.id === categoriaId)?.nome).exigeEscolha || sugerirPeriodicidadeCategoria(categoriaClienteSelecionada?.nome).exigeEscolha;

  const selecionarCategoriaLancamento = (id: string) => {
    setCategoriaId(id);
    const sugestao = sugerirPeriodicidadeCategoria(categorias.find((item) => item.id === id)?.nome);
    if (sugestao.periodicidade) setPeriodicidade(sugestao.periodicidade);
    else if (sugestao.exigeEscolha) setPeriodicidade("" as Periodicidade); else setPeriodicidade((atual) => atual || "ÚNICO");
  };

  const alterarCampoFornecedor = (campo: keyof typeof FORNECEDOR_VAZIO, valor: string) => {
    setDadosNovoFornecedor((atual) => ({ ...atual, [campo]: valor }));
  };

  const salvarNovoFornecedor = async () => {
    if (!dadosNovoFornecedor.nome_completo.trim()) {
      toast.error("INFORME O NOME DO FORNECEDOR.");
      return;
    }
    setSalvandoFornecedor(true);
    try {
      const criado = await criarFornecedorFinanceiro({
        ...dadosNovoFornecedor,
        nome_completo: dadosNovoFornecedor.nome_completo.trim(),
      });
      setFornecedoresExtras((atuais) => [...atuais.filter((item) => item.id !== criado.id), criado]);
      setFornecedorId(criado.id);
      setFornecedor(formatarTextoUi(criado.nome));
      setDadosNovoFornecedor(FORNECEDOR_VAZIO);
      setNovoFornecedorAberto(false);
      toast.success("FORNECEDOR CADASTRADO E SELECIONADO.");
    } catch (erro) {
      toast.error(userFacingMessage(erro, "NÃO FOI POSSÍVEL CADASTRAR O FORNECEDOR."));
    } finally {
      setSalvandoFornecedor(false);
    }
  };

  const salvar = async () => {
    const categoria = categorias.find((item) => item.id === categoriaId);
    if (!editando && fluxo === "entrada" && categoria && (novaEntrada ? classificacaoEntrada(categoria) !== tipoEntrada : false)) return toast.error("Selecione uma categoria compatível com o fluxo de entrada.");
    if (anexosDocumentos.some((anexo) => anexo.uploading || (anexo.file && !anexo.url))) {
      return toast.error("AGUARDE O TÉRMINO DO UPLOAD DOS DOCUMENTOS ANTES DE SALVAR.");
    }
    const fornecedorSelecionado = fornecedoresDisponiveis.find((item) => item.id === fornecedorId);
    const valorNumerico = Number(valor.replace(/\./g, "").replace(",", "."));

    if (!descricao.trim()) return toast.error("INFORME A DESCRIÇÃO DO LANÇAMENTO.");
    if (!categoria) return toast.error("SELECIONE A CATEGORIA DO CAIXA SHARE.");
    if (periodicidadeExigeEscolha && !periodicidade) return toast.error("SELECIONE A PERIODICIDADE PARA ESTA CATEGORIA.");
    if (opcoesSubcategoriaCliente.length > 0 && !opcoesSubcategoriaCliente.some((opcao) => opcao.campo === categoriaClienteSubcategoriaCampo)) return toast.error("SELECIONE A SUBCATEGORIA DA CATEGORIA DO CLIENTE.");
    if (!dataEmissao) return toast.error("INFORME A DATA DE EMISSÃO.");
    const tiposDoFluxo = fluxo === "saida" ? ["DESPESA", "SAIDA"] : ["RECEITA", "ENTRADA", "ESTORNO", "ENTRADA REEMBOLSO"];
    const tipoCategoria = String(categoria.tipo ?? "").trim().toUpperCase().replace(/_/g, " ");
    if (tipoCategoria && !tiposDoFluxo.includes(tipoCategoria)) {
      return toast.error("SELECIONE UMA CATEGORIA COMPATÍVEL COM O TIPO DE LANÇAMENTO.");
    }
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
      return toast.error("INFORME UM VALOR VÁLIDO.");
    }
    const efetivoCentavos = valorEfetivoBaixa.trim() ? (/^\d+(?:[.,]\d{1,2})?$/.test(valorEfetivoBaixa.trim()) ? Math.round(Number(valorEfetivoBaixa.replace(",", ".")) * 100) : NaN) : Math.round(valorNumerico * 100);
    const divergente = efetivoCentavos !== Math.round(valorNumerico * 100);
    if (!editando && registrarBaixaInicial && (!Number.isSafeInteger(efetivoCentavos) || efetivoCentavos <= 0 || (divergente && !motivoDivergencia.trim()))) {
      return toast.error("Informe o valor efetivo válido e justifique a divergência.");
    }
    if (!editando && registrarBaixaInicial && !dataPagamento) {
      return toast.error(`Informe a data do ${fluxo === "entrada" ? "recebimento" : "pagamento"}.`);
    }
    if (!editando && registrarBaixaInicial && contaBancariaId === "nenhuma") {
      return toast.error("Selecione a conta bancária usada na baixa.");
    }

    setSalvando(true);
    try {
      const emissaoFinal = dataEmissao || null;
      const vencimentoFinal = dataVencimento || null;
      // Na edição, o que não foi alterado volta exatamente como está no banco (inclui IDs em pago_por).
      const preservar = (atual: string, original?: string | null) =>
        editando && atual === (original ?? "") ? original ?? null : formatarTextoUi(atual) || null;
      const fornecedorFinal = editando && fornecedorId === (lancamentoInicial?.fornecedorId ?? "")
        ? preservar(fornecedor, lancamentoInicial?.fornecedor)
        : formatarTextoUi(fornecedorSelecionado?.nome ?? fornecedor) || null;

      const payload = {
        descricao: preservar(descricao, lancamentoInicial?.descricao) ?? "",
        fluxo: fluxo === "entrada" ? "ENTRADA" : "SAIDA",
        tipo_caixa: "SHARE",
        categoria_id: categoria.id,
        categoria_nome: formatarTextoUi(categoria.nome),
        grupo_categoria: formatarTextoUi(categoria.grupo) || null,
        valor_total: valorNumerico,
        valor_centavos: Math.round(valorNumerico * 100),
        data: emissaoFinal,
        data_emissao: emissaoFinal,
        prazo: vencimentoFinal,
        data_vencimento: vencimentoFinal,
        fornecedor_id: fornecedorId || null,
        fornecedor: fornecedorFinal,
        fornecedor_nome: fornecedorFinal,
        ...(anexosDocumentos.find((anexo) => anexo.file && anexo.url && ["outro", "comanda"].includes(anexo.tipo))?.numero.trim()
          ? { numero_doc: anexosDocumentos.find((anexo) => anexo.file && anexo.url && ["outro", "comanda"].includes(anexo.tipo))?.numero.trim() }
          : {}),
        periodicidade: periodicidade || null,
        observacoes: preservar(observacoes, lancamentoInicial?.observacoes),
        categoria_cliente_id: categoriaClienteId || null,
        subcategoria_1: categoriaClienteSubcategoriaCampo === "subcategoria_1" ? categoriaClienteSelecionada?.subcategoria_1 || null : null,
        subcategoria_2: categoriaClienteSubcategoriaCampo === "subcategoria_2" ? categoriaClienteSelecionada?.subcategoria_2 || null : null,
        subcategoria_3: categoriaClienteSubcategoriaCampo === "subcategoria_3" ? categoriaClienteSelecionada?.subcategoria_3 || null : null,
        subcategoria_4: categoriaClienteSubcategoriaCampo === "subcategoria_4" ? categoriaClienteSelecionada?.subcategoria_4 || null : null,
      };

      const errosUpload: string[] = [];
      let urlComprovante: string | null = null;
      if (editando && arquivoComprovante) {
        const enviado = await enviarAnexoDocumentoSaida(arquivoComprovante, arquivoComprovante.name, {
          origem: "lancamento",
          documentoId: lancamentoInicial!.id,
        });
        urlComprovante = enviado.url;
      }

      const lancamento = editando
        ? await editarLancamento(lancamentoInicial!.id, {
            ...payload,
            valor_centavos: Math.round(valorNumerico * 100),
            ...(temBaixaEditavel
              ? {
                  data_pagamento: dataPagamento || null,
                  conta_bancaria_id: contaBancariaId === "nenhuma" ? null : contaBancariaId,
                  forma_pagamento: formaPagamento === "nenhuma" ? null : formaPagamento,
                  pago_por: preservar(pagoPor, lancamentoInicial?.pagoPor),
                }
              : {}),
            ...(urlComprovante ? { comprovante_url: urlComprovante } : {}),
          })
        : fluxo === "entrada" && classificacaoEntrada(categoria) === "OUTRAS ENTRADAS"
          ? await criarEntradaAvulsa({
              idempotency_key: chaveEntrada.current,
              descricao: payload.descricao,
              categoria_id: payload.categoria_id,
              valor_centavos: payload.valor_centavos,
              data_emissao: payload.data_emissao || "",
              data_vencimento: payload.data_vencimento,
              fornecedor_nome: payload.fornecedor_nome,
              observacoes: payload.observacoes,
              numero_doc: payload.numero_doc,
              periodicidade: payload.periodicidade,
            })
          : await (fluxo === "entrada" ? emitirReceita : criarDespesa)({
              idempotency_key: chaveEntrada.current,
              descricao: payload.descricao,
              valor_centavos: payload.valor_centavos,
              data_emissao: payload.data_emissao || "",
              data_vencimento: payload.data_vencimento,
              tipo_caixa: "SHARE",
              categoria_id: payload.categoria_id,
              categoria_nome: payload.categoria_nome,
              grupo_categoria: payload.grupo_categoria,
              categoria_cliente_id: payload.categoria_cliente_id,
              fornecedor_id: payload.fornecedor_id,
              fornecedor_nome: payload.fornecedor_nome,
              numero_doc: payload.numero_doc,
              periodicidade: payload.periodicidade,
              observacoes: payload.observacoes,
            });

      if (!editando && arquivoComprovante) {
        try {
          const enviado = await enviarAnexoDocumentoSaida(arquivoComprovante, arquivoComprovante.name, {
            origem: "lancamento",
            documentoId: lancamento.id,
          });
          urlComprovante = enviado.url;
        } catch {
          errosUpload.push(`COMPROVANTE: ${formatarTextoUi(arquivoComprovante.name)}`);
        }
      }

      const documentosComArquivo = anexosDocumentos.filter(
        (anexo): anexo is AnexoLinha & { file: File; url: string } => Boolean(anexo.file && anexo.url),
      );
      for (const anexo of documentosComArquivo) {
        try {
          await anexarDocumentoLancamento(lancamento.id, {
            nome: `${anexoTipoLabel(anexo.tipo)}${anexo.numero.trim() ? ` · ${anexo.numero.trim()}` : ""}`,
            url: anexo.url!,
            tipo: anexo.tipo,
            numero: anexo.numero.trim() || undefined,
          }, anexo.file);
        } catch {
          errosUpload.push(`DOCUMENTO: ${anexoTipoLabel(anexo.tipo)}`);
        }
      }

      const camposDocumentos = camposDosDocumentos(anexosDocumentos);
      const camposArquivos: Record<string, unknown> = {
        ...camposDocumentos,
        ...(!editando && urlComprovante ? { comprovante_url: urlComprovante } : {}),
      };
      if (Object.keys(camposArquivos).length) {
        try {
          await editarLancamento(lancamento.id, camposArquivos);
        } catch {
          errosUpload.push("GRAVAÇÃO DOS DOCUMENTOS/COMPROVANTE");
        }
      }

      const comprovanteFinal = urlComprovante || lancamentoInicial?.comprovanteUrl || undefined;
      let erroBaixaInicial: string | null = null;
      if (!editando && registrarBaixaInicial) {
        try {
          const dadosBaixa = {
            dataPagamento,
            bancoPagamento: contaBancariaId,
            contaBancariaId,
            formaPagamento: formaPagamento === "nenhuma" ? undefined : formaPagamento,
            comprovantePagamentoUrl: comprovanteFinal,
            valorEfetivoBaixaCentavos: divergente ? efetivoCentavos : undefined,
            motivoDivergenciaBaixa: divergente ? motivoDivergencia.trim() : undefined,
            pagoPor: pagoPor.trim() || (novaEntrada ? fornecedorFinal || undefined : undefined),
          };
          if (fluxo === "entrada") {
            await darBaixaFinanceiroShare({ id: lancamento.id, fluxo: "recebimento", dados: dadosBaixa });
          } else {
            await darBaixaFinanceiroShare({ id: lancamento.id, fluxo: "pagamento", dados: dadosBaixa });
          }
        } catch (erro) {
          erroBaixaInicial = userFacingMessage(erro, "Não foi possível confirmar a baixa.");
        }
      }

      if (errosUpload.length) {
        toast.error(
          `LANÇAMENTO SALVO, MAS NÃO FOI POSSÍVEL ANEXAR: ${errosUpload.join(", ")}. EDITE O LANÇAMENTO PARA TENTAR NOVAMENTE.`,
        );
      } else if (erroBaixaInicial) {
        toast.error(`Lançamento criado em aberto, mas a baixa não foi confirmada: ${erroBaixaInicial}. Registre a baixa pela tabela.`);
      } else {
        toast.success(
          editando
            ? "LANÇAMENTO ATUALIZADO."
            : registrarBaixaInicial
              ? `LANÇAMENTO REGISTRADO COMO ${fluxo === "entrada" ? "RECEBIDO" : "PAGO"}.`
              : "LANÇAMENTO DO CAIXA SHARE REGISTRADO EM ABERTO."
        );
      }

      aoCriar(lancamento);
      limpar();
      aoFechar();
    } catch (erro) {
      toast.error(
        erro instanceof Error
          ? formatarTextoUi(erro.message)
          : "NÃO FOI POSSÍVEL SALVAR O LANÇAMENTO.",
      );
    } finally {
      setSalvando(false);
    }
  };

  const mostrarSeletorFluxo = !somenteDespesa && !somenteEntrada;

  return (
    <Dialog
      open={aberto}
      onOpenChange={(estado) => {
        if (!estado) aoFechar();
      }}
    >
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[992px] my-0 overflow-y-auto rounded-[24px] border-border bg-background px-px py-0 sm:px-px sm:py-0 sm:pb-0 text-foreground uppercase shadow-2xl sm:w-full [&>button]:right-5 [&>button]:top-5 [&>button]:rounded-full [&>button]:bg-primary-foreground/10 [&>button]:p-1.5 dark:[&>button]:text-primary-foreground/85 [&>button]:hover:bg-primary-foreground/20 dark:[&>button]:hover:text-primary-foreground">
        <DialogHeader className="border-b border-border/60 bg-transparent px-5 pb-5 pt-5 text-left text-primary-foreground sm:px-6">
          <DialogTitle className="text-xl font-bold uppercase tracking-[-0.02em] text-foreground">
            {editando
              ? "EDITAR LANÇAMENTO"
              : somenteDespesa
                ? "NOVA CONTA A PAGAR"
                : novaEntrada ? "NOVA ENTRADA AVULSA" : "NOVO LANÇAMENTO"}
          </DialogTitle>
          <DialogDescription className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {novaEntrada ? "Entrada independente no Caixa Share. Não altera despesa, rateio ou reembolso do cliente." : "DESPESAS E ENTRADAS INTERNAS DA SHARE BRASIL. LANÇAMENTOS RATEADOS DE COTISTAS NÃO ENTRAM AQUI."}
          </DialogDescription>
        </DialogHeader>

        <div className="-my-1 space-y-4 bg-muted/30 px-[7px] py-0 dark:bg-background sm:px-[7px] sm:py-0">
          {novaEntrada ? (<>
<section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm"><div className="flex items-center gap-2 border-b border-border/70 pb-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary"><Receipt size={13} /></span><span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">Identificação</span></div>            {!editando && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="nl-status-inicial" className={LABEL_CLASS}>Status *</Label>
                  <Select
                    value={registrarBaixaInicial ? "baixado" : "aberto"}
                    onValueChange={(value) => {
                      const baixar = value === "baixado";
                      setRegistrarBaixaInicial(baixar);
                      if (baixar && !dataPagamento) setDataPagamento(new Date().toISOString().slice(0, 10));
                    }}
                  >
                    <SelectTrigger id="nl-status-inicial" className={SELECT_TRIGGER_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="aberto" className={SELECT_ITEM_CLASS}>Em aberto</SelectItem>
                      <SelectItem value="baixado" className={SELECT_ITEM_CLASS}>Recebido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
<div className="grid gap-4 sm:grid-cols-2">              <DataLancamentoField
                id="nl-data-emissao"
                label="DATA DE EMISSÃO"
                value={dataEmissao}
                onChange={setDataEmissao}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

              <DataLancamentoField
                id="nl-data-vencimento"
                label="VENCIMENTO"
                value={dataVencimento}
                onChange={setDataVencimento}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

</div><div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">            <div className="space-y-1.5">
              <Label htmlFor="nl-descricao" className={LABEL_CLASS}>
                DESCRIÇÃO *
              </Label>
              <Input
                id="nl-descricao"
                className={INPUT_CLASS}
                value={descricao}
                onChange={(evento) => setDescricao(sanitizarDigitacao(evento.target.value))}
                placeholder="EX.: TARIFA DE BOLETO — REEMBOLSO DO CLIENTE"
              />
            </div>

              <div className="space-y-1.5">
                <Label htmlFor="nl-valor" className={LABEL_CLASS}>
                  VALOR (R$) *
                </Label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-xs font-bold text-muted-foreground">
                    R$
                  </span>
                  <Input
                    id="nl-valor"
                    className={`${INPUT_CLASS} pl-9 font-mono text-base font-bold tabular-nums`}
                    inputMode="decimal"
                    value={valor}
                    onChange={(evento) => setValor(evento.target.value)}
                    placeholder="0,00"
                  />
                </div>
              </div>
</div><div className="space-y-1.5"><Label htmlFor="nl-pagador" className={LABEL_CLASS}>Pagador / origem do recebimento</Label><SearchableCombobox id="nl-pagador"
  items={opcoesPagadoresEntrada}
  value={pagadoresEntrada.find(p=>p.nome===fornecedor)?.id || fornecedor}
  selectedLabel={fornecedor || undefined}
  onChange={(id,label)=>{
    const cadastrado=pagadoresEntrada.find(p=>p.id===id);
    setFornecedorId("");
    setFornecedor(cadastrado?.nome ?? sanitizarDigitacao(label));
  }}
  placeholder={carregandoPagadores?"Carregando clientes e sócios…":"Buscar cliente, sócio ou digitar nome"}
  searchPlaceholder="Buscar cliente ou sócio de holding…"
  emptyMessage="Nenhum pagador encontrado."
  filterItem={(item,busca)=>item.label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").includes(busca.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR"))}
  allowFreeText clearable wrapSelectedLabel wrapItemLabels
  className="min-h-11 h-auto text-left"
/>
<p className="text-xs normal-case text-muted-foreground">{erroPagadores?"Não foi possível carregar os cadastros. Você ainda pode digitar o nome.":"Identificação do pagador, sem vincular a despesa ou o rateio do cliente."}</p></div></section><section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm"><div className="flex items-center gap-2 border-b border-border/70 pb-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary"><Layers size={13} /></span><span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">Classificação</span></div><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label className={LABEL_CLASS}>Fluxo *</Label><Select value={tipoEntrada} onValueChange={(v) => { setTipoEntrada(v as ClassificacaoEntrada); setCategoriaId(""); }}><SelectTrigger className={SELECT_TRIGGER_CLASS}><SelectValue /></SelectTrigger><SelectContent>{CLASSIFICACOES_ENTRADA.map((tipo) => <SelectItem key={tipo} value={tipo} className={SELECT_ITEM_CLASS}>{tipo}</SelectItem>)}</SelectContent></Select></div>            <div className="space-y-1.5">
              <Label className={LABEL_CLASS}>Categoria do Caixa Share *</Label>
              <Select value={categoriaId} onValueChange={selecionarCategoriaLancamento}>
                <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                  <SelectValue placeholder="SELECIONE A CATEGORIA" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px] uppercase">
                  {gruposCategoria.length === 0 && (
                    <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                      NENHUMA CATEGORIA CONFIGURADA PARA ESTE TIPO DE LANÇAMENTO.
                    </div>
                  )}
                  {gruposCategoria.map(([grupo, itens]) => (
                    <div key={grupo}>
                      <p className="bg-muted/70 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {formatarTextoUi(grupo)}
                      </p>
                      {itens.map((categoria) => (
                        <SelectItem
                          key={categoria.id}
                          value={categoria.id}
                          className={SELECT_ITEM_CLASS}
                        >
                          {formatarTextoUi(categoria.nome)}
                        </SelectItem>
                      ))}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>
              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>PERIODICIDADE{periodicidadeExigeEscolha ? " *" : ""}</Label>
                <Select
                  value={periodicidade}
                  onValueChange={(valorSelecionado) =>
                    setPeriodicidade(valorSelecionado as Periodicidade)
                  }
                >
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="SELECIONE A PERIODICIDADE" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    {opcoesPeriodicidade.map((opcao) => (
                      <SelectItem
                        key={opcao.id}
                        value={opcao.id}
                        className={SELECT_ITEM_CLASS}
                      >
                        {formatarTextoUi(opcao.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
</div></section>
          </>) : (<>
          {/* BLOCO 1: IDENTIFICAÇÃO, VALOR E CLASSIFICAÇÃO */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Receipt size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                IDENTIFICAÇÃO E CLASSIFICAÇÃO
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nl-descricao" className={LABEL_CLASS}>
                DESCRIÇÃO *
              </Label>
              <Input
                id="nl-descricao"
                className={INPUT_CLASS}
                value={descricao}
                onChange={(evento) => setDescricao(sanitizarDigitacao(evento.target.value))}
                placeholder="EX.: ALUGUEL DA SEDE — SETEMBRO"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {mostrarSeletorFluxo && (
                <div className="space-y-1.5">
                  <Label className={LABEL_CLASS}>TIPO DE FLUXO</Label>
                  <Select
                    value={fluxo}
                    onValueChange={(proximoFluxo) => {
                      setFluxo(proximoFluxo);
                      setCategoriaId("");
                    }}
                  >
                    <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="uppercase">
                      <SelectItem value="saida" className={SELECT_ITEM_CLASS}>
                        SAÍDA (DESPESA)
                      </SelectItem>
                      <SelectItem value="entrada" className={SELECT_ITEM_CLASS}>
                        ENTRADA (RECEITA)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="nl-valor" className={LABEL_CLASS}>
                  VALOR (R$) *
                </Label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-xs font-bold text-muted-foreground">
                    R$
                  </span>
                  <Input
                    id="nl-valor"
                    className={`${INPUT_CLASS} pl-9 font-mono text-base font-bold tabular-nums`}
                    inputMode="decimal"
                    value={valor}
                    onChange={(evento) => setValor(evento.target.value)}
                    placeholder="0,00"
                  />
                </div>
              </div>

            </div>

            <div className="space-y-1.5">
              <Label className={LABEL_CLASS}>CATEGORIA DO CAIXA (POR GRUPO) *</Label>
              <Select value={categoriaId} onValueChange={selecionarCategoriaLancamento}>
                <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                  <SelectValue placeholder="SELECIONE A CATEGORIA" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px] uppercase">
                  {gruposCategoria.length === 0 && (
                    <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                      NENHUMA CATEGORIA CONFIGURADA PARA ESTE TIPO DE LANÇAMENTO.
                    </div>
                  )}
                  {gruposCategoria.map(([grupo, itens]) => (
                    <div key={grupo}>
                      <p className="bg-muted/70 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {formatarTextoUi(grupo)}
                      </p>
                      {itens.map((categoria) => (
                        <SelectItem
                          key={categoria.id}
                          value={categoria.id}
                          className={SELECT_ITEM_CLASS}
                        >
                          {formatarTextoUi(categoria.nome)}
                        </SelectItem>
                      ))}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </section>

          {/* BLOCO 2: DATAS E RECORRÊNCIA */}
          <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Calendar size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                DATAS E PERIODICIDADE
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <DataLancamentoField
                id="nl-data-emissao"
                label="DATA DE EMISSÃO"
                value={dataEmissao}
                onChange={setDataEmissao}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

              <DataLancamentoField
                id="nl-data-vencimento"
                label="VENCIMENTO"
                value={dataVencimento}
                onChange={setDataVencimento}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>PERIODICIDADE{periodicidadeExigeEscolha ? " *" : ""}</Label>
                <Select
                  value={periodicidade}
                  onValueChange={(valorSelecionado) =>
                    setPeriodicidade(valorSelecionado as Periodicidade)
                  }
                >
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="SELECIONE A PERIODICIDADE" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    {opcoesPeriodicidade.map((opcao) => (
                      <SelectItem
                        key={opcao.id}
                        value={opcao.id}
                        className={SELECT_ITEM_CLASS}
                      >
                        {formatarTextoUi(opcao.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {!editando && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="nl-status-inicial">Situação inicial</Label>
                  <Select
                    value={registrarBaixaInicial ? "baixado" : "aberto"}
                    onValueChange={(value) => {
                      const baixar = value === "baixado";
                      setRegistrarBaixaInicial(baixar);
                      if (baixar && !dataPagamento) setDataPagamento(new Date().toISOString().slice(0, 10));
                    }}
                  >
                    <SelectTrigger id="nl-status-inicial" className="h-10 bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="aberto">Em aberto</SelectItem>
                      <SelectItem value="baixado">{fluxo === "entrada" ? "Recebido" : "Pago"}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </section>


          </>)}
          {/* BLOCO 3: DADOS DA BAIXA (QUANDO JÁ PAGO/RECEBIDO OU BAIXA INICIAL) */}
          {(temBaixaEditavel || (!editando && registrarBaixaInicial)) && (
            <section
              className="grid gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-2"
              aria-label="DADOS DA BAIXA"
            >
              <div className="flex items-start gap-2.5 border-b border-border/70 pb-2.5 sm:col-span-2">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CheckCircle2 size={13} />
                </span>
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                    {novaEntrada ? "Dados do recebimento" : "DADOS DA BAIXA"}
                  </h3>
                  <p className="text-[10px] font-medium uppercase text-muted-foreground">
                    {editando ? "EDITE OS DADOS DA BAIXA JÁ REGISTRADA NESTE LANÇAMENTO." : `INFORME OS DADOS DO ${fluxo === "entrada" ? "RECEBIMENTO" : "PAGAMENTO"} PARA REGISTRAR A BAIXA AGORA.`}
                  </p>
                </div>
              </div>

              {!editando && registrarBaixaInicial && <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="nl-valor-efetivo">Valor efetivamente {fluxo === "entrada" ? "recebido" : "pago"} (R$)</Label>
                <Input id="nl-valor-efetivo" inputMode="decimal" value={valorEfetivoBaixa} onChange={e => setValorEfetivoBaixa(e.target.value)} placeholder="Deixe em branco para usar o valor original" className="bg-card text-foreground" />
                {valorEfetivoBaixa.trim() && <><Label htmlFor="nl-motivo-divergencia">Motivo da divergência</Label><Textarea id="nl-motivo-divergencia" value={motivoDivergencia} onChange={e => setMotivoDivergencia(e.target.value)} rows={2} placeholder="Ex.: taxa de boleto ou desconto à vista" className="bg-card text-foreground" /></>}
              </div>}
              <DataLancamentoField
                id="nl-data-pagamento"
                label={`DATA DO ${fluxo === "entrada" ? "RECEBIMENTO" : "PAGAMENTO"}`}
                required={!editando && registrarBaixaInicial}
                value={dataPagamento}
                onChange={setDataPagamento}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>CONTA BANCÁRIA{!editando && registrarBaixaInicial ? " *" : ""}</Label>
                <Select value={contaBancariaId} onValueChange={setContaBancariaId}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="SELECIONE A CONTA" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    <SelectItem value="nenhuma" className={SELECT_ITEM_CLASS}>
                      NÃO INFORMADA
                    </SelectItem>
                    {contaBancariaId !== "nenhuma" &&
                      !contasBancarias.some((conta) => conta.id === contaBancariaId) && (
                        <SelectItem value={contaBancariaId} className={SELECT_ITEM_CLASS}>
                          {formatarTextoUi(
                            lancamentoInicial?.contaBancariaRotulo || contaBancariaId,
                          )}
                        </SelectItem>
                      )}
                    {contasBancarias.map((conta) => (
                      <SelectItem
                        key={conta.id}
                        value={conta.id}
                        className={SELECT_ITEM_CLASS}
                      >
                        {formatarTextoUi(conta.banco)}
                        {conta.numero_conta ? ` · ${formatarTextoUi(conta.numero_conta)}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>FORMA DE PAGAMENTO</Label>
                <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="SELECIONE A FORMA" />
                  </SelectTrigger>
                  <SelectContent className="uppercase">
                    <SelectItem value="nenhuma" className={SELECT_ITEM_CLASS}>
                      NÃO INFORMADA
                    </SelectItem>
                    {formaPagamento !== "nenhuma" &&
                      !FORMAS_BAIXA.some(
                        (forma) => formatarTextoUi(forma) === formatarTextoUi(formaPagamento),
                      ) && (
                        <SelectItem value={formaPagamento} className={SELECT_ITEM_CLASS}>
                          {formatarTextoUi(formaPagamento)}
                        </SelectItem>
                      )}
                    {FORMAS_BAIXA.map((forma) => (
                      <SelectItem key={forma} value={forma} className={SELECT_ITEM_CLASS}>
                        {formatarTextoUi(forma)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nl-pago-por" className={LABEL_CLASS}>
                  {fluxo === "entrada" ? "RECEBIDO DE" : "PAGO POR"}
                </Label>
                <Input
                  id="nl-pago-por"
                  className={INPUT_CLASS}
                  value={pagoPor}
                  onChange={(evento) => setPagoPor(sanitizarDigitacao(evento.target.value))}
                  placeholder={fluxo === "entrada" ? "NOME DO PAGADOR" : "RESPONSÁVEL PELO PAGAMENTO"}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <AnexosDinamicos
                  file={arquivoComprovante}
                  onFileChange={(arquivo) => {
                    if (arquivo && (!tipoAnexoLancamentoPermitido(arquivo) || arquivo.size > LIMITE_ANEXO_LANCAMENTO)) {
                      toast.error("SELECIONE UM PDF OU UMA IMAGEM COMPATÍVEL DE ATÉ 20 MB.");
                      return;
                    }
                    setArquivoComprovante(arquivo);
                  }}
                  accept={ACCEPT_ANEXO_LANCAMENTO}
                  maxSizeMb={20}
                  label={`Comprovante do ${fluxo === "entrada" ? "recebimento" : "pagamento"}`}
                  description="PDF ou imagem · até 20 MB"
                  existingUrl={lancamentoInicial?.comprovanteUrl ?? null}
                  existingName={lancamentoInicial?.comprovanteUrl ? "Comprovante já anexado" : null}
                  onView={(url) => { void abrirDocumentoFinanceiro(url).catch(() => toast.error("Não foi possível abrir o anexo.")); }}
                />
              </div>
            </section>
          )}

          {/* BLOCO 4: VÍNCULOS, COMPROVANTES E OBSERVAÇÕES */}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Layers size={13} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">
                {novaEntrada ? "Documentos e observações" : "VÍNCULOS E DOCUMENTAÇÃO"}
              </span>
            </div>

            {!novaEntrada && <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>FORNECEDOR</Label>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1 uppercase [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-input [&_button]:bg-background [&_button]:text-xs [&_button]:font-semibold [&_button]:uppercase [&_button]:text-foreground [&_input]:uppercase">
                    <SearchableCombobox
                      items={fornecedoresDisponiveis.map((item) => ({
                        id: item.id,
                        label: `${formatarTextoUi(item.nome)}${
                          item.cidade ? ` · ${formatarTextoUi(item.cidade)}` : ""
                        }`,
                      }))}
                      value={fornecedorId || fornecedor}
                      selectedLabel={fornecedor || undefined}
                      onChange={(id, label) => {
                        setFornecedorId(id);
                        setFornecedor(formatarTextoUi(label.split(" · ")[0]));
                      }}
                      placeholder="SELECIONE O FORNECEDOR"
                      searchPlaceholder="BUSCAR FORNECEDOR..."
                      emptyMessage="NENHUM FORNECEDOR ENCONTRADO."
                      clearable
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Cadastrar novo fornecedor"
                    title="Cadastrar novo fornecedor"
                    onClick={() => setNovoFornecedorAberto(true)}
                    className="h-10 w-10 shrink-0 rounded-xl border-input p-0 text-primary hover:bg-primary/5"
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>CATEGORIA DO CLIENTE (OPCIONAL)</Label>
                <Select
                  value={categoriaClienteId || "nenhuma"}
                  onValueChange={(value) => {
                    const id = value === "nenhuma" ? "" : value;
                    setCategoriaClienteId(id);
                    setCategoriaClienteSubcategoriaCampo("");
                    const sugestao = sugerirPeriodicidadeCategoria(categoriasCliente.find((item) => item.id === id)?.nome);
                    if (sugestao.periodicidade) setPeriodicidade(sugestao.periodicidade);
                    else if (sugestao.exigeEscolha) setPeriodicidade("" as Periodicidade); else setPeriodicidade((atual) => atual || "ÚNICO");
                  }}
                >
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}>
                    <SelectValue placeholder="SEM CATEGORIA DE CLIENTE" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px] uppercase">
                    <SelectItem value="nenhuma" className={SELECT_ITEM_CLASS}>
                      SEM CATEGORIA DE CLIENTE
                    </SelectItem>
                    {categoriasCliente.map((item) => (
                      <SelectItem key={item.id} value={item.id} className={SELECT_ITEM_CLASS}>
                        {formatarTextoUi(item.nome)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {opcoesSubcategoriaCliente.length > 0 && <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>SUBCATEGORIA DO CLIENTE *</Label>
                <Select value={categoriaClienteSubcategoriaCampo} onValueChange={(value) => setCategoriaClienteSubcategoriaCampo(value as typeof categoriaClienteSubcategoriaCampo)}>
                  <SelectTrigger className={SELECT_TRIGGER_CLASS}><SelectValue placeholder="SELECIONE A SUBCATEGORIA" /></SelectTrigger>
                  <SelectContent className="uppercase">{opcoesSubcategoriaCliente.map((opcao) => <SelectItem key={opcao.campo} value={opcao.campo} className={SELECT_ITEM_CLASS}>{formatarTextoUi(opcao.nome)}</SelectItem>)}</SelectContent>
                </Select>
              </div>}

            </div>}

            {Boolean(lancamentoInicial?.anexos?.length) && (
              <div className="space-y-2">
                <p className={LABEL_CLASS}>Documentos já anexados</p>
                <div className="flex flex-wrap gap-2">
                  {lancamentoInicial!.anexos!.map((anexo) => (
                    <Button key={anexo.url} type="button" variant="outline" size="sm" onClick={() => { void abrirDocumentoFinanceiro(anexo.url).catch(() => toast.error("Não foi possível abrir o anexo.")); }}>
                      <Receipt size={14} />
                      {anexo.nome}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-3">
              <AnexosDinamicosField
                anexos={anexosDocumentos}
                onChange={setAnexosDocumentos}
                allowedTypes={TIPOS_DOCUMENTAIS}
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
              <Label htmlFor="nl-obs" className={LABEL_CLASS}>
                Observações do lançamento (opcional)
              </Label>
              <Textarea
                id="nl-obs"
                rows={2}
                className="min-h-16 rounded-xl border-input bg-card text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                value={observacoes}
                onChange={(evento) => setObservacoes(sanitizarDigitacao(evento.target.value))}
                placeholder="Informações adicionais sobre a entrada ou saída..."
              />
            </div>
          </section>
        </div>

        {/* RODAPÉ FIXO ADAPTÁVEL AO TEMA */}
        <DialogFooter className="sticky bottom-0 z-10 gap-2 border-t border-border bg-card/95 px-5 py-3.5 backdrop-blur sm:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={aoFechar}
            disabled={salvando}
            className="min-h-10 rounded-full border-border bg-background px-5 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="min-h-10 gap-2 rounded-full bg-primary px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            {salvando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            {editando ? "SALVAR ALTERAÇÕES" : novaEntrada ? "REGISTRAR ENTRADA" : "SALVAR LANÇAMENTO"}
          </Button>
        </DialogFooter>
        <Dialog open={novoFornecedorAberto} onOpenChange={(aberto) => { if (!salvandoFornecedor) setNovoFornecedorAberto(aberto); }}>
          <DialogContent className="max-h-[90dvh] max-w-[640px] overflow-y-auto rounded-2xl border-border bg-background text-foreground">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">Novo fornecedor</DialogTitle>
              <DialogDescription>Cadastre o fornecedor e ele ficará selecionado neste lançamento.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="nl-fornecedor-nome">Nome completo *</Label>
                <Input id="nl-fornecedor-nome" autoFocus value={dadosNovoFornecedor.nome_completo} onChange={(evento) => alterarCampoFornecedor("nome_completo", evento.target.value)} placeholder="Nome / razão social" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-apelido">Nome de exibição</Label>
                <Input id="nl-fornecedor-apelido" value={dadosNovoFornecedor.apelido} onChange={(evento) => alterarCampoFornecedor("apelido", evento.target.value)} placeholder="Nome curto (opcional)" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-documento">CPF / CNPJ</Label>
                <Input id="nl-fornecedor-documento" value={dadosNovoFornecedor.documento} onChange={(evento) => alterarCampoFornecedor("documento", evento.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-telefone">Telefone</Label>
                <Input id="nl-fornecedor-telefone" value={dadosNovoFornecedor.telefone} onChange={(evento) => alterarCampoFornecedor("telefone", evento.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-contato">Pessoa de contato</Label>
                <Input id="nl-fornecedor-contato" value={dadosNovoFornecedor.pessoa_contato} onChange={(evento) => alterarCampoFornecedor("pessoa_contato", evento.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-cidade">Cidade</Label>
                <Input id="nl-fornecedor-cidade" value={dadosNovoFornecedor.cidade} onChange={(evento) => alterarCampoFornecedor("cidade", evento.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-fornecedor-uf">UF</Label>
                <Input id="nl-fornecedor-uf" maxLength={2} value={dadosNovoFornecedor.uf} onChange={(evento) => alterarCampoFornecedor("uf", evento.target.value.toUpperCase())} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="nl-fornecedor-endereco">Endereço</Label>
                <Input id="nl-fornecedor-endereco" value={dadosNovoFornecedor.endereco} onChange={(evento) => alterarCampoFornecedor("endereco", evento.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNovoFornecedorAberto(false)} disabled={salvandoFornecedor}>Cancelar</Button>
              <Button type="button" onClick={() => void salvarNovoFornecedor()} disabled={salvandoFornecedor || !dadosNovoFornecedor.nome_completo.trim()}>
                {salvandoFornecedor ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                Cadastrar fornecedor
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
