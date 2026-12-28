import { useState } from "react";
import {
  AlertTriangle, Building2, ChevronRight, CircleDollarSign, FileCheck2,
  GraduationCap, Landmark, LayoutDashboard, Network, Plane, ShieldCheck,
  UsersRound,
} from "lucide-react";
import { IndicadorPagina } from "@/components/dashboard/ComponentesDashboard";
import { ProcessFlow } from "@/components/treinamento/ProcessFlow";
import { ProcessLegend } from "@/components/treinamento/ProcessLegend";
import { OrganizationChart } from "@/components/treinamento/OrganizationChart";
import { ResponsibilityMatrix } from "@/components/treinamento/ResponsibilityMatrix";
import { operationalOverview, flightOperationFlow } from "@/data/treinamento/operacoes";
import { expenseTriageFlow, fuelFlow, permissionRows, travelExpenseFlow } from "@/data/treinamento/financeiro";
import { holdingFlow } from "@/data/treinamento/holding";
import { organizationChart } from "@/data/treinamento/organograma";
import { internalProcedures } from "@/data/treinamento/procedimentos";

type SectionId =
  | "visao"
  | "organograma"
  | "operacoes"
  | "financeiro"
  | "holding"
  | "permissoes"
  | "procedimentos";

const sections: { id: SectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "visao", label: "Visão geral", icon: LayoutDashboard },
  { id: "organograma", label: "Organograma", icon: Network },
  { id: "operacoes", label: "Fluxo de voos", icon: Plane },
  { id: "financeiro", label: "Fluxo financeiro", icon: CircleDollarSign },
  { id: "holding", label: "Holding", icon: Building2 },
  { id: "permissoes", label: "Responsabilidades", icon: ShieldCheck },
  { id: "procedimentos", label: "Procedimentos", icon: FileCheck2 },
];

const sectionCopy: Record<SectionId, { title: string; description: string }> = {
  visao: { title: "Visão geral da Share Brasil", description: "Entenda como participantes e departamentos trabalham em conjunto." },
  organograma: { title: "Organograma empresarial", description: "Estrutura de direção, operações e áreas financeiras." },
  operacoes: { title: "Fluxo operacional de voos", description: "Sequência completa da solicitação até o encerramento da operação." },
  financeiro: { title: "Fluxos financeiros", description: "Abastecimentos, despesas de viagem e triagem de cobranças." },
  holding: { title: "Fluxo financeiro da Holding", description: "Conta conjunta de cotistas da Holding, com pagamento direto e prestação automática." },
  permissoes: { title: "Responsabilidades e permissões", description: "Quem pode editar, dar baixa e corrigir cada tipo de despesa." },
  procedimentos: { title: "Procedimentos e regras internas", description: "Regras operacionais que devem ser observadas pela equipe." },
};

