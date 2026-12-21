import { StatusAgenda } from "./ListaAgendaOperacional";
import { useQuery } from "@tanstack/react-query";
import { horaAgenda, instanteAgenda, planoAgenda, statusLinhaAgenda, statusOperacionalAgenda, trechoExibidoAgenda } from "./agendaOperacionalModel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { hojeBrasilia } from "@/lib/agendamentos-hoje";
import {
  carregarFotoTripulante,
  buscarPlanosVoo,
  type AeronaveAgendamento,
  type SolicitacaoVooInterna,
  type TripulanteAgendamento,
} from "@/lib/colaborador-api";
import {
  CLASSE_TOM_STATUS,
  acoesVooProgramado,
  vooNaoEncerradoAgenda,
  vooVisivelNoPeriodo,
  vooVisivelForaDoPeriodo,
  ordenarPorDataHorario,
  rotuloStatusAgenda,
  urgenciaVoo,
} from "@/components/agendamento/agendamentoFluxo";
import { precisaConcluirChecklist } from "./agendamentoCardFlow";
import { MenuOpcoesAgenda } from "./MenuOpcoesAgenda";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Hourglass, List, Plane, Plus, Search, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

type CalendarioAgendamentoProps = {
  mes: Date;
  semana: Date;
  dias: Date[];
  visao: VisaoEscala;
  confirmados: SolicitacaoVooInterna[];
  pendentes: SolicitacaoVooInterna[];
  aeronaves: AeronaveAgendamento[];
  tripulantes: TripulanteAgendamento[];
  aoEscalar: (item: SolicitacaoVooInterna) => void;
  aoHorarios: (item: SolicitacaoVooInterna) => void;
  aoNovoTrecho: (item: SolicitacaoVooInterna) => void;
  aoEncerrarOperacao: (item: SolicitacaoVooInterna) => void;
  aoMudarMes: (delta: number) => void;
  aoMudarSemana: (delta: number) => void;
  aoMudarVisao: (visao: VisaoEscala) => void;
  buscaVoo: string;
  aoMudarBuscaVoo: (busca: string) => void;
  aoNavegarParaData: (data: string) => void;
  aoAbrir: (item: SolicitacaoVooInterna, acao?: "aprovar" | "horarios" | null) => void;
  aoRecusar: (item: SolicitacaoVooInterna) => void;
  /** Abre o cadastro de novo agendamento; recebe a data quando o clique veio de um dia do calendário. */
  aoNovoAgendamento: (data?: string) => void;
};

export type VisaoEscala = "semanal" | "mensal";
type FiltroPeriodoAgenda = "Pendentes" | "Hoje" | "Amanhã" | "Próximos 7 dias" | "Esta semana" | "Em aberto";

const PERIODOS: FiltroPeriodoAgenda[] = ["Pendentes", "Hoje", "Amanhã", "Próximos 7 dias", "Esta semana", "Em aberto"];
const PERIODOS_VISIVEIS = PERIODOS;
const nomesMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const nomesDias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function dataIso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

