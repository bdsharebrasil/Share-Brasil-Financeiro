import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileDown,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoShare from "@/assets/share-signature-logo.png";
import { Button } from "@/components/ui/button";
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
  return raw.reembolsavel === true || raw.reembolsavel === 1 || raw.reembolsavel === "1"
    || origem.includes("REEMBOLSO") || categoria.includes("REEMBOLSO") || grupo.includes("REEMBOLS");
}

function ehImposto(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return grupo.includes("IMPOSTO") || /\b(IMPOSTO|DARF|ISS|PIS|COFINS|CSLL|IRPJ|IRRF|INSS|FGTS|SIMPLES|TRIBUTO)\b/.test(categoria);
}

function ehParticular(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  return grupo === "PARTICULAR" || grupo.includes("PARTICULAR");
}

function ehFolha(linha: LinhaConta): boolean {
  const grupo = grupoNormalizado(linha);
  const categoria = String(linha.categoria ?? "").trim().toUpperCase();
  return grupo.includes("FOLHA") || categoria.includes("SALARIO") || categoria.includes("SALÁRIO") || categoria.includes("FERIAS") || categoria.includes("FÉRIAS");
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

function rotuloSituacao(linha: LinhaConta) {
  if (linha.situacao === "ATRASADO") return "EM ATRASO";
  if (linha.statusOriginal === "PENDENTE" || linha.statusOriginal === "EM_ABERTO") return "EM ABERTO";
  return String(linha.statusOriginal || linha.situacao).replace(/_/g, " ");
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

export function RelatorioMensalCaixaShare() {
  const pagar = useContasAPagar({ incluirLancamentos: true, incluirReembolsos: true });
  const receber = useContasAReceber();

  const [mes, setMes] = useState(mesAtualIso);
  const [segmento, setSegmento] = useState<FiltroSegmento>("TODOS");
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatus>("TODOS");
  const [categorias, setCategorias] = useState<CategoriaCaixaShare[]>([]);
  const [lancamentosDiretos, setLancamentosDiretos] = useState<Lancamento[]>([]);
  const [movimentosHolding, setMovimentosHolding] = useState<MovimentoHoldingPendente[]>([]);
  const [carregandoAux, setCarregandoAux] = useState(true);
  const [exportando, setExportando] = useState(false);

  const carregarAuxiliares = useCallback(async () => {
    setCarregandoAux(true);
    try {
      const [opcoes, diretos, movimentos] = await Promise.all([
        buscarOpcoesFinanceiroShare().catch(() => null),
        buscarLancamentosComContasBancarias().catch(() => [] as Lancamento[]),
        buscarMovimentosHolding().catch(() => [] as MovimentoHoldingPendente[]),
      ]);
      if (opcoes?.categorias) setCategorias(opcoes.categorias);
      setLancamentosDiretos(diretos);
      setMovimentosHolding(movimentos);
    } finally {
      setCarregandoAux(false);
    }
  }, []);

  useEffect(() => {
    void carregarAuxiliares();
  }, [carregarAuxiliares]);

  const atualizar = () => {
    pagar.recarregar();
    receber.recarregar();
    void carregarAuxiliares();
  };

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
    const idsReceber = new Set(receber.contas.flatMap((c) => [c.id, c.lancamentoId].filter((v): v is string => Boolean(v))));
    const entradasReceber = linhasDeContasAReceber(receber.contas);
    const entradasDiretas = linhasDeLancamentosEntradaShare(lancamentosDiretos).filter((l) => !idsReceber.has(l.id));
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
      if ((linha.dataLancamento || "").slice(0, 7) !== mes) continue;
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
    return [...unicas.values()].sort(
      (a, b) => a.dataLancamento.localeCompare(b.dataLancamento, "pt-BR") || a.descricao.localeCompare(b.descricao, "pt-BR"),
    );
  }, [receber.contas, lancamentosDiretos, pagar.contas, movimentosHolding, mes, gruposPorCategoria]);

  const linhasFiltradas = useMemo(() => {
    return linhasMesBase.filter((linha) => {
      if (!correspondeSegmento(linha, segmento)) return false;
      if (statusFiltro === "QUITADOS" && linha.situacao !== "PAGO") return false;
      if (statusFiltro === "ABERTOS" && linha.situacao === "PAGO") return false;
      return true;
    });
  }, [linhasMesBase, segmento, statusFiltro]);

  const resumoMes = useMemo(() => {
    return linhasMesBase.reduce(
      (acc, linha) => {
        if (!correspondeSegmento(linha, segmento)) return acc;
        if (statusFiltro === "QUITADOS" && linha.situacao !== "PAGO") return acc;
        if (statusFiltro === "ABERTOS" && linha.situacao === "PAGO") return acc;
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
  }, [linhasMesBase, segmento, statusFiltro]);

  const consolidadoPorGrupo = useMemo(() => {
    const mapa = new Map<string, { grupo: string; quantidade: number; entradas: number; saidas: number }>();
    for (const linha of linhasFiltradas) {
      const grupo =
        linha.grupoCategoria ||
        (fluxoLinha(linha) === "ENTRADA" ? "RECEITAS / ENTRADAS" : linha.categoria || "SEM GRUPO");
      const atual = mapa.get(grupo) ?? { grupo, quantidade: 0, entradas: 0, saidas: 0 };
      atual.quantidade += 1;
      if (fluxoLinha(linha) === "ENTRADA") atual.entradas += linha.valor;
      else atual.saidas += linha.valor;
      mapa.set(grupo, atual);
    }
    return [...mapa.values()].sort((a, b) => (b.saidas + b.entradas) - (a.saidas + a.entradas));
  }, [linhasFiltradas]);

  const totaisFiltrados = useMemo(
    () =>
      linhasFiltradas.reduce(
        (acc, linha) => {
          if (fluxoLinha(linha) === "ENTRADA") acc.entradas += linha.valor;
          else acc.saidas += linha.valor;
          return acc;
        },
        { entradas: 0, saidas: 0 },
      ),
    [linhasFiltradas],
  );

  const carregando = pagar.carregando || receber.carregando || carregandoAux;
  const saldoMes = resumoMes.entradas - resumoMes.saidas;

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
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      const emitirCabecalho = () => {
        doc.addImage(logoData, "PNG", 14, 6, 34, 18);
        doc.setTextColor(23, 61, 96);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.text("CAIXA SHARE · RELATÓRIO MENSAL", 55, 13);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(`${rotuloMes(mes)} · ${rotuloSeg}`, 55, 19);
        doc.setTextColor(95, 108, 122);
        doc.setFontSize(8);
        doc.text(`Emitido em ${new Date().toLocaleString("pt-BR")} · ${linhasFiltradas.length} lançamentos`, 55, 24);
        doc.setDrawColor(34, 91, 132);
        doc.setLineWidth(0.5);
        doc.line(14, 29, doc.internal.pageSize.getWidth() - 14, 29);
      };

      const body = linhasFiltradas.map((linha) => [
        linha.dataLancamento ? formatarData(linha.dataLancamento.slice(0, 10)) : "—",
        linha.descricao || "—",
        linha.grupoCategoria ? `${linha.categoria || "—"} (${linha.grupoCategoria})` : (linha.categoria || "—"),
        (fluxoLinha(linha) === "ENTRADA" ? linha.favorecido : linha.fornecedor) || "—",
        linha.contaBancaria || "—",
        rotuloSituacao(linha),
        fluxoLinha(linha) === "ENTRADA" ? formatarMoeda(linha.valor) : "",
        fluxoLinha(linha) === "SAIDA" ? formatarMoeda(linha.valor) : "",
      ]);

      autoTable(doc, {
        head: [["Data", "Descrição", "Categoria / Grupo", "Favorecido / Fornecedor", "Conta", "Status", "Entrada", "Saída"]],
        body,
        foot: [[
          "TOTAL FILTRADO",
          "",
          "",
          "",
          "",
          "",
          formatarMoeda(totaisFiltrados.entradas),
          formatarMoeda(totaisFiltrados.saidas),
        ]],
        startY: 34,
        margin: { top: 34, bottom: 16, left: 14, right: 14 },
        styles: { fontSize: 7.5, cellPadding: 2.2 },
        headStyles: { fillColor: [31, 64, 104] },
        footStyles: { fillColor: [235, 240, 246], textColor: [20, 35, 55], fontStyle: "bold" },
        didDrawPage: emitirCabecalho,
      });

      const totalPaginas = doc.getNumberOfPages();
      for (let p = 1; p <= totalPaginas; p += 1) {
        doc.setPage(p);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(95, 108, 122);
        doc.text(
          `Entradas: ${formatarMoeda(resumoMes.entradas)} · Saídas: ${formatarMoeda(resumoMes.saidas)} · Saldo: ${formatarMoeda(saldoMes)} · Desp. Empresa: ${formatarMoeda(resumoMes.despesasEmpresa)} · Impostos: ${formatarMoeda(resumoMes.impostos)} · Particulares: ${formatarMoeda(resumoMes.particulares)}`,
          14,
          doc.internal.pageSize.getHeight() - 7,
        );
        doc.text(`Página ${p} de ${totalPaginas}`, doc.internal.pageSize.getWidth() - 14, doc.internal.pageSize.getHeight() - 7, { align: "right" });
      }

      doc.save(`relatorio-caixa-share-${mes}-${segmento.toLowerCase()}.pdf`);
      toast.success("Relatório mensal exportado em PDF.");
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível gerar o PDF."));
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">Relatório Mensal · Caixa Share</h3>
          <p className="text-xs text-muted-foreground">
            Consolidado de entradas, saídas, despesas da empresa, impostos e despesas particulares em {rotuloMes(mes)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setMes((atual) => deslocarMes(atual, -1))}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Mês anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <input
              type="month"
              aria-label="Competência do relatório"
              value={mes}
              onChange={(e) => e.target.value && setMes(e.target.value)}
              className="bg-transparent px-2 py-1 text-xs font-semibold text-foreground outline-none"
            />
            <button
              type="button"
              onClick={() => setMes((atual) => deslocarMes(atual, 1))}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Próximo mês"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <select
            aria-label="Segmento do relatório"
            value={segmento}
            onChange={(e) => setSegmento(e.target.value as FiltroSegmento)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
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
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
          >
            <option value="TODOS">Todos os status</option>
            <option value="QUITADOS">Somente Pagos / Recebidos</option>
            <option value="ABERTOS">Somente Em aberto / Atrasados</option>
          </select>

          <Button type="button" variant="outline" size="sm" onClick={atualizar} disabled={carregando} className="h-9 gap-1.5 text-xs">
            <RefreshCw size={13} className={carregando ? "animate-spin" : ""} />
            Atualizar
          </Button>

          <Button type="button" size="sm" onClick={() => void exportarPdf()} disabled={carregando || exportando || !linhasFiltradas.length} className="h-9 gap-1.5 text-xs">
            {exportando ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
            Exportar PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Entradas do mês</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {carregando ? "—" : formatarMoeda(resumoMes.entradas)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Saídas do mês</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {carregando ? "—" : formatarMoeda(resumoMes.saidas)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Saldo do mês</p>
          <p className={`mt-1.5 text-base font-bold tabular-nums ${saldoMes >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            {carregando ? "—" : formatarMoeda(saldoMes)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Despesas Empresa</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-foreground">
            {carregando ? "—" : formatarMoeda(resumoMes.despesasEmpresa)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Impostos</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {carregando ? "—" : formatarMoeda(resumoMes.impostos)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Desp. Particulares</p>
          <p className="mt-1.5 text-base font-bold tabular-nums text-foreground">
            {carregando ? "—" : formatarMoeda(resumoMes.particulares)}
          </p>
        </div>
      </div>

      {consolidadoPorGrupo.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="border-b border-border bg-muted/40 px-4 py-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Consolidado por grupo de categoria ({consolidadoPorGrupo.length})
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/20 text-muted-foreground">
                  <th className="px-4 py-2 text-left font-semibold">Grupo</th>
                  <th className="px-4 py-2 text-right font-semibold">Lançamentos</th>
                  <th className="px-4 py-2 text-right font-semibold">Entradas</th>
                  <th className="px-4 py-2 text-right font-semibold">Saídas</th>
                  <th className="px-4 py-2 text-right font-semibold">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {consolidadoPorGrupo.map((item) => {
                  const saldo = item.entradas - item.saidas;
                  return (
                    <tr key={item.grupo} className="hover:bg-muted/30">
                      <td className="px-4 py-2 font-semibold text-foreground">{item.grupo}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{item.quantidade}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                        {item.entradas > 0 ? formatarMoeda(item.entradas) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-rose-600 dark:text-rose-400">
                        {item.saidas > 0 ? formatarMoeda(item.saidas) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums text-foreground">
                        {formatarMoeda(saldo)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Detalhamento do período ({linhasFiltradas.length} {linhasFiltradas.length === 1 ? "lançamento" : "lançamentos"})
          </h4>
          <div className="flex items-center gap-4 text-xs tabular-nums">
            <span>Entradas: <strong className="text-emerald-600 dark:text-emerald-400">{formatarMoeda(totaisFiltrados.entradas)}</strong></span>
            <span>Saídas: <strong className="text-rose-600 dark:text-rose-400">{formatarMoeda(totaisFiltrados.saidas)}</strong></span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/20 text-muted-foreground">
                <th className="px-3 py-2.5 text-left font-semibold">Data</th>
                <th className="px-3 py-2.5 text-left font-semibold">Descrição</th>
                <th className="px-3 py-2.5 text-left font-semibold">Categoria / Grupo</th>
                <th className="px-3 py-2.5 text-left font-semibold">Favorecido / Fornecedor</th>
                <th className="px-3 py-2.5 text-left font-semibold">Conta</th>
                <th className="px-3 py-2.5 text-left font-semibold">Status</th>
                <th className="px-3 py-2.5 text-right font-semibold">Entrada</th>
                <th className="px-3 py-2.5 text-right font-semibold">Saída</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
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
                  return (
                    <tr key={`${linha.caixa}:${linha.id}:${linha.fluxo}`} className="hover:bg-muted/30">
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums text-muted-foreground">
                        {linha.dataLancamento ? formatarData(linha.dataLancamento.slice(0, 10)) : "—"}
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2 font-medium text-foreground" title={linha.descricao}>
                        {linha.descricao}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {linha.grupoCategoria ? `${linha.categoria || "—"} · ${linha.grupoCategoria}` : (linha.categoria || "—")}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2 text-muted-foreground">
                        {(ehEntrada ? linha.favorecido : linha.fornecedor) || "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{linha.contaBancaria || "—"}</td>
                      <td className="px-3 py-2 font-semibold text-foreground">{rotuloSituacao(linha)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {ehEntrada ? formatarMoeda(linha.valor) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                        {!ehEntrada ? formatarMoeda(linha.valor) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {linhasFiltradas.length > 0 && (
              <tfoot className="border-t border-border bg-muted/30 font-bold">
                <tr>
                  <td colSpan={6} className="px-3 py-2.5 text-muted-foreground">
                    TOTAIS DO PERÍODO FILTRADO
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatarMoeda(totaisFiltrados.entradas)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400">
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
