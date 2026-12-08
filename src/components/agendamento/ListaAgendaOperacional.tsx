import { ArrowRight, CalendarPlus, ChevronRight, GitBranch, Plane, Radio } from "lucide-react";
import { useState, lazy, Suspense, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { buscarHistoricoRastreio, type SolicitacaoVooInterna, type VooEmOperacao } from "@/lib/colaborador-api";
import { combinarTrilhas, vooComSinalNoAr } from "@/lib/rastreio";
import { hojeBrasilia } from "@/lib/agendamentos-hoje";
import { dataAgenda, emVooAgenda, filtrarAgenda, horaAgenda, statusNormalizado } from "./agendaOperacionalModel";
import { botaoAgenda, cardAgenda } from "./AgendamentoShell";
import { MenuOpcoesAgenda } from "./MenuOpcoesAgenda";

const MapaAoVivo = lazy(() => import("@/components/dashboard/operacoes/VooEmOperacaoMapa"));
const periodos = [
  { id: "hoje", label: "Hoje" },
  { id: "amanha", label: "Amanhã" },
  { id: "proximos", label: "Próximos dias" },
  { id: "semana", label: "Semana" },
] as const;
type Periodo = (typeof periodos)[number]["id"];

export const operacaoAbertaAgenda = (item: SolicitacaoVooInterna) =>
  !item.solicitacao_origem_id && (
    statusNormalizado(item.status) === "aprovada" && Number(item.jornadas_abertas || 0) > 0 ||
    ["acionado", "decolado", "em_rota", "em_voo", "em_solo", "pousado"].includes(statusNormalizado(item.status))
      && (!item.perna_atual_horario_corte || Number(item.jornadas_abertas || 0) > 0)
  );

export function StatusAgenda({ item }: { item: SolicitacaoVooInterna }) {
  const status = statusNormalizado(item.status);
  const [rotulo, cor] = emVooAgenda(item) ? ["Em voo", "info"] :
    operacaoAbertaAgenda(item) ? ["Em operação", "info"] :
    status === "em_solo" ? ["Em solo", "info"] :
    status === "pendente" ? ["Pendente", "warning"] :
    status === "aprovada" ? [item.piloto_id ? "Escalado" : "Aprovado", "success"] :
    status === "concluida" || status === "encerrada" ? ["Encerrado", "neutral"] :
    status === "reprovada" ? ["Recusado", "danger"] :
    status === "cancelada" ? ["Cancelado", "danger"] :
    [status.replace(/_/g, " ").replace(/^./, (letra) => letra.toUpperCase()), "neutral"];
  return <span className="agenda-status" data-tone={cor}>{rotulo}</span>;
}

export function IndicadoresAgenda({ valores }: { valores: { rotulo: string; valor: string | number }[] }) {
  return <dl className="grid grid-cols-2 gap-[27px] sm:grid-cols-4">
    {valores.map(({ rotulo, valor }) => <div key={rotulo} className={cardAgenda + " px-3 py-2.5 sm:px-4"}>
      <dt className="text-xs font-medium text-muted-foreground">{rotulo}</dt>
      <dd className="text-xl font-bold tracking-tight tabular-nums">{valor}</dd>
    </div>)}
  </dl>;
}

function LinhaVoo({ item, ativo = false, aoAbrir, children }: {
  item: SolicitacaoVooInterna;
  ativo?: boolean;
  aoAbrir: () => void;
  children?: ReactNode;
}) {
  const nome = item.socio_nome || item.cliente_razao_social;
  return <div className="agenda-linha-voo">
    <button type="button" className="agenda-linha-detalhes" onClick={aoAbrir}>
      <span className="min-w-0">
        <strong className="block truncate text-sm">{item.numero_voo || nome || "Solicitação de voo"}</strong>
        {item.matricula_registro && <span className="block break-words text-xs text-muted-foreground">{item.matricula_registro}</span>}
      </span>
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        <span className="text-xs font-normal tabular-nums text-muted-foreground">{dataAgenda(item.data_agendada)}</span>
        <span>{(ativo && item.perna_atual_origem) || item.origem || "—"}</span>
        <ArrowRight size={14} aria-hidden />
        <span>{(ativo && item.perna_atual_destino) || item.destino || "—"}</span>
      </span>
      <time className="text-xs font-semibold tabular-nums">{horaAgenda((ativo && item.perna_atual_horario_dep) || item.horario_previsto_agendamento)}</time>
      <span className="min-w-0">
        <StatusAgenda item={item} />
        {item.piloto_nome && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{[item.piloto_nome, item.copiloto_nome].filter(Boolean).join(" · ")}</span>}
      </span>
      <ChevronRight size={16} className="agenda-linha-chevron text-muted-foreground" aria-hidden />
    </button>
    {children && <div className="agenda-linha-acoes">{children}</div>}
  </div>;
}

function CabecalhoOperacao({ item }: { item: SolicitacaoVooInterna }) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-2 pt-3">
      <Plane size={16} className="shrink-0 text-primary" aria-hidden />
      <h3 className="text-sm font-semibold">Operação {item.numero_voo || "sem número"}</h3>
      <span className="break-words text-xs text-muted-foreground">
        {item.matricula_registro} · {item.socio_nome || item.cliente_razao_social || "Titular não informado"}
      </span>
    </header>
  );
}

