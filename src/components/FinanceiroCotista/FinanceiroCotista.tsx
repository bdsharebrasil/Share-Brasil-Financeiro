import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CircleAlert, Plane, Search, User } from "lucide-react";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFornecedores } from "@/hooks/useFornecedores";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { PortalClienteTab } from "./PortalClienteTab";
import { FechamentoBalancoReferencia } from "./FechamentoBalancoReferencia";
import CaixaHolding from "@/pages/CaixaHolding";
import { alternarMesSelecionado, alternarMesesAno, mesAtualLocal, periodoDoMes, type PeriodoCotista } from "@/lib/financeiro-cotista-periodo";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { useFinanceiroCotistaDados } from "./useFinanceiroCotistaDados";
import { hoje } from "./lancamento-cotista-utils";
import { lerEstadoFinanceiroUrl, atualizarEstadoFinanceiroUrl, type AbaFinanceiroCotista } from "./financeiro-cotista-url";
import { LancamentosDespesaCotista, SeletorMesesCotista, deslocarMes } from "./LancamentosDespesaCotista";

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
    categoriasClienteEdicao,
    dashboard,
    carregando,
    erroDashboard,
    aeronaves,
    carregandoAeronaves,
    erroAeronaves,
    cotistasAeronave,
    carregandoCotistas,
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
      const data = String(lancamento.dataEmissao || lancamento.data || "").slice(0, 10);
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
    if (!carregandoCotistas && !possuiHolding && abaAtiva === "extrato") {
      setAbaAtiva("lancamentos");
    }
  }, [abaAtiva, carregandoCotistas, possuiHolding]);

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

  const abasCotista: Array<{ id: string; rotulo: string }> = modoFechamento ? [{
    id: "fechamento-balanco",
    rotulo: "Fechamento",
  }] : [
    { id: "lancamentos", rotulo: "Lançamentos" },
    { id: "fechamento-balanco", rotulo: "Fechamento" },
    ...(possuiHolding ? [{ id: "extrato", rotulo: "Extrato holding" }] : []),
    { id: "portal-cliente", rotulo: "Portal do cliente" },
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
    setMesesAplicados(ordenados);
    setPeriodoAplicado(periodoDosMeses(ordenados));
  };
  const selecionarAno = (ano: number) => {
    atualizarMeses(alternarMesesAno(mesesAplicados, ano));
  };
  const alternarMes = (mes: string) => {
    atualizarMeses(alternarMesSelecionado(mesesAplicados, mes));
  };
  const selecionarMesUnico = (mes: string) => {
    if (!periodoDoMes(mes)) return;
    atualizarMeses([mes]);
  };
  const mesReferencia = mesesAplicados[mesesAplicados.length - 1] || mesAtual;
  const controlesMesesCotista = (
    <div className="flex flex-wrap items-center gap-2">
      <SeletorMesesCotista
        mesesSelecionados={mesesAplicados}
        aoAlternar={alternarMes}
        aoSelecionarMes={selecionarMesUnico}
        aoSelecionarMesAtual={() => selecionarMesUnico(mesAtual)}
        aoSelecionarAno={selecionarAno}
      />
      <button
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted"
        aria-label="Mês anterior"
        onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, -1))}
      >
        <ChevronLeft size={15} aria-hidden="true" />
      </button>
      <DateInput
        aria-label="Mês do Financeiro Cotista"
        value={`${mesReferencia}-01`}
        onChange={(event) => {
          const valor = event.currentTarget.value;
          if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) selecionarMesUnico(valor.slice(0, 7));
        }}
        className="h-9 w-[170px] text-xs"
      />
      <button
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted"
        aria-label="Próximo mês"
        onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, 1))}
      >
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  );

  const botaoTodasAeronaves = modoFechamento && (
    <button
      type="button"
      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
      onClick={() => {
        setAeronaveSelecionada("");
        setPaginaAberta(modoFechamento);
        setAbaAtiva("fechamento-balanco");
      }}
    >
      <ChevronLeft size={14} aria-hidden="true" /> Todas as aeronaves
    </button>
  );

  return (
    <div className={`financeiro-cotista-tipografia -mt-2 min-w-0 max-w-full ${modoFechamento ? "space-y-3" : "space-y-4"}`}>
      {aeronaveSelecionada && (
        <header className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between" aria-label="Contexto do financeiro cotista">
          {modoFechamento && botaoTodasAeronaves}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <SearchableCombobox
              id="cotista-aeronave-selecao"
              items={aeronaves.map((aeronave) => ({
                id: aeronave.id,
                label: `${aeronave.matricula_registro} · ${aeronave.modelo}`,
              }))}
              value={aeronaveSelecionada}
              onChange={(id) => {
                if (id) setAeronaveSelecionada(id);
              }}
              placeholder="Selecione a aeronave"
              searchPlaceholder="Buscar matrícula..."
              emptyMessage="Nenhuma aeronave encontrada."
              icon={<Plane size={14} aria-hidden />}
              className="w-full sm:w-64"
            />
          </div>

          {!modoFechamento && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted"
                aria-label="Mês anterior"
                onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, -1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <DateInput
                aria-label="Mês do Financeiro Cotista"
                value={`${mesReferencia}-01`}
                onChange={(event) => {
                  const valor = event.currentTarget.value;
                  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) selecionarMesUnico(valor.slice(0, 7));
                }}
                className="h-9 w-[170px] text-xs"
              />
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted"
                aria-label="Próximo mês"
                onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, 1))}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {!modoFechamento && (
            <div className="flex flex-wrap items-center gap-2">
              <SeletorMesesCotista
                mesesSelecionados={mesesAplicados}
                aoAlternar={alternarMes}
                aoSelecionarMes={selecionarMesUnico}
                aoSelecionarMesAtual={() => selecionarMesUnico(mesAtual)}
                aoSelecionarAno={selecionarAno}
              />
            </div>
          )}

        </header>
      )}
      {!aeronaveSelecionada ? (
        <section className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6" aria-label="Selecionar aeronave">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">Selecione uma aeronave</h2>
            </div>
            {modoFechamento && aoVoltarDashboard && (
              <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted" onClick={aoVoltarDashboard}>
                <ChevronLeft size={14} aria-hidden="true" />
                Dashboard financeiro
              </button>
            )}
          </header>

          <div className="relative flex max-w-xl items-center">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 z-10 text-muted-foreground" />
            <Input
              type="search"
              value={buscaMatricula}
              onChange={(e) => setBuscaMatricula(e.target.value)}
              placeholder="Digite a matrícula"
              aria-label="Filtrar aeronaves pela matrícula"
              className="h-10 pl-9 border-border bg-background"
            />
          </div>

          {carregandoAeronaves ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground" aria-busy="true">
              <Plane size={22} aria-hidden="true" />
              <p role="status">Carregando aeronaves…</p>
            </div>
          ) : erroAeronaves ? (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center text-destructive">
              <CircleAlert size={22} aria-hidden="true" />
              <h3>Não foi possível carregar as aeronaves</h3>
              <p>{erroAeronaves}</p>
              <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted" onClick={() => void carregarAeronaves()}>
                Tentar novamente
              </button>
            </div>
          ) : aeronaves.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground">
              <Plane size={22} aria-hidden="true" />
              <h3>Nenhuma aeronave cadastrada</h3>
              <p>Cadastre uma aeronave para começar o financeiro cotista.</p>
            </div>
          ) : aeronavesFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground">
              <Search size={22} aria-hidden="true" />
              <h3>Nenhuma aeronave encontrada</h3>
              <p>Não encontramos aeronaves para &quot;{buscaMatricula}&quot;.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {aeronavesFiltradas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setAeronaveSelecionada(a.id);
                    setAbaAtiva(modoFechamento ? "fechamento-balanco" : "lancamentos");
                    setPaginaAberta(true);
                  }}
                  className="group flex min-w-0 items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {a.url_imagem ? (
                    <img src={a.url_imagem} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="grid h-12 w-16 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <Plane size={18} aria-hidden="true" />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="truncate text-sm font-semibold text-foreground">{a.matricula_registro}</strong>
                    <span className="truncate text-xs text-muted-foreground">{a.modelo}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <Tabs
          value={abaAtiva}
          onValueChange={(valor) => setAbaAtiva(valor as AbaFinanceiroCotista)}
          className="w-full min-w-0"
        >
          {aeronaveSelecionada && paginaAberta && !modoFechamento && (
            <div className="mb-3 overflow-x-auto rounded-xl border border-border bg-muted/40 p-1">
              <TabsList aria-label="Visões do financeiro cotista" className="flex w-max min-w-full justify-start gap-1 bg-transparent">
                {abasCotista.map(({ id, rotulo }) => (
                  <TabsTrigger key={id} value={id} className="shrink-0 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
                    {rotulo}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}
          <TabsContent value={abaAtiva} className="min-w-0">
          {abaAtiva === "portal-cliente" ? (
            <PortalClienteTab aeronaveId={aeronaveSelecionada} />
          ) : abaAtiva === "fechamento-balanco" ? (
            <div className={modoFechamento ? "min-w-0 space-y-3" : "min-w-0 space-y-4"}>
              <FechamentoBalancoReferencia
                dashboard={dashboard}
                baseAeronave={aeronaves.find((a) => a.id === aeronaveSelecionada)?.base}
                permiteBaixaShare={permiteBaixaShare}
                permiteEditarLancamentos={permiteEditarLancamentos}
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
                      popoverClassName="financeiro-cotista-tipografia border-border bg-popover text-popover-foreground"
                    />
                    {controlesMesesCotista}
                  </>
                }
              />
            </div>
          ) : (abaAtiva === "extrato" && carregandoCotistas) || (carregando && abaAtiva !== "lancamentos") ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 size={20} className="animate-spin" />
            </div>
          ) : erroDashboard ? (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center text-destructive">
              <CircleAlert size={22} aria-hidden="true" />
              <h3>Não foi possível carregar o financeiro desta aeronave</h3>
              <p>{erroDashboard}</p>
              <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted" onClick={() => void carregar()}>
                Tentar novamente
              </button>
            </div>
          ) : (
            <>
              {abaAtiva === "lancamentos" && (
                <LancamentosDespesaCotista
                  lancamentos={lancamentosFiltrados}
                  permiteBaixaShare={permiteBaixaShare}
                  cotistasAeronave={cotistasAeronave}
                  aoAtualizar={() => carregar(true)}
                  aoAtualizarFornecedores={() => void recarregarFornecedores()}
                  mesesSelecionados={mesesAplicados}
                  fornecedoresEdicao={fornecedoresEdicao}
                  categoriasClienteEdicao={categoriasClienteEdicao}
                  carregando={carregando}
                />
              )}
              {abaAtiva === "extrato" && possuiHolding && <CaixaHolding somenteEspelhoBanco />}

            </>
          )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
