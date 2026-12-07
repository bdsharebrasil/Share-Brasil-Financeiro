import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  CalendarDays,
  Gauge,
  ImageOff,
  MapPin,
  Plane,
  ShieldAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CtmRegistro } from "@/lib/colaborador-api";
import CtmModelo3D from "./CtmModelo3D";

export type IndicadorVisaoGeralCtm = {
  id: string;
  nome: string;
  valor?: number | string | null;
  icon: LucideIcon;
  onClick: () => void;
};

type VistaAeronave = "lateral" | "frontal" | "topo";

type Hotspot = {
  componente: string;
  x: number;
  y: number;
};

type Props = {
  aeronave: CtmRegistro | null | undefined;
  indicadores: IndicadorVisaoGeralCtm[];
  carregando?: boolean;
  podeEditar?: boolean;
  aoCriarOas?: () => void;
  ocultarVisual?: boolean;
  contadorReferencia?: ReactNode;
};

const formatarNumero = (valor: unknown) => {
  if (valor == null || valor === "") return "—";
  const numero = Number(valor);
  return Number.isFinite(numero)
    ? numero.toLocaleString("pt-BR", { maximumFractionDigits: 0 })
    : String(valor);
};

const formatarStatus = (valor: unknown) => {
  const status = String(valor ?? "").trim();
  if (!status) return "Status não informado";
  if (status.toLowerCase() === "ativa") return "Ativa";
  return status.replace(/[_-]+/g, " ").replace(/^./, (letra) => letra.toLocaleUpperCase("pt-BR"));
};

function lerHotspots(valor: unknown): Hotspot[] {
  try {
    const dados = typeof valor === "string" ? JSON.parse(valor) : valor;
    if (!Array.isArray(dados)) return [];
    return dados.filter((item): item is Hotspot =>
      item &&
      typeof item.componente === "string" &&
      item.componente.trim().length > 0 &&
      Number.isFinite(Number(item.x)) && Number(item.x) >= 0 && Number(item.x) <= 100 &&
      Number.isFinite(Number(item.y)) && Number(item.y) >= 0 && Number(item.y) <= 100,
    );
  } catch {
    return [];
  }
}

