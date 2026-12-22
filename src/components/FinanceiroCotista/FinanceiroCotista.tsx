import "./financeiro-cotista.css";
import "./financeiro-cotista-overrides.css";
import "./fechamento-compacto.css";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { DarBaixaCotistaDialog } from "./DarBaixaCotistaDialog";
import { LancamentosDespesaCotista, SeletorMesesCotista, deslocarMes, type OpcaoEdicao } from "./LancamentosDespesaCotista";
import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Check, CircleAlert, Plus, X, Building2, User, Plane, ReceiptText, PieChart, Landmark, CalendarDays, ChevronDown, ChevronUp, Pencil, Trash2, Coins, MoreHorizontal, Search, ExternalLink, KeyRound, Filter, ChevronLeft, ChevronRight, CircleCheck, Clock3, Undo2, EyeOff, RotateCcw, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import { avisarAtualizacaoFinanceiro } from "@/lib/baixa-conciliada-api";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import AnexosDinamicosField, { type AnexoLinha, type AnexoTipoId } from "@/components/ui/AnexosDinamicosField";
import { Button } from "@/components/ui/button";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { ESTILOS_FINANCEIRO } from "@/components/financeiro-share/LancamentosUnificados";
import { IconeAnexo } from "@/components/financeiro-share/IconeAnexo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFornecedores } from "@/hooks/useFornecedores";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { criarLancamentoEconomico, criarMovimentoHolding, parseValorReais, formatarCentavos, editarLancamento, editarMovimentoHolding, excluirLancamento } from "@/lib/financeiro-share-api";
import type { OpcoesLancamento, LancamentoEconomico, ContaBancaria } from "@/lib/financeiro-share-api";
import { documentoDoLancamento, documentosDoLancamento, numerosDocumentosDoLancamento, nomeFornecedorLancamento, nomePagadoresDoLancamento, opcaoFornecedorLancamento, rateioDoCotista, tipoRateioLancamento, valorPagoLancamento } from "@/lib/financeiro-cotista-lancamentos";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { allocateCentavos } from "@/lib/money";
import { opcoesFormaPagamento, opcoesPeriodicidade } from "@/data/opcoes";
import type { Periodicidade } from "@/types/financeiro";
import { PortalClienteTab } from "./PortalClienteTab";
import { FechamentoBalancoReferencia } from "./FechamentoBalancoReferencia";
import CaixaHolding from "@/pages/CaixaHolding";
import { mesAtualLocal, periodoDoMes, rotuloMesCotista, type PeriodoCotista } from "@/lib/financeiro-cotista-periodo";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { useFinanceiroCotistaDados, type AeronaveOpcao } from "./useFinanceiroCotistaDados";
import { ACEITOS_DOCUMENTOS_FINANCEIROS, CAMPOS_DOCUMENTAIS_HOLDING, LIMITE_DOCUMENTO_FINANCEIRO, TIPOS_DOCUMENTAIS_HOLDING, camposDosDocumentosHolding, hoje } from "./lancamento-cotista-utils";
import { dividirPorSociedade, dividirPercentuais, percentualNumerico, type RateioDraft } from "./rateio";
import { NovoLancamentoCotistaDialog } from "./NovoLancamentoCotistaDialog";
import { lerEstadoFinanceiroUrl, atualizarEstadoFinanceiroUrl, type AbaFinanceiroCotista } from "./financeiro-cotista-url";