function diasEntre(hoje: string, periodo: Periodo): [string, string] {
  const d = Date.parse(hoje + "T00:00:00Z");
  const deslocar = (dias: number) => new Date(d + dias * 86_400_000).toISOString().slice(0, 10);
  if (periodo === "amanha") return [deslocar(1), deslocar(1)];
  if (periodo === "proximos") return [deslocar(2), deslocar(7)];
  if (periodo === "semana") {
    const diaDaSemana = (new Date(d).getUTCDay() + 6) % 7;
    return [deslocar(-diaDaSemana), deslocar(6 - diaDaSemana)];
  }
  return [hoje, hoje];
}

export function ListaAgenda({ itens, aoAbrir, aoNovo, aoAprovar, aoRecusar, aoEscalar, aoHorarios, aoNovoTrecho, carregando }: {
  itens: SolicitacaoVooInterna[];
  aoAbrir: (voo: SolicitacaoVooInterna) => void;
  aoNovo: () => void;
  aoAprovar: (voo: SolicitacaoVooInterna) => void;
  aoRecusar: (voo: SolicitacaoVooInterna) => void;
  aoEscalar: (voo: SolicitacaoVooInterna) => void;
  aoHorarios: (voo: SolicitacaoVooInterna) => void;
  aoNovoTrecho: (voo: SolicitacaoVooInterna) => void;
  carregando: boolean;
}) {
  const [periodo, setPeriodo] = useState<Periodo>("hoje");
  const hoje = hojeBrasilia();
  const [inicio, fim] = diasEntre(hoje, periodo);
  const pendentes = filtrarAgenda(itens, "pendentes", hoje);
  const ativos = itens.filter(operacaoAbertaAgenda);
  const ativosIds = new Set(ativos.map(item => item.id));
  const programados = itens.filter(item => ["aprovada", "concluida", "encerrada", "acionado", "decolado", "em_rota", "em_voo", "em_solo", "pousado"].includes(statusNormalizado(item.status))
    && !ativosIds.has(item.id) && !ativosIds.has(item.solicitacao_origem_id || "")
    && item.data_agendada.slice(0, 10) <= fim && (item.data_fim || item.data_agendada).slice(0, 10) >= inicio);
  const grupos = new Map<string, SolicitacaoVooInterna[]>();
  for (const item of programados) {
    const raiz = item.solicitacao_origem_id || item.id;
    const grupo = grupos.get(raiz) || [];
    grupo.push(item);
    grupos.set(raiz, grupo);
  }
  if (carregando && !itens.length) return <p role="status" className="py-8 text-sm text-muted-foreground">Carregando agenda…</p>;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className={botaoAgenda} onClick={aoNovo}><CalendarPlus size={16} aria-hidden /> Novo agendamento</button>
    </div>
    <IndicadoresAgenda valores={[
      { rotulo: "Solicitações pendentes", valor: pendentes.length },
      { rotulo: "Operações abertas", valor: ativos.length },
      { rotulo: "Aprovados no período", valor: programados.filter(v => v.status === "aprovada").length },
      { rotulo: "Escalados no período", valor: programados.filter(v => v.status === "aprovada" && v.piloto_id).length },
    ]} />
    <section className={cardAgenda} aria-labelledby="agenda-solicitacoes">
      <h2 id="agenda-solicitacoes" className="agenda-secao-titulo">Solicitações pendentes</h2>
      {pendentes.map(item => <LinhaVoo key={item.id} item={item} aoAbrir={() => aoAbrir(item)}>
        <button type="button" className="agenda-control" onClick={() => aoRecusar(item)}>Recusar</button>
        <button type="button" className={botaoAgenda} onClick={() => aoAprovar(item)}>Aprovar</button>
      </LinhaVoo>)}
      {!pendentes.length && <p className="agenda-vazio">Nenhuma solicitação pendente.</p>}
    </section>
    {ativos.length > 0 && <section className={cardAgenda} aria-labelledby="agenda-operacao-ativa">
      <h2 id="agenda-operacao-ativa" className="agenda-secao-titulo">Operações em andamento</h2>
      {ativos.map(raiz => {
        const vinculados = itens.filter(v => v.solicitacao_origem_id === raiz.id);
        const atual = vinculados.find(v => v.id === raiz.perna_atual_id && !v.perna_atual_horario_corte) || raiz;
        return <article key={raiz.id} className="agenda-operacao-grupo">
          <CabecalhoOperacao item={raiz} />
          <LinhaVoo item={atual} ativo aoAbrir={() => aoAbrir(raiz)}>
            <button type="button" className="agenda-control" onClick={() => aoNovoTrecho(raiz)}>Novo agendamento</button>
            <button type="button" className={botaoAgenda} onClick={() => aoHorarios(atual)}>Atualizar horários</button>
            <MenuOpcoesAgenda
              aoNovaPerna={() => aoNovoTrecho(raiz)}
              aoEncerrarJornada={() => aoHorarios(atual)}
              aoVerVoo={() => aoAbrir(raiz)}
            />
          </LinhaVoo>
          {vinculados.filter(v => v.id !== atual.id && v.status === "aprovada").map(item =>
            <div className="agenda-trecho-vinculado" key={item.id}>
              <div className="flex items-center gap-1.5 px-3 pt-2 text-xs font-medium text-muted-foreground"><GitBranch size={13} aria-hidden /> Trecho vinculado</div>
              <LinhaVoo item={item} aoAbrir={() => aoAbrir(item)} />
            </div>)}
        </article>;
      })}
    </section>}
    <section className={cardAgenda} aria-labelledby="agenda-voos-programados">
      <div className="agenda-secao-titulo">
        <h2 id="agenda-voos-programados">Voos programados</h2>
        <div role="group" aria-label="Período dos voos" className="flex flex-wrap gap-1">
          {periodos.map(f => <button type="button" className="agenda-control" aria-pressed={periodo === f.id}
            key={f.id} onClick={() => setPeriodo(f.id)}>{f.label}</button>)}
        </div>
      </div>
      {Array.from(grupos, ([id, grupo]) => <div key={id} className="agenda-operacao-grupo -mt-px -mb-px pt-[13px] pb-[13px]">
        {grupo.some((item) => item.solicitacao_origem_id) && <CabecalhoOperacao item={itens.find((item) => item.id === id) ?? grupo[0]} />}
        {grupo.map((item) => <div key={item.id} className={item.solicitacao_origem_id ? "agenda-trecho-vinculado" : undefined}>
          {item.solicitacao_origem_id && <div className="flex items-center gap-1.5 px-3 pt-2 text-xs font-medium text-muted-foreground"><GitBranch size={13} aria-hidden /> Trecho vinculado</div>}
          <LinhaVoo item={item} aoAbrir={() => aoAbrir(item)}>
            {item.status === "aprovada" && !item.piloto_id && <button type="button" className="agenda-control" onClick={() => aoEscalar(item)}>Escalar</button>}
            {item.status === "aprovada" && item.piloto_id && <button type="button" className="agenda-control" onClick={() => aoHorarios(item)}>Registrar horários</button>}
            <MenuOpcoesAgenda
              aoNovaPerna={() => aoNovoTrecho(itens.find((v) => v.id === id) ?? grupo[0])}
              aoVerVoo={() => aoAbrir(item)}
            />
          </LinhaVoo>
        </div>)}
      </div>)}
      {!programados.length && <p className="agenda-vazio">Nenhum voo programado neste período.</p>}
    </section>
  </section>;
}

