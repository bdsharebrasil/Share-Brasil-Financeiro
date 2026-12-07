import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  BellRing,
  Boxes,
  CalendarClock,
  ClipboardList,
  Droplet,
  FileCheck2,
  FileText,
  Gauge,
  History,
  Upload,
  Layers3,
  LayoutGrid,
  PlaneTakeoff,
  RefreshCw,
  Scale,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Cadastro,
  ContadorReferencia,
  Custos,
  GraficoCustos,
  Previsoes,
  Reportes,
  useReportesCtm,
} from "@/components/dashboard/operacoes/ctm/Coordenacao";
import CtmPesoBalanceamento from "@/components/dashboard/operacoes/ctm/ctm_pesoebalanceamento/CtmPesoBalanceamento";
import CtmDocumentosAeronave from "@/components/dashboard/operacoes/ctm/CtmDocumentosAeronave";
import { EventosComponentes, ImportacoesCtm } from "@/components/dashboard/operacoes/ctm/CtmFluxos";
import CtmAeronaveVisaoGeral from "@/components/dashboard/operacoes/ctm/CtmAeronaveVisaoGeral";
import CtmVisualAeronaveComponentes from "@/components/dashboard/operacoes/ctm/CtmVisualAeronaveComponentes";
import { buscarCtmDashboard, colaboradorRequest } from "@/lib/colaborador-api";
import { TransientNotice } from "@/components/ui/transient-notice";

const secoes = [
  {
    id: "painel",
    nome: "Painel",
    icon: LayoutGrid,
    itens: [
      { id: "overview", nome: "Visão geral", icon: LayoutGrid },
      { id: "previsoes", nome: "Previsões e vencimentos", icon: CalendarClock },
    ],
  },
  {
    id: "manutencao",
    nome: "Manutenção",
    icon: Gauge,
    itens: [
      { id: "programa", nome: "Plano", icon: Gauge, novo: "Nova manutenção" },
      { id: "oas", nome: "Ordens de serviço", icon: ClipboardList, novo: "Nova ordem de serviço" },
      { id: "ras", nome: "Relatórios de serviço", icon: History, novo: "Novo RAS" },
      { id: "discrepancias", nome: "Discrepâncias", icon: ShieldAlert, novo: "Nova discrepância" },
      { id: "pecas", nome: "Peças trocadas", icon: Boxes, novo: "Registrar troca de peça" },
      { id: "diretrizes", nome: "Diretrizes AD/SB", icon: FileCheck2, novo: "Nova diretriz" },
      { id: "oleo", nome: "Análise de óleo", icon: Droplet, novo: "Nova análise de óleo" },
    ],
  },
  {
    id: "componentes",
    nome: "Componentes",
    icon: Layers3,
    itens: [
      { id: "componentes", nome: "Cadastro", icon: Layers3, novo: "Novo componente" },
      { id: "limites_micca", nome: "Limites MICCA", icon: ClipboardList, novo: "Novo limite MICCA" },
      { id: "eventos-componentes", nome: "Histórico de eventos", icon: History },
    ],
  },
  {
    id: "inspecoes",
    nome: "Inspeções",
    icon: ClipboardList,
    itens: [{ id: "inspecoes", nome: "Inspeções", icon: ClipboardList, novo: "Nova inspeção" }],
  },
  {
    id: "reportes",
    nome: "Reportes",
    icon: BellRing,
    itens: [{ id: "reportes", nome: "Reportes da tripulação", icon: BellRing }],
  },
  {
    id: "aeronave",
    nome: "Aeronave",
    icon: PlaneTakeoff,
    itens: [
      { id: "documentos", nome: "Documentos", icon: FileCheck2 },
      { id: "peso", nome: "Peso e balanceamento", icon: Scale },
    ],
  },
  {
    id: "custos",
    nome: "Custos",
    icon: Wallet,
    itens: [
      { id: "orcamentos", nome: "Orçamentos", icon: FileText, novo: "Novo orçamento" },
      { id: "rateio", nome: "Custos e rateio", icon: Wallet },
      { id: "custos-manutencao", nome: "Custos de manutenção", icon: Gauge, novo: undefined },
    ],
  },
];
const moduloImportacoes = { id: "importacoes", nome: "Importações de dados", icon: Upload, novo: undefined };
const modulos = [...secoes.flatMap(({ itens }) => itens), moduloImportacoes];
const secaoFerramentas = { id: "ferramentas", nome: "Ferramentas", icon: Upload, itens: [moduloImportacoes] };