export default function CtmAeronaveVisaoGeral({
  aeronave,
  indicadores,
  carregando = false,
  podeEditar = false,
  aoCriarOas,
  ocultarVisual = false,
  contadorReferencia,
}: Props) {
  const [vista, setVista] = useState<VistaAeronave>("lateral");
  const [modoVisual, setModoVisual] = useState<"3d" | "2d">("2d");
  const [fallbackAtivo, setFallbackAtivo] = useState(false);
  const [imagemIndisponivel, setImagemIndisponivel] = useState(false);
  const glbUrl = String(aeronave?.modelo_visual_glb_url ?? "").trim();
  const temModelo3d = Boolean(glbUrl);

  useEffect(() => {
    setVista("lateral");
    setModoVisual(temModelo3d ? "3d" : "2d");
    setFallbackAtivo(false);
    setImagemIndisponivel(false);
  }, [aeronave?.id, temModelo3d]);

  const imagensDoModelo = {
    lateral: aeronave?.modelo_imagem_lateral_url,
    frontal: aeronave?.modelo_imagem_frontal_url,
    topo: aeronave?.modelo_imagem_topo_url,
  } as const;
  const opcoesVista = useMemo(() => {
    const vistas = [
      { id: "lateral" as const, nome: "Lateral", url: imagensDoModelo.lateral || aeronave?.url_imagem },
      { id: "frontal" as const, nome: "Frontal", url: imagensDoModelo.frontal },
      { id: "topo" as const, nome: "Superior", url: imagensDoModelo.topo },
    ];
    return vistas.filter((item) => typeof item.url === "string" && item.url.trim().length > 0);
  }, [aeronave?.url_imagem, imagensDoModelo.frontal, imagensDoModelo.lateral, imagensDoModelo.topo]);
  const vistaAtual = opcoesVista.find((item) => item.id === vista) ?? opcoesVista[0];
  const imagemModeloAtual = vistaAtual?.id === vista && Boolean(imagensDoModelo[vista]);
  const srcImagem = fallbackAtivo ? aeronave?.url_imagem : vistaAtual?.url;
  const hotspots = useMemo(() => lerHotspots(aeronave?.modelo_visual_hotspots_json), [aeronave?.modelo_visual_hotspots_json]);
  const modelo = String(aeronave?.performance_modelo || aeronave?.modelo || "Modelo não informado");
  const fabricante = String(aeronave?.fabricante || "Fabricante não informado");
  const matricula = String(aeronave?.matricula_registro || "Aeronave selecionada");
  const cruzeiro = aeronave?.performance_velocidade_cruzeiro_kt ?? aeronave?.velocidade_cruzeiro;
  const teto = aeronave?.performance_teto_servico_ft;
  const nivelMin = aeronave?.performance_nivel_cruzeiro_min_ft;
  const nivelMax = aeronave?.performance_nivel_cruzeiro_max_ft;
  const rvsm = aeronave?.performance_aprovado_rvsm;
  const statusAtivo = String(aeronave?.status || "").trim().toLowerCase() === "ativa";

  return (
    <section
      aria-label={`Visão geral da aeronave ${matricula}`}
      aria-busy={carregando}
      className={`relative isolate overflow-hidden rounded-[28px] border border-sky-200/80 bg-[radial-gradient(ellipse_at_48%_40%,rgba(186,230,253,.62),rgba(248,252,255,.95)_55%,rgba(241,245,249,.96))] p-4 shadow-[0_3px_8px_rgba(15,23,42,.05),0_24px_48px_-32px_rgba(15,23,42,.28)] transition-opacity dark:border-slate-700 dark:bg-[radial-gradient(ellipse_at_48%_40%,rgba(14,116,144,.2),rgba(15,23,42,.96)_55%,rgba(15,23,42,.98))] sm:p-6 ${carregando ? "opacity-70" : ""}`}
    >
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 -z-10 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl dark:bg-cyan-500/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-52 w-72 rounded-full bg-blue-200/30 blur-3xl dark:bg-blue-700/10" />

      <div className={`grid gap-x-5 gap-y-6 ${ocultarVisual ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(290px,.9fr)_minmax(380px,1.1fr)]" : "md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] xl:grid-cols-[minmax(205px,.88fr)_minmax(360px,1.48fr)_minmax(225px,.92fr)]"}`}>
        <div className={`flex flex-col justify-center ${ocultarVisual ? "order-1" : "order-2 md:order-2 xl:order-1"}`}>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-sky-800 dark:text-sky-300">
            <Plane size={14} /> Aeronave monitorada
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-extrabold tracking-[-.045em] text-slate-900 dark:text-white sm:text-[30px]">{matricula}</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusAtivo ? "border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusAtivo ? "bg-emerald-500" : "bg-amber-500"}`} />
              {formatarStatus(aeronave?.status)}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{fabricante}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{modelo}</p>
          <p className="mt-3 max-w-[28rem] text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Acompanhe a situação técnica e as ações prioritárias desta aeronave.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <Facto icon={MapPin} rotulo="Base" valor={aeronave?.base || "—"} />
            <Facto icon={CalendarDays} rotulo="Ano" valor={aeronave?.ano || "—"} />
            <Facto icon={BadgeCheck} rotulo="Nº de série" valor={aeronave?.numero_serie || "—"} />
            {contadorReferencia ?? <Facto icon={Gauge} rotulo="Motores" valor={aeronave?.numero_motores == null ? "—" : `${formatarNumero(aeronave.numero_motores)} ×`} />}
          </div>

          {podeEditar && aoCriarOas && (
            <Button className="mt-4 h-10 w-full justify-between rounded-xl px-3.5 text-xs font-semibold shadow-sm" onClick={aoCriarOas}>
              Nova ordem de serviço <ArrowRight size={15} />
            </Button>
          )}
        </div>

        {!ocultarVisual && <div className="order-1 min-w-0 md:order-1 xl:order-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-2.5 py-1 text-[10px] font-semibold text-slate-600 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/55 dark:text-slate-300">
              {modoVisual === "3d" && temModelo3d
                ? "Modelo 3D compartilhado"
                : imagemModeloAtual && !fallbackAtivo
                  ? "Visual compartilhado do modelo"
                  : "Foto cadastrada da aeronave"}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {temModelo3d && (
                <button
                  type="button"
                  aria-pressed={modoVisual === "3d"}
                  onClick={() => setModoVisual("3d")}
                  className="rounded-lg border border-sky-200 bg-white/85 px-2.5 py-1 text-[10px] font-semibold text-sky-800 shadow-sm transition hover:bg-sky-50 aria-pressed:border-sky-300 aria-pressed:bg-sky-100 dark:border-slate-700 dark:bg-slate-900/70 dark:text-sky-300 dark:hover:bg-slate-800 dark:aria-pressed:border-sky-700 dark:aria-pressed:bg-sky-950/60"
                >
                  Modelo 3D
                </button>
              )}
              {temModelo3d && opcoesVista.length > 0 && (
                <button
                  type="button"
                  aria-pressed={modoVisual === "2d"}
                  onClick={() => setModoVisual("2d")}
                  className="rounded-lg border border-slate-200 bg-white/75 px-2.5 py-1 text-[10px] font-semibold text-slate-600 shadow-sm transition hover:bg-white aria-pressed:border-sky-300 aria-pressed:bg-sky-50 aria-pressed:text-sky-800 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:aria-pressed:border-sky-700 dark:aria-pressed:bg-sky-950/60 dark:aria-pressed:text-sky-300"
                >
                  Fotos
                </button>
              )}
            </div>
          </div>

          {modoVisual === "2d" && opcoesVista.length > 1 && (
            <div role="tablist" aria-label="Vistas da aeronave" className="mb-2 flex w-fit rounded-xl border border-white/80 bg-white/65 p-1 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/50">
              {opcoesVista.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={vista === item.id}
                  onClick={() => { setVista(item.id); setFallbackAtivo(false); setImagemIndisponivel(false); }}
                  className="rounded-lg px-2.5 py-1 text-[10px] font-semibold text-slate-500 transition hover:text-slate-900 aria-selected:bg-white aria-selected:text-sky-800 aria-selected:shadow-sm dark:text-slate-400 dark:hover:text-white dark:aria-selected:bg-slate-800 dark:aria-selected:text-sky-300"
                >
                  {item.nome}
                </button>
              ))}
            </div>
          )}

          <div
            className="relative flex min-h-[270px] items-center justify-center overflow-hidden rounded-[24px] border border-white/60 bg-white/35 px-3 py-4 dark:border-slate-700/70 dark:bg-slate-950/15 sm:min-h-[320px]"
            style={modoVisual === "3d" && temModelo3d ? {
              background: "radial-gradient(ellipse at 50% 46%, rgba(15,23,42,.98) 0%, rgba(8,47,73,.94) 54%, rgba(15,23,42,.98) 100%)",
            } : undefined}
          >
            <div aria-hidden className="pointer-events-none absolute bottom-[15%] left-1/2 h-[35%] w-[82%] -translate-x-1/2 rotate-[-7deg] rounded-[50%] border-[3px] border-sky-500/55 shadow-[0_10px_22px_-15px_rgba(14,165,233,.75)]" />
            <div aria-hidden className="pointer-events-none absolute bottom-[19%] left-1/2 h-[28%] w-[70%] -translate-x-1/2 rotate-[-7deg] rounded-[50%] border border-sky-300/50 dark:border-sky-400/20" />
            <div aria-hidden className="pointer-events-none absolute bottom-[12%] left-1/2 h-5 w-[62%] -translate-x-1/2 rounded-full bg-sky-500/10 blur-xl" />

            {modoVisual === "3d" && temModelo3d ? (
              <CtmModelo3D
                src={glbUrl}
                alt={`${fabricante} ${modelo}, matrícula ${matricula}`}
                onFalha={() => { setModoVisual("2d"); setFallbackAtivo(false); setImagemIndisponivel(false); }}
              />
            ) : srcImagem && !imagemIndisponivel ? (
              <div className="relative z-10 flex h-[205px] w-full items-center justify-center sm:h-[260px]">
                <img
                  src={srcImagem}
                  alt={`${imagemModeloAtual && !fallbackAtivo ? "Visual do modelo" : "Foto da aeronave"} ${fabricante} ${modelo}${imagemModeloAtual ? "" : `, matrícula ${matricula}`}`}
                  loading="lazy"
                  className="h-full w-full select-none object-contain drop-shadow-[0_18px_18px_rgba(15,23,42,.22)]"
                  onError={() => {
                    if (!fallbackAtivo && vista === "lateral" && imagensDoModelo.lateral && aeronave?.url_imagem && imagensDoModelo.lateral !== aeronave.url_imagem) {
                      setFallbackAtivo(true);
                      setImagemIndisponivel(false);
                    } else {
                      setImagemIndisponivel(true);
                    }
                  }}
                />
                {vista === "lateral" && imagemModeloAtual && !fallbackAtivo && hotspots.map((hotspot, indice) => {
                  const style = { left: `${Number(hotspot.x)}%`, top: `${Number(hotspot.y)}%` } as CSSProperties;
                  return (
                    <span
                      key={`${hotspot.componente}-${indice}`}
                      title={hotspot.componente}
                      aria-label={hotspot.componente}
                      className="absolute z-20 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-500 shadow-[0_0_0_4px_rgba(14,165,233,.2)] dark:border-slate-950"
                      style={style}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="relative z-10 flex h-[205px] w-full flex-col items-center justify-center gap-2 text-sky-800/70 dark:text-sky-200/70 sm:h-[260px]">
                <ImageOff size={36} strokeWidth={1.5} />
                <span className="text-xs font-medium">Visual da aeronave ainda não cadastrado</span>
              </div>
            )}
          </div>
          <p className="mt-2 text-center text-[10px] text-slate-500 dark:text-slate-400">
            {modoVisual === "3d" && temModelo3d
              ? "Visual 3D herdado automaticamente por todas as aeronaves deste modelo."
              : imagemModeloAtual && !fallbackAtivo
                ? "Imagem herdada automaticamente por todas as aeronaves deste modelo."
                : "As imagens cadastradas em modelo_aeronave_visual são compartilhadas por modelo."}
          </p>
        </div>}

        <div className={`grid grid-cols-2 gap-2 ${ocultarVisual ? "order-2" : "order-3 md:col-span-2 xl:col-span-1 xl:grid-cols-1"}`}>
          {indicadores.map(({ id, nome, valor, icon: Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className="group min-w-0 rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-sky-50/80 p-3 text-left shadow-[0_2px_3px_rgba(15,23,42,.05),0_10px_18px_-14px_rgba(15,23,42,.26)] transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-border/70 dark:from-card dark:via-card dark:to-card dark:hover:border-sky-700 sm:p-3.5"
            >
              <span className="flex items-center justify-between gap-2 text-sky-700 dark:text-sky-300">
                <span className="flex min-w-0 items-center gap-2 text-[10px] font-semibold leading-tight text-slate-600 dark:text-slate-300">
                  <Icon size={15} className="shrink-0" /> <span className="truncate">{nome}</span>
                </span>
                <ArrowRight size={13} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </span>
              <strong className="mt-2 block text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">{valor ?? "—"}</strong>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Abrir acompanhamento</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-sky-200/70 pt-4 dark:border-slate-700/80 sm:grid-cols-4">
        <Especificacao rotulo="Cruzeiro" valor={cruzeiro == null ? "—" : `${formatarNumero(cruzeiro)} kt`} />
        <Especificacao rotulo="Teto de serviço" valor={teto == null ? "—" : `${formatarNumero(teto)} ft`} />
        <Especificacao rotulo="Faixa de cruzeiro" valor={nivelMin == null || nivelMax == null ? "—" : `${formatarNumero(nivelMin)}–${formatarNumero(nivelMax)} ft`} />
        <Especificacao rotulo="Aprovação RVSM" valor={rvsm == null ? "—" : Number(rvsm) === 1 ? "Aprovada" : "Não aprovada"} />
      </div>
    </section>
  );
}

function Facto({ icon: Icon, rotulo, valor }: { icon: LucideIcon; rotulo: string; valor: unknown }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/80 bg-white/55 px-2.5 py-2 dark:border-slate-700/70 dark:bg-slate-900/35">
      <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.08em] text-slate-500 dark:text-slate-400">
        <Icon size={12} /> {rotulo}
      </span>
      <strong className="mt-1 block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{String(valor ?? "—")}</strong>
    </div>
  );
}

function Especificacao({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0 px-1.5 py-1">
      <span className="block truncate text-[9px] font-semibold uppercase tracking-[.1em] text-slate-500 dark:text-slate-400">{rotulo}</span>
      <strong className="mt-1 block truncate text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">{valor}</strong>
    </div>
  );
}
