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
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import MapLibre, {
  Source,
  Layer,
  Marker,
  NavigationControl,
} from "react-map-gl/maplibre";
import type { FeatureCollection, LineString } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Plane,
  CalendarPlus,
  Clock3,
  Navigation,
  Play,
  ChevronRight,
  FileText,
  Trash2,
  CheckCircle2,
  Circle,
  ChevronDown,
  Flag,
} from "lucide-react";

import {
  buscarJornadaVoo,
  buscarPlanosVoo,
  buscarRotaerOperacao,
  buscarHistoricoRastreio,
  type SolicitacaoVooInterna,
  type AeronaveAgendamento,
  type VooEmOperacao,
} from "@/lib/colaborador-api";
import { combinarTrilhas, vooComSinalNoAr } from "@/lib/rastreio";
import { MorphPopover, MorphPopoverContent, MorphPopoverTrigger } from "@/components/motion/popover-morph";
import ChecklistPreVoo from "./ChecklistPreVoo";
import JornadaVoo from "./JornadaVoo";
import BriefingVooEncerrado from "./BriefingVooEncerrado";
import PesoBalanceamentoFicha from "./PesoBalanceamentoFicha";
import {
  calcularProgressoChecklist,
  obterAcoesAgendamento,
  statusPermiteAbrirJornada,
} from "./agendamentoCardFlow";
import { botaoAgenda, cardAgenda, subcardAgenda } from "./AgendamentoShell";
import {
  dataAgenda,
  duracaoAgenda,
  horaAgenda,
  instanteAgenda,
  historicoAgenda,
  proximoAgenda,
  planoAgenda,
} from "./agendaOperacionalModel";
import { proximoPassoAgendamento } from "./proximoPassoAgendamento";
import { StatusAgenda } from "./ListaAgendaOperacional";
import { MenuOpcoesAgenda } from "./MenuOpcoesAgenda";
import {
  AvisoCartaAgenda,
  SeletorMapaAgenda,
  estiloMapaAgenda,
  type ModoMapaAgenda,
} from "./MapaAgendaCamadas";
import {
  buscarEstadoPlanoPreparacao,
  planoConferidoNaPreparacao,
} from "./estadoPlanoPreparacao";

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
  aoNovoAgendamento?: () => void;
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
  aoExcluir: (v: SolicitacaoVooInterna) => void;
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
  const passo = proximoPassoAgendamento({
    status: item.status,
    encerrado,
    planejada: Boolean(planejada),
    podeHorarios,
    mostraChecklist: acoes.mostrarChecklist,
    checklistIniciado: Boolean(item.checklist_status || progressoChecklist || item.checklist_itens_respondidos),
    podeFinalizar: !item.solicitacao_origem_id && acoes.podeFinalizar && (!jornadaAtual || jornadaAtual.status === "encerrada"),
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

  const planoAprovado =
    !consultaPreparacao.isError &&
    planoConferidoNaPreparacao(consultaPreparacao.data);

  // --- Coordenadas e rastreio ---
  const plano = planoAgenda(consultaPlanos.data || [], item);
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
  const mapaReal = Boolean(
    rastreio &&
      (sinalAoVivo || rastreio.trilha?.length)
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

  const dataItem = item.data_agendada.slice(0, 10);
  const jornadasDia = encerrado
    ? jornadas
    : jornadas.filter(
        (j) =>
          j.data?.slice(0, 10) === dataItem ||
          (!planejada && item.jornada_id === j.id)
      );

  const pernas = jornadasDia
    .flatMap((j) =>
      (j.pernas || []).map((p) => ({ ...p, jornada: j.numero_jornada }))
    )
    .filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i)
    .sort((a, b) => a.jornada - b.jornada || a.numero - b.numero);

  const futuros = (operacao.pernas_planejadas || []).filter(
    (p) => p.status === "PLANEJADA"
  );

  // --- Horários reais desta perna ---
  const correspondentes = pernas.filter(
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

function CampoInfo({ nome, valor }: { nome: string; valor: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 py-2 text-xs last:border-0 dark:border-slate-800/80">
      <dt className="shrink-0 text-muted-foreground">{nome}</dt>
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
  acaoAtiva,
  processando,
  aoFinalizar,
  aoAbrirPlanejamentos,
  aoAbrirAcao,
  aoNovoAgendamento,
}: {
  item: SolicitacaoVooInterna;
  aeronave?: AeronaveAgendamento;
  dados: DadosFicha;
  acaoAtiva: AcaoPerna;
  processando: boolean;
  aoFinalizar: (v: SolicitacaoVooInterna) => void;
  aoAbrirPlanejamentos: () => void;
  aoAbrirAcao: (acao: AcaoPerna) => void;
  aoNovoAgendamento?: () => void;
}) {
  const [fichaAberta, setFichaAberta] = useState(true);
  const [fotoFalhou, setFotoFalhou] = useState(false);

  const numeroVooFormatado = item.numero_voo
    ? `#${item.numero_voo.replace(/^#/, "")}`
    : "sem número";

  return (
    <section className={`${cardAgenda} flex flex-col gap-3 p-3 sm:p-4`}>
      {/* Topo: identificação do voo + status + botão recolher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground">
            FICHA DO VOO
          </p>
          <h2 className="text-xl font-bold">Voo {numeroVooFormatado}</h2>
        </div>

        <div className="flex items-center gap-2">
          <StatusAgenda item={item} />
          <button
            type="button"
            aria-expanded={fichaAberta}
            aria-controls="ficha-voo-corpo"
            onClick={() => setFichaAberta((aberto) => !aberto)}
            className="agenda-control"
          >
            <ChevronDown
              size={14}
              className={fichaAberta ? "rotate-180" : ""}
            />
            {fichaAberta ? "Recolher ficha" : "Expandir ficha"}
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
            <div
              className={`${subcardAgenda} flex min-h-20 items-center gap-3 px-3 py-2`}
            >
              {aeronave?.url_imagem && !fotoFalhou ? (
                <img
                  src={aeronave.url_imagem}
                  alt=""
                  className="h-16 w-28 shrink-0 object-contain"
                  onError={() => setFotoFalhou(true)}
                />
              ) : (
                <Plane
                  size={37}
                  className="mx-3 shrink-0 text-[color:var(--app-info)]"
                />
              )}

              <div className="min-w-0">
                <strong className="block text-base">
                  {item.matricula_registro ||
                    aeronave?.matricula_registro ||
                    "Sem aeronave"}
                </strong>
              </div>
            </div>

            {!dados.vinculoValido && !dados.encerrado && (
              <p
                role="alert"
                className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200 sm:col-span-2"
              >
                O vínculo com a operação original não está disponível. Confira o
                agendamento antes de iniciar horários.
              </p>
            )}

            <dl className="flex-1">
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
              />
            </dl>

            {dados.planoAprovado && (
              <div
                className="agenda-status"
                data-tone="success"
                title="Conferência interna registrada no checklist; não representa autorização ATC"
              >
                <CheckCircle2 size={14} />
                Plano de voo aprovado
              </div>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <BotaoAcaoPrincipal
          item={item}
          dados={dados}
          processando={processando}
          aoFinalizar={aoFinalizar}
          aoAbrirPlanejamentos={aoAbrirPlanejamentos}
          aoAbrirAcao={aoAbrirAcao}
        />

        {aoNovoAgendamento && <button type="button" className="agenda-control" onClick={aoNovoAgendamento}>
          <CalendarPlus size={15} aria-hidden /> Novo agendamento
        </button>}
        {dados.podeHorarios && dados.passo.acao !== "horarios" && <button type="button" className="agenda-control" onClick={() => aoAbrirAcao("horarios")}>
          <Clock3 size={15} aria-hidden /> Atualizar horários
        </button>}

        {acaoAtiva !== "dados" && !dados.encerrado && (
          <button
            type="button"
            className="agenda-control"
            onClick={() => aoAbrirAcao("dados")}
          >
            <FileText size={13} />
            Ver detalhes do voo
            <ChevronRight size={13} />
          </button>
        )}
      </div>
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
  aoAbrirHorarios,
  aoAbrirPlanejamento,
}: {
  dados: DadosFicha;
  aoAbrirHorarios: () => void;
  aoAbrirPlanejamento: (id: string) => void;
}) {
  const { pernas, futuros, consultaJornada, permiteJornada, encerrado, podeHorarios } = dados;

  return (
    <div className="space-y-3">
      {permiteJornada && (encerrado || podeHorarios) && (
        <button type="button" className={botaoAgenda} onClick={aoAbrirHorarios}>
          <Clock3 size={15} aria-hidden />
          {encerrado ? "Ver histórico completo" : "Abrir horários e jornada"}
        </button>
      )}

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

      {pernas.length > 0 && <ul className="ml-2 space-y-2 border-l border-border pl-4" aria-label="Pernas registradas">
        {pernas.map(p => (
          <li key={p.id} className={`${subcardAgenda} relative space-y-2 p-3`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="absolute -left-[22px] top-4 size-2.5 rounded-full border-2 border-background bg-primary" aria-hidden />
              <div>
                <span className="block text-xs font-medium text-muted-foreground">Jornada {p.jornada} · Trecho {p.numero}</span>
                <strong className="block text-base">{p.origem} → {p.destino}</strong>
              </div>
              <span className="text-xs text-muted-foreground">{calcularDuracaoReal(p.horario_dep, p.horario_pouso)}</span>
            </div>
            <dl className="grid grid-cols-4 gap-2 text-xs tabular-nums">
              {([["AC", p.horario_ac], ["DEP", p.horario_dep], ["POU", p.horario_pouso], ["COR", p.horario_corte]] as const)
                .map(([rotulo, horario]) => (
                  <div key={rotulo}><dt className="text-muted-foreground">{rotulo}</dt><dd>{horaAgenda(horario)}</dd></div>
                ))}
            </dl>
          </li>
        ))}
      </ul>}

      {futuros.length > 0 && <section aria-label="Próximos voos da operação" className="space-y-2">
        <h3 className="text-sm font-semibold">Próximos voos da operação</h3>
        {futuros.map(p => <button key={p.id} type="button"
          className={`${subcardAgenda} flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-muted/40`}
          onClick={() => aoAbrirPlanejamento(p.id)}>
          <span><strong className="block text-sm">{p.origem} → {p.destino}</strong>
            <span className="text-xs text-muted-foreground">{dataAgenda(p.data_prevista)} · {horaAgenda(p.horario_previsto)}</span>
          </span>
          <ChevronRight size={15} className="shrink-0" aria-hidden />
        </button>)}
      </section>}
    </div>
  );
}

function MenuOpcoesPerna({
  aoNovaPerna,
  aoEncerrarJornada,
  aoVerVoo,
}: {
  aoNovaPerna?: () => void;
  aoEncerrarJornada?: () => void;
  aoVerVoo: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const escolher = (acao: () => void) => () => {
    setAberto(false);
    acao();
  };
  const classeItem = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted";

  return (
    <MorphPopover open={aberto} onOpenChange={setAberto}>
      <MorphPopoverTrigger>
        <button type="button" className="agenda-control">
          Opções <ChevronDown size={14} aria-hidden />
        </button>
      </MorphPopoverTrigger>
      <MorphPopoverContent align="start" className="w-56 p-2">
        {aoNovaPerna && (
          <button type="button" className={classeItem} onClick={escolher(aoNovaPerna)}>
            <CalendarPlus size={15} aria-hidden /> Criar nova perna
          </button>
        )}
        {aoEncerrarJornada && (
          <button type="button" className={classeItem} onClick={escolher(aoEncerrarJornada)}>
            <Flag size={15} aria-hidden /> Encerrar jornada
          </button>
        )}
        <button type="button" className={classeItem} onClick={escolher(aoVerVoo)}>
          <Plane size={15} aria-hidden /> Ver voo
        </button>
      </MorphPopoverContent>
    </MorphPopover>
  );
}

function ConteudoAbaPerna({
  item,
  operacao,
  itens,
  voosAoVivo,
  detalhes,
  dados,
  acao,
  aoMudarAcao,
  aoAtualizarProgresso,
  aoAtualizarTudo,
  aoAbrir,
  aoAbrirPlano,
  aoExcluir,
  aoNovaPerna,
}: {
  item: SolicitacaoVooInterna;
  operacao: SolicitacaoVooInterna;
  itens: SolicitacaoVooInterna[];
  voosAoVivo: VooEmOperacao[];
  detalhes: ReactNode;
  dados: DadosFicha;
  acao: AcaoPerna;
  aoMudarAcao: (nova: AcaoPerna) => void;
  aoAtualizarProgresso: (valor: number) => void;
  aoAtualizarTudo: () => Promise<void>;
  aoAbrir: (v: SolicitacaoVooInterna) => void;
  aoAbrirPlano?: (id: string) => void;
  aoExcluir: (v: SolicitacaoVooInterna) => void;
  aoNovaPerna?: () => void;
}) {
  const {
    acoes,
    encerrado,
    podeHorarios,
    permiteJornada,
    planoAprovado,
    chegadaEstimada,
    depReal,
    pouReal,
    planejada,
  } = dados;
  const jornadaAtual = dados.consultaJornada.data;
  const jornadaAberta = podeHorarios && Boolean(jornadaAtual) && jornadaAtual?.status !== "encerrada";

  return (
    <div className="space-y-3">
      {/* Resumo rápido de horários e aeronave */}
      <div className="grid gap-2 sm:grid-cols-3">
        <div className={`${subcardAgenda} p-3`}>
          <p className="text-xs text-muted-foreground">Janela prevista (UTC)</p>
          <strong className="text-sm">
            {horaAgenda(item.horario_previsto_agendamento)} →{" "}
            {horaAgenda(chegadaEstimada)}
          </strong>
        </div>

        <div className={`${subcardAgenda} p-3`}>
          <p className="text-xs text-muted-foreground">Horários reais (UTC)</p>
          <strong className="text-sm">
            {horaAgenda(depReal)} → {horaAgenda(pouReal)}
          </strong>
        </div>

        <div className={`${subcardAgenda} p-3`}>
          <p className="text-xs text-muted-foreground">Aeronave alocada</p>
          <strong className="text-sm">{item.matricula_registro || "—"}</strong>
        </div>
      </div>

      {/* Barra de ações secundárias da perna */}
      <div className="flex flex-wrap items-center gap-2">
        {acoes.mostrarChecklist && (
          <button
            type="button"
            className="agenda-control"
            aria-pressed={acao === "checklist"}
            onClick={() => aoMudarAcao("checklist")}
          >
            Checklist
          </button>
        )}

        {(podeHorarios || (encerrado && permiteJornada)) && (
          <button
            type="button"
            className="agenda-control"
            aria-pressed={acao === "horarios"}
            onClick={() => aoMudarAcao("horarios")}
          >
            Horários e jornada
          </button>
        )}

        {aoAbrirPlano && !encerrado && (
          <button
            type="button"
            className="agenda-control"
            onClick={() => aoAbrirPlano(item.id)}
          >
            <FileText size={13} className="mr-1 inline" />
            {planoAprovado ? "Abrir plano de voo" : "Preparar plano de voo"}
          </button>
        )}

        {acoes.checklistConcluido && !encerrado && (
          <PesoBalanceamentoFicha
            item={item}
            rotuloBotao="Peso e balanceamento"
          />
        )}

        <button
          type="button"
          className="agenda-control"
          aria-pressed={acao === "dados"}
          onClick={() => aoMudarAcao("dados")}
        >
          Dados do voo
        </button>

        <MenuOpcoesPerna
          aoNovaPerna={aoNovaPerna}
          aoEncerrarJornada={jornadaAberta ? () => aoMudarAcao("horarios") : undefined}
          aoVerVoo={() => aoMudarAcao("dados")}
        />

        {!encerrado && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10"
            onClick={() => aoExcluir(item)}
          >
            <Trash2 size={13} />
            Remover
          </button>
        )}
      </div>

      {/* Conteúdo expandido da ação selecionada */}
      {acao === "checklist" && acoes.mostrarChecklist && (
        <ChecklistPreVoo
          item={item}
          aoEditarAgendamento={() => aoMudarAcao("dados")}
          aoAtualizarProgresso={aoAtualizarProgresso}
          aoConcluir={aoAtualizarTudo}
        />
      )}

      {acao === "horarios" && (podeHorarios || (encerrado && permiteJornada)) && (
        <JornadaVoo
          incorporadoNaFicha
          item={operacao}
          agendamentoSelecionado={planejada}
          modo={encerrado ? "historico" : "atualizar"}
          permitirMapa={false}
          voosEmOperacao={voosAoVivo}
          aoAbrirAgendamento={(id) => {
            const encontrado = itens.find((x) => x.id === id);
            if (encontrado) aoAbrir(encontrado);
          }}
          aoAtualizarAgendamento={aoAtualizarTudo}
          aoFechar={() => aoMudarAcao(null)}
        />
      )}

      {acao === "dados" && detalhes}
    </div>
  );
}

function ConteudoAbaProximoVoo({
  proximo,
  tempoSoloMin,
  aoAbrir,
}: {
  proximo?: SolicitacaoVooInterna | null;
  tempoSoloMin: number | null;
  aoAbrir: (v: SolicitacaoVooInterna) => void;
}) {
  if (!proximo) {
    return (
      <p className="py-3 text-sm text-muted-foreground">
        Nenhum próximo agendamento confirmado identificado para esta aeronave.
      </p>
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

      <button
        type="button"
        className={botaoAgenda}
        onClick={() => aoAbrir(proximo)}
      >
        Abrir próximo voo
        <ChevronRight size={15} />
      </button>
    </div>
  );
}

// ============================================================================
// 4. COMPONENTE PRINCIPAL
// ============================================================================

export default function FichaAgendaOperacional(props: FichaAgendaOperacionalProps) {
  if (historicoAgenda(props.item)) {
    return <BriefingVooEncerrado item={props.item} operacao={props.operacao} itens={props.itens} />;
  }
  return <FichaOperacionalAtiva {...props} />;
}

function FichaOperacionalAtiva({
  item,
  acaoInicial,
  aoNovoAgendamento,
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
  aoExcluir,
}: FichaAgendaOperacionalProps) {
  const [tab, setTab] = useState<AbaId>("perna");
  const [acaoEscolhida, setAcao] = useState<AcaoPerna>(acaoInicial ?? null);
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

  const precisaChecklist = acaoEscolhida === "horarios" && !dados.podeHorarios && dados.acoes.mostrarChecklist && !dados.acoes.checklistConcluido && !dados.consultaJornada.isLoading;
  const acao = precisaChecklist ? "checklist" : acaoEscolhida ?? (dados.passo.acao === "dados" ? "dados" :
    dados.passo.acao === "checklist" || dados.consultaJornada.isLoading ? null : "horarios");

  useEffect(() => {
    if (statusAnterior.current === "pendente" && item.status !== "pendente") setAcao(null);
    statusAnterior.current = item.status;
  }, [item.status]);

  const abrirAcaoNaPerna = (novaAcao: AcaoPerna) => {
    setTab("perna");
    setAcao(novaAcao);
    if (tab === "perna" && novaAcao === acao) {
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
      label: "Preparação e horários",
      descricao: dados.passo.etapa,
    },
    {
      id: "jornada",
      label: "Pernas da jornada",
      descricao: `${dados.pernas.length} registrada(s)`,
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
        acaoAtiva={acao}
        processando={processando}
        aoFinalizar={aoFinalizar}
        aoAbrirPlanejamentos={() => {
          setTab("jornada");
          setAcao(null);
          focarConteudo.current = true;
        }}
        aoAbrirAcao={abrirAcaoNaPerna}
        aoNovoAgendamento={!dados.encerrado && dados.permiteJornada ? aoNovoAgendamento : undefined}
      />

      {/* 2. Painel operacional dividido em abas */}
      <section className={`${cardAgenda} min-w-0 p-3 sm:p-4`}>
        <div className="border-b border-border pb-3">
          <LayoutGroup id={`agenda-tabs-${tabId}`}>
            <nav
              role="tablist"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              aria-label="Detalhes operacionais"
            >
              {abas.map((aba) => {
                const selecionada = tab === aba.id;
                return (
                  <button
                    type="button"
                    key={aba.id}
                    id={`agenda-tab-${tabId}-${aba.id}`}
                    role="tab"
                    aria-selected={selecionada}
                    aria-controls={`agenda-panel-${tabId}`}
                    tabIndex={selecionada ? 0 : -1}
                    onKeyDown={moverFocoAbas}
                    onClick={() => {
                      setTab(aba.id);
                      setAcao(null);
                    }}
                    className={`agenda-control agenda-detail-tab relative overflow-hidden ${
                      selecionada ? "border-primary/50 bg-primary/5" : ""
                    }`}
                  >
                    <span className="relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current">
                      {selecionada ? (
                        <CheckCircle2 size={15} />
                      ) : (
                        <Circle size={12} />
                      )}
                    </span>

                    <span className="relative z-10 min-w-0 text-left">
                      <strong className="block text-xs">{aba.label}</strong>
                      <span className="block truncate text-[11px]">
                        {aba.descricao}
                      </span>
                    </span>

                    {selecionada && (
                      <motion.span
                        aria-hidden="true"
                        layoutId={`agenda-tab-indicator-${tabId}`}
                        transition={{
                          layout: {
                            duration: reduzirMovimento ? 0 : 0.22,
                            ease: "easeInOut",
                          },
                        }}
                        className="pointer-events-none absolute inset-0 rounded-lg bg-primary/10"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </LayoutGroup>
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
              operacao={operacao}
              itens={itens}
              voosAoVivo={voosAoVivo}
              detalhes={detalhes}
              dados={dados}
              acao={acao}
              aoMudarAcao={setAcao}
              aoAtualizarProgresso={setProgresso}
              aoAtualizarTudo={atualizarTudo}
              aoAbrir={aoAbrir}
              aoAbrirPlano={aoAbrirPlano}
              aoExcluir={aoExcluir}
              aoNovaPerna={!dados.encerrado && dados.permiteJornada ? aoNovoAgendamento : undefined}
            />
          )}

          {tab === "jornada" && (
            <ConteudoAbaJornada
              dados={dados}
              aoAbrirHorarios={() => abrirAcaoNaPerna("horarios")}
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
