import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, FileDown, Plus, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { CaixaHoldingExtrato, type ChaveColunaCaixaHolding, type OrdenacaoCaixaHolding } from "@/components/caixa-holding/CaixaHoldingExtrato";
import { CaixaHoldingDock, CaixaHoldingResumo } from "@/components/caixa-holding/CaixaHoldingResumo";
import { ModalMovimentoHolding } from "@/components/caixa-holding/ModalMovimentoHolding";
import { NovoMovimentoHoldingDialog } from "@/components/caixa-holding/NovoMovimentoHoldingDialog";
import { contaDoMovimento, documentoDoMovimento, correspondeAoDock, correspondeAoFluxo, dataDoMovimento, datasDoMovimento, montarExtratoHolding, resumirCaixaHolding, type FiltroCaixaHolding, type FiltroFluxoHolding, type LinhaCaixaHolding, type ModoData } from "@/components/caixa-holding/movimentos";
import { exportarExtratoHolding } from "@/components/caixa-holding/relatorio";
import { AbaSolicitacoesPagamento } from "@/components/financeiro-share/AbaSolicitacoesPagamento";
import { ModalContaAReceber } from "@/components/financeiro-share/ModalContaAReceber";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TabsBtn, TabsProvider } from "@/components/ui/animated-tabs";
import { buscarCaixaEmpresa, buscarContasAReceber, buscarMovimentosHolding, buscarOpcoesFinanceiroShare, darBaixaContaAReceber } from "@/lib/financeiro-share-api";

const SELECT_CLASS = "h-10 min-w-0 rounded-md border border-input bg-background px-2.5 text-sm";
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

