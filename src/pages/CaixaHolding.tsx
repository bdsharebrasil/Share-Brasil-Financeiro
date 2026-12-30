import { useMemo, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { CaixaHoldingExtrato, type ChaveColunaCaixaHolding, type OrdenacaoCaixaHolding } from "@/components/caixa-holding/CaixaHoldingExtrato";
import { CaixaHoldingDock, CaixaHoldingResumo } from "@/components/caixa-holding/CaixaHoldingResumo";
import { ModalMovimentoHolding } from "@/components/caixa-holding/ModalMovimentoHolding";
import { NovoMovimentoHoldingDialog } from "@/components/caixa-holding/NovoMovimentoHoldingDialog";
import { ResumoSociosHolding } from "@/components/caixa-holding/ResumoSociosHolding";
import { clienteDoMovimento, contaDoMovimento, documentoDoMovimento, correspondeAoFiltroHolding, dataDoMovimento, datasDoMovimento, montarExtratoHolding, resumirCaixaHolding, type FiltroCaixaHolding, type FiltroFluxoHolding, type LinhaCaixaHolding, type ModoData } from "@/components/caixa-holding/movimentos";
import { exportarExtratoHolding } from "@/components/caixa-holding/relatorio";
import { AbaSolicitacoesPagamento } from "@/components/financeiro-share/AbaSolicitacoesPagamento";
import { ModalContaAReceber } from "@/components/financeiro-share/ModalContaAReceber";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TabsBtn, TabsProvider } from "@/components/ui/animated-tabs";
import { buscarCaixaEmpresa, buscarContasAReceber, buscarMovimentosHolding, buscarOpcoesFinanceiroShare, buscarRateiosMovimentoHolding, darBaixaContaAReceber, type RateioCaixaHolding } from "@/lib/financeiro-share-api";

const CLASSE_ABA_HOLDING = "inline-flex min-h-[30px] items-center rounded-[5px] px-3 text-[11.5px] font-semibold text-[color:var(--app-muted)] hover:text-[color:var(--app-text)] data-[active=true]:text-[color:var(--app-text)]";
type VisaoHolding = "extrato" | "solicitacoes";
const FORMATADOR_MES = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });
const FORMATADOR_NOME_MES = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const DATA_HOJE = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
type AcaoMovimento = { modo: "editar" | "baixa"; linha: LinhaCaixaHolding };
const rotuloMes = (mes: string) => FORMATADOR_MES.format(new Date(`${mes}-01T00:00:00Z`));
const FORMATADOR_MES_COMPLETO = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const rotuloMesCompleto = (mes: string) => {
  const texto = FORMATADOR_MES_COMPLETO.format(new Date(`${mes}-01T00:00:00Z`)).replace(" de ", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

function BaixaVinculada({ linha, aoFechar, aoSalvar }: { linha: LinhaCaixaHolding; aoFechar: () => void; aoSalvar: () => Promise<void> }) {
  const { movimento } = linha;
  const consulta = useQuery({
    queryKey: ["caixa-holding", "recebivel", movimento.id],
    queryFn: async () => {
      const [contas, opcoes] = await Promise.all([
        buscarContasAReceber({ movimentoHoldingId: movimento.id }),
        buscarOpcoesFinanceiroShare(),
      ]);
      const recebivel = contas.find((conta) => conta.lancamentoId === movimento.receita_share_lancamento_id);
      if (!recebivel) throw new Error("Recebimento vinculado indisponível.");
      return { recebivel, contasBancarias: opcoes.contas_bancarias };
    },
    staleTime: 0,
  });

  if (consulta.data) {
    const { recebivel, contasBancarias } = consulta.data;
    return (
      <ModalContaAReceber conta={recebivel} aberto onFechar={aoFechar} contasBancarias={contasBancarias}
        onConfirmar={async (dados) => {
          await darBaixaContaAReceber(recebivel.id, dados);
          await aoSalvar();
          toast.success("Pagamento da holding e recebimento da Share conciliados.");
        }}
      />
    );
  }
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) aoFechar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Recebimento vinculado</DialogTitle>
          <DialogDescription>{consulta.isError ? "Não foi possível abrir a conta a receber vinculada a este movimento." : "Carregando a conta a receber vinculada…"}</DialogDescription>
        </DialogHeader>
        {consulta.isError && <Button variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button>}
      </DialogContent>
    </Dialog>
  );
}

