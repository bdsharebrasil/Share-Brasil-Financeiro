import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileBarChart,
  FileText,
  Landmark,
  LayoutGrid,
  RefreshCw,
  Settings,
  Users,
  ArrowRight,
} from "lucide-react";
import { IndicadorPagina } from "@/components/dashboard/ComponentesDashboard";
import { Button } from "@/components/ui/button";
import { LancamentosUnificados } from "@/components/financeiro-share/LancamentosUnificados";
import { RelatorioMensalCaixaShare } from "@/components/financeiro-share/RelatorioMensalCaixaShare";
import { AbaSalarios } from "@/components/financeiro-share/AbaSalarios";
import NFSaidaTab from "@/components/financeiro-share/NFSaidaTab";
import { AbaSolicitacoesBaixaPortal } from "@/components/financeiro-share/AbaSolicitacoesBaixaPortal";
import { AbaHolding } from "@/components/financeiro-share/AbaHolding";
import ConfiguracoesGestor from "@/components/dashboard/gestor/ConfiguracoesGestor";
import {
  buscarOpcoesFinanceiroShare,
  buscarSolicitacoesBaixaPortal,
  type ContaBancaria,
  type SolicitacaoBaixaPortal,
} from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";

type AbaFinanceiroShare =
  | "inicio"
  | "caixa-share"
  | "folha-pagamento"
  | "recibos-nf-saida"
  | "baixa-cotista-portal"
  | "caixa-holding"
  | "configuracoes";

type SubAbaCaixaShare =
  | "unificado"
  | "particulares"
  | "relatorio-mensal";

const ABAS_PRINCIPAIS: Array<{
  id: AbaFinanceiroShare;
  rotulo: string;
  descricao: string;
  Icon: typeof Landmark;
}> = [
  {
    id: "inicio",
    rotulo: "Início",
    descricao: "Escolha um módulo para começar.",
    Icon: LayoutGrid,
  },
  {
    id: "caixa-share",
    rotulo: "Caixa Share",
    descricao: "Entradas e saídas unificadas, despesas particulares e relatório mensal.",
    Icon: Landmark,
  },
  {
    id: "folha-pagamento",
    rotulo: "Folha de Pagamento",
    descricao: "Salários calculados, encargos, benefícios e pagamentos mensais da equipe.",
    Icon: Users,
  },
  {
    id: "recibos-nf-saida",
    rotulo: "Recibos e NFs Saída",
    descricao: "Emissão, controle de recebimentos e envio de recibos e notas fiscais de saída.",
    Icon: FileText,
  },
  {
    id: "baixa-cotista-portal",
    rotulo: "Baixa Cotista Portal",
    descricao: "Conferência e aprovação dos comprovantes de pagamento enviados pelos cotistas no portal.",
    Icon: CheckCircle2,
  },
  {
    id: "caixa-holding",
    rotulo: "Caixa Holding",
    descricao: "Movimentações financeiras consolidadas das contas de holding.",
    Icon: Building2,
  },
  {
    id: "configuracoes",
    rotulo: "Configurações",
    descricao: "Fornecedores favoritos, contas bancárias e categorias financeiras.",
    Icon: Settings,
  },
];

const SUB_ABAS_CAIXA_SHARE: Array<{ id: SubAbaCaixaShare; rotulo: string; Icon?: typeof FileBarChart }> = [
  { id: "unificado", rotulo: "Entradas e Saídas" },
  { id: "particulares", rotulo: "Despesas Particulares" },
  { id: "relatorio-mensal", rotulo: "Relatório Mensal", Icon: FileBarChart },
];

function normalizarAbaInicial(aba?: string): AbaFinanceiroShare {
  return ABAS_PRINCIPAIS.some((item) => item.id === aba) ? (aba as AbaFinanceiroShare) : "inicio";
}