export default function CaixaHolding({ aoVoltar }: { aoVoltar?: () => void }) {
  const client = useQueryClient();
  const [visaoHolding, setVisaoHolding] = useState<VisaoHolding>("extrato");
  const movimentos = useQuery({
    queryKey: ["caixa-holding", "movimentos"],
    queryFn: () => buscarMovimentosHolding({ historico: true }),
  });
  const legados = useQuery({
    queryKey: ["caixa-holding", "legados"],
    queryFn: () => buscarCaixaEmpresa({ caixa: "HOLDING" }),
  });
  const hoje = DATA_HOJE.format();
  const linhas = useMemo(() => montarExtratoHolding(movimentos.data ?? [], legados.data ?? [], hoje), [movimentos.data, legados.data, hoje]);

  const [filtro, setFiltro] = useState<FiltroCaixaHolding>("todos");
  const [filtroFluxo, setFiltroFluxo] = useState<FiltroFluxoHolding>("todos");
  const [holding, setHolding] = useState("");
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

  const holdings = useMemo(() => [...new Map(linhas.flatMap(({ movimento }) => movimento.holding_id
    ? [[movimento.holding_id, movimento.holding_nome || "Holding"] as const] : [])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR")), [linhas]);
  const linhasDaHolding = useMemo(() => holding ? linhas.filter(({ movimento }) => movimento.holding_id === holding) : linhas, [linhas, holding]);
  const totais = useMemo(() => movimentos.data ? resumirCaixaHolding(linhasDaHolding) : null, [linhasDaHolding, movimentos.data]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    const selecionadas = linhasDaHolding.filter((linha) => {
      if (!correspondeAoDock(linha, filtro)) return false;
      if (!correspondeAoFluxo(linha, filtroFluxo)) return false;
      if (filtro !== "pendentes" && filtrarPorMes && !datasDoMovimento(linha, modoData).some((data) => mesesSelecionados.includes(data.slice(0, 7)))) return false;
      const m = linha.movimento;
      return !termo || [m.descricao, m.categoria_nome, m.fornecedor_nome, m.holding_nome, m.socio_nome, m.aeronave, documentoDoMovimento(linha), contaDoMovimento(linha)]
        .some((valor) => valor?.toLocaleLowerCase("pt-BR").includes(termo));
    });
    return selecionadas.sort((a, b) => {
      const valorOrdenacao = (linha: LinhaCaixaHolding, chave: ChaveColunaCaixaHolding) => {
        const movimento = linha.movimento;
        switch (chave) {
          case "data": return dataDoMovimento(linha, modoData);
          case "socio": return movimento.socio_nome || "";
          case "periodicidade": return movimento.periodicidade || "";
          case "documento": return documentoDoMovimento(linha);
          case "aeronave": return movimento.aeronave || "";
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
  }, [busca, filtro, filtroFluxo, filtrarPorMes, linhasDaHolding, mesesSelecionados, modoData, ordem]);

  const tamanhoPagina = porPagina === "todos" ? Math.max(visiveis.length, 1) : porPagina;
  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / tamanhoPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const selecionadas = visiveis.slice((paginaAtual - 1) * tamanhoPagina, paginaAtual * tamanhoPagina);
  const marcadosVisiveis = visiveis.filter((linha) => marcados.includes(linha.movimento.id) && !linha.efetivado && !linha.cancelado && !linha.legado);
  const carregando = movimentos.isPending || legados.isPending;
  const atualizando = movimentos.isFetching || legados.isFetching;

  async function atualizar() {
    await client.invalidateQueries({ queryKey: ["caixa-holding"] });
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
    setPagina(1);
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
  const filtrosAtivos = (visaoBanco && filtro !== "banco" ? 1 : 0) + (filtroFluxo !== "todos" ? 1 : 0);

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
      <label>
        <select aria-label="Filtrar por fluxo" value={filtroFluxo} onChange={(e) => { setFiltroFluxo(e.target.value as FiltroFluxoHolding); setPagina(1); }}>
          <option value="todos">Todos os fluxos</option>
          <option value="entradas">Somente entradas</option>
          <option value="saidas">Somente saídas</option>
        </select>
      </label>
      <label>
        <select aria-label="Ordenar extrato" value={ordem.chave} onChange={(e) => ordenar(e.target.value as ChaveColunaCaixaHolding)}>
          <option value="data">Ordenar por: Data</option><option value="socio">Ordenar por: Sócio</option><option value="periodicidade">Ordenar por: Periodicidade</option>
          <option value="documento">Ordenar por: Documento</option><option value="aeronave">Ordenar por: Aeronave</option><option value="descricao">Ordenar por: Descrição</option>
          <option value="categoria">Ordenar por: Categoria</option><option value="fluxo">Ordenar por: Fluxo</option><option value="favorecido">Ordenar por: Favorecido / fornecedor</option>
          <option value="contaBancaria">Ordenar por: Origem do pagamento</option><option value="situacao">Ordenar por: Situação</option><option value="valor">Ordenar por: Valor</option>
        </select>
      </label>
    </>
  );

  return (
    <section aria-label="Caixa Holding" className="min-w-0 space-y-3 pb-24">
      <header className="space-y-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {aoVoltar && <Button variant="ghost" size="icon" aria-label="Voltar ao Financeiro Share" onClick={aoVoltar}><ArrowLeft size={17} aria-hidden="true" /></Button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {holdings.length > 1 && <select aria-label="Selecionar holding" className={SELECT_CLASS} value={holding} onChange={(e) => { setHolding(e.target.value); setPagina(1); }}>
              <option value="">Todas as holdings</option>
              {holdings.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>}
            <Button type="button" variant="outline" size="icon" disabled={atualizando} aria-label="Atualizar extrato" onClick={() => void atualizar()}><RefreshCw size={16} aria-hidden="true" /></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => setNovo(true)}><Plus size={16} aria-hidden="true" />Novo movimento</Button>
          </div>
          <CaixaHoldingResumo totais={totais} aoFiltrar={(visao) => { setBusca(""); filtrar(visao); }} />
        </div>
      </header>

      <nav aria-label="Visões do Caixa Holding" className="flex flex-wrap gap-1 rounded-[7px] border border-[color:var(--app-line)] bg-[color:var(--app-soft)] p-1">
        <TabsProvider defaultValue="extrato" value={visaoHolding} onValueChange={(valor) => setVisaoHolding(valor as VisaoHolding)}>
          <TabsBtn value="extrato" className={CLASSE_ABA_HOLDING}>Extrato da holding</TabsBtn>
          <TabsBtn value="solicitacoes" className={CLASSE_ABA_HOLDING}>SOLICITAÇÕES DE PAGAMENTO</TabsBtn>
        </TabsProvider>
      </nav>

      {visaoHolding === "solicitacoes" && <AbaSolicitacoesPagamento modo="holding" />}
      {visaoHolding === "extrato" && <section aria-label="Extrato da holding" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 sm:p-4">
          <div>
            <h2 className="text-sm font-semibold">Extrato da holding</h2>
            <p className="text-xs text-muted-foreground">{visiveis.length} {visiveis.length === 1 ? "movimento" : "movimentos"}</p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={!visiveis.length || carregando}
            onClick={() => void exportarExtratoHolding(visiveis, modoData, filtrarPorMes && filtro !== "pendentes" ? mesesSelecionados.map(rotuloMes).join(", ") || "Nenhum mês" : "Todos os meses").catch(() => toast.error("Não foi possível exportar o extrato."))}>
            <FileDown size={15} aria-hidden="true" />Exportar PDF
          </Button>
        </div>

        {marcadosVisiveis.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 sm:px-4">
            <Button variant="outline" size="sm" onClick={() => iniciarBaixa(marcadosVisiveis)}>
              Baixar selecionados ({marcadosVisiveis.length})
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMarcados([])}>Limpar seleção</Button>
          </div>
        )}

        {(movimentos.isError || legados.isError) && (
          <div role="alert" className="border-t border-border px-4 py-3 text-sm text-destructive">
            {movimentos.isError ? "Não foi possível carregar os movimentos da holding." : "Os lançamentos antigos estão temporariamente indisponíveis."}
            <button type="button" className="ml-2 font-medium underline" onClick={() => void atualizar()}>Tentar novamente</button>
          </div>
        )}
        {carregando && !linhas.length ? <p role="status" className="p-8 text-center text-sm text-muted-foreground">Carregando extrato…</p>
          : !movimentos.isError && !legados.isError ? <CaixaHoldingExtrato linhas={selecionadas} modoData={modoData} marcados={marcados}
              ordenacao={ordem} filtroFluxo={filtroFluxo} toolbarInicio={toolbarInicio} painelFiltros={painelFiltros} filtrosAtivos={filtrosAtivos} aoOrdenar={ordenar}
              aoMudarModoData={(modo) => { setModoData(modo); setPagina(1); }}
              aoMudarFiltroFluxo={(proximo) => { setFiltroFluxo(proximo); setPagina(1); }}
              quantidadeTotal={visiveis.length}
              totalCentavos={visiveis.reduce((total, linha) => total + linha.movimento.valor_centavos, 0)}
              aoMarcar={(id, marcado) => setMarcados((atuais) => marcado ? [...atuais, id] : atuais.filter((item) => item !== id))}
              aoEditar={(linha) => setAcao({ linha, modo: "editar" })} aoBaixar={(linha) => iniciarBaixa([linha])} />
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

      {novo && <NovoMovimentoHoldingDialog aberto aoFechar={() => setNovo(false)} aoSalvar={concluir} />}
      {acao && (acao.modo === "baixa" && acao.linha.movimento.receita_share_lancamento_id
        ? <BaixaVinculada key={acao.linha.movimento.id} linha={acao.linha} aoFechar={fecharAcao} aoSalvar={concluir} />
        : <ModalMovimentoHolding key={acao.linha.movimento.id} movimento={acao.linha.movimento} legado={acao.linha.legado}
            modo={acao.modo} caixaOrigem="HOLDING" aoFechar={fecharAcao} aoSalvar={concluir} />)}
      <CaixaHoldingDock filtro={filtro} aoFiltrar={filtrar} />
    </section>
  );
}