export default function CaixaHolding({ somenteEspelhoBanco = false }: { somenteEspelhoBanco?: boolean } = {}) {
  const client = useQueryClient();
  const [visaoHolding, setVisaoHolding] = useState<VisaoHolding>("extrato");
  const movimentos = useQuery({
    queryKey: ["caixa-holding", "movimentos", somenteEspelhoBanco ? "cotista" : "share"],
    queryFn: () => buscarMovimentosHolding({ historico: true, ...(somenteEspelhoBanco ? {} : { escopo: "share" as const }) }),
  });
  const legados = useQuery({
    queryKey: ["caixa-holding", "legados", somenteEspelhoBanco ? "cotista" : "share"],
    queryFn: () => buscarCaixaEmpresa({ caixa: "HOLDING", ...(somenteEspelhoBanco ? {} : { escopo: "share" }) }),
  });
  const hoje = DATA_HOJE.format();
  const linhas = useMemo(() => montarExtratoHolding(movimentos.data ?? [], legados.data ?? [], hoje), [movimentos.data, legados.data, hoje]);
  const saidasDoBanco = useMemo(() => linhas.filter((linha) => !linha.entrada && !linha.legado && linha.valorBancoCentavos > 0), [linhas]);
  const consultasRateios = useQueries({
    queries: saidasDoBanco.map((linha) => ({
      queryKey: ["caixa-holding", "rateios", linha.movimento.id],
      queryFn: () => buscarRateiosMovimentoHolding(linha.movimento.id),
    })),
  });
  const rateiosPorMovimento = useMemo(() => {
    const mapa = new Map<string, RateioCaixaHolding[]>();
    saidasDoBanco.forEach((linha, indice) => {
      const dados = consultasRateios[indice]?.data;
      if (dados) mapa.set(linha.movimento.id, dados);
    });
    return mapa;
  }, [saidasDoBanco, consultasRateios]);
  const rateiosCarregando = consultasRateios.some((consulta) => consulta.isPending);

  const [filtro, setFiltro] = useState<FiltroCaixaHolding>(() => somenteEspelhoBanco ? "banco" : "todos");
  const [filtroFluxo, setFiltroFluxo] = useState<FiltroFluxoHolding>("todos");
  const [modoData, setModoData] = useState<ModoData>("emissao");
  const [mesesSelecionados, setMesesSelecionados] = useState<string[]>(() => [DATA_HOJE.format().slice(0, 7)]);
  const [anoMeses, setAnoMeses] = useState(() => Number(DATA_HOJE.format().slice(0, 4)));
  const [seletorMesAberto, setSeletorMesAberto] = useState(false);
  const [filtrarPorMes, setFiltrarPorMes] = useState(true);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<OrdenacaoCaixaHolding>({ chave: "data", crescente: false });
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState<number | "todos">("todos");
  const [novo, setNovo] = useState(false);
  const [acao, setAcao] = useState<AcaoMovimento | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [filaBaixa, setFilaBaixa] = useState<LinhaCaixaHolding[]>([]);

  const totais = useMemo(() => movimentos.data ? resumirCaixaHolding(linhas) : null, [linhas, movimentos.data]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    const selecionadas = linhas.filter((linha) => {
      if (!correspondeAoFiltroHolding(linha, filtro, filtroFluxo)) return false;
      if (filtro !== "pendentes" && filtrarPorMes && !datasDoMovimento(linha, modoData).some((data) => mesesSelecionados.includes(data.slice(0, 7)))) return false;
      const m = linha.movimento;
      return !termo || [m.descricao, m.categoria_nome, m.fornecedor_nome, m.holding_nome, m.socio_nome, documentoDoMovimento(linha), contaDoMovimento(linha)]
        .some((valor) => valor?.toLocaleLowerCase("pt-BR").includes(termo));
    });
    return selecionadas.sort((a, b) => {
      const valorOrdenacao = (linha: LinhaCaixaHolding, chave: ChaveColunaCaixaHolding) => {
        const movimento = linha.movimento;
        switch (chave) {
          case "data": return dataDoMovimento(linha, modoData);
          case "socio": return clienteDoMovimento(linha);
          case "periodicidade": return movimento.periodicidade || "";
          case "documento": return documentoDoMovimento(linha);
          case "descricao": return movimento.descricao || "";
          case "categoria": return movimento.categoria_nome || "";
          case "fluxo": return movimento.fluxo || "";
          case "favorecido": return movimento.fornecedor_nome || movimento.holding_nome || movimento.socio_nome || "";
          case "contaBancaria": return contaDoMovimento(linha);
          case "situacao": return linha.situacao;
          case "valor": return movimento.valor_centavos;
        }
      };
      const valorA = valorOrdenacao(a, ordem.chave);
      const valorB = valorOrdenacao(b, ordem.chave);
      const comparacao = typeof valorA === "number" && typeof valorB === "number"
        ? valorA - valorB
        : String(valorA).localeCompare(String(valorB), "pt-BR", { numeric: true, sensitivity: "base" });
      return ordem.crescente ? comparacao : -comparacao;
    });
  }, [busca, filtro, filtroFluxo, filtrarPorMes, linhas, mesesSelecionados, modoData, ordem]);

  const tamanhoPagina = porPagina === "todos" ? Math.max(visiveis.length, 1) : porPagina;
  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / tamanhoPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const selecionadas = visiveis.slice((paginaAtual - 1) * tamanhoPagina, paginaAtual * tamanhoPagina);
  const marcadosVisiveis = visiveis.filter((linha) => marcados.includes(linha.movimento.id) && !linha.efetivado && !linha.cancelado && !linha.legado);
  const carregando = movimentos.isPending || legados.isPending;

  async function atualizar() {
    await client.invalidateQueries({ queryKey: ["caixa-holding"] });
  }

  function exportarPdf() {
    void exportarExtratoHolding(visiveis, modoData, filtrarPorMes && filtro !== "pendentes" ? mesesSelecionados.map(rotuloMes).join(", ") || "Nenhum mês" : "Todos os meses")
      .catch(() => toast.error("Não foi possível exportar o extrato."));
  }

  async function concluir() {
    if (acao?.modo === "baixa") {
      setMarcados((atuais) => atuais.filter((id) => id !== acao.linha.movimento.id));
    }
    const [proximo, ...restante] = filaBaixa;
    setFilaBaixa(restante);
    setAcao(proximo ? { linha: proximo, modo: "baixa" } : null);
    setNovo(false);
    await atualizar();
  }

  function fecharAcao() {
    setFilaBaixa([]);
    setAcao(null);
  }

  function iniciarBaixa(linhasParaBaixa: LinhaCaixaHolding[]) {
    const [primeira, ...restantes] = linhasParaBaixa;
    if (!primeira) return;
    setFilaBaixa(restantes);
    setAcao({ linha: primeira, modo: "baixa" });
  }

  function filtrar(visao: FiltroCaixaHolding) {
    setFiltro(visao);
    if (visao === "pendentes") setFiltroFluxo("todos");
    setPagina(1);
  }

  function abrirExtratoComFiltro(visao: FiltroCaixaHolding) {
    setVisaoHolding("extrato");
    filtrar(visao);
  }

  function ordenar(chave: ChaveColunaCaixaHolding) {
    setOrdem((atual) => ({
      chave,
      crescente: atual.chave === chave ? !atual.crescente : chave !== "data" && chave !== "valor",
    }));
    setPagina(1);
  }

  const visaoBanco = filtro === "banco" || filtro === "banco-entradas" || filtro === "despesas";
  const mesesDoAno = Array.from({ length: 12 }, (_, indice) => `${anoMeses}-${String(indice + 1).padStart(2, "0")}`);
  function alternarMes(mesSelecionado: string) {
    setMesesSelecionados((atuais) => atuais.includes(mesSelecionado)
      ? atuais.filter((item) => item !== mesSelecionado)
      : [...atuais, mesSelecionado].sort());
    setFiltrarPorMes(true);
    setPagina(1);
  }

  function mudarMes(delta: number) {
    const base = filtrarPorMes && mesesSelecionados.length ? mesesSelecionados[mesesSelecionados.length - 1] : DATA_HOJE.format().slice(0, 7);
    const data = new Date(`${base}-01T12:00:00Z`);
    data.setUTCMonth(data.getUTCMonth() + delta);
    const proximo = `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
    setMesesSelecionados([proximo]);
    setAnoMeses(data.getUTCFullYear());
    setFiltrarPorMes(true);
    setPagina(1);
  }

  const mesAtual = DATA_HOJE.format().slice(0, 7);
  const rotuloBotaoPeriodo = !filtrarPorMes ? "Todas as datas" : mesesSelecionados.length === 1 && mesesSelecionados[0] === mesAtual ? "Mês Atual" : "Período";
  const rotuloNavegacao = !filtrarPorMes ? "Todos os meses" : mesesSelecionados.length === 1 ? rotuloMesCompleto(mesesSelecionados[0]) : `${mesesSelecionados.length} meses`;
  const filtrosAtivos = (visaoBanco && filtro !== "banco" ? 1 : 0) + (filtro !== "pendentes" && filtroFluxo !== "todos" ? 1 : 0);

  const toolbarInicio = (
    <>
      <label className="erp-busca-inline">
        <span className="erp-sr-only">Buscar lançamento</span>
        <Search size={14} aria-hidden="true" />
        <input type="search" placeholder="Buscar lançamentos..." value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} />
        {busca && (
          <button type="button" className="erp-busca-limpar" aria-label="Limpar busca" onClick={() => { setBusca(""); setPagina(1); }}>
            <X size={12} />
          </button>
        )}
      </label>
      <div className="erp-periodo">
        <Popover open={seletorMesAberto} onOpenChange={setSeletorMesAberto}>
          <PopoverTrigger asChild>
            <button type="button" className="erp-btn erp-btn-periodo" aria-label="Selecionar meses">
              {rotuloBotaoPeriodo}<ChevronDown size={12} aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-3">
            <div className="mb-3 flex items-center justify-between">
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="Ano anterior" onClick={() => setAnoMeses((ano) => ano - 1)}>
                <ChevronLeft size={15} aria-hidden="true" />
              </Button>
              <strong className="text-sm">{anoMeses}</strong>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="Próximo ano" onClick={() => setAnoMeses((ano) => ano + 1)}>
                <ChevronRight size={15} aria-hidden="true" />
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {mesesDoAno.map((mesItem) => (
                <button key={mesItem} type="button" aria-pressed={mesesSelecionados.includes(mesItem)}
                  onClick={() => alternarMes(mesItem)}
                  className={`rounded-md px-2 py-2 text-xs capitalize hover:bg-accent ${mesesSelecionados.includes(mesItem) && filtrarPorMes ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}`}>
                  {FORMATADOR_NOME_MES.format(new Date(`${mesItem}-01T00:00:00Z`)).replace(".", "")}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs"
                onClick={() => { setFiltrarPorMes(false); setPagina(1); setSeletorMesAberto(false); }}>Todos os meses</Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs"
                onClick={() => { setMesesSelecionados([mesAtual]); setAnoMeses(Number(mesAtual.slice(0, 4))); setFiltrarPorMes(true); setPagina(1); setSeletorMesAberto(false); }}>Mês atual</Button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Selecione um ou mais meses.</p>
          </PopoverContent>
        </Popover>
        <div className="erp-navegacao-mes">
          <button type="button" className="erp-btn erp-btn-icone" aria-label="Mês anterior" onClick={() => mudarMes(-1)}><ChevronLeft size={15} /></button>
          <span className="erp-rotulo-periodo">{rotuloNavegacao}</span>
          <button type="button" className="erp-btn erp-btn-icone" aria-label="Próximo mês" onClick={() => mudarMes(1)}><ChevronRight size={15} /></button>
        </div>
      </div>
    </>
  );

  const painelFiltros = (
    <>
      {visaoBanco && (
        <label>
          <select aria-label="Filtrar movimentações do Banco"
            value={filtro === "banco-entradas" ? "banco-entradas" : filtro === "despesas" ? "despesas" : "banco"}
            onChange={(event) => filtrar(event.target.value as FiltroCaixaHolding)}>
            <option value="banco">Todos (Aportes e Saídas)</option>
            <option value="banco-entradas">Somente Aportes/Entradas</option>
            <option value="despesas">Somente Saídas</option>
          </select>
        </label>
      )}
      {filtro !== "pendentes" && <label>
        <select aria-label="Filtrar por fluxo" value={filtroFluxo} onChange={(e) => { setFiltroFluxo(e.target.value as FiltroFluxoHolding); setPagina(1); }}>
          <option value="todos">Todos os fluxos</option>
          <option value="entradas">Somente entradas</option>
          <option value="saidas">Somente saídas</option>
        </select>
      </label>}
      <label>
        <select aria-label="Ordenar extrato" value={ordem.chave} onChange={(e) => ordenar(e.target.value as ChaveColunaCaixaHolding)}>
          <option value="data">Ordenar por: Data</option><option value="socio">Ordenar por: Sócio</option><option value="periodicidade">Ordenar por: Periodicidade</option>
          <option value={"documento\">Ordenar por: Documento</option>option value=\"descricao"}>Ordenar por: Descrição</option>
          <option value="categoria">Ordenar por: Categoria</option><option value="fluxo">Ordenar por: Fluxo</option><option value="favorecido">Ordenar por: Favorecido / fornecedor</option>
          <option value="contaBancaria">Ordenar por: Origem do pagamento</option><option value="situacao">Ordenar por: Situação</option><option value="valor">Ordenar por: Valor</option>
        </select>
      </label>
    </>
  );

  return (
    <section aria-label={somenteEspelhoBanco ? "Banco da holding" : "Caixa Holding"} className={`min-w-0 space-y-3 ${somenteEspelhoBanco ? "pb-3" : "pb-24"}`}>
      <header className="space-y-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {somenteEspelhoBanco ? (
            <>
              <div>
                <h2 className="text-sm font-bold">Banco · Aportes e Saídas da Conta Holding</h2>
              </div>
              <Button type="button" variant="outline" onClick={() => void atualizar()} disabled={carregando}>
                <RefreshCw size={14} className={carregando ? "animate-spin" : ""} aria-hidden="true" /> Atualizar
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={() => setNovo(true)}><Plus size={16} aria-hidden="true" />Novo movimento</Button>
              </div>
              <CaixaHoldingResumo totais={totais} aoFiltrar={(visao) => { setBusca(""); abrirExtratoComFiltro(visao); }} />
            </>
          )}
        </div>
      </header>

      {somenteEspelhoBanco && <CaixaHoldingResumo totais={totais} linhas={linhas} somenteLeitura />}

      {!somenteEspelhoBanco && <nav aria-label="Visões do Caixa Holding" className="flex flex-wrap gap-1 rounded-[7px] border border-[color:var(--app-line)] bg-[color:var(--app-soft)] p-1">
        <TabsProvider defaultValue="extrato" value={visaoHolding} onValueChange={(valor) => setVisaoHolding(valor as VisaoHolding)}>
          <TabsBtn value="extrato" className={CLASSE_ABA_HOLDING}>Extrato da holding</TabsBtn>
          <TabsBtn value="solicitacoes" className={CLASSE_ABA_HOLDING}>SOLICITAÇÕES DE PAGAMENTO</TabsBtn>
        </TabsProvider>
      </nav>}

      {!somenteEspelhoBanco && visaoHolding === "solicitacoes" && <AbaSolicitacoesPagamento modo="holding" />}
      {(somenteEspelhoBanco || visaoHolding === "extrato") && <section aria-label={somenteEspelhoBanco ? "Movimentos bancários da holding" : "Extrato da holding"} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {!somenteEspelhoBanco && marcadosVisiveis.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 sm:px-4">
            <Button variant="outline" size="sm" onClick={() => iniciarBaixa(marcadosVisiveis)}>
              Baixar selecionados ({marcadosVisiveis.length})
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMarcados([])}>Limpar seleção</Button>
          </div>
        )}

        {visaoBanco && !movimentos.isError && !legados.isError && (
          <ResumoSociosHolding linhas={linhas} rateiosPorMovimento={rateiosPorMovimento} carregando={carregando || rateiosCarregando}
            modoData={modoData} hoje={hoje} filtrarPorMes={filtrarPorMes} mesesSelecionados={mesesSelecionados} />
        )}

        {(movimentos.isError || legados.isError) && (
          <div role="alert" className="border-t border-border px-4 py-3 text-sm text-destructive">
            {movimentos.isError ? "Não foi possível carregar os movimentos da holding." : "Os lançamentos antigos estão temporariamente indisponíveis."}
            <button type="button" className="ml-2 font-medium underline" onClick={() => void atualizar()}>Tentar novamente</button>
          </div>
        )}
        {carregando && !linhas.length ? <p role="status" className="p-8 text-center text-sm text-muted-foreground">Carregando extrato…</p>
          : !movimentos.isError && !legados.isError ? <CaixaHoldingExtrato somenteLeitura={somenteEspelhoBanco} linhas={selecionadas} modoData={modoData} marcados={marcados}
              ordenacao={ordem} filtroFluxo={filtroFluxo} mostrarFiltroFluxo={filtro !== "pendentes"} toolbarInicio={toolbarInicio} painelFiltros={painelFiltros} filtrosAtivos={filtrosAtivos} aoOrdenar={ordenar}
              aoMudarModoData={(modo) => { setModoData(modo); setPagina(1); }}
              aoMudarFiltroFluxo={(proximo) => { setFiltroFluxo(proximo); setPagina(1); }}
              quantidadeTotal={visiveis.length}
              totalCentavos={visiveis.reduce((total, linha) => total + linha.movimento.valor_centavos, 0)}
              aoMarcar={(id, marcado) => setMarcados((atuais) => marcado ? [...atuais, id] : atuais.filter((item) => item !== id))}
              aoEditar={(linha) => setAcao({ linha, modo: "editar" })} aoBaixar={(linha) => iniciarBaixa([linha])} aoExportarPdf={exportarPdf} />
            : null}

        {!carregando && <nav aria-label="Páginas do extrato" className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3 text-xs sm:px-4">
          <span className="text-muted-foreground">{visiveis.length ? `Exibindo ${(paginaAtual - 1) * tamanhoPagina + 1} a ${Math.min(paginaAtual * tamanhoPagina, visiveis.length)} de ${visiveis.length} movimentos` : "0 movimentos"}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Página {paginaAtual} de {totalPaginas}</span>
            <Button variant="outline" size="sm" disabled={paginaAtual === 1} onClick={() => setPagina(1)}>Primeira</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === 1} onClick={() => setPagina(paginaAtual - 1)}>Anterior</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(paginaAtual + 1)}>Próxima</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(totalPaginas)}>Última</Button>
            <label className="flex items-center gap-1 text-muted-foreground"><span>Por página</span>
              <select aria-label="Movimentos por página" className="h-8 rounded-md border border-input bg-background px-2 text-foreground" value={porPagina} onChange={(e) => { setPorPagina(e.target.value === "todos" ? "todos" : Number(e.target.value)); setPagina(1); }}>
                <option value="todos">Todos</option>
                {[10, 25, 50, 100].map((quantidade) => <option key={quantidade} value={quantidade}>{quantidade}</option>)}
              </select>
            </label>
          </div>
        </nav>}
      </section>}

      {!somenteEspelhoBanco && novo && <NovoMovimentoHoldingDialog aberto aoFechar={() => setNovo(false)} aoSalvar={concluir} />}
      {!somenteEspelhoBanco && acao && (acao.modo === "baixa" && acao.linha.movimento.receita_share_lancamento_id
        ? <BaixaVinculada key={acao.linha.movimento.id} linha={acao.linha} aoFechar={fecharAcao} aoSalvar={concluir} />
        : <ModalMovimentoHolding key={acao.linha.movimento.id} movimento={acao.linha.movimento} legado={acao.linha.legado}
            modo={acao.modo} caixaOrigem="HOLDING" aoFechar={fecharAcao} aoSalvar={concluir} />)}
      {!somenteEspelhoBanco && <CaixaHoldingDock filtro={filtro} aoFiltrar={abrirExtratoComFiltro} />}
    </section>
  );
}
