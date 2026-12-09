import { PreviaBalancoPdf, type ArquivoBalancoPdf } from "./PreviaBalancoPdf";
import { BaixaCustoEmprestimoDialog } from "./BaixaCustoEmprestimoDialog";
import { TransientNotice } from "@/components/ui/transient-notice";
import { StatusPagamentoCotista, LegendaPagamentosCotista } from "./StatusPagamentoCotista";
import { userFacingMessage } from "@/lib/errors";
import "./fechamento-balanco.css";
import "./lancamentos-cotista-table.css";
import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronUp, ChevronsUpDown, Eye, FileDown, Filter, MoreHorizontal, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SlidingTabs, SlidingTabsList, SlidingTabsTab } from "@/components/ui/animated-sliding-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { carregarDocumentoFinanceiro, editarLancamento, formatarCentavos, formatarData, formatarMoeda } from "@/lib/financeiro-share-api";
import type { DashboardCotista } from "@/lib/financeiro-share-api";
import {
  documentoDoLancamento,
  documentosDoLancamento,
  nomeFornecedorLancamento,
  nomePagadoresDoLancamento,
  numerosDocumentosDoLancamento,
  pagadoresDoLancamento,
  rateioDoCotista,
  tipoRateioLancamento,
  type OpcaoFornecedorLancamento,
} from "@/lib/financeiro-cotista-lancamentos";
import {
  fmt,
  horas,
  horasAtribuidas,
  money,
  montarBalanco,
  norm,
  participanteDoCotista,
  projetarCustos,
  voosDoCotistaComFallback,
  type DashboardBalanco,
} from "@/lib/balanco-aeronave";
import { rotuloMesCotista } from "@/lib/financeiro-cotista-periodo";
import { calcularIndicadoresViagemCombustivel, calcularMediasCategoriasViagem } from "@/lib/indicadores-despesas-cotista";
import { calcularAcertoContasCotistas } from "@/lib/acerto-contas-cotistas";
import { AcertoContasCotistasResumo } from "./AcertoContasCotistasResumo";
import { CuriosidadesVooCotista } from "./CuriosidadesVooCotista";
import { DarBaixaCotistaDialog } from "./DarBaixaCotistaDialog";
import { PagamentosLancamentoCotista } from "./PagamentosLancamentoCotista";

type Props = {
  dashboard: DashboardCotista | null;
  baseAeronave?: string | null;
  carregando: boolean;
  erro: string | null;
  cotistas: CotistaAeronave[];
  fornecedores: OpcaoFornecedorLancamento[];
  mesesSelecionados: string[];
  cotistaId?: string;
  filtrosAbas?: ReactNode;
  permiteBaixaShare?: boolean;
  permiteEditarLancamentos?: boolean;
  aoAtualizar?: () => Promise<void>;
};

type Aba = "balanco" | "acerto" | "lancamentos" | "diario" | "periodo-voo";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "balanco", nome: "Balanço" },
  { id: "acerto", nome: "Acerto entre cotistas" },
  { id: "lancamentos", nome: "Lançamentos" },
  { id: "diario", nome: "Diário de bordo" },
  { id: "periodo-voo", nome: "Seu período em voo" },
];

const TIPOS_DATA = [
  { id: "vencimento", nome: "Vencimento" },
  { id: "pagamento", nome: "Pagamento" },
  { id: "emissao", nome: "Emissão" },
] as const;
type TipoData = (typeof TIPOS_DATA)[number]["id"];
const dataDoLancamento = (item: LancamentoDoBalanco, tipo: TipoData) => {
  if (tipo === "vencimento") return item.prazo;
  if (tipo === "pagamento") return item.dataPagamento;
  return item.dataEmissao || item.data;
};

const MESES_PROJECAO = Array.from({ length: 45 }, (_, index) => index + 1);
const COLUNAS_LANCAMENTOS = {
  acoes: { largura: 110, minimo: 110 },
  data: { largura: 132, minimo: 120 },
  doc: { largura: 110, minimo: 88 },
  descricao: { largura: 240, minimo: 150 },
  favorecido: { largura: 170, minimo: 130 },
  categoria: { largura: 140, minimo: 110 },
  tipoRateio: { largura: 130, minimo: 115 },
  valorTotal: { largura: 120, minimo: 115 },
  pagoPor: { largura: 150, minimo: 120 },
  situacao: { largura: 180, minimo: 160 },
} as const;
const COLUNA_COTISTA = { largura: 150, minimo: 120 };
const CORES = {
  fixos: "var(--app-info)",
  variaveis: "var(--app-success)",
  extras: "var(--app-warning)",
  naoClassificados: "var(--app-muted)",
};