export default function CTM() {
  const cliente = useQueryClient();
  const reduzirMovimento = useReducedMotion();
  const [selecao, selecionar] = useState("");
  const [aba, setAba] = useState("overview");
  const [criar, setCriar] = useState(false);
  const painel = useQuery({
    queryKey: ["ctm-dashboard", selecao],
    queryFn: () => buscarCtmDashboard(selecao || undefined),
    placeholderData: keepPreviousData,
  });
  const acesso = useQuery({
    queryKey: ["ctm-permissoes"],
    queryFn: () => colaboradorRequest<{ podeEditar: boolean }>("/api/ctm/coordenacao/permissoes"),
  });
  const trocando = painel.isPlaceholderData;
  const dadosVisiveis = painel.data?.data;
  const dados = trocando ? undefined : dadosVisiveis;
  const aeronaveId = selecao || String(dadosVisiveis?.aeronave?.id ?? "");
  const indiceAeronave = dadosVisiveis?.aeronaves.findIndex((item) => String(item.id) === aeronaveId) ?? -1;
  const aviao = (indiceAeronave >= 0 ? dadosVisiveis?.aeronaves[indiceAeronave] : undefined) ?? dados?.aeronave;
  const reportes = useReportesCtm(aeronaveId);
  const emAberto = reportes.data?.registros.filter(
    (item) => String(item.aeronave_id) === aeronaveId && item.status !== "resolved",
  ).length;
  const modulo = modulos.find((item) => item.id === aba) ?? modulos[0];
  const secaoAtiva = secoes.find((secao) => secao.itens.some((item) => item.id === aba)) ?? secaoFerramentas;
  const IconeModulo = modulo.icon;
  const conhecePermissao = acesso.isSuccess;
  const podeEditar = acesso.data?.podeEditar === true;

  function abrir(id: string, novo = false) {
    setAba(id);
    setCriar(novo);
  }
  function atualizar() {
    void cliente.invalidateQueries({ queryKey: ["ctm-dashboard"] });
    void cliente.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith("/api/ctm/coordenacao/") });
  }

  return (
    <main className="space-y-5">
      <header className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-card shadow-[0_2px_4px_rgba(15,23,42,.05),0_14px_28px_-18px_rgba(15,23,42,.3)] dark:border-border/70 dark:shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-slate-50 via-white to-sky-50/80 p-5 dark:from-card dark:via-card dark:to-card sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
              <PlaneTakeoff size={22} />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">CTM</h1>
              <p className="text-sm text-muted-foreground">Acompanhamento técnico da aeronave selecionada</p>
            </div>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Selecionar aeronave</span>
              <select
                value={aeronaveId}
                onChange={(e) => {
                  selecionar(e.target.value);
                  setCriar(false);
                }}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:min-w-52"
              >
                <option value="" disabled>
                  Selecionar aeronave
                </option>
                {painel.data?.data.aeronaves.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.matricula_registro} · {item.modelo}
                  </option>
                ))}
              </select>
            </label>
            {conhecePermissao && podeEditar && (
              <details className="group relative shrink-0">
                <summary className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  <Upload size={15} />
                  <span className="hidden sm:inline">Ferramentas</span>
                </summary>
                <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-64 rounded-xl border border-border bg-popover p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={(event) => {
                      abrir("importacoes");
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}
                    className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="block">Importar e revisar dados</span>
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Migração auditável de planilhas e extrações</span>
                  </button>
                </div>
              </details>
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-xl"
              onClick={atualizar}
              disabled={painel.isFetching}
              aria-label="Atualizar acompanhamento técnico"
            >
              <RefreshCw size={16} className={painel.isFetching ? "animate-spin" : ""} />
            </Button>
          </div>
        </div>
      </header>

      <div className="space-y-4">
        <nav aria-label="Navegação do CTM" className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-[0_2px_4px_rgba(15,23,42,.04),0_10px_20px_-16px_rgba(15,23,42,.2)] dark:border-border/70 dark:bg-card dark:shadow-sm">
          <div role="tablist" aria-label="Áreas de trabalho" className="flex items-center gap-1 overflow-x-auto p-1.5 [scrollbar-width:thin]">
            {secoes.map(({ id, nome, icon: Icon, itens }) => {
              const selecionada = secaoAtiva.id === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selecionada}
                  onClick={() => abrir(itens[0].id)}
                  className={`relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${selecionada ? "text-primary" : "text-muted-foreground"}`}
                >
                  {selecionada && <motion.span layoutId="ctm-area" transition={{ duration: reduzirMovimento ? 0 : 0.2 }} className="absolute inset-0 rounded-xl border border-primary/20 bg-primary/10" />}
                  <Icon size={15} className="relative shrink-0" />
                  <span className="relative">{nome}</span>
                  {id === "reportes" && !!emAberto && <span className="relative rounded-md bg-amber-500/15 px-1.5 font-bold text-amber-700 dark:text-amber-300">{emAberto}</span>}
                </button>
              );
            })}
          </div>
          {secaoAtiva.itens.length > 1 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 bg-muted/20 px-3 py-2 sm:px-4">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{secaoAtiva.nome}</span>
              <div role="tablist" aria-label={`Tópicos de ${secaoAtiva.nome}`} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:thin]">
                {secaoAtiva.itens.map(({ id, nome, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={aba === id}
                    onClick={() => abrir(id)}
                    className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors hover:bg-background hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${aba === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    <Icon size={13} />
                    {nome}
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        <motion.div
          key={aba}
          initial={reduzirMovimento ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="min-w-0 space-y-4"
        >
          {aba !== "overview" && (
            <div className="flex items-center gap-2.5 px-1">
              <IconeModulo size={20} className="text-primary" />
              <h2 className="text-xl font-bold tracking-tight">{modulo.nome}</h2>
            </div>
          )}
          {aba === "diretrizes" && (
            <p className="-mt-2 rounded-xl border border-sky-200/70 bg-sky-50/70 px-3 py-2 text-xs leading-relaxed text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-100">
              ADs (Diretrizes de Aeronavegabilidade) e SBs (Boletins de Serviço): registre aplicabilidade, prazo e evidência de cumprimento. Um SB não é automaticamente obrigatório; a aplicabilidade e a exigência devem ser validadas na fonte aprovada.
            </p>
          )}
          {aba === "limites_micca" && (
            <p className="-mt-2 rounded-xl border border-sky-200/70 bg-sky-50/70 px-3 py-2 text-xs leading-relaxed text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-100">
              Controle os limites e itens da MICCA aqui. O cadastro físico do componente e seu histórico de instalação/remoção ficam nas outras abas desta mesma área; são registros relacionados, mas não intercambiáveis.
            </p>
          )}
          {painel.isError && (
            <TransientNotice status="error"><div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              Não foi possível carregar a ficha da aeronave.{" "}
              <Button variant="link" onClick={() => void painel.refetch()}>
                Tentar novamente
              </Button>
            </div></TransientNotice>
          )}
          {!aeronaveId && !painel.isError && (
            <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
              {painel.isPending ? "Carregando aeronaves…" : "Nenhuma aeronave disponível no CTM."}
            </p>
          )}

          {aeronaveId && aba === "overview" && (
            <>
              <CtmAeronaveVisaoGeral
                aeronave={aviao}
                carregando={trocando}
                podeEditar={podeEditar}
                ocultarVisual
                contadorReferencia={<ContadorReferencia aeronave={aeronaveId} />}
                aoCriarOas={() => abrir("oas", true)}
                indicadores={[
                  {
                    nome: "OAS em aberto",
                    id: "oas",
                    valor: dadosVisiveis?.falhas?.includes("oas") ? undefined : dadosVisiveis?.resumo.ordens_abertas,
                    icon: ClipboardList,
                    onClick: () => abrir("oas"),
                  },
                  {
                    nome: "Manutenções monitoradas",
                    id: "programa",
                    valor: dadosVisiveis?.falhas?.includes("programa") ? undefined : dadosVisiveis?.resumo.itens_manutencao,
                    icon: Gauge,
                    onClick: () => abrir("programa"),
                  },
                  {
                    nome: "Diretrizes pendentes",
                    id: "diretrizes",
                    valor: dadosVisiveis?.falhas?.includes("diretrizes") ? undefined : dadosVisiveis?.resumo.diretrizes_pendentes,
                    icon: ShieldAlert,
                    onClick: () => abrir("diretrizes"),
                  },
                  {
                    nome: "Reportes em aberto",
                    id: "reportes",
                    valor: emAberto,
                    icon: BellRing,
                    onClick: () => abrir("reportes"),
                  },
                ]}
              />
              {conhecePermissao && !podeEditar && (
                <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                  Perfil de consulta. A criação e a edição estão disponíveis para CTM, Operações e gestão autorizada.
                </p>
              )}
              {acesso.isError && (
                <TransientNotice status="error"><p role="alert" className="text-sm text-destructive">
                  A permissão de edição está indisponível.{" "}
                  <Button variant="link" onClick={() => void acesso.refetch()}>
                    Tentar novamente
                  </Button>
                </p></TransientNotice>
              )}
              {!!dadosVisiveis?.horas_voadas_mensais?.length && (
                <section className={`overflow-hidden rounded-2xl border border-slate-200/90 bg-card shadow-[0_2px_4px_rgba(15,23,42,.05),0_14px_28px_-18px_rgba(15,23,42,.3)] transition-opacity dark:border-border/70 dark:shadow-sm ${trocando ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-3 border-b border-slate-200/80 bg-gradient-to-r from-slate-50/90 via-white to-sky-50/50 p-4 dark:border-border/70 dark:from-card dark:via-card dark:to-card sm:p-5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <PlaneTakeoff size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">Utilização mensal por cotista</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Horas registradas por período e OAS, conforme histórico importado da planilha da aeronave.
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead className="bg-muted/40 text-xs text-muted-foreground">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 font-medium">Período</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">OAS</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">Carvalima</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">Watt</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">Manutenção e testes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {dadosVisiveis.horas_voadas_mensais.slice(0, 8).map((linha) => (
                          <tr key={linha.id}>
                            <td className="px-4 py-2.5 font-medium">{linha.periodo || "—"}</td>
                            <td className="px-4 py-2.5">{linha.numero_oas ? `OAS ${linha.numero_oas}` : linha.fonte_aba || "—"}</td>
                            <td className="px-4 py-2.5 tabular-nums">{linha.valor_carvalima ?? "—"}</td>
                            <td className="px-4 py-2.5 tabular-nums">{linha.valor_watt ?? "—"}</td>
                            <td className="px-4 py-2.5 tabular-nums">{linha.valor_manutencao_testes ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}

          {aeronaveId && modulo.novo && (
            <>
              {aba === "programa" && (
                <p className="rounded-xl border border-sky-200/70 bg-sky-50/70 px-3 py-2 text-xs leading-relaxed text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-100">
                  Acompanhe prazos e requisitos planejados. A execução é realizada por oficinas ou prestadores autorizados e documentada nos registros de serviço.
                </p>
              )}
              {aba === "componentes" && <CtmVisualAeronaveComponentes aeronave={aviao} />}
              <Cadastro
                aeronave={aeronaveId}
                modulo={aba}
                titulo={modulo.nome}
                novo={modulo.novo}
                matricula={aviao?.matricula_registro}
                criarAoAbrir={criar}
                aoAbrirCriacao={() => setCriar(false)}
                ras={dados?.ras ?? []}
                atualizar={atualizar}
              />
            </>
          )}
          {aeronaveId && aba === "custos-manutencao" && (
            <div className={`transition-opacity ${trocando ? "opacity-60" : ""}`}>
              <GraficoCustos ordens={dadosVisiveis?.oas ?? []} indisponivel={dadosVisiveis?.falhas?.includes("oas") || painel.isError} />
            </div>
          )}
          {aeronaveId && aba === "reportes" && <Reportes aeronave={aeronaveId} />}
          {aeronaveId && aba === "eventos-componentes" && <EventosComponentes aeronave={aeronaveId} componentes={dados?.componentes ?? []} podeEditar={podeEditar} />}
          {aeronaveId && aba === "importacoes" && <ImportacoesCtm aeronave={aeronaveId} podeEditar={podeEditar} />}
          {aeronaveId && aba === "previsoes" && <Previsoes aeronave={aeronaveId} />}
          {aeronaveId && aba === "rateio" && <Custos aeronave={aeronaveId} ordens={dados?.oas ?? []} />}
          {aeronaveId && aba === "peso" && (
            <CtmPesoBalanceamento aeronaveId={aeronaveId} aeronave={aviao} podeEditar={podeEditar} />
          )}
          {aeronaveId && aba === "documentos" && (
            <CtmDocumentosAeronave
              aeronaveId={aeronaveId}
              aeronaves={dados?.aeronaves ?? []}
              onSelecionarAeronave={selecionar}
              podeEditar={podeEditar}
            />
          )}
        </motion.div>
      </div>
    </main>
  );
}
