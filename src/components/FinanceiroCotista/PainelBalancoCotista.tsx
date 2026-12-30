import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Fuel,
  Plane,
  Receipt,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  COR_GRUPO,
  compacto,
  dividir,
  fmt,
  horas,
  money,
  norm,
  pct,
  projetarCustos,
  type Balanco,
  type Custo,
  type ParticipanteBalanco,
} from "@/lib/balanco-aeronave";
import { calcularMediasCategoriasViagem, type IndicadoresViagemCombustivel } from "@/lib/indicadores-despesas-cotista";
import { statusPagamentoCotista } from "@/lib/status-pagamento-cotista";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import {
  documentosDoLancamento,
  nomeFornecedorLancamento,
  type OpcaoFornecedorLancamento,
} from "@/lib/financeiro-cotista-lancamentos";
import type { DashboardBalanco } from "@/lib/balanco-aeronave";
import { cn } from "@/lib/utils";

type LancamentoDoBalanco = DashboardBalanco["lancamentos"][number];

type Props = {
  balanco: Balanco;
  participante?: ParticipanteBalanco;
  total: Custo;
  meses: ParticipanteBalanco["mensal"] | Balanco["mensais"];
  lancamentos: LancamentoDoBalanco[];
  cotistas: CotistaAeronave[];
  fornecedores: OpcaoFornecedorLancamento[];
  indicadoresDespesas: IndicadoresViagemCombustivel;
  periodoLabel: string;
  aoAbrirLancamento: (lancamento: LancamentoDoBalanco) => void;
  aoIrParaDiario: () => void;
  aoIrParaLancamentos: () => void;
  aoIrParaSimulador: () => void;
  simuladorAtivo?: boolean;
  controles?: ReactNode;
  children?: ReactNode;
  ocultarPainel?: boolean;
  aoVoltarBalanco?: () => void;
};

const PALETA_CATEGORIAS = [
  "#2f6db5",
  "#1e8e6e",
  "#d9822b",
  "#6b7280",
  "#8b5cf6",
  "#b45309",
  "#475569",
  "#0f766e",
];

const formatarDataCurta = (valor?: string | null) => {
  if (!valor) return "—";
  const limpa = String(valor).slice(0, 10);
  const [ano, mes, dia] = limpa.split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : limpa;
};

const ehPago = (item: LancamentoDoBalanco) => {
  const s = norm(item.status);
  return ["PAGO", "PAGO_DIRETAMENTE", "RECEBIDO", "QUITADO", "LIQUIDADO", "REEMBOLSADO"].includes(s);
};

const ehReembolsoPendente = (item: LancamentoDoBalanco) => {
  const st = statusPagamentoCotista(item);
  return st.tom === "roxo" || /REEMBOLSO PENDENTE|REEMBOLSO PARCIAL/.test(norm(st.detalhe));
};

const ehManutencao = (item: LancamentoDoBalanco) => {
  const cat = norm(item.categoria);
  const desc = norm(item.descricao);
  return /MANUT|REVIS|INSPEC|OFICINA|PECA|CASS|IAM|TBO|MRO/.test(cat) || /MANUTENCAO|REVISAO|INSPECAO|IAM/.test(desc);
};

const valorDoItem = (item: LancamentoDoBalanco, participante?: ParticipanteBalanco) => {
  if (!participante) return Math.round(Number(item.valorTotalCentavos ?? item.valorCentavos ?? 0));
  const rateio = item.rateios?.find((r) => {
    const ids = [r.cotistaId, r.id].filter(Boolean).map((v) => String(v));
    return ids.includes(participante.id) || norm(r.cotista || "") === norm(participante.nome);
  });
  if (rateio) return Math.round(Number(rateio.valorCentavos ?? 0));
  return Math.round(Number(item.valorTotalCentavos ?? item.valorCentavos ?? 0));
};