/** Soma dias a uma data ISO sem depender do fuso do navegador. */
function somarDias(iso: string, dias: number) {
  const data = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

function formatarHora(valor: string | null | undefined) {
  if (!valor) return "--:--";
  const texto = String(valor).trim();
  const parte = texto.match(/(?:T|\s|^)(\d{1,2}):(\d{2})/);
  return parte ? `${parte[1].padStart(2, "0")}:${parte[2]}` : texto.slice(0, 5);
}

function formatarData(valor: string | null | undefined) {
  if (!valor) return "—";
  const data = new Date(`${valor.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(data.getTime())
    ? valor
    : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
}

function iniciais(nome: string) {
  return nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0] || "").join("").toLocaleUpperCase("pt-BR");
}

function AvatarTripulanteMini({ id, nome, tripulantes }: {
  id?: string | null;
  nome?: string | null;
  tripulantes: TripulanteAgendamento[];
}) {
  const tripulante = tripulantes.find((item) => item.id === id);
  const tripulanteId = tripulante?.id;
  const origem = tripulante?.origem;
  const urlAvatar = tripulante?.url_avatar;
  const fotoUrl = tripulante?.foto_url;
  const [foto, setFoto] = useState<string | null>(null);

  useEffect(() => {
    setFoto(null);
    if (!tripulanteId || !origem || (!fotoUrl && !urlAvatar)) return;
    let ativo = true;
    let objectUrl: string | null = null;
    if (urlAvatar && /^https?:\/\//i.test(urlAvatar)) {
      setFoto(urlAvatar);
      return;
    }
    void carregarFotoTripulante(tripulanteId, origem)
      .then((blob) => {
        if (!ativo) return;
        objectUrl = URL.createObjectURL(blob);
        setFoto(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [tripulanteId, origem, fotoUrl, urlAvatar]);

  const texto = nome || tripulante?.nome_completo || "";
  return foto ? (
    <img
      src={foto}
      alt=""
      className="h-5 w-5 shrink-0 rounded-full border-2 border-card object-cover"
    />
  ) : (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-card bg-sky-100 text-[7px] font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-200">
      {iniciais(texto) || "?"}
    </span>
  );
}

function LinhaRotaTracejada({ compacto = false }: { compacto?: boolean }) {
  return <span aria-hidden="true" className={`relative flex min-w-10 flex-1 items-center justify-center text-primary ${compacto ? "mx-1" : "mx-2"}`}>
    <span className="size-2 shrink-0 rounded-full bg-current" />
    <span className="w-full border-t-2 border-dotted border-current opacity-45" />
    <Plane size={16} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45" />
    <span className="size-2 shrink-0 rounded-full bg-current" />
  </span>;
}

function RotaAgenda({ origem, destino, dep, pouso }: { origem?: string | null; destino?: string | null; dep?: string | null; pouso?: string | null }) {
  return <span className="flex w-full min-w-0 items-center gap-2 py-2">
    <span className="grid shrink-0 gap-0.5"><strong className="text-base font-bold tabular-nums text-foreground">{horaAgenda(dep)}</strong><span className="text-xs font-semibold text-muted-foreground">{origem || "—"}</span></span>
    <LinhaRotaTracejada />
    <span className="grid shrink-0 gap-0.5 text-right"><strong className="text-base font-bold tabular-nums text-foreground">{horaAgenda(pouso)}</strong><span className="text-xs font-semibold text-muted-foreground">{destino || "—"}</span></span>
  </span>;
}

function dadosHorariosLinha(flight: SolicitacaoVooInterna) {
  const trecho = trechoExibidoAgenda(flight);
  const original = !flight.solicitacao_origem_id && Boolean(flight.trecho_agendado_origem);
  const corresponde = flight.perna_atual_origem === trecho.origem && flight.perna_atual_destino === trecho.destino;
  const dep = original ? flight.trecho_agendado_dep : corresponde || flight.solicitacao_origem_id ? flight.perna_atual_horario_dep : null;
  const pouso = original ? flight.trecho_agendado_pouso : corresponde || flight.solicitacao_origem_id ? flight.perna_atual_horario_pouso : null;
  const inicio = instanteAgenda(flight.data_agendada, dep);
  const fim = instanteAgenda(flight.data_agendada, pouso);
  return { dep, pouso, previsto: flight.horario_previsto_agendamento, duracao: inicio != null && fim != null && fim >= inicio ? (fim - inicio) / 60000 : null };
}

function HorarioComparadoAgenda({ previsto, real }: { previsto?: string | null; real?: string | null }) {
  return <span className="inline-flex flex-col items-start gap-0.5 whitespace-nowrap tabular-nums">
    {previsto && <span className="text-muted-foreground">{horaAgenda(previsto)} (prev.)</span>}
    {real && <strong className="text-foreground">{horaAgenda(real)}</strong>}
    {!previsto && !real && <span>—</span>}
  </span>;
}

export function CalendarioAgendamento({
  mes,
  semana,
  dias,
  visao,
  confirmados,
  pendentes,
  tripulantes,
  aoEscalar,
  aoHorarios,
  aoNovoTrecho,
  aoEncerrarOperacao,
  buscaVoo,
  aoMudarBuscaVoo,
  aoNavegarParaData,
  aoMudarMes,
  aoMudarSemana,
  aoMudarVisao,
  aoAbrir,
  aoRecusar,
  aoNovoAgendamento,
}: CalendarioAgendamentoProps) {
  const [modoExibicao, setModoExibicao] = useState<"lista-periodos" | "grade-calendario">("lista-periodos");
  const [periodoFiltro, setPeriodoFiltro] = useState<FiltroPeriodoAgenda>("Hoje");
  const abriuPendentesInicialmente = useRef(false);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const [mostrarBusca, setMostrarBusca] = useState(false);

  const hoje = hojeBrasilia();
  const amanha = somarDias(hoje, 1);
  const em7dias = somarDias(hoje, 7);

  const todosVoos = useMemo(() => {
    const termo = buscaVoo.trim().toLocaleLowerCase("pt-BR");
    const porId = new Map<string, SolicitacaoVooInterna>();
    [...confirmados, ...pendentes].forEach((voo) => porId.set(voo.id, voo));
    return [...porId.values()].filter((voo) => {
      if (!termo) return true;
      const texto = [voo.numero_voo, voo.matricula_registro, voo.origem, voo.destino, voo.cliente_razao_social, voo.socio_nome, voo.codigo_cliente]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return texto.includes(termo);
    });
  }, [confirmados, pendentes, buscaVoo]);

  const intervaloDoPeriodo = (periodo: FiltroPeriodoAgenda): [string, string] =>
    periodo === "Hoje"
      ? [hoje, hoje]
      : periodo === "Amanhã"
        ? [amanha, amanha]
        : periodo === "Próximos 7 dias"
          ? [amanha, em7dias]
          : periodo === "Esta semana"
            ? (() => {
                const inicioSemana = somarDias(hoje, -((new Date(`${hoje}T00:00:00Z`).getUTCDay() + 6) % 7));
                return [inicioSemana, somarDias(inicioSemana, 6)];
              })()
            : ["2000-01-01", "9999-12-31"];

  const voosPorPeriodo = useMemo(() => {
    const resultado = {} as Record<FiltroPeriodoAgenda, SolicitacaoVooInterna[]>;
    PERIODOS.forEach((periodo) => {
      if (periodo === "Pendentes") {
        resultado[periodo] = ordenarPorDataHorario(
          todosVoos.filter((voo) => voo.status === "pendente" && !voo.solicitacao_origem_id),
        );
        return;
      }
      const [de, ate] = intervaloDoPeriodo(periodo);
      const filtrados = periodo === "Em aberto"
        ? todosVoos.filter((voo) => voo.status !== "pendente" && vooNaoEncerradoAgenda(voo))
        : todosVoos.filter((voo) => voo.status !== "pendente" && vooVisivelNoPeriodo(voo, de, ate));
      resultado[periodo] = ordenarPorDataHorario(filtrados);
    });
    return resultado;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todosVoos, hoje]);

  const voosDoPeriodo = voosPorPeriodo[periodoFiltro];
  const abrirVooProgramado = (voo: SolicitacaoVooInterna) =>
    aoAbrir(voo, voo.status === "pendente" ? "aprovar" : null);
  const { data: planos = [] } = useQuery({ queryKey: ["agenda-shell-planos"], queryFn: buscarPlanosVoo, staleTime: 30_000 });
  function chegadaPrevista(voo: SolicitacaoVooInterna) {
    const trecho = trechoExibidoAgenda(voo);
    if (trecho.origem !== voo.origem || trecho.destino !== voo.destino) return null;
    const inicio = instanteAgenda(voo.data_agendada, voo.horario_previsto_agendamento);
    const minutos = Number(planoAgenda(planos, voo)?.payload?.minutos_voo);
    return inicio != null && Number.isFinite(minutos) && minutos > 0 ? new Date(inicio + minutos * 60000).toISOString() : null;
  }

  const nomeTripulante = (id?: string | null, nome?: string | null) =>
    nome || tripulantes.find((tripulante) => tripulante.id === id)?.nome_completo || "";

  const voosEscalados = useMemo(() => {
    const vooPorId = new Map(todosVoos.map((item) => [item.id, item]));
    const aprovados = todosVoos.filter((voo) => {
      const raiz = vooPorId.get(voo.solicitacao_origem_id || voo.id) ?? voo;
      const statusTrecho = statusLinhaAgenda(voo, raiz);
      if (["jornada_encerrada", "trecho_encerrado", "encerrada", "encerrado", "concluida", "concluido"].includes(statusTrecho)) return false;
      const status = statusOperacionalAgenda(voo);
      const temTripulacao = Boolean(voo.piloto_id || voo.piloto_nome || voo.copiloto_id || voo.copiloto_nome);
      return ["aprovada", "aprovado", "confirmada", "confirmado", "escalada", "escalado", "acionado", "em_solo", "em_voo", "em_rota", "decolado"].includes(status) && temTripulacao;
    });
    const futurosOuHoje = aprovados.filter((voo) => (voo.data_fim || voo.data_agendada).slice(0, 10) >= hoje);
    const base = futurosOuHoje.length ? futurosOuHoje : aprovados;
    return ordenarPorDataHorario(base).slice(0, 4);
  }, [todosVoos, hoje]);

  const voosPendentes = useMemo(
    () => ordenarPorDataHorario(todosVoos.filter((voo) => voo.status === "pendente" && !voo.solicitacao_origem_id)),
    [todosVoos],
  );

  useEffect(() => {
    if (abriuPendentesInicialmente.current || !voosPendentes.length) return;
    abriuPendentesInicialmente.current = true;
    setPeriodoFiltro("Pendentes");
  }, [voosPendentes.length]);

  const eventosPorDia = useMemo(() => {
    const mapa = new Map<string, SolicitacaoVooInterna[]>();
    todosVoos.forEach((item) => {
      const inicio = item.data_agendada.slice(0, 10);
      const fim = (item.data_fim || item.data_agendada).slice(0, 10);
      for (let dia = inicio, i = 0; dia <= fim && i < 31; dia = somarDias(dia, 1), i++) {
        mapa.set(dia, [...(mapa.get(dia) || []), item]);
      }
    });
    mapa.forEach((lista, chave) => mapa.set(chave, ordenarPorDataHorario(lista)));
    return mapa;
  }, [todosVoos]);

  const diasVisao =
    visao === "semanal"
      ? Array.from({ length: 7 }, (_, i) => new Date(semana.getFullYear(), semana.getMonth(), semana.getDate() + i))
      : dias;
  const ultimoDiaVisao = diasVisao[diasVisao.length - 1];
  const inicioDaGrade = diasVisao[0] ? dataIso(diasVisao[0]) : hoje;
  const fimDaGrade = ultimoDiaVisao ? dataIso(ultimoDiaVisao) : hoje;
  const voosForaDaGrade = useMemo(
    () => ordenarPorDataHorario(todosVoos.filter((voo) => vooVisivelForaDoPeriodo(voo, inicioDaGrade, fimDaGrade))),
    [todosVoos, inicioDaGrade, fimDaGrade],
  );

  const rotuloPeriodoCalendario =
    visao === "semanal"
      ? `${diasVisao[0].getDate()} ${nomesMeses[diasVisao[0].getMonth()].slice(0, 3)} – ${diasVisao[6].getDate()} ${nomesMeses[diasVisao[6].getMonth()].slice(0, 3)} ${diasVisao[6].getFullYear()}`
      : `${nomesMeses[mes.getMonth()]} ${mes.getFullYear()}`;

  return (
    <div className="space-y-4">
      {modoExibicao === "lista-periodos" && (
        <section aria-labelledby="agenda-aprovados-escalados" className="space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="agenda-aprovados-escalados" className="text-sm font-bold tracking-tight text-foreground">
                Aprovados e escalados
              </h2>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Tripulação definida e confirmada
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setPeriodoFiltro("Em aberto"); requestAnimationFrame(() => document.getElementById("agenda-voos-programados")?.scrollIntoView({ block: "start", behavior: "auto" })); }}
              className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[10px] font-semibold text-sky-600 transition-colors hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
            >
              Ver todos <ArrowRight size={12} aria-hidden />
            </button>
          </div>

          {voosEscalados.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {voosEscalados.map((flight) => {
                const trecho = trechoExibidoAgenda(flight);
                const operacaoRaiz = [...confirmados, ...pendentes].find(
                  (item) => item.id === (flight.solicitacao_origem_id || flight.id),
                ) ?? flight;
                const pilotoNome = nomeTripulante(flight.piloto_id, flight.piloto_nome);
                const copilotoNome = nomeTripulante(flight.copiloto_id, flight.copiloto_nome);
                const equipe = [
                  { id: flight.piloto_id, nome: pilotoNome },
                  ...(copilotoNome ? [{ id: flight.copiloto_id, nome: copilotoNome }] : []),
                ];
                return (
                  <button
                    key={flight.id}
                    type="button"
                    onClick={() => aoAbrir(flight)}
                    className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/60 hover:bg-accent/20"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Plane size={20} aria-hidden /></span>
                          <span className="min-w-0">
                            <strong className="block break-words text-base font-bold text-foreground">{flight.matricula_registro || "A definir"}</strong>
                            <span className="block text-xs font-bold text-primary">{flight.numero_voo || "Voo a gerar"}</span>
                          </span>
                        </span>
                        <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-semibold text-foreground">{formatarData(flight.data_agendada)}</span>
                      </div>
                      <p className="mt-2 truncate text-sm font-medium text-foreground">{flight.socio_nome || flight.cliente_razao_social || "Titular não informado"}</p>
                      <RotaAgenda {...trecho} pouso={trecho.pouso || chegadaPrevista(flight)} />
                    </div>

                    <div className="mt-2.5 flex min-w-0 items-center justify-between gap-1.5 border-t border-border/70 pt-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="flex shrink-0 -space-x-1.5">
                          {equipe.map((tripulante, index) => (
                            <AvatarTripulanteMini
                              key={`${flight.id}-${tripulante.id || index}`}
                              id={tripulante.id}
                              nome={tripulante.nome}
                              tripulantes={tripulantes}
                            />
                          ))}
                        </span>
                        <span className="min-w-0 truncate text-xs text-muted-foreground">
                          {equipe.map((tripulante) => tripulante.nome.split(/\s+/)[0]).filter(Boolean).join(" · ")}
                        </span>
                      </div>
                      <StatusAgenda item={flight} trecho operacao={operacaoRaiz} />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-sky-500/30 bg-card/70 px-4 py-5 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                Nenhum voo aprovado com tripulação escalada.
              </p>
            </div>
          )}
        </section>
      )}

      <section id="agenda-voos-programados" className="agenda-programados overflow-hidden rounded-xl border border-[rgba(78,92,117,0.77)] bg-card shadow-2xs">
        {modoExibicao === "lista-periodos" ? (
          <div className="border-b border-border px-3.5 py-3 sm:px-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-foreground">Voos programados</h2>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {voosDoPeriodo.length}{" "}
                  {periodoFiltro === "Pendentes"
                    ? voosDoPeriodo.length === 1 ? "solicitação pendente" : "solicitações pendentes"
                    : voosDoPeriodo.length === 1 ? "voo" : "voos"}{" "}
                  {periodoFiltro === "Pendentes"
                    ? "aguardando aprovação"
                    : periodoFiltro === "Hoje"
                    ? "para hoje"
                    : periodoFiltro === "Amanhã"
                      ? "para amanhã"
                      : periodoFiltro === "Esta semana"
                        ? "nesta semana"
                        : periodoFiltro === "Em aberto"
                          ? "em aberto, de qualquer data"
                          : "nos próximos 7 dias"}
                </p>
              </div>

              <div className="agenda-periodo-toolbar flex flex-wrap items-center justify-start gap-1.5 md:-my-[15px] md:mx-[42px] md:gap-[25px] md:py-[11px]">
                <button
                  type="button"
                  aria-label={mostrarBusca ? "Fechar busca" : "Buscar voos"}
                  title={mostrarBusca ? "Fechar busca" : "Buscar voos"}
                  onClick={() => setMostrarBusca((aberta) => !aberta)}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-colors ${
                    mostrarBusca
                      ? "border-sky-500/50 bg-sky-500/10 text-sky-600 dark:text-sky-400"
                      : "border-border bg-card text-muted-foreground hover:border-sky-500/40 hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <Search size={13} aria-hidden />
                </button>
                <div
                  role="group"
                  aria-label="Período dos voos"
                  className="agenda-periodos flex items-center gap-0.5 rounded-full border border-border bg-muted/60 p-0.5"
                >
                  {PERIODOS_VISIVEIS.map((periodo) => {
                    const ativo = periodoFiltro === periodo;
                    return (
                      <button
                        key={periodo}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setPeriodoFiltro(periodo)}
                        className={`h-6 whitespace-nowrap rounded-full px-2.5 text-[10px] transition-colors ${
                          ativo
                            ? "bg-sky-700 font-bold text-white shadow-xs dark:bg-sky-500 dark:text-slate-950"
                            : "font-medium text-slate-700 hover:text-slate-950 dark:font-normal dark:text-muted-foreground dark:hover:text-foreground"
                        }`}
                      >
                        <span>{periodo}</span>
                        {periodo === "Pendentes" && voosPendentes.length > 0 && (
                          <span
                            aria-label={`${voosPendentes.length} voo${voosPendentes.length === 1 ? "" : "s"} pendente${voosPendentes.length === 1 ? "" : "s"}`}
                            className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-4 text-white shadow-sm"
                          >
                            {voosPendentes.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Ver calendário"
                  title="Ver calendário"
                  onClick={() => setModoExibicao("grade-calendario")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-sky-500/40 hover:bg-accent hover:text-foreground"
                >
                  <CalendarDays size={13} aria-hidden />
                </button>
              </div>
            </div>

            {mostrarBusca && (
              <Input
                autoFocus
                value={buscaVoo}
                onChange={(event) => aoMudarBuscaVoo(event.target.value)}
                placeholder="Buscar voo, rota, matrícula ou titular"
                aria-label="Buscar na agenda"
                className="mt-2.5 h-8 rounded-lg border-border bg-background text-xs"
              />
            )}
          </div>
        ) : (
          <div className="space-y-2.5 border-b border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-base font-bold tracking-tight text-foreground">Grade do calendário</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Clique em um voo para abrir ou no “+” de um dia para agendar
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModoExibicao("lista-periodos")}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
              >
                <List size={14} className="text-sky-600 dark:text-sky-400" />
                Ver lista
              </button>
            </div>

            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-xs">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={buscaVoo}
                  onChange={(event) => aoMudarBuscaVoo(event.target.value)}
                  placeholder="Buscar voo, rota, matrícula ou titular"
                  aria-label="Buscar na agenda"
                  className="h-9 rounded-lg border-border bg-muted/40 pl-9 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex rounded-lg border border-border bg-muted/60 p-0.5 text-xs font-semibold text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => aoMudarVisao("semanal")}
                    className={`h-7 rounded-md px-2.5 transition-colors ${
                      visao === "semanal"
                        ? "bg-sky-600 text-white shadow-2xs dark:bg-sky-500 dark:text-slate-950"
                        : "hover:text-foreground"
                    }`}
                  >
                    Semana
                  </button>
                  <button
                    type="button"
                    onClick={() => aoMudarVisao("mensal")}
                    className={`h-7 rounded-md px-2.5 transition-colors ${
                      visao === "mensal"
                        ? "bg-sky-600 text-white shadow-2xs dark:bg-sky-500 dark:text-slate-950"
                        : "hover:text-foreground"
                    }`}
                  >
                    Mês
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Período anterior"
                    onClick={() => (visao === "semanal" ? aoMudarSemana(-1) : aoMudarMes(-1))}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="min-w-[130px] text-center text-xs font-bold text-foreground">
                    {rotuloPeriodoCalendario}
                  </span>
                  <button
                    type="button"
                    aria-label="Próximo período"
                    onClick={() => (visao === "semanal" ? aoMudarSemana(1) : aoMudarMes(1))}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <ChevronRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => aoNavegarParaData(hoje)}
                    className="h-8 rounded-lg border border-border px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                  >
                    Hoje
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {modoExibicao === "lista-periodos" && periodoFiltro === "Pendentes" && (
          <section aria-labelledby="agenda-solicitacoes-pendentes" className="border-b border-border">
            <div className="flex items-start justify-between gap-3 px-3.5 py-3 sm:px-4">
              <div>
                <h3 id="agenda-solicitacoes-pendentes" className="text-sm font-bold tracking-tight text-foreground">
                  Solicitações pendentes
                </h3>
              </div>
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                {voosPendentes.length} pendentes
              </span>
            </div>

            {voosPendentes.length ? (
              <div className="overflow-x-auto border-t border-border">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-muted text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3.5 py-2.5">Data</th>
                      <th className="px-3.5 py-2.5">Solicitação</th>
                      <th className="px-3.5 py-2.5">Rota</th>
                      <th className="px-3.5 py-2.5">Partida</th>
                      <th className="px-3.5 py-2.5">Tripulação</th>
                      <th className="px-3.5 py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {voosPendentes.map((flight) => {
                      const trecho = trechoExibidoAgenda(flight);
                      const titular = flight.socio_nome || flight.cliente_razao_social || "Titular não informado";
                      const equipe = [
                        { id: flight.piloto_id, nome: nomeTripulante(flight.piloto_id, flight.piloto_nome) },
                        { id: flight.copiloto_id, nome: nomeTripulante(flight.copiloto_id, flight.copiloto_nome) },
                      ].filter((tripulante) => tripulante.nome);
                      const urgencia = urgenciaVoo(flight.data_agendada, hoje);
                      const horaPrevista = flight.horario_previsto_agendamento
                        ? horaAgenda(flight.horario_previsto_agendamento)
                        : "";
                      const prazo = urgencia.atrasado
                        ? urgencia.rotulo
                        : urgencia.rotulo === "Voo hoje"
                          ? `hoje${horaPrevista ? ` ${horaPrevista}` : ""}`
                          : urgencia.rotulo === "Voo amanhã"
                            ? `amanhã${horaPrevista ? ` ${horaPrevista}` : ""}`
                            : `${formatarData(flight.data_agendada)}${horaPrevista ? ` ${horaPrevista}` : ""}`;
                      return (
                        <tr key={flight.id} className="text-xs">
                          <td className="whitespace-nowrap px-3.5 py-3 font-medium text-foreground">
                            {formatarData(flight.data_agendada)}
                          </td>
                          <td className="max-w-[240px] px-3.5 py-3">
                            <strong className="block truncate text-sm text-foreground">{titular}</strong>
                            <span className="block truncate text-[10px] text-muted-foreground">
                              {flight.numero_passageiros} pax · {flight.modelo || flight.matricula_registro || "Aeronave a definir"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3">
                            <span className="flex items-center gap-1 font-semibold text-foreground">
                              <span>{trecho.origem || "—"}</span>
                              <LinhaRotaTracejada compacto />
                              <span>{trecho.destino || "—"}</span>
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 font-bold tabular-nums text-foreground">
                            {horaAgenda(flight.horario_previsto_agendamento || trecho.dep)}
                          </td>
                          <td className="px-3.5 py-3">
                            {equipe.length ? (
                              <span className="flex items-center gap-2">
                                <span className="flex shrink-0 -space-x-1.5">
                                  {equipe.map((tripulante, index) => (
                                    <AvatarTripulanteMini
                                      key={`${flight.id}-${tripulante.id || index}`}
                                      id={tripulante.id}
                                      nome={tripulante.nome}
                                      tripulantes={tripulantes}
                                    />
                                  ))}
                                </span>
                                <span className="text-xs text-foreground">
                                  {equipe.map((tripulante) => tripulante.nome.trim().split(/\s+/)[0]).join(" · ")}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">A definir</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="flex flex-col items-end gap-1">
                              <span className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  aria-label="Recusar solicitação"
                                  title="Recusar solicitação"
                                  className="size-8 border-border text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                                  onClick={() => aoRecusar(flight)}
                                >
                                  <X size={15} aria-hidden />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-8 px-3 text-xs"
                                  onClick={() => aoAbrir(flight, "aprovar")}
                                >
                                  Aprovar
                                </Button>
                              </span>
                              <span className={`inline-flex items-center gap-1 text-[10px] font-medium ${urgencia.urgente || urgencia.atrasado ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
                                <Hourglass size={11} aria-hidden />
                                {prazo}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="border-t border-border px-4 py-5 text-center text-xs font-medium text-muted-foreground">
                Nenhuma solicitação aguardando aprovação.
              </p>
            )}
          </section>
        )}

        {modoExibicao === "lista-periodos" && periodoFiltro !== "Pendentes" && (
          <div className="my-[9px] overflow-x-auto py-[2px]">
            {voosDoPeriodo.length ? (
              <>
              <div className="agenda-voos-mobile">
                {voosDoPeriodo.map(flight => {
                  const trecho = trechoExibidoAgenda(flight);
                  const raiz = [...confirmados, ...pendentes].find(item => item.id === (flight.solicitacao_origem_id || flight.id)) ?? flight;
                  const acoes = acoesVooProgramado(flight, raiz);
                  return <article key={flight.id} className="agenda-voo-mobile">
                    <button type="button" className="agenda-voo-mobile-main" onClick={() => abrirVooProgramado(flight)}>
                      <span className="agenda-voo-mobile-meta"><strong>{flight.numero_voo || "Voo a gerar"}</strong><span>{flight.matricula_registro || "A definir"}</span></span>
                      <span className="agenda-voo-mobile-titular">{flight.socio_nome || flight.cliente_razao_social || "Titular não informado"}</span>
                      <RotaAgenda {...trecho} pouso={trecho.pouso || chegadaPrevista(flight)} /><span className="flex flex-wrap justify-between gap-2 text-xs text-foreground"><span>{nomeTripulante(flight.piloto_id, flight.piloto_nome).trim().split(/\s+/)[0] || "Tripulação a definir"}{nomeTripulante(flight.copiloto_id, flight.copiloto_nome) ? ` · ${nomeTripulante(flight.copiloto_id, flight.copiloto_nome).trim().split(/\s+/)[0]}` : ""}</span></span>
                      <span className="agenda-voo-mobile-meta"><span className="inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-xs font-bold text-sky-700 dark:text-sky-300">{formatarData(flight.data_agendada)}</span><StatusAgenda item={flight} trecho operacao={raiz} /></span>
                    </button>
                    <div className="agenda-voo-mobile-acoes">
                      {acoes.escalar && <button type="button" className="agenda-control" onClick={() => aoEscalar(flight)}>Escalar</button>}
                      <MenuOpcoesAgenda aoNovaPerna={acoes.agendarProxima ? () => aoNovoTrecho(raiz) : undefined} aoEncerrarOperacao={acoes.encerrarOperacao ? () => aoEncerrarOperacao(raiz) : undefined} aoRegistrarHorarios={acoes.registrarHorarios ? () => aoHorarios(flight) : undefined} aoAtualizarHorarios={acoes.atualizarHorarios ? () => aoHorarios(flight) : undefined} aoVerVoo={() => abrirVooProgramado(flight)} />
                    </div>
                  </article>;
                })}
              </div>
              <table className="agenda-voos-desktop w-full min-w-[940px] border-collapse text-left">
                <thead className="bg-muted text-[11px] font-semibold uppercase tracking-wider text-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Voo</th>
                    <th className="px-3.5 py-2.5 font-semibold">Rota</th>
                    <th className="px-3.5 py-2.5 font-semibold">Partida</th>
                    <th className="px-3.5 py-2.5 font-semibold">Chegada</th>
                    <th className="px-3.5 py-2.5 font-semibold">Tripulação</th>
                    <th className="px-3.5 py-2.5 font-semibold">Jornada</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {voosDoPeriodo.map((flight, indice) => {
                    const trecho = trechoExibidoAgenda(flight);
                    const operacaoRaiz = [...confirmados, ...pendentes].find(
                      (item) => item.id === (flight.solicitacao_origem_id || flight.id),
                    ) ?? flight;

                    const horarios = dadosHorariosLinha(flight);
                    const acoes = acoesVooProgramado(flight, operacaoRaiz);
                    const equipe = [{id: flight.piloto_id, nome: nomeTripulante(flight.piloto_id, flight.piloto_nome)}, {id: flight.copiloto_id, nome: nomeTripulante(flight.copiloto_id, flight.copiloto_nome)}].filter(p => p.nome);
                    const dia = flight.data_agendada.slice(0, 10);
                    const novoDia = indice === 0 || voosDoPeriodo[indice - 1].data_agendada.slice(0, 10) !== dia;
                    return (
                      <Fragment key={flight.id}>
                      {novoDia && <tr className="bg-muted/35"><th colSpan={8} scope="rowgroup" className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-primary">{new Date(dia + "T12:00:00Z").toLocaleDateString("pt-BR", {day:"2-digit",month:"short",weekday:"long",timeZone:"UTC"})}</th></tr>}
                      <tr className="text-sm transition-colors hover:bg-accent/40">
                        <td className="px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => abrirVooProgramado(flight)}
                            className="flex items-center gap-2.5 text-left"
                          >
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                              <Plane size={11} aria-hidden />
                            </span>
                            <span>
                              <strong className="block text-sm font-bold text-foreground">
                                {flight.numero_voo || "Voo a gerar"}
                              </strong>
                              <span className="text-xs font-semibold text-primary">{flight.matricula_registro || "A definir"}</span>
                            </span>
                          </button>
                        </td>

                        <td className="px-3.5 py-3"><span className="flex min-w-36 items-center gap-1 font-semibold"><span>{trecho.origem || "—"}</span><LinhaRotaTracejada compacto /><span>{trecho.destino || "—"}</span></span></td>
                        <td className="px-3.5 py-3"><HorarioComparadoAgenda previsto={horarios.previsto} real={horarios.dep} /></td>
                        <td className="px-3.5 py-3 font-semibold tabular-nums"><HorarioComparadoAgenda previsto={chegadaPrevista(flight)} real={horarios.pouso} /></td>
                        <td className="px-3.5 py-3"><span className="flex items-center gap-2"><span className="flex shrink-0 -space-x-1.5">{equipe.map((p, i) => <AvatarTripulanteMini key={p.id || i} id={p.id} nome={p.nome} tripulantes={tripulantes} />)}</span><span className="text-xs">{equipe.map(p => p.nome.trim().split(/\s+/)[0]).join(" · ") || "—"}</span></span></td>
                        <td className="px-3.5 py-3 text-xs whitespace-nowrap">{Number(operacaoRaiz.jornadas_abertas || 0) > 0 ? <span className="font-semibold text-primary">{operacaoRaiz.jornada_ativa_inicio ? formatarHora(operacaoRaiz.jornada_ativa_inicio) + " · " : ""}Em curso</span> : Number(operacaoRaiz.jornadas_encerradas || 0) > 0 ? "Encerrada" : "—"}</td>
                        <td className="px-3.5 py-2.5">
                          <StatusAgenda item={flight} trecho operacao={operacaoRaiz} />
                        </td>

                        <td className="px-3.5 py-2.5 text-right">
                          <div className="-mx-px flex items-center justify-start gap-1.5 px-px">
                            {acoes.escalar && (
                              <button type="button" className="agenda-control" onClick={() => aoEscalar(flight)}>
                                Escalar
                              </button>
                            )}
                            <MenuOpcoesAgenda
                              aoNovaPerna={acoes.agendarProxima ? () => aoNovoTrecho(operacaoRaiz) : undefined}
                              aoEncerrarOperacao={acoes.encerrarOperacao ? () => aoEncerrarOperacao(operacaoRaiz) : undefined}
                              aoRegistrarHorarios={acoes.registrarHorarios ? () => aoHorarios(flight) : undefined}
                              aoAtualizarHorarios={acoes.atualizarHorarios ? () => aoHorarios(flight) : undefined}
                              aoVerVoo={() => abrirVooProgramado(flight)}
                            />
                          </div>
                        </td>
                      </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-10 text-center">
                <CalendarDays size={28} className="text-muted-foreground/40" />
                <strong className="mt-2.5 block text-sm font-bold text-foreground">
                  {buscaVoo.trim()
                    ? "Nenhum voo encontrado para a busca"
                    : `Nenhum voo agendado em “${periodoFiltro}”`}
                </strong>
                <span className="mt-1 text-xs text-muted-foreground">
                  Escolha outro período acima ou cadastre um novo agendamento.
                </span>
                <Button
                  type="button"
                  onClick={() => aoNovoAgendamento()}
                  className="mt-3.5 h-8 gap-1.5 rounded-lg bg-sky-600 px-3 text-xs text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <Plus size={14} /> Novo agendamento
                </Button>
              </div>
            )}
          </div>
        )}

        {modoExibicao === "grade-calendario" && (
          <div className="space-y-3">
            {voosForaDaGrade.length > 0 && (
              <section aria-labelledby="agenda-operacoes-fora-periodo" className="overflow-hidden rounded-xl border border-sky-500/20 bg-card">
                <header className="border-b border-border px-3 py-2.5">
                  <h3 id="agenda-operacoes-fora-periodo" className="text-xs font-bold text-foreground">
                    Operações abertas fora do período
                  </h3>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {voosForaDaGrade.length} voo(s) com operação aberta ou checklist pendente
                  </p>
                </header>
                <div className="grid gap-1.5 p-2 sm:grid-cols-2">
                  {voosForaDaGrade.map((flight) => {
                    const checklistPendente = precisaConcluirChecklist(flight);
                    return (
                      <button
                        key={flight.id}
                        type="button"
                        onClick={() => aoAbrir(flight)}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-accent/40"
                      >
                        <span className="min-w-0">
                          <strong className="block truncate text-xs font-semibold text-foreground">
                            {flight.numero_voo || "Voo sem número"} · {flight.origem} → {flight.destino}
                          </strong>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {formatarData(flight.data_agendada)} · {flight.matricula_registro || "Aeronave não informada"}
                          </span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${
                          checklistPendente ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-sky-500/10 text-sky-700 dark:text-sky-300"
                        }`}>
                          {checklistPendente ? "Checklist pendente" : "Em operação"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-7 border-b border-border bg-muted/50 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {nomesDias.map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border">
                {diasVisao.map((dia) => {
                  const chave = dataIso(dia);
                  const eventos = eventosPorDia.get(chave) || [];
                  const ehHoje = chave === hoje;
                  const foraDoMes = visao === "mensal" && dia.getMonth() !== mes.getMonth();
                  return (
                    <div
                      key={chave}
                      className={`group min-h-[96px] p-1.5 transition-colors hover:bg-accent/40 ${
                        foraDoMes ? "bg-muted/20 opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-full font-mono text-xs font-bold ${
                            ehHoje
                              ? "bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950"
                              : "text-foreground"
                          }`}
                        >
                          {dia.getDate()}
                        </span>
                        <div className="flex items-center gap-1">
                          {eventos.length > 0 && (
                            <span className="rounded bg-sky-500/10 px-1.5 text-[10px] font-bold text-sky-600 dark:text-sky-400">
                              {eventos.length}
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label={`Novo agendamento em ${dia.toLocaleDateString("pt-BR")}`}
                            title="Agendar neste dia"
                            onClick={() => aoNovoAgendamento(chave)}
                            className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-sky-500/10 hover:text-sky-600 focus-visible:opacity-100 group-hover:opacity-100 dark:hover:text-sky-400"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 space-y-1">
                        {eventos.slice(0, 3).map((item) => {
                          const { tom } = rotuloStatusAgenda(statusOperacionalAgenda(item));
                          const continuacao = item.data_agendada.slice(0, 10) !== chave;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => aoAbrir(item)}
                              title={`${item.numero_voo || "Voo sem número"} · ${item.origem} → ${item.destino} · ${rotuloStatusAgenda(statusOperacionalAgenda(item)).rotulo}`}
                              className={`w-full truncate rounded border px-1.5 py-0.5 text-left font-mono text-[11px] leading-snug hover:brightness-95 ${CLASSE_TOM_STATUS[tom]}`}
                            >
                              {continuacao ? "↳ " : `${formatarHora(item.horario_previsto_agendamento)} `}
                              {item.origem}→{item.destino}
                            </button>
                          );
                        })}
                        {eventos.length > 3 && (
                          <button
                            type="button"
                            onClick={() => setDiaAberto(chave)}
                            className="block text-[11px] font-semibold text-sky-600 dark:text-sky-400"
                          >
                            +{eventos.length - 3} mais
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-amber-500" />
                Aguardando aprovação
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                Confirmado / encerrado
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-sky-500" />
                Em operação
              </span>
            </div>
            </div>
          </div>
        )}

        <Dialog open={!!diaAberto} onOpenChange={(open) => !open && setDiaAberto(null)}>
          <DialogContent className="max-w-md rounded-2xl border border-border bg-card p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-foreground">
                Voos em {diaAberto ? formatarData(diaAberto) : ""}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Selecione o voo para abrir os detalhes operacionais.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 max-h-[50vh] space-y-1.5 overflow-y-auto">
              {diaAberto &&
                (eventosPorDia.get(diaAberto) || []).map((v) => {
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setDiaAberto(null);
                        aoAbrir(v);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 text-left transition-colors hover:bg-accent/50"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-foreground">
                          {v.numero_voo || "Voo a gerar"} · {v.origem} → {v.destino}
                        </strong>
                        <span className="text-[11px] text-muted-foreground">
                          {v.socio_nome || v.cliente_razao_social || "Cotista"} · {formatarHora(v.horario_previsto_agendamento)} UTC
                        </span>
                      </div>
                      <StatusAgenda item={v} />
                    </button>
                  );
                })}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const dia = diaAberto;
                setDiaAberto(null);
                aoNovoAgendamento(dia || undefined);
              }}
              className="mt-2 h-8 gap-1.5 text-xs"
            >
              <Plus size={14} /> Agendar neste dia
            </Button>
          </DialogContent>
        </Dialog>
      </section>
    </div>
  );
}