export function AoVivoAgenda({ voos, carregando, erro, atualizado, itens, aoAbrir }: { voos: VooEmOperacao[]; carregando: boolean; erro: string | null; atualizado: string | null; itens: SolicitacaoVooInterna[]; aoAbrir: (v: SolicitacaoVooInterna) => void }) {
  const [id, setId] = useState<string | null>(null);
  const operacoes = new Map<string, { voo?: VooEmOperacao; item?: SolicitacaoVooInterna }>(
    voos.map(voo => [voo.id, { voo, item: itens.find(item => item.id === voo.id) }]),
  );
  for (const item of itens) {
    if (!operacoes.has(item.id) && operacaoAbertaAgenda(item)) operacoes.set(item.id, { item });
  }
  const chave = id && operacoes.has(id) ? id : operacoes.keys().next().value;
  const selecionada = chave ? operacoes.get(chave) : undefined;
  const vivo = selecionada?.voo;
  const idHistorico = selecionada?.item?.id ?? (!vivo?.sem_agendamento ? vivo?.id : undefined);
  const historico = useQuery({
    queryKey: ["agenda-shell-rastreio", idHistorico],
    queryFn: () => buscarHistoricoRastreio(idHistorico!),
    enabled: Boolean(idHistorico && (vivo?.trilha?.length ?? 0) < 2),
    staleTime: 30_000,
    retry: 1,
  });
  const voo = vivo ? { ...vivo, trilha: combinarTrilhas(historico.data?.trilha, vivo.trilha) } : historico.data;
  const item = selecionada?.item;
  const sinal = Boolean(vivo && !erro && vooComSinalNoAr(vivo));
  const legendaSinal = sinal ? "Sinal ADS-B em voo"
    : voo?.rastreio_status === "atrasado" ? "Última posição recebida com atraso"
    : voo?.rastreio_status === "indisponivel" || erro ? "Provedor ADS-B indisponível"
    : voo?.rastreio_status === "sem_identificador" ? "Matrícula ou código ICAO ausente"
    : voo?.rastreio?.no_solo ? "Transponder em solo" : "Sem sinal ADS-B";

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><Radio size={17} aria-hidden /> Voos em operação</h2>
      {atualizado && <span className="text-xs text-muted-foreground">Rastreio atualizado às {horaAgenda(atualizado)}</span>}
    </div>
    {erro && <p role="alert" className="text-sm text-[color:var(--app-warning)]">Rastreio indisponível. Os horários registrados continuam na ficha do voo.</p>}
    {!selecionada ? <p className="py-10 text-center text-sm text-muted-foreground">
      {carregando ? "Carregando operações…" : "Nenhum voo em operação neste momento."}
    </p> : <div className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_minmax(0,3fr)]">
      <ul aria-label="Operações abertas" className="space-y-2">
        {[...operacoes].map(([operacaoId, registro]) => {
          const atual = registro.item;
          const rota = registro.voo ?? atual;
          return <li key={operacaoId}><button type="button" aria-pressed={operacaoId === chave}
            className="agenda-panel w-full space-y-1 p-3 text-left hover:bg-muted/30 aria-pressed:border-primary"
            onClick={() => setId(operacaoId)}>
            <strong className="block text-sm">{rota?.numero_voo || rota?.matricula_registro || "Voo sem número"}</strong>
            <span className="block text-xs text-muted-foreground">{rota?.origem || "—"} → {rota?.destino || "—"}</span>
            {atual && <StatusAgenda item={atual} />}
          </button></li>;
        })}
      </ul>
      <div className={cardAgenda + " min-w-0 space-y-3 p-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>{voo?.matricula_registro || item?.matricula_registro || "Aeronave não informada"}</strong>
            <p className="text-xs text-muted-foreground">{legendaSinal}</p>
          </div>
          {item && <button type="button" className={botaoAgenda} onClick={() => aoAbrir(item)}>
            Abrir operação <ChevronRight size={15} aria-hidden />
          </button>}
        </div>
        {voo?.gravacao_rastreio === "indisponivel" && <p role="alert" className="text-sm text-[color:var(--app-warning)]">O banco não confirmou a gravação do rastreio.</p>}
        {Boolean(voo?.trilha?.length) && <p className="text-xs text-muted-foreground">{voo?.trilha?.length} posições gravadas</p>}
        {voo && <Suspense fallback={<p role="status">Carregando mapa…</p>}>
          <MapaAoVivo key={voo.id} voo={voo} historico={!sinal} altura={400} priorizarRastreio modoInicial="terrestre" />
        </Suspense>}
      </div>
    </div>}
  </section>;
}