export default function FinanceiroShare({
  aoVoltar,
  abaInicial,
  aoSelecionarAba,
}: {
  aoVoltar?: () => void;
  abaInicial?: string;
  aoSelecionarAba?: (aba: AbaFinanceiroShare) => void;
}) {
  const [abaAtiva, setAbaAtiva] = useState<AbaFinanceiroShare>(() => normalizarAbaInicial(abaInicial));
  const [subAbaCaixa, setSubAbaCaixa] = useState<SubAbaCaixaShare>("unificado");

  const [solicitacoesBaixa, setSolicitacoesBaixa] = useState<SolicitacaoBaixaPortal[]>([]);
  const [contasBancarias, setContasBancarias] = useState<ContaBancaria[]>([]);
  const [carregandoBaixas, setCarregandoBaixas] = useState(false);
  const [erroBaixas, setErroBaixas] = useState(false);

  const carregarBaixasPortal = useCallback(async () => {
    setCarregandoBaixas(true);
    setErroBaixas(false);
    try {
      const [solicitacoesResp, opcoesResp] = await Promise.all([
        buscarSolicitacoesBaixaPortal(),
        buscarOpcoesFinanceiroShare(),
      ]);
      setSolicitacoesBaixa(solicitacoesResp.solicitacoes || []);
      setContasBancarias(opcoesResp.contas_bancarias || []);
    } catch {
      setErroBaixas(true);
    } finally {
      setCarregandoBaixas(false);
    }
  }, []);

  useEffect(() => {
    void carregarBaixasPortal();
  }, [carregarBaixasPortal]);

  const abaAtual = ABAS_PRINCIPAIS.find((item) => item.id === abaAtiva) ?? ABAS_PRINCIPAIS[0];

  return (
    <div className="route-enter mx-auto w-full min-w-0 max-w-[1520px] space-y-5 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0 space-y-1">
          <IndicadorPagina>Gestor / Financeiro Share</IndicadorPagina>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-[-.03em] text-foreground md:text-[28px]">
              Financeiro Share
            </h1>
          </div>
          <p className="text-xs text-muted-foreground sm:text-[13px]">
            {abaAtual.descricao}
          </p>
        </div>

        {aoVoltar && (
          <Button type="button" variant="outline" size="sm" onClick={aoVoltar} className="h-9 gap-2 text-xs">
            <ArrowLeft size={14} /> Voltar à visão geral
          </Button>
        )}
      </header>

      {abaAtiva === "inicio" && (
        <section className="min-w-0" aria-label="Menus do Financeiro Share">
          <h2 className="mb-1.5 text-[13px] font-semibold tracking-tight text-foreground">Acesso rápido</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {ABAS_PRINCIPAIS.filter((item) => item.id !== "inicio").map(({ id, rotulo, descricao, Icon }) => (
              <button
                key={id}
                type="button"
                title={descricao}
                onClick={() => {
                  setAbaAtiva(id);
                  aoSelecionarAba?.(id);
                }}
                className="menu-hover-escuro group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transition-none">
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[13px] font-semibold leading-tight text-foreground">{rotulo}</strong>
                  <span className="block truncate text-[11px] leading-tight text-muted-foreground">{descricao}</span>
                </span>
                {id === "baixa-cotista-portal" && solicitacoesBaixa.length > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none text-amber-700 dark:text-amber-300">
                    {solicitacoesBaixa.length}
                  </span>
                )}
                <ArrowRight size={14} className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none" />
              </button>
            ))}
          </div>
        </section>
      )}

      {abaAtiva !== "inicio" && (
      <nav
        aria-label="Módulos do Financeiro Share"
        className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5 shadow-sm"
      >
        {ABAS_PRINCIPAIS.map(({ id, rotulo, Icon }) => {
          const ativa = abaAtiva === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={ativa ? "page" : undefined}
              onClick={() => {
                setAbaAtiva(id);
                aoSelecionarAba?.(id);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                ativa
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{rotulo}</span>
              {id === "baixa-cotista-portal" && solicitacoesBaixa.length > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
                    ativa ? "bg-primary-foreground/20 text-primary-foreground" : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {solicitacoesBaixa.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      )}

      {abaAtiva === "caixa-share" && (
        <section className="min-w-0 space-y-4" aria-label="Caixa Share">
          <div
            role="tablist"
            aria-label="Visões do Caixa Share"
            className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3"
          >
            {SUB_ABAS_CAIXA_SHARE.map(({ id, rotulo, Icon }) => {
              const selecionada = subAbaCaixa === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selecionada}
                  onClick={() => setSubAbaCaixa(id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    selecionada
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {Icon && <Icon size={13} aria-hidden="true" />}
                  {rotulo}
                </button>
              );
            })}
          </div>

          {subAbaCaixa === "unificado" && (
            <LancamentosUnificados
              key="caixa-share-unificado"
              fluxo="TODOS"
              tituloPersonalizado="Caixa Share · Entradas e Saídas"
              ocultarSolicitacoesSaida
            />
          )}

          {subAbaCaixa === "particulares" && (
            <LancamentosUnificados
              key="caixa-share-particulares"
              fluxo="SAIDA"
              segmentoFixo="PARTICULAR"
              tituloPersonalizado="Caixa Share · Despesas Particulares"
              ocultarSolicitacoesSaida
            />
          )}

          {subAbaCaixa === "relatorio-mensal" && <RelatorioMensalCaixaShare />}
        </section>
      )}

      {abaAtiva === "folha-pagamento" && (
        <section className="min-w-0 space-y-4" aria-label="Folha de Pagamento">
          <div className="rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <h2 className="text-base font-bold text-foreground">Folha de Pagamento</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Salários calculados pelo RH, encargos, benefícios e controle de pagamentos mensais.
            </p>
          </div>
          <AbaSalarios />
        </section>
      )}

      {abaAtiva === "recibos-nf-saida" && (
        <section className="min-w-0" aria-label="Recibos e NFs Saída">
          <NFSaidaTab aoVoltar={() => setAbaAtiva("caixa-share")} />
        </section>
      )}

      {abaAtiva === "baixa-cotista-portal" && (
        <section className="min-w-0 space-y-4" aria-label="Baixa Cotista Portal">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <div>
              <h2 className="text-base font-bold text-foreground">Baixa Cotista Portal</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Solicitações de baixa enviadas pelos cotistas aguardando conferência financeira.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void carregarBaixasPortal()}
              disabled={carregandoBaixas}
              className="h-9 gap-2 text-xs"
            >
              <RefreshCw size={13} className={carregandoBaixas ? "animate-spin" : ""} />
              Atualizar
            </Button>
          </div>
          <AbaSolicitacoesBaixaPortal
            solicitacoes={solicitacoesBaixa}
            carregando={carregandoBaixas}
            erro={erroBaixas}
            contasBancarias={contasBancarias}
            aoAtualizar={carregarBaixasPortal}
          />
        </section>
      )}

      {abaAtiva === "caixa-holding" && (
        <section className="min-w-0 space-y-4" aria-label="Caixa Holding">
          <div className="rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <h2 className="text-base font-bold text-foreground">Caixa Holding</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Lançamentos e movimentações financeiras das empresas holding.
            </p>
          </div>
          <AbaHolding />
        </section>
      )}

      {abaAtiva === "configuracoes" && (
        <section className="min-w-0" aria-label="Configurações financeiras">
          <ConfiguracoesGestor />
        </section>
      )}
    </div>
  );
}