export function FechamentoBalancoReferencia({
  dashboard,
  baseAeronave,
  carregando,
  erro,
  cotistas,
  fornecedores,
  mesesSelecionados,
  cotistaId,
  filtrosAbas,
  permiteBaixaShare = false,
  permiteEditarLancamentos = false,
  aoAtualizar,
}: Props) {
  const [aba, setAba] = useState<Aba>("balanco");
  const [viagensExpandidas, setViagensExpandidas] = useState(false);
  const [horasProjetadas, setHorasProjetadas] = useState(10);
  const [fatorFixo, setFatorFixo] = useState(1);
  const [tipoData, setTipoData] = useState<TipoData>("emissao");
  const [categoria, setCategoria] = useState("");
  const [pagador, setPagador] = useState("");
  const [valorMinimo, setValorMinimo] = useState("");
  const [valorMaximo, setValorMaximo] = useState("");
  const [lancamentosExpandidos, setLancamentosExpandidos] = useState<Set<string>>(() => new Set());
  const [alvoBaixa, setAlvoBaixa] = useState<LancamentoDoBalanco | null>(null);
  const [alvoEdicao, setAlvoEdicao] = useState<EdicaoFechamento | null>(null);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [dialogPdfAberto, setDialogPdfAberto] = useState(false);
  const [cotistasPdfSelecionados, setCotistasPdfSelecionados] = useState<string[]>([]);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [previaPdf, setPreviaPdf] = useState<ArquivoBalancoPdf | null>(null);
  const [subMes, setSubMes] = useState<"custos" | "uso">("custos");
  const [subAbaPeriodoVoo, setSubAbaPeriodoVoo] = useState("resumo-voo");
  const [subAbaDiario, setSubAbaDiario] = useState<"voos" | "emprestimos">("voos");

  const [larguras, setLarguras] = useState<Record<string, number>>({});
  const [arrastandoLancamentos, setArrastandoLancamentos] = useState(false);
  const scrollLancamentosRef = useRef<HTMLDivElement>(null);
  const limparGestoLancamentosRef = useRef<(() => void) | null>(null);
  const bloquearCliqueLancamentosRef = useRef(false);
  const [ordenacaoLancamentos, setOrdenacaoLancamentos] = useState<{
    chave: string;
    direcao: "asc" | "desc";
  } | null>(null);

  const d = dashboard as DashboardBalanco | null;
  const b = useMemo(
    () => (d ? montarBalanco(d, cotistas, mesesSelecionados) : null),
    [d, cotistas, mesesSelecionados],
  );
  const mesesAcerto = b?.meses ?? mesesSelecionados;
  const acerto = useMemo(
    () => calcularAcertoContasCotistas(d?.balanco_fontes, mesesAcerto),
    [d?.balanco_fontes, mesesAcerto],
  );

  const cadastroCotista = cotistaId ? cotistas.find((item) => item.id === cotistaId) : undefined;
  const participante = b
    ? participanteDoCotista(b, cadastroCotista, cotistas) ??
      b.participantes.find((item) => item.id === cotistaId)
    : undefined;
  const total = participante?.custo ?? b?.total;
  const meses = participante?.mensal ?? b?.mensais ?? [];
  const totalHoras = participante ? participante.horas : b?.totalHoras ?? null;
  const competencias = b?.meses ?? [];
  const anoCompleto = competencias.length === 12 && competencias.every((mes, i) => mes === `${competencias[0].slice(0, 4)}-${String(i + 1).padStart(2, "0")}`);
  const periodo = anoCompleto ? `Ano inteiro · ${competencias[0].slice(0, 4)}` : competencias.length > 3
    ? `${competencias.length} meses selecionados`
    : competencias.map(rotuloMesCotista).join(" · ");
  const aeronave = b?.aeronave || "Aeronave selecionada";

  const lancamentos = (d?.lancamentos ?? [])
    .filter(
      (item) =>
        b?.meses.includes((item.dataEmissao || item.data).slice(0, 7)) &&
        norm(item.fluxo) === "SAIDA" &&
        !["CANCELADO", "CANCELADA"].includes(norm(item.status)) &&
        (!cadastroCotista || Boolean(rateioDoCotista(item, cadastroCotista, cotistas))),
    )
    .slice()
    .sort(
      (a, z) =>
        compararDocumentos(numeroDocLancamento(a), numeroDocLancamento(z)) ||
        (a.dataEmissao || a.data).localeCompare(z.dataEmissao || z.data),
    );

  const categorias = [...new Set(lancamentos.map((item) => item.categoria || "Sem categoria"))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const pagadores = [...new Set(lancamentos.flatMap((item) => pagadoresDoLancamento(item, cotistas)))].sort(
    (a, z) => a.localeCompare(z, "pt-BR"),
  );
  const minimoCentavos = valorMinimo === "" ? -Infinity : Math.round(Number(valorMinimo) * 100);
  const maximoCentavos = valorMaximo === "" ? Infinity : Math.round(Number(valorMaximo) * 100);

  const lancamentosFiltrados = lancamentos.filter((origem) => {
    const valorTotal = origem.valorTotalCentavos ?? origem.valorCentavos;
    const pagoPor = pagadoresDoLancamento(origem, cotistas);
    return (!categoria || (origem.categoria || "Sem categoria") === categoria) &&
      (!pagador || (pagador === "__sem_pagador__" ? !pagoPor.length : pagoPor.includes(pagador))) &&
      valorTotal >= minimoCentavos && valorTotal <= maximoCentavos;
  });

  const lancamentoEmAberto = (item: LancamentoDoBalanco) => ["EM_ABERTO", "EM_ATRASO", "ABERTO", "EM ABERTO"].includes(norm(item.status));
  const abrirEdicaoLancamento = (item: LancamentoDoBalanco) => {
    if (!permiteEditarLancamentos || !lancamentoEmAberto(item)) return;
    setAlvoEdicao({
      item,
      dataEmissao: (item.dataEmissao || item.data || "").slice(0, 10),
      dataVencimento: (item.prazo || "").slice(0, 10),
      descricao: item.descricao || "",
      valor: ((item.valorTotalCentavos ?? item.valorCentavos ?? 0) / 100).toFixed(2).replace(".", ","),
      observacoes: item.observacoes || "",
    });
  };
  const salvarEdicaoLancamento = async () => {
    if (!alvoEdicao || salvandoEdicao) return;
    if (!lancamentoEmAberto(alvoEdicao.item)) {
      toast.error("Somente lançamentos em aberto podem ser editados neste fechamento.");
      setAlvoEdicao(null);
      return;
    }
    const tipoOrigem = norm(alvoEdicao.item.tipo).toLowerCase();
    if (!["lancamentos", "rateio_despesas", "rateio_hold"].includes(tipoOrigem)) {
      toast.error("Este tipo de registro não pode ser editado pelo fechamento.");
      return;
    }
    const valorCentavos = Math.round(Number(alvoEdicao.valor.replace(/\./g, "").replace(",", ".")) * 100);
    if (!alvoEdicao.descricao.trim()) {
      toast.error("Informe a descrição do lançamento.");
      return;
    }
    if (tipoOrigem === "lancamentos" && (!Number.isInteger(valorCentavos) || valorCentavos <= 0)) {
      toast.error("Informe um valor total válido.");
      return;
    }
    setSalvandoEdicao(true);
    try {
      await editarLancamento(alvoEdicao.item.id, {
        data: alvoEdicao.dataEmissao || null,
        data_emissao: alvoEdicao.dataEmissao || null,
        data_vencimento: alvoEdicao.dataVencimento || null,
        descricao: alvoEdicao.descricao.trim(),
        observacoes: alvoEdicao.observacoes || null,
        ...(tipoOrigem === "lancamentos" ? { valor_centavos: valorCentavos } : {}),
      });
      setAlvoEdicao(null);
      await aoAtualizar?.();
      toast.success("Lançamento atualizado.");
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível editar o lançamento."));
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const totalListado = lancamentosFiltrados.reduce(
    (soma, item) => soma + (item.valorCentavos ?? 0),
    0,
  );

  const projecao =
    total && b ? projetarCustos(total, totalHoras, b.meses.length, horasProjetadas, fatorFixo) : null;

  const serieProjecao =
    total && b
      ? Array.from({ length: 45 }, (_, index) => {
          const horasMes = index + 1;
          const ponto = projetarCustos(total, totalHoras, b.meses.length, horasMes, fatorFixo);
          return ponto ? { horas: horasMes, ...ponto } : null;
        }).filter((item) => item !== null)
      : [];

  const voosDoParticipante = participante?.voos ?? [];
  const voosOperacionais = participante
    ? voosDoCotistaComFallback(
        voosDoParticipante,
        b?.voos ?? [],
        {
          clienteId: cadastroCotista?.cliente_id ?? null,
          socioId: cadastroCotista?.socio_id ?? null,
        },
        b?.meses ?? [],
      )
    : cotistaId
      ? []
      : (b?.voos ?? []).filter((voo) => b?.meses.includes(String(voo.data ?? "").slice(0, 7)));

  const voos = voosOperacionais
    .slice()
    .sort((a, z) => a.data.localeCompare(z.data) || (a.numeroSequencial ?? 0) - (z.numeroSequencial ?? 0));
  const voosParaCuriosidades = voos;
  const diarioDisponivel = Boolean(b?.fonteVoos || voosOperacionais.length);

  const custosEmprestimo = (dashboard?.custos_voos_emprestimo ?? []).filter(c=>b?.meses.includes(c.competencia.slice(0,7)));
  const emprestimosAeronave = (dashboard?.emprestimos_aeronave ?? [])
    .filter((voo) => b?.meses.includes(String(voo.data ?? "").slice(0, 7)))
    .filter((voo) => {
      if (!cotistaId) return true;
      if (!cadastroCotista) return false;
      const clienteTomador =
        Boolean(cadastroCotista.cliente_id) &&
        voo.tomador_cliente_id === cadastroCotista.cliente_id;
      const socioTomador =
        Boolean(cadastroCotista.socio_id) &&
        voo.tomador_socio_id === cadastroCotista.socio_id;
      return clienteTomador || socioTomador;
    })
    .sort((a, z) => (a.data ?? "").localeCompare(z.data ?? "") || a.id.localeCompare(z.id));

  const tooltipEstilo = {
    background: "var(--fb-card)",
    color: "var(--fb-text)",
    border: "1px solid var(--fb-border)",
    borderRadius: 8,
    fontSize: 12,
  };

  if (carregando && !d)
    return (
      <div className="fb" role="status">
        <div className="fb-empty">Carregando fechamento…</div>
      </div>
    );
  if (erro)
    return (
      <TransientNotice status="error"><div className="fb" role="alert">
        <div className="fb-empty">Não foi possível carregar o balanço: {erro}</div>
      </div></TransientNotice>
    );
  if (!d || !b || !total || !b.meses.length)
    return (
      <div className="fb">
        <div className="fb-empty">Selecione a aeronave e os meses do fechamento.</div>
      </div>
    );
  if (d.balanco_escopo && d.balanco_escopo !== "aeronave")
    return (
      <div className="fb">
        <div className="fb-empty">O fechamento precisa dos dados consolidados da aeronave.</div>
      </div>
    );

  const indicadoresDespesas = calcularIndicadoresViagemCombustivel(
    participante ? participante.lancamentos : b.participantes.flatMap((item) => item.lancamentos),
  );
  const mediasViagem = calcularMediasCategoriasViagem(participante ? participante.relatoriosViagem : cotistaId ? [] : b.relatoriosViagem);
  const custoPorCategoria = b.categorias
    .map((item) => ({
      nome: item.nome,
      valor: participante ? (item.cotistas.get(participante.id) ?? 0) : item.total,
      emprestimo: participante ? 0 : item.emprestimo,
    }))
    .filter((item) => item.valor > 0)
    .sort((a, z) => z.valor - a.valor);

  const custoNaoClassificado = total.naoClassificados;
  const seriesCusto = meses.map((mes) => {
    const emprestimo = participante ? undefined : b.mensais.find(m => m.mes === mes.mes)?.emprestimo;
    return {...mes, fixos:mes.fixos-(emprestimo?.fixos??0), variaveis:mes.variaveis-(emprestimo?.variaveis??0), extras:mes.extras-(emprestimo?.extras??0), naoClassificados:mes.naoClassificados-(emprestimo?.naoClassificados??0), emprestimos:emprestimo?.total??0};
  });

  const larguraDaColuna = (chave: string, padrao: number) => larguras[chave] ?? padrao;

  const larguraTabelaLancamentos =
    Object.entries(COLUNAS_LANCAMENTOS).reduce(
      (soma, [id, coluna]) => soma + larguraDaColuna(id, coluna.largura),
      0,
    ) +
    cotistas.reduce(
      (soma, cotista) => soma + larguraDaColuna(`cotista:${cotista.id}`, COLUNA_COTISTA.largura),
      0,
    );

  const valorParaOrdenacaoLancamento = (
    origem: (typeof lancamentos)[number],
    chave: string,
  ): string | number => {
    if (chave.startsWith("cotista:")) {
      const cotista = cotistas.find((item) => `cotista:${item.id}` === chave);
      if (!cotista) return 0;
      return rateioDoCotista(origem, cotista, cotistas)?.valorCentavos ?? 0;
    }
    switch (chave) {
      case "data":
        return dataDoLancamento(origem, tipoData)?.slice(0, 10) ?? "";
      case "doc":
        return numeroDocLancamento(origem) || "";
      case "descricao":
        return origem.descricao || "";
      case "favorecido":
        return nomeFornecedorLancamento(origem, fornecedores);
      case "categoria":
        return origem.categoria || "Sem categoria";
      case "tipoRateio":
        return tipoRateioLancamento(origem);
      case "valorTotal":
        return origem.valorTotalCentavos ?? origem.valorCentavos;
      case "pagoPor":
        return nomePagadoresDoLancamento(origem, cotistas);
      default:
        return "";
    }
  };

  const lancamentosExibidos = ordenacaoLancamentos
    ? [...lancamentosFiltrados].sort((a, z) => {
        const esquerda = valorParaOrdenacaoLancamento(a, ordenacaoLancamentos.chave);
        const direita = valorParaOrdenacaoLancamento(z, ordenacaoLancamentos.chave);
        if (ordenacaoLancamentos.chave === "data" && Boolean(esquerda) !== Boolean(direita)) return esquerda ? -1 : 1;
        const comparacao =
          typeof esquerda === "number" && typeof direita === "number"
            ? esquerda - direita
            : String(esquerda).localeCompare(String(direita), "pt-BR", {
                numeric: true,
                sensitivity: "base",
              });
        return ordenacaoLancamentos.direcao === "asc" ? comparacao : -comparacao;
      })
    : lancamentosFiltrados;

  const iniciarRedimensionamentoLancamento = (
    chave: string,
    minimo: number,
    evento: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    if (!evento.isPrimary || evento.button !== 0) return;
    evento.preventDefault();
    evento.stopPropagation();
    limparGestoLancamentosRef.current?.();
    const inicioX = evento.clientX;
    const larguraInicial =
      evento.currentTarget.parentElement?.getBoundingClientRect().width ?? minimo;
    const cursorAnterior = document.body.style.cursor;
    const selecaoAnterior = document.body.style.userSelect;
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== evento.pointerId) return;
      setLarguras((atual) => ({
        ...atual,
        [chave]: Math.max(minimo, larguraInicial + e.clientX - inicioX),
      }));
    };
    const soltar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      window.removeEventListener("blur", soltar);
      document.body.style.cursor = cursorAnterior;
      document.body.style.userSelect = selecaoAnterior;
      limparGestoLancamentosRef.current = null;
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    limparGestoLancamentosRef.current = soltar;
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    window.addEventListener("blur", soltar);
  };

  const iniciarArrasteLancamentos = (evento: ReactPointerEvent<HTMLDivElement>) => {
    bloquearCliqueLancamentosRef.current = false;
    const viewport = scrollLancamentosRef.current;
    if (
      !viewport ||
      evento.pointerType !== "mouse" ||
      evento.button !== 0 ||
      (evento.target as HTMLElement).closest(
        "button,a,input,select,textarea,label,[role=checkbox],[role=separator],[role=menuitem]",
      )
    ) {
      return;
    }
    limparGestoLancamentosRef.current?.();
    const inicioX = evento.clientX;
    const inicioScroll = viewport.scrollLeft;
    const selecaoAnterior = document.body.style.userSelect;
    let moveu = false;
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== evento.pointerId) return;
      const delta = e.clientX - inicioX;
      if (!moveu && Math.abs(delta) < 5) return;
      moveu = true;
      bloquearCliqueLancamentosRef.current = true;
      setArrastandoLancamentos(true);
      document.body.style.userSelect = "none";
      e.preventDefault();
      viewport.scrollLeft = inicioScroll - delta;
    };
    const soltar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      window.removeEventListener("blur", soltar);
      document.body.style.userSelect = selecaoAnterior;
      setArrastandoLancamentos(false);
      window.setTimeout(() => {
        bloquearCliqueLancamentosRef.current = false;
      }, 0);
      limparGestoLancamentosRef.current = null;
    };
    limparGestoLancamentosRef.current = soltar;
    window.addEventListener("pointermove", mover, { passive: false });
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    window.addEventListener("blur", soltar);
  };

  const alternarOrdenacaoLancamento = (chave: string) =>
    setOrdenacaoLancamentos((atual) => {
      if (atual?.chave !== chave) return { chave, direcao: "asc" };
      return atual.direcao === "asc" ? { chave, direcao: "desc" } : null;
    });

  const renderizarOrdenacao = (chave: string, rotulo: string, subtitulo?: string, filtro?: ReactNode) => {
    const direcao = ordenacaoLancamentos?.chave === chave ? ordenacaoLancamentos.direcao : null;
    const Icone = direcao === "asc" ? ChevronUp : direcao === "desc" ? ChevronDown : ChevronsUpDown;
    return (
      <div className="cotista-th-inner">
        <button
          type="button"
          className="cotista-sort-btn"
          data-active={direcao !== null}
          title={`Ordenar por ${rotulo}`}
          onClick={() => alternarOrdenacaoLancamento(chave)}
        >
          <span className="cotista-th-title">
            <span>{rotulo}</span>
            {subtitulo && <small>{subtitulo}</small>}
          </span>
          <Icone size={12} className="shrink-0" aria-hidden="true" />
        </button>
        {filtro}
      </div>
    );
  };

  const renderizarRedimensionador = (chave: string, coluna: { largura: number; minimo: number }) => (
    <span
      role="separator"
      aria-orientation="vertical"
      className="cotista-resizer"
      onPointerDown={(evento) => iniciarRedimensionamentoLancamento(chave, coluna.minimo, evento)}
      onDoubleClick={() => setLarguras((atual) => ({ ...atual, [chave]: coluna.largura }))}
    />
  );

  const abrirDialogPdf = () => {
    const selecionado = participante ? [participante.id] : b.participantes.map((item) => item.id);
    setCotistasPdfSelecionados(selecionado);
    setPreviaPdf(null);
    setDialogPdfAberto(true);
  };

  const alternarDetalhes = (id: string) => setLancamentosExpandidos((atuais) => {
    const proximos = new Set(atuais);
    if (proximos.has(id)) proximos.delete(id);
    else proximos.add(id);
    return proximos;
  });

  const gerarRelatorioPdf = async () => {
    if (gerandoPdf) return;
    const participantesDoRelatorio = b.participantes.filter((item) =>
      cotistasPdfSelecionados.includes(item.id),
    );
    if (!participantesDoRelatorio.length) {
      toast.error("Selecione ao menos um cotista para gerar o relatório.");
      return;
    }
    setGerandoPdf(true);
    try {
      const [{ pdf }, { BalancoClientePdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./BalancoClientePdf"),
      ]);
      const arquivo = await pdf(
        <BalancoClientePdf
          balanco={b}
          dashboard={d}
          participantes={participantesDoRelatorio}
          aeronave={aeronave}
          baseAeronave={baseAeronave}
          cotistas={cotistas}
          fornecedores={fornecedores}
          horasProjetadas={horasProjetadas}
          fatorFixo={fatorFixo}
          consolidado={participantesDoRelatorio.length === b.participantes.length}
          resultadoAcerto={acerto}
        />,
      ).toBlob();
      const slug = `${aeronave}-${b.meses.join("_")}-${
        participantesDoRelatorio.length === b.participantes.length
          ? "todos-cotistas"
          : participantesDoRelatorio.map((item) => item.nome).join("-")
      }`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase();
      setPreviaPdf({ blob: arquivo, nome: `fechamento-financeiro-${slug}.pdf` });
    } catch (cause) {
      toast.error(userFacingMessage(cause, "Não foi possível gerar o relatório PDF."));
    } finally {
      setGerandoPdf(false);
    }
  };

  return (
    <div className="fb">
      <header className="fb-page-header" data-secao={aba}>
        <div className="fb-page-heading">
          <h1>Fechamento de balanço</h1>
        </div>
        {filtrosAbas && <div className="fb-tab-filtros fb-page-filtros">{filtrosAbas}</div>}
        <div className="fb-page-actions">
          <button type="button" className="fb-button fb-export" onClick={abrirDialogPdf} disabled={!b.participantes.length}>
            <FileDown size={15} /> Gerar PDF
          </button>
        </div>
      </header>
      {b.voosSemVinculo.length > 0 && (
        <p className="fb-warning-banner" role="status">
          <strong>Atenção:</strong> {b.voosSemVinculo.length} voo(s) sem titular identificado entram
          no total da aeronave, mas precisam de vínculo no diário para compor as horas individuais.
        </p>
      )}

      <div className="fb-commandbar" data-secao={aba}>
        <SlidingTabs
          className="fb-tabs-raiz"
          value={aba}
          onValueChange={(valor) => {
            const item = ABAS.find(({ id }) => id === valor);
            if (item) setAba(item.id);
          }}
        >
          <SlidingTabsList aria-label="Seções do fechamento" className="fb-tabs">
            {ABAS.map((item) => (
              <SlidingTabsTab
                key={item.id}
                value={item.id}
                id={`fb-tab-${item.id}`}
                aria-controls={`fb-panel-${item.id}`}
              >
                {item.nome}
              </SlidingTabsTab>
            ))}
          </SlidingTabsList>
        </SlidingTabs>
      </div>

      {aba === "lancamentos" && (
        <div className="fb-controles" data-secao={aba} aria-label="Filtros e exportação do fechamento">
          <div className="cotista-ledger-kpis fb-lancamentos-kpis">
            <div className="cotista-kpi-item">
              <span>Lançamentos</span>
              <strong>{lancamentosFiltrados.length}</strong>
            </div>
            <div className="cotista-kpi-item">
              <span>Total listado</span>
              <strong>{formatarCentavos(totalListado)}</strong>
            </div>
          </div>
        </div>
      )}

      {aba === "balanco" && (
        <section
          id="fb-panel-balanco"
          role="tabpanel"
          aria-labelledby="fb-tab-balanco"
          className="fb-section-stack"
        >
          {!participante && <div className="fb-card px-4 py-3 flex flex-wrap gap-x-8 gap-y-2 text-sm"><span>Gastos sem empréstimo: <strong>{money(b.total.total-b.totalEmprestimos)}</strong></span><span>Adicional de empréstimos: <strong>{money(b.totalEmprestimos)}</strong></span><span>Total da aeronave: <strong>{money(b.total.total)}</strong></span></div>}
          <div className="fb-grid fb-g2 fb-analysis">
            <section className="fb-card">
              <div className="fb-card-head">
                <h2>{participante ? "Evolução do custo mensal" : "Evolução da aeronave"}</h2>
              </div>
              <div className="fb-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={seriesCusto} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--fb-border)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "var(--fb-muted)" }} />
                    <YAxis
                      tickFormatter={(value) => fmt(value / 100, 0)}
                      width={58}
                      tick={{ fontSize: 10.5, fill: "var(--fb-muted)" }}
                    />
                    <Tooltip formatter={(value) => money(Number(value))} contentStyle={tooltipEstilo} />
                    <Bar
                      dataKey="fixos"
                      name="Fixos"

                      fill={CORES.fixos}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="variaveis"
                      name="Variáveis"

                      fill={CORES.variaveis}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="extras"
                      name="Extras"

                      fill={CORES.extras}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="naoClassificados"
                      name="Sem natureza"

                      fill={CORES.naoClassificados}
                      isAnimationActive={false}
                    />
                    {!participante && <Bar dataKey="emprestimos" name="Empréstimos" fill="var(--fb-muted)" isAnimationActive={false}/>}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="fb-legend">
                <span>
                  <i style={{ background: CORES.fixos }} />
                  Fixos: <b>{money(seriesCusto.reduce((s,m)=>s+m.fixos,0))}</b>
                </span>
                <span>
                  <i style={{ background: CORES.variaveis }} />
                  Variáveis: <b>{money(seriesCusto.reduce((s,m)=>s+m.variaveis,0))}</b>
                </span>
                <span>
                  <i style={{ background: CORES.extras }} />
                  Extras: <b>{money(seriesCusto.reduce((s,m)=>s+m.extras,0))}</b>
                </span>
                {!participante && <span><i style={{background:"var(--fb-muted)"}}/>Empréstimos: <b>{money(b.totalEmprestimos)}</b></span>}
                {custoNaoClassificado > 0 && (
                  <span>
                    <i style={{ background: CORES.naoClassificados }} />
                    Sem natureza: <b>{money(seriesCusto.reduce((s,m)=>s+m.naoClassificados,0))}</b>
                  </span>
                )}
              </div>
            </section>
            <section className="fb-card fb-exec-card self-start">
              <div className="fb-card-head">
                <h2>Indicadores de viagem e combustível</h2>
              </div>
              <div className="fb-exec-indicadores">
                <div className="fb-exec-indicador fb-viagem-indicador">
                  <button type="button" className="fb-viagem-toggle" aria-expanded={viagensExpandidas} aria-controls="fb-viagem-categorias" onClick={() => setViagensExpandidas(v => !v)}>
                    <span>Despesas de viagem ({indicadoresDespesas.viagens.quantidade})</span>
                    {viagensExpandidas ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                    <strong>{money(indicadoresDespesas.viagens.totalCentavos)}</strong>
                    <small>Ticket médio: {money(indicadoresDespesas.viagens.ticketMedioCentavos)}</small>
                    <small className="fb-viagem-link">{viagensExpandidas ? "Recolher categorias" : "Ver médias por categoria"}</small>
                  </button>
                  {viagensExpandidas && <div id="fb-viagem-categorias" className="fb-viagem-detalhes">
                    <h3>Média por categoria</h3>
                    {mediasViagem.categorias.length > 0 ? <>
                      <div className="fb-viagem-linhas">
                        {mediasViagem.categorias.map(c => <div key={c.nome} className="fb-viagem-linha">
                          <span>{c.nome}</span><b>{money(c.mediaCentavos)}</b>
                          <div className="fb-viagem-barra" aria-hidden><i style={{width: `${Math.max(0, Math.min(100, c.mediaCentavos / Math.max(1,...mediasViagem.categorias.map(x=>x.mediaCentavos)) * 100))}%`}} /></div>
                        </div>)}
                      </div>
                      <small>{mediasViagem.quantidade} relatório(s) com itens · média por relatório, incluindo categorias sem gasto.</small>
                      <small>Valores integrais dos relatórios por data de início, antes do rateio; não são somados novamente ao balanço.</small>
                    </> : <small>{!b.fonteViagens ? "Fonte de relatórios indisponível." : "Nenhuma categoria detalhada no período selecionado."}</small>}
                    {mediasViagem.semDetalhamento > 0 && <small role="status">{mediasViagem.semDetalhamento} relatório(s) sem detalhamento disponível, excluído(s) da média.</small>}
                  </div>}
                </div>
                <div className="fb-exec-indicador">
                  <span>Combustível ({indicadoresDespesas.combustivel.quantidade})</span>
                  <strong>{money(indicadoresDespesas.combustivel.totalCentavos)}</strong>
                  <small>Ticket médio: {money(indicadoresDespesas.combustivel.ticketMedioCentavos)}</small>
                </div>
              </div>
            </section>
          </div>
          <section className="fb-card fb-card-sem-recuo">
            <div className="fb-card-head">
              <h2>{participante ? "Gastos por categoria" : "Gastos por categoria da aeronave"}</h2>
              <span className="fb-tag">{custoPorCategoria.length} categorias</span>
            </div>
            {custoPorCategoria.length ? (
              <div className="fb-scroll fb-scroll-bounded">
                <table>
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      {!participante && <><th className="fb-num">Sem empréstimo</th><th className="fb-num">Empréstimos</th></>}
                      <th className="fb-num">{participante ? "Valor atribuído" : "Valor total"}</th>
                      <th className="fb-num">%</th>
                      <th aria-label="Participação"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {custoPorCategoria.map((item) => {
                      const pct = total.total ? (item.valor / total.total) * 100 : 0;
                      return (
                        <tr key={item.nome}>
                          <td>{item.nome}</td>
                          {!participante && <><td className="fb-num">{money(item.valor-item.emprestimo)}</td><td className="fb-num">{money(item.emprestimo)}</td></>}
                          <td className="fb-num">{money(item.valor)}</td>
                          <td className="fb-num">{fmt(pct, 1)}%</td>
                          <td>
                            <div className="fb-bar">
                              <i style={{ width: `${Math.min(100, pct)}%` }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total geral</td>
                      {!participante && <><td className="fb-num">{money(total.total-b.totalEmprestimos)}</td><td className="fb-num">{money(b.totalEmprestimos)}</td></>}
                      <td className="fb-num">{money(total.total)}</td>
                      <td className="fb-num">100%</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <Vazio>Não há despesas classificadas no período.</Vazio>
            )}
          </section>
          <section className="fb-card fb-exec-card fb-card-recuo-minimo">
            <div className="fb-card-head">
              <h2>
                {subMes === "custos"
                  ? "Detalhamento mensal de custos"
                  : "Utilização e médias operacionais por mês"}
              </h2>
              <div className="fb-subtabs" role="group" aria-label="Alternar visão mensal">
                <button
                  type="button"
                  aria-pressed={subMes === "custos"}
                  onClick={() => setSubMes("custos")}
                >
                  Custos
                </button>
                <button
                  type="button"
                  aria-pressed={subMes === "uso"}
                  onClick={() => setSubMes("uso")}
                >
                  Utilização
                </button>
              </div>
            </div>

            {subMes === "custos" ? (
              <div className="fb-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th className="fb-num">Fixos</th>
                      <th className="fb-num">Variáveis</th>
                      <th className="fb-num">Extras</th>
                      <th className="fb-num">Sem natureza</th>
                      {!participante && <><th className="fb-num">Sem empréstimo</th><th className="fb-num">Empréstimos</th></>}
                      <th className="fb-num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meses.map((mes) => (
                      <tr key={mes.mes}>
                        <td className="font-medium capitalize">{mes.nome}</td>
                        <td className="fb-num">{money(mes.fixos-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.fixos??0)))}</td>
                        <td className="fb-num">{money(mes.variaveis-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.variaveis??0)))}</td>
                        <td className="fb-num">{money(mes.extras-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.extras??0)))}</td>
                        <td className="fb-num">{money(mes.naoClassificados-(participante?0:(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.naoClassificados??0)))}</td>
                        {!participante && <><td className="fb-num">{money(mes.total-(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.total??0))}</td><td className="fb-num">{money(b.mensais.find(m=>m.mes===mes.mes)?.emprestimo.total??0)}</td></>}
                        <td className="fb-num">
                          <b>{money(mes.total)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total do período</td>
                      <td className="fb-num">{money(total.fixos-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.fixos,0)))}</td>
                      <td className="fb-num">{money(total.variaveis-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.variaveis,0)))}</td>
                      <td className="fb-num">{money(total.extras-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.extras,0)))}</td>
                      <td className="fb-num">{money(total.naoClassificados-(participante?0:b.mensais.reduce((s,m)=>s+m.emprestimo.naoClassificados,0)))}</td>
                      {!participante && <><td className="fb-num">{money(total.total-b.totalEmprestimos)}</td><td className="fb-num">{money(b.totalEmprestimos)}</td></>}
                      <td className="fb-num">{money(total.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="fb-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th className="fb-num">Etapas</th>
                      <th className="fb-num">H. voo</th>
                      <th className="fb-num">H. totais atribuídas</th>
                      <th className="fb-num">Distância (NM)</th>
                      <th className="fb-num">Dias com voo</th>
                      <th className="fb-num">Custo/h</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meses.map((mes) => (
                      <tr key={mes.mes}>
                        <td className="font-medium capitalize">{mes.nome}</td>
                        <td className="fb-num">{fmt(mes.voos, 0)}</td>
                        <td className="fb-num">{horas(mes.horasVoo)}</td>
                        <td className="fb-num">{horas(mes.horas)}</td>
                        <td className="fb-num">{fmt(mes.distanciaNm)}</td>
                        <td className="fb-num">{fmt(mes.diasVoo, 0)}</td>
                        <td className="fb-num">{money(mes.custoHora)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      )}

      {aba === "acerto" && (
        <section id="fb-panel-acerto" role="tabpanel" aria-labelledby="fb-tab-acerto">
          <AcertoContasCotistasResumo
              fontes={d.balanco_fontes}
              erroFonte={d.balanco_detalhado_erro}
              mesesSelecionados={b.meses}
              resultado={acerto}
            />
        </section>
      )}

      {aba === "lancamentos" && (
        <section id="fb-panel-lancamentos" role="tabpanel" aria-labelledby="fb-tab-lancamentos">
          <section className="cotista-ledger-shell fb-ledger" aria-label="Lançamentos do fechamento">
            <div
              ref={scrollLancamentosRef}
              data-dragging={arrastandoLancamentos}
              className="cotista-table-viewport"
              role="region"
              aria-label="Tabela de lançamentos do fechamento"
              tabIndex={0}
              onPointerDown={iniciarArrasteLancamentos}
              onClickCapture={(evento) => {
                if (bloquearCliqueLancamentosRef.current && evento.detail > 0) {
                  evento.preventDefault();
                  evento.stopPropagation();
                  bloquearCliqueLancamentosRef.current = false;
                }
              }}
            >
              <table className="cotista-grid-table app-table" style={{ width: larguraTabelaLancamentos }}>
                <colgroup>
                  {Object.entries(COLUNAS_LANCAMENTOS).map(([id, coluna]) => (
                    <col key={id} style={{ width: larguraDaColuna(id, coluna.largura) }} />
                  ))}
                  {cotistas.map((cotista) => (
                    <col
                      key={cotista.id}
                      style={{ width: larguraDaColuna(`cotista:${cotista.id}`, COLUNA_COTISTA.largura) }}
                    />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="cotista-sticky-left" aria-label="Detalhes e ações" />
                    <th scope="col">
                      {renderizarOrdenacao("data", "Data", TIPOS_DATA.find((tipo) => tipo.id === tipoData)?.nome,
                        <FiltroColuna rotulo="Tipo de data" ativo={tipoData !== "emissao"}>
                          <select value={tipoData} aria-label="Tipo de data" onChange={(event) => setTipoData(event.target.value as TipoData)}>
                            {TIPOS_DATA.map((tipo) => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("data", COLUNAS_LANCAMENTOS.data)}
                    </th>
                    <th scope="col">{renderizarOrdenacao("doc", "Doc")}{renderizarRedimensionador("doc", COLUNAS_LANCAMENTOS.doc)}</th>
                    <th scope="col">{renderizarOrdenacao("descricao", "Descrição")}{renderizarRedimensionador("descricao", COLUNAS_LANCAMENTOS.descricao)}</th>
                    <th scope="col">{renderizarOrdenacao("favorecido", "Favorecido")}{renderizarRedimensionador("favorecido", COLUNAS_LANCAMENTOS.favorecido)}</th>
                    <th scope="col">
                      {renderizarOrdenacao("categoria", "Categoria", undefined,
                        <FiltroColuna rotulo="Filtrar por categoria" ativo={Boolean(categoria)}>
                          <select value={categoria} aria-label="Filtrar por categoria" onChange={(event) => setCategoria(event.target.value)}>
                            <option value="">Todas as categorias</option>
                            {categorias.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("categoria", COLUNAS_LANCAMENTOS.categoria)}
                    </th>
                    <th scope="col">{renderizarOrdenacao("tipoRateio", "Tipo Rateio")}{renderizarRedimensionador("tipoRateio", COLUNAS_LANCAMENTOS.tipoRateio)}</th>
                    <th scope="col" className="text-right">
                      {renderizarOrdenacao("valorTotal", "Valor total", undefined,
                        <FiltroColuna rotulo="Filtrar por valor total" ativo={Boolean(valorMinimo || valorMaximo)}>
                          <div className="grid grid-cols-2 gap-2">
                            <label>Mínimo (R$)<input type="number" min="0" step="0.01" value={valorMinimo} onChange={(event) => setValorMinimo(event.target.value)} /></label>
                            <label>Máximo (R$)<input type="number" min="0" step="0.01" value={valorMaximo} onChange={(event) => setValorMaximo(event.target.value)} /></label>
                          </div>
                          {maximoCentavos < minimoCentavos && <TransientNotice status="error"><p role="alert">O máximo deve ser igual ou maior que o mínimo.</p></TransientNotice>}
                          <Button type="button" size="sm" variant="ghost" onClick={() => { setValorMinimo(""); setValorMaximo(""); }}>Limpar valores</Button>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("valorTotal", COLUNAS_LANCAMENTOS.valorTotal)}
                    </th>
                    <th scope="col">
                      {renderizarOrdenacao("pagoPor", "Pago por", undefined,
                        <FiltroColuna rotulo="Filtrar por pagador" ativo={Boolean(pagador)}>
                          <select value={pagador} aria-label="Filtrar por pagador" onChange={(event) => setPagador(event.target.value)}>
                            <option value="">Todos os pagadores</option>
                            <option value="__sem_pagador__">Pagador não informado</option>
                            {pagadores.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </FiltroColuna>,
                      )}
                      {renderizarRedimensionador("pagoPor", COLUNAS_LANCAMENTOS.pagoPor)}
                    </th>
                    <th scope="col">Situação{renderizarRedimensionador("situacao", COLUNAS_LANCAMENTOS.situacao)}</th>
                    {cotistas.map((cotista, indice) => (
                      <th
                        key={cotista.id}
                        scope="col"
                        className={`is-cotista-col ${indice === 0 ? "is-cotista-first" : ""}`}
                      >
                        {renderizarOrdenacao(`cotista:${cotista.id}`, cotista.nome, "Rateio · % / valor")}
                        {renderizarRedimensionador(`cotista:${cotista.id}`, COLUNA_COTISTA)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lancamentosExibidos.map((origem) => {
                    const expandido = lancamentosExpandidos.has(origem.id);
                    const detalhesId = `fb-lancamento-${origem.id}`;
                    const podeDarBaixa = origem.baixaDireta && (origem.tipo === "rateio_despesas" || origem.tipo === "rateio_hold" || origem.id.startsWith('emprestimo:'));
                    const podeEditar = permiteEditarLancamentos && !origem.id.startsWith('emprestimo:') && lancamentoEmAberto(origem);
                    return (
                      <Fragment key={origem.id}>
                        <tr className="cotista-row">
                          <td className="cotista-sticky-left">
                            <div className="fb-lancamento-acoes">
                              <button type="button" className="fb-acao-icone" aria-expanded={expandido}
                                aria-controls={expandido ? detalhesId : undefined}
                                aria-label={`${expandido ? "Recolher" : "Expandir"} detalhes de ${origem.descricao}`}
                                onClick={() => alternarDetalhes(origem.id)}>
                                {expandido ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </button>
                              {(podeDarBaixa || podeEditar) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button type="button" className="fb-acao-icone" aria-label={`Ações de ${origem.descricao}`}><MoreHorizontal size={17} /></button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start">
                                    {podeDarBaixa && <DropdownMenuItem onSelect={() => setAlvoBaixa(origem)}>Dar baixa</DropdownMenuItem>}
                                    {podeEditar && <DropdownMenuItem onSelect={() => abrirEdicaoLancamento(origem)}>Editar</DropdownMenuItem>}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap font-mono">{formatarData(dataDoLancamento(origem, tipoData))}</td>
                          <td>
                            <span
                              className="cotista-cell-ellipsis font-mono text-[11.5px]"
                              title={numeroDocLancamento(origem) || undefined}
                            >
                              {numeroDocLancamento(origem) || "—"}
                            </span>
                          </td>
                          <td>
                            <span
                              className="cotista-cell-ellipsis font-medium"
                              title={origem.descricao || undefined}
                            >
                              {origem.descricao || "—"}
                            </span>
                          </td>
                          <td>
                            <span
                              className="cotista-cell-ellipsis"
                              title={nomeFornecedorLancamento(origem, fornecedores) || undefined}
                            >
                              {nomeFornecedorLancamento(origem, fornecedores) || "Não informado"}
                            </span>
                          </td>
                          <td>
                            <span
                              className="cotista-cell-ellipsis"
                              title={origem.categoria || undefined}
                            >
                              {origem.categoria || "Sem categoria"}
                            </span>
                          </td>
                          <td>
                            <span className="cotista-cell-ellipsis text-[11.5px]">
                              {tipoRateioLancamento(origem)}
                            </span>
                          </td>
                          <td>
                            <span className="cotista-cell-money">
                              {formatarCentavos(origem.valorTotalCentavos ?? origem.valorCentavos)}
                            </span>
                          </td>
                          <td>
                            <span
                              className="cotista-cell-ellipsis"
                              title={nomePagadoresDoLancamento(origem, cotistas) || undefined}
                            >
                              {nomePagadoresDoLancamento(origem, cotistas)}
                            </span>
                          </td>
                          <td><StatusPagamentoCotista lancamento={origem} /></td>
                          {cotistas.map((cotista, indice) => {
                            const rateio = rateioDoCotista(origem, cotista, cotistas);
                            return (
                              <td
                                key={cotista.id}
                                className={`is-cotista-col ${indice === 0 ? "is-cotista-first" : ""}`}
                              >
                                {rateio ? (
                                  <div className="cotista-rateio-box">
                                    <span className="cotista-rateio-meta">
                                      {rateio.percentual == null ? "—" : `${fmt(rateio.percentual)}%`}
                                    </span>
                                    <span className="cotista-rateio-amount">
                                      {money(rateio.valorCentavos)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="cotista-rateio-meta">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                        {expandido && (
                          <tr id={detalhesId}>
                            <td colSpan={Object.keys(COLUNAS_LANCAMENTOS).length + cotistas.length} className="fb-lancamento-detalhes-celula">
                              <DetalhesLancamentoFechamento lancamento={origem} cotistas={cotistas} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!lancamentosFiltrados.length && (
              <div className="px-4 py-12 text-center text-muted-foreground">
                Nenhum lançamento encontrado com esses filtros.
              </div>
            )}

            <LegendaPagamentosCotista />
            <footer className="cotista-summary-footer">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Total listado (<strong>{lancamentosFiltrados.length}</strong> itens):{" "}
                  <strong className="font-mono text-foreground">{formatarCentavos(totalListado)}</strong>
                </span>
                <span className="text-muted-foreground">|</span>
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Rateio por Cotista:
                </span>
              </div>
              <div className="cotista-summary-cotistas">
                {cotistas.map((cotista) => {
                  const totalRateado = lancamentosFiltrados.reduce(
                    (soma, item) =>
                      soma + (rateioDoCotista(item, cotista, cotistas)?.valorCentavos ?? 0),
                    0,
                  );
                  return (
                    <div key={cotista.id} className="cotista-summary-chip">
                      <span className="font-medium">{cotista.nome}</span>
                      <strong>{formatarCentavos(totalRateado)}</strong>
                    </div>
                  );
                })}
              </div>
            </footer>
          </section>
        </section>
      )}

      {aba === "periodo-voo" && <Tabs
        id="fb-panel-periodo-voo"
        role="tabpanel"
        aria-labelledby="fb-tab-periodo-voo"
        value={subAbaPeriodoVoo}
        onValueChange={setSubAbaPeriodoVoo}
      >
        <TabsList className="fb-period-tabs" aria-label="Seu período em voo">
          <TabsTrigger value="resumo-voo">Resumo do período</TabsTrigger>
          <TabsTrigger value="custo-hora">Custo por hora</TabsTrigger>
        </TabsList>
        <TabsContent value="custo-hora" className="fb-section-stack">
          <div className="fb-grid fb-g2">
            <Kpi
              titulo="Custo/hora da aeronave no período"
              valor={money(b.custoHora)}
              detalhe={`${horas(b.totalHoras)} totais · custo total da aeronave ÷ horas`}
            />
            <Kpi
              titulo="Custo/hora do cotista selecionado"
              valor={money(participante?.custoHora ?? null)}
              detalhe={
                participante
                  ? `${participante.nome} · ${horas(participante.horas)} de voo`
                  : "Selecione um cotista para ver o valor individual"
              }
            />
          </div>

          <section className="fb-card">
            <div className="fb-card-head">
              <h2>Simulador de custo por hora — {participante?.nome ?? "aeronave"}</h2>
            </div>

            <div className="fb-sim-controls">
              <div>
                <label className="fb-range-label" htmlFor="fb-horas">
                  <span>
                    Horas voadas no mês: <strong>{horasProjetadas} h</strong>
                  </span>
                  <input
                    className="fb-range"
                    id="fb-horas"
                    type="range"
                    min="1"
                    max="45"
                    value={horasProjetadas}
                    onChange={(event) => setHorasProjetadas(Number(event.target.value))}
                    disabled={!projecao}
                  />
                </label>
              </div>

              {projecao?.metodo === "natureza_custo" && (
                <div>
                  <label className="fb-range-label">
                    <span>Multiplicador do custo fixo mensal</span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      step="0.1"
                      value={fatorFixo}
                      onChange={(event) =>
                        setFatorFixo(Math.min(10, Math.max(1, Number(event.target.value) || 1)))
                      }
                      aria-label="Multiplicador do custo fixo mensal"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="fb-grid fb-g3" style={{ marginBottom: 16 }}>
              <Kpi
                titulo={`Projeção por hora · ${horasProjetadas} h/mês`}
                valor={projecao ? money(projecao.custoHora) : "—"}
                detalhe={participante ? `Cotista: ${participante.nome}` : "Aeronave completa"}
              />
              <Kpi
                titulo="Parte fixa por hora"
                valor={projecao ? money(projecao.fixoHora) : "—"}
                detalhe={
                  projecao?.metodo === "media_historica"
                    ? "Sem separação por natureza"
                    : `Base fixa: ${money(total.fixos / b.meses.length)}/mês × ${fmt(fatorFixo)}`
                }
              />
              <Kpi
                titulo="Variável + extras por hora"
                valor={
                  projecao?.metodo === "natureza_custo"
                    ? money(projecao.variavelHora + projecao.extraHora)
                    : "—"
                }
                detalhe={
                  projecao?.metodo === "media_historica"
                    ? "Sem separação por natureza"
                    : "Da seleção usada na projeção"
                }
              />
            </div>

            {projecao ? (
              <div className="fb-chart fb-chart-tall">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serieProjecao} margin={{ top: 14, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="var(--fb-border)" strokeDasharray="3 4" vertical={false} />
                    <XAxis
                      dataKey="horas"
                      tickFormatter={(value) => String(value)}
                      tick={{ fontSize: 10.5, fill: "var(--fb-muted)" }}
                      label={{
                        value: "horas voadas por mês",
                        position: "insideBottom",
                        offset: -4,
                        fontSize: 10.5,
                        fill: "var(--fb-muted)",
                      }}
                    />
                    <YAxis
                      tickFormatter={(value) => fmt(value / 100, 0)}
                      width={62}
                      tick={{ fontSize: 10.5, fill: "var(--fb-muted)" }}
                    />
                    <Tooltip
                      formatter={(value) => money(Number(value))}
                      labelFormatter={(value) => `${value} horas/mês`}
                      contentStyle={tooltipEstilo}
                    />
                    <Line
                      dataKey="custoHora"
                      name="Custo por hora"
                      stroke="var(--app-warning)"
                      strokeWidth={3}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Vazio>A projeção exige horas registradas e meses selecionados.</Vazio>
            )}

            {projecao && (
              <p className="fb-note" style={{ marginTop: 12 }}>
                {projecao.metodo === "natureza_custo"
                  ? "Use 1 para os custos registrados ou 2 para o cenário com base fixa em dobro; o ajuste altera somente a projeção. "
                  : "Estimativa pela média histórica: custo atribuído ÷ horas registradas; o custo mensal acompanha as horas simuladas. "}
                O método de rateio é preservado. Não é previsão de manutenção nem compromisso de
                custo.
              </p>
            )}
          </section>

          {projecao && (
            <section className="fb-card">
              <h2>Tabela de sensibilidade por hora voada</h2>
              <div className="fb-scroll fb-scroll-bounded">
                <table>
                  <thead>
                    <tr>
                      <th>H. voadas</th>
                      {projecao.metodo === "natureza_custo" && (
                        <>
                          <th className="fb-num">Custo fixo/h</th>
                          <th className="fb-num">Custo variável/h</th>
                          <th className="fb-num">Custo extra/h</th>
                        </>
                      )}
                      <th className="fb-num">Custo por hora</th>
                      <th className="fb-num">Custo mensal estimado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MESES_PROJECAO.map((h) => {
                      const item = projetarCustos(total, totalHoras, b.meses.length, h, fatorFixo);
                      return (
                        item && (
                          <tr key={h} className={h === horasProjetadas ? "fb-highlight" : undefined}>
                            <td className="font-medium">{h} h</td>
                            {item.metodo === "natureza_custo" && (
                              <>
                                <td className="fb-num">{money(item.fixoHora)}</td>
                                <td className="fb-num">{money(item.variavelHora)}</td>
                                <td className="fb-num">{money(item.extraHora)}</td>
                              </>
                            )}
                            <td className="fb-num">
                              <b>{money(item.custoHora)}</b>
                            </td>
                            <td className="fb-num">{money(item.custoMensal)}</td>
                          </tr>
                        )
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </TabsContent>
        <TabsContent value="resumo-voo">
          {voosParaCuriosidades.length || (totalHoras ?? 0) > 0 ? (
            <div className="bcp">
              <CuriosidadesVooCotista
                voos={voosParaCuriosidades}
                horas={totalHoras}
                periodo={periodo}
                ignorarAerodromos={baseAeronave ? [baseAeronave] : []}
              />
            </div>
          ) : (
            <Vazio>Não há dados de voo detalhados para os meses selecionados.</Vazio>
          )}
        </TabsContent>
      </Tabs>}

      {aba === "diario" && (
        <section
          id="fb-panel-diario"
          role="tabpanel"
          aria-labelledby="fb-tab-diario"
          className="fb-section-stack"
        >
          <div>
            <div className="fb-subtabs" role="group" aria-label="Diário de bordo e voos empréstimo">
              <button
                type="button"
                id="fb-subtab-diario"
                aria-pressed={subAbaDiario === "voos"}
                onClick={() => setSubAbaDiario("voos")}
              >
                Diário de bordo
              </button>
              <button
                type="button"
                id="fb-subtab-emprestimos"
                aria-pressed={subAbaDiario === "emprestimos"}
                onClick={() => setSubAbaDiario("emprestimos")}
              >
                Voos empréstimo
              </button>
            </div>
          </div>

          {subAbaDiario === "voos" ? (
            <section className="fb-card">
              <div className="fb-card-head">
                <h2>Registros de voo</h2>
                <span className="fb-tag">
                  {voos.length} {voos.length === 1 ? "voo" : "voos"}
                </span>
              </div>
              {diarioDisponivel ? (
                voos.length ? (
                  <div className="fb-scroll">
                    <table className="fb-flight-table">
                      <thead>
                        <tr>
                          <th aria-label="Referência">Ref.</th>
                          <th>Data</th>
                          <th>Trecho</th>
                          <th>Dep</th>
                          <th>Pou</th>
                          <th className="fb-flight-accent">T. Voo</th>
                          <th>T. Total</th>
                          {participante && <th>Horas Atrib.</th>}
                          <th>Voo para</th>
                        </tr>
                      </thead>
                      <tbody>
                        {voos.map((voo, index) => (
                          <tr key={voo.id}>
                            <td className="fb-flight-ref">#{voo.numeroSequencial ?? index + 1}</td>
                            <td>{formatarData(voo.data)}</td>
                            <td className="fb-flight-route">
                              {voo.trecho || `${voo.origem || "—"} X ${voo.destino || "—"}`}
                            </td>
                            <td>{formatarHorarioDiario(voo.tempoDep)}</td>
                            <td>{formatarHorarioDiario(voo.tempoPou)}</td>
                            <td className="fb-flight-accent">
                              {formatarDuracaoDiario(voo.horasVoo)}
                            </td>
                            <td>{horas(voo.horas)}</td>
                            {participante && <td>{horas(horasAtribuidas(voo))}</td>}
                            <td>{destinoVoo(voo, cotistas)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Vazio>Nenhum voo registrado nos meses selecionados.</Vazio>
                )
              ) : (
                <Vazio>O diário de bordo não está disponível para esta consulta.</Vazio>
              )}
            </section>
          ) : (
            <section className="fb-card">
              <header className="fb-card-head">
                <div>
                  <span className="fb-kicker">Diário de bordo</span>
                  <h2>Voos empréstimo</h2>
                </div>
              </header>

              {custosEmprestimo.length > 0 && <div className="fb-scroll"><table className="fb-flight-table"><thead><tr><th>Competência</th><th>Data do voo</th><th>Recibo / Despesa</th><th>Tomador</th><th className="fb-num">Custo</th><th>Status</th></tr></thead><tbody>{custosEmprestimo.map(c=><tr key={c.id}><td>{formatarData(c.competencia)}</td><td>{formatarData(c.data_voo_inicio)}{c.data_voo_fim!==c.data_voo_inicio? ' a '+formatarData(c.data_voo_fim):''}<small className="block text-muted-foreground">{c.trecho}</small></td><td>{c.numero_recibo}<small className="block">{c.descricao}</small></td><td>{c.tomador_nome}</td><td className="fb-num">{money(c.valor_centavos)}</td><td>{c.status}</td></tr>)}</tbody></table></div>}
              {emprestimosAeronave.length ? (
                <div className="fb-scroll">
                  <table className="fb-flight-table">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Voo</th>
                        <th>Trecho / Local</th>
                        <th>Tomador</th>
                        <th>Emprestador</th>
                        <th className="fb-num">Litros</th>
                        <th className="fb-num">Valor</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emprestimosAeronave.map((voo) => (
                        <tr key={voo.id}>
                          <td>{formatarData(voo.data)}</td>
                          <td>{voo.numero_voo || "—"}</td>
                          <td className="fb-flight-route">
                            {voo.trecho || voo.local_icao || voo.local || "—"}
                          </td>
                          <td>{voo.tomador_nome || "Não identificado"}</td>
                          <td>{voo.emprestador_nome || "Não identificado"}</td>
                          <td className="fb-num">
                            {voo.litros == null ? "—" : fmt(voo.litros, 1)}
                          </td>
                          <td className="fb-num">
                            {voo.valor_total == null ? "—" : formatarMoeda(voo.valor_total)}
                          </td>
                          <td>
                            {voo.status_reembolso ||
                              voo.status_lancamento ||
                              voo.status_abastecimento ||
                              "Não informado"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                !custosEmprestimo.length && <Vazio>Nenhum voo empréstimo identificado para este cotista e período.</Vazio>
              )}
            </section>
          )}

          <p className="fb-note">
            O custo/hora usa o tempo total (acionamento até corte). Traslados e voos de teste são
            compartilhados igualmente entre cotistas ativos do cadastro atual; a duração da etapa é
            preservada e as horas atribuídas mostram a parcela de cada cotista. Voos emprestados
            pertencem ao tomador identificado, e registros sem vínculo de tomador não são atribuídos
            a um cotista específico.
          </p>
        </section>
      )}

      <Dialog open={Boolean(alvoEdicao)} onOpenChange={(aberto) => { if (!aberto && !salvandoEdicao) setAlvoEdicao(null); }}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar lançamento em aberto</DialogTitle>
            <DialogDescription>Atualize os dados do lançamento. A edição de valores fica disponível somente para registros financeiros principais; os rateios são preservados.</DialogDescription>
          </DialogHeader>
          {alvoEdicao && <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-emissao">Data de emissão</Label><Input id="fechamento-edicao-emissao" type="date" value={alvoEdicao.dataEmissao} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, dataEmissao: event.target.value } : atual)} /></div>
            <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-vencimento">Data de vencimento</Label><Input id="fechamento-edicao-vencimento" type="date" value={alvoEdicao.dataVencimento} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, dataVencimento: event.target.value } : atual)} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="fechamento-edicao-descricao">Descrição</Label><Input id="fechamento-edicao-descricao" value={alvoEdicao.descricao} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, descricao: event.target.value } : atual)} /></div>
            {norm(alvoEdicao.item.tipo).toLowerCase() === "lancamentos" && <div className="space-y-1.5"><Label htmlFor="fechamento-edicao-valor">Valor total (R$)</Label><Input id="fechamento-edicao-valor" inputMode="decimal" value={alvoEdicao.valor} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, valor: event.target.value } : atual)} /></div>}
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="fechamento-edicao-observacoes">Observações</Label><Textarea id="fechamento-edicao-observacoes" rows={3} value={alvoEdicao.observacoes} disabled={salvandoEdicao} onChange={(event) => setAlvoEdicao((atual) => atual ? { ...atual, observacoes: event.target.value } : atual)} /></div>
          </div>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={salvandoEdicao} onClick={() => setAlvoEdicao(null)}>Cancelar</Button>
            <Button type="button" disabled={salvandoEdicao} onClick={() => void salvarEdicaoLancamento()}>{salvandoEdicao ? "Salvando…" : "Salvar alterações"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {alvoBaixa?.id.startsWith('emprestimo:') && <BaixaCustoEmprestimoDialog key={alvoBaixa.id} item={alvoBaixa} onFechar={()=>setAlvoBaixa(null)} onConcluido={async()=>{await aoAtualizar?.();toast.success('Pagamento registrado.');}}/>}
      {alvoBaixa && (alvoBaixa.tipo === "rateio_despesas" || alvoBaixa.tipo === "rateio_hold") && (
        <DarBaixaCotistaDialog
          lancamento={alvoBaixa}
          fechamento={{ tabela: alvoBaixa.tipo, cotistas, cotistaId }}
          permiteBaixaShare={permiteBaixaShare}
          onFechar={() => setAlvoBaixa(null)}
          onConcluido={async () => {
            await aoAtualizar?.();
            toast.success("Pagamento registrado.");
          }}
        />
      )}

      <Dialog open={dialogPdfAberto} onOpenChange={(aberto) => {
        if (gerandoPdf) return;
        setDialogPdfAberto(aberto);
        if (!aberto) setPreviaPdf(null);
      }}>
        <DialogContent className={previaPdf ? "max-h-[94dvh] w-[calc(100vw-1rem)] max-w-6xl min-w-0 overflow-y-auto bg-background text-foreground" : "despesas-theme despesa-dialog max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg min-w-0 overflow-x-hidden overflow-y-auto sm:max-w-lg"}>
          <DialogHeader className="min-w-0">
            <DialogTitle className="break-words">{previaPdf ? "Prévia do balanço financeiro" : "Gerar relatório do fechamento"}</DialogTitle>
            <DialogDescription className="break-words">
              {previaPdf ? "Confira as páginas do documento antes de exportar. O arquivo baixado será exatamente esta versão." : `Selecione um ou mais cotistas para visualizar o relatório de ${aeronave}, no período ${periodo}.`}
            </DialogDescription>
          </DialogHeader>
          {previaPdf ? <PreviaBalancoPdf arquivo={previaPdf} aoVoltar={() => setPreviaPdf(null)} /> : <>
          <div className="min-w-0 space-y-3">
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <Checkbox
                checked={
                  cotistasPdfSelecionados.length === b.participantes.length &&
                  b.participantes.length > 0
                }
                onCheckedChange={(checked) =>
                  setCotistasPdfSelecionados(checked ? b.participantes.map((item) => item.id) : [])
                }
                disabled={gerandoPdf}
                aria-label="Selecionar todos os cotistas"
              />
              <span className="min-w-0">
                <strong className="block text-sm">Todos os cotistas</strong>
                <span className="text-xs text-muted-foreground">
                  Relatório consolidado de todos os participantes.
                </span>
              </span>
            </label>
            <div className="max-h-[38dvh] space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {b.participantes.map((item) => {
                const marcado = cotistasPdfSelecionados.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={marcado}
                      onCheckedChange={(checked) =>
                        setCotistasPdfSelecionados((atuais) =>
                          checked
                            ? [...new Set([...atuais, item.id])]
                            : atuais.filter((id) => id !== item.id),
                        )
                      }
                      disabled={gerandoPdf}
                      aria-label={`Incluir ${item.nome} no PDF`}
                    />
                    <span className="min-w-0 flex-1 break-words text-sm font-medium">
                      {item.nome}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {item.holding ? "Holding" : "Cotista"}
                    </span>
                  </label>
                );
              })}
              {!b.participantes.length && (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  Nenhum cotista disponível para este fechamento.
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setDialogPdfAberto(false)}
              disabled={gerandoPdf}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={() => void gerarRelatorioPdf()}
              disabled={gerandoPdf || cotistasPdfSelecionados.length === 0}
            >
              <Eye size={15} className="mr-2" />
              {gerandoPdf ? "Gerando prévia…" : "Visualizar PDF"}
            </Button>
          </DialogFooter>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Kpi({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="fb-kpi">
      <span>{titulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <div className="fb-empty">{children}</div>;
}

type LancamentoDoBalanco = DashboardBalanco["lancamentos"][number];
type EdicaoFechamento = {
  item: LancamentoDoBalanco;
  dataEmissao: string;
  dataVencimento: string;
  descricao: string;
  valor: string;
  observacoes: string;
};

function FiltroColuna({ rotulo, ativo, children }: { rotulo: string; ativo: boolean; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="fb-acao-icone" data-filtro-ativo={ativo} aria-label={rotulo} title={rotulo}>
          <Filter size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="fb-filtro-coluna" align="start" aria-label={rotulo}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

type AnexoAberto = { nome: string; url: string };

function VisualizadorAnexoFechamento({ anexo, aoFechar }: { anexo: AnexoAberto | null; aoFechar: () => void }) {
  const [arquivo, setArquivo] = useState<{ url: string; tipo: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!anexo) return;
    const controller = new AbortController();
    let blobUrl: string | null = null;
    let ativo = true;
    setArquivo(null);
    setErro(null);
    carregarDocumentoFinanceiro(anexo.url, controller.signal)
      .then((blob) => {
        if (!ativo) return;
        const tipo = blob.type.split(";")[0].toLowerCase();
        if (!["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(tipo)) {
          throw new Error("Formato não compatível com a visualização na tela.");
        }
        blobUrl = URL.createObjectURL(blob);
        setArquivo({ url: blobUrl, tipo });
      })
      .catch((falha: unknown) => {
        if (ativo && !controller.signal.aborted) setErro(userFacingMessage(falha, "Não foi possível carregar o anexo."));
      });
    return () => {
      ativo = false;
      controller.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [anexo]);

  return (
    <Dialog open={Boolean(anexo)} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-5xl overflow-hidden border-border bg-background p-0 text-foreground">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="text-sm">{anexo?.nome || "Anexo"}</DialogTitle>
          <DialogDescription className="text-xs">Visualização do anexo do lançamento.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[72dvh] min-h-[280px] items-center justify-center overflow-auto bg-card p-4">
          {erro ? (
            <div role="alert" className="space-y-3 text-center text-sm">
              <p>{erro}</p>
              {anexo && <a className="font-medium text-primary hover:underline" href={anexo.url} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>}
            </div>
          ) : !arquivo ? (
            <p role="status" className="text-sm text-muted-foreground">Carregando anexo…</p>
          ) : arquivo.tipo.startsWith("image/") ? (
            <img src={arquivo.url} alt={anexo?.nome} className="max-h-[68dvh] max-w-full rounded object-contain" onError={() => setErro("Não foi possível exibir a imagem.")} />
          ) : (
            <iframe title={anexo?.nome} src={arquivo.url} className="h-[68dvh] w-full rounded border border-border bg-white" />
          )}
        </div>
        {arquivo && (
          <div className="flex justify-end border-t border-border px-5 py-3">
            <Button asChild variant="outline" size="sm">
              <a href={arquivo.url} download={anexo?.nome || "anexo"}><FileDown size={14} /> Baixar</a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DetalhesLancamentoFechamento({ lancamento, cotistas }: {
  lancamento: LancamentoDoBalanco;
  cotistas: CotistaAeronave[];
}) {
  const documentos = documentosDoLancamento(lancamento, cotistas).flatMap((documento) => {
    try {
      const url = new URL(documento.url, window.location.origin);
      return documento.url && ["http:", "https:"].includes(url.protocol) ? [{ documento, url }] : [];
    } catch {
      return [];
    }
  });

  const [anexoAberto, setAnexoAberto] = useState<AnexoAberto | null>(null);

  const rotulos = [
    ...TIPOS_DATA.map(({ id, nome }) => [nome, formatarData(dataDoLancamento(lancamento, id))]),
    ["Situação", lancamento.status?.replace(/_/g, " ") || "—"],
    ["Observações", lancamento.observacoes || "—"],
  ];

  return (
    <div className="fb-lancamento-detalhes">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rotulos.map(([rotulo, valor]) => (
          <div key={rotulo} className={rotulo === "Observações" ? "col-span-full" : undefined}>
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd className="whitespace-pre-wrap break-words font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
      <PagamentosLancamentoCotista lancamento={lancamento} aoAbrirComprovante={(nome, endereco) => {
        try {
          const url = new URL(endereco, window.location.origin);
          if (!["http:", "https:"].includes(url.protocol)) return;
          setAnexoAberto({ nome, url: endereco });
        } catch {
          toast.error("Não foi possível abrir o comprovante.");
        }
      }} />
      <div className="mt-3 border-t border-border pt-3">
        <h3 className="mb-2 font-semibold">Anexos e documentos</h3>
        {documentos.length ? (
          <ul className="flex flex-wrap gap-2">
            {documentos.map(({ documento }) => {
              const nome = [documento.nome, documento.numero, documento.responsaveis.join(", ")].filter(Boolean).join(" · ");
              return (
                <li key={documento.url}>
                  <button type="button" className="fb-anexo" onClick={() => setAnexoAberto({ nome: nome || documento.nome, url: documento.url })}>
                    <Paperclip size={13} />{nome}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-muted-foreground">Nenhum anexo vinculado.</p>}
      </div>
      <VisualizadorAnexoFechamento anexo={anexoAberto} aoFechar={() => setAnexoAberto(null)} />
    </div>
  );
}

function numeroDocLancamento(lancamento: LancamentoDoBalanco) {
  return numerosDocumentosDoLancamento(lancamento) || documentoDoLancamento(lancamento) || null;
}

function compararDocumentos(a: string | null, z: string | null) {
  if (!a || !z) return a ? -1 : z ? 1 : 0;
  return a.localeCompare(z, "pt-BR", { numeric: true });
}

type VooBalanco = NonNullable<DashboardBalanco["balanco_operacional"]>["voos"][number];

function formatarHorarioDiario(valor: string | null) {
  return valor ? valor.slice(0, 5) : "—";
}

function formatarDuracaoDiario(valor: number | null) {
  const minutos = Math.max(0, Math.round(Number(valor || 0) * 60));
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(
    2,
    "0",
  )}`;
}

function cotistaDoVoo(voo: VooBalanco, cotistas: CotistaAeronave[]) {
  const idsVinculados = voo.emprestado
    ? [voo.clienteTomadorId, voo.socioTomadorId]
    : [voo.clienteId, voo.socioId];
  const cotista = cotistas.find((item) =>
    [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].some((id) =>
      Boolean(id && idsVinculados.includes(id)),
    ),
  );
  return cotista?.nome || "Aeronave";
}

function destinoVoo(voo: VooBalanco, cotistas: CotistaAeronave[]) {
  if (voo.natureza === "TR - Traslado" || voo.natureza === "VT - Voo Teste") return voo.natureza;
  return cotistaDoVoo(voo, cotistas);
}
