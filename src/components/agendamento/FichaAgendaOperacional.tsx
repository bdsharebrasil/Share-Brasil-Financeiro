import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  useMemo,
  useId,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button as MotionButton } from "@/components/motion/button";
import { useQuery } from "@tanstack/react-query";
import MapLibre, {
  Source,
  Layer,
  Marker,
  NavigationControl,
} from "react-map-gl/maplibre";
import type { FeatureCollection, LineString } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/lib/maplibre-worker";
import {
  Plane,
  Clock3,
  Navigation,
  Play,
  ChevronRight,
  FileText,
  Check,
  ChevronDown,
  Flag,
  Users, ClipboardList, CalendarPlus, Download,
} from "lucide-react";

import {
  buscarJornadaVoo,
  encerrarJornadaVoo,
  buscarPlanosVoo,
  buscarRotaerOperacao,
  buscarHistoricoRastreio,
  carregarArquivoColaborador,
  colaboradorRequest,
  type SolicitacaoVooInterna,
  type AeronaveAgendamento,
  type VooEmOperacao,
  type JornadaVoo as JornadaRegistro,
} from "@/lib/colaborador-api";
import { combinarTrilhas, vooComSinalNoAr } from "@/lib/rastreio";
import { errorCode, errorTechnicalDetails, userFacingMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { AnimatedBadge } from "@/components/motion/animated-badge";
import { ExpandableActionBar } from "@/components/motion/expandable-action-bar";
import { MorphPopover, MorphPopoverContent, MorphPopoverTrigger } from "@/components/motion/popover-morph";
import ChecklistPreVoo from "./ChecklistPreVoo";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import JornadaVoo from "./JornadaVoo";
import SepararTrechoJornada from "./SepararTrechoJornada";
import BriefingVooEncerrado from "./BriefingVooEncerrado";
import PesoBalanceamentoFicha from "./PesoBalanceamentoFicha";
import {
  calcularProgressoChecklist,
  obterAcoesAgendamento,
  statusPermiteAbrirJornada,
} from "./agendamentoCardFlow";

const CLASSE_BOTAO_PREPARACAO = "min-h-12 h-auto w-full min-w-0 justify-start gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold whitespace-normal";
import { botaoAgenda, cardAgenda, subcardAgenda } from "./AgendamentoShell";
import {
  dataAgenda,
  duracaoAgenda,
  horaAgenda,
  instanteAgenda,
  historicoAgenda,
  proximoAgenda,
  planoAgenda,
  listarPernasOperacao,
  dataDoTrecho,
  podeAbrirJornadaNoTrecho,
  tripulacaoDaJornada,
  permissoesEncerramentoAgenda,
  destinoFinalJornadaEhBase,
} from "./agendaOperacionalModel";
import { proximoPassoAgendamento } from "./proximoPassoAgendamento";
import { StatusAgenda } from "./ListaAgendaOperacional";
import {
  AvisoCartaAgenda,
  SeletorMapaAgenda,
  estiloMapaAgenda,
  type ModoMapaAgenda,
} from "./MapaAgendaCamadas";
import {
  buscarEstadoPlanoPreparacao,
  corEtapaChecklist,
  planoConferidoNaPreparacao,
  type CorEtapaChecklist,
} from "./estadoPlanoPreparacao";
import { SECOES_CHECKLIST } from "./checklistStructure";

const BORDA_ETAPA_CHECKLIST: Record<CorEtapaChecklist, string> = {
  verde: "border-emerald-500/40",
  azul: "border-blue-500/40",
  laranja: "border-orange-500/45",
  amarelo: "border-amber-400/50",
};

const MapaRastreio = lazy(
  () => import("@/components/dashboard/operacoes/VooEmOperacaoMapa")
);

// ============================================================================
// 1. TIPOS E FUNÇÕES AUXILIARES (CÁLCULOS E FORMATAÇÃO)
// ============================================================================

type Coord = { lat: number; lon: number };
type AbaId = "perna" | "jornada" | "proximo" | "mapa";
type AcaoPerna = "checklist" | "horarios" | "dados" | null;

export interface FichaAgendaOperacionalProps {
  item: SolicitacaoVooInterna;
  acaoInicial?: AcaoPerna;
  operacao: SolicitacaoVooInterna;
  aeronave?: AeronaveAgendamento;
  itens: SolicitacaoVooInterna[];
  voosAoVivo: VooEmOperacao[];
  erroAoVivo: string | null;
  detalhes: ReactNode;
  processando: boolean;
  aoAbrir: (v: SolicitacaoVooInterna) => void;
  aoAbrirPlano?: (id: string) => void;
  aoAtualizar: () => Promise<void>;
  aoFinalizar: (v: SolicitacaoVooInterna) => void;
  aoAgendarProximaEtapa: () => void;
}

function extrairCoord(valor: any): Coord | null {
  if (valor?.lat == null || (valor.lon ?? valor.lng) == null) return null;

  const lat = Number(valor.lat);
  const lon = Number(valor.lon ?? valor.lng);
  const valida =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    (lat !== 0 || lon !== 0);

  return valida ? { lat, lon } : null;
}

function calcularDistanciaKm(a: Coord, b: Coord): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;

  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function numeroPositivo(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function formatarInstante(valor?: string | null): string {
  if (!valor) return "—";
  const data = dataAgenda(valor);
  const prefixoData = data === "—" ? "" : `${data} · `;
  return `${prefixoData}${horaAgenda(valor)}`;
}

function calcularChegadaEstimada(
  inicioMs: number | null,
  minutos: number | null
): string | null {
  if (inicioMs == null || minutos == null) return null;
  return new Date(inicioMs + minutos * 60000).toISOString();
}

function calcularDuracaoReal(dep?: string | null, pou?: string | null): string {
  const inicio = instanteAgenda(null, dep);
  const fim = instanteAgenda(null, pou);
  if (inicio == null || fim == null || fim < inicio) return "—";
  return duracaoAgenda((fim - inicio) / 60000);
}

// ============================================================================
// 2. HOOK DE DADOS E REGRAS DA FICHA
// ============================================================================

function useDadosFichaOperacional({
  item,
  operacao,
  aeronave,
  itens,
  voosAoVivo,
  erroAoVivo,
  progressoChecklist,
  abaAtiva,
}: {
  item: SolicitacaoVooInterna;
  operacao: SolicitacaoVooInterna;
  aeronave?: AeronaveAgendamento;
  itens: SolicitacaoVooInterna[];
  voosAoVivo: VooEmOperacao[];
  erroAoVivo: string | null;
  progressoChecklist?: number;
  abaAtiva: AbaId;
}) {
  // --- Status e permissões ---
  const encerrado = historicoAgenda(item);
  const acoes = obterAcoesAgendamento(
    item,
    calcularProgressoChecklist(item, progressoChecklist)
  );

  const planejada = item.solicitacao_origem_id
    ? operacao.pernas_planejadas?.find((p) => p.id === item.id)
    : undefined;

  const vinculoValido =
    !item.solicitacao_origem_id ||
    (operacao.id === item.solicitacao_origem_id &&
      (!historicoAgenda(operacao) || encerrado));

  const permiteJornada = statusPermiteAbrirJornada(operacao.status) && vinculoValido;
  // --- Consultas remotas ---
  const consultaJornada = useQuery({
    queryKey: ["agenda-shell-jornada", operacao.id],
    queryFn: () => buscarJornadaVoo(operacao.id),
    enabled: permiteJornada,
  });

  const jornadaAtual = consultaJornada.data;
  const ultimaPerna = jornadaAtual?.pernas?.at(-1) ?? {
    horario_ac: operacao.perna_atual_horario_ac,
    horario_dep: operacao.perna_atual_horario_dep,
    horario_pouso: operacao.perna_atual_horario_pouso,
    horario_corte: operacao.perna_atual_horario_corte,
  };
  const pernaVinculada = Boolean(item.solicitacao_origem_id &&
    [jornadaAtual, ...(jornadaAtual?.historico ?? [])].some(j => j?.pernas?.some(p => p.id === item.id)));
  const podeHorarios = permiteJornada && !encerrado && (item.solicitacao_origem_id
    ? pernaVinculada || (Boolean(planejada) && acoes.checklistConcluido)
    : acoes.mostrarJornada || Boolean(jornadaAtual));
  const permissoesEncerramento = permissoesEncerramentoAgenda(jornadaAtual, operacao);
  const consultaConfirmada = permiteJornada && !consultaJornada.isFetching && !consultaJornada.isError;
  const podeEncerrarJornada = !encerrado && consultaConfirmada && permissoesEncerramento.jornada;
  const podeEncerrarOperacao = consultaConfirmada && permissoesEncerramento.operacao;
  const passo = proximoPassoAgendamento({
    status: item.status,
    encerrado,
    planejada: Boolean(planejada),
    podeHorarios,
    mostraChecklist: acoes.mostrarChecklist,
    checklistIniciado: Boolean(item.checklist_status || progressoChecklist || item.checklist_itens_respondidos),
    podeFinalizar: !historicoAgenda(operacao) && Boolean(jornadaAtual && jornadaAtual.status === "encerrada"),
    temPlanejamento: operacao.pernas_planejadas?.some(p => p.status === "PLANEJADA"),
    pernaAnteriorEmCurso: Boolean(jornadaAtual && jornadaAtual.status !== "encerrada" &&
      (!ultimaPerna?.horario_pouso || !ultimaPerna.horario_corte)),
    ultimaPerna,
  });

  const consultaPlanos = useQuery({
    queryKey: ["agenda-shell-planos"],
    queryFn: buscarPlanosVoo,
    staleTime: 30000,
  });

  const consultaHistorico = useQuery({
    queryKey: ["agenda-shell-rastreio", item.id],
    queryFn: () => buscarHistoricoRastreio(item.id),
    enabled: permiteJornada && abaAtiva === "mapa",
    staleTime: 30000,
    retry: 1,
  });

  const consultaPreparacao = useQuery({
    queryKey: ["agenda-preparacao-plano", item.id],
    queryFn: () => buscarEstadoPlanoPreparacao(item.id),
    enabled: statusPermiteAbrirJornada(item.status),
    staleTime: 0,
    retry: 1,
  });

  // --- Coordenadas e rastreio ---
  const plano = planoAgenda(consultaPlanos.data || [], item);
  const planoAprovado =
    Boolean(plano) &&
    !consultaPreparacao.isError &&
    planoConferidoNaPreparacao(consultaPreparacao.data);
  const coordenadasSalvas = plano?.payload?.coordenadas || {};
  const vivo = voosAoVivo.find((v) => v.id === item.id)
    ?? voosAoVivo.find((v) => v.id === operacao.id && (!item.solicitacao_origem_id || v.trilha_id === item.id));
  const trilhaViva = item.solicitacao_origem_id ? vivo?.trilha?.filter(p => p.trilha_id === item.id) : vivo?.trilha;
  const rastreio = vivo
    ? { ...vivo, trilha: combinarTrilhas(consultaHistorico.data?.trilha, trilhaViva) }
    : consultaHistorico.data;

  const coordOrigemSalva =
    extrairCoord(coordenadasSalvas[item.origem]) ||
    (rastreio?.origem === item.origem ? extrairCoord(rastreio.origem_coord) : null);

  const coordDestinoSalva =
    extrairCoord(coordenadasSalvas[item.destino]) ||
    (rastreio?.destino === item.destino
      ? extrairCoord(rastreio.destino_coord)
      : null);

  const consultaOrigem = useQuery({
    queryKey: ["agenda-shell-rotaer", item.origem],
    queryFn: () => buscarRotaerOperacao(item.origem),
    enabled: Boolean(item.origem && !coordOrigemSalva),
    staleTime: 300000,
    retry: 1,
  });

  const consultaDestino = useQuery({
    queryKey: ["agenda-shell-rotaer", item.destino],
    queryFn: () => buscarRotaerOperacao(item.destino),
    enabled: Boolean(item.destino && !coordDestinoSalva),
    staleTime: 300000,
    retry: 1,
  });

  const coordA =
    coordOrigemSalva || extrairCoord(consultaOrigem.data?.airport?.coordinates);
  const coordB =
    coordDestinoSalva || extrairCoord(consultaDestino.data?.airport?.coordinates);

  const sinalAoVivo = Boolean(vivo && !erroAoVivo && vooComSinalNoAr(vivo));
  const posicaoRecente = Boolean(
    rastreio?.rastreio &&
      rastreio.rastreio.visto_ha_s != null &&
      rastreio.rastreio.visto_ha_s >= 0 &&
      rastreio.rastreio.visto_ha_s <= 120
  );
  const mapaReal = Boolean(
    rastreio &&
      (sinalAoVivo || posicaoRecente || rastreio.trilha?.length)
  );

  // --- Estimativas de voo ---
  const distanciaNm = numeroPositivo(plano?.payload?.distancia_total_nm);
  const km =
    distanciaNm != null
      ? distanciaNm * 1.852
      : coordA && coordB
        ? calcularDistanciaKm(coordA, coordB)
        : null;

  const velocidadeKt =
    numeroPositivo(aeronave?.performance_velocidade_cruzeiro_kt) ||
    numeroPositivo(aeronave?.velocidade_cruzeiro);

  const minutosEstimados =
    numeroPositivo(plano?.payload?.minutos_voo) ||
    (km != null && velocidadeKt ? (km / 1.852 / velocidadeKt) * 60 : null);

  const partidaMs = instanteAgenda(
    item.data_agendada,
    item.horario_previsto_agendamento
  );
  const chegadaEstimada = calcularChegadaEstimada(partidaMs, minutosEstimados);

  // --- Jornada e pernas realizadas ---
  const jornadas = jornadaAtual
    ? [jornadaAtual, ...(jornadaAtual.historico || [])].filter(
        (j, i, arr) => arr.findIndex((x) => x.id === j.id) === i
      )
    : [];

  // A ficha pertence à operação, não apenas ao dia do primeiro agendamento.
  const pernas = listarPernasOperacao(jornadas);
  const dataItem = item.data_agendada.slice(0, 10);
  const pernasDoDia = pernas.filter(p =>
    p.dataJornada?.slice(0, 10) === dataItem ||
    p.horario_ac?.slice(0, 10) === dataItem ||
    p.jornada_id === item.jornada_id && Boolean(item.jornada_id)
  );
  const idsRegistrados = new Set(pernas.map(p => p.id));
  const futuros = (operacao.pernas_planejadas || []).filter(
    (p) => p.status === "PLANEJADA" && !idsRegistrados.has(p.id)
  );

  // --- Horários reais desta perna ---
  const correspondentes = pernasDoDia.filter(
    (p) => p.origem === item.origem && p.destino === item.destino
  );
  const pernaReal = !item.solicitacao_origem_id
    ? pernas.find(
        (p) =>
          p.id === item.perna_atual_id &&
          p.origem === item.origem &&
          p.destino === item.destino
      ) || (correspondentes.length === 1 ? correspondentes[0] : undefined)
    : pernas.find(p => p.id === item.id);

  const pernaAtualCorresponde =
    !item.solicitacao_origem_id &&
    item.perna_atual_origem === item.origem &&
    item.perna_atual_destino === item.destino;

  const depReal =
    pernaReal?.horario_dep ||
    (pernaAtualCorresponde ? item.perna_atual_horario_dep : null);
  const pouReal =
    pernaReal?.horario_pouso ||
    (pernaAtualCorresponde ? item.perna_atual_horario_pouso : null);

  // --- Próximo agendamento e tempo de solo ---
  const proximo = proximoAgenda(item, itens);
  const inicioProximoMs = proximo
    ? instanteAgenda(proximo.data_agendada, proximo.horario_previsto_agendamento)
    : null;
  const fimEstimadoMs =
    instanteAgenda(null, pouReal) ??
    (chegadaEstimada ? Date.parse(chegadaEstimada) : null);

  const tempoSoloMin =
    inicioProximoMs != null &&
    fimEstimadoMs != null &&
    inicioProximoMs >= fimEstimadoMs &&
    proximo?.origem === item.destino
      ? (inicioProximoMs - fimEstimadoMs) / 60000
      : null;

  return {
    encerrado,
    passo,
    acoes,
    planejada,
    vinculoValido,
    permiteJornada,
    podeHorarios,
    podeEncerrarJornada,
    podeEncerrarOperacao,
    planoAprovado,
    consultaJornada,
    consultaHistorico,
    consultaPreparacao,
    consultaOrigem,
    consultaDestino,
    rastreio,
    coordA,
    coordB,
    sinalAoVivo,
    mapaReal,
    km,
    minutosEstimados,
    chegadaEstimada,
    pernas,
    futuros,
    depReal,
    pouReal,
    proximo,
    tempoSoloMin,
  };
}

type DadosFicha = ReturnType<typeof useDadosFichaOperacional>;

// ============================================================================
// 3. SUBCOMPONENTES DE INTERFACE
// ============================================================================

function CampoInfo({ nome, valor, destaque = false }: { nome: string; valor: ReactNode; destaque?: boolean }) {
  return (
    <div className={`flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 px-3 py-2 text-xs last:border-0 dark:border-slate-800/80 ${destaque ? "bg-secondary/60 font-bold" : ""}`}>
      <dt className={`shrink-0 ${destaque ? "text-foreground" : "text-muted-foreground"}`}>{nome}</dt>
      <dd className="break-words text-right font-semibold">{valor || "—"}</dd>
    </div>
  );
}

function BotaoAcaoPrincipal({
  item,
  dados,
  processando,
  aoFinalizar,
  aoAbrirPlanejamentos,
  aoAbrirAcao,
}: {
  item: SolicitacaoVooInterna;
  dados: DadosFicha;
  processando: boolean;
  aoFinalizar: (v: SolicitacaoVooInterna) => void;
  aoAbrirPlanejamentos: () => void;
  aoAbrirAcao: (acao: AcaoPerna) => void;
}) {
  const { passo, consultaJornada } = dados;
  const carregando = dados.podeHorarios && consultaJornada.isLoading;
  return (
    <div className={`${subcardAgenda} space-y-2 p-3`}>
      <p className="text-xs text-muted-foreground">{passo.etapa}</p>
      <button type="button" className={botaoAgenda}
        disabled={processando || carregando}
        onClick={() => {
          if (passo.acao === "finalizar") aoFinalizar(item);
          else if (passo.acao === "planejamento") aoAbrirPlanejamentos();
          else aoAbrirAcao(passo.acao);
        }}>
        <Play size={15} aria-hidden />
        {carregando ? "Consultando jornada…" : passo.rotulo}
      </button>
    </div>
  );
}

function CabecalhoFichaVoo({
  item,
  aeronave,
  dados,
  processando,
  aoFinalizar,
  aoAbrirPlanejamentos,
  aoAbrirAcao,
}: {
  item: SolicitacaoVooInterna;
  aeronave?: AeronaveAgendamento;
  dados: DadosFicha;
  processando: boolean;
  aoFinalizar: (v: SolicitacaoVooInterna) => void;
  aoAbrirPlanejamentos: () => void;
  aoAbrirAcao: (acao: AcaoPerna) => void;
}) {
  const [fichaAberta, setFichaAberta] = useState(true);
  const [fotoFalhou, setFotoFalhou] = useState(false);

  const numeroVooFormatado = item.numero_voo
    ? `#${item.numero_voo.replace(/^#/, "")}`
    : "sem número";

  const acoesFicha = (
    <div className="agenda-ficha-acoes flex flex-wrap items-end gap-2">
      {dados.passo.rotulo !== "Registrar acionamento" && dados.passo.rotulo !== "Encerrar jornada" && dados.passo.acao !== "finalizar" && (
        <BotaoAcaoPrincipal
          item={item}
          dados={dados}
          processando={processando}
          aoFinalizar={aoFinalizar}
          aoAbrirPlanejamentos={aoAbrirPlanejamentos}
          aoAbrirAcao={aoAbrirAcao}
        />
      )}

      {dados.acoes.checklistConcluido && !dados.encerrado && (
        <PesoBalanceamentoFicha item={item} rotuloBotao="Peso e balanceamento" />
      )}
    </div>
  );

  return (
    <section className={`${cardAgenda} agenda-ficha-resumo flex flex-col gap-3 p-3 sm:p-4`}>
      {/* Topo: identificação do voo + status + botão recolher */}
      <div className="agenda-ficha-identidade flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="agenda-ficha-rotulo text-[10px] font-semibold tracking-wider text-muted-foreground">
            FICHA DO VOO
          </p>
          <h2 className="agenda-ficha-numero text-xl font-bold">Voo {numeroVooFormatado}</h2>
          <div className="agenda-ficha-mobile-rota"><strong>{item.origem || "—"}</strong><Plane size={14} aria-hidden /><strong>{item.destino || "—"}</strong><span>{item.matricula_registro || aeronave?.matricula_registro || "—"}</span></div>
        </div>

        <div className="my-[1px] flex items-center gap-7 py-0 text-[10px] leading-[16.5px]">
          <StatusAgenda item={item} ocultarJornadaEncerrada />
          <button
            type="button"
            aria-expanded={fichaAberta}
            aria-controls="ficha-voo-corpo"
            onClick={() => setFichaAberta((aberto) => !aberto)}
            className="agenda-control agenda-ficha-expandir"
            aria-label={fichaAberta ? "Recolher ficha" : "Expandir ficha"}
          >
            <ChevronDown
              size={14}
              className={fichaAberta ? "rotate-180" : ""}
            />
            <span>{fichaAberta ? "Recolher ficha" : "Expandir ficha"}</span>
          </button>
        </div>
      </div>

      {/* Corpo expansível */}
      {fichaAberta && (
        <div
          id="ficha-voo-corpo"
          className="grid gap-3"
        >
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 sm:items-start">
            <dl className="flex-1 overflow-hidden rounded-xl border border-border">
              <div className="flex items-center justify-between gap-3 bg-secondary/60 px-3 py-2 text-xs font-bold text-foreground">
                <dt>Campo</dt>
                <dd>Valor</dd>
              </div>
              <CampoInfo nome="Origem" valor={item.origem} />
              <CampoInfo nome="Destino" valor={item.destino} />
              <CampoInfo
                nome="Partida (prev. UTC)"
                valor={`${dataAgenda(item.data_agendada)} · ${horaAgenda(
                  item.horario_previsto_agendamento
                )}`}
              />
              <CampoInfo
                nome="Chegada (prev. UTC)"
                valor={formatarInstante(dados.chegadaEstimada)}
              />
              <CampoInfo
                nome="Duração (prev.)"
                valor={duracaoAgenda(dados.minutosEstimados)}
                destaque
              />
            </dl>

            <div className="flex min-w-0 flex-col gap-3">
              <div
                className={`${subcardAgenda} my-1 flex min-h-20 items-center gap-3 !bg-[var(--app-soft)] dark:!bg-[rgba(196,204,217,0.3)] px-3 py-0`}
              >
                {aeronave?.url_imagem && !fotoFalhou ? (
                  <img
                    src={aeronave.url_imagem}
                    alt=""
                    className="-my-[73px] h-16 w-28 shrink-0 rounded-[6px] object-cover"
                    onError={() => setFotoFalhou(true)}
                  />
                ) : (
                  <Plane
                    size={37}
                    className="mx-3 shrink-0 text-[color:var(--app-info)]"
                  />
                )}

                <div className="min-w-0">
                  <strong className="block text-center text-base">
                    {item.matricula_registro ||
                      aeronave?.matricula_registro ||
                      "Sem aeronave"}
                  </strong>
                </div>
              </div>

              {!dados.vinculoValido && !dados.encerrado && (
                <p
                  role="alert"
                  className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  O vínculo com a operação original não está disponível. Confira o
                  agendamento antes de iniciar horários.
                </p>
              )}

              {acoesFicha}
            </div>
          </div>
        </div>
      )}
      {!fichaAberta && acoesFicha}
    </section>
  );
}

function MapaPlanejado({
  origem,
  destino,
  a,
  b,
  modo,
}: {
  origem: string;
  destino: string;
  a: Coord;
  b: Coord;
  modo: ModoMapaAgenda;
}) {
  const [erro, setErro] = useState(false);
  const estilo = useMemo(() => estiloMapaAgenda(modo), [modo]);

  const geojson: FeatureCollection<LineString> = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: [
            [a.lon, a.lat],
            [b.lon, b.lat],
          ],
        },
      },
    ],
  };

  const bounds: [[number, number], [number, number]] = [
    [Math.min(a.lon, b.lon), Math.min(a.lat, b.lat)],
    [Math.max(a.lon, b.lon), Math.max(a.lat, b.lat)],
  ];

  const pontos = [
    { c: a, nome: origem, tipo: "Partida" },
    { c: b, nome: destino, tipo: "Chegada" },
  ];

  return (
    <div className="relative h-[300px] w-full sm:h-[340px]">
      <MapLibre
        initialViewState={{
          bounds,
          fitBoundsOptions: { padding: 45, maxZoom: 12 },
        }}
        mapStyle={estilo}
        attributionControl={{ compact: true }}
        style={{ width: "100%", height: "100%" }}
        scrollZoom={false}
        onSourceData={(e) => {
          if (e.sourceId === "carta" && e.sourceDataType === "content") {
            setErro(false);
          }
        }}
        onError={(e) => {
          const sourceId = String((e as { sourceId?: string }).sourceId);
          if (["carta", "base", "imagem"].includes(sourceId)) {
            setErro(true);
          }
        }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        <Source id="rota-agenda" type="geojson" data={geojson}>
          <Layer
            id="rota-sombra"
            type="line"
            paint={{ "line-color": "#0D213A", "line-width": 6 }}
          />
          <Layer
            id="rota-linha"
            type="line"
            paint={{
              "line-color": "#38bdf8",
              "line-width": 3,
              "line-dasharray": [2, 1],
            }}
          />
        </Source>

        {pontos.map((p) => (
          <Marker
            key={p.tipo}
            longitude={p.c.lon}
            latitude={p.c.lat}
            anchor="center"
          >
            <div className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border-2 border-white bg-sky-500 shadow" />
              <span className="rounded bg-slate-950/90 px-2 py-1 text-[10px] font-bold text-white">
                {p.nome}
              </span>
            </div>
          </Marker>
        ))}
      </MapLibre>

      <div className="pointer-events-none absolute bottom-6 left-3 rounded-lg border border-white/20 bg-slate-950/80 px-2.5 py-2 text-[10px] text-white">
        <p className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-sky-400" />
          Rota de referência
        </p>
        <p className="mt-1 flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border border-white bg-sky-500" />
          Partida / chegada
        </p>
      </div>

      <AvisoCartaAgenda modo={modo} erro={erro} />
    </div>
  );
}

