import { ArrowLeft, ChevronRight, Folder, Hourglass, Plane, Plus, Radio, X } from "lucide-react";
import { useEffect, useState, lazy, Suspense } from "react";
import { buscarPlanosVoo, type PlanoVooSalvo, type SolicitacaoVooInterna, type VooEmOperacao } from "@/lib/colaborador-api";
import { useQuery } from "@tanstack/react-query";
import { vooComSinalNoAr } from "@/lib/rastreio";
import { hojeBrasilia, operacaoNaData } from "@/lib/agendamentos-hoje";
import { agruparHistoricoAgenda, dataAgenda, duracaoAgenda, instanteAgenda, emVooAgenda, filtrarAgenda, horaAgenda, statusNormalizado, planoAgenda, type FiltroAgenda } from "./agendaOperacionalModel";
import { botaoAgenda, cardAgenda } from "./AgendamentoShell";
const MapaAoVivo = lazy(() => import("@/components/dashboard/operacoes/VooEmOperacaoMapa"));

const statusFinais: Record<string, string> = {
  encerrada: "Encerrado",
  concluida: "Concluído",
  cancelada: "Cancelado",
  reprovada: "Reprovado",
};

export function StatusAgenda({ item }: { item: SolicitacaoVooInterna }) {
  const status = statusNormalizado(item.status);
  const [rotulo, cor] = emVooAgenda(item) ? ["Em voo", "info"] :
    status === "pendente" ? ["Pendente", "warning"] :
    ["acionado", "em_solo", "pousado"].includes(status) ? ["Em operação", "info"] :
    status === "aprovada" ? (operacaoNaData(item, hojeBrasilia()) ? ["No dia", "info"] : ["Confirmado", "success"]) :
    [statusFinais[status] || status || "Não informado", ["cancelada", "reprovada"].includes(status) ? "danger" : "neutral"];
  return <span className="agenda-status" data-tone={cor}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
    {rotulo}
  </span>;
}

export function LinhaAgenda({ item, aoAbrir, planos = [] }: { item: SolicitacaoVooInterna; aoAbrir: (item: SolicitacaoVooInterna) => void; planos?: PlanoVooSalvo[] }) {
  const plano = planoAgenda(planos,item);
  const real = !item.solicitacao_origem_id && item.perna_atual_origem === item.origem && item.perna_atual_destino === item.destino;
  const partida = real && item.perna_atual_horario_dep ? item.perna_atual_horario_dep : item.horario_previsto_agendamento;
  const inicio = instanteAgenda(item.data_agendada,partida);
  const pouso = real ? instanteAgenda(item.data_agendada,item.perna_atual_horario_pouso) : null;
  const minPlano = Number(plano?.payload?.minutos_voo);
  const minutos = inicio != null && pouso != null && pouso >= inicio ? (pouso-inicio)/60000 : Number.isFinite(minPlano) && minPlano > 0 ? minPlano : null;
  const chegada = pouso ?? (inicio != null && minutos != null ? inicio+minutos*60000 : null);
  const tripulacao = [item.piloto_nome, item.copiloto_nome].filter(Boolean);
  const legendaChegada = pouso != null ? "Chegada real" : "Chegada prevista";
  const outroDia = chegada != null && inicio != null &&
    new Date(chegada).toISOString().slice(0, 10) !== new Date(inicio).toISOString().slice(0, 10);

  return (
    <button type="button" onClick={() => aoAbrir(item)} className="agenda-panel agenda-flight w-full p-3 text-left sm:px-4">
      <span className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
          <strong>{item.numero_voo || "Sem número"}</strong>
          <time dateTime={item.data_agendada.slice(0, 10)} className="text-xs tabular-nums text-muted-foreground">{dataAgenda(item.data_agendada)}</time>
        </span>
        <span className="flex items-center gap-2">
          <StatusAgenda item={item} />
          <ChevronRight size={16} className="text-muted-foreground" aria-hidden />
        </span>
      </span>

      <span className="grid grid-cols-[minmax(0,1fr)_minmax(48px,1.2fr)_minmax(0,1fr)] items-center gap-2 sm:gap-5">
        <span>
          <strong className="block break-words text-base tracking-tight">{item.origem || "—"}</strong>
          <span className="block text-sm font-semibold tabular-nums">{horaAgenda(partida)}</span>
          <span className="block text-xs text-muted-foreground">{real && item.perna_atual_horario_dep ? "Partida real" : "Partida prevista"}</span>
        </span>
        <span className="text-center">
          <span className="block text-xs font-semibold tabular-nums">{duracaoAgenda(minutos)}</span>
          <span className="my-1 flex items-center gap-1.5 text-muted-foreground" aria-hidden>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-current" />
            <span className="flex-1 border-t border-dashed border-muted-foreground" />
            <Plane size={15} className="shrink-0 rotate-45" />
          </span>
          <span className="block text-xs text-muted-foreground">{pouso != null ? "Real" : "Estimado"}</span>
        </span>
        <span className="text-right">
          <strong className="block break-words text-base tracking-tight">{item.destino || "—"}</strong>
          <span className="block text-sm font-semibold tabular-nums">{chegada != null ? horaAgenda(new Date(chegada).toISOString()) : "—"}</span>
          <span className="block text-xs text-muted-foreground">{legendaChegada}{outroDia ? " · " + dataAgenda(new Date(chegada).toISOString()) : ""}</span>
        </span>
      </span>

      <span className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
        <strong className="text-foreground">{item.matricula_registro || "Sem aeronave"}</strong>
        <span className="min-w-0 break-words">{tripulacao.length ? tripulacao.join(" / ") : "Tripulação não informada"}</span>
        <span className="ml-auto shrink-0">UTC/Zulu</span>
      </span>
    </button>
  );
}

