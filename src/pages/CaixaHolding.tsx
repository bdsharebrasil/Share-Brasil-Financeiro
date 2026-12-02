import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, FileDown, Plus, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { CaixaHoldingExtrato } from "@/components/caixa-holding/CaixaHoldingExtrato";
import { CaixaHoldingDock, CaixaHoldingResumo } from "@/components/caixa-holding/CaixaHoldingResumo";
import { ModalMovimentoHolding } from "@/components/caixa-holding/ModalMovimentoHolding";
import { NovoMovimentoHoldingDialog } from "@/components/caixa-holding/NovoMovimentoHoldingDialog";
import { correspondeAoDock, dataDoMovimento, montarExtratoHolding, resumirCaixaHolding, ROTULO_DATA, type FiltroCaixaHolding, type LinhaCaixaHolding, type ModoData } from "@/components/caixa-holding/movimentos";
import { exportarExtratoHolding } from "@/components/caixa-holding/relatorio";
import { ModalContaAReceber } from "@/components/financeiro-share/ModalContaAReceber";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { buscarCaixaEmpresa, buscarContasAReceber, buscarMovimentosHolding, buscarOpcoesFinanceiroShare, darBaixaContaAReceber } from "@/lib/financeiro-share-api";

const SELECT_CLASS = "h-10 min-w-0 rounded-md border border-input bg-background px-2.5 text-sm";
const FORMATADOR_MES = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });
const DATA_HOJE = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
type Ordenacao = "data-desc" | "data-asc" | "valor" | "categoria" | "situacao";
type AcaoMovimento = { modo: "editar" | "baixa"; linha: LinhaCaixaHolding };
const rotuloMes = (mes: string) => FORMATADOR_MES.format(new Date(`${mes}-01T00:00:00Z`));

