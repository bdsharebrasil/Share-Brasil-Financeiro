import { userFacingMessage } from "@/lib/errors";
import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  Cake,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Clock3,
  Columns3,
  Copy,
  FilePlus2,
  FileText,
  Eye,
  Folder,
  FolderOpen,
  FolderPlus,
  GraduationCap,
  Grid2X2,
  KeyRound,
  List,
  ListTodo,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pause,
  Pencil,
  Phone,
  Plane,
  Play,
  Plus,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import FolderCard from "@/components/ui/folder-card";
import {
  CabecalhoSecao,
  EstadoVazio,
} from "@/components/dashboard/ComponentesDashboard";
import {
  carregarArquivoColaborador,
  buscarPonto,
  buscarPastasDocumentos,
  buscarDocumentosInternos,
  criarPastaDocumento,
  marcarPonto,
  enviarJustificativaAusencia,
  solicitarCorrecaoPonto,
  buscarSenhas,
  revelarSenha,
  criarSenha,
  excluirSenha,
  buscarClientesShare,
  buscarContatosShare,
  buscarAbastecimentoOpcoes,
  criarFornecedorAbastecimento,
  atualizarFornecedorAbastecimento,
  excluirFornecedorAbastecimento,
  type FornecedorCombustivel,
  criarContatoShare,
  atualizarContatoShare,
  excluirContatoShare,
  criarClienteShare,
  criarHoldingShare,
  criarSocioHoldingShare,
  atualizarClienteShare,
  atualizarHoldingShare,
  atualizarSocioShare,
  vincularAeronaveCliente,
  vincularAeronaveSocioShare,
  buscarTarefas,
  buscarUsuariosTarefas,
  criarTarefaShare,
  atualizarTarefaShare,
  comentarTarefaShare,
  marcarNotificacaoLida,
  buscarCategoriasCalendario,
  criarCategoriaCalendario,
  buscarLembretesCalendario,
  criarLembreteCalendario,
  type PontoLancamento,
  type PastaDocumento,
  type DocumentoInterno,
  type SenhaEmpresa,
  type ClienteShare,
  type ContatoAgenda,
} from "@/lib/colaborador-api";
import { PONTO_ATIVO_EVENTO, PONTO_ATIVO_STORAGE } from "@/types/navegacao";
import { copyText } from "@/lib/utils";
import { montarTelefone, separarTelefone, validarTelefone } from "@/lib/cadastro-colaborador";
import HoteisShareBrasil from "@/pages/HoteisShareBrasil";
import {
  CampoTelefone,
  FormularioCadastroContato,
  type FormularioContato,
} from "@/components/agenda/AgendaContatos";
import {
  AnexoCliente,
  AnexoPasta,
  AnexoSocio,
} from "@/components/agenda/AnexosIntegrados";
import { AreaAnexo, LinhaDocumento } from "@/components/share-brasil/LayoutAnexos";
import { DocumentosCotista } from "@/components/share-brasil/DocumentosCotista";

const card =
  "min-w-0 max-w-full rounded-xl border border-border bg-card/75 shadow-sm";
const field =
  "h-10 min-w-0 max-w-full rounded-lg border-border/70 bg-background/70 text-sm";