function ConteudoAbaMapa({
  item,
  dados,
  modoMapa,
  aoMudarModoMapa,
}: {
  item: SolicitacaoVooInterna;
  dados: DadosFicha;
  modoMapa: ModoMapaAgenda;
  aoMudarModoMapa: (modo: ModoMapaAgenda) => void;
}) {
  const {
    mapaReal,
    rastreio,
    sinalAoVivo,
    coordA,
    coordB,
    consultaOrigem,
    consultaDestino,
    minutosEstimados,
    km,
    planoAprovado,
  } = dados;

  const textoOrigemSinal = mapaReal
    ? sinalAoVivo
      ? "ADS-B"
      : "Histórico de sinal"
    : "Traçado direto de referência";

  const textoStatusPlano = planoAprovado
    ? "Plano conferido no checklist"
    : "Estimativa, não é rota autorizada";

  return (
    <section
      className={`${cardAgenda} flex flex-col gap-3 overflow-hidden p-3 sm:p-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base font-bold">
          {mapaReal ? "Rastreio do voo" : "Mapa da rota"}
        </h2>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {dataAgenda(item.data_agendada)} ·{" "}
          {horaAgenda(item.horario_previsto_agendamento)}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeletorMapaAgenda modo={modoMapa} aoMudar={aoMudarModoMapa} />
        <span className="text-xs text-muted-foreground">
          Visualização de referência · UTC
        </span>
      </div>

      <div className="relative isolate overflow-hidden rounded-lg border border-border bg-secondary">
        {mapaReal && rastreio ? (
          <Suspense
            fallback={
              <p className="grid h-[300px] place-items-center text-sm">
                Carregando mapa…
              </p>
            }
          >
            <MapaRastreio
              voo={rastreio}
              historico={!sinalAoVivo}
              compacto
              altura={340}
              modoMapa={modoMapa}
              priorizarRastreio
            />
          </Suspense>
        ) : coordA && coordB ? (
          <MapaPlanejado
            key={`${modoMapa}:${coordA.lat}:${coordA.lon}:${coordB.lat}:${coordB.lon}`}
            origem={item.origem}
            destino={item.destino}
            a={coordA}
            b={coordB}
            modo={modoMapa}
          />
        ) : (
          <div className="grid h-[300px] place-items-center px-4 text-center text-sm text-muted-foreground">
            {consultaOrigem.isLoading || consultaDestino.isLoading
              ? "Consultando coordenadas dos aeródromos…"
              : "Coordenadas da rota indisponíveis."}
          </div>
        )}
      </div>

      <div
        className={`${subcardAgenda} flex flex-wrap gap-x-5 gap-y-1 px-3 py-2 text-xs`}
      >
        <span className="flex items-center gap-1.5">
          <Clock3 size={14} /> Tempo estimado:{" "}
          <strong>{duracaoAgenda(minutosEstimados)}</strong>
        </span>
        <span className="flex items-center gap-1.5">
          <Navigation size={14} /> Distância:{" "}
          <strong>
            {km == null ? "—" : `${Math.round(km).toLocaleString("pt-BR")} km`}
          </strong>
        </span>
        <span className="text-[11px] text-muted-foreground">
          {textoOrigemSinal} · {textoStatusPlano}
        </span>
      </div>
    </section>
  );
}

function ConteudoAbaJornada({
  dados,
  operacao,
  itens,
  voosAoVivo,
  horariosAbertos,
  aoAbrirHorarios,
  aoAtualizar,
  aoAbrirAgendamento,
  aoFecharHorarios,
  aoAbrirPlanejamento,
  aoFinalizar,
  processando,
}: {
  dados: DadosFicha;
  operacao: SolicitacaoVooInterna;
  itens: SolicitacaoVooInterna[];
  voosAoVivo: VooEmOperacao[];
  horariosAbertos: boolean;
  aoAbrirHorarios: () => void;
  aoAtualizar: () => Promise<void>;
  aoAbrirAgendamento: (id: string) => void;
  aoFecharHorarios: () => void;
  aoAbrirPlanejamento: (id: string) => void;
  aoFinalizar: (v: SolicitacaoVooInterna) => void;
  processando: boolean;
}) {
  const { pernas, futuros, consultaJornada, permiteJornada, encerrado, podeHorarios, planejada } = dados;
  const [confirmacao, setConfirmacao] = useState<"encerrar" | "excedente" | null>(null);
  const [encerrando, setEncerrando] = useState(false);
  const [erroEncerramento, setErroEncerramento] = useState("");
  const [avisoExcedente, setAvisoExcedente] = useState("");
  const [avisoDiario, setAvisoDiario] = useState("");
  const encerrar = async (confirmarExcedente = false) => {
    if (encerrando || !dados.podeEncerrarJornada) return;
    const jornada = consultaJornada.data;
    const perna = jornada?.pernas.at(-1);
    if (!jornada || !perna?.horario_pouso || !perna.horario_corte) return;
    setEncerrando(true);
    setErroEncerramento("");
    try {
      await encerrarJornadaVoo(jornada.id, { horario_pouso: perna.horario_pouso, horario_corte: perna.horario_corte, ...(confirmarExcedente ? { confirmar_excedente: true } : {}) });
      setConfirmacao(null);
      aoFecharHorarios();
      await aoAtualizar();
    } catch (e) {
      if (!confirmarExcedente && errorCode(e)?.startsWith("limite_jornada")) {
        setAvisoExcedente(errorTechnicalDetails(e) || "Um tripulante ultrapassa o limite configurado. Deseja registrar mesmo assim?");
        setConfirmacao("excedente");
      } else {
        setConfirmacao(null);
        setErroEncerramento(userFacingMessage(e, "Não foi possível encerrar a jornada."));
      }
    } finally { setEncerrando(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {permiteJornada && (encerrado || podeHorarios) && (
          <button type="button" className={botaoAgenda} onClick={aoAbrirHorarios}>
            <Clock3 size={15} aria-hidden />
            {horariosAbertos ? "Fechar horários e jornada" : encerrado ? "Ver histórico completo" : "Horários e jornada"}
          </button>
        )}
        {dados.podeEncerrarJornada && <button type="button" className={botaoAgenda} disabled={encerrando || processando} onClick={() => { setErroEncerramento(""); setConfirmacao("encerrar"); }}><Flag size={15} aria-hidden /> Encerrar jornada</button>}
        {dados.podeEncerrarOperacao && <button type="button" className={botaoAgenda} disabled={encerrando || processando} onClick={() => aoFinalizar(operacao)}><Check size={15} aria-hidden /> Encerrar operação</button>}
      </div>
      {avisoDiario && <p role="status" className="rounded-lg border border-border bg-muted p-3 text-sm">{avisoDiario}</p>}
      {erroEncerramento && <p role="alert" className="text-sm text-destructive">{erroEncerramento}</p>}
      <Dialog open={confirmacao !== null} onOpenChange={aberto => { if (!aberto && !encerrando) setConfirmacao(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmacao === "excedente" ? "Confirmar excedente de jornada?" : "Deseja encerrar essa jornada?"}</DialogTitle>
            <DialogDescription className={confirmacao === "excedente" ? undefined : "sr-only"}>{confirmacao === "excedente" ? avisoExcedente : "Confirme o encerramento com os horários já registrados."}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={encerrando} onClick={() => setConfirmacao(null)}>Cancelar</Button>
            <Button type="button" disabled={encerrando} onClick={() => void encerrar(confirmacao === "excedente")}>{encerrando ? "Encerrando…" : "Confirmar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {consultaJornada.isError ? (
        <p role="alert" className="text-sm text-[color:var(--app-warning)]">
          Não foi possível consultar a jornada.{" "}
          <button type="button" className="underline" onClick={() => void consultaJornada.refetch()}>Tentar novamente</button>
        </p>
      ) : consultaJornada.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Carregando jornada…</p>
      ) : !pernas.length && !futuros.length && (
        <p className="text-sm text-muted-foreground">Ainda não há pernas registradas nesta jornada.</p>
      )}

      {pernas.length > 0 && <h3 className="text-base font-bold">Pernas registradas ({pernas.length})</h3>}
      {pernas.length > 0 && <ul className="relative ml-2 space-y-3 border-l-2 border-primary/30 pl-4" aria-label="Pernas registradas">
        {pernas.map(p => {
          const jornadas = [
            consultaJornada.data,
            ...(consultaJornada.data?.historico || []),
          ].filter((registro): registro is JornadaRegistro => Boolean(registro));
          const j = jornadas.find(reg => reg?.id === p.jornadaRegistroId) || jornadas.find(reg => reg?.id === p.jornada_id);
          const candidato = itens.filter(v => (v.id === operacao.id || v.solicitacao_origem_id === operacao.id) && v.origem === p.origem && v.destino === p.destino && [dataDoTrecho(p, p.dataJornada), p.dataJornada.slice(0,10)].includes(v.data_agendada.slice(0,10)));
          const agendado = itens.find(v => v.id === p.id) || (candidato.length === 1 ? candidato[0] : undefined);
          const equipe = tripulacaoDaJornada(j, agendado);
          return <li key={p.id} className={`${subcardAgenda} relative space-y-3 p-3 sm:p-4`}>
            <span className="absolute -left-[23px] top-5 size-3 rounded-full border-2 border-background bg-primary" aria-hidden />
            <div className="flex flex-wrap items-center justify-between gap-2"><div><strong className="block text-sm font-bold text-foreground">Voo {agendado?.numero_voo || operacao.numero_voo || "—"} · Trecho {p.numero}</strong><span className="text-xs text-muted-foreground">Jornada {p.jornada} · {dataAgenda(dataDoTrecho(p, p.dataJornada))}</span></div><span className="agenda-status" data-tone={p.horario_corte?"success":p.horario_dep?"info":"neutral"}>{p.horario_corte?"Concluído":p.horario_pouso?"Pousado":p.horario_dep?"Em voo":p.horario_ac?"Acionado":"Programado"}</span></div>
            <div className="flex items-center gap-3">
              <div className="shrink-0"><strong className="block text-lg font-bold tabular-nums">{horaAgenda(p.horario_dep)}</strong><span className="text-xs font-semibold text-muted-foreground">{p.origem}</span></div>
              <div className="relative flex flex-1 items-center text-primary" aria-hidden><span className="size-2 rounded-full bg-current"/><span className="flex-1 border-t-2 border-dotted border-current opacity-50"/><Plane size={17} className="absolute left-1/2 -translate-x-1/2 rotate-45 bg-transparent"/><span className="size-2 rounded-full bg-current"/></div>
              <div className="shrink-0 text-right"><strong className="block text-lg font-bold tabular-nums">{horaAgenda(p.horario_pouso)}</strong><span className="text-xs font-semibold text-muted-foreground">{p.destino}</span></div>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">Tempo de voo</dt><dd className="font-semibold">{calcularDuracaoReal(p.horario_dep, p.horario_pouso)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Jornada</dt><dd className="font-semibold">{j?.status === "encerrada" ? duracaoAgenda(j.minutos_jornada) : j ? "Em curso" : "—"}</dd></div>
              <div className="col-span-2 min-w-0"><dt className="text-xs text-muted-foreground">{equipe.registrada ? "Tripulação" : equipe.pessoas.length ? "Tripulação escalada" : "Tripulação"}</dt><dd className="space-y-1 font-medium">{equipe.pessoas.length ? equipe.pessoas.map(pessoa => <span key={pessoa.id} className="block break-words"><span className="mr-1.5 text-xs font-semibold text-muted-foreground">{pessoa.funcao === "PIC" ? "CMTE" : pessoa.funcao === "SIC" ? "COPILOTO" : "Tripulante"}</span>{pessoa.nome}</span>) : <span className="text-muted-foreground">Não informada</span>}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Passageiros</dt><dd className="font-semibold">{p.numero_passageiros}</dd></div>
            </dl>
            {podeHorarios && !encerrado && j && podeAbrirJornadaNoTrecho(j, p.id) && <SepararTrechoJornada
              jornada={{ ...j, id: p.jornada_id || j.id }} trecho={p} disabled={encerrando || processando}
              aoConcluir={async diario => {
                aoFecharHorarios();
                setAvisoDiario(diario?.status === "dados_incompletos" || diario?.status === "mes_fechado" ? diario.detalhe || "O Diário de Bordo precisa de revisão." : "");
                await aoAtualizar();
              }} />}
          </li>;
        })}
      </ul>}

      {futuros.length > 0 && <section aria-label="Próximos voos da operação" className="space-y-2">
        <h3 className="text-sm font-semibold">Próximos voos da operação ({futuros.length})</h3>
        {futuros.map(p => <button key={p.id} type="button"
          className={`${subcardAgenda} flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-muted/40`}
          onClick={() => aoAbrirPlanejamento(p.id)}>
          <span className="min-w-0 flex-1 space-y-2">
            <span className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>{dataAgenda(p.data_prevista)} · Previsto</span><span>{p.numero_passageiros} pax</span></span>
            <span className="flex items-center gap-3"><span className="shrink-0"><strong className="block text-base tabular-nums">{horaAgenda(p.horario_previsto)}</strong><span className="text-xs">{p.origem}</span></span><span className="relative flex flex-1 items-center text-primary" aria-hidden><span className="size-2 rounded-full bg-current"/><span className="flex-1 border-t-2 border-dotted border-current opacity-50"/><Plane size={16} className="absolute left-1/2 -translate-x-1/2 rotate-45 bg-card"/><span className="size-2 rounded-full bg-current"/></span><span className="shrink-0 text-right"><strong className="block text-base">—</strong><span className="text-xs">{p.destino}</span></span></span>
          </span>
          <ChevronRight size={15} className="shrink-0" aria-hidden />
        </button>)}
      </section>}

      {horariosAbertos && (podeHorarios || (encerrado && permiteJornada)) && (
        <JornadaVoo
          incorporadoNaFicha
          item={operacao}
          agendamentoSelecionado={planejada}
          modo={encerrado ? "historico" : "atualizar"}
          permitirMapa={false}
          voosEmOperacao={voosAoVivo}
          aoAbrirAgendamento={aoAbrirAgendamento}
          aoAtualizarAgendamento={aoAtualizar}
          aoFechar={aoFecharHorarios}
        />
      )}
    </div>
  );
}

function useBriefingPreparacao(item: SolicitacaoVooInterna) {
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");

  async function gerarBriefing() {
    setGerando(true);
    setErro("");
    try {
      const rota = `/api/interno/agendamento/${encodeURIComponent(item.id)}/preparacao`;
      const atual = await colaboradorRequest<{ versao: number }>(rota);
      const emitido = await colaboradorRequest<{ versao: number }>(`${rota}/emitir`, {
        method: "POST",
        body: JSON.stringify({ versao: atual.versao }),
      });
      const blob = await carregarArquivoColaborador(`${rota}/pdf?versao=${emitido.versao}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `briefing-${item.numero_voo || "voo"}-v${emitido.versao}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setErro(userFacingMessage(e, "Não foi possível gerar o briefing. Tente novamente."));
    } finally {
      setGerando(false);
    }
  }

  return { gerando, erro, gerarBriefing };
}

function BotaoBriefingPreparacao({ item }: { item: SolicitacaoVooInterna }) {
  const { gerando, erro, gerarBriefing } = useBriefingPreparacao(item);
  return (
    <>
      <MotionButton
        type="button"
        variant="secondary"
        className={CLASSE_BOTAO_PREPARACAO}
        disabled={gerando}
        onClick={() => void gerarBriefing()}
      >
        <Download size={14} className="shrink-0" aria-hidden />
        {gerando ? "Gerando PDF…" : "Gerar PDF briefing"}
      </MotionButton>
      {erro && <p role="alert" className="col-span-full text-xs text-red-700 dark:text-red-300">{erro}</p>}
    </>
  );
}

function ConteudoAbaPerna({
  item,
  detalhes,
  dados,
  acao,
  aoMudarAcao,
  aoAtualizarProgresso,
  aoAtualizarTudo,
  aoAbrirPlano,
}: {
  item: SolicitacaoVooInterna;
  detalhes: ReactNode;
  dados: DadosFicha;
  acao: AcaoPerna;
  aoMudarAcao: (nova: AcaoPerna) => void;
  aoAtualizarProgresso: (valor: number) => void;
  aoAtualizarTudo: () => Promise<void>;
  aoAbrirPlano?: (id: string) => void;
}) {
  const {
    acoes,
    encerrado,
    planoAprovado,
  } = dados;
  const [etapaChecklist, setEtapaChecklist] = useState("coordenacao");
  const [checklistDialogOpen, setChecklistDialogOpen] = useState(false);
  const mobile = useIsMobile();
  const briefing = useBriefingPreparacao(item);
  const reduceMotion = useReducedMotion();
  const resumoChecklist = dados.consultaPreparacao.data?.resumo;
  const pendenciasChecklist = resumoChecklist?.linhas
    ? resumoChecklist.linhas.filter((l) => !["CONCLUIDO", "NAO_APLICAVEL"].includes(l.estado ?? "") &&
      !["PLANO_VOO", "METEO_NOTAM", "BALIZAMENTO"].includes(l.tipo ?? "") &&
      !(l.tipo === "COMBUSTIVEL" && l.estado === "PENDENTE" && !l.cadastro_id && !l.observacao?.trim() && !l.dados?.nome_fornecedor)).length
    : resumoChecklist?.pendencias ?? 0;
  const itensChecklist = dados.consultaPreparacao.data?.dados?.itens;
  const itensDaSecoes = (ids: string[]) =>
    SECOES_CHECKLIST.filter((secao) => ids.includes(secao.id)).flatMap((secao) => secao.itens.map((item) => itensChecklist?.[item.id]));
  const etapasChecklist = [
    { label: "1. Coordenação e solo", icon: Users, id: "coordenacao", cor: corEtapaChecklist(itensDaSecoes(["coordenacao"])) },
    { label: "2. Aeronave", icon: Plane, id: "aeronave", cor: corEtapaChecklist(itensDaSecoes(["despachante", "interno", "seguranca"])) },
    ...(pendenciasChecklist > 0 ? [{ label: "3. Pendências", icon: ClipboardList, id: "resumo", cor: "amarelo" as const }] : []),
  ];

  return (
    <div className="space-y-3">
      {/* Barra de ações secundárias da perna */}
      <div className="agenda-preparacao-acoes min-w-0 w-full rounded-2xl bg-card p-3 shadow-sm lg:mx-[8px] lg:my-[3px] lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-0 lg:px-4 lg:py-3">
        {acoes.mostrarChecklist && (
          <div className="agenda-preparacao-checklist min-w-0 w-full lg:mx-[57px] lg:w-[420px] lg:shrink-0 lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-0 lg:px-0 lg:py-0 lg:text-left lg:text-[13px] lg:leading-[17.5px] lg:font-light">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-[5px] px-[13px]"><span className="flex min-w-0 items-center gap-2 text-sm font-bold text-foreground"><ClipboardList size={18} className="shrink-0 text-primary" /> Checklist pré-voo</span>{pendenciasChecklist > 0 && <AnimatedBadge size="sm" status="warning" showIcon={false}>{pendenciasChecklist} pendências</AnimatedBadge>}</div>
            <div className="agenda-preparacao-etapas grid w-full min-w-0 grid-cols-2 gap-2 px-[9px] mx-[-1px] my-[-2px]">
            {etapasChecklist.map((etapa) => {
              const Icon = etapa.icon;
              return <MotionButton key={etapa.id} type="button" variant={acao === "checklist" && etapaChecklist === etapa.id ? "primary" : "secondary"} aria-pressed={acao === "checklist" && etapaChecklist === etapa.id} className={`min-h-12 h-auto w-full min-w-0 justify-start ${etapa.id === "aeronave" ? "gap-[42px]" : "gap-2"} rounded-xl border px-3 py-2 text-left text-sm font-semibold whitespace-normal ${BORDA_ETAPA_CHECKLIST[etapa.cor]}`} onClick={() => { setEtapaChecklist(etapa.id); aoMudarAcao("checklist"); if (mobile) setChecklistDialogOpen(true); }}>
                <Icon size={14} className={etapa.id === "aeronave" ? "ml-[10px] -mr-[15px] flex flex-col gap-1 shrink-0" : "shrink-0"} aria-hidden /><span className="min-w-0 flex-1 break-words">{etapa.label.replace(/^\d+\. /, "")}</span>
              </MotionButton>;
            })}
            </div>
          </div>
        )}

        {mobile ? <div className="w-full min-w-0 space-y-2">
          <ExpandableActionBar size="md" expandOnFocus={false} activeId={acao === "dados" ? "dados" : undefined}
            classNames={{root:"w-full",track:"w-full justify-around bg-card shadow-sm backdrop-blur-none",item:"min-h-11 min-w-11 px-2 text-foreground",activeItem:"bg-primary/10 text-primary"}}
            items={[
              ...(aoAbrirPlano && !encerrado ? [{id:"plano",label:"Plano de voo",icon:<FileText size={18} aria-hidden />,onClick:()=>aoAbrirPlano(item.id)}] : []),
              {id:"dados",label:"Dados",icon:<ClipboardList size={18} aria-hidden />,onClick:()=>aoMudarAcao("dados")},
              ...(acoes.mostrarChecklist ? [{id:"briefing",label:briefing.gerando?"Gerando…":"Briefing",icon:<Download size={18} aria-hidden />,disabled:briefing.gerando,onClick:()=>void briefing.gerarBriefing()}] : []),
            ]} />
          {briefing.erro && <p role="alert" className="text-xs text-destructive">{briefing.erro}</p>}
        </div> : <div className="agenda-preparacao-acoes-card min-w-0 w-full lg:ml-[-44px] lg:mr-[119px] lg:w-[460px] lg:shrink-0 lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-2.5 lg:px-0 lg:py-0 lg:text-left lg:text-[13px] lg:leading-[17.5px] lg:font-light">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-[5px] px-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-foreground"><Plane size={18} className="shrink-0 text-primary" /> Ações do voo</span>
          </div>
          <div className="agenda-preparacao-botoes grid w-full min-w-0 grid-cols-2 gap-2 px-[9px] mx-[-1px] my-[-2px] lg:grid-cols-3">
            {aoAbrirPlano && !encerrado && (
              <MotionButton
                type="button"
                variant="secondary"
                className={CLASSE_BOTAO_PREPARACAO}
                onClick={() => aoAbrirPlano(item.id)}
              >
                <FileText size={14} className="shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 break-words">{planoAprovado ? "Abrir plano de voo" : "Preparar plano de voo"}</span>
              </MotionButton>
            )}
            {acoes.mostrarChecklist && <BotaoBriefingPreparacao item={item} />}
            <MotionButton
              type="button"
              variant={acao === "dados" ? "primary" : "secondary"}
              className={CLASSE_BOTAO_PREPARACAO}
              aria-pressed={acao === "dados"}
              onClick={() => aoMudarAcao("dados")}
            >
              <ClipboardList size={14} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 break-words">Dados do voo</span>
            </MotionButton>
          </div>
        </div>}

      </div>

      {/* Conteúdo expandido da ação selecionada */}
      {acao === "checklist" && acoes.mostrarChecklist && (
        mobile ? <Dialog open={checklistDialogOpen} onOpenChange={setChecklistDialogOpen}>
          <DialogContent className="agenda-checklist-mobile !fixed !inset-0 !m-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-0 !bg-background !p-0 flex flex-col overflow-hidden">
            <DialogHeader className="shrink-0 border-b border-border bg-card px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] pr-14 text-left">
              <DialogTitle className="text-lg font-bold">Checklist do voo</DialogTitle>
              <DialogDescription>{etapasChecklist.find(e => e.id === etapaChecklist)?.label}</DialogDescription>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <ChecklistPreVoo item={item} abaInicial={etapaChecklist} abaUnica aoAtualizarProgresso={aoAtualizarProgresso} aoConcluir={aoAtualizarTudo} />
            </div>
          </DialogContent>
        </Dialog> : <motion.section data-checklist-inline initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="min-w-0 rounded-2xl bg-card p-4 shadow-sm">
          <ChecklistPreVoo item={item} abaInicial={etapaChecklist} abaUnica aoAtualizarProgresso={aoAtualizarProgresso} aoConcluir={aoAtualizarTudo} />
        </motion.section>
      )}

      {acao === "dados" && detalhes}
    </div>
  );
}

function ConteudoAbaProximoVoo({
  proximo,
  tempoSoloMin,
  aoAbrir,
  aoAgendarProximaEtapa,
}: {
  proximo?: SolicitacaoVooInterna | null;
  tempoSoloMin: number | null;
  aoAbrir: (v: SolicitacaoVooInterna) => void;
  aoAgendarProximaEtapa: () => void;
}) {
  const botaoAgendarEtapa = (
    <button type="button" className={botaoAgenda} onClick={aoAgendarProximaEtapa}>
      <CalendarPlus size={15} aria-hidden />
      Agendar próxima etapa
    </button>
  );

  if (!proximo) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <p className="text-sm text-muted-foreground">
          Nenhum próximo agendamento confirmado identificado para esta aeronave.
        </p>
        {botaoAgendarEtapa}
      </div>
    );
  }

  return (
    <div
      className={`${subcardAgenda} flex flex-wrap items-center justify-between gap-3 p-4`}
    >
      <div>
        <p className="text-xs text-muted-foreground">
          Próximo voo da aeronave
        </p>
        <strong>
          {proximo.numero_voo || "Sem número"} · {proximo.origem} →{" "}
          {proximo.destino}
        </strong>
        <p className="mt-1 text-xs">
          Decolagem (UTC): {dataAgenda(proximo.data_agendada)} ·{" "}
          {horaAgenda(proximo.horario_previsto_agendamento)}
        </p>
        <p className="text-xs text-muted-foreground">
          Tempo de solo estimado: {duracaoAgenda(tempoSoloMin)}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {botaoAgendarEtapa}
        <button
          type="button"
          className={botaoAgenda}
          onClick={() => aoAbrir(proximo)}
        >
          Abrir próximo voo
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 4. COMPONENTE PRINCIPAL
// ============================================================================

export default function FichaAgendaOperacional(props: FichaAgendaOperacionalProps) {
  if (historicoAgenda(props.item)) {
    return <FichaHistoricoVoo {...props} />;
  }
  return <FichaOperacionalAtiva {...props} />;
}

function FichaHistoricoVoo({ item, operacao, itens, voosAoVivo }: FichaAgendaOperacionalProps) {
  const [aba, setAba] = useState<"jornada" | "briefing">("jornada");
  return <section className={cardAgenda + " space-y-3 p-3 sm:p-4"}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-lg font-bold">Histórico do voo {item.numero_voo || ""}</h2>
      <p className="text-sm text-muted-foreground">{item.origem} → {item.destino} · {dataAgenda(item.data_agendada)}</p></div>
      <StatusAgenda item={item} />
    </div>
    <nav className="flex flex-wrap gap-2" aria-label="Histórico do voo">
      <Button type="button" variant={aba === "jornada" ? "default" : "outline"} onClick={()=>setAba("jornada")}>Histórico de jornadas</Button>
      <Button type="button" variant={aba === "briefing" ? "default" : "outline"} onClick={()=>setAba("briefing")}>Briefing</Button>
    </nav>
    {aba === "jornada" ? <JornadaVoo item={operacao} modo="historico" somenteLeituraForcada incorporadoNaFicha voosEmOperacao={voosAoVivo} /> : <BriefingVooEncerrado item={item} operacao={operacao} itens={itens} />}
  </section>;
}

function FichaOperacionalAtiva({
  item,
  acaoInicial,
  operacao,
  aeronave,
  itens,
  voosAoVivo,
  erroAoVivo,
  detalhes,
  processando,
  aoAbrir,
  aoAbrirPlano,
  aoAtualizar,
  aoFinalizar,
  aoAgendarProximaEtapa,
}: FichaAgendaOperacionalProps) {
  const [tab, setTab] = useState<AbaId>("perna");
  const [acaoEscolhida, setAcao] = useState<AcaoPerna>(acaoInicial ?? null);
  const [horariosAbertos, setHorariosAbertos] = useState(false);
  const statusAnterior = useRef(item.status);
  const conteudoRef = useRef<HTMLDivElement>(null);
  const focarConteudo = useRef(false);
  const [progresso, setProgresso] = useState<number | undefined>();
  const [modoMapa, setModoMapa] = useState<ModoMapaAgenda>("terrestre");

  const tabId = useId();
  const reduzirMovimento = useReducedMotion() ?? false;

  const dados = useDadosFichaOperacional({
    item,
    operacao,
    aeronave,
    itens,
    voosAoVivo,
    erroAoVivo,
    progressoChecklist: progresso,
    abaAtiva: tab,
  });

  // O alerta precisa funcionar mesmo quando a ficha abre em outra aba.
  const retornoBaseElegivel =
    dados.podeEncerrarOperacao &&
    destinoFinalJornadaEhBase(dados.consultaJornada.data, aeronave?.base);
  const chaveAvisoRetornoBase = retornoBaseElegivel
    ? [
        operacao.id,
        dados.consultaJornada.data?.id,
        dados.consultaJornada.data?.pernas.at(-1)?.id,
        aeronave?.base?.trim().toUpperCase(),
      ].join(":")
    : null;
  const avisoRetornoBaseExibido = useRef<string | null>(null);
  useEffect(() => {
    if (
      !chaveAvisoRetornoBase ||
      avisoRetornoBaseExibido.current === chaveAvisoRetornoBase
    ) return;
    avisoRetornoBaseExibido.current = chaveAvisoRetornoBase;
    aoFinalizar(operacao);
  }, [chaveAvisoRetornoBase, aoFinalizar, operacao]);

  const checklistBloqueiaHorarios =
    !dados.podeHorarios &&
    dados.acoes.mostrarChecklist &&
    !dados.acoes.checklistConcluido &&
    !dados.consultaJornada.isLoading;
  const precisaChecklist = acaoEscolhida === "horarios" && checklistBloqueiaHorarios;
  const acao = precisaChecklist ? "checklist" : acaoEscolhida ?? (dados.passo.acao === "dados" ? "dados" :
    dados.passo.acao === "checklist" || dados.consultaJornada.isLoading ? null : "horarios");

  useEffect(() => {
    if (acaoInicial !== "horarios") return;
    if (checklistBloqueiaHorarios) {
      setTab("perna");
      setHorariosAbertos(false);
    } else {
      setTab("jornada");
      setAcao(null);
      setHorariosAbertos(true);
    }
  }, [acaoInicial, checklistBloqueiaHorarios]);

  useEffect(() => {
    if (statusAnterior.current === "pendente" && item.status !== "pendente") setAcao(null);
    statusAnterior.current = item.status;
  }, [item.status]);

  const abrirAcaoFicha = (novaAcao: AcaoPerna) => {
    const checklistBloqueia = novaAcao === "horarios" && checklistBloqueiaHorarios;
    const abaDestino = novaAcao === "horarios" && !checklistBloqueia
      ? "jornada"
      : "perna";
    setTab(abaDestino);
    setAcao(novaAcao === "horarios" && !checklistBloqueia ? null : novaAcao);
    setHorariosAbertos(novaAcao === "horarios" && !checklistBloqueia);
    const jaAberto = novaAcao === "horarios"
      ? horariosAbertos === !checklistBloqueia && acaoEscolhida === (checklistBloqueia ? "horarios" : null)
      : acaoEscolhida === novaAcao;
    if (tab === abaDestino && jaAberto) {
      conteudoRef.current?.focus();
      conteudoRef.current?.scrollIntoView({ block: "start", behavior: reduzirMovimento ? "instant" : "smooth" });
    } else {
      focarConteudo.current = true;
    }
  };

  useEffect(() => {
    if (!focarConteudo.current) return;
    focarConteudo.current = false;
    conteudoRef.current?.focus();
    conteudoRef.current?.scrollIntoView({ block: "start", behavior: reduzirMovimento ? "instant" : "smooth" });
  });

  const atualizarTudo = async () => {
    await aoAtualizar();
    await Promise.all([
      dados.permiteJornada
        ? dados.consultaJornada.refetch()
        : Promise.resolve(),
      dados.permiteJornada && tab === "mapa"
        ? dados.consultaHistorico.refetch()
        : Promise.resolve(),
      statusPermiteAbrirJornada(item.status)
        ? dados.consultaPreparacao.refetch()
        : Promise.resolve(),
    ]);
  };

  const abas: { id: AbaId; label: string; descricao: string }[] = [
    {
      id: "perna",
      label: "Preparação",
      descricao: dados.passo.etapa,
    },
    {
      id: "jornada",
      label: "Pernas da jornada",
      descricao: dados.consultaJornada.isError
        ? "Consulta indisponível"
        : dados.consultaJornada.isLoading
          ? "Carregando…"
          : `${dados.pernas.length} reg. · ${dados.futuros.length} plan.`,
    },
    {
      id: "proximo",
      label: "Próximo voo",
      descricao: dados.proximo
        ? `${dados.proximo.origem} → ${dados.proximo.destino}`
        : "Sem próximo voo",
    },
    {
      id: "mapa",
      label: "Mapa ao vivo",
      descricao: dados.mapaReal
        ? dados.sinalAoVivo
          ? "Rastreio em tempo real"
          : "Histórico de rastreio"
        : "Rota de referência",
    },
  ];

  const moverFocoAbas = (event: KeyboardEvent<HTMLButtonElement>) => {
    const atual = abas.findIndex((aba) => aba.id === tab);
    let novo = -1;

    if (event.key === "Home") novo = 0;
    else if (event.key === "End") novo = abas.length - 1;
    else if (event.key === "ArrowRight") novo = (atual + 1) % abas.length;
    else if (event.key === "ArrowLeft")
      novo = (atual - 1 + abas.length) % abas.length;

    if (novo < 0) return;

    event.preventDefault();
    setTab(abas[novo].id);
    setAcao(null);
    setHorariosAbertos(false);
    requestAnimationFrame(() =>
      document.getElementById(`agenda-tab-${tabId}-${abas[novo].id}`)?.focus()
    );
  };

  return (
    <div className="space-y-3">
      {/* 1. Cartão resumo do voo e ação principal */}
      <CabecalhoFichaVoo
        item={item}
        aeronave={aeronave}
        dados={dados}
        processando={processando}
        aoFinalizar={aoFinalizar}
        aoAbrirPlanejamentos={() => {
          setTab("jornada");
          setAcao(null);
          focarConteudo.current = true;
        }}
        aoAbrirAcao={abrirAcaoFicha}
      />

      {/* 2. Painel operacional dividido em abas */}
      <section className={`${cardAgenda} min-w-0 p-3 sm:p-4`}>
        <div className="border-b border-border pb-3">
          <nav
            role="tablist"
            className="agenda-ficha-tabs relative grid grid-cols-4 gap-1"
            aria-label="Detalhes operacionais"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-4 h-px bg-border"
            />
            {abas.map((aba, indice) => {
              const selecionada = tab === aba.id;
              return (
                <button
                  type="button"
                  key={aba.id}
                  id={`agenda-tab-${tabId}-${aba.id}`}
                  role="tab"
                  data-erp-step=""
                  aria-selected={selecionada}
                  aria-controls={`agenda-panel-${tabId}`}
                  tabIndex={selecionada ? 0 : -1}
                  onKeyDown={moverFocoAbas}
                  onClick={() => {
                    setTab(aba.id);
                    setAcao(null);
                    setHorariosAbertos(false);
                  }}
                  className="group agenda-step-button relative z-10 flex min-w-0 flex-col items-center gap-1.5 rounded-lg px-0.5 pb-1 text-center outline-none focus-visible:outline-none"
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                    selecionada
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground group-hover:border-primary/60 group-hover:text-primary"
                  } group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2`}>
                    {selecionada ? <Check size={15} aria-hidden /> : <span className="text-xs font-semibold">{indice + 1}</span>}
                  </span>
                  <span className="min-w-0 max-w-full">
                    <strong className={`block break-words text-[length:var(--app-font-caption)] leading-tight ${
                      selecionada ? "text-primary" : "text-foreground"
                    }`}>
                      {aba.label}
                    </strong>
                    <span className="mt-0.5 block break-words text-[length:var(--app-font-caption)] leading-tight text-muted-foreground">
                      {aba.descricao}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Conteúdo da aba ativa */}
        <div
          ref={conteudoRef}
          id={`agenda-panel-${tabId}`}
          role="tabpanel"
          aria-labelledby={`agenda-tab-${tabId}-${tab}`}
          tabIndex={0}
          className="min-w-0 pt-3"
        >
          {tab === "perna" && precisaChecklist && <p className="mb-3 text-sm text-muted-foreground">Conclua o checklist deste trecho para registrar o acionamento.</p>}
          {tab === "perna" && (
            <ConteudoAbaPerna
              item={item}
              detalhes={detalhes}
              dados={dados}
              acao={acao}
              aoMudarAcao={setAcao}
              aoAtualizarProgresso={setProgresso}
              aoAtualizarTudo={atualizarTudo}
              aoAbrirPlano={aoAbrirPlano}
            />
          )}

          {tab === "jornada" && (
            <ConteudoAbaJornada
              dados={dados}
              operacao={operacao}
              itens={itens}
              voosAoVivo={voosAoVivo}
              horariosAbertos={horariosAbertos}
              aoAbrirHorarios={() => setHorariosAbertos((abertos) => !abertos)}
              aoAtualizar={atualizarTudo}
              aoFinalizar={aoFinalizar}
              processando={processando}
              aoAbrirAgendamento={(id) => {
                const encontrado = itens.find((x) => x.id === id);
                if (encontrado) aoAbrir(encontrado);
              }}
              aoFecharHorarios={() => setHorariosAbertos(false)}
              aoAbrirPlanejamento={(id) => {
                const planejamento = itens.find(v => v.id === id);
                if (planejamento) aoAbrir(planejamento);
              }}
            />
          )}

          {tab === "proximo" && (
            <ConteudoAbaProximoVoo
              proximo={dados.proximo}
              tempoSoloMin={dados.tempoSoloMin}
              aoAbrir={aoAbrir}
              aoAgendarProximaEtapa={aoAgendarProximaEtapa}
            />
          )}

          {tab === "mapa" && (
            <ConteudoAbaMapa
              item={item}
              dados={dados}
              modoMapa={modoMapa}
              aoMudarModoMapa={setModoMapa}
            />
          )}
        </div>
      </section>
    </div>
  );
}