function deslocarMes(mes: string, delta: number) {
  const base = /^\d{4}-\d{2}$/.test(mes) ? mes : DATA_HOJE.format().slice(0, 7);
  const data = new Date(`${base}-01T12:00:00`);
  data.setMonth(data.getMonth() + delta);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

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
  const [holding, setHolding] = useState("");
  const [modoData, setModoData] = useState<ModoData>("vencimento");
  const [mes, setMes] = useState(() => DATA_HOJE.format().slice(0, 7));
  const [filtrarPorMes, setFiltrarPorMes] = useState(true);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordenacao>("data-desc");
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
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
      if (filtro !== "pendentes" && filtrarPorMes && mes && !dataDoMovimento(linha, modoData).startsWith(mes)) return false;
      const m = linha.movimento;
      return !termo || [m.descricao, m.categoria_nome, m.fornecedor_nome, m.holding_nome, m.socio_nome, m.aeronave, m.numero_doc, m.numero_nf, m.numero_recibo]
        .some((valor) => valor?.toLocaleLowerCase("pt-BR").includes(termo));
    });
    return selecionadas.sort((a, b) => {
      if (ordem === "valor") return b.movimento.valor_centavos - a.movimento.valor_centavos;
      if (ordem === "categoria") return (a.movimento.categoria_nome || "").localeCompare(b.movimento.categoria_nome || "", "pt-BR");
      if (ordem === "situacao") return a.situacao.localeCompare(b.situacao, "pt-BR");
      const dataA = dataDoMovimento(a, modoData);
      const dataB = dataDoMovimento(b, modoData);
      if (!dataA || !dataB) return Number(!dataA) - Number(!dataB);
      return ordem === "data-asc" ? dataA.localeCompare(dataB) : dataB.localeCompare(dataA);
    });
  }, [busca, filtro, filtrarPorMes, linhasDaHolding, mes, modoData, ordem]);

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / porPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const selecionadas = visiveis.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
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

  const visaoBanco = filtro === "banco" || filtro === "banco-entradas" || filtro === "despesas";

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
          <Button type="button" onClick={() => setNovo(true)}><Plus size={16} aria-hidden="true" />Novo movimento</Button>
          <CaixaHoldingResumo totais={totais} aoFiltrar={(visao) => { setBusca(""); filtrar(visao); }} />
        </div>
      </header>

      <section aria-label="Extrato da holding" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 sm:p-4">
          <div>
            <h2 className="text-sm font-semibold">Extrato da holding</h2>
            <p className="text-xs text-muted-foreground">{visiveis.length} {visiveis.length === 1 ? "movimento" : "movimentos"}</p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={!visiveis.length || carregando}
            onClick={() => void exportarExtratoHolding(visiveis, modoData, filtrarPorMes && filtro !== "pendentes" && mes ? rotuloMes(mes) : "Todos os meses").catch(() => toast.error("Não foi possível exportar o extrato."))}>
            <FileDown size={15} aria-hidden="true" />Exportar PDF
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 border-b border-border px-3 py-3 sm:flex sm:flex-wrap sm:px-4">
          <label className="relative col-span-2 sm:min-w-48 sm:flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-3 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Buscar movimento" placeholder="Buscar no extrato" className="h-10 pl-9" value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} />
          </label>
          <select aria-label="Data de referência" className={SELECT_CLASS} value={modoData} onChange={(e) => { setModoData(e.target.value as ModoData); setMes(""); setPagina(1); }}>
            {Object.entries(ROTULO_DATA).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <div className="col-span-2 flex flex-wrap items-center gap-1 sm:col-span-1">
            <div className="flex h-10 items-center rounded-md border border-input bg-background">
              <button type="button" aria-label="Mês anterior" onClick={() => { setFiltrarPorMes(true); setMes((atual) => deslocarMes(atual, -1)); setPagina(1); }} className="rounded-l-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <input aria-label="Filtrar por mês" type="month" className="w-36 bg-transparent px-1 text-xs font-semibold text-foreground outline-none" value={mes} onChange={(event) => { setMes(event.target.value); setFiltrarPorMes(true); setPagina(1); }} />
              <button type="button" aria-label="Próximo mês" onClick={() => { setFiltrarPorMes(true); setMes((atual) => deslocarMes(atual, 1)); setPagina(1); }} className="rounded-r-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
            <Button type="button" variant={filtrarPorMes ? "default" : "outline"} size="sm" className="h-10" onClick={() => { setFiltrarPorMes((atual) => !atual); setPagina(1); }}>
              {filtrarPorMes ? "Mês ativo" : "Todos os meses"}
            </Button>
          </div>
          {visaoBanco && (
            <select aria-label="Filtrar movimentações do Banco" className={SELECT_CLASS}
              value={filtro === "banco-entradas" ? "banco-entradas" : filtro === "despesas" ? "despesas" : "banco"}
              onChange={(event) => filtrar(event.target.value as FiltroCaixaHolding)}>
              <option value="banco">Todos (Aportes e Saídas)</option>
              <option value="banco-entradas">Somente Aportes/Entradas</option>
              <option value="despesas">Somente Saídas</option>
            </select>
          )}
          <select aria-label="Ordenar extrato" className={`${SELECT_CLASS} col-span-2 sm:col-span-1`} value={ordem} onChange={(e) => { setOrdem(e.target.value as Ordenacao); setPagina(1); }}>
            <option value="data-desc">Data mais recente</option><option value="data-asc">Data mais antiga</option><option value="valor">Maior valor</option><option value="categoria">Categoria</option><option value="situacao">Situação</option>
          </select>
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
          : selecionadas.length > 0 ? <CaixaHoldingExtrato linhas={selecionadas} modoData={modoData} marcados={marcados}
              aoMarcar={(id, marcado) => setMarcados((atuais) => marcado ? [...atuais, id] : atuais.filter((item) => item !== id))}
              aoEditar={(linha) => setAcao({ linha, modo: "editar" })} aoBaixar={(linha) => iniciarBaixa([linha])} />
            : !movimentos.isError && !legados.isError && <p className="border-t border-border px-4 py-10 text-center text-sm text-muted-foreground">Nenhum movimento encontrado para os filtros selecionados.</p>}

        {!carregando && <nav aria-label="Páginas do extrato" className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3 text-xs sm:px-4">
          <span className="text-muted-foreground">{visiveis.length ? `Exibindo ${(paginaAtual - 1) * porPagina + 1} a ${Math.min(paginaAtual * porPagina, visiveis.length)} de ${visiveis.length} movimentos` : "0 movimentos"}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Página {paginaAtual} de {totalPaginas}</span>
            <Button variant="outline" size="sm" disabled={paginaAtual === 1} onClick={() => setPagina(1)}>Primeira</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === 1} onClick={() => setPagina(paginaAtual - 1)}>Anterior</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(paginaAtual + 1)}>Próxima</Button>
            <Button variant="outline" size="sm" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(totalPaginas)}>Última</Button>
            <label className="flex items-center gap-1 text-muted-foreground"><span>Por página</span>
              <select aria-label="Movimentos por página" className="h-8 rounded-md border border-input bg-background px-2 text-foreground" value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(1); }}>
                {[10, 25, 50, 100].map((quantidade) => <option key={quantidade} value={quantidade}>{quantidade}</option>)}
              </select>
            </label>
          </div>
        </nav>}
      </section>

      {novo && <NovoMovimentoHoldingDialog aberto aoFechar={() => setNovo(false)} aoSalvar={concluir} />}
      {acao && (acao.modo === "baixa" && acao.linha.movimento.receita_share_lancamento_id
        ? <BaixaVinculada key={acao.linha.movimento.id} linha={acao.linha} aoFechar={fecharAcao} aoSalvar={concluir} />
        : <ModalMovimentoHolding key={acao.linha.movimento.id} movimento={acao.linha.movimento} legado={acao.linha.legado}
            modo={acao.modo} aoFechar={fecharAcao} aoSalvar={concluir} />)}
      <CaixaHoldingDock filtro={filtro} aoFiltrar={filtrar} />
    </section>
  );
}