export default function CentroTreinamento({ aoNavegar: _aoNavegar }: { aoNavegar?: (menu: string, aba?: string) => void } = {}) {
  const [active, setActive] = useState<SectionId>("visao");
  const [financeFlow, setFinanceFlow] = useState("abastecimento");
  const copy = sectionCopy[active];

  return (
    <div className="route-enter min-h-full">
      <div className="mb-5">
        <IndicadorPagina>Share Brasil / Centro de Treinamentos</IndicadorPagina>
        <div className="mt-1 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <GraduationCap size={19} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-[-0.04em] md:text-[30px]">Centro de Treinamentos</h1>
            <p className="mt-1 text-xs text-muted-foreground">Share Brasil · Processos operacionais e financeiros</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[210px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-4 xl:h-fit">
          <nav className="flex gap-2 overflow-x-auto rounded-xl border border-border bg-card p-2 xl:block" aria-label="Seções do treinamento">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                onClick={() => setActive(id)}
                className={`flex min-w-[150px] items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-bold transition-colors xl:w-full xl:min-w-0 ${active === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <Icon size={15} />
                <span className="truncate">{label}</span>
                {active === id ? <ChevronRight size={14} className="ml-auto shrink-0" /> : null}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0">
          <header className="mb-4 rounded-xl border border-border bg-card px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">Centro de conhecimento</p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight">{copy.title}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{copy.description}</p>
          </header>

          {active === "visao" ? (
            <div className="space-y-4">
              <ProcessLegend />
              <ProcessFlow process={operationalOverview} />
            </div>
          ) : null}

          {active === "organograma" ? (
            <section className="rounded-xl border border-border bg-card p-5">
              <OrganizationChart root={organizationChart} />
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-background/40 p-4">
                  <UsersRound size={17} className="text-primary" />
                  <p className="mt-3 text-xs font-bold">Cliente</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Solicita voos e despesas</p>
                </div>
                <div className="rounded-xl border border-border bg-background/40 p-4">
                  <Plane size={17} className="text-primary" />
                  <p className="mt-3 text-xs font-bold">Operação</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Coordena, prepara e encerra</p>
                </div>
                <div className="rounded-xl border border-border bg-background/40 p-4">
                  <Landmark size={17} className="text-primary" />
                  <p className="mt-3 text-xs font-bold">Financeiro</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Completa, triagem e paga</p>
                </div>
              </div>
            </section>
          ) : null}

          {active === "operacoes" ? (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[hsl(var(--warning))]/40 bg-[hsl(var(--warning))]/[.06] p-4">
                  <p className="text-xs font-bold">ENCERRAR JORNADA</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Encerra o dia de trabalho operacional.</p>
                </div>
                <div className="rounded-xl border border-[hsl(var(--chart-2))]/40 bg-[hsl(var(--chart-2))]/[.06] p-4">
                  <p className="text-xs font-bold">ENCERRAR OPERAÇÃO</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Encerra definitivamente a solicitação de voo.</p>
                </div>
              </div>
              <ProcessLegend />
              <ProcessFlow process={flightOperationFlow} />
            </div>
          ) : null}

          {active === "financeiro" ? (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto">
                {[
                  ["abastecimento", "Abastecimento"],
                  ["viagem", "Despesas de viagem"],
                  ["triagem", "Triagem do cliente"],
                ].map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setFinanceFlow(id)}
                    className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-bold ${financeFlow === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <ProcessLegend />
              {financeFlow === "abastecimento" ? <ProcessFlow process={fuelFlow} /> : null}
              {financeFlow === "viagem" ? <ProcessFlow process={travelExpenseFlow} /> : null}
              {financeFlow === "triagem" ? <ProcessFlow process={expenseTriageFlow} /> : null}
            </div>
          ) : null}

          {active === "holding" ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[.06] p-4">
                <Building2 size={18} className="mt-0.5 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-bold">Prestação de contas automática</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">O evento que dispara o e-mail é a inclusão do comprovante durante a baixa.</p>
                </div>
              </div>
              <ProcessLegend />
              <ProcessFlow process={holdingFlow} />
            </div>
          ) : null}

          {active === "permissoes" ? (
            <section className="space-y-4">
              <ResponsibilityMatrix rows={permissionRows} />
              <div className="grid gap-3 md:grid-cols-3">
                <RuleCard title="Cliente direto" text="Financeiro e Master podem editar e dar baixa enquanto estiver em aberto." />
                <RuleCard title="Share Brasil" text="Somente o Financeiro Master pode editar ou dar baixa." />
                <RuleCard title="Despesas pagas" text="Somente o Financeiro Master pode realizar correções." />
              </div>
            </section>
          ) : null}

          {active === "procedimentos" ? (
            <section className="grid gap-3 md:grid-cols-2">
              {internalProcedures.map((procedure) => (
                <article key={procedure.id} className={`rounded-xl border p-5 ${procedure.kind === "warning" ? "border-[hsl(var(--warning))]/40" : "border-border"} bg-card`}>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                      {procedure.kind === "warning" ? <AlertTriangle size={16} /> : <FileCheck2 size={16} />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold">{procedure.title}</h3>
                      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{procedure.summary}</p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {procedure.points.map((point) => (
                      <li key={point} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />{point}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
              <article className="rounded-xl border border-dashed border-border bg-card p-5 opacity-70">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Em desenvolvimento</p>
                <h3 className="mt-2 text-sm font-bold">Novos procedimentos</h3>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Novos departamentos, fluxos, documentos e vídeos poderão ser adicionados sem alterar a estrutura da página.</p>
              </article>
            </section>
          ) : null}
        </main>
      </div>
    </div>
  );
}

function RuleCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-bold">{title}</p>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{text}</p>
    </div>
  );
}