export function LinhaVooConfirmado({ item, aoAbrir }: { item: SolicitacaoVooInterna; aoAbrir: (item: SolicitacaoVooInterna) => void }) {
  const origem = item.perna_atual_origem || item.origem;
  const destino = item.perna_atual_destino || item.destino;
  const partida = item.perna_atual_horario_dep || item.horario_previsto_agendamento;
  const pouso = item.perna_atual_horario_pouso;
  const tripulacao = [item.piloto_nome, item.copiloto_nome].filter(Boolean);

  return (
    <button type="button" onClick={() => aoAbrir(item)} className="agenda-panel agenda-flight w-full p-3 text-left sm:px-4">
      <span className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
          <strong>{item.numero_voo || "Sem número"}</strong>
          <time dateTime={item.data_agendada.slice(0, 10)} className="text-xs tabular-nums text-muted-foreground">{dataAgenda(item.data_agendada)}</time>
        </span>
        <span className="flex items-center gap-2">
          <StatusAgenda item={item} />
          <ChevronRight size={16} className="text-muted-foreground" aria-hidden />
        </span>
      </span>

      <span className="grid grid-cols-[minmax(0,1fr)_minmax(48px,1.2fr)_minmax(0,1fr)] items-center gap-2 sm:gap-5">
        <span>
          <strong className="block break-words text-base tracking-tight">{origem || "—"}</strong>
          <span className="block text-sm font-semibold tabular-nums">{horaAgenda(partida)}</span>
          <span className="block text-xs text-muted-foreground">{item.perna_atual_horario_dep ? "Partida registrada" : "Partida prevista"}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[color:var(--app-info)]" aria-hidden>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
          <span className="flex-1 border-t border-dashed border-current" />
          <Plane size={15} className="shrink-0 rotate-45" />
          <span className="flex-1 border-t border-dashed border-current" />
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
        </span>
        <span className="text-right">
          <strong className="block break-words text-base tracking-tight">{destino || "—"}</strong>
          <span className="block text-sm font-semibold tabular-nums">{horaAgenda(pouso)}</span>
          <span className="block text-xs text-muted-foreground">{pouso ? "Chegada registrada" : "Chegada não registrada"}</span>
        </span>
      </span>

      <span className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
        <strong className="text-foreground">{item.matricula_registro || "Sem aeronave"}</strong>
        <span className="min-w-0 break-words">{tripulacao.length ? tripulacao.join(" / ") : "Tripulação não informada"}</span>
        <span className="ml-auto shrink-0">UTC/Zulu</span>
      </span>
    </button>
  );
}

function ContagemRegressiva({ alvo }: { alvo: number | null }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  if (alvo == null) return null;
  const restante = alvo - agora;
  if (restante <= 0) return <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Hourglass size={12} aria-hidden />Data passada</span>;
  const minutos = Math.floor(restante / 60000);
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  const texto = dias > 0 ? `${dias}d ${horas}h` : horas > 0 ? `${horas}h ${String(minutos % 60).padStart(2, "0")}min` : `${minutos % 60}min`;
  return <span className="flex items-center gap-1 text-xs font-semibold tabular-nums text-[color:var(--app-warning)]"><Hourglass size={12} aria-hidden />{texto}</span>;
}

