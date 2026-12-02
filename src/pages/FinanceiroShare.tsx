import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  FileBarChart,
  FileText,
  Landmark,
  LayoutGrid,
  Settings,
  Users,
} from "lucide-react";
import { IndicadorPagina } from "@/components/dashboard/ComponentesDashboard";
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
  corIcone: string;
}> = [
  {
    id: "inicio",
    rotulo: "Início",
    descricao: "Escolha um módulo para começar.",
    Icon: LayoutGrid,
    corIcone: "bg-primary/10 text-primary",
  },
  {
    id: "caixa-share",
    rotulo: "Caixa Share",
    descricao: "Entradas e saídas unificadas, despesas particulares e relatório mensal.",
    Icon: Landmark,
    corIcone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "folha-pagamento",
    rotulo: "Folha de Pagamento",
    descricao: "Salários calculados, encargos, benefícios e pagamentos mensais da equipe.",
    Icon: Users,
    corIcone: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  },
  {
    id: "recibos-nf-saida",
    rotulo: "Recibos e NFs Saída",
    descricao: "Emissão, controle de recebimentos e envio de recibos e notas fiscais de saída.",
    Icon: FileText,
    corIcone: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  },
  {
    id: "baixa-cotista-portal",
    rotulo: "Baixa Cotista Portal",
    descricao: "Conferência e aprovação dos comprovantes de pagamento enviados pelos cotistas no portal.",
    Icon: CheckCircle2,
    corIcone: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  {
    id: "caixa-holding",
    rotulo: "Caixa Holding",
    descricao: "Movimentações financeiras consolidadas das contas de holding.",
    Icon: Building2,
    corIcone: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  },
  {
    id: "configuracoes",
    rotulo: "Configurações",
    descricao: "Fornecedores favoritos, contas bancárias e categorias financeiras.",
    Icon: Settings,
    corIcone: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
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
  abaInicial,
  aoSelecionarAba,
}: {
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

  return (
    <div className="route-enter mx-auto w-full min-w-0 max-w-[1520px] space-y-5 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0 space-y-1">
          <IndicadorPagina className="text-[rgba(80,196,227,1)]">Gestor / Financeiro Share</IndicadorPagina>
        </div>
      </header>

      {abaAtiva === "inicio" && (
        <section className="min-w-0" aria-label="Menus do Financeiro Share">
          <div className="mx-auto grid w-full max-w-[560px] grid-cols-3 justify-items-center gap-3.5 rounded-2xl border border-border bg-muted/40 p-3.5">
            {ABAS_PRINCIPAIS.filter((item) => item.id !== "inicio").map(({ id, rotulo, descricao, Icon, corIcone }) => (
              <button
                key={id}
                type="button"
                title={descricao}
                onClick={() => {
                  setAbaAtiva(id);
                  aoSelecionarAba?.(id);
                }}
                className="menu-dashboard atalho-card relative flex aspect-[6/5] min-h-[112px] w-full max-w-[168px] min-w-0 flex-col items-center justify-center gap-3.5 rounded-xl border border-border bg-card px-2 py-3 text-center text-card-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-[140px] sm:px-3"
              >
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/5 shadow-sm dark:border-white/10", corIcone)}>
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
                {id === "baixa-cotista-portal" && solicitacoesBaixa.length > 0 && (
                  <span className="absolute right-2 top-2 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none text-amber-700 dark:text-amber-300">
                    {solicitacoesBaixa.length}
                  </span>
                )}
                <span className="block text-xs font-bold leading-snug text-foreground sm:text-[13px]">{rotulo}</span>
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
        <section className="min-w-0 space-y-4 px-0 -mr-[33px] -ml-[11px]" aria-label="Caixa Share">
          <div
            role="tablist"
            aria-label="Visões do Caixa Share"
            className="flex flex-wrap items-center justify-center gap-1.5 border-b border-border pb-3"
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
          <AbaSalarios />
        </section>
      )}

      {abaAtiva === "recibos-nf-saida" && (
        <section className="min-w-0" aria-label="Recibos e NFs Saída">
          <NFSaidaTab />
        </section>
      )}

      {abaAtiva === "baixa-cotista-portal" && (
        <section className="min-w-0 space-y-4" aria-label="Baixa Cotista Portal">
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
