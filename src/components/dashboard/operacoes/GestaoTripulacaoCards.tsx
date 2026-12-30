import { AnimatedBadge } from "@/components/motion/animated-badge";
import { TransientNotice } from "@/components/ui/transient-notice";
import { errorCode, userFacingMessage } from "@/lib/errors";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Mail,
  PencilLine,
  Phone,
  Plane,
  Plus,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import {
  atualizarHabilitacaoTripulante,
  atualizarFsRhTripulante,
  atualizarTripulante,
  buscarGestaoTripulacao,
  buscarHorasTripulacao,
  buscarPainelAgendamento,
  carregarArquivoColaborador,
  criarHabilitacaoTripulante,
  type EscalaAgendamento,
  type HabilitacaoTripulante,
  type TripulanteGestao,
} from "@/lib/colaborador-api";

const DEFAULT_AVATAR = "/icon.pilot.png";
const CORES_HORAS_AERONAVE = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const field = "h-10 rounded-lg border-border/70 bg-background/70 text-sm";
const gruposSanguineos = ["A", "B", "AB", "O"].map((label) => ({ id: label, label }));
const fatoresRh = [{ id: "+", label: "Positivo (+)" }, { id: "-", label: "Negativo (-)" }];
const cmaClassOptions = ["1ª CLASSE", "2ª CLASSE", "3ª CLASSE", "4ª CLASSE", "5ª CLASSE"].map((label) => ({ id: label, label }));
const mesesDoAno = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function formatHours(value: number) {
  return `${Number(value || 0)
    .toFixed(1)
    .replace(".", ",")} h`;
}
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
function isActive(status: string | null) {
  return (status || "ativo").toLowerCase() === "ativo";
}
function diasParaVencer(value: string | null | undefined) {
  if (!value) return null;
  const days = Math.ceil(
    (new Date(`${value}T23:59:59`).getTime() - Date.now()) / 86_400_000,
  );
  return Number.isFinite(days) ? days : null;
}
function dueLabel(value: string | null | undefined) {
  const days = diasParaVencer(value);
  if (days == null) return "Sem validade";
  if (days < 0) return "Vencido";
  if (days <= 30) return `Vence em ${days} dias`;
  return `Válido até ${new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR")}`;
}
function dueTone(value: string | null | undefined) {
  const days = diasParaVencer(value);
  if (days == null) return "border-border bg-background/40";
  return days! < 0
    ? "border-red-400/40 bg-red-400/10"
    : days! <= 30
      ? "border-amber-300/40 bg-amber-300/10"
      : "border-emerald-400/35 bg-emerald-400/[.07]";
}
function isCma(item: HabilitacaoTripulante) {
  return item.tipo_habilitacao.trim().toUpperCase() === "CMA" || Boolean(item.validade_cma || item.classe_cma);
}
export type HabSituacao = "vencida" | "atencao" | "regular" | "vazia";
export function situacaoHabilitacoes(
  habs: HabilitacaoTripulante[],
): HabSituacao {
  if (!habs.length) return "vazia";
  let situacao: HabSituacao = "regular";
  for (const item of habs) {
    for (const date of [item.data_validade, item.validade_cma]) {
      const days = diasParaVencer(date);
      if (days == null) continue;
      if (days < 0) return "vencida";
      if (days <= 30) situacao = "atencao";
    }
  }
  return situacao;
}

type VooRegistro = {
  id: string;
  data_registro: string;
  matricula_registro: string | null;
  aeronave_id: string | null;
  numero_voo?: string | null;
  aerodromo_partida?: string | null;
  aerodromo_chegada?: string | null;
  trecho?: string | null;
  pic_canac: string | null;
  pic_nome: string | null;
  sic_canac: string | null;
  sic_nome: string | null;
  tempo_voo: number;
  tempo_total: number;
  horas_diurnas: number;
  horas_noturnas: number;
  tempo_ifr: number;
};

type TotalHorasAcumuladas = {
  horasTotais: number;
  horasNoturnas: number;
  horasIfr: number;
  horasPic: number;
  horasSic: number;
};

const totaisAcumuladosVazios: TotalHorasAcumuladas = {
  horasTotais: 0,
  horasNoturnas: 0,
  horasIfr: 0,
  horasPic: 0,
  horasSic: 0,
};