export function LinhaSolicitacaoPendente({ item, aoAbrir, planos = [] }: { item: SolicitacaoVooInterna; aoAbrir: (item: SolicitacaoVooInterna) => void; planos?: PlanoVooSalvo[] }) {
  const plano = planoAgenda(planos, item);
  const inicio = instanteAgenda(item.data_agendada, item.horario_previsto_agendamento);
  const minPlano = Number(plano?.payload?.minutos_voo);
  const minutos = inicio != null && Number.isFinite(minPlano) && minPlano > 0 ? minPlano : null;
  const chegada = inicio != null && minutos != null ? new Date(inicio + minutos * 60000).toISOString() : null;
  const cliente = item.cliente_razao_social || item.socio_nome || item.cliente_emprestimo_nome || item.socio_emprestimo_nome || "Cliente não informado";

  return (
    <div className="agenda-panel flex items-center gap-3 p-3 sm:px-4">
      <button type="button" onClick={() => aoAbrir(item)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
        <span className="w-44 shrink-0">
          <span className="block text-[10px] font-semibold tracking-wider text-muted-foreground">{dataAgenda(item.criado_em)}</span>
          <strong className="block truncate text-base tracking-tight">{cliente}</strong>
          <span className="block truncate text-xs text-muted-foreground">{item.matricula_registro || "—"}</span>
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span className="shrink-0 text-center">
            <span className="block text-sm font-bold tabular-nums">{horaAgenda(item.horario_previsto_agendamento)}</span>
            <span className="block text-xs font-semibold">{item.origem || "—"}</span>
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[color:var(--app-info)]" aria-hidden>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
            <span className="flex-1 border-t border-dashed border-current" />
            <Plane size={15} className="shrink-0 rotate-45" />
            <span className="flex-1 border-t border-dashed border-current" />
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
          </span>
          <span className="shrink-0 text-center">
            <span className="block text-sm font-bold tabular-nums">{horaAgenda(chegada)}</span>
            <span className="block text-xs font-semibold">{item.destino || "—"}</span>
          </span>
        </span>
      </button>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Reprovar solicitação" title="Reprovar solicitação" onClick={() => aoAbrir(item)} className="agenda-control grid h-9 w-9 place-items-center p-0"><X size={16} aria-hidden /></button>
          <button type="button" className={botaoAgenda} onClick={() => aoAbrir(item)}>Aprovar</button>
        </div>
        <ContagemRegressiva alvo={inicio} />
      </div>
    </div>
  );
}

export function ListaAgenda({ itens, filtro, aoFiltro, aoAbrir, aoNovo, carregando }: { itens: SolicitacaoVooInterna[]; filtro: FiltroAgenda; aoFiltro: (f: FiltroAgenda) => void; aoAbrir: (v: SolicitacaoVooInterna) => void; aoNovo: () => void; carregando: boolean }) {
  const voos = filtrarAgenda(itens, filtro, hojeBrasilia());
  const { data: planos = [] } = useQuery({ queryKey:["agenda-shell-planos"],queryFn:buscarPlanosVoo,staleTime:30000 });
  const filtros = [{ id:"todos", label:"Todos" }, { id:"dia", label:"Hoje" }, { id:"confirmados", label:"Confirmados" }, { id:"pendentes", label:"Pendentes" }] as const;
  return (
    <section className="mx-auto max-w-5xl space-y-3">
      <div className={cardAgenda + " flex flex-wrap items-center justify-between gap-2.5 p-2.5"}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar agendamentos">
          {filtros.map(f => (
            <button key={f.id} type="button" aria-pressed={filtro === f.id} className="agenda-control dark:aria-pressed:!border-[rgba(69,126,168,1)] dark:aria-pressed:!bg-accent dark:aria-pressed:!text-[rgba(195,211,228,1)] dark:aria-pressed:!shadow-[inset_0_0_0_1px_rgba(51,69,87,1)]" onClick={() => aoFiltro(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" className={botaoAgenda} onClick={aoNovo}><Plus size={16} aria-hidden /> Novo agendamento</button>
      </div>
      <div className="space-y-2">{voos.map(item => statusNormalizado(item.status) === "pendente" ? <LinhaSolicitacaoPendente key={item.id} item={item} aoAbrir={aoAbrir} planos={planos} /> : statusNormalizado(item.status) === "aprovada" ? <LinhaVooConfirmado key={item.id} item={item} aoAbrir={aoAbrir} /> : <LinhaAgenda key={item.id} item={item} aoAbrir={aoAbrir} planos={planos} />)}</div>
      {carregando ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Carregando agendamentos…</p> :
        voos.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhum agendamento neste filtro.</p>}
    </section>
  );
}

export function HistoricoAgenda({ itens, clientes, socios, aoAbrir, carregando, clienteSelecionado, aoSelecionarCliente }: { itens: SolicitacaoVooInterna[]; clientes: { id: string; nome: string }[]; socios: { id: string; cliente_id?: string | null }[]; aoAbrir: (v: SolicitacaoVooInterna) => void; carregando: boolean; clienteSelecionado: string | null; aoSelecionarCliente: (id: string | null) => void }) {
  const grupos = agruparHistoricoAgenda(itens, clientes, socios);
  const grupo = grupos.find(([id]) => id === clienteSelecionado)?.[1];
  const { data: planos = [] } = useQuery({ queryKey:["agenda-shell-planos"],queryFn:buscarPlanosVoo,staleTime:30000,enabled:Boolean(grupo) });
  return <section className="mx-auto max-w-5xl space-y-2.5">
    {clienteSelecionado ? <><button type="button" onClick={() => aoSelecionarCliente(null)} className="agenda-control"><ArrowLeft size={14} className="mr-1 inline"/> Voltar aos clientes</button><h2 className="py-1 text-lg font-bold">{grupo?.nome || "Cliente"} <span className="text-xs font-normal text-muted-foreground">· {grupo?.reservas.length || 0} solicitação(ões)</span></h2>{grupo?.reservas.map(reserva => <article key={reserva.id} className={cardAgenda+" space-y-2 p-2.5 sm:p-3"}>
      <LinhaAgenda item={reserva.solicitacao} aoAbrir={aoAbrir} planos={planos}/>
      {reserva.agendamentos.filter(item => item.id !== reserva.solicitacao.id).length > 0 && <div className="ml-2 space-y-2 border-l-2 border-[color:var(--app-info)]/30 pl-2 sm:ml-4 sm:pl-3" aria-label="Outros agendamentos da mesma solicitação">
        {reserva.agendamentos.filter(item => item.id !== reserva.solicitacao.id).map(item => <LinhaAgenda key={item.id} item={item} aoAbrir={aoAbrir} planos={planos}/>)}
      </div>}
    </article>)}{!grupo?.reservas.length && <p className="py-6 text-sm text-muted-foreground">Nenhum voo neste cliente.</p>}</> :
    <>{grupos.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {grupos.map(([id, g]) => <button type="button" key={id} onClick={() => aoSelecionarCliente(id)} aria-label={`Abrir pasta de ${g.nome}, ${g.reservas.length} ${g.reservas.length === 1 ? "solicitação" : "solicitações"}`} className={cardAgenda+" agenda-flight flex min-h-28 flex-col items-center justify-center gap-2 p-3 text-center transition-colors hover:border-[color:var(--app-info)] sm:min-h-32 sm:p-4"}>
        <Folder size={36} strokeWidth={1.7} className="shrink-0 fill-[color:var(--app-info)] text-[color:var(--app-info)]" aria-hidden />
        <span className="line-clamp-2 w-full break-words text-sm font-semibold">{g.nome}</span>
        <span className="text-xs font-normal text-muted-foreground">{g.reservas.length} {g.reservas.length === 1 ? "solicitação" : "solicitações"}</span>
      </button>)}
    </div>}{!grupos.length && <p className="py-10 text-center text-sm text-muted-foreground">{carregando ? "Carregando histórico…" : "Nenhum voo no histórico."}</p>}</>}
  </section>;
}

export function AoVivoAgenda({ voos, carregando, erro, atualizado, itens, aoAbrir }: { voos: VooEmOperacao[]; carregando: boolean; erro: string | null; atualizado: string | null; itens: SolicitacaoVooInterna[]; aoAbrir: (v: SolicitacaoVooInterna) => void }) {
  const [id, setId] = useState<string | null>(null);
  const operacoes = new Map<string, { voo?: VooEmOperacao; item?: SolicitacaoVooInterna }>(
    voos.map(voo => [voo.id, { voo, item: itens.find(item => item.id === voo.id) }]),
  );
  for (const item of itens) {
    if (item.solicitacao_origem_id || operacoes.has(item.id)) continue;
    const emOperacao = ["acionado", "decolado", "em_voo", "em_rota", "em_solo", "pousado"].includes(statusNormalizado(item.status));
    if (emOperacao || (statusNormalizado(item.status) === "aprovada" && Number(item.jornadas_abertas) > 0)) {
      operacoes.set(item.id, { item });
    }
  }
  const chave = id && operacoes.has(id) ? id : operacoes.keys().next().value;
  const selecionada = chave ? operacoes.get(chave) : undefined;
  const voo = selecionada?.voo;
  const item = selecionada?.item;
  const sinal = Boolean(voo && !erro && vooComSinalNoAr(voo));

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
            <p className="text-xs text-muted-foreground">{sinal ? "Sinal ADS-B em voo" : "Sem posição ao vivo confirmada"}</p>
          </div>
          {item && <button type="button" className={botaoAgenda} onClick={() => aoAbrir(item)}>
            Abrir operação <ChevronRight size={15} aria-hidden />
          </button>}
        </div>
        {voo && <Suspense fallback={<p role="status">Carregando mapa…</p>}>
          <MapaAoVivo key={voo.id} voo={voo} historico={!sinal} altura={400} />
        </Suspense>}
      </div>
    </div>}
  </section>;
}