export default function FinanceiroCotista({ modoFechamento = false, permiteBaixaShare = false, permiteEditarLancamentos = false, aoVoltarDashboard }: {
  modoFechamento?: boolean;
  permiteBaixaShare?: boolean;
  permiteEditarLancamentos?: boolean;
  aoVoltarDashboard?: () => void;
}) {
  const { data: fontesFornecedores = [], refetch: recarregarFornecedores } = useFornecedores({ includeFavorites: true, includeHotels: true });
  const fornecedoresEdicao = useMemo(
    () => fontesFornecedores.map((fornecedor) => ({ id: fornecedor.id, label: fornecedor.nome })),
    [fontesFornecedores],
  );
  const fornecedoresHolding = useMemo(
    () => fontesFornecedores.filter((fornecedor) => fornecedor.origem === "favorito").map((fornecedor) => ({ id: fornecedor.id.replace(/^favorito:/, ""), label: fornecedor.nome })),
    [fontesFornecedores],
  );
  const [aberto, setAberto] = useState(false);
  const [estadoUrlInicial] = useState(() => lerEstadoFinanceiroUrl(typeof window === "undefined" ? "" : window.location.search));
  const mesAtual = mesAtualLocal();
  const mesesUrl = estadoUrlInicial.meses.length ? estadoUrlInicial.meses : [mesAtual];
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState<string>(estadoUrlInicial.aeronave);
  const [mesesAplicados, setMesesAplicados] = useState<string[]>(mesesUrl);
  const [periodoAplicado, setPeriodoAplicado] = useState<PeriodoCotista>(() => {
    const periodos = mesesUrl.map(periodoDoMes).filter((periodo): periodo is PeriodoCotista => Boolean(periodo));
    return periodos.length
      ? { inicio: periodos[0].inicio, fim: periodos[periodos.length - 1].fim }
      : (periodoDoMes(mesAtual) ?? { inicio: hoje(), fim: hoje() });
  });
  const {
    opcoes,
    categoriasClienteEdicao,
    dashboard,
    carregando,
    erroDashboard,
    aeronaves,
    carregandoAeronaves,
    erroAeronaves,
    cotistasAeronave,
    carregar,
    carregarAeronaves,
  } = useFinanceiroCotistaDados({
    aeronaveId: aeronaveSelecionada,
    periodo: periodoAplicado,
    meses: mesesAplicados,
  });
  const [buscaMatricula, setBuscaMatricula] = useState("");
  const aeronavesFiltradas = useMemo(() => {
    const termo = buscaMatricula.trim().toLowerCase();
    return termo
      ? aeronaves.filter((a) =>
          a.matricula_registro.toLowerCase().includes(termo),
        )
      : aeronaves;
  }, [aeronaves, buscaMatricula]);
  const lancamentosFiltrados = useMemo(() => {
    if (!aeronaveSelecionada || !dashboard?.lancamentos) return [];
    return dashboard.lancamentos.filter((lancamento) => {
      const data = String(lancamento.data ?? "").slice(0, 10);
      return (
        lancamento.aeronaveId === aeronaveSelecionada &&
        data >= periodoAplicado.inicio &&
        data <= periodoAplicado.fim &&
        mesesAplicados.includes(data.slice(0, 7))
      );
    });
  }, [dashboard, aeronaveSelecionada, periodoAplicado, mesesAplicados]);

  const possuiHolding = cotistasAeronave.some((cotista) =>
    Boolean(cotista.eh_holding),
  );
  const [cotistaVisaoId, setCotistaVisaoId] = useState("__todos__");
  useEffect(() => {
    setCotistaVisaoId((atual) =>
      atual === "__todos__" || cotistasAeronave.some((cotista) => cotista.id === atual)
        ? atual
        : "__todos__",
    );
  }, [aeronaveSelecionada, cotistasAeronave]);
  const [abaAtiva, setAbaAtiva] = useState<AbaFinanceiroCotista>(
    estadoUrlInicial.aba ?? (modoFechamento ? "fechamento-balanco" : "lancamentos"),
  );
  const [paginaAberta, setPaginaAberta] = useState(Boolean(estadoUrlInicial.aeronave || modoFechamento));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = atualizarEstadoFinanceiroUrl(window.location.search, {
      aeronave: aeronaveSelecionada,
      aba: abaAtiva,
      meses: mesesAplicados,
    });
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [aeronaveSelecionada, abaAtiva, mesesAplicados]);

  useEffect(() => {
    const aoAlterarHistorico = () => {
      const estado = lerEstadoFinanceiroUrl(window.location.search);
      if (estado.aeronave) setAeronaveSelecionada(estado.aeronave);
      if (estado.aba) setAbaAtiva(estado.aba);
      if (estado.meses.length) {
        setMesesAplicados(estado.meses);
        setPeriodoAplicado(() => {
          const periodos = estado.meses.map(periodoDoMes).filter((periodo): periodo is PeriodoCotista => Boolean(periodo));
          return periodos.length
            ? { inicio: periodos[0].inicio, fim: periodos[periodos.length - 1].fim }
            : (periodoDoMes(mesAtual) ?? { inicio: hoje(), fim: hoje() });
        });
      }
    };
    window.addEventListener("popstate", aoAlterarHistorico);
    return () => window.removeEventListener("popstate", aoAlterarHistorico);
  }, [mesAtual]);

  const abasCotista: Array<{
    id: string;
    rotulo: string;
    Icon: typeof ReceiptText;
    corIcone: string;
  }> = modoFechamento ? [{
    id: "fechamento-balanco",
    rotulo: "Fechamento Balanço",
    Icon: PieChart,
    corIcone: "bg-cyan-400/10 text-cyan-400",
  }] : [
    {
      id: "lancamentos",
      rotulo: "Lançamentos mensais",
      Icon: ReceiptText,
      corIcone: "bg-sky-400/10 text-sky-400",
    },
    {
      id: "fechamento-balanco",
      rotulo: "Fechamento Balanço",
      Icon: PieChart,
      corIcone: "bg-cyan-400/10 text-cyan-400",
    },
    {
      id: "portal-cliente",
      rotulo: "Portal Cliente",
      Icon: KeyRound,
      corIcone: "bg-teal-400/10 text-teal-400",
    },
    ...(possuiHolding
      ? [
          {
            id: "extrato",
            rotulo: "Extrato Holding",
            Icon: Landmark,
            corIcone: "bg-orange-400/10 text-orange-400",
          },
        ]
      : []),
  ];

  const periodoDosMeses = (meses: string[]): PeriodoCotista => {
    const periodos = meses
      .map((mes) => periodoDoMes(mes))
      .filter((periodo): periodo is PeriodoCotista => Boolean(periodo));
    return periodos.length
      ? { inicio: periodos[0].inicio, fim: periodos[periodos.length - 1].fim }
      : (periodoDoMes(mesAtual) ?? { inicio: hoje(), fim: hoje() });
  };
  const atualizarMeses = (proximos: string[]) => {
    const ordenados = [...new Set(proximos)].sort();
    if (!ordenados.length) return; // Mantém ao menos uma competência válida.
    setMesesAplicados(ordenados);
    setPeriodoAplicado(periodoDosMeses(ordenados));
  };
  const alternarMesSelecionado = (mes: string) => {
    if (!periodoDoMes(mes)) return;
    atualizarMeses(
      mesesAplicados.includes(mes)
        ? mesesAplicados.filter((item) => item !== mes)
        : [...mesesAplicados, mes],
    );
  };
  const selecionarMesUnico = (mes: string) => {
    if (!periodoDoMes(mes)) return;
    atualizarMeses([mes]);
  };
  const mesReferencia = mesesAplicados[mesesAplicados.length - 1] || mesAtual;

  const cotistasParaDialog: CotistaAeronave[] = useMemo(
    () => (aeronaveSelecionada ? cotistasAeronave : []),
    [aeronaveSelecionada, cotistasAeronave],
  );


  const controlesMesesCotista = (
    <div className={`cotista-meses flex flex-wrap items-center px-0 ${modoFechamento ? "gap-1.5" : "-mx-[9px] gap-2"}`}>
      <SeletorMesesCotista
        mesesSelecionados={mesesAplicados}
        aoAlternar={alternarMesSelecionado}
        aoSelecionarMesAtual={() => selecionarMesUnico(mesAtual)}
        aoSelecionarAno={(ano) => atualizarMeses(Array.from({ length: 12 }, (_, indice) => `${ano}-${String(indice + 1).padStart(2, "0")}`))}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={modoFechamento ? "h-8 px-[9px]" : "h-10 px-[9px]"}
        aria-label="Mês anterior"
        onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, -1))}
      >
        ‹
      </Button>
      <span className={modoFechamento ? "min-w-28 text-center text-xs text-foreground" : "min-w-32 text-center text-xs text-muted-foreground"} aria-live="polite">
        {mesesAplicados.length === 1
          ? rotuloMesCotista(mesReferencia)
          : `${mesesAplicados.length} meses selecionados`}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={modoFechamento ? "h-8 px-[9px]" : "h-10 px-[9px]"}
        aria-label="Próximo mês"
        onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, 1))}
      >
        ›
      </Button>
    </div>
  );

  const botaoTodasAeronaves = (modoFechamento || !paginaAberta) && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={modoFechamento ? "cotista-todas-aeronaves h-8 gap-1.5 px-2.5" : "h-9 shrink-0 gap-2 self-start sm:self-auto sm:mr-auto"}
      onClick={() => {
        setAeronaveSelecionada("");
        setPaginaAberta(false);
        setAbaAtiva(modoFechamento ? "fechamento-balanco" : "lancamentos");
      }}
    >
      <ChevronLeft size={14} aria-hidden /> Todas as aeronaves
    </Button>
  );

  return (
    <div className={`financeiro-shell financeiro-profissional -mt-2 min-w-0 max-w-full ${modoFechamento ? "financeiro-fechamento-compacto space-y-2" : "space-y-3"}`}>
      {aeronaveSelecionada && (
        <div className="cotista-contexto flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-end">
          {paginaAberta && !modoFechamento && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 justify-start gap-1 ml-[10px] mr-auto -mt-[18px] min-h-[19px] px-[27px] text-[16px] border [border-color:rgba(182,222,240,0.25)] rounded-[16px] overflow-hidden shadow-[1px_1px_1px_0_rgba(21,25,25,0.55)]"
              onClick={() => setPaginaAberta(false)}
            >
              <ChevronLeft size={15} /> Voltar
            </Button>
          )}
          {!modoFechamento && botaoTodasAeronaves}
          <div className="cotista-contexto-acoes flex flex-wrap items-center gap-2">
            {modoFechamento && botaoTodasAeronaves}
            <SearchableCombobox
              id="cotista-aeronave-selecao"
              items={aeronaves.map((aeronave) => ({ id: aeronave.id, label: aeronave.matricula_registro, descricao: aeronave.modelo }))}
              value={aeronaveSelecionada}
              onChange={(id) => {
                if (id) {
                  setAeronaveSelecionada(id);
                }
              }}
              placeholder="Selecione a aeronave"
              searchPlaceholder="Buscar matrícula..."
              emptyMessage="Nenhuma aeronave encontrada."
              icon={<Plane size={14} aria-hidden />}
              className="h-9 w-56 rounded-[11px] overflow-hidden !border-[rgba(79,124,179,1)]"
            />
          </div>
        </div>
      )}
      {aeronaveSelecionada && paginaAberta && !modoFechamento && (
        <div className="cotista-navegacao !mt-[2px]">
          <div
            className="financeiro-tabs flex min-w-0 flex-1 justify-center gap-1 overflow-x-auto rounded-none border-0 border-transparent bg-transparent py-1 px-1"
            role="tablist"
            aria-label="Visões do financeiro cotista"
          >
            {abasCotista.map(({ id, rotulo, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={abaAtiva === id}
                aria-label={rotulo}
                title={rotulo}
                data-aba={id}
                onClick={() => setAbaAtiva(id as typeof abaAtiva)}
                className={`financeiro-tab group ${abaAtiva === id ? "is-active" : ""}`}
              >
                <Icon size={15} aria-hidden />
                <span className="financeiro-tab-label">{rotulo}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!aeronaveSelecionada ? (
        <section className="space-y-4 py-4">
          <header className="flex flex-wrap items-start justify-between gap-1">
            <div className="space-y-1 px-[17px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {modoFechamento ? "Balanço Cotista" : "Financeiro Cotista"}
            </p>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Selecione uma aeronave
            </h2>
            </div>
            {modoFechamento && aoVoltarDashboard && <Button type="button" variant="outline" size="sm" className="mx-[34px] px-[26px]" onClick={aoVoltarDashboard}><ChevronLeft size={14} /> Dashboard financeiro</Button>}
          </header>
          <div className="relative mt-[13px] mb-[-1px] ml-[13px] flex w-full max-w-md flex-col items-center justify-center px-[6px] py-[10px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={buscaMatricula}
              onChange={(e) => setBuscaMatricula(e.target.value)}
              placeholder="Digite a matrícula"
              aria-label="Filtrar aeronaves pela matrícula"
              className="h-10 pl-9 !rounded-[10px]"
            />
          </div>
          {carregandoAeronaves ? (
            <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Carregando aeronaves…
            </p>
          ) : erroAeronaves ? (
            <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border px-4 py-8 text-center">
              <p className="text-sm text-destructive">{erroAeronaves}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void carregarAeronaves()}>
                Tentar novamente
              </Button>
            </div>
          ) : aeronaves.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Nenhuma aeronave cadastrada.
            </p>
          ) : aeronavesFiltradas.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Nenhuma aeronave encontrada para &quot;{buscaMatricula}&quot;.
            </p>
          ) : (
            <div className="grid grid-cols-1 items-center justify-center gap-[19px] px-14 ml-0 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {aeronavesFiltradas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setAeronaveSelecionada(a.id);
                    setAbaAtiva(modoFechamento ? "fechamento-balanco" : "lancamentos");
                    setPaginaAberta(modoFechamento);
                  }}
                  className="group flex h-[68px] w-full items-center gap-3 rounded-md border border-border bg-card px-3 text-left transition-colors hover:border-muted-foreground/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  style={{ borderColor: "rgba(64, 108, 158, 0.75)", boxShadow: "0 0 1px 0 rgba(121, 147, 168, 1)" }}
                >
                  {a.url_imagem ? (
                    <img
                      src={a.url_imagem}
                      alt=""
                      className="h-12 w-16 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                      <Plane size={18} aria-hidden />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm font-semibold tracking-wide text-foreground">
                      {a.matricula_registro}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.modelo}
                    </span>
                  </span>
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                    aria-hidden
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {!paginaAberta && !modoFechamento ? (
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Módulos
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {abasCotista.map(({ id, rotulo, Icon, corIcone }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setAbaAtiva(id as typeof abaAtiva);
                      setPaginaAberta(true);
                    }}
                    className="group flex min-h-[64px] w-full items-center gap-3 rounded-md border border-border bg-card px-3 py-3 text-left transition-colors hover:border-muted-foreground/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background [html:not(.dark)_&]:border-[rgba(117,118,119,0.51)] [html:not(.dark)_&]:shadow-[var(--app-elevation)] [html:not(.dark)_&]:hover:border-muted-foreground/50"
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg ${corIcone}`}>
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{rotulo}</span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                      aria-hidden
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : abaAtiva === "portal-cliente" ? (
            <PortalClienteTab aeronaveId={aeronaveSelecionada} />
          ) : abaAtiva === "fechamento-balanco" ? (
            <div className={modoFechamento ? "space-y-2" : "space-y-4"}>
              <FechamentoBalancoReferencia
                dashboard={dashboard}
                baseAeronave={aeronaves.find((a) => a.id === aeronaveSelecionada)?.base}
                permiteBaixaShare={permiteBaixaShare}
                permiteEditarLancamentos={modoFechamento && permiteEditarLancamentos}
                aoAtualizar={() => carregar(true)}
                carregando={carregando}
                erro={erroDashboard}
                cotistas={cotistasAeronave}
                fornecedores={fornecedoresEdicao}
                mesesSelecionados={mesesAplicados}
                cotistaId={cotistaVisaoId === "__todos__" ? undefined : cotistaVisaoId}
                filtrosAbas={
                  <>
                    <SearchableCombobox
                      items={[
                        { id: "__todos__", label: "Todos os cotistas" },
                        ...cotistasAeronave.map((cotista) => ({
                          id: cotista.id,
                          label: cotista.nome,
                          descricao: `${cotista.eh_holding ? "Holding" : "Cotista"} · ${cotista.percentual_sociedade}%`,
                        })),
                      ]}
                      value={cotistaVisaoId}
                      onChange={setCotistaVisaoId}
                      placeholder="Selecione um cotista"
                      searchPlaceholder="Buscar cotista..."
                      emptyMessage="Nenhum cotista encontrado."
                      icon={<User size={15} />}
                      disabled={!cotistasAeronave.length}
                      className="h-9 w-60 max-w-full rounded-lg border-border bg-card text-foreground hover:bg-muted"
                      popoverClassName="border-border bg-popover text-popover-foreground"
                    />
                    {controlesMesesCotista}
                  </>
                }
              />
            </div>
          ) : carregando && abaAtiva !== "lancamentos" ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 size={20} className="animate-spin" />
            </div>
          ) : erroDashboard ? (
            <TransientNotice status="error"><div
              role="alert"
              className="financeiro-panel flex flex-col gap-3 border border-red-500/30 bg-red-500/5 px-4 py-4 sm:flex-row sm:items-center"
            >
              <CircleAlert className="h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-red-300">
                  Não foi possível carregar o financeiro desta aeronave.
                </p>
                <p className="mt-1 break-words text-xs text-red-200/80">
                  {erroDashboard}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void carregar()}
              >
                Tentar novamente
              </Button>
            </div></TransientNotice>
          ) : (
            <>
              {abaAtiva === "lancamentos" && (
                <LancamentosDespesaCotista
                  lancamentos={lancamentosFiltrados}
                  permiteBaixaShare={permiteBaixaShare}
                  cotistasAeronave={cotistasAeronave}
                  aoNovo={() => setAberto(true)}
                  aoAtualizar={() => carregar(true)}
                  aoAtualizarFornecedores={() => void recarregarFornecedores()}
                  mesesSelecionados={mesesAplicados}
                  aoSelecionarMes={selecionarMesUnico}
                  aoAlterarMeses={atualizarMeses}
                  fornecedoresEdicao={fornecedoresEdicao}
                  categoriasClienteEdicao={categoriasClienteEdicao}
                  carregando={carregando}
                />
              )}
              {abaAtiva === "extrato" && possuiHolding && (
                <CaixaHolding somenteEspelhoBanco />
              )}

            </>
          )}
        </>
      )}
      {aeronaveSelecionada && (
        <NovoLancamentoCotistaDialog
          aberto={aberto}
          aoFechar={() => setAberto(false)}
          opcoes={opcoes}
          categoriasHolding={categoriasClienteEdicao}
          fornecedoresHolding={fornecedoresHolding}
          cotistasAeronave={cotistasParaDialog}
          aeronaveId={aeronaveSelecionada}
          aoCriar={carregar}
        />
      )}
    </div>
  );
}