function useCrewAvatar(crew: TripulanteGestao) {
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR);
  useEffect(() => {
    let ativo = true;
    let objectUrl: string | null = null;
    if (!crew.foto_url) {
      setAvatar(DEFAULT_AVATAR);
      return () => undefined;
    }
    void carregarArquivoColaborador(crew.foto_url)
      .then((blob) => {
        if (!ativo) return;
        objectUrl = URL.createObjectURL(blob);
        setAvatar(objectUrl);
      })
      .catch(() => {
        if (ativo) setAvatar(DEFAULT_AVATAR);
      });
    return () => {
      ativo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [crew.foto_url]);
  return avatar;
}

export function CrewCard({
  crew,
  situacao,
  fsRh,
  onClick,
}: {
  crew: TripulanteGestao;
  situacao: HabSituacao;
  fsRh?: string | null;
  onClick: () => void;
}) {
  const avatar = useCrewAvatar(crew);
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[210px] flex-col painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="flex items-start justify-between">
        <Avatar className="h-14 w-14 rounded-xl border border-border/70 bg-muted/40">
          <AvatarImage
            src={avatar}
            className="rounded-xl object-cover"
            onError={(event) => {
              event.currentTarget.src = DEFAULT_AVATAR;
            }}
          />
          <AvatarFallback className="rounded-xl bg-muted/40 text-muted-foreground">
            <UserRound size={22} />
          </AvatarFallback>
        </Avatar>
        <ChevronRight
          size={18}
          className="text-muted-foreground/60 transition-all group-hover:translate-x-0.5 group-hover:text-primary"
        />
      </div>
      <div className="mt-4 min-w-0">
        <p className="truncate text-sm font-extrabold uppercase tracking-wide">
          {crew.nome_completo}
        </p>
        <p className="mt-1 text-[11px] uppercase tracking-[.12em] text-muted-foreground">
          CANAC{" "}
          <span className="font-bold text-foreground">{crew.canac || "—"}</span>
        </p>
      </div>
      <div className="mt-4 mb-4 flex flex-wrap items-center gap-9">
        {crew.tipo_licenca && (
          <span className="text-[11px] font-semibold text-muted-foreground">
            {crew.tipo_licenca}
          </span>
        )}
        {fsRh && <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">FS/RH {fsRh}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
        <HabSituacaoBadge situacao={situacao} />
      </div>
    </button>
  );
}

function HabSituacaoBadge({ situacao }: { situacao: HabSituacao }) {
  const config = {
    vencida: { status: "danger" as const, label: "Habilitação vencida" },
    atencao: { status: "warning" as const, label: "Vence em breve" },
    vazia: { status: "neutral" as const, label: "Sem habilitações" },
    regular: { status: "success" as const, label: "Documentação regular" },
  }[situacao];
  return <AnimatedBadge size="sm" status={config.status}>{config.label}</AnimatedBadge>;
}

type ProfileTab = "perfil" | "horas" | "habilitacoes" | "escala";

export function CrewProfile({
  crew,
  habilitations,
  fsRhValue,
  onBack,
  onChanged,
}: {
  crew: TripulanteGestao;
  habilitations: HabilitacaoTripulante[];
  fsRhValue: string | null;
  onBack: () => void;
  onChanged: () => void;
}) {
  const avatar = useCrewAvatar(crew);
  const [tab, setTab] = useState<ProfileTab>("perfil");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bloodGroup, setBloodGroup] = useState("");
  const [rhFactor, setRhFactor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [edit, setEdit] = useState({
    nome_completo: crew.nome_completo,
    canac: crew.canac,
    tipo_licenca: crew.tipo_licenca || "",
    status: crew.status || "ativo",
  });

  useEffect(() => {
    const match = /^(AB|A|B|O)([+-])$/.exec(fsRhValue || "");
    setBloodGroup(match?.[1] || "");
    setRhFactor(match?.[2] || "");
  }, [fsRhValue]);

  const saveProfile = async () => {
    if (Boolean(bloodGroup) !== Boolean(rhFactor)) {
      setError("Selecione o tipo sanguíneo e o fator Rh.");
      setOk(null);
      return;
    }
    setSaving(true);
    setError(null);
    setOk(null);
    try {
      await atualizarTripulante(crew.id, edit);
      await atualizarFsRhTripulante(crew.id, bloodGroup && rhFactor ? `${bloodGroup}${rhFactor}` : null);
      setOk("Perfil atualizado.");
      setEditing(false);
      onChanged();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar o perfil."),
      );
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    { id: "perfil", label: "Perfil" },
    { id: "horas", label: "Horas de voo" },
    { id: "habilitacoes", label: "Habilitações" },
    { id: "escala", label: "Escala" },
  ];

  return (
    <div className="route-enter space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-xs font-bold text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft size={15} /> Voltar para tripulação
      </button>
      {error && <TransientNotice status="error"><Notice error>{error}</Notice></TransientNotice>}
      {ok && <TransientNotice status="success"><Notice>{ok}</Notice></TransientNotice>}

      <section className="painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 shadow-sm">
        <div className="flex flex-wrap items-center gap-4 border-b border-border/60 p-5">
          <Avatar className="h-16 w-16 rounded-2xl border border-border/70 bg-muted/40">
            <AvatarImage
              src={avatar}
              className="rounded-2xl object-cover"
              onError={(event) => {
                event.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
            <AvatarFallback className="rounded-2xl bg-muted/40 text-lg font-extrabold text-muted-foreground">
              {initials(crew.nome_completo)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-extrabold uppercase tracking-tight">
                {crew.nome_completo}
              </h1>
              <Status status={crew.status} />
            </div>
            <p className="mt-1.5 text-[11px] uppercase tracking-[.12em] text-muted-foreground">
              CANAC{" "}
              <span className="font-bold text-foreground">
                {crew.canac || "—"}
              </span>
              {crew.tipo_licenca ? (
                <span className="ml-3 normal-case tracking-normal">
                  {crew.tipo_licenca}
                </span>
              ) : null}
            </p>
          </div>
          <Button
            type="button"
            variant={editing ? "default" : "outline"}
            onClick={() => {
              setEditing((open) => !open);
              setTab("perfil");
            }}
            className="h-9 gap-2 text-xs"
          >
            <PencilLine size={14} />{" "}
            {editing ? "Fechar edição" : "Editar perfil"}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-2 sm:grid-cols-4">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${tab === item.id ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {tab === "perfil" && (
        <section className="painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 p-5 shadow-sm">
          <h2 className="text-base font-extrabold">Dados pessoais</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoField
              icon={<FileText size={14} />}
              label="Código ANAC"
              value={crew.canac}
              mono
            />
            <InfoField
              icon={<Award size={14} />}
              label="Tipo de licença"
              value={crew.tipo_licenca}
            />
            <InfoField
              icon={<Users size={14} />}
              label="Departamento"
              value={crew.departamento}
            />
            <InfoField
              icon={<Mail size={14} />}
              label="E-mail"
              value={crew.email}
            />
            <InfoField
              icon={<Phone size={14} />}
              label="Telefone"
              value={crew.telefone}
            />
            <InfoField
              icon={<CheckCircle2 size={14} />}
              label="Status"
              value={isActive(crew.status) ? "Ativo" : crew.status || "Inativo"}
            />
            <InfoField icon={<ShieldCheck size={14} />} label="Fator sanguíneo (FS/RH)" value={fsRhValue} />
          </div>

          {editing && (
            <div className="mt-5 rounded-xl border border-primary/25 bg-primary/[.06] p-4">
              <p className="text-xs font-extrabold">Editar dados do perfil</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Input
                  value={edit.nome_completo}
                  onChange={(e) =>
                    setEdit({ ...edit, nome_completo: e.target.value })
                  }
                  placeholder="Nome completo"
                  className={field}
                />
                <Input
                  value={edit.canac}
                  onChange={(e) => setEdit({ ...edit, canac: e.target.value })}
                  placeholder="Código ANAC"
                  className={field}
                />
                <Input
                  value={edit.tipo_licenca}
                  onChange={(e) =>
                    setEdit({ ...edit, tipo_licenca: e.target.value })
                  }
                  placeholder="Tipo de licença"
                  className={field}
                />
                <Select
                  value={edit.status}
                  onValueChange={(value) => setEdit({ ...edit, status: value })}
                >
                  <SelectTrigger className={field}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="inativo">Inativo</SelectItem>
                  </SelectContent>
                </Select>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Tipo sanguíneo</span>
                  <SearchableCombobox items={gruposSanguineos} value={bloodGroup} onChange={setBloodGroup} placeholder="Selecione o tipo" searchPlaceholder="Buscar tipo..." className={field} />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Fator Rh</span>
                  <SearchableCombobox items={fatoresRh} value={rhFactor} onChange={setRhFactor} placeholder="Selecione o fator Rh" searchPlaceholder="Buscar fator..." className={field} />
                </label>
              </div>
              <Button
                type="button"
                onClick={() => void saveProfile()}
                disabled={saving}
                className="mt-4 h-9 text-xs"
              >
                {saving ? "Salvando..." : "Salvar perfil"}
              </Button>
            </div>
          )}
        </section>
      )}

      {tab === "horas" && <FlightHoursTab crew={crew} />}

      {tab === "habilitacoes" && (
        <HabilitacoesTab
          crew={crew}
          habilitations={habilitations}
          onChanged={onChanged}
          onError={setError}
          onOk={setOk}
        />
      )}

      {tab === "escala" && <EscalaTripulanteTab crew={crew} />}
    </div>
  );
}

function InfoField({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3.5">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] text-muted-foreground">
        {icon}
        {label}
      </p>
      <p
        className={`mt-1.5 text-sm font-bold ${value ? "" : "italic font-medium text-muted-foreground"} ${mono ? "font-mono tracking-wide" : ""}`}
      >
        {value || "Não informado"}
      </p>
    </div>
  );
}

function FlightHoursTab({ crew }: { crew: TripulanteGestao }) {
  const [consultaTipo, setConsultaTipo] = useState<"mes" | "personalizado">(
    "mes",
  );
  const agora = new Date();
  const [mes, setMes] = useState(
    `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`,
  );
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [extrato, setExtrato] = useState<
    import("@/lib/colaborador-api").ExtratoHorasAeronave[]
  >([]);
  const [voos, setVoos] = useState<VooRegistro[]>([]);
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState<string | null>(
    null,
  );
  const [funcaoSelecionada, setFuncaoSelecionada] = useState<"PIC" | "SIC">(
    "PIC",
  );
  const [loading, setLoading] = useState(true);
  const [acumulado, setAcumulado] = useState<TotalHorasAcumuladas | null>(null);
  const [acumuladoLoading, setAcumuladoLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAcumuladoLoading(true);
    void buscarHorasTripulacao({ canac: crew.canac })
      .then((result) => {
        const total = (result.totais || []).reduce<TotalHorasAcumuladas>(
          (acc, item) => ({
            horasTotais: acc.horasTotais + Number(item.horas_totais || 0),
            horasNoturnas: acc.horasNoturnas + Number(item.horas_noturnas || 0),
            horasIfr: acc.horasIfr + Number(item.horas_ifr || 0),
            horasPic:
              acc.horasPic +
              (item.funcao === "PIC" ? Number(item.horas_totais || 0) : 0),
            horasSic:
              acc.horasSic +
              (item.funcao === "SIC" ? Number(item.horas_totais || 0) : 0),
          }),
          totaisAcumuladosVazios,
        );
        setAcumulado(total);
      })
      .catch(() => setAcumulado(null))
      .finally(() => setAcumuladoLoading(false));
  }, [crew.canac]);

  useEffect(() => {
    if (
      consultaTipo === "personalizado" &&
      (!inicio || !fim || new Date(inicio) > new Date(fim))
    ) {
      setExtrato([]);
      setVoos([]);
      setAeronaveSelecionada(null);
      setLoading(false);
      setError(
        !inicio || !fim
          ? "Selecione a data inicial e final para filtrar o período."
          : "A data inicial não pode ser maior que a data final.",
      );
      return;
    }

    setLoading(true);
    setError(null);
    const params =
      consultaTipo === "mes"
        ? { mes, canac: crew.canac }
        : { inicio, fim, canac: crew.canac };
    void buscarHorasTripulacao(params)
      .then((result) => {
        setExtrato(result.por_aeronave || []);
        setVoos((result.voos || []) as VooRegistro[]);
        setAeronaveSelecionada(null);
      })
      .catch((e) =>
        setError(
          errorCode(e)?.includes("extrato_horas_indisponivel")
            ? "O serviço de horas de voo está temporariamente indisponível. Tente novamente em instantes."
            : userFacingMessage(e, "Não foi possível carregar o extrato de horas."),
        ),
      )
      .finally(() => setLoading(false));
  }, [mes, consultaTipo, inicio, fim, crew.canac]);

  const periodo =
    consultaTipo === "mes"
      ? new Date(`${mes}-15T12:00:00`).toLocaleDateString("pt-BR", {
          month: "long",
          year: "numeric",
        })
      : inicio && fim
        ? `${new Date(`${inicio}T12:00:00`).toLocaleDateString("pt-BR")} até ${new Date(`${fim}T12:00:00`).toLocaleDateString("pt-BR")}`
        : "Período personalizado";
  const aeronave = extrato.find(
    (item) =>
      (item.aeronave_id || item.matricula_registro) === aeronaveSelecionada,
  );
  const aircraftFlights = aeronave
    ? voos.filter(
        (flight) =>
          (flight.aeronave_id || flight.matricula_registro) ===
          aeronaveSelecionada,
      )
    : [];
  const matchesCrew = (value: string | null, name: string | null) =>
    [value, name].some(
      (candidate) =>
        candidate &&
        [crew.canac, crew.nome_completo].some(
          (identity) =>
            identity && candidate.toLowerCase() === identity.toLowerCase(),
        ),
    );
  const funcaoVoos = aircraftFlights.filter((flight) =>
    funcaoSelecionada === "PIC"
      ? matchesCrew(flight.pic_canac, flight.pic_nome)
      : matchesCrew(flight.sic_canac, flight.sic_nome),
  );
  const horasAcumuladas: Array<{ label: string; value: number }> = [
    { label: "Horas totais", value: acumulado?.horasTotais ?? 0 },
    { label: "Horas noturnas", value: acumulado?.horasNoturnas ?? 0 },
    { label: "Horas IFR", value: acumulado?.horasIfr ?? 0 },
    { label: "Horas PIC", value: acumulado?.horasPic ?? 0 },
    { label: "Horas SIC", value: acumulado?.horasSic ?? 0 },
  ];

  return (
    <section className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card/90 to-card/70 p-5 shadow-sm">
        <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Clock3 size={20} />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-primary">
                Horas de voo
              </p>
              <h2 className="mt-1 text-lg font-extrabold capitalize">
                {aeronave
                  ? `Extrato ${aeronave.matricula_registro}`
                  : "Aeronaves voadas"}
              </h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {aeronave
                  ? `Período: ${periodo}. Selecione PIC ou SIC para consultar os lançamentos.`
                  : "Selecione uma aeronave para abrir o extrato dos voos realizados."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={consultaTipo}
              onValueChange={(value) =>
                setConsultaTipo(value as "mes" | "personalizado")
              }
            >
              <SelectTrigger aria-label="Tipo de período" className="h-9 w-[175px] rounded-lg border-border/70 bg-background/70 text-[11px] font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mes">Selecionar mês</SelectItem>
                <SelectItem value="personalizado">Período personalizado</SelectItem>
              </SelectContent>
            </Select>
            {consultaTipo === "mes" ? (
              <>
                <Select
                  value={mes.slice(5, 7)}
                  onValueChange={(value) => setMes(`${mes.slice(0, 4)}-${value}`)}
                >
                  <SelectTrigger aria-label="Mês do extrato" className="h-9 w-[128px] rounded-lg border-border/70 bg-background/70 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {mesesDoAno.map((nome, index) => (
                      <SelectItem key={nome} value={String(index + 1).padStart(2, "0")}>
                        {nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={mes.slice(0, 4)}
                  onValueChange={(value) => setMes(`${value}-${mes.slice(5, 7)}`)}
                >
                  <SelectTrigger aria-label="Ano do extrato" className="h-9 w-[92px] rounded-lg border-border/70 bg-background/70 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 11 }, (_, index) => new Date().getFullYear() - 5 + index).map((ano) => (
                      <SelectItem key={ano} value={String(ano)}>
                        {ano}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            ) : (
              <>
                <Input
                  aria-label="Data inicial"
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                  className="h-9 w-[140px] rounded-lg border-border/70 bg-background/70 text-xs"
                />
                <Input
                  aria-label="Data final"
                  type="date"
                  value={fim}
                  onChange={(e) => setFim(e.target.value)}
                  className="h-9 w-[140px] rounded-lg border-border/70 bg-background/70 text-xs"
                />
              </>
            )}
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-sm" aria-label="Horas acumuladas do tripulante">
        <div className="border-b border-border/60 px-4 py-3">
          <h3 className="text-xs font-extrabold">Horas acumuladas</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">Totais gerais registrados para o tripulante.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Tipo de hora</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {horasAcumuladas.map(({ label, value }) => (
              <TableRow key={label}>
                <TableCell className="font-medium">{label}</TableCell>
                <TableCell className="text-right font-mono font-semibold tabular-nums">
                  {acumuladoLoading ? "..." : formatHours(value)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {error && <TransientNotice status="error"><Notice error>{error}</Notice></TransientNotice>}

      {loading ? (
        <div className="painel-gestor-relevo rounded-2xl border border-border bg-card/75 p-8 text-xs text-muted-foreground shadow-sm">
          Carregando aeronaves voadas...
        </div>
      ) : aeronave ? (
        <div className="space-y-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setAeronaveSelecionada(null)}
            className="h-9 gap-2 text-xs"
          >
            <ArrowLeft size={14} /> Voltar para aeronaves
          </Button>

          <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-sm" aria-label={`Horas por função na aeronave ${aeronave.matricula_registro}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <Plane size={16} className="text-primary" />
                <h3 className="font-mono text-sm font-extrabold tracking-wide">{aeronave.matricula_registro}</h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {aeronave.voos} voo(s) · {periodo}
              </p>
            </div>
            <Table className="min-w-[680px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Função</TableHead>
                  <TableHead className="text-right">Voos</TableHead>
                  <TableHead className="text-right">Horas totais</TableHead>
                  <TableHead className="text-right">Computáveis</TableHead>
                  <TableHead className="text-right">Diurnas</TableHead>
                  <TableHead className="text-right">Noturnas</TableHead>
                  <TableHead className="text-right">IFR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(["PIC", "SIC"] as const).map((role) => {
                  const totals = role === "PIC" ? aeronave.pic : aeronave.sic;
                  return (
                    <TableRow key={role}>
                      <TableCell className={`font-bold ${role === "PIC" ? "text-sky-700 dark:text-sky-300" : "text-violet-700 dark:text-violet-300"}`}>{role}</TableCell>
                      <TableCell className="text-right tabular-nums">{totals.voos}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatHours(totals.horas_totais)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatHours(totals.horas_computaveis)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatHours(totals.horas_diurnas)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatHours(totals.horas_noturnas)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatHours(totals.horas_ifr)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </section>

          <div className="painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 shadow-sm">
            <div className="grid grid-cols-2 gap-1 border-b border-border/60 p-2">
              {["PIC", "SIC"].map((role) => (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={funcaoSelecionada === role}
                  onClick={() => setFuncaoSelecionada(role as "PIC" | "SIC")}
                  className={`rounded-xl px-3 py-3 text-xs font-extrabold transition-colors ${funcaoSelecionada === role ? (role === "PIC" ? "bg-sky-400/15 text-sky-700 dark:text-sky-300" : "bg-violet-400/15 text-violet-700 dark:text-violet-300") : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"}`}
                >
                  {role}
                </button>
              ))}
            </div>
            <div className="p-4">
              {funcaoVoos.length ? (
                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[.14em] text-primary">
                    Voos como {funcaoSelecionada}
                  </p>
                  <Table className="min-w-[580px]">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Data</TableHead>
                        <TableHead>Voo</TableHead>
                        <TableHead>Trecho</TableHead>
                        <TableHead className="text-right">Tempo de voo</TableHead>
                        <TableHead className="text-right">Tempo total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {funcaoVoos.map((flight) => (
                        <TableRow key={flight.id}>
                          <TableCell className="whitespace-nowrap">
                            {new Date(`${flight.data_registro}T12:00:00`).toLocaleDateString("pt-BR")}
                          </TableCell>
                          <TableCell>{flight.numero_voo || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {flight.trecho || `${flight.aerodromo_partida || "?"} x ${flight.aerodromo_chegada || "?"}`}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{formatHours(flight.tempo_voo)}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{formatHours(flight.tempo_total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Nenhum voo registrado como {funcaoSelecionada} nesta aeronave
                  no período.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : extrato.length ? (
        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-sm" aria-label="Aeronaves voadas no período">
          <div className="border-b border-border/60 px-4 py-3">
            <h3 className="text-xs font-extrabold">Aeronaves voadas</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">Selecione uma aeronave para consultar os voos por função.</p>
          </div>
          <div className="h-[220px] w-full px-3 py-4" aria-label="Gráfico de horas por aeronave">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={extrato.map((item) => ({
                  matricula: item.matricula_registro,
                  horas: Number(item.pic.horas_totais || 0) + Number(item.sic.horas_totais || 0),
                }))}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `${value}h`}
                />
                <YAxis
                  type="category"
                  dataKey="matricula"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    color: "hsl(var(--popover-foreground))",
                    fontSize: 11,
                  }}
                  formatter={(value) => [formatHours(Number(value)), "Horas totais"]}
                />
                <Bar dataKey="horas" radius={[0, 4, 4, 0]} maxBarSize={24}>
                  {extrato.map((item, index) => (
                    <Cell
                      key={item.aeronave_id || item.matricula_registro}
                      fill={CORES_HORAS_AERONAVE[index % CORES_HORAS_AERONAVE.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Table className="min-w-[600px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Aeronave</TableHead>
                <TableHead className="text-right">Voos</TableHead>
                <TableHead className="text-right">Horas PIC</TableHead>
                <TableHead className="text-right">Horas SIC</TableHead>
                <TableHead className="text-right">Extrato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {extrato.map((item) => {
                const aircraftKey = item.aeronave_id || item.matricula_registro;
                return (
                  <TableRow key={aircraftKey}>
                    <TableCell className="font-mono font-bold">{item.matricula_registro}</TableCell>
                    <TableCell className="text-right tabular-nums">{item.voos}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatHours(item.pic.horas_totais)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatHours(item.sic.horas_totais)}</TableCell>
                    <TableCell className="text-right">
                      <Button type="button" variant="outline" className="h-8 text-[11px]" onClick={() => setAeronaveSelecionada(aircraftKey)}>
                        Ver voos
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card/70 p-10 text-center shadow-sm">
          <Plane size={22} className="mx-auto text-primary" />
          <p className="mt-3 text-sm font-bold">
            Nenhum voo registrado no período
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Selecione outro mês ou período para consultar as aeronaves voadas.
          </p>
        </div>
      )}
    </section>
  );
}
function HabilitacoesTab({
  crew,
  habilitations,
  onChanged,
  onError,
  onOk,
}: {
  crew: TripulanteGestao;
  habilitations: HabilitacaoTripulante[];
  onChanged: () => void;
  onError: (msg: string | null) => void;
  onOk: (msg: string | null) => void;
}) {
  const [newHab, setNewHab] = useState({ tipo_habilitacao: "", data_validade: "" });
  const [newCma, setNewCma] = useState({ classe_cma: "", validade_cma: "" });
  const [formOpen, setFormOpen] = useState<"habilitacao" | "cma" | null>(null);
  const saveHabilitation = async (id: string, payload: Record<string, string | null>) => {
    try {
      await atualizarHabilitacaoTripulante(id, payload);
      onOk("Registro atualizado.");
      onChanged();
    } catch (e) {
      onError(userFacingMessage(e, "Não foi possível atualizar o registro."));
    }
  };
  const addHabilitation = async () => {
    if (!newHab.tipo_habilitacao.trim()) return onError("Informe o tipo da habilitação.");
    try {
      await criarHabilitacaoTripulante(crew.id, { ...newHab, classe_cma: null, validade_cma: null });
      setNewHab({ tipo_habilitacao: "", data_validade: "" });
      setFormOpen(null);
      onOk("Habilitação adicionada.");
      onChanged();
    } catch (e) {
      onError(userFacingMessage(e, "Não foi possível adicionar a habilitação."));
    }
  };
  const addCma = async () => {
    if (!newCma.classe_cma.trim() || !newCma.validade_cma) return onError("Informe a classe e a validade do CMA.");
    try {
      await criarHabilitacaoTripulante(crew.id, { tipo_habilitacao: "CMA", data_validade: null, classe_cma: newCma.classe_cma.trim(), validade_cma: newCma.validade_cma, fs_rh: null });
      setNewCma({ classe_cma: "", validade_cma: "" });
      setFormOpen(null);
      onOk("CMA adicionado.");
      onChanged();
    } catch (e) {
      onError(userFacingMessage(e, "Não foi possível adicionar o CMA."));
    }
  };
  const cma = habilitations.find(isCma);
  const outrasHabilitacoes = habilitations.filter((item) => !isCma(item));
  return (
    <section className="painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Award size={16} className="text-primary" /><div><h2 className="text-base font-extrabold">Habilitações</h2><p className="mt-0.5 text-[11px] text-muted-foreground">Licenças, habilitações e CMA do tripulante.</p></div></div>
        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">{habilitations.length}</span><Button type="button" variant="outline" onClick={() => setFormOpen((open) => open === "habilitacao" ? null : "habilitacao")} className="h-9 gap-2 text-xs"><Plus size={14} /> Nova habilitação</Button><Button type="button" variant="outline" onClick={() => setFormOpen((open) => open === "cma" ? null : "cma")} className="h-9 gap-2 text-xs"><Plus size={14} /> Novo CMA</Button></div>
      </div>
      {formOpen === "habilitacao" && <div className="mt-5 rounded-xl border border-border/70 bg-muted/20 p-4"><p className="text-xs font-extrabold">Adicionar habilitação</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><Input value={newHab.tipo_habilitacao} onChange={(e) => setNewHab({ ...newHab, tipo_habilitacao: e.target.value })} placeholder="Tipo de habilitação" className={field} /><Input type="date" value={newHab.data_validade} onChange={(e) => setNewHab({ ...newHab, data_validade: e.target.value })} aria-label="Validade da habilitação" className={field} /></div><Button type="button" variant="outline" onClick={() => void addHabilitation()} className="mt-3 h-9 gap-2 text-xs"><Plus size={14} /> Salvar habilitação</Button></div>}
      {formOpen === "cma" && <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-4"><p className="text-xs font-extrabold">Adicionar CMA</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><SearchableCombobox items={cmaClassOptions} value={newCma.classe_cma} onChange={(value) => setNewCma({ ...newCma, classe_cma: value })} placeholder="Selecione a classe do CMA" searchPlaceholder="Buscar classe..." className={field} /><Input type="date" value={newCma.validade_cma} onChange={(e) => setNewCma({ ...newCma, validade_cma: e.target.value })} aria-label="Validade do CMA" className={field} /></div><Button type="button" variant="outline" onClick={() => void addCma()} className="mt-3 h-9 gap-2 text-xs"><Plus size={14} /> Salvar CMA</Button></div>}
      <div className="mt-4 grid gap-3 md:grid-cols-2">{cma || outrasHabilitacoes.length ? <>{cma && <HabilitationCard key={cma.id} item={cma} onSave={(id, payload) => void saveHabilitation(id, payload)} />}{outrasHabilitacoes.map((item) => <HabilitationCard key={item.id} item={item} onSave={(id, payload) => void saveHabilitation(id, payload)} />)}</> : <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground md:col-span-2">Nenhuma habilitação cadastrada.</p>}</div>
    </section>
  );
}
function EscalaTripulanteTab({ crew }: { crew: TripulanteGestao }) {
  const [escala, setEscala] = useState<EscalaAgendamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await buscarPainelAgendamento(
          "2000-01-01",
          "2099-12-31",
        );
        if (!active) return;
        const meusVoos = (result.escala || []).filter(
          (item) => item.piloto_id === crew.id || item.copiloto_id === crew.id,
        );
        setEscala(meusVoos);
      } catch (e) {
        if (!active) return;
        setError(
          userFacingMessage(e, "Não foi possível carregar a escala do tripulante."),
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [crew.id]);

  return (
    <section className="painel-gestor-relevo rounded-2xl border border-border/70 bg-card/80 p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <CalendarDays size={16} className="text-primary" />
        <div>
          <h2 className="text-base font-extrabold">Escala de voo</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Voos agendados diretamente na escala do agendamento.
          </p>
        </div>
      </div>

      {error && (
        <TransientNotice status="error"><div className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-xs text-red-700 dark:text-red-200">
          {error}
        </div></TransientNotice>
      )}

      {loading ? (
        <div className="mt-4 rounded-xl border border-border bg-card/75 p-6 text-xs text-muted-foreground">
          Carregando escala...
        </div>
      ) : escala.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {escala.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-border/70 bg-background/40 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted-foreground">
                    {item.numero_voo || "Voo sem número"}
                  </p>
                  <p className="mt-1 font-mono text-sm font-extrabold">
                    {item.origem} → {item.destino}
                  </p>
                </div>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] font-bold uppercase tracking-[.1em] text-primary">
                  {item.piloto_id === crew.id ? "PIC" : "SIC"}
                </span>
              </div>
              <div className="mt-3 grid gap-2 text-[11px] text-muted-foreground sm:grid-cols-2">
                <div>
                  <span className="font-bold uppercase tracking-[.12em] text-foreground">
                    Início
                  </span>
                  <p className="mt-1">
                    {new Date(
                      `${item.data_agendada}T12:00:00`,
                    ).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div>
                  <span className="font-bold uppercase tracking-[.12em] text-foreground">
                    Fim
                  </span>
                  <p className="mt-1">
                    {new Date(
                      `${item.data_fim || item.data_agendada}T12:00:00`,
                    ).toLocaleDateString("pt-BR")}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
          <CalendarDays size={18} className="mx-auto text-primary" />
          <p className="mt-3 text-sm font-bold">Nenhum voo agendado</p>
          <p className="mt-1">
            Este tripulante ainda não está escalado em nenhum agendamento.
          </p>
        </div>
      )}
    </section>
  );
}

function HabilitationCard({ item, onSave }: { item: HabilitacaoTripulante; onSave: (id: string, payload: Record<string, string | null>) => void }) {
  const cma = isCma(item);
  const [validity, setValidity] = useState(cma ? item.validade_cma || item.data_validade || "" : item.data_validade || "");
  const [cmaClass, setCmaClass] = useState(item.classe_cma || "");
  const reference = cma ? item.validade_cma || item.data_validade : item.data_validade;
  return <div className={`rounded-xl border p-4 ${dueTone(reference)}`}>
    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-extrabold">{cma ? "CMA — Certificado de Exame Médico" : item.tipo_habilitacao}</p><p className="mt-1 text-[11px] text-muted-foreground">{cma ? `Classe ${cmaClass || "não informada"} · ` : ""}{dueLabel(reference)}</p></div>{reference && (diasParaVencer(reference)! < 0 ? <AlertTriangle size={16} className="text-red-700 dark:text-red-400" /> : <CheckCircle2 size={16} className="text-emerald-700 dark:text-emerald-400" />)}</div>
    <div className="mt-3 flex flex-wrap gap-2">{cma && <Input value={cmaClass} onChange={(e) => setCmaClass(e.target.value)} aria-label="Classe do CMA" placeholder="Classe" className="h-8 w-[120px] text-[11px]" />}<Input type="date" aria-label={cma ? "Validade do CMA" : "Data de vencimento"} value={validity} onChange={(e) => setValidity(e.target.value)} className="h-8 w-[142px] text-[11px]" /><Button type="button" variant="outline" onClick={() => onSave(item.id, cma ? { tipo_habilitacao: "CMA", data_validade: null, classe_cma: cmaClass || null, validade_cma: validity || null } : { data_validade: validity || null, classe_cma: null, validade_cma: null })} className="h-8 text-[11px]">Atualizar</Button></div>
  </div>;
}
function Status({ status }: { status: string | null }) {
  const active = isActive(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${active ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-400" : "border-border bg-muted text-muted-foreground"}`}
    >
      {active && <CheckCircle2 size={11} />}
      {active ? "Ativo" : status || "Inativo"}
    </span>
  );
}

function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <p
      className={`rounded-xl border p-3 text-xs ${error ? "border-red-400/30 bg-red-400/10 text-red-700 dark:text-red-200" : "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-200"}`}
    >
      {children}
    </p>
  );
}
