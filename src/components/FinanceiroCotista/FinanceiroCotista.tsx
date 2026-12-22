import "./financeiro-cotista.css";
import "./financeiro-cotista-overrides.css";
import "./fechamento-compacto.css";
import "./financeiro-cotista-painel.css";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CircleAlert, Landmark, Plane, Plus, Search, User } from "lucide-react";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Input } from "@/components/ui/input";
import { useFornecedores } from "@/hooks/useFornecedores";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { PortalClienteTab } from "./PortalClienteTab";
import { FechamentoBalancoReferencia } from "./FechamentoBalancoReferencia";
import CaixaHolding from "@/pages/CaixaHolding";
import { mesAtualLocal, periodoDoMes, rotuloMesCotista, type PeriodoCotista } from "@/lib/financeiro-cotista-periodo";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { useFinanceiroCotistaDados } from "./useFinanceiroCotistaDados";
import { hoje } from "./lancamento-cotista-utils";
import { NovoLancamentoCotistaDialog } from "./NovoLancamentoCotistaDialog";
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

  const abasCotista: Array<{ id: string; rotulo: string }> = modoFechamento ? [{
    id: "fechamento-balanco",
    rotulo: "Fechamento",
  }] : [
    { id: "lancamentos", rotulo: "Lançamentos" },
    { id: "fechamento-balanco", rotulo: "Fechamento" },
    { id: "extrato", rotulo: "Extrato holding" },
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
  const rotuloMesSelecionado = (() => {
    if (mesesAplicados.length !== 1) return `${mesesAplicados.length} meses selecionados`;
    const rotulo = rotuloMesCotista(mesReferencia);
    return rotulo.charAt(0).toLocaleUpperCase("pt-BR") + rotulo.slice(1);
  })();

  const cotistasParaDialog: CotistaAeronave[] = useMemo(
    () => (aeronaveSelecionada ? cotistasAeronave : []),
    [aeronaveSelecionada, cotistasAeronave],
  );


  const controlesMesesCotista = (
    <div className="cotista-meses flex flex-wrap items-center gap-2 px-0">
      <SeletorMesesCotista
        mesesSelecionados={mesesAplicados}
        aoAlternar={alternarMesSelecionado}
        aoSelecionarMesAtual={() => selecionarMesUnico(mesAtual)}
        aoSelecionarAno={(ano) =>
          atualizarMeses(
            Array.from({ length: 12 }, (_, indice) => `${ano}-${String(indice + 1).padStart(2, "0")}`),
          )
        }
      />
      <button
        type="button"
        className="fc-btn fc-btn-icone"
        aria-label="Mês anterior"
        onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, -1))}
      >
        <ChevronLeft size={15} aria-hidden="true" />
      </button>
      <span className="fc-mes-rotulo" aria-live="polite">
        {rotuloMesSelecionado}
      </span>
      <button
        type="button"
        className="fc-btn fc-btn-icone"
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
      className="fc-btn cotista-todas-aeronaves"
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
    <div className={`financeiro-shell financeiro-profissional -mt-2 min-w-0 max-w-full ${modoFechamento ? "financeiro-fechamento-compacto space-y-2" : "space-y-3"}`}>
      {aeronaveSelecionada && (
        <header className="fc-topbar cotista-contexto" aria-label="Contexto do financeiro cotista">
          {modoFechamento && aoVoltarDashboard && (
            <button
              type="button"
              className="fc-btn"
              onClick={aoVoltarDashboard}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              Dashboard financeiro
            </button>
          )}
          {modoFechamento && botaoTodasAeronaves}
          <div className="fc-topbar-bloco fc-topbar-aeronave cotista-contexto-acoes">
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
              className="fc-aeronave-combobox"
            />
          </div>

          {!modoFechamento && (
            <div className="fc-topbar-bloco fc-topbar-meses">
              <button
                type="button"
                className="fc-btn fc-btn-icone"
                aria-label="Mês anterior"
                onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, -1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <SeletorMesesCotista
                mesesSelecionados={mesesAplicados}
                aoAlternar={alternarMesSelecionado}
                aoSelecionarMesAtual={() => selecionarMesUnico(mesAtual)}
                aoSelecionarAno={(ano) =>
                  atualizarMeses(
                    Array.from({ length: 12 }, (_, indice) => `${ano}-${String(indice + 1).padStart(2, "0")}`),
                  )
                }
              />
              <span className="fc-mes-rotulo" aria-live="polite">
                {rotuloMesSelecionado}
              </span>
              <button
                type="button"
                className="fc-btn fc-btn-icone"
                aria-label="Próximo mês"
                onClick={() => selecionarMesUnico(deslocarMes(mesReferencia, 1))}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {!modoFechamento && (
            <div className="fc-topbar-bloco fc-topbar-acao">
              <button
                type="button"
                className="fc-btn fc-btn-primaria"
                onClick={() => setAberto(true)}
              >
                <Plus size={15} aria-hidden="true" />
                Novo lançamento
              </button>
            </div>
          )}
        </header>
      )}
      {aeronaveSelecionada && paginaAberta && !modoFechamento && (
        <div className="cotista-navegacao">
          <nav className="fc-tabs" role="tablist" aria-label="Visões do financeiro cotista">
            {abasCotista.map(({ id, rotulo }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={abaAtiva === id}
                data-aba={id}
                onClick={() => setAbaAtiva(id as typeof abaAtiva)}
                className="fc-tab"
              >
                {rotulo}
              </button>
            ))}
          </nav>
        </div>
      )}

      {!aeronaveSelecionada ? (
        <section className="fc-selecao" aria-label="Selecionar aeronave">
          <header className="fc-selecao-cabecalho">
            <div>
              <p className="fc-selecao-sobre">
                {modoFechamento ? "Balanço cotista" : "Financeiro cotista"}
              </p>
              <h2>Selecione uma aeronave</h2>
              <p className="fc-selecao-descricao">
                Escolha a aeronave para ver despesas, rateio e fechamento do período.
              </p>
            </div>
            {modoFechamento && aoVoltarDashboard && (
              <button type="button" className="fc-btn" onClick={aoVoltarDashboard}>
                <ChevronLeft size={14} aria-hidden="true" />
                Dashboard financeiro
              </button>
            )}
          </header>

          <div className="fc-busca">
            <Search size={15} aria-hidden="true" />
            <Input
              type="search"
              value={buscaMatricula}
              onChange={(e) => setBuscaMatricula(e.target.value)}
              placeholder="Digite a matrícula"
              aria-label="Filtrar aeronaves pela matrícula"
            />
          </div>

          {carregandoAeronaves ? (
            <div className="fc-estado" aria-busy="true">
              <Plane size={22} aria-hidden="true" />
              <p role="status">Carregando aeronaves…</p>
            </div>
          ) : erroAeronaves ? (
            <div role="alert" className="fc-estado fc-estado-erro">
              <CircleAlert size={22} aria-hidden="true" />
              <h3>Não foi possível carregar as aeronaves</h3>
              <p>{erroAeronaves}</p>
              <button type="button" className="fc-btn" onClick={() => void carregarAeronaves()}>
                Tentar novamente
              </button>
            </div>
          ) : aeronaves.length === 0 ? (
            <div className="fc-estado">
              <Plane size={22} aria-hidden="true" />
              <h3>Nenhuma aeronave cadastrada</h3>
              <p>Cadastre uma aeronave para começar o financeiro cotista.</p>
            </div>
          ) : aeronavesFiltradas.length === 0 ? (
            <div className="fc-estado">
              <Search size={22} aria-hidden="true" />
              <h3>Nenhuma aeronave encontrada</h3>
              <p>Não encontramos aeronaves para &quot;{buscaMatricula}&quot;.</p>
            </div>
          ) : (
            <div className="fc-aeronaves-grade">
              {aeronavesFiltradas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setAeronaveSelecionada(a.id);
                    setAbaAtiva(modoFechamento ? "fechamento-balanco" : "lancamentos");
                    setPaginaAberta(true);
                  }}
                  className="fc-aeronave-card"
                >
                  {a.url_imagem ? (
                    <img src={a.url_imagem} alt="" className="fc-aeronave-imagem" />
                  ) : (
                    <span className="fc-aeronave-imagem fc-aeronave-sem-imagem">
                      <Plane size={18} aria-hidden="true" />
                    </span>
                  )}
                  <span className="fc-aeronave-texto">
                    <strong>{a.matricula_registro}</strong>
                    <span>{a.modelo}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {abaAtiva === "portal-cliente" ? (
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
            <div role="alert" className="fc-estado fc-estado-erro">
              <CircleAlert size={22} aria-hidden="true" />
              <h3>Não foi possível carregar o financeiro desta aeronave</h3>
              <p>{erroDashboard}</p>
              <button type="button" className="fc-btn" onClick={() => void carregar()}>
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
                  aoNovo={() => setAberto(true)}
                  aoAtualizar={() => carregar(true)}
                  aoAtualizarFornecedores={() => void recarregarFornecedores()}
                  mesesSelecionados={mesesAplicados}
                  fornecedoresEdicao={fornecedoresEdicao}
                  categoriasClienteEdicao={categoriasClienteEdicao}
                  carregando={carregando}
                />
              )}
              {abaAtiva === "extrato" &&
                (possuiHolding ? (
                  <CaixaHolding somenteEspelhoBanco />
                ) : (
                  <div className="fc-estado">
                    <Landmark size={22} aria-hidden="true" />
                    <h3>Esta aeronave não possui holding cadastrada</h3>
                    <p>O extrato da holding aparece aqui quando houver uma holding vinculada.</p>
                  </div>
                ))}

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
