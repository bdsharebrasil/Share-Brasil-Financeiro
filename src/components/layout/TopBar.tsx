import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, CloudRain, CloudSun, Clock3, Download, Globe2, LogOut, Mail, Menu, Trash2, UserRound, Wind } from "lucide-react";
import { cn } from "@/lib/utils";
import { nomesAmbiente, PONTO_ATIVO_EVENTO, PONTO_ATIVO_STORAGE, type Ambiente, type Tema } from "@/types/navegacao";
import { baixarAnexoRejeicaoRelatorio, buscarNotificacoesInternas, buscarPerfilColaborador, carregarArquivoColaborador, excluirNotificacaoInterna, limparNotificacoesInternas, marcarNotificacaoLida, type NotificacaoInterna } from "@/lib/colaborador-api";
import { buscarClima, type WeatherResponse } from "@/lib/flightplan-api";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { supabase } from "@/lib/supabase";
import { NotificationBell } from "@/components/motion/notification-bell";
import { NotificacaoDespesaShare } from "@/components/financeiro-share/NotificacaoDespesaShare";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { useDismiss } from "@/lib/hooks/use-dismiss";
import { classePapelPerfil } from "@/lib/papel-perfil";

const AVATAR_PADRAO = "/icon.pilot.png";

const TOPHEAD_CONTROL_SURFACE_CLASS =
  "rounded-[9px] border px-2.5 py-0.5 text-[11px] transition-colors dark:!border-[rgba(77,91,116,1)] hover:border-[rgba(71,140,172,0.45)] dark:hover:!border-[rgba(71,140,172,0.45)] hover:bg-[rgb(14,25,36)] sm:px-3 md:mx-[-1px] md:my-[5px] md:py-[5px] md:px-3.5 [html:not(.dark)_&]:border-[rgba(64,75,87,1)] [html:not(.dark)_&]:bg-[#0a121d] [html:not(.dark)_&]:text-[rgb(251,254,255)] [html:not(.dark)_&]:hover:bg-[rgb(14,25,36)]";

const CIDADES_METEOROLOGIA = [
  { id: "SBSP", label: "São Paulo · SBSP" },
  { id: "SBGR", label: "São Paulo / Guarulhos · SBGR" },
  { id: "SBRJ", label: "Rio de Janeiro · SBRJ" },
  { id: "SBGL", label: "Rio de Janeiro / Galeão · SBGL" },
  { id: "SBBR", label: "Brasília · SBBR" },
  { id: "SBCF", label: "Belo Horizonte · SBCF" },
  { id: "SBCY", label: "Cuiabá · SBCY" },
  { id: "SBPA", label: "Porto Alegre · SBPA" },
  { id: "RECIFE", label: "Recife · SBRF" },
  { id: "SALVADOR", label: "Salvador · SBSV" },
];

function valorTemperatura(value: number | null | undefined) {
  return value == null || Number.isNaN(value) ? "—" : `${value}°C`;
}

function valorVento(weather: WeatherResponse | null) {
  if (!weather?.wind) return "—";
  const direction = weather.wind.variable ? "VRB" : `${String(weather.wind.direction_deg ?? 0).padStart(3, "0")}°`;
  const gust = weather.wind.gust_kt ? ` G${weather.wind.gust_kt}` : "";
  return `${direction} ${weather.wind.speed_kt ?? "—"} kt${gust}`;
}

export function LogoShare({ compacto = false, inversa = false }: { compacto?: boolean; inversa?: boolean }) {
  return <div className={cn("flex items-center gap-3", inversa ? "text-sidebar-foreground" : "text-foreground", compacto && "gap-0")} aria-label="Share Brasil">{!compacto && <div className="leading-none"><p className="text-[14px] font-extrabold tracking-[.22em] text-inherit">SHARE</p><p className={cn("mt-1 text-[10px] font-semibold italic tracking-[.12em]", inversa ? "text-sidebar-primary" : "text-primary")}>Brasil</p></div>}</div>;
}

