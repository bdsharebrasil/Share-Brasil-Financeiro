import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileDown,
  RotateCcw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoShare from "@/assets/share-signature-logo.png";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { useContasAPagar } from "@/hooks/useContasAPagar";
import { useContasAReceber } from "@/hooks/useContasAReceber";
import {
  buscarLancamentosComContasBancarias,
  buscarMovimentosHolding,
  buscarOpcoesFinanceiroShare,
  formatarData,
  formatarMoeda,
  type CategoriaCaixaShare,
  type MovimentoHoldingPendente,
} from "@/lib/financeiro-share-api";
import type { Lancamento } from "./tipos";
import {
  linhasDeContasAPagar,
  linhasDeContasAReceber,
  linhasDeLancamentosEntradaShare,
  linhasDeMovimentosHoldingNoCaixaShare,
  type LinhaConta,
} from "./linhas-contas";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type FiltroSegmento =
  | "TODOS"
  | "ENTRADA"
  | "SAIDA"
  | "EMPRESA"
  | "IMPOSTOS"
  | "PARTICULAR"
  | "FOLHA"
  | "REEMBOLSOS";

type FiltroStatus = "TODOS" | "QUITADOS" | "ABERTOS";
type ModoDataRelatorio = "COMPETENCIA" | "VENCIMENTO";
type ChaveOrdenacao = "data" | "descricao" | "categoria" | "parte" | "status" | "valor";

/* ---------- Estilos reutilizáveis ---------- */
const CONTROLE =
  "h-8 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-foreground outline-none transition-colors focus:border-primary";

const TH = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide";
const TH_BTN = "inline-flex items-center gap-1 transition-colors hover:text-foreground";
const TD = "px-3 py-1.5";

function mesAtualIso() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