function StatusBadge({ lancamento }: { lancamento: LancamentoDoBalanco }) {
  const hoje = new Date().toISOString().slice(0, 10);
  const venc = String(lancamento.prazo || "").slice(0, 10);
  const pago = ehPago(lancamento);
  const vencido = !pago && Boolean(venc) && venc < hoje;
  const reembolsoPend = ehReembolsoPendente(lancamento);
  const info = statusPagamentoCotista(lancamento);

  if (reembolsoPend) {
    return (
      <span className="inline-flex items-center rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
        {info.detalhe || "Reembolso pendente"}
      </span>
    );
  }
  if (pago) {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
        {info.rotulo || "Pago"}
      </span>
    );
  }
  if (vencido) {
    return (
      <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
        Vencido
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
      Em aberto
    </span>
  );
}

function TooltipFinanceiro({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      {label && <p className="mb-1.5 font-semibold capitalize text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2 w-2 rounded-sm" style={{ background: entry.color || "#64748b" }} />
              {entry.name}
            </span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {money(entry.value ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PainelBalancoCotista({
  balanco: b,
  participante,
  total,
  meses,
  lancamentos,
  cotistas,
  fornecedores,
  indicadoresDespesas,
  periodoLabel,
  aoAbrirLancamento,
  aoIrParaDiario,
  aoIrParaLancamentos,
  aoIrParaSimulador,
  simuladorAtivo = false,
  controles,
  children,
  ocultarPainel,
  aoVoltarBalanco,
}: Props) {
  const [abaPainel, setAbaPainel] = useState<"resumo" | "analise" | "movimentacoes" | "detalhamento">("resumo");
  const [horasSimuladas, setHorasSimuladas] = useState(12);
  const [abaAtencao, setAbaAtencao] = useState<"vencimentos" | "atencao" | "manutencao">("vencimentos");

  const hojeIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const resumoFinanceiro = useMemo(() => {
    let pago = 0;
    let emAberto = 0;
    let vencido = 0;
    let reembolsosPendentes = 0;
    let qtdPago = 0;
    let qtdAberto = 0;
    let qtdVencido = 0;
    let qtdReembolso = 0;

    for (const item of lancamentos) {
      const val = valorDoItem(item, participante);
      const venc = String(item.prazo || "").slice(0, 10);
      if (ehReembolsoPendente(item)) {
        reembolsosPendentes += val;
        qtdReembolso += 1;
      }
      if (ehPago(item)) {
        pago += val;
        qtdPago += 1;
      } else if (venc && venc < hojeIso) {
        vencido += val;
        qtdVencido += 1;
      } else {
        emAberto += val;
        qtdAberto += 1;
      }
    }

    const totalLancamentos = pago + emAberto + vencido;
    const percentualPago = totalLancamentos > 0 ? Math.min(100, Math.round((pago / totalLancamentos) * 100)) : 0;

    return {
      pago,
      emAberto,
      vencido,
      reembolsosPendentes,
      qtdPago,
      qtdAberto,
      qtdVencido,
      qtdReembolso,
      totalLancamentos,
      percentualPago,
    };
  }, [lancamentos, participante, hojeIso]);

  const dadosEvolucaoMensal = useMemo(
    () =>
      meses.map((m) => ({
        mes: m.nome,
        Fixos: m.fixos,
        Variáveis: m.variaveis,
        Extras: m.extras,
        "Sem natureza": m.naoClassificados,
        total: m.total,
      })),
    [meses],
  );

  const dadosCategorias = useMemo(() => {
    const lista = participante
      ? b.categorias
          .map((c) => ({ nome: c.nome, valor: c.cotistas.get(participante.id) ?? 0 }))
          .filter((c) => c.valor > 0)
      : b.categorias
          .map((c) => ({ nome: c.nome, valor: c.total }))
          .filter((c) => c.valor > 0);
    return lista.sort((a, z) => z.valor - a.valor);
  }, [b.categorias, participante]);

  const totalCategorias = useMemo(
    () => dadosCategorias.reduce((acc, c) => acc + c.valor, 0),
    [dadosCategorias],
  );

  const dadosDonut = useMemo(() => {
    const top = dadosCategorias.slice(0, 6);
    const resto = dadosCategorias.slice(6).reduce((acc, c) => acc + c.valor, 0);
    const final = resto > 0 ? [...top, { nome: "Outras categorias", valor: resto }] : top;
    return final.map((item, idx) => ({
      ...item,
      cor: PALETA_CATEGORIAS[idx % PALETA_CATEGORIAS.length],
    }));
  }, [dadosCategorias]);

  const dadosGauge = useMemo(
    () => [
      { name: "Quitado", value: resumoFinanceiro.percentualPago, fill: "#1e8e6e" },
      { name: "Pendente", value: Math.max(0, 100 - resumoFinanceiro.percentualPago), fill: "#cbd5e1" },
    ],
    [resumoFinanceiro.percentualPago],
  );

  const projecaoAtual = useMemo(
    () => projetarCustos(total, participante ? participante.horas : b.totalHoras, Math.max(1, b.meses.length), horasSimuladas),
    [total, participante, b.totalHoras, b.meses.length, horasSimuladas],
  );

  const curvaProjecao = useMemo(() => {
    const pontos = [2, 4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45];
    return pontos.map((h) => {
      const p = projetarCustos(total, participante ? participante.horas : b.totalHoras, Math.max(1, b.meses.length), h);
      return {
        horas: `${h}h`,
        horasNum: h,
        custoHora: p?.custoHora ?? 0,
        custoMensal: p?.custoMensal ?? 0,
      };
    });
  }, [total, participante, b.totalHoras, b.meses.length]);

  const proximosVencimentos = useMemo(
    () =>
      lancamentos
        .filter((item) => !ehPago(item) && String(item.prazo || "").slice(0, 10) >= hojeIso)
        .sort((a, z) => String(a.prazo || "").localeCompare(String(z.prazo || "")))
        .slice(0, 6),
    [lancamentos, hojeIso],
  );

  const despesasAtencao = useMemo(
    () =>
      lancamentos
        .filter((item) => {
          const venc = String(item.prazo || "").slice(0, 10);
          const vencido = !ehPago(item) && Boolean(venc) && venc < hojeIso;
          const semDoc = documentosDoLancamento(item, cotistas).length === 0;
          return vencido || ehReembolsoPendente(item) || semDoc;
        })
        .slice(0, 6),
    [lancamentos, cotistas, hojeIso],
  );

  const despesasManutencao = useMemo(
    () => lancamentos.filter(ehManutencao).slice(0, 8),
    [lancamentos],
  );

  const totalManutencao = useMemo(
    () => despesasManutencao.reduce((acc, item) => acc + valorDoItem(item, participante), 0),
    [despesasManutencao, participante],
  );

  const ultimasMovimentacoes = useMemo(
    () =>
      lancamentos
        .slice()
        .sort((a, z) => String(z.dataEmissao || z.data || "").localeCompare(String(a.dataEmissao || a.data || "")))
        .slice(0, 8),
    [lancamentos],
  );

  const diferencaNaoAtribuida = useMemo(() => {
    if (!participante) {
      const somaParticipantes = b.participantes.reduce((acc, p) => acc + p.custo.total, 0);
      return b.total.total - somaParticipantes;
    }
    return b.total.total - participante.custo.total;
  }, [b.total.total, b.participantes, participante]);

  const mediasViagem = useMemo(
    () => calcularMediasCategoriasViagem(participante ? participante.relatoriosViagem : b.relatoriosViagem),
    [participante, b.relatoriosViagem],
  );

  const totalPousosExibido = b.totalPousos;
  const totalVoosExibido = participante ? participante.voos.length : b.totalVoos;
  const totalHorasExibido = participante ? participante.horas : b.totalHoras;
  const custoHoraExibido = participante ? participante.custoHora : b.custoHora;
  const custoMedioVoo = dividir(total.total, totalVoosExibido);
  const totalDistanciaNm = useMemo(
    () => meses.reduce((acc, m) => acc + (m.distanciaNm ?? 0), 0),
    [meses],
  );

  return (
    <div className="min-w-0 space-y-4">
      {/* Cabeçalho compacto de contexto */}
      <div className="flex flex-wrap items-center justify-between gap-[6px] rounded-lg border border-border bg-card py-3 pl-[24px] pr-[164px] ml-[3px] mr-[-23px] overflow-hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[33px]">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Balanço Financeiro · {b.aeronave}
            </h2>
            <span className="ml-auto rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {periodoLabel || `${b.meses.length} mês(es)`}
            </span>
            {participante && (
              <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                Visão individual: {participante.nome}
              </span>
            )}
          </div>
        </div>
        {controles && <div className="ml-[8px] mr-0 flex flex-wrap items-stretch gap-[1px] pl-0 pr-0 print:hidden">{controles}</div>}
      </div>

      {/* Navegação por assunto para manter o painel limpo e organizado */}
      <div className="flex overflow-x-auto">
        <div className="ml-[35px] flex w-max shrink-0 items-center gap-[26px] rounded-xl border border-border bg-muted/60 p-1 px-[10px]">
        <div
          role="tablist"
          aria-label="Seções do balanço"
          className="inline-flex items-center gap-[26px]"
        >
          {(
            [
              ["resumo", "Resumo"],
              ["analise", "Análise & Projeção"],
              ["movimentacoes", "Movimentações"],
              ["detalhamento", "Detalhamento"],
            ] as const
          ).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={abaPainel === id && !simuladorAtivo}
              onClick={() => {
                setAbaPainel(id);
                aoVoltarBalanco?.();
              }}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                abaPainel === id && !simuladorAtivo
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 py-2">
          <button
            type="button"
            onClick={aoIrParaLancamentos}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
          >
            <Receipt size={13} /> Centro de custo
          </button>
          <button
            type="button"
            onClick={aoIrParaDiario}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
          >
            <Plane size={13} /> Diário de bordo
          </button>
          <button
            type="button"
            id="fb-tab-acerto"
            aria-pressed={simuladorAtivo}
            onClick={aoIrParaSimulador}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-medium",
              simuladorAtivo
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-muted",
            )}
          >
            <Scale size={13} /> Simulador de despesa
          </button>
        </div>
        </div>
      </div>

      {!ocultarPainel && abaPainel === "resumo" && (
        <>
      {/* KPIs Executivos Compactos */}
      <section aria-label="Indicadores financeiros do período" className="grid grid-cols-2 gap-3 px-[32px] md:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Total do período</span>
            <Receipt size={13} className="opacity-70" />
          </div>
          <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-foreground">{money(total.total)}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{lancamentos.length} lançamento(s)</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Total pago</span>
            <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {money(resumoFinanceiro.pago)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {resumoFinanceiro.qtdPago} quitado(s) · {resumoFinanceiro.percentualPago}%
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Total em aberto</span>
            <Clock size={13} className="text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-foreground">
            {money(resumoFinanceiro.emAberto)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{resumoFinanceiro.qtdAberto} lançamento(s)</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Total vencido</span>
            <AlertTriangle size={13} className={resumoFinanceiro.vencido > 0 ? "text-rose-600 dark:text-rose-400" : "opacity-60"} />
          </div>
          <p
            className={cn(
              "mt-1.5 font-mono text-base font-bold tabular-nums",
              resumoFinanceiro.vencido > 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground",
            )}
          >
            {money(resumoFinanceiro.vencido)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{resumoFinanceiro.qtdVencido} em atraso</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Reembolsos pend.</span>
            <RefreshCw size={13} className={resumoFinanceiro.reembolsosPendentes > 0 ? "text-violet-600 dark:text-violet-400" : "opacity-60"} />
          </div>
          <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-foreground">
            {money(resumoFinanceiro.reembolsosPendentes)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{resumoFinanceiro.qtdReembolso} pendente(s)</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Custo / hora voada</span>
            <TrendingUp size={13} className="text-sky-600 dark:text-sky-400" />
          </div>
          <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-foreground">{money(custoHoraExibido)}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{horas(totalHorasExibido)} no período</p>
        </div>
      </section>

      {/* Balanço da Aeronave vs Balanço Individual */}
      <section className="grid grid-cols-1 gap-3 px-[6px] lg:grid-cols-2" aria-label="Separação entre balanço da aeronave e participação individual">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Balanço da aeronave</h3>
              <p className="text-xs text-foreground">{b.aeronave} · Visão consolidada 100%</p>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-foreground">{money(b.total.total)}</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Custos fixos</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(b.total.fixos)}</dd>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Custos variáveis</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(b.total.variaveis)}</dd>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Extras</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(b.total.extras)}</dd>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Custo / hora</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(b.custoHora)}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
            <span>Horas: <strong className="font-mono text-foreground">{horas(b.totalHoras)}</strong></span>
            <span>Voos: <strong className="font-mono text-foreground">{fmt(b.totalVoos, 0)}</strong></span>
            <span>Pousos: <strong className="font-mono text-foreground">{fmt(totalPousosExibido, 0)}</strong></span>
            <span>Média/voo: <strong className="font-mono text-foreground">{money(dividir(b.total.total, b.totalVoos))}</strong></span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {participante ? `Balanço individual · ${participante.nome}` : "Diferença e distribuição"}
              </h3>
              <p className="text-xs text-foreground">
                {participante
                  ? `Cota ${participante.quota != null ? `${fmt(participante.quota)}%` : "não definida"} · Uso ${participante.uso != null ? pct(participante.uso) : "—"}`
                  : "Comparativo entre total da aeronave e soma atribuída"}
              </p>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-foreground">
              {money(participante ? participante.custo.total : b.participantes.reduce((s, p) => s + p.custo.total, 0))}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Participação</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                {money(participante ? participante.custo.total : b.participantes.reduce((s, p) => s + p.custo.total, 0))}
              </dd>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Pendentes</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                {money(resumoFinanceiro.emAberto + resumoFinanceiro.vencido)}
              </dd>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <dt className="text-[10px] text-muted-foreground">Reembolsos</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">{money(resumoFinanceiro.reembolsosPendentes)}</dd>
            </div>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2">
              <dt className="text-[10px] text-amber-800 dark:text-amber-300">
                {participante ? "Dif. p/ aeronave" : "Não atribuído"}
              </dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-amber-900 dark:text-amber-200">
                {money(diferencaNaoAtribuida)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
            {participante
              ? `Horas atribuídas: ${horas(participante.horas)} · Voos: ${fmt(participante.voos.length, 0)} · Diferenças não são redistribuídas automaticamente.`
              : `Total atribuído a ${b.participantes.length} cotista(s) sem alterar valores de rateio nem distribuir diferenças automaticamente.`}
          </p>
        </div>
      </section>

      {/* Gráficos Principais — Linha 1 */}
      <section className="grid grid-cols-1 gap-3 px-[11px] lg:grid-cols-12" aria-label="Gráficos financeiros">
        {/* Stacked bar chart: Evolução mensal */}
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Evolução mensal dos custos</h3>
              <p className="text-[11px] text-muted-foreground">Composição por natureza de custo no período</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: COR_GRUPO.fixos }} /> Fixos</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: COR_GRUPO.variaveis }} /> Variáveis</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: COR_GRUPO.extras }} /> Extras</span>
            </div>
          </div>
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dadosEvolucaoMensal} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.55} />
                <XAxis dataKey="mes" tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" axisLine={false} tickLine={false} />
                <YAxis tickFormatter={compacto} width={50} tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipFinanceiro />} />
                <Bar dataKey="Fixos" stackId="a" fill={COR_GRUPO.fixos} radius={[0, 0, 2, 2]} maxBarSize={36} />
                <Bar dataKey="Variáveis" stackId="a" fill={COR_GRUPO.variaveis} maxBarSize={36} />
                <Bar dataKey="Extras" stackId="a" fill={COR_GRUPO.extras} maxBarSize={36} />
                <Bar dataKey="Sem natureza" stackId="a" fill={COR_GRUPO.naoClassificados} radius={[3, 3, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut: Distribuição por categoria */}
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-4">
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-foreground">Distribuição por categoria</h3>
            <p className="text-[11px] text-muted-foreground">Participação proporcional das despesas</p>
          </div>
          <div className="relative h-44 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dadosDonut}
                  dataKey="valor"
                  nameKey="nome"
                  innerRadius={52}
                  outerRadius={74}
                  paddingAngle={1.5}
                  stroke="none"
                >
                  {dadosDonut.map((entry) => (
                    <Cell key={entry.nome} fill={entry.cor} />
                  ))}
                </Pie>
                <Tooltip content={<TooltipFinanceiro />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-sm font-bold tabular-nums text-foreground">{compacto(totalCategorias)}</span>
              <span className="text-[10px] text-muted-foreground">total</span>
            </div>
          </div>
          <div className="mt-2 space-y-1 text-[11px]">
            {dadosDonut.slice(0, 4).map((cat) => (
              <div key={cat.nome} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                  <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: cat.cor }} />
                  <span className="truncate">{cat.nome}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-foreground">
                  {totalCategorias > 0 ? `${Math.round((cat.valor / totalCategorias) * 100)}%` : "0%"} · {money(cat.valor)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Gauge: Quitação do período */}
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-2">
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-foreground">Quitação</h3>
            <p className="text-[11px] text-muted-foreground">Status financeiro</p>
          </div>
          <div className="relative h-36 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dadosGauge}
                  dataKey="value"
                  startAngle={210}
                  endAngle={-30}
                  innerRadius={44}
                  outerRadius={58}
                  stroke="none"
                >
                  {dadosGauge.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
              <span className="font-mono text-xl font-bold tabular-nums text-foreground">
                {resumoFinanceiro.percentualPago}%
              </span>
              <span className="text-[10px] text-muted-foreground">pago</span>
            </div>
          </div>
          <div className="space-y-1.5 border-t border-border/70 pt-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pago</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {money(resumoFinanceiro.pago)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pendente</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {money(resumoFinanceiro.emAberto + resumoFinanceiro.vencido)}
              </span>
            </div>
          </div>
        </div>
      </section>

        </>
      )}

      {!ocultarPainel && abaPainel === "analise" && (
        <>
      {/* Linha 2: Ranking de categorias + Simulador / Índice de Custo */}
      <section className="grid grid-cols-1 gap-3 px-[37px] lg:grid-cols-12" aria-label="Ranking e projeção de custos">
        {/* Ranking de despesas (estilo barras horizontais) */}
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Ranking das despesas</h3>
              <p className="text-[11px] text-muted-foreground">Maiores categorias no período selecionado</p>
            </div>
            <span className="text-[10px] font-medium text-muted-foreground">{dadosCategorias.length} categoria(s)</span>
          </div>
          <div className="space-y-2.5">
            {dadosCategorias.slice(0, 7).map((cat) => {
              const p = totalCategorias > 0 ? (cat.valor / totalCategorias) * 100 : 0;
              return (
                <div key={cat.nome} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">{cat.nome}</span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <strong className="text-foreground">{money(cat.valor)}</strong> · {fmt(p, 1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-[#2f6db5]" style={{ width: `${Math.max(2, Math.min(100, p))}%` }} />
                  </div>
                </div>
              );
            })}
            {!dadosCategorias.length && (
              <p className="py-6 text-center text-xs text-muted-foreground">Sem despesas categorizadas no período.</p>
            )}
          </div>
        </div>

        {/* Simulador de Projeção / Índice de Custo */}
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">Projeção de custo por hora</h3>
                <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                  Estimativa
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Simulação informativa — não altera rateios nem lançamentos financeiros reais.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <SlidersHorizontal size={13} className="text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Horas/mês:</span>
              <strong className="font-mono text-sm tabular-nums text-foreground">{horasSimuladas} h</strong>
            </div>
          </div>

          <input
            type="range"
            min={1}
            max={45}
            value={horasSimuladas}
            onChange={(e) => setHorasSimuladas(Number(e.target.value))}
            aria-label="Horas voadas projetadas no mês"
            className="mb-3 w-full accent-[#2f6db5]"
          />

          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <span className="text-[10px] text-muted-foreground">Fixo estimado/h</span>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-foreground">
                {projecaoAtual ? money(projecaoAtual.fixoHora) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <span className="text-[10px] text-muted-foreground">Variável estimado/h</span>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-foreground">
                {projecaoAtual && projecaoAtual.metodo === "natureza_custo"
                  ? money(projecaoAtual.variavelHora + projecaoAtual.extraHora)
                  : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <span className="text-[10px] text-muted-foreground">Custo/h projetado</span>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[#2f6db5]">
                {projecaoAtual ? money(projecaoAtual.custoHora) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
              <span className="text-[10px] text-muted-foreground">Custo mensal est.</span>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-foreground">
                {projecaoAtual ? money(projecaoAtual.custoMensal) : "—"}
              </p>
            </div>
          </div>

          <div className="h-44 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curvaProjecao} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.55} />
                <XAxis dataKey="horas" tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" axisLine={false} tickLine={false} />
                <YAxis tickFormatter={compacto} width={52} tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipFinanceiro />} />
                <Line
                  type="monotone"
                  dataKey="custoHora"
                  name="Custo/h projetado"
                  stroke="#d9822b"
                  strokeWidth={2.25}
                  dot={{ r: 2.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Indicadores de Viagem & Utilização */}
      <section className="grid grid-cols-1 gap-3 px-[21px] lg:grid-cols-12" aria-label="Indicadores de viagem e utilização">
        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Indicadores de viagem</h3>
              <p className="text-[11px] text-muted-foreground">
                Estatísticas dos relatórios — sem somar novamente no total financeiro
              </p>
            </div>
            <Fuel size={15} className="text-muted-foreground" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Viagens no período</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {fmt(participante ? participante.numeroViagens : b.viagens, 0)}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Despesa média / viagem</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {money(participante ? participante.mediaViagem : b.mediaViagem)}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Média / voo</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{money(custoMedioVoo)}</p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Combustível (total)</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {money(indicadoresDespesas.combustivel.totalCentavos)}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Preço médio / L</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {b.precoMedioLitro == null ? "—" : `${money(b.precoMedioLitro)}/L`}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Consumo / hora</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {(participante ? participante.consumoHora : b.consumoHora) == null
                  ? "—"
                  : `${fmt(participante ? participante.consumoHora : b.consumoHora, 1)} L/h`}
              </p>
            </div>
          </div>
          {mediasViagem.categorias.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-border/70 pt-2.5 text-[11px]">
              {mediasViagem.categorias.slice(0, 4).map((cat) => (
                <span key={cat.nome} className="rounded-md border border-border bg-background px-2 py-1 text-muted-foreground">
                  {cat.nome}: <strong className="font-mono text-foreground">{money(cat.totalCentavos)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Utilização da aeronave</h3>
              <p className="text-[11px] text-muted-foreground">Consolidado operacional do período</p>
            </div>
            <button
              type="button"
              onClick={aoIrParaDiario}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              Ver diário <ArrowUpRight size={12} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Horas voadas</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{horas(totalHorasExibido)}</p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Voos</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{fmt(totalVoosExibido, 0)}</p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Pousos</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{fmt(totalPousosExibido, 0)}</p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
              <span className="text-[10px] text-muted-foreground">Distância (NM)</span>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{fmt(totalDistanciaNm, 0)}</p>
            </div>
          </div>
          <div className="mt-3 h-28 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={meses.map((m) => ({ mes: m.nome, horas: Number((m.horas ?? 0).toFixed(2)) }))}>
                <XAxis dataKey="mes" tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val: number) => [`${fmt(val, 2)} h`, "Horas"]}
                  contentStyle={{ borderRadius: 8, fontSize: 11, border: "1px solid var(--border)" }}
                />
                <Bar dataKey="horas" fill="#2f6db5" radius={[3, 3, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

        </>
      )}

      {!ocultarPainel && abaPainel === "movimentacoes" && (
        <>
      {/* Painel de Ação: Próximos Vencimentos / Atenção / Manutenção */}
      <section className="ml-[69px] mr-[66px] pl-[17px] pr-[28px] rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setAbaAtencao("vencimentos")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                abaAtencao === "vencimentos" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <CalendarClock size={13} /> Próximos vencimentos ({proximosVencimentos.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtencao("atencao")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                abaAtencao === "atencao" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <AlertTriangle size={13} /> Precisam de atenção ({despesasAtencao.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtencao("manutencao")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                abaAtencao === "manutencao" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Wrench size={13} /> Custos de manutenção ({despesasManutencao.length})
            </button>
          </div>
          {abaAtencao === "manutencao" && (
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              Total: {money(totalManutencao)}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Descrição</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2">Fornecedor</th>
                <th className="px-3 py-2">Data</th>
                <th className="px-3 py-2 text-right">Valor</th>
                <th className="px-4 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {(abaAtencao === "vencimentos"
                ? proximosVencimentos
                : abaAtencao === "atencao"
                  ? despesasAtencao
                  : despesasManutencao
              ).map((item) => (
                <tr
                  key={item.id}
                  onClick={() => aoAbrirLancamento(item)}
                  className="cursor-pointer transition-colors hover:bg-muted/40"
                >
                  <td className="max-w-[260px] truncate px-4 py-2.5 font-medium text-foreground">
                    {item.descricao || "Lançamento sem descrição"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                    {item.categoria || "Sem categoria"}
                  </td>
                  <td className="max-w-[180px] truncate px-3 py-2.5 text-muted-foreground">
                    {nomeFornecedorLancamento(item, fornecedores) || "Não informado"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {formatarDataCurta(abaAtencao === "vencimentos" ? item.prazo : item.dataEmissao || item.data)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-foreground">
                    {money(valorDoItem(item, participante))}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <StatusBadge lancamento={item} />
                  </td>
                </tr>
              ))}
              {(abaAtencao === "vencimentos"
                ? proximosVencimentos
                : abaAtencao === "atencao"
                  ? despesasAtencao
                  : despesasManutencao
              ).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted-foreground">
                    Nenhum registro encontrado para esta visualização no período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Últimas movimentações */}
      <section className="ml-[79px] mr-[65px] pl-[12px] pr-[13px] rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Últimas movimentações</h3>
            <p className="text-[11px] text-muted-foreground">Clique em uma linha para consultar a ficha detalhada e documentos</p>
          </div>
          <button
            type="button"
            onClick={aoIrParaLancamentos}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            Ver todos <ArrowUpRight size={12} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Lançamento</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2">Emissão</th>
                <th className="px-3 py-2">Vencimento</th>
                <th className="px-3 py-2 text-right">Total despesa</th>
                {participante && <th className="px-3 py-2 text-right">Sua parte</th>}
                <th className="px-4 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {ultimasMovimentacoes.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => aoAbrirLancamento(item)}
                  className="cursor-pointer transition-colors hover:bg-muted/40"
                >
                  <td className="max-w-[260px] truncate px-4 py-2.5 font-medium text-foreground">
                    {item.descricao || "Lançamento sem descrição"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                    {item.categoria || "Sem categoria"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {formatarDataCurta(item.dataEmissao || item.data)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {formatarDataCurta(item.prazo)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                    {money(item.valorTotalCentavos ?? item.valorCentavos)}
                  </td>
                  {participante && (
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-foreground">
                      {money(valorDoItem(item, participante))}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <StatusBadge lancamento={item} />
                  </td>
                </tr>
              ))}
              {!ultimasMovimentacoes.length && (
                <tr>
                  <td colSpan={participante ? 7 : 6} className="px-4 py-6 text-center text-xs text-muted-foreground">
                    Nenhuma movimentação registrada neste período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

        </>
      )}

      {/* Tabelas analíticas detalhadas existentes (Detalhamento mensal, Por categoria, Estatística geral) */}
      {!ocultarPainel && abaPainel === "detalhamento" && children}
    </div>
  );
}