function WeatherTophead({ tema }: { tema: Tema }) {
  const [icao, setIcao] = useState(() => window.localStorage.getItem("share-brasil-weather-icao") || "SBSP");
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const selectedCity = CIDADES_METEOROLOGIA.find((city) => city.id === icao) || CIDADES_METEOROLOGIA[0];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    void buscarClima(icao).then((result) => {
      if (!active) return;
      setWeather(result);
    }).catch(() => {
      if (!active) return;
      setWeather(null);
      setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    window.localStorage.setItem("share-brasil-weather-icao", icao);
    return () => { active = false; };
  }, [icao]);

  const chooseCity = (next: string) => {
    setIcao(next);
    setOpen(false);
  };
  const WeatherIcon = weather?.weather_condition === "rain" || weather?.weather_condition === "storm" ? CloudRain : CloudSun;
  const weatherIconClass = weather?.weather_condition === "rain" || weather?.weather_condition === "storm" ? "text-[#3b9eea]" : "text-[#f1c348]";

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((current) => !current)} aria-expanded={open} aria-label="Abrir condições meteorológicas" className={cn("tophead-control flex items-center gap-2 overflow-hidden text-left", TOPHEAD_CONTROL_SURFACE_CLASS, open && "border-primary/55 bg-[rgb(14,32,49)] [html:not(.dark)_&]:bg-[rgb(14,32,49)]")}>
        <WeatherIcon size={14} className={weatherIconClass} />
        <span className="hidden text-muted-foreground sm:inline [html:not(.dark)_&]:text-[rgb(169,183,192)]">{selectedCity.label.split(" · ")[0]}</span>
        <strong className="font-mono text-foreground [html:not(.dark)_&]:text-[rgb(240,247,252)]">{error ? "—" : valorTemperatura(weather?.temperature_c)}</strong>
        <ChevronDown size={12} className={cn("text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="fixed inset-x-2 top-[var(--app-header-height)] z-[1000] max-h-[calc(100dvh-var(--app-header-height)-var(--safe-area-bottom)-8px)] w-auto overflow-y-auto rounded-xl border border-border bg-popover p-3.5 text-popover-foreground [html:not(.dark)_&]:border-[rgba(169,180,192,1)] shadow-[0_18px_45px_rgba(0,0,0,.3)] sm:inset-x-auto sm:right-4 sm:w-[min(92vw,350px)] md:absolute md:right-0 md:top-[calc(100%+10px)] md:max-h-[calc(100dvh-84px)] md:w-[350px]">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-[.12em] text-primary">Condições atuais</p><p className="mt-1 break-words text-sm font-bold text-foreground">{selectedCity.label}</p></div><span className="shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">AISWEB</span></div>
        <SearchableCombobox items={CIDADES_METEOROLOGIA} value={icao} onChange={chooseCity} placeholder="Selecionar cidade" searchPlaceholder="Buscar cidade ou ICAO" emptyMessage="Cidade não cadastrada." icon={<CloudSun size={14} />} className="h-10 bg-card text-sm" />
        {loading ? <div className="flex items-center gap-2 py-5 text-xs text-muted-foreground">Consultando METAR...</div> : error ? <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">Não foi possível obter o METAR de {icao}. Tente novamente em instantes.</div> : <>
          <div className="mt-3 grid grid-cols-2 gap-2"><WeatherTopMetric label="Temperatura" value={valorTemperatura(weather?.temperature_c)} /><WeatherTopMetric label="Vento" value={valorVento(weather)} /><WeatherTopMetric label="Ponto de orvalho" value={valorTemperatura(weather?.dew_point_c)} /><WeatherTopMetric label="QNH" value={weather?.qnh_hpa == null ? "—" : `${weather.qnh_hpa} hPa`} /></div>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-secondary/60 p-2.5 text-[11px] text-muted-foreground"><Wind size={14} className="mt-0.5 shrink-0 text-primary" /><span className="min-w-0 break-words">METAR <strong className="font-mono text-foreground">{weather?.loc || icao}</strong>{weather?.observed_at ? ` · ${weather.observed_at}` : ""}</span></div>
          {weather?.metar && <p className="mt-2 break-words rounded-lg border border-border bg-secondary/40 p-2.5 font-mono text-[11px] leading-relaxed text-foreground/90">{weather.metar}</p>}
          <p className="mt-3 text-[11px] text-muted-foreground">Informações meteorológicas · AISWEB/DECEA</p>
        </>}
      </div>}
    </div>
  );
}

function WeatherTopMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border bg-secondary/50 p-2.5"><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 font-mono text-xs font-bold text-foreground">{value}</p></div>;
}

function ImagemAnexoRejeicao({ item }: { item: NotificacaoInterna }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!item.relatorio_id || !item.anexos_rejeicao) return;
    let anexos: Array<{ id?: string; nome_arquivo?: string }> = [];
    try { const parsed = JSON.parse(item.anexos_rejeicao); if (Array.isArray(parsed)) anexos = parsed; } catch { return; }
    const anexoIdNotificado = item.tarefa_titulo?.match(/\[ANEXO:([^\]]+)\]/)?.[1];
    const anexo = anexos.find((value) => value.id === anexoIdNotificado) || anexos[anexos.length - 1];
    if (!anexo?.id) return;
    let active = true;
    let objectUrl: string | null = null;
    void baixarAnexoRejeicaoRelatorio(item.relatorio_id, anexo.id).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
    }).catch(() => undefined);
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [item.relatorio_id, item.anexos_rejeicao, item.tarefa_titulo]);
  return src ? <img src={src} alt="Imagem anexada à rejeição do relatório" className="mt-2 max-h-36 w-full rounded-lg border border-border object-contain object-left" /> : null;
}

export function BarraSuperior({ usuarioSessaoId, ambiente, podeAcessarGestor, podeVerNotificacaoFinanceira, restrito, tema, aoTrocarAmbiente, aoAlternarTema, aoAbrirMenu, aoAbrirPerfil, aoAbrirEmail, aoAbrirRelatorio, aoAbrirCalendario, aoAbrirSolicitacoesPagamento, aoSair }: { usuarioSessaoId: string; ambiente: Ambiente; podeAcessarGestor: boolean; podeVerNotificacaoFinanceira: boolean; restrito: boolean; tema: Tema; aoTrocarAmbiente: (ambiente: Ambiente) => void; aoAlternarTema: () => void; aoAbrirMenu: () => void; aoAbrirPerfil: () => void; aoAbrirEmail: () => void; aoAbrirRelatorio: (id: string) => void; aoAbrirCalendario: (lembreteId?: string | null, data?: string | null) => void; aoAbrirSolicitacoesPagamento: () => void; aoSair: () => void | Promise<void> }) {
  const { podeInstalar, jaInstalado, instalar } = useInstallPrompt();
  const ambientesVisiveis: Ambiente[] = restrito
    ? ["share-brasil"]
    : ["share-brasil", "operacoes", "financeiro", ...(podeAcessarGestor ? ["gestor" as Ambiente] : [])];
  const [horario, setHorario] = useState(new Date());
  const [avatar, setAvatar] = useState(AVATAR_PADRAO);
  const [perfilInfo, setPerfilInfo] = useState<{ nome: string; papel: string } | null>(null);
  const [notificacoes, setNotificacoes] = useState<NotificacaoInterna[]>([]);
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false);
  const [perfilAberto, setPerfilAberto] = useState(false);
  const [atividadeMenus, setAtividadeMenus] = useState(0);
  const notificacoesRef = useRef<HTMLDivElement>(null);
  const popoverNotificacoesRef = useRef<HTMLElement>(null);
  const perfilRef = useRef<HTMLDivElement>(null);
  const [pontoAtivo, setPontoAtivo] = useState(
    () => window.localStorage.getItem(PONTO_ATIVO_STORAGE) === "1",
  );

  useDismiss(notificacoesAbertas, () => setNotificacoesAbertas(false), notificacoesRef);
  useDismiss(notificacoesAbertas, () => setNotificacoesAbertas(false), popoverNotificacoesRef);
  useDismiss(perfilAberto, () => setPerfilAberto(false), perfilRef);

  useEffect(() => {
    if (!notificacoesAbertas && !perfilAberto) return;
    const timer = window.setTimeout(() => {
      setNotificacoesAbertas(false);
      setPerfilAberto(false);
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [notificacoesAbertas, perfilAberto, atividadeMenus]);

  const registrarAtividadeMenu = () => setAtividadeMenus((atividade) => atividade + 1);

  useEffect(() => {
    const timer = window.setInterval(() => setHorario(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const atualizarPonto = (event: Event) => {
      const ativo = (event as CustomEvent<{ ativo?: boolean }>).detail?.ativo;
      if (typeof ativo === "boolean") setPontoAtivo(ativo);
    };
    const sincronizarPonto = (event: StorageEvent) => {
      if (event.key === PONTO_ATIVO_STORAGE)
        setPontoAtivo(event.newValue === "1");
    };
    window.addEventListener(PONTO_ATIVO_EVENTO, atualizarPonto);
    window.addEventListener("storage", sincronizarPonto);
    return () => {
      window.removeEventListener(PONTO_ATIVO_EVENTO, atualizarPonto);
      window.removeEventListener("storage", sincronizarPonto);
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    const atualizar = () =>
      void buscarNotificacoesInternas()
        .then(({ notificacoes: items }) => {
          if (ativo) setNotificacoes(items || []);
        })
        .catch(() => {
          if (ativo) setNotificacoes([]);
        });
    atualizar();
    const timer = window.setInterval(atualizar, 30_000);
    return () => {
      ativo = false;
      window.clearInterval(timer);
    };
  }, []);
  const atualizarNotificacoes = async () => {
    const response = await buscarNotificacoesInternas();
    setNotificacoes(response.notificacoes || []);
  };
  const aoAbrirNotificacao = (item: NotificacaoInterna) => {
    if (!item.lido)
      void marcarNotificacaoLida(item.id, item.origem_notificacao).then(
        atualizarNotificacoes,
      );
    if (item.lembrete_calendario_id || item.tarefa_origem === "CALENDARIO") {
      setNotificacoesAbertas(false);
      aoAbrirCalendario(item.lembrete_calendario_id, item.lembrete_calendario_data);
      return;
    }
    const reportId =
      item.relatorio_id ||
      item.tarefa_titulo?.match(/\[RELATORIO:([^\]]+)\]/)?.[1];
    if (reportId) {
      setNotificacoesAbertas(false);
      aoAbrirRelatorio(reportId);
    }
  };

  useEffect(() => {
    let ativo = true;
    let objectUrl: string | null = null;
    let pedidoAtual = 0;
    let recarregar: ReturnType<typeof setTimeout> | undefined;

    const carregarPerfil = async () => {
      const pedido = ++pedidoAtual;
      try {
        const response = await buscarPerfilColaborador();
        if (!ativo || pedido !== pedidoAtual || response.perfil?.id !== usuarioSessaoId) return;
        const nome = response?.perfil?.nome_exibicao || response?.perfil?.nome_completo || "Colaborador";
        const funcoes = Array.isArray(response?.funcoes) ? response.funcoes : [];
        const primeiroPapelFuncao = funcoes
          .map((item) => (typeof item === "string" ? item : item?.funcao))
          .find((item) => typeof item === "string" && item.trim());
        const papel =
          primeiroPapelFuncao ||
          response?.perfil?.tipo_user ||
          (podeAcessarGestor ? "Administrador" : response?.perfil?.departamento || "Colaborador");
        setPerfilInfo({ nome, papel });

        const fotoUrl =
          response?.perfil?.foto_url ||
          (response?.perfil?.url_avatar ? "/api/colaborador/foto" : null);
        if (!fotoUrl) {
          setAvatar(AVATAR_PADRAO);
          return;
        }
        if (fotoUrl.startsWith("https://") || fotoUrl.startsWith("http://")) {
          setAvatar(fotoUrl);
          return;
        }
        const blob = await carregarArquivoColaborador(fotoUrl, usuarioSessaoId);
        if (!ativo || pedido !== pedidoAtual) return;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(blob);
        setAvatar(objectUrl);
      } catch {
        if (!ativo || pedido !== pedidoAtual) return;
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!ativo || pedido !== pedidoAtual || session?.user.id !== usuarioSessaoId) return;
          const userMeta = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
          const appMeta = (session?.user?.app_metadata ?? {}) as Record<string, unknown>;
          const nomeFallback = String(
            userMeta.nome_exibicao || userMeta.nome_completo || userMeta.full_name || session?.user?.email || "Colaborador",
          );
          const papelFallback = String(
            appMeta.tipo_user || appMeta.role || userMeta.tipo_user || userMeta.role || (podeAcessarGestor ? "Administrador" : "Colaborador"),
          );
          setPerfilInfo({ nome: nomeFallback, papel: papelFallback });
        } catch {
          // silencioso
        }
        setAvatar(AVATAR_PADRAO);
      }
    };

    void carregarPerfil();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "USER_UPDATED") {
        clearTimeout(recarregar);
        recarregar = setTimeout(() => void carregarPerfil(), 0);
      }
    });

    return () => {
      ativo = false;
      clearTimeout(recarregar);
      subscription.unsubscribe();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [podeAcessarGestor, usuarioSessaoId]);

  const horaLocal = horario.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const horaUtc = horario.toLocaleTimeString("pt-BR", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const naoLidas = notificacoes.filter((item) => !item.lido).length;

  return (
    <header className="app-topbar relative z-40 flex shrink-0 items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 border-b border-border bg-sidebar [html:not(.dark)_&]:border-b-[rgb(39,59,73)] md:-ml-[calc(var(--sidebar-w,76px)_+_1px)] md:w-[calc(100%+var(--sidebar-w,76px))] md:pr-[44px] md:pl-px">
      <div className="flex min-w-0 flex-1 items-center gap-1 md:gap-3 md:justify-center">
        <button
          type="button"
          onClick={aoAbrirMenu}
          aria-label="Abrir menu"
          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
        >
          <Menu size={20} />
        </button>
        <label className="sr-only" htmlFor="dashboard-mobile">
          Selecionar dashboard
        </label>
        <select
          id="dashboard-mobile"
          value={ambiente}
          onChange={(event) => aoTrocarAmbiente(event.target.value as Ambiente)}
          className="tophead-control min-w-0 h-11 max-w-[128px] rounded-[6px] border border-border bg-card px-2 text-xs font-bold text-sidebar-foreground outline-none focus:border-primary md:hidden"
        >
          {ambientesVisiveis.map((item) => (
            <option key={item} value={item}>
              {nomesAmbiente[item]}
            </option>
          ))}
        </select>
      </div>
      <div className="topbar-ambientes tophead-control hidden min-w-0 shrink-0 items-center justify-self-center gap-1 rounded-xl border border-border bg-card/70 px-1.5 py-1 mt-[9px] mb-[9px] md:flex md:-translate-x-10 md:mx-[-20px] md:px-7 md:justify-start [html:not(.dark)_&]:border-[rgba(81,91,99,1)] [html:not(.dark)_&]:bg-[rgba(10,18,29,1)]">
        {ambientesVisiveis.map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => aoTrocarAmbiente(item)}
            aria-pressed={ambiente === item}
            className={cn(
              "menu-cabecalho rounded-lg border border-transparent px-3 py-2 text-[11px] font-bold",
              ambiente === item
                ? "!border-[rgba(77,108,131,1)] bg-accent !text-[rgba(195,211,228,1)] !shadow-[inset_0_0_0_1px_rgba(51,69,87,1)]"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            {nomesAmbiente[item]}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-end justify-self-end gap-1 md:gap-[13px] md:mx-px md:px-3">
        <div
          className={cn(
            "tophead-control hidden items-center gap-2 bg-sidebar-accent font-mono text-muted-foreground lg:flex lg:mx-px",
            TOPHEAD_CONTROL_SURFACE_CLASS,
            pontoAtivo && ambiente === "share-brasil"
              ? "!border-emerald-400/40 !bg-emerald-400/10 text-emerald-200 dark:!border-emerald-400/40 [html:not(.dark)_&]:!border-emerald-400/40"
              : "",
          )}
          title="Horário local do dispositivo"
        >
          <Clock3
            size={14}
            className={cn(
              pontoAtivo && ambiente === "share-brasil"
                ? "text-emerald-300"
                : "text-primary",
            )}
          />
          <strong className="font-mono text-foreground [html:not(.dark)_&]:text-[rgb(240,247,252)]">{horaLocal}</strong>
          <span
            className={cn(
              "text-muted-foreground [html:not(.dark)_&]:text-[rgb(169,183,192)]",
              pontoAtivo && ambiente === "share-brasil" && "text-emerald-300",
            )}
          >
            {pontoAtivo && ambiente === "share-brasil"
              ? "Ponto ativo"
              : "Local"}
          </span>
        </div>
        <div
          className={cn(
            "tophead-control hidden items-center gap-2 bg-sidebar-accent font-mono text-muted-foreground xl:flex",
            TOPHEAD_CONTROL_SURFACE_CLASS,
          )}
          title="Horário Universal Coordenado"
        >
          <Globe2 size={14} className="text-primary" />
          <strong className="font-mono text-foreground [html:not(.dark)_&]:text-[rgb(240,247,252)]">{horaUtc}</strong>
          <span className="text-muted-foreground [html:not(.dark)_&]:text-[rgb(169,183,192)]">UTC</span>
        </div>
        <WeatherTophead tema={tema} />
        <div
          ref={notificacoesRef}
          className="relative shrink-0"
          onPointerDownCapture={registrarAtividadeMenu}
          onKeyDownCapture={registrarAtividadeMenu}
          onFocusCapture={registrarAtividadeMenu}
        >
          <NotificationBell
            count={naoLidas}
            max={99}
            labels={{
              notifications: "Notificações",
              unread: "Notificações, {count} não lidas",
            }}
            onClick={() => setNotificacoesAbertas((aberta) => !aberta)}
            aria-expanded={notificacoesAbertas}
            title="Notificações"
            className="tophead-control relative inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-[rgba(208,216,226,0.35)] bg-[#0a121d] p-0 text-[rgb(240,247,252)] transition-colors hover:border-[rgba(71,140,172,0.55)] hover:bg-[rgb(14,25,36)] [html:not(.dark)_&]:border-[rgba(64,75,87,1)] [html:not(.dark)_&]:bg-[#0a121d] [html:not(.dark)_&]:text-[rgb(251,254,255)]"
          />
          {notificacoesAbertas &&
            typeof document !== "undefined" &&
            createPortal(
              <section
                ref={popoverNotificacoesRef}
                aria-label="Notificações"
                onPointerDown={registrarAtividadeMenu}
                onKeyDown={registrarAtividadeMenu}
                className={cn(
                  "fixed inset-x-2 top-[calc(var(--app-header-height,74px)+8px)] z-[2147483647] overflow-hidden rounded-xl border border-slate-400 bg-slate-200 text-slate-900 shadow-[0_18px_45px_rgba(0,0,0,.35)] dark:border-border dark:bg-popover dark:text-popover-foreground md:inset-x-auto md:right-4 md:w-[390px]",
                  tema === "dark" && "dark",
                )}
              >
                <header className="flex items-center justify-between border-b border-slate-400 bg-slate-300/70 px-4 py-3 dark:border-border dark:bg-transparent">
                  <div>
                    <h2 className="text-sm font-bold">Notificações</h2>
                    <p className="text-[10px] text-slate-700 dark:text-muted-foreground">
                      {naoLidas} não lida(s)
                    </p>
                  </div>
                  {notificacoes.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void limparNotificacoesInternas().then(() =>
                          setNotificacoes([]),
                        )
                      }
                      className="text-[10px] font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200"
                    >
                      Limpar todas
                    </button>
                  )}
                </header>
                <div className="max-h-[min(65vh,460px)] overflow-y-auto">
                  {notificacoes.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-700 dark:text-muted-foreground">
                      Você não tem notificações.
                    </p>
                  ) : (
                    notificacoes.map((item) => (
                      <article
                        key={item.id}
                        className={`border-b border-slate-400/70 p-3 dark:border-border/60 ${item.lido ? "opacity-80 dark:opacity-70" : "bg-slate-300/60 dark:bg-primary/[.04]"}`}
                      >
                        <button
                          type="button"
                          onClick={() => aoAbrirNotificacao(item)}
                          className="w-full text-left"
                        >
                          <p className="text-xs leading-relaxed">
                            {item.mensagem || "Notificação"}
                          </p>
                          <p className="mt-1 text-[9px] text-slate-700 dark:text-muted-foreground">
                            {new Date(item.criado_em).toLocaleString("pt-BR")}
                            {item.lembrete_calendario_data && ` · Evento ${item.lembrete_calendario_data.split("-").reverse().join("/")}${item.lembrete_calendario_hora ? ` às ${item.lembrete_calendario_hora.slice(0, 5)}` : ""}`}
                            {item.lembrete_calendario_id
                              ? " · Abrir calendário"
                              : item.relatorio_id ||
                            item.tarefa_titulo?.includes("[RELATORIO:")
                              ? " · Abrir relatório"
                              : ""}
                          </p>
                          <ImagemAnexoRejeicao item={item} />
                        </button>
                        <div className="mt-2 flex justify-end gap-3">
                          {!item.lido && (
                            <button
                              type="button"
                              onClick={() =>
                                void marcarNotificacaoLida(
                                  item.id,
                                  item.origem_notificacao,
                                ).then(atualizarNotificacoes)
                              }
                              className="flex items-center gap-1 text-[10px] font-semibold text-primary"
                            >
                              <Check size={12} /> Marcar como lida
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void excluirNotificacaoInterna(
                                item.id,
                                item.origem_notificacao,
                              ).then(() =>
                                setNotificacoes((items) =>
                                  items.filter((value) => value.id !== item.id),
                                ),
                              )
                            }
                            aria-label="Excluir notificação"
                            className="flex items-center gap-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300"
                          >
                            <Trash2 size={12} /> Excluir
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>,
              document.body,
            )}
        </div>
        <div
          ref={perfilRef}
          className="relative ml-1 shrink-0"
          onPointerDownCapture={registrarAtividadeMenu}
          onKeyDownCapture={registrarAtividadeMenu}
          onFocusCapture={registrarAtividadeMenu}
        >
          <button
            type="button"
            onClick={() => setPerfilAberto((aberto) => !aberto)}
            aria-label="Abrir meu perfil"
            aria-expanded={perfilAberto}
            className="h-9 w-9 overflow-hidden rounded-lg bg-[#0b4a78] ring-2 ring-primary/10"
          >
            <img
              src={avatar}
              alt="Avatar do perfil"
              className="h-full w-full object-cover"
              onError={(event) => {
                event.currentTarget.src = AVATAR_PADRAO;
              }}
            />
          </button>
          {perfilAberto && (
            <div className="absolute right-0 top-[calc(100%+10px)] z-[1000] w-56 rounded-[var(--app-card-radius)] border border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-1.5 text-[hsl(var(--popover-foreground))] shadow-[var(--app-elevation-popover)]">
              {perfilInfo && (
                <div className="mb-1 border-b border-[hsl(var(--popover-border))] px-3 py-2">
                  <p className="truncate text-xs font-bold text-[hsl(var(--popover-foreground))]">{perfilInfo.nome}</p>
                  <p className={cn("mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider", classePapelPerfil(perfilInfo.papel))}>
                    {perfilInfo.papel.replace(/_/g, " ")}
                  </p>
                </div>
              )}
              {podeInstalar && !jaInstalado && <button
                type="button"
                aria-label="Instalar aplicativo Gestão Share Brasil"
                onClick={() => { setPerfilAberto(false); void instalar(); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors hover:bg-secondary hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Download size={15} className="text-primary" /> Instalar aplicativo
              </button>}
              <button
                type="button"
                onClick={() => {
                  setPerfilAberto(false);
                  aoAbrirPerfil();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors hover:bg-secondary hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <UserRound size={15} className="text-primary" /> Meu perfil
              </button>
              <button type="button" onClick={() => { setPerfilAberto(false); aoAbrirEmail(); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors hover:bg-secondary hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Mail size={15} className="text-primary" /> EMAIL
              </button>
              <button
                type="button"
                onClick={() => {
                  setPerfilAberto(false);
                  void aoSair();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
              >
                <LogOut size={15} /> Sair da conta
              </button>
            </div>
          )}
        </div>
        <NotificacaoDespesaShare habilitada={podeVerNotificacaoFinanceira} aoAbrirSolicitacoes={aoAbrirSolicitacoesPagamento} />
      </div>
    </header>
  );
}