const abasNovoCotista = [
  { id: "dados", label: "Dados gerais", icon: FileText },
  { id: "endereco", label: "Endereço", icon: MapPin },
  { id: "contato", label: "Contato", icon: Phone },
  { id: "documentos", label: "Documentos", icon: Folder },
  { id: "outros", label: "Outros", icon: MoreHorizontal },
] as const;
type AbaNovoCotista = (typeof abasNovoCotista)[number]["id"];
const formatarDigitosMoeda = (digitos: string) =>
  digitos
    ? (Number(digitos) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : "";
const moedaParaCampo = (valor?: number | null) =>
  valor == null ? "" : formatarDigitosMoeda(String(Math.round(valor * 100)));
const lerMoeda = (texto: string) => {
  const digitos = texto.replace(/\D/g, "");
  return digitos ? Number(digitos) / 100 : null;
};
function emailsCadastrados(registro?: Record<string, any> | null) {
  if (!registro) return [];
  const adicionais = Array.isArray(registro.emails)
    ? registro.emails
    : (() => {
        try {
          const parsed = JSON.parse(String(registro.emails || "[]"));
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return String(registro.emails || "")
            .split(/[;,\s]+/)
            .filter(Boolean);
        }
      })();
  return [
    ...new Set(
      [registro.email_principal, ...adicionais]
        .map((email) =>
          String(email || "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    ),
  ];
}

function textoMaiusculo(value: unknown) {
  return String(value ?? "").toLocaleUpperCase("pt-BR");
}

function emailsParaSalvar(value: unknown) {
  const values = Array.isArray(value)
    ? value
    : String(value || "").split(/[;,\s]+/);
  return [
    ...new Set(
      values.map((email) => String(email).trim().toLowerCase()).filter(Boolean),
    ),
  ];
}

function Shell({
  title,
  detail,
  children,
  action,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="route-enter w-full min-w-0 max-w-full space-y-5">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-[1_1_16rem] [overflow-wrap:anywhere]">
          <h1 className="mt-1 text-2xl font-extrabold tracking-[-.04em] md:text-[30px]">
            {title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            {detail}
          </p>
        </div>
        {action && <div className="min-w-0 max-w-full">{action}</div>}
      </div>
      {children}
    </div>
  );
}

function Feedback({ error, ok }: { error: string | null; ok: string | null }) {
  return (
    <>
      {error && (
        <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-xs text-red-300">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-300">
          {ok}
        </p>
      )}
    </>
  );
}

const statusPontoLabels: Record<string, string> = {
  finished: "Encerrado",
  working: "Em andamento",
  lunch: "Almoço",
  paused: "Pausa",
  pending: "Pendente",
  absence: "Ausente",
  absent: "Ausente",
  approved: "Aprovado",
  rejected: "Reprovado",
  cancelled: "Cancelado",
};
function statusPontoLabel(status: string) {
  return statusPontoLabels[status.toLowerCase()] || "Não informado";
}
function chaveData(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function chaveMes(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
function dataPt(valor: string) {
  const [ano, mes, dia] = valor.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}
function horaLocalPonto(date = new Date()) {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
function pontoValor(value: unknown) {
  const normalized = String(value ?? "").trim();
  return normalized && !["null", "undefined"].includes(normalized.toLowerCase())
    ? normalized
    : null;
}
function pontoEncerrado(registro?: PontoLancamento) {
  const status = String(registro?.status || "")
    .trim()
    .toLowerCase();
  return (
    ["finished", "encerrado", "closed"].includes(status) ||
    Boolean(pontoValor(registro?.saida_hora))
  );
}

export { DashboardShareBrasil } from "@/components/share-brasil/DashboardShareBrasil";

export function PontoShareBrasil() {
  const currentMonth = chaveMes(new Date());
  const today = chaveData(new Date());
  const [month, setMonth] = useState(currentMonth);
  const [calendarMonth, setCalendarMonth] = useState(currentMonth);
  const [data, setData] = useState<{
    lancamentos: PontoLancamento[];
    justificativas: Array<Record<string, any>>;
    correcoes: Array<Record<string, any>>;
  } | null>(null);
  const [file, setFile] = useState<File>();
  const [absenceDate, setAbsenceDate] = useState<string>();
  const [justification, setJustification] = useState("");
  const [acaoDia, setAcaoDia] = useState<"atestado" | "ajuste">("atestado");
  const [ajuste, setAjuste] = useState({
    entrada: "",
    inicioAlmoco: "",
    fimAlmoco: "",
    saida: "",
    justificativa: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    void buscarPonto(month)
      .then(setData)
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os registros de ponto.")))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    const refresh = () => {
      if (document.visibilityState === "visible") load();
    };
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [month]);
  const todayEntry = Array.isArray(data?.lancamentos)
    ? data.lancamentos.find(
        (item) => String(item.data_entrada).slice(0, 10) === today,
      )
    : undefined;
  const jornadaEncerrada = pontoEncerrado(todayEntry);
  const action = async (
    name: "entrada" | "inicio_almoco" | "fim_almoco" | "saida" | "encerrar",
  ) => {
    setError(null);
    setOk(null);
    try {
      const agora = new Date();
      await marcarPonto(name, chaveData(agora), horaLocalPonto(agora));
      const ativo = name !== "saida" && name !== "encerrar";
      window.localStorage.setItem(PONTO_ATIVO_STORAGE, ativo ? "1" : "0");
      window.dispatchEvent(
        new CustomEvent(PONTO_ATIVO_EVENTO, { detail: { ativo, acao: name } }),
      );
      setOk("Registro de ponto salvo.");
      load();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível registrar o ponto."),
      );
    }
  };
  const submitAbsence = async () => {
    if (!absenceDate) return setError("Selecione um dia no calendário.");
    if (!justification.trim())
      return setError("Informe a justificativa da ausência.");
    try {
      await enviarJustificativaAusencia(absenceDate, justification, file);
      setJustification("");
      setFile(undefined);
      setOk("Justificativa enviada para análise.");
      load();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível anexar a justificativa."),
      );
    }
  };
  const calendarValue = useMemo(
    () => new Date(`${absenceDate ?? `${calendarMonth}-01`}T12:00:00`),
    [absenceDate, calendarMonth],
  );
  const selecionarDia = (date: Date) => {
    const chave = chaveData(date);
    const registro = data?.lancamentos?.find(
      (item) => String(item.data_entrada).slice(0, 10) === chave,
    );
    setCalendarMonth(chaveMes(date));
    setAbsenceDate(chave);
    setAcaoDia("atestado");
    setAjuste({
      entrada: pontoValor(registro?.entrada_hora) ?? "",
      inicioAlmoco: pontoValor(registro?.inicio_almoco) ?? "",
      fimAlmoco: pontoValor(registro?.fim_almoco) ?? "",
      saida: pontoValor(registro?.saida_hora) ?? "",
      justificativa: "",
    });
    setError(null);
    setOk(null);
  };
  const submitAjuste = async () => {
    if (!absenceDate) return setError("Selecione um dia no calendário.");
    if (!ajuste.justificativa.trim())
      return setError("Informe o motivo do ajuste.");
    try {
      await solicitarCorrecaoPonto({
        data: absenceDate,
        entrada_hora: ajuste.entrada || null,
        inicio_almoco: ajuste.inicioAlmoco || null,
        fim_almoco: ajuste.fimAlmoco || null,
        saida_hora: ajuste.saida || null,
        justificativa: ajuste.justificativa.trim(),
      });
      setAjuste((atual) => ({ ...atual, justificativa: "" }));
      setOk("Solicitação de ajuste enviada para análise.");
      load();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível enviar o ajuste."),
      );
    }
  };
  const rotulosAjuste = {
    entrada: "Entrada",
    inicioAlmoco: "Início do almoço",
    fimAlmoco: "Fim do almoço",
    saida: "Saída",
  } as const;
  return (
    <Shell
      title="Ponto e jornada"
      detail="Seu ponto e seu histórico mensal são privados e vinculados ao seu usuário."
    >
      <Feedback error={error} ok={ok} />
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]">
        <section className={`${card} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.12em] text-primary">
                Hoje · {dataPt(today)}
              </p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight">
                {new Date().toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </h2>
            </div>
            <Clock3 className="text-primary" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {jornadaEncerrada
              ? "Dia encerrado"
              : todayEntry?.entrada_hora
                ? `Entrada registrada às ${todayEntry.entrada_hora}`
                : "Nenhuma entrada registrada"}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {jornadaEncerrada ? (
              <div className="col-span-full flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 size={15} /> Dia encerrado
              </div>
            ) : (
              <>
                {!pontoValor(todayEntry?.entrada_hora) && (
                  <Button
                    type="button"
                    onClick={() => void action("entrada")}
                    className="h-10 gap-2 text-xs"
                  >
                    <LogIn size={14} /> Iniciar dia
                  </Button>
                )}
                {pontoValor(todayEntry?.entrada_hora) &&
                  !pontoValor(todayEntry?.inicio_almoco) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void action("inicio_almoco")}
                      className="h-10 gap-2 text-xs"
                    >
                      <Pause size={14} /> Saída almoço
                    </Button>
                  )}
                {pontoValor(todayEntry?.inicio_almoco) &&
                  !pontoValor(todayEntry?.fim_almoco) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void action("fim_almoco")}
                      className="h-10 gap-2 text-xs"
                    >
                      <Play size={14} /> Volta almoço
                    </Button>
                  )}
                {pontoValor(todayEntry?.entrada_hora) &&
                  !pontoValor(todayEntry?.saida_hora) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void action("encerrar")}
                      className="h-10 gap-2 text-xs"
                    >
                      <LogOut size={14} /> Encerrar dia
                    </Button>
                  )}
              </>
            )}
          </div>
        </section>
        <section className={`${card} p-5`}>
          <CabecalhoSecao
            icon={<FilePlus2 size={15} />}
            title="Atestado e ausência"
            detail="Selecione um dia no calendário para justificar um atestado ou falta."
          />
          <div className="mt-4 space-y-3">
            <Calendar
              value={calendarValue}
              onChange={selecionarDia}
            />
            {absenceDate ? (
              <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/[.05] p-3">
                <p className="text-xs font-semibold text-primary">
                  Dia{" "}
                  {new Date(`${absenceDate}T12:00:00`).toLocaleDateString(
                    "pt-BR",
                  )}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={acaoDia === "atestado" ? "default" : "outline"}
                    onClick={() => setAcaoDia("atestado")}
                    className="h-9 text-xs"
                  >
                    Atestado ou falta
                  </Button>
                  <Button
                    type="button"
                    variant={acaoDia === "ajuste" ? "default" : "outline"}
                    onClick={() => setAcaoDia("ajuste")}
                    className="h-9 text-xs"
                  >
                    Solicitar ajuste do ponto
                  </Button>
                </div>
                {acaoDia === "atestado" ? (
                  <>
                    <Textarea
                      value={justification}
                      onChange={(e) => setJustification(e.target.value)}
                      placeholder="Descreva a justificativa"
                      className="min-h-[82px] bg-background/70 text-sm"
                    />
                    <Input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setFile(e.target.files?.[0])}
                      className="h-10 text-xs"
                    />
                    <Button
                      type="button"
                      onClick={() => void submitAbsence()}
                      className="h-10 gap-2 text-xs"
                    >
                      <Upload size={14} /> Enviar justificativa
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(rotulosAjuste) as Array<keyof typeof rotulosAjuste>).map((campo) => (
                        <Field key={campo} className="gap-1">
                          <FieldLabel className="text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground">
                            {rotulosAjuste[campo]}
                          </FieldLabel>
                          <Input
                            type="time"
                            value={ajuste[campo]}
                            onChange={(e) => setAjuste((atual) => ({ ...atual, [campo]: e.target.value }))}
                            className="h-9 text-xs"
                          />
                        </Field>
                      ))}
                    </div>
                    <Textarea
                      value={ajuste.justificativa}
                      onChange={(e) => setAjuste((atual) => ({ ...atual, justificativa: e.target.value }))}
                      placeholder="Motivo do ajuste"
                      className="min-h-[82px] bg-background/70 text-sm"
                    />
                    <Button
                      type="button"
                      onClick={() => void submitAjuste()}
                      className="h-10 gap-2 text-xs"
                    >
                      <Upload size={14} /> Enviar solicitação de ajuste
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border/70 p-3 text-xs text-muted-foreground">
                Clique em um dia para abrir o formulário de atestado ou falta.
              </p>
            )}
          </div>
        </section>
      </div>
      <section className={`${card} overflow-hidden`}>
        <CabecalhoSecao
          icon={<Clipboard size={15} />}
          title="Histórico mensal"
          detail="Somente os seus lançamentos aparecem nesta tela."
          action={
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-8 w-[145px] text-[11px]"
            />
          }
        />
        {loading ? (
          <p className="p-5 text-xs text-muted-foreground">
            Carregando histórico...
          </p>
        ) : Array.isArray(data?.lancamentos) && data.lancamentos.length > 0 ? (
          <div className="w-full min-w-0 max-w-full overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-[11px]">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-[.1em] text-muted-foreground">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Entrada</th>
                  <th className="px-4 py-3">Almoço</th>
                  <th className="px-4 py-3">Saída</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.lancamentos || []).map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border/50 last:border-0"
                  >
                    <td className="px-4 py-3 font-mono">
                      {dataPt(item.data_entrada)}
                    </td>
                    <td className="px-4 py-3">
                      {pontoValor(item.entrada_hora) || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {pontoValor(item.inicio_almoco) || "—"}{" "}
                      {pontoValor(item.fim_almoco)
                        ? `→ ${pontoValor(item.fim_almoco)}`
                        : ""}
                    </td>
                    <td className="px-4 py-3">
                      {pontoValor(item.saida_hora) || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {item.horas_totais ? `${item.horas_totais} h` : "—"}
                    </td>
                    <td className="px-4 py-3 text-primary">
                      {statusPontoLabel(item.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EstadoVazio label="Nenhum lançamento neste mês" />
        )}
      </section>
    </Shell>
  );
}

export function DocumentosShareBrasil() {
  const [folders, setFolders] = useState<PastaDocumento[]>([]);
  const [docs, setDocs] = useState<DocumentoInterno[]>([]);
  const [folder, setFolder] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const selectedFolder = folders.find((item) => item.id === selectedFolderId);
  const refresh = () => {
    void Promise.all([
      buscarPastasDocumentos(),
      buscarDocumentosInternos(selectedFolderId),
    ])
      .then(([p, d]) => {
        setFolders(p);
        setDocs(d);
      })
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os documentos.")));
  };
  useEffect(refresh, [selectedFolderId]);
  const visibleFolders = folders.filter(
    (item) => (item.pasta_pai_id || null) === (selectedFolderId || null),
  );
  const subfolders = folders.filter((item) => item.pasta_pai_id === selectedFolderId);
  const openFolder = (id: string) => {
    setSelectedFolderId(id);
    setError(null);
    setOk(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const closeFolder = () => {
    setSelectedFolderId(undefined);
    setError(null);
    setOk(null);
  };
  const addFolder = async () => {
    if (!folder.trim()) return setError("Informe o nome da pasta.");
    try {
      await criarPastaDocumento(folder, selectedFolderId);
      setFolder("");
      setOk(selectedFolderId ? "Subpasta criada." : "Pasta criada.");
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar a pasta."),
      );
    }
  };
  const download = async (item: DocumentoInterno) => {
    try {
      const blob = await carregarArquivoColaborador(item.arquivo_url);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = item.nome;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível abrir o documento."),
      );
    }
  };
  const folderDescription = (name: string) => {
    const normalized = name.toLowerCase();
    if (normalized.includes("finance")) return "Notas, boletos e comprovantes";
    if (normalized.includes("contrat")) return "Acordos e documentos jurídicos";
    if (normalized.includes("pesso"))
      return "Arquivos pessoais e identificações";
    if (normalized.includes("projeto"))
      return "Materiais e entregas do projeto";
    return "Documentos organizados da equipe";
  };
  const isOverview = !selectedFolderId;

  return (
    <Shell
      title="Documentos"
      detail="Um espaço organizado para guardar, encontrar e compartilhar os arquivos internos da Share Brasil."
    >
      <Feedback error={error} ok={ok} />
      {isOverview ? (
        <div className="space-y-5">
          <section
            className="rounded-2xl border border-border dark:border-white/[.08] p-4 shadow-[0_18px_55px_rgba(0,0,0,.14)] md:p-5"
            style={{ backgroundColor: "var(--light-surface, rgba(16, 26, 40, 0.54))" }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-bold text-foreground dark:text-white">Todas as pastas</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Visualização lado a lado · clique em um card para abrir
                </p>
              </div>
              <div className="flex min-w-0 flex-wrap gap-2">
                <Input
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void addFolder();
                  }}
                  placeholder="Nome da nova pasta"
                  className="h-9 w-full min-w-0 max-w-full flex-[1_1_12rem] bg-white/[.04] text-xs"
                />
                <Button
                  type="button"
                  onClick={() => void addFolder()}
                  className="h-9 gap-2 text-xs"
                >
                  <FolderPlus size={14} /> Nova pasta
                </Button>
              </div>
            </div>
            {visibleFolders.length ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleFolders.map((item) => (
                  <FolderCard
                    key={item.id}
                    name={item.nome}
                    description={folderDescription(item.nome)}
                    count={
                      docs.filter((doc) => doc.pasta_id === item.id).length
                    }
                    onClick={() => openFolder(item.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-border dark:border-white/10 p-10">
                <EstadoVazio label="Nenhuma pasta criada" />
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={closeFolder}
              className="h-9 gap-2 px-1 text-xs text-muted-foreground dark:text-slate-400 hover:text-foreground dark:hover:text-white"
            >
              <ChevronLeft size={16} /> Voltar para todas as pastas
            </Button>
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5 text-[11px] font-bold text-violet-200">
              <FolderOpen size={13} /> {selectedFolder?.nome || "Pasta"}
            </span>
          </div>
          <section
            className="overflow-hidden rounded-2xl border border-border dark:border-white/[.08] shadow-[0_20px_60px_rgba(0,0,0,.18)]"
            style={{ backgroundColor: "var(--light-surface, rgba(16, 26, 40, 0.76))" }}
          >
            <div
              className="relative overflow-hidden border-b border-border dark:border-white/[.08] p-5 md:p-7"
              style={{ backgroundColor: "var(--light-surface, rgba(3, 3, 17, 0.87))" }}
            >
              <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-end gap-4">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h2 className="break-words text-xl font-semibold text-foreground dark:text-slate-100">
                    {selectedFolder?.nome || "Pasta"}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground dark:text-slate-400">
                    {docs.length} arquivo(s)
                  </p>
                </div>
                <div className="min-w-0 w-full max-w-full">
                  {selectedFolderId && (
                    <AreaAnexo>
                      <AnexoPasta
                        key={selectedFolderId}
                        pastaId={selectedFolderId}
                        aoConcluir={refresh}
                      />
                    </AreaAnexo>
                  )}
                </div>
              </div>
            </div>
            {subfolders.length > 0 && (
              <div className="border-b border-border dark:border-white/[.08] p-5 md:p-7">
                <div className="mb-4">
                  <p className="text-sm font-bold text-foreground dark:text-white">Pastas nesta pasta</p>
                  <p className="mt-1 text-[11px] text-muted-foreground dark:text-slate-400">
                    Abra uma subpasta para continuar navegando pelos documentos.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {subfolders.map((item) => (
                    <FolderCard
                      key={item.id}
                      name={item.nome}
                      description={folderDescription(item.nome)}
                      count={docs.filter((doc) => doc.pasta_id === item.id).length}
                      onClick={() => openFolder(item.id)}
                    />
                  ))}
                </div>
              </div>
            )}
            {docs.length ? (
              <div className="divide-y divide-white/[.06]">
                {docs.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => void download(item)}
                    className="flex w-full min-w-0 max-w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-cyan-300/[.04] md:px-7"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-300/10 text-cyan-200">
                        <FilePlus2 size={17} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-foreground dark:text-white [overflow-wrap:anywhere]">
                          {item.nome}
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-500 [overflow-wrap:anywhere]">
                          {item.tipo_arquivo || "Arquivo"} ·{" "}
                          {Math.max(1, Math.round(item.tamanho_arquivo / 1024))}{" "}
                          KB
                        </span>
                      </span>
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-slate-500"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-10">
                <EstadoVazio label="Nenhum documento nesta pasta" />
              </div>
            )}
          </section>
          <section className="rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-card p-4 md:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void addFolder();
                }}
                placeholder="Nome da subpasta"
                className="h-9 max-w-[220px] bg-white/[.04] text-xs"
              />
              <Button
                type="button"
                onClick={() => void addFolder()}
                variant="outline"
                className="h-9 gap-2 text-xs"
              >
                <FolderPlus size={14} /> Nova subpasta
              </Button>
              <span className="text-[11px] text-slate-500">
                A subpasta será criada dentro de{" "}
                {selectedFolder?.nome || "esta pasta"}.
              </span>
            </div>
          </section>
        </div>
      )}
    </Shell>
  );
}

export function SenhasShareBrasil() {
  const [items, setItems] = useState<SenhaEmpresa[]>([]);
  const [visible, setVisible] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    titulo: "",
    site: "",
    login: "",
    senha: "",
    setor: "",
  });
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    void buscarSenhas()
      .then(setItems)
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar as credenciais.")));
  };
  useEffect(refresh, []);
  const reveal = async (id: string) => {
    if (visible[id])
      return setVisible((v) => {
        const n = { ...v };
        delete n[id];
        return n;
      });
    const data = await revelarSenha(id);
    setVisible((v) => ({ ...v, [id]: data.senha || "" }));
  };
  const add = async () => {
    if (!form.titulo || !form.site || !form.login || !form.senha)
      return setError("Preencha título, site, login e senha.");
    await criarSenha(form);
    setForm({ titulo: "", site: "", login: "", senha: "", setor: "" });
    refresh();
  };
  const copy = (value: string) => {
    copyText(value);
  };
  return (
    <Shell
      title="Senhas"
      detail="Credenciais corporativas organizadas por setor, com senha oculta e cópia rápida."
    >
      <Feedback error={error} ok={null} />
      <section className={`${card} p-4`}>
        <CabecalhoSecao
          icon={<Plus size={15} />}
          title="Nova credencial"
          detail="A senha fica oculta até ser revelada."
        />
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Nome"
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
            className={field}
          />
          <Input
            placeholder="Site"
            value={form.site}
            onChange={(e) => setForm({ ...form, site: e.target.value })}
            className={field}
          />
          <Input
            placeholder="Login"
            value={form.login}
            onChange={(e) => setForm({ ...form, login: e.target.value })}
            className={field}
          />
          <Input
            placeholder="Senha"
            type="password"
            value={form.senha}
            onChange={(e) => setForm({ ...form, senha: e.target.value })}
            className={field}
          />
          <Button
            type="button"
            onClick={() => void add()}
            className="h-10 gap-2 text-xs"
          >
            <Plus size={14} /> Salvar
          </Button>
        </div>
      </section>
      <section className={`${card} overflow-hidden`}>
        <CabecalhoSecao
          icon={<KeyRound size={15} />}
          title="Cofre corporativo"
          detail={`${items.length} credencial(is) cadastrada(s)`}
        />
        {items.length ? (
          <div className="divide-y divide-border/60">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <div className="min-w-[170px] flex-1">
                  <p className="text-xs font-bold">{item.titulo}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {item.site} {item.setor ? `· ${item.setor}` : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.login}
                </span>
                <span className="min-w-[120px] font-mono text-[11px]">
                  {visible[item.id] || "••••••••"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void reveal(item.id)}
                  className="h-8 text-[11px]"
                >
                  {visible[item.id] ? "Ocultar" : "Visualizar"}
                </Button>
                {visible[item.id] && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => copy(visible[item.id])}
                  >
                    <Copy size={13} />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-red-300"
                  onClick={() => void excluirSenha(item.id).then(refresh)}
                >
                  <X size={14} />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <EstadoVazio label="Nenhuma senha cadastrada" />
        )}
      </section>
    </Shell>
  );
}

export function ContatosClientesShareBrasil({
  somenteCotistas = false,
  aoVoltar,
}: {
  somenteCotistas?: boolean;
  aoVoltar?: () => void;
}) {
  const [tab, setTab] = useState<"contatos" | "abastecimentos" | "hangar" | "hoteis">(
    "contatos",
  );
  const [fuelSuppliers, setFuelSuppliers] = useState<FornecedorCombustivel[]>([]);
  const [fuelSearch, setFuelSearch] = useState("");
  const [fuelSort, setFuelSort] = useState<"nome" | "cidade">("nome");
  const [fuelLoading, setFuelLoading] = useState(false);
  const [supplierEditor, setSupplierEditor] = useState<FornecedorCombustivel | null | false>(false);
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState({
    nome_cidade: "", codigo_icao: "", nome_fornecedor: "", pessoa_contato: "", telefone: { ddd: "", numero: "" }, preco_avgas: "", preco_jet: "",
  });
  const [hangarEditor, setHangarEditor] = useState<ContatoAgenda | null | false>(false);
  const [hangarSearch, setHangarSearch] = useState("");
  const [hangarSort, setHangarSort] = useState<"nome" | "cidade">("nome");
  const [hangarSaving, setHangarSaving] = useState(false);
  const [hangarError, setHangarError] = useState<string | null>(null);
  const [clientStatus, setClientStatus] = useState<"todos" | "ativos" | "inativos">(
    "todos",
  );
  const [showNewContact, setShowNewContact] = useState(false);
  const [editingContact, setEditingContact] = useState<ContatoAgenda>();
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<ContatoAgenda[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactSort, setContactSort] = useState<"nome" | "cidade">("nome");
  const [contactCategory, setContactCategory] = useState("");
  const [selectedContact, setSelectedContact] = useState<ContatoAgenda | null>(
    null,
  );
  const [showNewCotista, setShowNewCotista] = useState(false);
  const [abaNovoCotista, setAbaNovoCotista] = useState<AbaNovoCotista>("dados");
  const [editingClient, setEditingClient] = useState(false);
  const [editingSocio, setEditingSocio] = useState(false);
  const [clientView, setClientView] = useState<"lista" | "grade">("grade");
  const [contactView, setContactView] = useState<"lista" | "grade">("grade");
  const [fuelView, setFuelView] = useState<"lista" | "grade">("grade");
  const [hangarView, setHangarView] = useState<"lista" | "grade">("grade");
  const [clients, setClients] = useState<ClienteShare[]>([]);
  const [socios, setSocios] = useState<ClienteShare[]>([]);
  const [links, setLinks] = useState<ClienteShare[]>([]);
  const [aircraft, setAircraft] = useState<ClienteShare[]>([]);
  const [documents, setDocuments] = useState<ClienteShare[]>([]);
  const [search, setSearch] = useState("");
  const [profileTab, setProfileTab] = useState<
    "visao-geral" | "dados" | "documentos" | "socio"
  >("visao-geral");
  const [selectedSocio, setSelectedSocio] = useState<string>();
  const [clientForm, setClientForm] = useState<Record<string, any>>({
    razao_social: "",
    codigo_cliente: "",
    cnpj: "",
    inscricao_estadual: "",
    proprietario: "",
    contato_financeiro: "",
    telefone_financeiro: "",
    telefone_cliente: "",
    telefone_outro: "",
    email_principal: "",
    emails: "",
    conta_bancaria: "",
    endereco: "",
    cidade: "",
    uf: "",
    observacoes: "",
    holding: false,
  });
  const [socioForm, setSocioForm] = useState<Record<string, any>>({
    nome: "",
    cpf: "",
    email_principal: "",
    emails: "",
    contato_financeiro: "",
    telefone_financeiro: "",
    telefone: "",
    endereco: "",
    cidade: "",
    uf: "",
    observacoes: "",
  });
  const [holdingSocioForm, setHoldingSocioForm] = useState<Record<string, any>>(
    { nome: "", cpf: "", email_principal: "", telefone: "" },
  );
  const [aircraftId, setAircraftId] = useState("");
  const [aircraftPercent, setAircraftPercent] = useState("100");
  const [newCotistaAircraftId, setNewCotistaAircraftId] = useState("");
  const [newCotistaAircraftPercent, setNewCotistaAircraftPercent] =
    useState("100");
  const [selectedClient, setSelectedClient] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const refresh = () => {
    void Promise.all([buscarContatosShare(), buscarClientesShare()])
      .then(([c, data]) => {
        const holdingsAsClients = (data.holdings || []).map((holding) => ({
          ...holding,
          id: holding.id,
          razao_social: holding.nome,
          holding: 1,
          status: holding.ativo === 0 ? "inativo" : "ativo",
          conta_bancaria: holding.conta_bancaria,
        }));
        setContacts(c);
        setClients([...data.clientes, ...holdingsAsClients]);
        setSocios(data.socios);
        setLinks(data.vinculos);
        setAircraft(data.aeronaves);
        setDocuments([...data.documentos, ...(data.documentos_socios || [])]);
      })
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os documentos.")));
  };
  useEffect(refresh, []);
  useEffect(() => {
    if (tab !== "abastecimentos") return;
    setFuelLoading(true);
    void buscarAbastecimentoOpcoes()
      .then((data) => setFuelSuppliers(data.fornecedores || []))
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os fornecedores.")))
      .finally(() => setFuelLoading(false));
  }, [tab]);

  const selected = clients.find((item) => item.id === selectedClient);
  const selectedClientSocios = socios.filter(
    (item) =>
      item.cliente_id === selectedClient || item.holding_id === selectedClient,
  );
  const currentSocio = selectedClientSocios.find(
    (item) => item.id === selectedSocio,
  );
  const currentSocioLinks = links.filter(
    (item) => item.socio_id === selectedSocio,
  );
  const currentSocioInactive =
    currentSocioLinks.length > 0 &&
    currentSocioLinks.every((item) => item.status === "inativo");
  const clientDocuments = documents.filter(
    (item) => item.cliente_id === selectedClient && !item.socio_id,
  );
  const socioDocuments = documents.filter(
    (item) => item.cliente_id === selectedClient && item.socio_id,
  );
  const visibleClients = clients.filter(
    (item) =>
      (clientStatus === "todos" || (clientStatus === "ativos"
        ? item.status !== "inativo"
        : item.status === "inativo")) &&
      `${item.razao_social || ""} ${item.cnpj || ""} ${item.codigo_cliente || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const hangarContacts = contacts.filter(
    (contact) =>
      (contact.categoria_tipo || contact.categoria || "").toUpperCase() === "HANGAR",
  );
  const visibleHangarContacts = hangarContacts.filter((contact) =>
    [
      contact.nome,
      contact.empresa,
      contact.telefone,
      contact.email,
      contact.cidade,
      contact.uf,
      contact.razao_social,
      contact.cnpj,
    ].some((value) =>
      value
        ?.toLocaleLowerCase("pt-BR")
        .includes(hangarSearch.trim().toLocaleLowerCase("pt-BR")),
    ),
  ).sort((a, b) =>
    hangarSort === "cidade"
      ? (a.cidade || "").localeCompare(b.cidade || "", "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR")
      : a.nome.localeCompare(b.nome, "pt-BR"),
  );
  const visibleFuelSuppliers = fuelSuppliers.filter((supplier) =>
    [
      supplier.nome_cidade,
      supplier.codigo_icao,
      supplier.nome_fornecedor,
      supplier.pessoa_contato,
      supplier.telefone,
    ].some((value) =>
      value
        ?.toLocaleLowerCase("pt-BR")
        .includes(fuelSearch.trim().toLocaleLowerCase("pt-BR")),
    ),
  ).sort((a, b) =>
    fuelSort === "cidade"
      ? (a.nome_cidade || "").localeCompare(b.nome_cidade || "", "pt-BR") || (a.nome_fornecedor || "").localeCompare(b.nome_fornecedor || "", "pt-BR")
      : (a.nome_fornecedor || "").localeCompare(b.nome_fornecedor || "", "pt-BR"),
  );
  const visibleContacts = contacts
    .filter((item) => {
      const categoria = (item.categoria_tipo || item.categoria || "")
        .toLocaleUpperCase("pt-BR");
      return categoria !== "HANGAR" && (!contactCategory || categoria === contactCategory);
    })
    .filter((item) =>
      [
        item.nome,
        item.categoria,
        item.empresa,
        item.telefone,
        item.email,
        item.cnpj,
        item.razao_social,
      ].some((value) =>
        value
          ?.toLocaleLowerCase("pt-BR")
          .includes(contactSearch.trim().toLocaleLowerCase("pt-BR")),
      ),
    )
    .sort((a, b) =>
      contactSort === "cidade"
        ? (a.cidade || "").localeCompare(b.cidade || "", "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR")
        : a.nome.localeCompare(b.nome, "pt-BR"),
    );

  useEffect(() => {
    if (selected) {
      const emails = emailsCadastrados(selected);
      setClientForm({
        ...selected,
        emails: emails
          .filter((email) => email !== selected.email_principal)
          .join(", "),
        conta_bancaria: selected.conta_bancaria || "",
      });
      setEditingClient(false);
    }
  }, [selected]);
  useEffect(() => {
    if (currentSocio) {
      const emails = emailsCadastrados(currentSocio);
      setSocioForm({
        ...currentSocio,
        emails: emails
          .filter((email) => email !== currentSocio.email_principal)
          .join(", "),
      });
      setEditingSocio(false);
    }
  }, [currentSocio]);

  const openClient = (id: string) => {
    setSelectedClient(id);
    setProfileTab("visao-geral");
    setSelectedSocio(undefined);
    setError(null);
    setOk(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const closeClient = () => {
    setSelectedClient(undefined);
    setSelectedSocio(undefined);
    setProfileTab("visao-geral");
  };
  const salvarContato = async (payload: FormularioContato) => {
    setSavingContact(true);
    setContactError(null);
    try {
      const dados = {
        ...payload,
        categoria_tipo:
          payload.categoria_tipo as ContatoAgenda["categoria_tipo"],
      };
      if (editingContact) await atualizarContatoShare(editingContact.id, dados);
      else await criarContatoShare(dados);
      setShowNewContact(false);
      setEditingContact(undefined);
      setOk(editingContact ? "Contato atualizado." : "Contato salvo.");
      refresh();
    } catch (e) {
      setContactError(
        userFacingMessage(e, "Não foi possível salvar o contato."),
      );
    } finally {
      setSavingContact(false);
    }
  };
  const editContact = (contact: ContatoAgenda) => {
    setEditingContact(contact);
    setContactError(null);
    setShowNewContact(true);
  };
  const removeContact = async (id: string) => {
    try {
      await excluirContatoShare(id);
      setOk("Contato removido.");
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível remover o contato."),
      );
    }
  };
  const removeSupplier = async (id: string) => {
    try {
      await excluirFornecedorAbastecimento(id);
      setFuelSuppliers((current) => current.filter((supplier) => supplier.id !== id));
      setOk("Fornecedor removido.");
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível remover o fornecedor."));
    }
  };
  const openSupplierEditor = (supplier?: FornecedorCombustivel) => {
    setSupplierError(null);
    setSupplierEditor(supplier || null);
    setSupplierForm(supplier ? {
      nome_cidade: supplier.nome_cidade || "",
      codigo_icao: supplier.codigo_icao || "",
      nome_fornecedor: supplier.nome_fornecedor || "",
      pessoa_contato: supplier.pessoa_contato || "",
      telefone: separarTelefone(supplier.telefone || ""),
      preco_avgas: moedaParaCampo(supplier.preco_avgas),
      preco_jet: moedaParaCampo(supplier.preco_jet),
    } : { nome_cidade: "", codigo_icao: "", nome_fornecedor: "", pessoa_contato: "", telefone: { ddd: "", numero: "" }, preco_avgas: "", preco_jet: "" });
  };
  const saveSupplier = async () => {
    if (!supplierForm.nome_cidade.trim() || !supplierForm.nome_fornecedor.trim()) {
      setSupplierError("Informe a cidade e o nome do fornecedor.");
      return;
    }
    const erroTelefone = validarTelefone(supplierForm.telefone.ddd, supplierForm.telefone.numero);
    if (erroTelefone) {
      setSupplierError(erroTelefone);
      return;
    }
    const precoAvgas = lerMoeda(supplierForm.preco_avgas);
    const precoJet = lerMoeda(supplierForm.preco_jet);
    setSupplierSaving(true);
    setSupplierError(null);
    try {
      const payload = {
        nome_cidade: textoMaiusculo(supplierForm.nome_cidade.trim()),
        codigo_icao: textoMaiusculo(supplierForm.codigo_icao.trim()) || null,
        nome_fornecedor: textoMaiusculo(supplierForm.nome_fornecedor.trim()),
        pessoa_contato: textoMaiusculo(supplierForm.pessoa_contato.trim()) || null,
        telefone: textoMaiusculo(montarTelefone(supplierForm.telefone.ddd, supplierForm.telefone.numero)) || null,
        preco_avgas: precoAvgas,
        preco_jet: precoJet,
      };
      if (supplierEditor) await atualizarFornecedorAbastecimento(supplierEditor.id, payload);
      else await criarFornecedorAbastecimento(payload);
      setSupplierEditor(false);
      setOk(supplierEditor ? "Fornecedor atualizado." : "Fornecedor criado.");
      const data = await buscarAbastecimentoOpcoes();
      setFuelSuppliers(data.fornecedores || []);
    } catch (e) {
      setSupplierError(userFacingMessage(e, "Não foi possível salvar o fornecedor."));
    } finally {
      setSupplierSaving(false);
    }
  };
  const salvarHangar = async (payload: FormularioContato) => {
    setHangarSaving(true);
    setHangarError(null);
    try {
      const dados: Partial<ContatoAgenda> = { ...payload, categoria_tipo: "HANGAR", categoria: "HANGAR", categoria_personalizada: "" };
      if (hangarEditor) await atualizarContatoShare(hangarEditor.id, dados);
      else await criarContatoShare(dados);
      setHangarEditor(false);
      setOk(hangarEditor ? "Hangar atualizado." : "Hangar criado.");
      refresh();
    } catch (e) {
      setHangarError(userFacingMessage(e, "Não foi possível salvar o hangar."));
    } finally {
      setHangarSaving(false);
    }
  };
  const emptyClientForm = () => {
    setClientForm({
      razao_social: "",
      codigo_cliente: "",
      cnpj: "",
      inscricao_estadual: "",
      proprietario: "",
      contato_financeiro: "",
      telefone_financeiro: "",
      telefone_cliente: "",
      telefone_outro: "",
      email_principal: "",
      emails: "",
      conta_bancaria: "",
      endereco: "",
      cidade: "",
      uf: "",
      observacoes: "",
      holding: false,
    });
    setHoldingSocioForm({
      nome: "",
      cpf: "",
      email_principal: "",
      telefone: "",
    });
    setNewCotistaAircraftId("");
    setNewCotistaAircraftPercent("100");
  };
  const addClient = async () => {
    if (!clientForm.razao_social) return;
    try {
      if (clientForm.holding) {
        const holding = await criarHoldingShare(Object.fromEntries(Object.entries({
          nome: clientForm.razao_social,
          conta_bancaria:
            clientForm.conta_bancaria || clientForm.codigo_cliente,
          cnpj: clientForm.cnpj,
          inscricao_estadual: clientForm.inscricao_estadual,
          proprietario: clientForm.proprietario,
          endereco: clientForm.endereco,
          cidade: clientForm.cidade,
          uf: clientForm.uf,
          emails: emailsParaSalvar(clientForm.emails),
        }).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])));
        if (!holdingSocioForm.nome || !holdingSocioForm.cpf)
          throw new Error("Informe nome e CPF do primeiro sócio da holding.");
        await criarSocioHoldingShare(holding.id, Object.fromEntries(Object.entries(holdingSocioForm).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])));
        setShowNewCotista(false);
        setOk(
          "Holding e sócio criados. Agora vincule o sócio às aeronaves no perfil.",
        );
      } else {
        const percentual = Number(newCotistaAircraftPercent);
        if (
          newCotistaAircraftId &&
          (!Number.isFinite(percentual) || percentual < 0 || percentual > 100)
        ) {
          throw new Error("Informe um percentual entre 0 e 100.");
        }
        const result = await criarClienteShare(Object.fromEntries(Object.entries({
          ...clientForm,
          emails: emailsParaSalvar(clientForm.emails),
          holding: 0,
          aeronave_id: newCotistaAircraftId || null,
          percentual_sociedade: newCotistaAircraftId ? percentual : null,
        }).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])));
        setSelectedClient(result.id);
        setShowNewCotista(false);
        setProfileTab("visao-geral");
        setOk(
          newCotistaAircraftId
            ? "Cliente cotista criado com a aeronave e o percentual vinculados."
            : "Cliente cotista criado. Você poderá vincular aeronaves no perfil.",
        );
      }
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar o cotista."),
      );
    }
  };
  const saveClient = async () => {
    if (!selectedClient || !selected) return;
    try {
      const payload = {
        ...clientForm,
        emails: emailsParaSalvar(clientForm.emails),
      };
      if (selected.holding)
        await atualizarHoldingShare(selectedClient, Object.fromEntries(Object.entries(payload).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])));
      else await atualizarClienteShare(selectedClient, Object.fromEntries(Object.entries(payload).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])));
      setEditingClient(false);
      setOk("Cadastro atualizado.");
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar o cadastro."),
      );
    }
  };
  const toggleClientStatus = async () => {
    if (!selectedClient || !selected) return;
    try {
      const next = selected.status === "inativo" ? "ativo" : "inativo";
      if (selected.holding)
        await atualizarHoldingShare(selectedClient, {
          ativo: next !== "inativo",
        });
      else await atualizarClienteShare(selectedClient, { status: next });
      setClientStatus(next === "inativo" ? "inativos" : "ativos");
      setOk(
        next === "inativo"
          ? "Cliente movido para inativos."
          : "Cliente reativado.",
      );
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar o status."),
      );
    }
  };
  const saveSocio = async () => {
    if (!selectedSocio) return;
    try {
      await atualizarSocioShare(selectedSocio, {
        ...Object.fromEntries(Object.entries(socioForm).map(([key, value]) => [key, typeof value === "string" ? textoMaiusculo(value) : value])),
        emails: emailsParaSalvar(socioForm.emails).map((email) => textoMaiusculo(email)),
      });
      setEditingSocio(false);
      setOk("Perfil do sócio atualizado.");
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar o sócio."),
      );
    }
  };
  const toggleSocioStatus = async () => {
    if (!selectedSocio || !currentSocio) return;
    try {
      await atualizarSocioShare(selectedSocio, {
        status: currentSocioInactive ? "ativo" : "inativo",
      });
      setOk(
        currentSocioInactive
          ? "Sócio reativado."
          : "Sócio movido para inativos.",
      );
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar o status do sócio."),
      );
    }
  };
  const linkAircraft = async () => {
    if (!aircraftId) return;
    try {
      if (profileTab === "socio" && selectedSocio)
        await vincularAeronaveSocioShare(selectedSocio, {
          aeronave_id: aircraftId,
          percentual_sociedade: Number(aircraftPercent) || 100,
        });
      else if (selectedClient)
        await vincularAeronaveCliente(selectedClient, {
          aeronave_id: aircraftId,
          percentual_sociedade: Number(aircraftPercent) || 100,
          codigo_cliente: clientForm.codigo_cliente || null,
        });
      else return;
      setOk("Participação vinculada à aeronave.");
      setAircraftId("");
      refresh();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível vincular a aeronave."),
      );
    }
  };
  const input = (name: string, placeholder: string, wide = false) => (
    <Input
      placeholder={placeholder}
      value={String(clientForm[name] ?? "")}
      onChange={(e) => setClientForm({ ...clientForm, [name]: textoMaiusculo(e.target.value) })}
      className={`${field} ${wide ? "sm:col-span-2" : ""}`}
    />
  );
  const socioInput = (name: string, placeholder: string) => (
    <Input
      placeholder={placeholder}
      value={String(socioForm[name] ?? "")}
      onChange={(e) => setSocioForm({ ...socioForm, [name]: textoMaiusculo(e.target.value) })}
      className={field}
    />
  );
  const viewToggle = (
    view: "lista" | "grade",
    setView: (view: "lista" | "grade") => void,
    label: string,
  ) => (
    <div
      className="flex items-center gap-1 rounded-lg border border-border dark:border-white/10 bg-card dark:bg-white/[.04] p-1"
      role="group"
      aria-label={`Visualização ${label}`}
    >
      <button
        type="button"
        onClick={() => setView("lista")}
        aria-pressed={view === "lista"}
        className={`flex h-8 w-8 items-center justify-center rounded-md ${view === "lista" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-white/[.06]"}`}
      >
        <List size={14} />
      </button>
      <button
        type="button"
        onClick={() => setView("grade")}
        aria-pressed={view === "grade"}
        className={`flex h-8 w-8 items-center justify-center rounded-md ${view === "grade" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-white/[.06]"}`}
      >
        <Grid2X2 size={14} />
      </button>
    </div>
  );
  const sortSelect = (
    value: "nome" | "cidade",
    setValue: (value: "nome" | "cidade") => void,
  ) => (
    <Select
      value={value}
      onValueChange={(nextValue) => setValue(nextValue as "nome" | "cidade")}
    >
      <SelectTrigger
        aria-label="Ordenar lista"
        className="h-10 w-full rounded-lg border-border bg-card text-sm sm:w-auto sm:min-w-[165px]"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="nome">Ordenar por nome</SelectItem>
        <SelectItem value="cidade">Ordenar por cidade</SelectItem>
      </SelectContent>
    </Select>
  );
  const profileField = (label: string, value?: any, icon?: React.ReactNode) => (
    <div className="rounded-xl border border-border dark:border-white/[.07] bg-white/[.025] p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[.12em] text-slate-500">
        {icon}
        {label}
      </div>
      <p className="mt-2 break-words text-sm font-semibold text-foreground dark:text-slate-100">
        {value || "Não informado"}
      </p>
    </div>
  );
  const profileEmails = (
    registro?: Record<string, any> | null,
    violet = false,
  ) => {
    const emails = emailsCadastrados(registro);
    return (
      <div className="rounded-xl border border-border dark:border-white/[.07] bg-white/[.025] p-4 sm:col-span-2">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[.12em] text-slate-500">
          <Mail
            size={13}
            className={violet ? "text-violet-300" : "text-primary"}
          />
          E-mails cadastrados
          <span className="rounded-full bg-white/[.06] px-1.5 py-0.5 text-[11px] text-muted-foreground dark:text-slate-400">
            {emails.length}
          </span>
        </div>
        {emails.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {emails.map((email) => (
              <a
                key={email}
                href={`mailto:${email}`}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/[.08] ${violet ? "border-violet-300/20 bg-violet-300/5 text-violet-100" : "border-primary/20 bg-primary/5 text-foreground dark:text-slate-100"}`}
              >
                {email}
              </a>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm font-semibold text-foreground dark:text-slate-100">
            Não informado
          </p>
        )}
      </div>
    );
  };
  const contactsContent = (
    <div className="space-y-4">
      <Dialog
        open={showNewContact}
        onOpenChange={(open) => {
          if (!savingContact) {
            setShowNewContact(open);
            if (!open) setEditingContact(undefined);
          }
        }}
      >
        <DialogContent className="ac-dialog">
          <DialogHeader className="ac-dialog-header">
            <DialogTitle>
              {editingContact ? "Editar contato" : "Novo contato"}
            </DialogTitle>
            <DialogDescription>
              Preencha os dados para organizar o contato na agenda corporativa.
            </DialogDescription>
          </DialogHeader>
          <FormularioCadastroContato
            key={editingContact?.id || "novo-contato"}
            contato={editingContact}
            salvando={savingContact}
            erro={contactError}
            aoSalvar={salvarContato}
            aoCancelar={() => setShowNewContact(false)}
          />
        </DialogContent>
      </Dialog>
      <section className="space-y-3">
        <header className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          <div className="hidden lg:block" />
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:w-auto">
            <div
              role="group"
              aria-label="Filtrar contatos por categoria"
              className="flex w-full items-center gap-1 overflow-x-auto rounded-lg border border-border dark:border-white/10 bg-card dark:bg-white/[.04] p-1 sm:w-auto"
            >
              {[
                { label: "TODOS", value: "" },
                { label: "FORNECEDOR", value: "FORNECEDOR" },
                { label: "FORNECEDOR PEÇAS", value: "FORNECEDOR PEÇAS" },
                { label: "MANUTENÇÃO", value: "MANUTENÇÃO" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setContactCategory(option.value)}
                  aria-pressed={contactCategory === option.value}
                  className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-[11px] font-bold ${contactCategory === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-white/[.06]"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-60">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <Input
                type="search"
                value={contactSearch}
                onChange={(event) => setContactSearch(event.target.value)}
                placeholder="Nome, setor, ramal..."
                aria-label="Buscar contatos por nome, setor, telefone ou e-mail"
                className="h-10 rounded-lg border-border dark:border-white/10 bg-card dark:bg-secondary pl-9 text-sm text-foreground dark:text-slate-100 placeholder:text-slate-500 focus-visible:ring-sky-500/50"
              />
            </div>
            {sortSelect(contactSort, setContactSort)}
            <Button
              type="button"
              onClick={() => {
                setEditingContact(undefined);
                setShowNewContact(true);
              }}
              className="h-10 gap-2 text-xs"
            >
              <Plus size={14} /> Novo contato
            </Button>
          </div>
          <div className="flex lg:justify-end">
            {viewToggle(contactView, setContactView, "dos contatos")}
          </div>
        </header>

        {visibleContacts.length ? (
          contactView === "grade" ? (
            <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleContacts.map((item) => (
                <li key={item.id}>
                  <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border dark:border-white/10 bg-card p-4 text-foreground dark:text-slate-100 transition-colors hover:border-sky-400/30">
                    <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => editContact(item)}
                        aria-label={`Editar contato ${item.nome}`}
                        className="h-8 w-8 shrink-0 text-muted-foreground dark:text-slate-400 hover:text-sky-200"
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => void removeContact(item.id)}
                        aria-label={`Remover contato ${item.nome}`}
                        title="Remover contato"
                        className="h-8 w-8 shrink-0 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                    <div className="flex min-w-0 items-start gap-3 pr-16">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-foreground dark:text-white">
                          {item.nome}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground dark:text-slate-400">
                          {item.empresa ||
                            item.razao_social ||
                            "Contato profissional"}
                        </p>
                        {(item.categoria || item.empresa) && (
                          <span className="mt-2 inline-flex max-w-full truncate rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                            {(item.categoria || item.empresa)?.toLocaleUpperCase("pt-BR")}
                          </span>
                        )}
                      </div>
                    </div>

                    <dl className="mt-4 flex-1 space-y-2 border-t border-border dark:border-white/5 pt-3 text-xs text-muted-foreground dark:text-slate-300">
                      {item.telefone && (
                        <div className="flex min-w-0 items-center gap-2">
                          <Phone
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-slate-500"
                          />
                          <dt className="sr-only">Telefone</dt>
                          <dd className="truncate">{item.telefone}</dd>
                        </div>
                      )}
                      {item.email && (
                        <div className="flex min-w-0 items-center gap-2">
                          <Mail
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-slate-500"
                          />
                          <dt className="sr-only">E-mail</dt>
                          <dd className="truncate">{item.email}</dd>
                        </div>
                      )}
                      {(item.cidade || item.uf || item.endereco) && (
                        <div className="flex min-w-0 items-center gap-2">
                          <MapPin
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-slate-500"
                          />
                          <dt className="sr-only">Localização</dt>
                          <dd className="truncate">
                            {[item.cidade, item.uf].filter(Boolean).join(" / ") ||
                              item.endereco}
                          </dd>
                        </div>
                      )}
                      {!item.telefone &&
                        !item.email &&
                        !item.cidade &&
                        !item.uf &&
                        !item.endereco && (
                          <div className="text-slate-500">
                            Sem dados adicionais de contato
                          </div>
                        )}
                    </dl>
                  </article>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[.12em] text-muted-foreground">
                    <th className="px-4 py-3 font-semibold">Nome</th>
                    <th className="px-4 py-3 font-semibold">E-mail</th>
                    <th className="px-4 py-3 font-semibold">Telefone</th>
                    <th className="px-4 py-3 font-semibold">Endereço</th>
                    <th className="px-4 py-3 font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleContacts.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border/50 last:border-0 hover:bg-secondary/20"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground dark:text-white">
                          {item.nome}
                        </p>
                        <p className="text-[11px] text-muted-foreground dark:text-slate-400">
                          {item.empresa || item.razao_social || "Contato profissional"}
                        </p>
                        {(item.categoria || item.empresa) && (
                          <span className="mt-2 inline-flex rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                            {(item.categoria || item.empresa)?.toLocaleUpperCase("pt-BR")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground dark:text-slate-300">
                        {item.email || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground dark:text-slate-300">
                        {item.telefone || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground dark:text-slate-300">
                        <p>{[item.cidade, item.uf].filter(Boolean).join(" / ") || "—"}</p>
                        {item.endereco && (
                          <p className="mt-1 max-w-[260px] truncate text-[11px]">
                            {item.endereco}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => editContact(item)}
                            aria-label={`Editar contato ${item.nome}`}
                            className="h-8 w-8 shrink-0 text-muted-foreground dark:text-slate-400 hover:text-sky-200"
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => void removeContact(item.id)}
                            aria-label={`Remover contato ${item.nome}`}
                            title="Remover contato"
                            className="h-8 w-8 shrink-0 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <EstadoVazio
            label={
              contactSearch
                ? "Nenhum contato encontrado"
                : "Nenhum contato cadastrado"
            }
          />
        )}
      </section>
      <Dialog
        open={Boolean(selectedContact)}
        onOpenChange={(open) => {
          if (!open) setSelectedContact(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-border dark:border-white/10 bg-card dark:bg-background text-foreground dark:text-slate-100 sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-4 pr-6">
              <div className="min-w-0 text-left">
                <DialogTitle className="truncate text-lg text-foreground dark:text-white">
                  {selectedContact?.nome}
                </DialogTitle>
                <DialogDescription className="truncate text-muted-foreground dark:text-slate-400">
                  {selectedContact?.empresa ||
                    selectedContact?.razao_social ||
                    "Contato profissional"}
                </DialogDescription>
                {(selectedContact?.categoria || selectedContact?.empresa) && (
                  <span className="mt-2 inline-flex rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-0.5 text-[11px] text-sky-300">
                    {(selectedContact.categoria || selectedContact.empresa)?.toLocaleUpperCase("pt-BR")}
                  </span>
                )}
              </div>
            </div>
          </DialogHeader>
          <dl className="grid gap-2 sm:grid-cols-2">
            {selectedContact?.telefone && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="flex items-center gap-2 text-xs text-slate-500">
                  <Phone size={14} />
                  Telefone
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-foreground dark:text-slate-100">
                  {selectedContact.telefone}
                </dd>
              </div>
            )}
            {selectedContact?.email && (
              <div className="min-w-0 rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="flex items-center gap-2 text-xs text-slate-500">
                  <Mail size={14} />
                  E-mail
                </dt>
                <dd className="mt-1.5 break-words text-sm font-medium text-foreground dark:text-slate-100">
                  {selectedContact.email}
                </dd>
              </div>
            )}
            {selectedContact?.empresa && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="flex items-center gap-2 text-xs text-slate-500">
                  <Briefcase size={14} />
                  Empresa
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-foreground dark:text-slate-100">
                  {selectedContact.empresa}
                </dd>
              </div>
            )}
            {selectedContact?.razao_social && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="text-xs text-slate-500">Razão social</dt>
                <dd className="mt-1.5 break-words text-sm font-medium text-foreground dark:text-slate-100">
                  {selectedContact.razao_social}
                </dd>
              </div>
            )}
            {selectedContact?.cnpj && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="text-xs text-slate-500">CNPJ</dt>
                <dd className="mt-1.5 text-sm font-medium text-foreground dark:text-slate-100">
                  {selectedContact.cnpj}
                </dd>
              </div>
            )}
            {selectedContact?.nome_contato_responsavel && <div className="rounded-lg border border-border p-3"><dt className="text-xs text-slate-500">Responsável</dt><dd className="mt-1.5 break-words text-sm font-medium">{selectedContact.nome_contato_responsavel}</dd></div>}
            {selectedContact?.cargo && <div className="rounded-lg border border-border p-3"><dt className="text-xs text-slate-500">Cargo</dt><dd className="mt-1.5 break-words text-sm font-medium">{selectedContact.cargo}</dd></div>}
            {(selectedContact?.categoria_tipo === "HANGAR" || selectedContact?.categoria?.toUpperCase() === "HANGAR") && (
              <>
                {selectedContact.codigo_icao && <div className="rounded-lg border border-border p-3"><dt className="text-xs text-slate-500">Aeroporto (ICAO)</dt><dd className="mt-1.5 text-sm font-medium">{selectedContact.codigo_icao}</dd></div>}
                <div className="rounded-lg border border-border p-3 sm:col-span-2">
                  <dt className="text-xs text-slate-500">Serviços do hangar</dt>
                  <dd className="mt-2 grid gap-2 sm:grid-cols-2">
                    <span className="rounded-md bg-white/[.04] p-2 text-sm">Atendimento de pista: {selectedContact.atendimento_pista === "SIM" ? "Sim" : selectedContact.atendimento_pista === "NAO" ? "Não" : "Não informado"}</span>
                    <span className="rounded-md bg-white/[.04] p-2 text-sm">GPU: {selectedContact.gpu === "SIM" ? selectedContact.valor_gpu === "GRATUITO" ? "Disponível · gratuito" : selectedContact.valor_gpu ? `Disponível · R$ ${selectedContact.valor_gpu}` : "Disponível · valor não informado" : selectedContact.gpu === "NAO" ? "Não disponível" : "Não informado"}</span>
                    <span className="rounded-md bg-white/[.04] p-2 text-sm">Transfer: {selectedContact.transfer === "SIM" ? selectedContact.valor_transfer === "GRATUITO" ? "Disponível · gratuito" : selectedContact.valor_transfer ? `Disponível · R$ ${selectedContact.valor_transfer}` : "Disponível · valor não informado" : selectedContact.transfer === "NAO" ? "Não disponível" : "Não informado"}</span>
                    <span className="rounded-md bg-white/[.04] p-2 text-sm">Ar condicionado: {selectedContact.ar_condicionado ? selectedContact.ar_condicionado === "SIM" ? "Disponível · valor não informado" : `Disponível · R$ ${selectedContact.ar_condicionado}` : "Não informado"}</span>
                    <span className="rounded-md bg-white/[.04] p-2 text-sm">Pernoite: {selectedContact.pernoite ? selectedContact.pernoite === "SIM" ? "Disponível · valor não informado" : `Disponível · R$ ${selectedContact.pernoite}` : "Não informado"}</span>
                  </dd>
                </div>
              </>
            )}
            {(selectedContact?.cidade ||
              selectedContact?.uf ||
              selectedContact?.endereco) && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3">
                <dt className="flex items-center gap-2 text-xs text-slate-500">
                  <MapPin size={14} />
                  Localização
                </dt>
                <dd className="mt-1.5 break-words text-sm font-medium text-foreground dark:text-slate-100">
                  {[selectedContact.cidade, selectedContact.uf]
                    .filter(Boolean)
                    .join(" / ") || selectedContact.endereco}
                </dd>
              </div>
            )}
            {selectedContact?.endereco && <div className="rounded-lg border border-border p-3 sm:col-span-2"><dt className="text-xs text-slate-500">Endereço</dt><dd className="mt-1.5 break-words text-sm font-medium">{selectedContact.endereco}</dd></div>}
            {selectedContact?.observacoes && (
              <div className="rounded-lg border border-border dark:border-white/5 p-3 sm:col-span-2">
                <dt className="text-xs text-slate-500">Observações</dt>
                <dd className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground dark:text-slate-100">
                  {selectedContact.observacoes}
                </dd>
              </div>
            )}
          </dl>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedContact(null)}
            >
              Fechar
            </Button>
            {selectedContact && (
              <Button
                type="button"
                onClick={() => {
                  const contact = selectedContact;
                  setSelectedContact(null);
                  if (contact.categoria_tipo === "HANGAR" || contact.categoria?.toUpperCase() === "HANGAR") {
                    setHangarError(null);
                    setHangarEditor(contact);
                  } else {
                    editContact(contact);
                  }
                }}
              >
                <Pencil size={14} className="mr-2" />
                Editar contato
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  const clientListContent = (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-card px-4 py-[9px] text-[7px] shadow-[0_18px_55px_rgba(0,0,0,.18)] md:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-start">
          <div />
          <Button
            type="button"
            onClick={() => {
              emptyClientForm();
              setAbaNovoCotista("dados");
              setShowNewCotista(true);
            }}
            className="h-9 gap-2 text-xs"
          >
            <Plus size={14} /> Novo cotista
          </Button>
        </div>
      </section>
      {showNewCotista && (
        <section className={`${card} p-5 md:p-6`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-primary">
                Novo cadastro
              </p>
              <h3 className="mt-1 text-lg font-extrabold">
                Criar cliente cotista
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Após criar, o perfil completo permitirá anexar documentos por
                categoria.
              </p>
            </div>
            <Building2 className="text-primary" size={22} />
          </div>
          <nav
            className="mt-5 flex gap-1 overflow-x-auto border-b border-border dark:border-white/[.07]"
            aria-label="Seções do cadastro de cotista"
          >
            {abasNovoCotista.map(({ id, label, icon: Icone }) => (
              <button
                key={id}
                type="button"
                onClick={() => setAbaNovoCotista(id)}
                aria-pressed={abaNovoCotista === id}
                className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 pb-3 text-xs font-bold ${abaNovoCotista === id ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-foreground"}`}
              >
                <Icone size={14} />
                {label}
              </button>
            ))}
          </nav>
          {abaNovoCotista === "dados" && (
            <>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {input("razao_social", "Razão social", true)}
                {input("codigo_cliente", "Código do cliente")}
                {input("cnpj", "CNPJ")}
                {input("inscricao_estadual", "Inscrição estadual")}
                {input("proprietario", "Responsável / proprietário")}
                {clientForm.holding
                  ? input("conta_bancaria", "Conta bancária")
                  : null}
              </div>
          {!clientForm.holding && (
            <div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-400/[.04] p-4">
              <div className="flex items-start gap-2">
                <Plane size={16} className="mt-0.5 shrink-0 text-cyan-300" />
                <div>
                  <p className="text-xs font-bold text-foreground dark:text-white">
                    Vincular aeronave
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground dark:text-slate-400">
                    Opcional. O vínculo será salvo em{" "}
                    <code>cotista_aeronave</code> junto com o percentual.
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px]">
                <Select
                  value={newCotistaAircraftId || "__NONE__"}
                  onValueChange={(nextValue) =>
                    setNewCotistaAircraftId(nextValue === "__NONE__" ? "" : nextValue)
                  }
                >
                  <SelectTrigger
                    aria-label="Vincular aeronave ao cotista"
                    className={`${field} w-full text-sm`}
                  >
                    <SelectValue placeholder="Não vincular agora" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__NONE__">Não vincular agora</SelectItem>
                    {aircraft
                      .filter((item) => Boolean(item.id))
                      .map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                          {item.matricula_registro || "Aeronave"} ·{" "}
                          {[item.fabricante, item.modelo].filter(Boolean).join(" ")}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={newCotistaAircraftPercent}
                  onChange={(e) => setNewCotistaAircraftPercent(e.target.value)}
                  placeholder="Percentual (%)"
                  disabled={!newCotistaAircraftId}
                  className={field}
                />
              </div>
            </div>
          )}
          <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={Boolean(clientForm.holding)}
              onChange={(e) =>
                setClientForm({ ...clientForm, holding: e.target.checked })
              }
              className="h-4 w-4 accent-primary"
            />{" "}
            Este cadastro é uma holding
          </label>
          {clientForm.holding && (
            <div className="mt-3 grid gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3 sm:grid-cols-2">
              <p className="text-xs font-bold sm:col-span-2">
                Primeiro sócio da holding
              </p>
              <Input
                placeholder="Nome completo"
                value={holdingSocioForm.nome}
                onChange={(e) =>
                  setHoldingSocioForm({
                    ...holdingSocioForm,
                    nome: e.target.value,
                  })
                }
                className={field}
              />
              <Input
                placeholder="CPF"
                value={holdingSocioForm.cpf}
                onChange={(e) =>
                  setHoldingSocioForm({
                    ...holdingSocioForm,
                    cpf: e.target.value,
                  })
                }
                className={field}
              />
              <Input
                placeholder="E-mail"
                value={holdingSocioForm.email_principal}
                onChange={(e) =>
                  setHoldingSocioForm({
                    ...holdingSocioForm,
                    email_principal: e.target.value,
                  })
                }
                className={field}
              />
              <Input
                placeholder="Telefone"
                value={holdingSocioForm.telefone}
                onChange={(e) =>
                  setHoldingSocioForm({
                    ...holdingSocioForm,
                    telefone: e.target.value,
                  })
                }
                className={field}
              />
            </div>
          )}
            </>
          )}
          {abaNovoCotista === "endereco" && (
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {input("endereco", "Endereço", true)}
              {input("cidade", "Cidade")}
              {input("uf", "UF")}
            </div>
          )}
          {abaNovoCotista === "contato" && (
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {input("email_principal", "E-mail principal")}
              {input("emails", "E-mails adicionais, separados por vírgula")}
              {input("contato_financeiro", "Contato financeiro")}
              {input("telefone_financeiro", "Telefone financeiro")}
              {input("telefone_cliente", "Telefone principal")}
            </div>
          )}
          {abaNovoCotista === "documentos" && (
            <div className="mt-5 grid place-items-center rounded-xl border border-dashed border-border p-8 text-center">
              <Folder className="text-primary" size={22} />
              <p className="mt-3 text-xs font-bold text-foreground">
                Pasta de documentos liberada após criar o cotista
              </p>
              <p className="mt-1 max-w-md text-[11px] text-muted-foreground">
                Os arquivos são vinculados ao cadastro salvo. Depois de criar, abra o perfil e use a aba Documentos.
              </p>
            </div>
          )}
          {abaNovoCotista === "outros" && (
            <Textarea
              value={String(clientForm.observacoes ?? "")}
              onChange={(e) =>
                setClientForm({ ...clientForm, observacoes: e.target.value })
              }
              placeholder="Observações e informações complementares"
              className="mt-5 min-h-24 bg-background/70 text-sm"
            />
          )}
          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              onClick={() => void addClient()}
              className="h-9 gap-2 text-xs"
            >
              <Plus size={14} /> Criar cliente
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNewCotista(false)}
              className="h-9 gap-2 text-xs"
            >
              <X size={14} /> Cancelar
            </Button>
          </div>
        </section>
      )}
      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-col gap-3 border-b border-border dark:border-white/[.07] p-4 md:flex-row md:items-center md:justify-between md:px-5">
          <div>
            <p className="text-xs font-bold text-foreground dark:text-white">
              {clientStatus === "todos"
                ? "Todos os cotistas"
                : clientStatus === "ativos" ? "Cotistas ativos" : "Cotistas inativos"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {visibleClients.length} resultado(s) · abra um card para ver o
              perfil inteiro
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-3 text-slate-500"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente"
                className="h-9 w-full bg-white/[.04] pl-9 text-xs sm:w-[190px]"
              />
            </div>
            <div className="flex rounded-lg border border-border dark:border-white/10 bg-white/[.03] p-1">
              <button
                type="button"
                onClick={() => setClientStatus("todos")}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold ${clientStatus === "todos" ? "bg-primary/15 text-primary" : "text-slate-500"}`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setClientStatus("ativos")}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold ${clientStatus === "ativos" ? "bg-emerald-400/15 text-emerald-300" : "text-slate-500"}`}
              >
                Ativos
              </button>
              <button
                type="button"
                onClick={() => setClientStatus("inativos")}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold ${clientStatus === "inativos" ? "bg-amber-400/15 text-amber-300" : "text-slate-500"}`}
              >
                Inativos
              </button>
            </div>
            {viewToggle(clientView, setClientView, "os clientes")}
          </div>
        </div>
        {visibleClients.length ? (
          <div
            className={
              clientView === "grade"
                ? "grid gap-3 p-4 md:grid-cols-2 md:p-5"
                : "space-y-2 p-4 md:p-5"
            }
          >
            {visibleClients.map((item) => {
              const itemLinks = links.filter(
                (link) => link.cliente_id === item.id,
              );
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => openClient(item.id)}
                  className={`group w-full rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-card text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_14px_35px_rgba(0,0,0,.2)] ${clientView === "lista" ? "flex flex-wrap items-center gap-4 p-4" : "flex min-h-[220px] flex-col justify-between p-4 md:p-5"}`}
                >
                  <span className="flex min-w-0 items-start gap-3">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-cyan-400 to-blue-500 text-base font-black text-white shadow-lg shadow-cyan-500/10">
                      <img
                        src={item.url_logo || "/icon.png"}
                        alt={`Logo de ${item.razao_social || "cotista"}`}
                        className="h-full w-full bg-white object-contain"
                        onError={(event) => {
                          event.currentTarget.src = "/icon.png";
                        }}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold text-foreground dark:text-white md:text-[15px]">
                        {item.razao_social || "Cliente sem razão social"}
                      </span>
                      <span className="mt-1 block text-[11px] font-mono text-slate-500">
                        {item.cnpj || "CNPJ não informado"}
                      </span>
                      <span className="mt-2 inline-flex rounded-md bg-primary/10 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                        {item.codigo_cliente ||
                          (item.holding ? "Holding" : "Cotista")}
                      </span>
                    </span>
                  </span>
                  <span
                    className={
                      clientView === "lista"
                        ? "ml-auto flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground dark:text-slate-400"
                        : "mt-4 block border-t border-border dark:border-white/[.08] pt-4"
                    }
                  >
                    {item.telefone_cliente && (
                      <span className="mr-3 inline-flex items-center gap-1.5">
                        <Phone size={12} className="text-primary" />{" "}
                        {item.telefone_cliente}
                      </span>
                    )}
                    {item.cidade && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={12} className="text-primary" />{" "}
                        {item.cidade}
                        {item.uf ? `, ${item.uf}` : ""}
                      </span>
                    )}
                    <span className="mt-3 block">
                      <span className="mb-2 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-500">
                        <Plane size={12} className="text-cyan-300" /> Aeronaves
                      </span>
                      {itemLinks.length ? (
                        <span className="flex flex-wrap gap-1.5">
                          {itemLinks.slice(0, 4).map((link) => (
                            <span
                              key={link.id}
                              className="rounded-md bg-white/[.06] px-2 py-1 text-[11px] text-muted-foreground dark:text-slate-300"
                            >
                              {link.matricula_registro || "Aeronave"}{" "}
                              {link.percentual_sociedade
                                ? `(${link.percentual_sociedade}%)`
                                : ""}
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-600">
                          Nenhuma aeronave vinculada
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <EstadoVazio
            label={clientStatus === "todos" ? "Nenhum cotista encontrado" : `Nenhum cotista ${clientStatus === "ativos" ? "ativo" : "inativo"}`}
          />
        )}
      </section>
    </div>
  );

  const profileContent = selected && (
    <div className="space-y-4">
      <Button
        type="button"
        variant="ghost"
        onClick={closeClient}
        className="h-9 gap-2 px-1 text-xs text-muted-foreground dark:text-slate-400 hover:text-foreground dark:hover:text-white"
      >
        <ChevronLeft size={16} /> Voltar para clientes
      </Button>
      <section
        className="overflow-hidden rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-card shadow-[0_20px_60px_rgba(0,0,0,.2)]"
        style={{
          borderColor: "var(--light-line, rgba(255, 255, 255, 0.02))",
          backgroundColor: "var(--light-surface, rgba(6, 14, 25, 1))",
        }}
      >
        <div
          className="relative overflow-hidden bg-card dark:bg-gradient-to-br dark:from-secondary dark:via-card dark:to-card p-5 md:p-8"
          style={{ backgroundColor: "var(--light-surface, rgba(1, 5, 17, 1))" }}
        >
          <div className="absolute -right-16 -top-20 h-60 w-60 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/30 bg-primary/10 text-2xl font-black text-primary shadow-[0_0_0_6px_rgba(47,185,167,.06)]">
                <img
                  src={selected.url_logo || "/icon.png"}
                  alt={`Logo de ${selected.razao_social || "cotista"}`}
                  className="h-full w-full bg-white object-contain"
                  onError={(event) => {
                    event.currentTarget.src = "/icon.png";
                  }}
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-extrabold tracking-[-.04em] text-foreground dark:text-white md:text-3xl">
                    {selected.razao_social}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${selected.status === "inativo" ? "bg-amber-400/15 text-amber-300" : "bg-emerald-400/15 text-emerald-300"}`}
                  >
                    {selected.status === "inativo" ? "Inativo" : "Ativo"}
                  </span>
                  {selected.holding ? (
                    <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                      Holding
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-muted-foreground dark:text-slate-400">
                  {selected.cnpj || "CNPJ não informado"}
                  {selected.codigo_cliente
                    ? ` · Código ${selected.codigo_cliente}`
                    : ""}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Perfil completo do cliente cotista
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setProfileTab("dados");
                  setEditingClient(true);
                }}
                className="h-9 gap-2 text-xs"
              >
                <Pencil size={13} /> Editar perfil
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void toggleClientStatus()}
                className="h-9 gap-2 text-xs"
              >
                {selected.status === "inativo" ? (
                  <CheckCircle2 size={13} />
                ) : (
                  <ShieldCheck size={13} />
                )}
                {selected.status === "inativo" ? "Reativar" : "Tornar inativo"}
              </Button>
            </div>
          </div>
          <div className="relative mt-7 grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-border dark:border-white/[.08] bg-black/15 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Sócios
              </p>
              <p className="mt-1 text-lg font-extrabold text-foreground dark:text-white">
                {selectedClientSocios.length}
              </p>
            </div>
            <div className="rounded-xl border border-border dark:border-white/[.08] bg-black/15 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Aeronaves
              </p>
              <p className="mt-1 text-lg font-extrabold text-foreground dark:text-white">
                {links.filter((x) => x.cliente_id === selectedClient).length}
              </p>
            </div>
            <div className="rounded-xl border border-border dark:border-white/[.08] bg-black/15 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Documentos
              </p>
              <p className="mt-1 text-lg font-extrabold text-foreground dark:text-white">
                {
                  documents.filter((x) => x.cliente_id === selectedClient)
                    .length
                }
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 border-t border-border dark:border-white/[.08] bg-card dark:bg-card px-4 pt-3 md:px-7">
          <button
            type="button"
            onClick={() => setProfileTab("visao-geral")}
            className={`border-b-2 px-3 pb-3 text-[11px] font-bold ${profileTab === "visao-geral" ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-muted-foreground dark:hover:text-slate-300"}`}
          >
            Visão geral
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileTab("dados");
              setEditingClient(false);
            }}
            className={`border-b-2 px-3 pb-3 text-[11px] font-bold ${profileTab === "dados" ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-muted-foreground dark:hover:text-slate-300"}`}
          >
            Dados cadastrais
          </button>
          <button
            type="button"
            onClick={() => setProfileTab("documentos")}
            className={`border-b-2 px-3 pb-3 text-[11px] font-bold ${profileTab === "documentos" ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-muted-foreground dark:hover:text-slate-300"}`}
          >
            Documentos
          </button>
          {selectedClientSocios.map((socio) => (
            <button
              type="button"
              key={socio.id}
              onClick={() => {
                setSelectedSocio(socio.id);
                setProfileTab("socio");
              }}
              className={`border-b-2 px-3 pb-3 text-[11px] font-bold ${profileTab === "socio" && selectedSocio === socio.id ? "border-violet-300 text-violet-300" : "border-transparent text-slate-500 hover:text-muted-foreground dark:hover:text-slate-300"}`}
            >
              <UserRound size={12} className="mr-1 inline" />{" "}
              {socio.nome || "Sócio"}
            </button>
          ))}
        </div>
        <div className="p-5 md:p-8">
          {profileTab === "visao-geral" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {profileField(
                "Razão social",
                selected.razao_social,
                <Building2 size={13} />,
              )}
              {profileField("CNPJ", selected.cnpj, <FileText size={13} />)}
              {profileField(
                "Código do cliente",
                selected.codigo_cliente,
                <Clipboard size={13} />,
              )}
              {profileField(
                "Inscrição estadual",
                selected.inscricao_estadual,
                <FileText size={13} />,
              )}
              {selected.holding
                ? profileField(
                    "Conta bancária",
                    selected.conta_bancaria,
                    <Building2 size={13} />,
                  )
                : null}
              {profileEmails(selected)}
              {profileField(
                "Telefone principal",
                selected.telefone_cliente,
                <Phone size={13} />,
              )}
              {profileField(
                "Telefone financeiro",
                selected.telefone_financeiro,
                <Phone size={13} />,
              )}
              {profileField(
                "Telefone alternativo",
                selected.telefone_outro,
                <Phone size={13} />,
              )}
              {profileField(
                "Contato financeiro",
                selected.contato_financeiro,
                <UserRound size={13} />,
              )}
              {profileField(
                "Endereço",
                [selected.endereco, selected.cidade, selected.uf]
                  .filter(Boolean)
                  .join(" · "),
                <MapPin size={13} />,
              )}
              {profileField(
                "Responsável",
                selected.proprietario,
                <UserRound size={13} />,
              )}
              <div className="sm:col-span-2 lg:col-span-3">
                {profileField(
                  "Observações",
                  selected.observacoes,
                  <FileText size={13} />,
                )}
              </div>
            </div>
          )}
          {profileTab === "dados" && (
            <div className="space-y-4">
              {!editingClient ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {profileField(
                    "Razão social",
                    selected.razao_social,
                    <Building2 size={13} />,
                  )}
                  {profileField(
                    "Código do cliente",
                    selected.codigo_cliente,
                    <Clipboard size={13} />,
                  )}
                  {profileField("CNPJ", selected.cnpj, <FileText size={13} />)}
                  {profileField(
                    "Inscrição estadual",
                    selected.inscricao_estadual,
                    <FileText size={13} />,
                  )}
                  {selected.holding
                    ? profileField(
                        "Conta bancária",
                        selected.conta_bancaria,
                        <Building2 size={13} />,
                      )
                    : null}
                  {profileField(
                    "Responsável / proprietário",
                    selected.proprietario,
                    <UserRound size={13} />,
                  )}
                  {profileField(
                    "Telefone principal",
                    selected.telefone_cliente,
                    <Phone size={13} />,
                  )}
                  {profileField(
                    "Telefone financeiro",
                    selected.telefone_financeiro,
                    <Phone size={13} />,
                  )}
                  {profileField(
                    "Telefone alternativo",
                    selected.telefone_outro,
                    <Phone size={13} />,
                  )}
                  {profileField(
                    "Contato financeiro",
                    selected.contato_financeiro,
                    <UserRound size={13} />,
                  )}
                  {profileField(
                    "Endereço",
                    [selected.endereco, selected.cidade, selected.uf]
                      .filter(Boolean)
                      .join(" · "),
                    <MapPin size={13} />,
                  )}
                  {profileField(
                    "Observações",
                    selected.observacoes,
                    <FileText size={13} />,
                  )}
                  {profileEmails(selected)}
                </div>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {input("razao_social", "Razão social", true)}
                    {input("codigo_cliente", "Código do cliente")}
                    {input("cnpj", "CNPJ")}
                    {input("inscricao_estadual", "Inscrição estadual")}
                    {input("proprietario", "Responsável / proprietário")}
                    {selected.holding
                      ? input("conta_bancaria", "Conta bancária")
                      : null}
                    {input("contato_financeiro", "Contato financeiro")}
                    {input("telefone_financeiro", "Telefone financeiro")}
                    {input("telefone_cliente", "Telefone principal")}
                    {input("telefone_outro", "Telefone alternativo")}
                    {input("email_principal", "E-mail principal")}
                    {input(
                      "emails",
                      "E-mails adicionais, separados por vírgula",
                      true,
                    )}
                    {input("endereco", "Endereço", true)}
                    {input("cidade", "Cidade")}
                    {input("uf", "UF")}
                  </div>
                  <Textarea
                    value={String(clientForm.observacoes ?? "")}
                    onChange={(e) =>
                      setClientForm({
                        ...clientForm,
                        observacoes: e.target.value,
                      })
                    }
                    placeholder="Observações e informações complementares"
                    className="min-h-24 bg-background/70 text-sm"
                  />
                </>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {!editingClient ? (
                  <Button
                    type="button"
                    onClick={() => setEditingClient(true)}
                    className="h-9 gap-2 text-xs"
                  >
                    <Pencil size={14} /> Editar dados cadastrais
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={() => void saveClient()}
                      className="h-9 gap-2 text-xs"
                    >
                      <CheckCircle2 size={14} /> Salvar alterações
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingClient(false)}
                      className="h-9 text-xs"
                    >
                      Cancelar
                    </Button>
                  </>
                )}
              </div>
              {selectedClient && (
                <AreaAnexo>
                  <AnexoCliente
                    key={`logo-${selectedClient}`}
                    clienteId={selectedClient}
                    holding={Boolean(selected?.holding)}
                    tipo="logo"
                    aoConcluir={refresh}
                  />
                </AreaAnexo>
              )}
            </div>
          )}
          {profileTab === "documentos" && (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-foreground dark:text-white">
                      Documentos do cliente
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Cada arquivo é salvo na pasta da categoria selecionada.
                    </p>
                  </div>
                </div>
                {somenteCotistas && selectedClient ? (
                  <div className="mt-4">
                    <DocumentosCotista
                      key={`documentos-${selectedClient}`}
                      clienteId={selectedClient}
                      documentos={clientDocuments}
                      aoAtualizar={refresh}
                      aoSucesso={(mensagem) => {
                        setError(null);
                        setOk(mensagem);
                      }}
                      aoErro={(mensagem) => {
                        setOk(null);
                        setError(mensagem);
                      }}
                    />
                  </div>
                ) : (
                  <>
                    {selectedClient && (
                      <AreaAnexo>
                        <AnexoCliente
                          key={`documentos-${selectedClient}`}
                          clienteId={selectedClient}
                          tipo="documento"
                          aoConcluir={refresh}
                        />
                      </AreaAnexo>
                    )}
                    {clientDocuments.length ? (
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {clientDocuments.map((doc) => (
                          <LinhaDocumento
                            key={doc.id}
                            nome={doc.nome_arquivo}
                            categoria={doc.categoria}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 text-xs text-slate-500">
                        Nenhum documento do cliente enviado.
                      </p>
                    )}
                  </>
                )}
              </div>
              <div className="border-t border-border dark:border-white/[.07] pt-6">
                <p className="text-sm font-bold text-foreground dark:text-white">
                  Aeronaves vinculadas
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Select
                    value={aircraftId || "__NONE__"}
                    onValueChange={(nextValue) =>
                      setAircraftId(nextValue === "__NONE__" ? "" : nextValue)
                    }
                  >
                    <SelectTrigger
                      aria-label="Selecionar aeronave"
                      className={`${field} w-full flex-[1_1_14rem] text-sm`}
                    >
                      <SelectValue placeholder="Selecionar aeronave" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__NONE__">Selecionar aeronave</SelectItem>
                      {aircraft
                        .filter((item) => Boolean(item.id))
                        .map((item) => (
                          <SelectItem key={item.id} value={String(item.id)}>
                            {item.matricula_registro} · {item.fabricante}{" "}
                            {item.modelo}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={aircraftPercent}
                    onChange={(e) => setAircraftPercent(e.target.value)}
                    type="number"
                    min="0"
                    max="100"
                    placeholder="%"
                    aria-label="Percentual de sociedade"
                    className="h-10 w-24"
                  />
                  <Button
                    type="button"
                    onClick={() => void linkAircraft()}
                    className="h-10 text-xs"
                  >
                    Vincular
                  </Button>
                </div>
                <div className="mt-3 space-y-1">
                  {links
                    .filter((item) => item.cliente_id === selectedClient)
                    .map((item) => (
                      <p key={item.id} className="text-[11px] text-slate-500">
                        {item.matricula_registro || "Aeronave"} ·{" "}
                        {item.fabricante} {item.modelo} ·{" "}
                        {item.percentual_sociedade}%
                      </p>
                    ))}
                </div>
              </div>
            </div>
          )}
          {profileTab === "socio" && currentSocio && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-border dark:border-white/[.07] pb-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-400/10 text-lg font-bold text-violet-300">
                  {(currentSocio.nome || "?").charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="text-lg font-extrabold text-foreground dark:text-white">
                    Perfil de {currentSocio.nome}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sócio da holding · dados e documentos individuais
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${currentSocioInactive ? "bg-amber-400/15 text-amber-300" : "bg-emerald-400/15 text-emerald-300"}`}
                >
                  {currentSocioInactive ? "Inativo" : "Ativo"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {profileField(
                  "Nome completo",
                  currentSocio.nome,
                  <UserRound size={13} />,
                )}
                {profileField("CPF", currentSocio.cpf, <FileText size={13} />)}
                {profileField(
                  "Telefone",
                  currentSocio.telefone,
                  <Phone size={13} />,
                )}
                {profileField(
                  "Contato financeiro",
                  currentSocio.contato_financeiro,
                  <UserRound size={13} />,
                )}
                {profileField(
                  "Telefone financeiro",
                  currentSocio.telefone_financeiro,
                  <Phone size={13} />,
                )}
                {profileField(
                  "Endereço",
                  [currentSocio.endereco, currentSocio.cidade, currentSocio.uf]
                    .filter(Boolean)
                    .join(" · "),
                  <MapPin size={13} />,
                )}
                {profileEmails(currentSocio, true)}
              </div>
              {editingSocio && (
                <div className="space-y-3 rounded-xl border border-violet-300/15 bg-violet-300/[.03] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[.12em] text-violet-200">
                    Editar cadastro do sócio
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {socioInput("nome", "Nome completo")}
                    {socioInput("cpf", "CPF")}
                    {socioInput("email_principal", "E-mail principal")}
                    {socioInput(
                      "emails",
                      "E-mails adicionais, separados por vírgula",
                    )}
                    {socioInput("contato_financeiro", "Contato financeiro")}
                    {socioInput("telefone_financeiro", "Telefone financeiro")}
                    {socioInput("telefone", "Telefone")}
                    {socioInput("endereco", "Endereço")}
                    {socioInput("cidade", "Cidade")}
                    {socioInput("uf", "UF")}
                  </div>
                  <Textarea
                    value={String(socioForm.observacoes ?? "")}
                    onChange={(e) =>
                      setSocioForm({
                        ...socioForm,
                        observacoes: e.target.value,
                      })
                    }
                    placeholder="Observações do sócio"
                    className="min-h-20 bg-background/70 text-sm"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {!editingSocio ? (
                  <Button
                    type="button"
                    onClick={() => setEditingSocio(true)}
                    className="h-9 gap-2 text-xs"
                  >
                    <Pencil size={14} /> Editar cadastro do sócio
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={() => void saveSocio()}
                      className="h-9 gap-2 text-xs"
                    >
                      <CheckCircle2 size={14} /> Salvar perfil do sócio
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingSocio(false)}
                      className="h-9 text-xs"
                    >
                      Cancelar
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void toggleSocioStatus()}
                  className="h-9 gap-2 text-xs"
                >
                  {currentSocioInactive ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <ShieldCheck size={13} />
                  )}
                  {currentSocioInactive ? "Reativar" : "Tornar inativo"}
                </Button>
              </div>
              {currentSocio && (
                <AreaAnexo>
                  <AnexoSocio
                    key={currentSocio.id}
                    socioId={currentSocio.id}
                    aoConcluir={refresh}
                  />
                </AreaAnexo>
              )}
              {socioDocuments.filter((doc) => doc.socio_id === currentSocio.id)
                .length ? (
                <div>
                  <p className="text-sm font-bold text-foreground dark:text-white">
                    Documentos deste sócio
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {socioDocuments
                      .filter((doc) => doc.socio_id === currentSocio.id)
                      .map((doc) => (
                        <LinhaDocumento
                          key={doc.id}
                          nome={doc.nome_arquivo}
                          categoria={doc.categoria}
                          socio
                        />
                      ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Nenhum documento deste sócio foi enviado.
                </p>
              )}
            </div>
          )}
          {profileTab === "socio" && !currentSocio && (
            <div className="rounded-xl border border-dashed border-border dark:border-white/10 p-8 text-center text-xs text-slate-500">
              Selecione a tab de um sócio para abrir o perfil individual.
            </div>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <Shell
      title={somenteCotistas ? "COTISTAS" : "CONTATOS"}
      detail={
        somenteCotistas
          ? "Cadastros dos cotistas, perfis e criação de cotistas."
          : "Contatos, fornecedores de combustível, hangares e hotéis."
      }
      action={
        aoVoltar && (
          <Button
            type="button"
            variant="outline"
            onClick={aoVoltar}
            className="h-9 gap-1.5 text-[11px]"
          >
            <ChevronLeft size={13} /> Voltar
          </Button>
        )
      }
    >
      <Feedback error={error} ok={ok} />
      {!somenteCotistas && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-gradient-to-r dark:from-secondary dark:to-card p-2">
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant={tab === "contatos" ? "default" : "ghost"} onClick={() => { closeClient(); setTab("contatos"); }} className="gap-2 text-xs">
            <UserRound size={14} /> CONTATOS
          </Button>
          <Button type="button" variant={tab === "abastecimentos" ? "default" : "ghost"} onClick={() => setTab("abastecimentos")} className="gap-2 text-xs">
            <Plane size={14} /> ABASTECIMENTOS
          </Button>
          <Button type="button" variant={tab === "hangar" ? "default" : "ghost"} onClick={() => setTab("hangar")} className="gap-2 text-xs">
            <Building2 size={14} /> HANGAR
          </Button>
          <Button type="button" variant={tab === "hoteis" ? "default" : "ghost"} onClick={() => setTab("hoteis")} className="gap-2 text-xs">
            <Building2 size={14} /> HOTEIS
          </Button>
        </div>
      </div>
      )}
      {tab === "contatos" && (somenteCotistas
        ? selected ? profileContent : clientListContent
        : contactsContent)}
      {tab === "abastecimentos" && (
        <section className="space-y-4">
          <header className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
            <div>
              <p className="mt-1 text-xs text-muted-foreground">
                {visibleFuelSuppliers.length} {visibleFuelSuppliers.length === 1 ? "fornecedor" : "fornecedores"}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-center lg:w-auto">
              <div className="relative w-full sm:w-60">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type="search"
                  value={fuelSearch}
                  onChange={(event) => setFuelSearch(event.target.value)}
                  placeholder="Buscar fornecedor..."
                  aria-label="Buscar fornecedores de combustível"
                  className="h-10 rounded-lg border-border bg-card pl-9 text-sm"
                />
              </div>
              {sortSelect(fuelSort, setFuelSort)}
              <Button type="button" onClick={() => openSupplierEditor()} className="h-10 gap-2 text-xs"><Plus size={14} /> Novo fornecedor</Button>
            </div>
            <div className="flex lg:justify-end">
              {viewToggle(fuelView, setFuelView, "dos fornecedores")}
            </div>
          </header>
          <Dialog open={supplierEditor !== false} onOpenChange={(open) => { if (!open && !supplierSaving) setSupplierEditor(false); }}>
            <DialogContent className="ac-dialog">
              <DialogHeader className="ac-dialog-header"><DialogTitle>{supplierEditor ? "Editar fornecedor" : "Novo fornecedor"}</DialogTitle><DialogDescription>Preencha os dados do fornecedor de combustível.</DialogDescription></DialogHeader>
              <form className="ac-dialog-form" onSubmit={(e) => { e.preventDefault(); void saveSupplier(); }} aria-busy={supplierSaving}>
                <div className="ac-form-body bg-card dark:bg-background">
                  <p className="ac-muted">Os campos com * são obrigatórios.</p>
                  {supplierError && <div role="alert" className="ac-notice ac-notice--error">{supplierError}</div>}
                  <div className="ac-form-grid ac-form-grid--2">
                    <Field className="gap-1.5">
                      <FieldLabel>Fornecedor *</FieldLabel>
                      <Input className={field} value={supplierForm.nome_fornecedor} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, nome_fornecedor: e.target.value }))} placeholder="Nome do fornecedor" />
                    </Field>
                    <Field className="gap-1.5">
                      <FieldLabel>Nome de contato</FieldLabel>
                      <Input className={field} value={supplierForm.pessoa_contato} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, pessoa_contato: e.target.value }))} placeholder="Nome do contato" />
                    </Field>
                  </div>
                  <div className="ac-form-grid ac-form-grid--3">
                    <Field className="gap-1.5">
                      <FieldLabel>Cidade *</FieldLabel>
                      <Input className={field} value={supplierForm.nome_cidade} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, nome_cidade: e.target.value }))} placeholder="Ex.: São Paulo" />
                    </Field>
                    <Field className="gap-1.5">
                      <FieldLabel>ICAO</FieldLabel>
                      <Input className={field} value={supplierForm.codigo_icao} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, codigo_icao: e.target.value.toUpperCase().slice(0, 4) }))} placeholder="Ex.: SBCY" />
                    </Field>
                    <CampoTelefone value={montarTelefone(supplierForm.telefone.ddd, supplierForm.telefone.numero)} disabled={supplierSaving} onChange={(telefone) => setSupplierForm((value) => ({ ...value, telefone: separarTelefone(telefone) }))} />
                  </div>
                  <div className="ac-form-grid ac-form-grid--2">
                    <Field className="gap-1.5">
                      <FieldLabel>Preço AVGAS</FieldLabel>
                      <Input className={field} inputMode="numeric" value={supplierForm.preco_avgas} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, preco_avgas: formatarDigitosMoeda(e.target.value.replace(/\D/g, "").slice(0, 12)) }))} placeholder="R$ 0,00" />
                    </Field>
                    <Field className="gap-1.5">
                      <FieldLabel>Preço JET</FieldLabel>
                      <Input className={field} inputMode="numeric" value={supplierForm.preco_jet} disabled={supplierSaving} onChange={(e) => setSupplierForm((value) => ({ ...value, preco_jet: formatarDigitosMoeda(e.target.value.replace(/\D/g, "").slice(0, 12)) }))} placeholder="R$ 0,00" />
                    </Field>
                  </div>
                </div>
                <DialogFooter className="ac-footer">
                  <Button type="button" variant="outline" disabled={supplierSaving} onClick={() => setSupplierEditor(false)} className="gap-2"><X size={16} aria-hidden="true" />Cancelar</Button>
                  <Button type="submit" disabled={supplierSaving} className="gap-2"><Save size={16} aria-hidden="true" />{supplierSaving ? "Salvando…" : "Salvar fornecedor"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          {fuelLoading ? (
            <div className="rounded-xl border border-border p-8 text-center text-sm text-muted-foreground">Carregando fornecedores...</div>
          ) : fuelSuppliers.length === 0 ? (
            <EstadoVazio label="Nenhum fornecedor cadastrado. Cadastre o primeiro fornecedor de combustível." />
          ) : visibleFuelSuppliers.length === 0 ? (
            <EstadoVazio label="Nenhum fornecedor encontrado" />
          ) : (
            fuelView === "grade" ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visibleFuelSuppliers.map((supplier) => (
                  <article key={supplier.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{supplier.nome_fornecedor}</h3><p className="mt-1 text-xs text-muted-foreground">{[supplier.nome_cidade, supplier.codigo_icao].filter(Boolean).join(" · ") || "Local não informado"}</p></div><div className="flex shrink-0 items-center gap-1"><Button type="button" variant="ghost" size="icon" onClick={() => openSupplierEditor(supplier)} aria-label={`Editar fornecedor ${supplier.nome_fornecedor}`} className="h-8 w-8"><Pencil size={14} /></Button><Button type="button" variant="ghost" size="icon" onClick={() => void removeSupplier(supplier.id)} aria-label={`Remover fornecedor ${supplier.nome_fornecedor}`} title="Remover fornecedor" className="h-8 w-8 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"><Trash2 size={14} /></Button></div></div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div><dt className="text-muted-foreground">Contato</dt><dd>{supplier.pessoa_contato || "—"}</dd></div>
                      <div><dt className="text-muted-foreground">Telefone</dt><dd>{supplier.telefone || "—"}</dd></div>
                      <div><dt className="text-muted-foreground">Avgas</dt><dd>{supplier.preco_avgas == null ? "—" : supplier.preco_avgas.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd></div>
                      <div><dt className="text-muted-foreground">Jet</dt><dd>{supplier.preco_jet == null ? "—" : supplier.preco_jet.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[860px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-[.12em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Fornecedor</th>
                      <th className="px-4 py-3 font-semibold">Contato</th>
                      <th className="px-4 py-3 font-semibold">Telefone</th>
                      <th className="px-4 py-3 font-semibold">Avgas</th>
                      <th className="px-4 py-3 font-semibold">Jet</th>
                      <th className="px-4 py-3 font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleFuelSuppliers.map((supplier) => (
                      <tr
                        key={supplier.id}
                        className="border-b border-border/50 last:border-0 hover:bg-secondary/20"
                      >
                        <td className="px-4 py-3">
                          <p className="font-bold">{supplier.nome_fornecedor}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {[supplier.nome_cidade, supplier.codigo_icao].filter(Boolean).join(" · ") || "Local não informado"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{supplier.pessoa_contato || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{supplier.telefone || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{supplier.preco_avgas == null ? "—" : supplier.preco_avgas.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{supplier.preco_jet == null ? "—" : supplier.preco_jet.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Button type="button" variant="ghost" size="icon" onClick={() => openSupplierEditor(supplier)} aria-label={`Editar fornecedor ${supplier.nome_fornecedor}`} className="h-8 w-8"><Pencil size={14} /></Button>
                            <Button type="button" variant="ghost" size="icon" onClick={() => void removeSupplier(supplier.id)} aria-label={`Remover fornecedor ${supplier.nome_fornecedor}`} title="Remover fornecedor" className="h-8 w-8 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      )}
      {tab === "hangar" && (
        <section className="space-y-4">
          <Dialog open={hangarEditor !== false} onOpenChange={(open) => { if (!open && !hangarSaving) setHangarEditor(false); }}>
            <DialogContent className="ac-dialog">
              <DialogHeader className="ac-dialog-header"><DialogTitle>{hangarEditor ? "Editar hangar" : "Novo hangar"}</DialogTitle><DialogDescription>O cadastro será salvo automaticamente na categoria Hangar.</DialogDescription></DialogHeader>
              <FormularioCadastroContato key={hangarEditor ? hangarEditor.id : "novo-hangar"} contato={hangarEditor || undefined} categoriaInicial="HANGAR" salvando={hangarSaving} erro={hangarError} aoSalvar={salvarHangar} aoCancelar={() => setHangarEditor(false)} />
            </DialogContent>
          </Dialog>
          <header className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
            <div>
              <p className="mt-1 text-xs text-muted-foreground">
                {visibleHangarContacts.length} {visibleHangarContacts.length === 1 ? "contato" : "contatos"}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-center lg:w-auto">
              <div className="relative w-full sm:w-60">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type="search"
                  value={hangarSearch}
                  onChange={(event) => setHangarSearch(event.target.value)}
                  placeholder="Buscar hangar..."
                  aria-label="Buscar hangares"
                  className="h-10 rounded-lg border-border bg-card pl-9 text-sm"
                />
              </div>
              {sortSelect(hangarSort, setHangarSort)}
              <Button type="button" onClick={() => { setHangarError(null); setHangarEditor(null); }} className="h-10 gap-2 text-xs"><Plus size={14} /> Novo hangar</Button>
            </div>
            <div className="flex lg:justify-end">
              {viewToggle(hangarView, setHangarView, "dos hangares")}
            </div>
          </header>
          {hangarContacts.length === 0 ? (
            <EstadoVazio label="Nenhum hangar encontrado. Cadastre o primeiro hangar." />
          ) : visibleHangarContacts.length === 0 ? (
            <EstadoVazio label="Nenhum hangar encontrado" />
          ) : (
            hangarView === "grade" ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visibleHangarContacts.map((contact) => (
                  <article key={contact.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-bold">{contact.nome}</h3>{contact.empresa && <p className="mt-1 break-words text-xs text-muted-foreground">{contact.empresa}</p>}</div><div className="flex shrink-0 items-center gap-1"><Button type="button" variant="ghost" size="icon" onClick={() => { setHangarError(null); setHangarEditor(contact); }} aria-label={`Editar hangar ${contact.nome}`} className="h-8 w-8"><Pencil size={14} /></Button><Button type="button" variant="ghost" size="icon" onClick={() => void removeContact(contact.id)} aria-label={`Remover hangar ${contact.nome}`} title="Remover hangar" className="h-8 w-8 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"><Trash2 size={14} /></Button></div></div>
                    <div className="mt-3 space-y-1 break-words text-xs"><p>{contact.telefone || "Telefone não informado"}</p><p>{contact.email || "E-mail não informado"}</p><p>{[contact.cidade, contact.uf].filter(Boolean).join(" / ") || "Localização não informada"}</p></div>
                    <Button type="button" variant="outline" size="sm" className="mt-3 w-full gap-2" onClick={() => setSelectedContact(contact)}><Eye size={14} />Ver detalhes</Button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-[.12em] text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Hangar</th>
                      <th className="px-4 py-3 font-semibold">Telefone</th>
                      <th className="px-4 py-3 font-semibold">E-mail</th>
                      <th className="px-4 py-3 font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleHangarContacts.map((contact) => (
                      <tr
                        key={contact.id}
                        className="border-b border-border/50 last:border-0 hover:bg-secondary/20"
                      >
                        <td className="px-4 py-3">
                          <p className="font-bold">{contact.nome}</p>
                          {contact.empresa && <p className="mt-1 text-[11px] text-muted-foreground">{contact.empresa}</p>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{contact.telefone || "Telefone não informado"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{contact.email || "E-mail não informado"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setSelectedContact(contact)}><Eye size={14} />Ver detalhes</Button>
                            <Button type="button" variant="ghost" size="icon" onClick={() => { setHangarError(null); setHangarEditor(contact); }} aria-label={`Editar hangar ${contact.nome}`} className="h-8 w-8"><Pencil size={14} /></Button>
                            <Button type="button" variant="ghost" size="icon" onClick={() => void removeContact(contact.id)} aria-label={`Remover hangar ${contact.nome}`} title="Remover hangar" className="h-8 w-8 text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      )}
      {tab === "hoteis" && <HoteisShareBrasil />}
    </Shell>
  );
}

function tarefaLabel(status: string) {
  return status === "CONCLUIDA"
    ? "Concluída"
    : status === "EM_ANDAMENTO"
      ? "Em andamento"
      : "Aberta";
}
function tarefaDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function diasDoMes(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, monthNumber - 1, index - offset + 1);
    return {
      date,
      key: tarefaDateKey(date),
      current: date.getMonth() === monthNumber - 1,
    };
  });
}

export function TarefasShareBrasil() {
  const [view, setView] = useState<"kanban" | "lista" | "calendario">("kanban");
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [tasks, setTasks] = useState<
    import("@/lib/colaborador-api").TarefaShare[]
  >([]);
  const [notifications, setNotifications] = useState<
    import("@/lib/colaborador-api").NotificacaoTarefa[]
  >([]);
  const [users, setUsers] = useState<
    import("@/lib/colaborador-api").UsuariosTarefas
  >([]);
  const [events, setEvents] = useState<
    import("@/lib/colaborador-api").LembreteCalendario[]
  >([]);
  const [categories, setCategories] = useState<
    import("@/lib/colaborador-api").CategoriaCalendario[]
  >([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [taskForm, setTaskForm] = useState({
    titulo: "",
    descricao: "",
    prazo: "",
    prioridade: "MEDIA",
    publico: false,
    atribuido_para: "",
  });
  const [eventForm, setEventForm] = useState({
    titulo: "",
    descricao: "",
    data: tarefaDateKey(new Date()),
    hora: "",
    visibilidade: "PRIVADO",
    cor_categoria_id: "",
  });
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState("#2fb9a7");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const manager = users.length > 0;
  const days = useMemo(() => diasDoMes(month), [month]);
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString(
    "pt-BR",
    { month: "long", year: "numeric" },
  );
  const refreshTasks = async () => {
    try {
      const data = await buscarTarefas();
      setTasks(data.tarefas);
      setNotifications(data.notificacoes);
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível carregar as tarefas."),
      );
    }
  };
  const refreshCalendar = async () => {
    try {
      const [cats, reminders] = await Promise.all([
        buscarCategoriasCalendario(),
        buscarLembretesCalendario(`${month}-01`, `${month}-31`),
      ]);
      setCategories(cats);
      setEvents(reminders);
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível carregar o calendário."),
      );
    }
  };
  useEffect(() => {
    void refreshTasks();
    void buscarUsuariosTarefas()
      .then(setUsers)
      .catch(() => setUsers([]));
  }, []);
  useEffect(() => {
    void refreshCalendar();
  }, [month]);
  const createTask = async () => {
    if (!taskForm.titulo.trim()) return setError("Informe o título da tarefa.");
    setBusy(true);
    try {
      await criarTarefaShare({
        ...taskForm,
        atribuido_para: taskForm.atribuido_para
          ? [taskForm.atribuido_para]
          : [],
      });
      setTaskForm({
        titulo: "",
        descricao: "",
        prazo: "",
        prioridade: "MEDIA",
        publico: false,
        atribuido_para: "",
      });
      setShowTaskForm(false);
      setOk("Tarefa criada e as notificações foram enviadas.");
      await refreshTasks();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar a tarefa."),
      );
    } finally {
      setBusy(false);
    }
  };
  const moveTask = async (
    task: import("@/lib/colaborador-api").TarefaShare,
    status: string,
  ) => {
    try {
      await atualizarTarefaShare(task.id, {
        status,
        progresso:
          status === "CONCLUIDA" ? 100 : status === "EM_ANDAMENTO" ? 50 : 0,
      });
      setOk(
        status === "CONCLUIDA"
          ? "Tarefa concluída; o solicitante foi notificado."
          : "Status atualizado.",
      );
      await refreshTasks();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar a tarefa."),
      );
    }
  };
  const addComment = async () => {
    if (!selectedTask || !comment.trim()) return;
    try {
      await comentarTarefaShare(selectedTask, comment);
      setComment("");
      setOk("Comentário adicionado e os envolvidos foram notificados.");
      await refreshTasks();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível adicionar o comentário."),
      );
    }
  };
  const markRead = async (notificationId: string) => {
    try {
      await marcarNotificacaoLida(notificationId);
      setNotifications((items) =>
        items.map((item) =>
          item.id === notificationId ? { ...item, lido: 1 } : item,
        ),
      );
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar a notificação."),
      );
    }
  };
  const createCategory = async () => {
    if (!categoryName.trim()) return;
    try {
      const category = await criarCategoriaCalendario(
        categoryName,
        categoryColor,
      );
      setCategories((items) => [...items, category]);
      setCategoryName("");
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar a categoria."),
      );
    }
  };
  const createEvent = async () => {
    if (!eventForm.titulo.trim() || !eventForm.data)
      return setError("Informe título e data do lembrete.");
    try {
      await criarLembreteCalendario({
        ...eventForm,
        cor_categoria_id: eventForm.cor_categoria_id || null,
      });
      setOk(
        eventForm.visibilidade === "TODOS"
          ? "Evento criado; todos os usuários foram notificados."
          : "Evento privado criado.",
      );
      await refreshCalendar();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar o evento."),
      );
    }
  };
  const columns = [
    { status: "ABERTO", title: "Aberto" },
    { status: "EM_ANDAMENTO", title: "Em andamento" },
    { status: "CONCLUIDA", title: "Concluída" },
  ];
  return (
    <Shell
      title="Painel de tarefas"
      detail="Organize suas prioridades, acompanhe o andamento e mantenha os compromissos em um único lugar."
    >
      <Feedback error={error} ok={ok} />
      <section className={`${card} overflow-hidden p-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              onClick={() => setShowTaskForm(true)}
              className="h-10 gap-2 px-4 text-xs font-bold shadow-md shadow-primary/20"
            >
              <Plus size={16} /> Nova tarefa
            </Button>
            <p className="hidden text-[11px] text-muted-foreground sm:block">
              {manager
                ? "Crie e atribua tarefas para a equipe."
                : "Crie tarefas individuais para você."}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background/50 p-1">
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${view === "kanban" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <Columns3 size={13} className="mr-1 inline" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setView("lista")}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${view === "lista" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              <ListTodo size={13} className="mr-1 inline" /> Lista
            </button>
            <button
              type="button"
              onClick={() => setView("calendario")}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${view === "calendario" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              <CalendarDays size={13} className="mr-1 inline" /> Calendário
            </button>
          </div>
        </div>

        <Dialog open={showTaskForm} onOpenChange={setShowTaskForm}>
          <DialogContent className="max-w-xl rounded-lg">
            <DialogHeader>
              <DialogTitle>Nova tarefa</DialogTitle>
              <DialogDescription>
                {manager
                  ? "Informe os dados e atribua a tarefa a uma pessoa da equipe."
                  : "Informe os dados da tarefa privada."}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field className="gap-1.5 sm:col-span-2">
                <FieldLabel className="text-xs font-semibold text-foreground">Título *</FieldLabel>
                <Input
                  value={taskForm.titulo}
                  onChange={(e) => setTaskForm({ ...taskForm, titulo: e.target.value })}
                  placeholder="Ex.: Revisar checklist da aeronave"
                  className={field}
                />
              </Field>
              <Field className="gap-1.5">
                <FieldLabel className="text-xs font-semibold text-foreground">Prazo</FieldLabel>
                <Input
                  type="date"
                  value={taskForm.prazo}
                  onChange={(e) => setTaskForm({ ...taskForm, prazo: e.target.value })}
                  className={field}
                />
              </Field>
              <Field className="gap-1.5">
                <FieldLabel className="text-xs font-semibold text-foreground">Prioridade</FieldLabel>
                <Select
                  value={taskForm.prioridade}
                  onValueChange={(nextValue) => setTaskForm({ ...taskForm, prioridade: nextValue })}
                >
                  <SelectTrigger className={field}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BAIXA">Baixa</SelectItem>
                    <SelectItem value="MEDIA">Média</SelectItem>
                    <SelectItem value="ALTA">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {manager ? (
                <Field className="gap-1.5 sm:col-span-2">
                  <FieldLabel className="text-xs font-semibold text-foreground">Responsável</FieldLabel>
                  <Select
                    value={taskForm.atribuido_para || "__PESSOAL__"}
                    onValueChange={(nextValue) =>
                      setTaskForm({
                        ...taskForm,
                        atribuido_para: nextValue === "__PESSOAL__" ? "" : nextValue,
                      })
                    }
                  >
                    <SelectTrigger className={field}>
                      <SelectValue placeholder="Tarefa pessoal" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__PESSOAL__">Tarefa pessoal</SelectItem>
                      {users
                        .filter((user) => Boolean(user.id))
                        .map((user) => (
                          <SelectItem key={user.id} value={String(user.id)}>
                            {user.nome_exibicao || user.nome_completo}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </Field>
              ) : (
                <div className="flex h-10 items-center gap-2 rounded-lg border border-border/70 px-3 text-[11px] text-muted-foreground sm:col-span-2">
                  <LockIcon /> Esta tarefa será privada
                </div>
              )}
              <Field className="gap-1.5 sm:col-span-2">
                <FieldLabel className="text-xs font-semibold text-foreground">Descrição</FieldLabel>
                <Textarea
                  value={taskForm.descricao}
                  onChange={(e) => setTaskForm({ ...taskForm, descricao: e.target.value })}
                  placeholder="Adicione detalhes ou instruções"
                  className="min-h-[88px] bg-background/70 text-sm"
                />
              </Field>
              {manager && (
                <label className="flex items-center gap-2 text-[11px] text-muted-foreground sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={taskForm.publico}
                    onChange={(e) => setTaskForm({ ...taskForm, publico: e.target.checked })}
                    className="size-4 accent-primary"
                  /> Tornar visível para todos
                </label>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowTaskForm(false)}>
                Cancelar
              </Button>
              <Button type="button" disabled={busy} onClick={() => void createTask()} className="gap-2">
                <Plus size={14} /> {busy ? "Criando..." : "Criar tarefa"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
      {view !== "calendario" && (
        <section className={`${card} p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold">
                {view === "kanban" ? "Quadro Kanban" : "Lista de tarefas"}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {tasks.length} tarefa(s) visível(is) para você.
              </p>
            </div>
            <span className="text-[11px] text-muted-foreground">
              <Bell size={13} className="mr-1 inline text-primary" />{" "}
              {notifications.filter((item) => !item.lido).length} não lida(s)
            </span>
          </div>
          {view === "kanban" ? (
            <div className="grid gap-3 lg:grid-cols-3">
              {columns.map((column) => (
                <div
                  key={column.status}
                  className="min-h-[230px] rounded-lg border border-border/70 bg-background/30 p-3"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-[.12em]">
                      {column.title}
                    </p>
                    <span className="rounded-full bg-secondary px-2 py-1 text-[11px]">
                      {
                        tasks.filter((task) => task.status === column.status)
                          .length
                      }
                    </span>
                  </div>
                  <div className="space-y-2">
                    {tasks
                      .filter((task) => task.status === column.status)
                      .map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          selected={selectedTask === task.id}
                          onSelect={() => setSelectedTask(task.id)}
                          onMove={(status) => void moveTask(task, status)}
                        />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          ) : tasks.length ? (
            <div className="w-full min-w-0 max-w-full overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-[11px]">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[.1em] text-muted-foreground">
                    <th className="px-3 py-2">Tarefa</th>
                    <th className="px-3 py-2">Prazo</th>
                    <th className="px-3 py-2">Prioridade</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr key={task.id} className="border-b border-border/50">
                      <td className="px-3 py-3">
                        <p className="font-bold">{task.titulo}</p>
                        <p className="mt-1 text-muted-foreground">
                          {task.descricao || "Sem descrição"}
                        </p>
                      </td>
                      <td className="px-3 py-3">{task.prazo || "—"}</td>
                      <td className="px-3 py-3">{task.prioridade}</td>
                      <td className="px-3 py-3 text-primary">
                        {tarefaLabel(task.status)}
                      </td>
                      <td className="px-3 py-3">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            void moveTask(
                              task,
                              task.status === "ABERTO"
                                ? "EM_ANDAMENTO"
                                : "CONCLUIDA",
                            )
                          }
                          className="h-7 text-[11px]"
                        >
                          {task.status === "CONCLUIDA"
                            ? "Concluída"
                            : "Avançar"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EstadoVazio label="Nenhuma tarefa visível" />
          )}
        </section>
      )}
      {selectedTask && (
        <section className={`${card} p-4`}>
          <div className="flex items-center justify-between">
            <CabecalhoSecao
              icon={<MessageSquare size={15} />}
              title="Comentários da tarefa"
              detail="Os envolvidos recebem uma notificação a cada comentário."
            />
            <button
              type="button"
              onClick={() => setSelectedTask(null)}
              className="text-muted-foreground"
            >
              <X size={15} />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {tasks
              .find((task) => task.id === selectedTask)
              ?.comentarios?.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-background/50 p-3 text-[11px]"
                >
                  <p>{item.comentario}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {item.usuario_nome || "Usuário"} · {item.criado_em}
                  </p>
                </div>
              ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Escreva um comentário"
              className={field}
            />
            <Button
              type="button"
              onClick={() => void addComment()}
              className="h-10 text-xs"
            >
              Comentar
            </Button>
          </div>
        </section>
      )}
      {view === "calendario" && (
        <CalendarPanel
          month={month}
          monthLabel={monthLabel}
          days={days}
          events={events}
          categories={categories}
          form={eventForm}
          setForm={setEventForm}
          onPrevious={() =>
            setMonth((value) => {
              const date = new Date(`${value}-01T12:00:00`);
              date.setMonth(date.getMonth() - 1);
              return date.toISOString().slice(0, 7);
            })
          }
          onNext={() =>
            setMonth((value) => {
              const date = new Date(`${value}-01T12:00:00`);
              date.setMonth(date.getMonth() + 1);
              return date.toISOString().slice(0, 7);
            })
          }
          onCreate={createEvent}
          categoryName={categoryName}
          categoryColor={categoryColor}
          setCategoryName={setCategoryName}
          setCategoryColor={setCategoryColor}
          onCreateCategory={createCategory}
        />
      )}
      <section className={`${card} p-4`}>
        <CabecalhoSecao
          icon={<Bell size={15} />}
          title="Notificações"
          detail="Atribuições, conclusões, comentários e eventos públicos."
        />
        {notifications.length ? (
          <div className="divide-y divide-border/60">
            {notifications.slice(0, 8).map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => void markRead(item.id)}
                className={`flex w-full items-start gap-3 px-3 py-3 text-left ${item.lido ? "opacity-60" : "bg-primary/[.04]"}`}
              >
                <Bell size={14} className="mt-0.5 shrink-0 text-primary" />
                <span>
                  <span className="block text-xs">{item.mensagem}</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {item.criado_em}
                    {item.lido ? " · lida" : " · clique para marcar como lida"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <EstadoVazio label="Nenhuma notificação" />
        )}
      </section>
    </Shell>
  );
}

function LockIcon() {
  return <span className="text-primary">●</span>;
}
function TaskCard({
  task,
  selected,
  onSelect,
  onMove,
}: {
  task: import("@/lib/colaborador-api").TarefaShare;
  selected: boolean;
  onSelect: () => void;
  onMove: (status: string) => void;
}) {
  const priorityTone =
    task.prioridade === "ALTA"
      ? "bg-rose-400/10 text-rose-300"
      : task.prioridade === "BAIXA"
        ? "bg-slate-400/10 text-muted-foreground dark:text-slate-400"
        : "bg-amber-400/10 text-amber-300";
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-xl border p-3 text-left transition-all ${selected ? "border-primary/60 bg-primary/[.08] shadow-[0_0_0_1px_rgba(47,185,167,.12)]" : "border-border dark:border-white/[.07] bg-white/[.025] hover:border-border dark:hover:border-white/[.16] hover:bg-white/[.045]"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-xs font-bold leading-relaxed text-foreground dark:text-slate-100">
          {task.titulo}
        </p>
        <span
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${priorityTone}`}
        >
          {task.prioridade}
        </span>
      </div>
      {task.descricao && (
        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
          {task.descricao}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border dark:border-white/[.06] pt-2.5 text-[11px]">
        <span className="text-slate-500">{task.prazo || "Sem prazo"}</span>
        {task.status !== "CONCLUIDA" ? (
          <span
            onClick={(event) => {
              event.stopPropagation();
              onMove(task.status === "ABERTO" ? "EM_ANDAMENTO" : "CONCLUIDA");
            }}
            className="font-bold text-primary"
          >
            {task.status === "ABERTO" ? "Iniciar" : "Concluir"}
          </span>
        ) : (
          <span className="font-bold text-emerald-300">Concluída</span>
        )}
      </div>
    </button>
  );
}

function CalendarPanel({
  month,
  monthLabel,
  days,
  events,
  categories,
  form,
  setForm,
  onPrevious,
  onNext,
  onCreate,
  categoryName,
  categoryColor,
  setCategoryName,
  setCategoryColor,
  onCreateCategory,
}: {
  month: string;
  monthLabel: string;
  days: Array<{ date: Date; key: string; current: boolean }>;
  events: import("@/lib/colaborador-api").LembreteCalendario[];
  categories: import("@/lib/colaborador-api").CategoriaCalendario[];
  form: {
    titulo: string;
    descricao: string;
    data: string;
    hora: string;
    visibilidade: string;
    cor_categoria_id: string;
  };
  setForm: (form: any) => void;
  onPrevious: () => void;
  onNext: () => void;
  onCreate: () => void;
  categoryName: string;
  categoryColor: string;
  setCategoryName: (value: string) => void;
  setCategoryColor: (value: string) => void;
  onCreateCategory: () => void;
}) {
  return (
    <section className={`${card} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold capitalize">
            Calendário · {monthLabel}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Aniversários aparecem automaticamente para todos; lembretes privados ficam só para você.
          </p>
        </div>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onPrevious}
            className="h-8 w-8"
          >
            <ChevronLeft size={14} />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onNext}
            className="h-8 w-8"
          >
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
      <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
        <div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-muted-foreground">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
              <span key={day} className="py-2">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const dayEvents = events.filter(
                (event) => event.data === day.key,
              );
              return (
                <div
                  key={day.key}
                  className={`min-h-[84px] rounded-lg border p-2 ${day.current ? "border-border/70 bg-background/30" : "border-border/30 bg-background/10 opacity-50"}`}
                >
                  <p className="text-[11px] font-bold">{day.date.getDate()}</p>
                  <div className="mt-2 space-y-1">
                    {dayEvents.map((event) => (
                      <div
                        key={event.id}
                        className={`truncate rounded px-1.5 py-1 text-[11px] font-semibold ${event.origem === "ANIVERSARIO" ? "ring-1 ring-amber-400/30" : ""}`}
                        style={{
                          backgroundColor: `${event.categoria_cor || "#2fb9a7"}22`,
                          color: event.categoria_cor || "#2fb9a7",
                        }}
                        title={event.descricao || event.titulo}
                      >
                        {event.origem === "ANIVERSARIO" ? "Aniv. " : event.hora ? `${event.hora} ` : ""}
                        {event.titulo}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-lg border border-border/70 bg-background/30 p-3">
          <p className="text-xs font-bold">Novo agendamento</p>
          <div className="mt-3 space-y-2">
            <Input
              placeholder="Título"
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className={field}
            />
            <Textarea
              placeholder="Descrição"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              className="min-h-[58px] bg-background/70 text-xs"
            />
            <Input
              type="date"
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
              className={field}
            />
            <Input
              type="time"
              value={form.hora}
              onChange={(e) => setForm({ ...form, hora: e.target.value })}
              className={field}
            />
            <Select
              value={form.visibilidade}
              onValueChange={(nextValue) =>
                setForm({ ...form, visibilidade: nextValue })
              }
            >
              <SelectTrigger aria-label="Visibilidade do lembrete" className={field}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PRIVADO">Privado · só eu</SelectItem>
                <SelectItem value="TODOS">Público · todos os usuários</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={form.cor_categoria_id || "__NONE__"}
              onValueChange={(nextValue) =>
                setForm({
                  ...form,
                  cor_categoria_id: nextValue === "__NONE__" ? "" : nextValue,
                })
              }
            >
              <SelectTrigger aria-label="Categoria do lembrete" className={field}>
                <SelectValue placeholder="Sem categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__NONE__">Sem categoria</SelectItem>
                {categories
                  .filter((category) => Boolean(category.id))
                  .map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.nome}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              onClick={onCreate}
              className="h-9 w-full text-xs"
            >
              <CalendarDays size={14} className="mr-1.5" /> Salvar lembrete
            </Button>
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-[11px] font-bold">Nova categoria</p>
            <div className="mt-2 flex gap-2">
              <Input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Pessoal, reunião..."
                className="h-9 text-xs"
              />
              <Input
                type="color"
                value={categoryColor}
                onChange={(e) => setCategoryColor(e.target.value)}
                className="h-9 w-12 p-1"
              />
              <Button
                type="button"
                size="icon"
                onClick={onCreateCategory}
                className="h-9 w-9"
              >
                <Plus size={14} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