function rotuloMes(mes: string) {
  const nome = new Date(`${mes}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} ${mes.slice(0, 4)}`;
}

function deslocarMes(mes: string, delta: number) {
  const d = new Date(`${mes}-01T12:00:00`);
  d.setMonth(d.getMonth() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fluxoLinha(linha: LinhaConta): "ENTRADA" | "SAIDA" {
  return linha.fluxo === "ENTRADA" || linha.fluxo === "ENTRADA REEMBOLSO" || linha.fluxo === "RECEITA"
    ? "ENTRADA"
    : "SAIDA";
}

function grupoNormalizado(linha: LinhaConta): string {
  const raw = linha.raw as unknown as Record<string, unknown>;
  return String(linha.grupoCategoria ?? raw.grupoCategoria ?? raw.grupo_categoria ?? "").trim().toUpperCase();
}

function ehReembolso(linha: LinhaConta): boolean {
  const raw = linha.raw as unknown as Record<string, unknown>;
  const origem = String(raw.origemTipo ?? raw.origem_tipo ?? "").trim().toUpperCase();
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  const grupo = grupoNormalizado(linha);
  return (
    raw.reembolsavel === true ||
    raw.reembolsavel === 1 ||
    raw.reembolsavel === "1" ||
    origem.includes("REEMBOLSO") ||
    categoria.includes("REEMBOLSO") ||
    grupo.includes("REEMBOLS")
  );
}

function ehImposto(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return (
    grupo.includes("IMPOSTO") ||
    /\b(IMPOSTO|DARF|ISS|PIS|COFINS|CSLL|IRPJ|IRRF|INSS|FGTS|SIMPLES|TRIBUTO)\b/.test(categoria)
  );
}

function ehParticular(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  return grupo === "PARTICULAR" || grupo.includes("PARTICULAR");
}

function ehFolha(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return (
    grupo.includes("FOLHA") ||
    categoria.includes("SALARIO") ||
    categoria.includes("SALÁRIO") ||
    categoria.includes("FERIAS") ||
    categoria.includes("FÉRIAS")
  );
}

function ehDespesaEmpresa(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  return grupo === "DESPESAS EMPRESA" || (grupo.includes("EMPRESA") && !ehParticular(linha));
}

function correspondeSegmento(linha: LinhaConta, segmento: FiltroSegmento): boolean {
  if (segmento === "TODOS") return true;
  if (segmento === "ENTRADA") return fluxoLinha(linha) === "ENTRADA";
  if (segmento === "SAIDA") return fluxoLinha(linha) === "SAIDA";
  if (segmento === "EMPRESA") return ehDespesaEmpresa(linha);
  if (segmento === "IMPOSTOS") return ehImposto(linha);
  if (segmento === "PARTICULAR") return ehParticular(linha);
  if (segmento === "FOLHA") return ehFolha(linha);
  if (segmento === "REEMBOLSOS") return ehReembolso(linha);
  return true;
}

function dataBaseLinha(linha: LinhaConta, modoData: ModoDataRelatorio): string {
  if (modoData === "VENCIMENTO") {
    return linha.dataVencimento || linha.dataLancamento || "";
  }
  return linha.dataLancamento || linha.dataVencimento || "";
}

function rotuloSituacao(linha: LinhaConta) {
  if (linha.situacao === "ATRASADO") return "EM ATRASO";
  if (linha.statusOriginal === "PENDENTE" || linha.statusOriginal === "EM_ABERTO") return "EM ABERTO";
  return String(linha.statusOriginal || linha.situacao).replace(/_/g, " ");
}

function escaparCsv(valor: unknown): string {
  const texto = String(valor ?? "").replace(/"/g, '""');
  return `"${texto}"`;
}

const SEGMENTOS: Array<{ id: FiltroSegmento; label: string }> = [
  { id: "TODOS", label: "Todos os lançamentos" },
  { id: "ENTRADA", label: "Somente Entradas" },
  { id: "SAIDA", label: "Somente Saídas" },
  { id: "EMPRESA", label: "Somente Despesas Empresa" },
  { id: "IMPOSTOS", label: "Somente Impostos" },
  { id: "PARTICULAR", label: "Somente Despesas Particulares" },
  { id: "FOLHA", label: "Folha de Pagamento" },
  { id: "REEMBOLSOS", label: "Reembolsos" },
];

type Props = {
  mesInicial?: string;
  segmentoFixo?: FiltroSegmento;
  aoVoltar?: () => void;
};

export function RelatorioMensalCaixaShare({ mesInicial, segmentoFixo, aoVoltar }: Props = {}) {
  const pagar = useContasAPagar({ incluirLancamentos: true, incluirReembolsos: true });
  const receber = useContasAReceber();

  const [mes, setMes] = useState(() => mesInicial && /^\d{4}-\d{2}$/.test(mesInicial) ? mesInicial : mesAtualIso());
  const [modoData, setModoData] = useState<ModoDataRelatorio>("COMPETENCIA");
  const [segmento, setSegmento] = useState<FiltroSegmento>(segmentoFixo ?? "TODOS");
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatus>("TODOS");
  const [grupoSelecionado, setGrupoSelecionado] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [ordenacao, setOrdenacao] = useState<{ chave: ChaveOrdenacao; asc: boolean }>({
    chave: "data",
    asc: true,
  });

  const [categorias, setCategorias] = useState<CategoriaCaixaShare[]>([]);
  const [lancamentosDiretos, setLancamentosDiretos] = useState<Lancamento[]>([]);
  const [movimentosHolding, setMovimentosHolding] = useState<MovimentoHoldingPendente[]>([]);
  const [carregandoAux, setCarregandoAux] = useState(true);
  const [erroAux, setErroAux] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);

  const carregarAuxiliares = useCallback(async () => {
    setCarregandoAux(true);
    setErroAux(null);
    try {
      const [opcoes, diretos, movimentos] = await Promise.all([
        buscarOpcoesFinanceiroShare(),
        buscarLancamentosComContasBancarias(),
        buscarMovimentosHolding(),
      ]);
      if (opcoes?.categorias) setCategorias(opcoes.categorias);
      setLancamentosDiretos(diretos ?? []);
      setMovimentosHolding(movimentos ?? []);
    } catch (error) {
      setErroAux(userFacingMessage(error, "Alguns dados complementares não puderam ser carregados."));
    } finally {
      setCarregandoAux(false);
    }
  }, []);

  useEffect(() => {
    void carregarAuxiliares();
  }, [carregarAuxiliares]);

  // Limpa filtro de grupo ao mudar competência ou segmento principal
  useEffect(() => {
    setGrupoSelecionado(null);
  }, [mes, segmento, statusFiltro, modoData]);

  const atualizar = () => {
    pagar.recarregar();
    receber.recarregar();
    void carregarAuxiliares();
  };
  void atualizar;

  const limparFiltros = () => {
    setBusca("");
    setSegmento("TODOS");
    setStatusFiltro("TODOS");
    setGrupoSelecionado(null);
    setModoData("COMPETENCIA");
  };

  const temFiltroAtivo =
    busca.trim() !== "" ||
    segmento !== "TODOS" ||
    statusFiltro !== "TODOS" ||
    grupoSelecionado !== null ||
    modoData !== "COMPETENCIA";

  const gruposPorCategoria = useMemo(() => {
    const porId = new Map<string, string>();
    const porNome = new Map<string, string>();
    for (const cat of categorias) {
      const grupo = String(cat.grupo ?? "").trim();
      if (!grupo) continue;
      if (cat.id) porId.set(cat.id, grupo);
      if (cat.nome) porNome.set(cat.nome.trim().toUpperCase(), grupo);
    }
    return { porId, porNome };
  }, [categorias]);

  const linhasMesBase = useMemo(() => {
    const idsReceber = new Set(
      receber.contas.flatMap((c) => [c.id, c.lancamentoId].filter((v): v is string => Boolean(v))),
    );
    const entradasReceber = linhasDeContasAReceber(receber.contas);
    const entradasDiretas = linhasDeLancamentosEntradaShare(lancamentosDiretos).filter(
      (l) => !idsReceber.has(l.id),
    );
    const saidasPagar = linhasDeContasAPagar(pagar.contas);
    const movimentosShare = linhasDeMovimentosHoldingNoCaixaShare(
      movimentosHolding.filter(
        (m) =>
          String(m.status).toUpperCase() === "PAGO" &&
          String(m.conta_tipo_caixa).toUpperCase() === "SHARE" &&
          !pagar.contas.some((c) => c.movimentoHoldingId === m.id),
      ),
    );

    const unicas = new Map<string, LinhaConta>();
    for (const linha of [...entradasReceber, ...entradasDiretas, ...saidasPagar, ...movimentosShare]) {
      const dataRef = dataBaseLinha(linha, modoData);
      if (dataRef.slice(0, 7) !== mes) continue;
      if (linha.situacao === "CANCELADO") continue;

      const raw = linha.raw as unknown as Record<string, unknown>;
      const catId = String(raw.categoriaId ?? raw.categoria_id ?? raw.categoria_share_id ?? "");
      const grupo =
        linha.grupoCategoria ||
        (catId ? gruposPorCategoria.porId.get(catId) : undefined) ||
        gruposPorCategoria.porNome.get(String(linha.categoria ?? "").trim().toUpperCase()) ||
        null;

      const enriquecida = { ...linha, grupoCategoria: grupo };
      const chave = `${enriquecida.caixa}:${enriquecida.id}:${enriquecida.fluxo}`;
      if (!unicas.has(chave)) unicas.set(chave, enriquecida);
    }

    return [...unicas.values()];
  }, [receber.contas, lancamentosDiretos, pagar.contas, movimentosHolding, mes, modoData, gruposPorCategoria]);

  const obterRotuloGrupo = useCallback((linha: LinhaConta) => {
    return (
      linha.grupoCategoria ||
      (fluxoLinha(linha) === "ENTRADA" ? "RECEITAS / ENTRADAS" : linha.categoria || "SEM GRUPO")
    );
  }, []);

  // Base antes do filtro de clique em grupo, para montar a tabela consolidada por grupo
  const linhasAntesDoGrupo = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return linhasMesBase.filter((linha) => {
      if (segmentoFixo && !correspondeSegmento(linha, segmentoFixo)) return false;
      if (!correspondeSegmento(linha, segmento)) return false;
      if (statusFiltro === "QUITADOS" && linha.situacao !== "PAGO") return false;
      if (statusFiltro === "ABERTOS" && linha.situacao === "PAGO") return false;
      if (!termo) return true;

      const parte = (fluxoLinha(linha) === "ENTRADA" ? linha.favorecido : linha.fornecedor) || "";
      const alvo = [
        linha.descricao,
        linha.categoria,
        linha.grupoCategoria,
        parte,
        linha.contaBancaria,
        linha.documento,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return alvo.includes(termo);
    });
  }, [linhasMesBase, segmento, segmentoFixo, statusFiltro, busca]);

  const consolidadoPorGrupo = useMemo(() => {
    const mapa = new Map<
      string,
      { grupo: string; quantidade: number; entradas: number; saidas: number }
    >();
    for (const linha of linhasAntesDoGrupo) {
      const grupo = obterRotuloGrupo(linha);
      const atual = mapa.get(grupo) ?? { grupo, quantidade: 0, entradas: 0, saidas: 0 };
      atual.quantidade += 1;
      if (fluxoLinha(linha) === "ENTRADA") atual.entradas += linha.valor;
      else atual.saidas += linha.valor;
      mapa.set(grupo, atual);
    }
    return [...mapa.values()].sort((a, b) => b.saidas + b.entradas - (a.saidas + a.entradas));
  }, [linhasAntesDoGrupo, obterRotuloGrupo]);
  void consolidadoPorGrupo;

  const linhasFiltradas = useMemo(() => {
    const base = grupoSelecionado
      ? linhasAntesDoGrupo.filter((linha) => obterRotuloGrupo(linha) === grupoSelecionado)
      : linhasAntesDoGrupo;

    return [...base].sort((a, b) => {
      let cmp = 0;
      switch (ordenacao.chave) {
        case "data":
          cmp = dataBaseLinha(a, modoData).localeCompare(dataBaseLinha(b, modoData), "pt-BR");
          break;
        case "descricao":
          cmp = a.descricao.localeCompare(b.descricao, "pt-BR");
          break;
        case "categoria":
          cmp = `${a.categoria || ""} ${a.grupoCategoria || ""}`.localeCompare(
            `${b.categoria || ""} ${b.grupoCategoria || ""}`,
            "pt-BR",
          );
          break;
        case "parte": {
          const pA = (fluxoLinha(a) === "ENTRADA" ? a.favorecido : a.fornecedor) || "";
          const pB = (fluxoLinha(b) === "ENTRADA" ? b.favorecido : b.fornecedor) || "";
          cmp = pA.localeCompare(pB, "pt-BR");
          break;
        }
        case "status":
          cmp = rotuloSituacao(a).localeCompare(rotuloSituacao(b), "pt-BR");
          break;
        case "valor":
          cmp = a.valor - b.valor;
          break;
      }
      if (cmp === 0) cmp = a.descricao.localeCompare(b.descricao, "pt-BR");
      return ordenacao.asc ? cmp : -cmp;
    });
  }, [linhasAntesDoGrupo, grupoSelecionado, obterRotuloGrupo, ordenacao, modoData]);

  const totaisFiltrados = useMemo(() => {
    return linhasFiltradas.reduce(
      (acc, linha) => {
        if (fluxoLinha(linha) === "ENTRADA") {
          acc.entradas += linha.valor;
        } else {
          acc.saidas += linha.valor;
          if (ehDespesaEmpresa(linha)) acc.despesasEmpresa += linha.valor;
          if (ehImposto(linha)) acc.impostos += linha.valor;
          if (ehParticular(linha)) acc.particulares += linha.valor;
        }
        return acc;
      },
      { entradas: 0, saidas: 0, despesasEmpresa: 0, impostos: 0, particulares: 0 },
    );
  }, [linhasFiltradas]);

  function alternarOrdenacao(chave: ChaveOrdenacao) {
    setOrdenacao((atual) =>
      atual.chave === chave ? { chave, asc: !atual.asc } : { chave, asc: chave !== "valor" },
    );
  }

  function exportarCsv() {
    if (!linhasFiltradas.length) {
      toast.error("Não há lançamentos no filtro atual para exportar.");
      return;
    }

    const cabecalho = [
      modoData === "VENCIMENTO" ? "Vencimento" : "Data",
      "Descrição",
      "Categoria",
      "Grupo",
      "Favorecido / Fornecedor",
      "Conta",
      "Status",
      "Entrada",
      "Saída",
    ];

    const linhasCsv = linhasFiltradas.map((linha) => {
      const ehEntrada = fluxoLinha(linha) === "ENTRADA";
      const dt = dataBaseLinha(linha, modoData);
      return [
        dt ? formatarData(dt.slice(0, 10)) : "—",
        linha.descricao || "—",
        linha.categoria || "—",
        obterRotuloGrupo(linha),
        (ehEntrada ? linha.favorecido : linha.fornecedor) || "—",
        linha.contaBancaria || "—",
        rotuloSituacao(linha),
        ehEntrada ? linha.valor.toFixed(2).replace(".", ",") : "",
        !ehEntrada ? linha.valor.toFixed(2).replace(".", ",") : "",
      ]
        .map(escaparCsv)
        .join(";");
    });

    const rodapeCsv = [
      "TOTAL FILTRADO",
      "",
      "",
      "",
      "",
      "",
      "",
      totaisFiltrados.entradas.toFixed(2).replace(".", ","),
      totaisFiltrados.saidas.toFixed(2).replace(".", ","),
    ]
      .map(escaparCsv)
      .join(";");

    const conteudo = ["\uFEFF" + cabecalho.map(escaparCsv).join(";"), ...linhasCsv, rodapeCsv].join("\r\n");
    const blob = new Blob([conteudo], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio-caixa-share-${mes}-${segmento.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Planilha CSV exportada.");
  }
  void exportarCsv;

  async function exportarPdf() {
    if (!linhasFiltradas.length) {
      toast.error("Não há lançamentos no filtro atual para exportar.");
      return;
    }
    setExportando(true);
    try {
      const respostaLogo = await fetch(logoShare);
      if (!respostaLogo.ok) throw new Error("Não foi possível carregar a logo da Share.");
      const blobLogo = await respostaLogo.blob();
      const logoData = await new Promise<string>((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result));
        leitor.onerror = () => reject(new Error("Erro ao preparar a logo para PDF."));
        leitor.readAsDataURL(blobLogo);
      });

      const rotuloSeg = SEGMENTOS.find((s) => s.id === segmento)?.label ?? "Todos os lançamentos";
      const sufixoFiltro = grupoSelecionado ? ` · Grupo: ${grupoSelecionado}` : "";
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      const emitirCabecalho = () => {
        doc.addImage(logoData, "PNG", 14, 6, 34, 18);
        doc.setTextColor(23, 61, 96);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.text("CAIXA SHARE · RELATÓRIO MENSAL", 55, 13);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(`${rotuloMes(mes)} · ${rotuloSeg}${sufixoFiltro}`, 55, 19);
        doc.setTextColor(95, 108, 122);
        doc.setFontSize(8);
        doc.text(
          `Emitido em ${new Date().toLocaleString("pt-BR")} · ${linhasFiltradas.length} lançamentos`,
          55,
          24,
        );
        doc.setDrawColor(34, 91, 132);
        doc.setLineWidth(0.5);
        doc.line(14, 29, doc.internal.pageSize.getWidth() - 14, 29);
      };

      const body = linhasFiltradas.map((linha) => {
        const dt = dataBaseLinha(linha, modoData);
        return [
          dt ? formatarData(dt.slice(0, 10)) : "—",
          linha.descricao || "—",
          linha.grupoCategoria
            ? `${linha.categoria || "—"} (${linha.grupoCategoria})`
            : linha.categoria || "—",
          (fluxoLinha(linha) === "ENTRADA" ? linha.favorecido : linha.fornecedor) || "—",
          linha.contaBancaria || "—",
          rotuloSituacao(linha),
          fluxoLinha(linha) === "ENTRADA" ? formatarMoeda(linha.valor) : "",
          fluxoLinha(linha) === "SAIDA" ? formatarMoeda(linha.valor) : "",
        ];
      });

      autoTable(doc, {
        head: [
          [
            modoData === "VENCIMENTO" ? "Vencimento" : "Data",
            "Descrição",
            "Categoria / Grupo",
            "Favorecido / Fornecedor",
            "Conta",
            "Status",
            "Entrada",
            "Saída",
          ],
        ],
        body,
        foot: [
          [
            "TOTAL FILTRADO",
            "",
            "",
            "",
            "",
            "",
            formatarMoeda(totaisFiltrados.entradas),
            formatarMoeda(totaisFiltrados.saidas),
          ],
        ],
        startY: 34,
        margin: { top: 34, bottom: 16, left: 14, right: 14 },
        styles: { fontSize: 7.5, cellPadding: 2.2 },
        headStyles: { fillColor: [31, 64, 104] },
        footStyles: { fillColor: [235, 240, 246], textColor: [20, 35, 55], fontStyle: "bold" },
        didDrawPage: emitirCabecalho,
      });

      const totalPaginas = doc.getNumberOfPages();
      const saldoExibido = totaisFiltrados.entradas - totaisFiltrados.saidas;
      for (let p = 1; p <= totalPaginas; p += 1) {
        doc.setPage(p);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(95, 108, 122);
        doc.text(
          `Entradas: ${formatarMoeda(totaisFiltrados.entradas)} · Saídas: ${formatarMoeda(totaisFiltrados.saidas)} · Saldo: ${formatarMoeda(saldoExibido)} · Desp. Empresa: ${formatarMoeda(totaisFiltrados.despesasEmpresa)} · Impostos: ${formatarMoeda(totaisFiltrados.impostos)} · Particulares: ${formatarMoeda(totaisFiltrados.particulares)}`,
          14,
          doc.internal.pageSize.getHeight() - 7,
        );
        doc.text(
          `Página ${p} de ${totalPaginas}`,
          doc.internal.pageSize.getWidth() - 14,
          doc.internal.pageSize.getHeight() - 7,
          { align: "right" },
        );
      }

      doc.save(`relatorio-caixa-share-${mes}-${segmento.toLowerCase()}.pdf`);
      toast.success("Relatório mensal exportado em PDF.");
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível gerar o PDF."));
    } finally {
      setExportando(false);
    }
  }

  const carregando = pagar.carregando || receber.carregando || carregandoAux;
  const saldoFiltrado = totaisFiltrados.entradas - totaisFiltrados.saidas;

  return (
    <div className="space-y-4">
      {/* Cabeçalho compacto */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <div className="min-w-0">
          <h3 className="text-sm font-bold leading-tight text-foreground">
            Relatório Mensal · Caixa Share
          </h3>
          <p className="text-[11px] text-muted-foreground">{rotuloMes(mes)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap">
          {aoVoltar && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={aoVoltar}
              className="h-8 gap-1 px-2 text-[11px]"
            >
              <ArrowLeft size={12} />
              Voltar
            </Button>
          )}

          <div className="flex h-8 items-center rounded-md border border-border bg-background">
            <button
              type="button"
              onClick={() => setMes((atual) => deslocarMes(atual, -1))}
              className="px-1.5 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Mês anterior"
            >
              <ChevronLeft size={14} />
            </button>
            <DateInput
              aria-label="Competência do relatório"
              value={`${mes}-01`}
              onChange={(e) => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) setMes(e.target.value.slice(0, 7));
              }}
              className="h-8 w-[170px] border-0 bg-transparent px-1 text-[11px] font-semibold text-foreground shadow-none focus-visible:ring-0"
            />
            <button
              type="button"
              onClick={() => setMes((atual) => deslocarMes(atual, 1))}
              className="px-1.5 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Próximo mês"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <select
            aria-label="Tipo de data do relatório"
            value={modoData}
            onChange={(e) => setModoData(e.target.value as ModoDataRelatorio)}
            className={CONTROLE}
          >
            <option value="COMPETENCIA">Data de lançamento</option>
            <option value="VENCIMENTO">Data de vencimento</option>
          </select>

          <select
            aria-label="Segmento do relatório"
            value={segmento}
            onChange={(e) => setSegmento(e.target.value as FiltroSegmento)}
            className={CONTROLE}
          >
            {SEGMENTOS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Status dos lançamentos"
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value as FiltroStatus)}
            className={CONTROLE}
          >
            <option value="TODOS">Todos os status</option>
            <option value="QUITADOS">Pagos / Recebidos</option>
            <option value="ABERTOS">Em aberto / Atrasados</option>
          </select>

          <Button
            type="button"
            size="sm"
            onClick={() => void exportarPdf()}
            disabled={carregando || exportando || !linhasFiltradas.length}
            className="h-8 gap-1 px-2.5 text-[11px]"
          >
            {exportando ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />}
            Exportar PDF
          </Button>
        </div>
      </div>

      {(grupoSelecionado || temFiltroAtivo) && (
        <div className="flex flex-wrap items-center gap-2">
          {grupoSelecionado && (
            <button
              type="button"
              onClick={() => setGrupoSelecionado(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15"
            >
              Grupo: {grupoSelecionado}
              <X size={12} />
            </button>
          )}
          {temFiltroAtivo && (
            <button
              type="button"
              onClick={limparFiltros}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <RotateCcw size={12} />
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {erroAux && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300"
        >
          {erroAux}
        </div>
      )}

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Entradas do período</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {carregando ? "—" : formatarMoeda(totaisFiltrados.entradas)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Saídas do período</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {carregando ? "—" : formatarMoeda(totaisFiltrados.saidas)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Saldo do período</p>
          <p
            className={`mt-1.5 text-base font-bold tabular-nums ${
              saldoFiltrado >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {carregando ? "—" : formatarMoeda(saldoFiltrado)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Despesas Empresa</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-foreground">
            {carregando ? "—" : formatarMoeda(totaisFiltrados.despesasEmpresa)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Impostos</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {carregando ? "—" : formatarMoeda(totaisFiltrados.impostos)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Desp. Particulares</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-foreground">
            {carregando ? "—" : formatarMoeda(totaisFiltrados.particulares)}
          </p>
        </div>
      </div>

      {/* Tabela detalhada */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="divide-x divide-border/40 border-b border-border bg-muted/30 text-muted-foreground">
                <th className={TH}>
                  <button type="button" onClick={() => alternarOrdenacao("data")} className={TH_BTN}>
                    {modoData === "VENCIMENTO" ? "Vencimento" : "Data"}
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={TH}>
                  <button type="button" onClick={() => alternarOrdenacao("descricao")} className={TH_BTN}>
                    Descrição
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={TH}>
                  <button type="button" onClick={() => alternarOrdenacao("categoria")} className={TH_BTN}>
                    Categoria / Grupo
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={TH}>
                  <button type="button" onClick={() => alternarOrdenacao("parte")} className={TH_BTN}>
                    Favorecido / Fornecedor
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={TH}>Conta</th>
                <th className={TH}>
                  <button type="button" onClick={() => alternarOrdenacao("status")} className={TH_BTN}>
                    Status
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={`${TH} text-right`}>
                  <button
                    type="button"
                    onClick={() => alternarOrdenacao("valor")}
                    className={`${TH_BTN} ml-auto`}
                  >
                    Entrada
                    <ArrowUpDown size={10} />
                  </button>
                </th>
                <th className={`${TH} text-right`}>Saída</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/50">
              {carregando ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin" /> Carregando lançamentos do mês…
                    </span>
                  </td>
                </tr>
              ) : !linhasFiltradas.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    Nenhum lançamento encontrado para {rotuloMes(mes)} com o filtro selecionado.
                  </td>
                </tr>
              ) : (
                linhasFiltradas.map((linha) => {
                  const ehEntrada = fluxoLinha(linha) === "ENTRADA";
                  const dt = dataBaseLinha(linha, modoData);
                  return (
                    <tr
                      key={`${linha.caixa}:${linha.id}:${linha.fluxo}`}
                      className="divide-x divide-border/40 transition-colors hover:bg-muted/30"
                    >
                      <td className={`${TD} whitespace-nowrap tabular-nums text-muted-foreground`}>
                        {dt ? formatarData(dt.slice(0, 10)) : "—"}
                      </td>
                      <td
                        className={`${TD} max-w-[260px] truncate font-medium text-foreground`}
                        title={linha.descricao}
                      >
                        {linha.descricao}
                      </td>
                      <td className={`${TD} text-muted-foreground`}>
                        {linha.grupoCategoria
                          ? `${linha.categoria || "—"} · ${linha.grupoCategoria}`
                          : linha.categoria || "—"}
                      </td>
                      <td className={`${TD} max-w-[180px] truncate text-muted-foreground`}>
                        {(ehEntrada ? linha.favorecido : linha.fornecedor) || "—"}
                      </td>
                      <td className={`${TD} text-muted-foreground`}>{linha.contaBancaria || "—"}</td>
                      <td className={`${TD} font-semibold text-foreground`}>{rotuloSituacao(linha)}</td>
                      <td
                        className={`${TD} text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400`}
                      >
                        {ehEntrada ? formatarMoeda(linha.valor) : "—"}
                      </td>
                      <td
                        className={`${TD} text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400`}
                      >
                        {!ehEntrada ? formatarMoeda(linha.valor) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {linhasFiltradas.length > 0 && (
              <tfoot className="border-t border-border bg-muted/30 font-bold">
                <tr className="divide-x divide-border/40">
                  <td
                    colSpan={6}
                    className="px-3 py-2 text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    Totais do período filtrado
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatarMoeda(totaisFiltrados.entradas)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-600 dark:text-rose-400">
                    {formatarMoeda(totaisFiltrados.saidas)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
