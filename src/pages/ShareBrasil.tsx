import { toast as animatedToast } from "sonner";
import { CenterMorphModal, CenterMorphModalTrigger, CenterMorphModalContent } from "@/components/motion/center-morph-modal";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DeleteButton } from "@/components/motion/delete-button";
import { NotificationStack } from "@/components/motion/notification-stack";
import { StatusIcon } from "@/components/motion/status-icon";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Eye,
  Fuel,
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
  SlidersHorizontal,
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
import { KanbanBoard } from "@/components/ui/kanban-board/src/kits/kanban/kanban-board/KanbanBoard";
import type { Column, Person, Status, Task } from "@/components/ui/kanban-board/src/kits/kanban/shared/types";
import "@/components/ui/kanban-board/styles/sharebrasil-kanban.css";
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
  buscarContatosShare,
  buscarAbastecimentoOpcoes,
  criarFornecedorAbastecimento,
  atualizarFornecedorAbastecimento,
  excluirFornecedorAbastecimento,
  type FornecedorCombustivel,
  criarContatoShare,
  criarHotelShare,
  atualizarContatoShare,
  excluirContatoShare,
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
  atualizarLembreteCalendario,
  excluirLembreteCalendario,
  type PontoLancamento,
  type PastaDocumento,
  type DocumentoInterno,
  type SenhaEmpresa,
  type ContatoAgenda,
  type TarefaShare,
  type TipoTarefa,
  excluirTarefaShare,
} from "@/lib/colaborador-api";
import { CALENDARIO_NOTIFICADO_EVENTO, CALENDARIO_NOTIFICADO_STORAGE, PONTO_ATIVO_EVENTO, PONTO_ATIVO_STORAGE } from "@/types/navegacao";
import { copyText } from "@/lib/utils";
import { montarTelefone, separarTelefone, validarTelefone } from "@/lib/cadastro-colaborador";
import HoteisShareBrasil from "@/pages/HoteisShareBrasil";
import {
  CampoTelefone,
  FormularioCadastroContato,
  type FormularioContato,
} from "@/components/agenda/AgendaContatos";
import { AnexoPasta } from "@/components/agenda/AnexosIntegrados";
import { AreaAnexo } from "@/components/share-brasil/LayoutAnexos";
import { textoMaiusculo } from "@/lib/cadastro-cotista";

const card =
  "min-w-0 max-w-full rounded-xl border border-border bg-card/75 shadow-sm";
const field =
  "h-10 min-w-0 max-w-full rounded-lg border-border/70 bg-background/70 text-sm";
const rotuloFormulario = "text-xs font-semibold text-foreground";
const secaoFormulario = "text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground";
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
  useEffect(() => {
    if (error) animatedToast.error(error);
  }, [error]);
  useEffect(() => {
    if (ok) animatedToast.success(ok);
  }, [ok]);
  return null;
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
  const load = useCallback(() => {
    setLoading(true);
    void buscarPonto(month)
      .then(setData)
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os registros de ponto.")))
      .finally(() => setLoading(false));
  }, [month]);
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
  }, [load]);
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

function normalizarCategoriaContato(value: string | null | undefined) {
  const normalizada = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleUpperCase("pt-BR");
  return normalizada === "FORNECEDOR DE PECAS" ? "FORNECEDOR PECAS" : normalizada;
}

function contatoPertenceCategoria(contato: ContatoAgenda, categoriaFiltro: string) {
  const categorias = [contato.categoria_tipo, contato.categoria]
    .map(normalizarCategoriaContato)
    .filter(Boolean);
  if (categorias.includes("HANGAR")) return false;

  const categoriaSelecionada = normalizarCategoriaContato(categoriaFiltro);
  return !categoriaSelecionada || categorias.includes(categoriaSelecionada);
}

export function ContatosClientesShareBrasil() {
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
  const [contactView, setContactView] = useState<"lista" | "grade">("grade");
  const [fuelView, setFuelView] = useState<"lista" | "grade">("grade");
  const [hangarView, setHangarView] = useState<"lista" | "grade">("grade");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const refresh = () => {
    void buscarContatosShare()
      .then(setContacts)
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os contatos.")));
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
    .filter((item) => contatoPertenceCategoria(item, contactCategory))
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

  const salvarContato = async (payload: FormularioContato) => {
    setSavingContact(true);
    setContactError(null);
    try {
      if (payload.categoria_tipo === "HOTEL") {
        await criarHotelShare({
          nome: payload.empresa || payload.nome,
          contato_comercial: payload.nome,
          telefone: payload.telefone || null,
          email: payload.email || null,
          endereco: payload.endereco || null,
          cidade: payload.cidade || null,
          uf: payload.uf || null,
          observacoes: payload.observacoes || null,
        });
        if (editingContact) await excluirContatoShare(editingContact.id);
        setOk("Contato salvo em Hotéis.");
      } else if (payload.categoria_tipo === "ABASTECIMENTO") {
        await criarFornecedorAbastecimento({
          nome_fornecedor: payload.empresa || payload.nome,
          nome_cidade: payload.cidade,
          codigo_icao: payload.codigo_icao || null,
          pessoa_contato: payload.nome,
          telefone: payload.telefone || null,
          preco_avgas: null,
          preco_jet: null,
        });
        if (editingContact) await excluirContatoShare(editingContact.id);
        setOk("Contato salvo em Abastecimento.");
      } else {
        const dados = {
          ...payload,
          categoria_tipo:
            payload.categoria_tipo as ContatoAgenda["categoria_tipo"],
        };
        if (editingContact) await atualizarContatoShare(editingContact.id, dados);
        else await criarContatoShare(dados);
        setOk(editingContact ? "Contato atualizado." : "Contato salvo.");
      }
      setShowNewContact(false);
      setEditingContact(undefined);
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
      throw e;
    }
  };
  const removeSupplier = async (id: string) => {
    try {
      await excluirFornecedorAbastecimento(id);
      setFuelSuppliers((current) => current.filter((supplier) => supplier.id !== id));
      setOk("Fornecedor removido.");
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível remover o fornecedor."));
      throw e;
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
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-border dark:border-white/10 bg-card dark:bg-background text-foreground dark:text-slate-100 sm:max-w-2xl">
          <DialogHeader>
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
                  className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-[11px] font-bold ${contactCategory === option.value ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-secondary dark:text-slate-300 dark:hover:bg-white/[.06]"}`}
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
                      <DeleteButton
                        labels={{ ...deleteContactLabels, delete: `Excluir contato ${item.nome}` }}
                        onDelete={() => removeContact(item.id)}
                      />
                    </div>
                    <div className="flex min-w-0 items-start gap-3 pr-20">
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
                          <span className="mt-2 inline-flex max-w-full truncate rounded-full border border-sky-600/40 bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-100">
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
                          <span className="mt-2 inline-flex rounded-full border border-sky-600/40 bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-100">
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
                          <DeleteButton
                            labels={{ ...deleteContactLabels, delete: `Excluir contato ${item.nome}` }}
                            onDelete={() => removeContact(item.id)}
                          />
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
                : contactCategory
                  ? `Nenhum contato encontrado na categoria ${contactCategory}`
                  : "Nenhum contato cadastrado"
            }
          />
        )}
      </section>
    </div>
  );

  return (
    <Shell
      title="CONTATOS"
      detail="Contatos, fornecedores de combustível, hangares e hotéis."
    >
      <Feedback error={error} ok={ok} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border dark:border-white/[.08] bg-card dark:bg-gradient-to-r dark:from-secondary dark:to-card p-2">
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant={tab === "contatos" ? "default" : "ghost"} onClick={() => setTab("contatos")} className="gap-2 text-xs">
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
      {tab === "contatos" && contactsContent}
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
              <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visibleFuelSuppliers.map((supplier) => (
                  <li key={supplier.id}>
                    <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border dark:border-white/10 bg-card p-4 text-foreground dark:text-slate-100 transition-colors hover:border-sky-400/30">
                      <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" onClick={() => openSupplierEditor(supplier)} aria-label={`Editar fornecedor ${supplier.nome_fornecedor}`} className="h-8 w-8 shrink-0 text-muted-foreground dark:text-slate-400 hover:text-sky-200"><Pencil size={14} /></Button>
                        <DeleteButton labels={{ ...deleteContactLabels, delete: `Excluir fornecedor ${supplier.nome_fornecedor}` }} onDelete={() => removeSupplier(supplier.id)} />
                      </div>
                      <div className="flex min-w-0 items-start gap-3 pr-20">
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-foreground dark:text-white">{supplier.nome_fornecedor}</h3>
                          <p className="truncate text-xs text-muted-foreground dark:text-slate-400">{[supplier.nome_cidade, supplier.codigo_icao].filter(Boolean).join(" · ") || "Local não informado"}</p>
                          <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-sky-600/40 bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-100"><Fuel size={11} aria-hidden="true" />COMBUSTÍVEL</span>
                        </div>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border dark:border-white/5 pt-3 text-xs">
                        <div className="rounded-lg border border-border dark:border-white/5 p-2.5"><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Avgas</dt><dd className="mt-1 text-sm font-bold tabular-nums">{supplier.preco_avgas == null ? "—" : supplier.preco_avgas.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd></div>
                        <div className="rounded-lg border border-border dark:border-white/5 p-2.5"><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Jet</dt><dd className="mt-1 text-sm font-bold tabular-nums">{supplier.preco_jet == null ? "—" : supplier.preco_jet.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd></div>
                      </dl>
                      <div className="mt-3 space-y-2 text-xs text-muted-foreground dark:text-slate-300">
                        <div className="flex min-w-0 items-center gap-2"><UserRound size={14} aria-hidden="true" className="shrink-0 text-slate-500" /><span className="sr-only">Contato</span><span className="truncate">{supplier.pessoa_contato || "Contato não informado"}</span></div>
                        <div className="flex min-w-0 items-center gap-2"><Phone size={14} aria-hidden="true" className="shrink-0 text-slate-500" /><span className="sr-only">Telefone</span><span className="truncate">{supplier.telefone || "Telefone não informado"}</span></div>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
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
                            <DeleteButton labels={{ ...deleteContactLabels, delete: `Excluir fornecedor ${supplier.nome_fornecedor}` }} onDelete={() => removeSupplier(supplier.id)} />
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
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-border dark:border-white/10 bg-card dark:bg-background text-foreground dark:text-slate-100 sm:max-w-2xl">
              <DialogHeader><DialogTitle>{hangarEditor ? "Editar hangar" : "Novo hangar"}</DialogTitle><DialogDescription>O cadastro será salvo automaticamente na categoria Hangar.</DialogDescription></DialogHeader>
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
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-bold">{contact.nome}</h3>{contact.empresa && <p className="mt-1 break-words text-xs text-muted-foreground">{contact.empresa}</p>}</div><div className="flex shrink-0 items-center gap-1"><Button type="button" variant="ghost" size="icon" onClick={() => { setHangarError(null); setHangarEditor(contact); }} aria-label={`Editar hangar ${contact.nome}`} className="h-8 w-8"><Pencil size={14} /></Button><DeleteButton labels={{ ...deleteContactLabels, delete: `Excluir hangar ${contact.nome}` }} onDelete={() => removeContact(contact.id)} /></div></div>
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
                            <DeleteButton labels={{ ...deleteContactLabels, delete: `Excluir hangar ${contact.nome}` }} onDelete={() => removeContact(contact.id)} />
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
                  <span className="mt-2 inline-flex rounded-full border border-sky-600/40 bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300">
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
    </Shell>
  );
}

const deleteTaskLabels = {
  delete: "Excluir tarefa",
  confirm: "Confirmar exclusão",
  cancel: "Cancelar",
  deleting: "Excluindo",
  deleted: "Excluída",
};

const deleteContactLabels = {
  delete: "Excluir contato",
  confirm: "Confirmar exclusão",
  cancel: "Cancelar",
  deleting: "Excluindo",
  deleted: "Excluído",
};

const TAREFA_COLUMNS: Column[] = [
  { id: "todo", name: "Aberto" },
  { id: "in_progress", name: "Em andamento" },
  { id: "done", name: "Concluída" },
];

const BOARD_TONES: Person["tone"][] = [
  "indigo",
  "teal",
  "amber",
  "green",
  "violet",
  "orange",
  "red",
  "slate",
];

function statusTarefaKanban(status: string): Status {
  if (status === "CONCLUIDA") return "done";
  if (status === "EM_ANDAMENTO") return "in_progress";
  return "todo";
}

function statusKanbanTarefa(status: Status) {
  if (status === "done") return "CONCLUIDA";
  if (status === "in_progress") return "EM_ANDAMENTO";
  return "ABERTO";
}

function progressoKanban(status: Status) {
  if (status === "done") return 100;
  if (status === "in_progress") return 50;
  return 0;
}

function prioridadeTarefaKanban(prioridade: string): Task["priority"] {
  if (prioridade === "ALTA") return "high";
  if (prioridade === "BAIXA") return "low";
  return "medium";
}

function tarefaParaKanban(task: TarefaShare): Task {
  const due = task.prazo?.slice(0, 10) ?? "";
  return {
    id: task.id,
    key: `T-${task.id.slice(0, 8).toUpperCase()}`,
    title: task.titulo,
    description: task.descricao ?? "",
    status: statusTarefaKanban(task.status),
    priority: prioridadeTarefaKanban(task.prioridade),
    assigneeIds: task.atribuido_para ?? [],
    labelIds: [],
    start: due || tarefaDateKey(new Date()),
    due,
    checklist: [],
    comments: [],
  };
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

export function TarefasShareBrasil({ usuarioId, podeAtribuir }: { usuarioId: string; podeAtribuir: boolean }) {
  const [view, setView] = useState<"kanban" | "lista" | "calendario">("kanban");
  const [editingTask, setEditingTask] = useState<TarefaShare | null>(null);
  const [formType, setFormType] = useState<TipoTarefa | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [updatingTasks, setUpdatingTasks] = useState<string[]>([]);
  const refreshId = useRef(0);
  const [tasks, setTasks] = useState<TarefaShare[]>([]);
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
  const [calendarEventToOpenId, setCalendarEventToOpenId] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [taskForm, setTaskForm] = useState({
    titulo: "",
    descricao: "",
    prazo: "",
    prioridade: "MEDIA",
    publico: false,
    atribuido_para: "",
  });
  const eventFormInicial = () => ({
    titulo: "",
    descricao: "",
    data: tarefaDateKey(new Date()),
    hora: "",
    visibilidade: "PRIVADO",
    cor_categoria_id: "",
  });
  const [eventForm, setEventForm] = useState(eventFormInicial);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState("#2fb9a7");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const boardTasks = useMemo(
    () => tasks.filter((task) => task.tipo === "kanban").map(tarefaParaKanban),
    [tasks],
  );
  const listTasks = tasks.filter((task) => task.tipo === "lista");
  const activeTask = tasks.find((task) => task.id === selectedTask && task.tipo === view);
  const boardPeople = useMemo(
    () =>
      users.map((user, index) => ({
        id: user.id,
        name: user.nome_exibicao || user.nome_completo,
        role: user.departamento || user.tipo_user || "Equipe",
        tone: BOARD_TONES[index % BOARD_TONES.length],
      })),
    [users],
  );
  const days = useMemo(() => diasDoMes(month), [month]);
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString(
    "pt-BR",
    { month: "long", year: "numeric" },
  );
  const refreshTasks = async () => {
    const requestId = ++refreshId.current;
    try {
      const data = await buscarTarefas("todos", podeAtribuir);
      if (requestId !== refreshId.current) return;
      setTasks(data.tarefas);
      setNotifications(data.notificacoes);
    } catch (e) {
      if (requestId !== refreshId.current) return;
      setError(
        userFacingMessage(e, "Não foi possível carregar as tarefas."),
      );
    }
  };
  const refreshCalendar = useCallback(async () => {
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
  }, [month]);
  useEffect(() => {
    const abrirCalendarioNotificado = () => {
      const targetRaw = window.sessionStorage.getItem(CALENDARIO_NOTIFICADO_STORAGE);
      if (!targetRaw) return;
      window.sessionStorage.removeItem(CALENDARIO_NOTIFICADO_STORAGE);
      let target: { id?: unknown; data?: unknown } = {};
      try {
        const parsed = JSON.parse(targetRaw);
        if (parsed && typeof parsed === "object") target = parsed;
      } catch { /* versões anteriores guardavam apenas "1" */ }
      if (typeof target.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(target.data)) setMonth(target.data.slice(0, 7));
      setCalendarEventToOpenId(typeof target.id === "string" ? target.id : null);
      setView("calendario");
    };
    abrirCalendarioNotificado();
    window.addEventListener(CALENDARIO_NOTIFICADO_EVENTO, abrirCalendarioNotificado);
    return () => window.removeEventListener(CALENDARIO_NOTIFICADO_EVENTO, abrirCalendarioNotificado);
  }, []);
  useEffect(() => {
    void refreshTasks();
  }, []);
  useEffect(() => {
    if (!podeAtribuir) return;
    void buscarUsuariosTarefas()
      .then(setUsers)
      .catch(() => setUsers([]));
  }, [podeAtribuir]);
  useEffect(() => {
    void refreshCalendar();
  }, [refreshCalendar]);
  const clearCalendarEventToOpen = useCallback(() => setCalendarEventToOpenId(null), []);
  const createTask = async () => {
    if (!formType) return;
    if (!taskForm.titulo.trim()) return setError("Informe o título da tarefa.");
    setBusy(true);
    try {
      const payload = {
        ...taskForm,
        tipo: formType,
        atribuido_para: editingTask && taskForm.atribuido_para === (editingTask.atribuido_para[0] || "")
          ? editingTask.atribuido_para
          : taskForm.atribuido_para ? [taskForm.atribuido_para] : [],
      };
      if (editingTask) {
        const { publico, atribuido_para, ...dados } = payload;
        await atualizarTarefaShare(editingTask.id, podeAtribuir ? payload : dados);
      }
      else await criarTarefaShare(payload);
      setTaskForm({
        titulo: "",
        descricao: "",
        prazo: "",
        prioridade: "MEDIA",
        publico: false,
        atribuido_para: "",
      });
      setFormType(null);
      setOk(editingTask ? "Tarefa atualizada." : "Tarefa criada.");
      setEditingTask(null);
      await refreshTasks();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível criar a tarefa."),
      );
    } finally {
      setBusy(false);
    }
  };
  const toggleListTask = async (task: TarefaShare, checked: boolean) => {
    const status = checked ? "CONCLUIDA" : "ABERTO";
    setError(null);
    setUpdatingTasks((ids) => [...ids, task.id]);
    try {
      await atualizarTarefaShare(task.id, { status });
      setTasks((current) => current.map((item) => item.id === task.id
        ? { ...item, status, progresso: checked ? 100 : 0 }
        : item));
      setOk(checked ? "Tarefa concluída." : "Tarefa reaberta.");
      await refreshTasks();
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível atualizar a tarefa."));
    } finally {
      setUpdatingTasks((ids) => ids.filter((id) => id !== task.id));
    }
  };
  const deleteTask = async (task: TarefaShare) => {
    setError(null);
    try {
      await excluirTarefaShare(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setSelectedTask((selected) => selected === task.id ? null : selected);
      setOk("Tarefa excluída.");
      await refreshTasks();
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível excluir a tarefa."));
      throw e;
    }
  };
  const syncBoardTasks = (next: Task[]) => {
    setTasks((current) => {
      const byId = new Map(current.filter((task) => task.tipo === "kanban").map((task) => [task.id, task]));
      const nextBoard = next.flatMap((boardTask) => {
        const task = byId.get(boardTask.id);
        if (!task) return [];
        return [{
          ...task,
          status: statusKanbanTarefa(boardTask.status),
          progresso: progressoKanban(boardTask.status),
        }];
      });
      return [...current.filter((task) => task.tipo === "lista"), ...nextBoard];
    });
  };
  const persistBoardMove = async (task: Task, status: Status) => {
    try {
      await atualizarTarefaShare(task.id, {
        status: statusKanbanTarefa(status),
        progresso: progressoKanban(status),
      });
      setOk(
        status === "done"
          ? "Tarefa concluída."
          : "Status atualizado.",
      );
      await refreshTasks();
    } catch (e) {
      setError(
        userFacingMessage(e, "Não foi possível atualizar a tarefa."),
      );
      await refreshTasks();
    }
  };
  const createBoardTask = async (title: string, status: Status) => {
    if (busy) return;
    setBusy(true);
    try {
      await criarTarefaShare({
        titulo: title,
        tipo: "kanban",
        descricao: "",
        prazo: "",
        prioridade: "MEDIA",
        publico: false,
        atribuido_para: [],
        status: statusKanbanTarefa(status),
        progresso: progressoKanban(status),
      });
      setOk("Tarefa criada.");
      await refreshTasks();
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível criar a tarefa."));
    } finally {
      setBusy(false);
    }
  };
  const addComment = async () => {
    if (!activeTask || !comment.trim()) return;
    try {
      await comentarTarefaShare(activeTask.id, comment);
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
      { setError("Informe título e data do lembrete."); return false; }
    try {
      const payload = { ...eventForm, cor_categoria_id: eventForm.cor_categoria_id || null };
      if (editingEventId) {
        await atualizarLembreteCalendario(editingEventId, payload);
        setOk("Lembrete atualizado.");
      } else {
        await criarLembreteCalendario(payload);
        setOk(
          eventForm.visibilidade === "TODOS"
            ? "Evento criado; todos os usuários foram notificados."
            : "Evento privado criado.",
        );
      }
      await refreshCalendar();
      setEditingEventId(null);
      setEventForm((current) => ({ ...current, titulo: "", descricao: "", hora: "" }));
      return true;
    } catch (e) {
      setError(
        userFacingMessage(
          e,
          editingEventId ? "Não foi possível atualizar o lembrete." : "Não foi possível criar o evento.",
        ),
      );
      return false;
    }
  };
  const startEditEvent = (event: import("@/lib/colaborador-api").LembreteCalendario) => {
    setEditingEventId(event.id);
    setEventForm({
      titulo: event.titulo,
      descricao: event.descricao || "",
      data: event.data,
      hora: event.hora?.slice(0, 5) || "",
      visibilidade: event.visibilidade,
      cor_categoria_id: event.cor_categoria_id || "",
    });
  };
  const cancelEditEvent = () => {
    setEditingEventId(null);
    setEventForm(eventFormInicial());
  };
  const deleteEvent = async (event: import("@/lib/colaborador-api").LembreteCalendario) => {
    if (!window.confirm(`Excluir o lembrete "${event.titulo}"?`)) return;
    try {
      await excluirLembreteCalendario(event.id);
      setOk("Lembrete excluído.");
      await refreshCalendar();
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível excluir o lembrete."));
    }
  };
  return (
    <Shell
      title="Painel de tarefas"
      detail="Organize suas prioridades, acompanhe o andamento e mantenha os compromissos em um único lugar."
    >
      <Feedback error={error} ok={ok} />
      <section className={`${card} overflow-hidden p-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {view !== "calendario" && <Button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskForm({ titulo: "", descricao: "", prazo: "", prioridade: "MEDIA", publico: false, atribuido_para: "" });
                setFormType(view);
              }}
              className="h-10 gap-2 px-4 text-xs font-bold shadow-md shadow-primary/20"
            >
              <Plus size={16} /> Nova tarefa
            </Button>}
            <p className="hidden text-[11px] text-muted-foreground sm:block">
              {podeAtribuir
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

        <Dialog open={formType !== null} onOpenChange={(open) => { if (!open) setFormType(null); }}>
          <DialogContent className="max-w-xl rounded-lg">
            <DialogHeader>
              <DialogTitle>{editingTask ? "Editar tarefa" : formType === "lista" ? "Nova tarefa na lista" : "Nova tarefa no Kanban"}</DialogTitle>
              <DialogDescription>
                {podeAtribuir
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
              {podeAtribuir ? (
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
              {podeAtribuir && (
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
              <Button type="button" variant="outline" onClick={() => setFormType(null)}>
                Cancelar
              </Button>
              <Button type="button" disabled={busy} onClick={() => void createTask()} className="gap-2">
                <Plus size={14} /> {busy ? "Salvando..." : editingTask ? "Salvar alterações" : "Criar tarefa"}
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
                {view === "kanban" ? boardTasks.length : listTasks.length} tarefa(s) visível(is) para você.
              </p>
            </div>
            <span className="text-[11px] text-muted-foreground">
              <Bell size={13} className="mr-1 inline text-primary" />{" "}
              {notifications.filter((item) => !item.lido).length} não lida(s)
            </span>
          </div>
          {view === "kanban" ? (
            <KanbanBoard
              className="share-brasil-kanban h-[420px] max-h-[60vh]"
              columns={TAREFA_COLUMNS}
              tasks={boardTasks}
              onTasksChange={syncBoardTasks}
              onTaskMove={(task, status) => void persistBoardMove(task, status)}
              onCreateTask={(title, status) => void createBoardTask(title, status)}
              onOpenTask={(id) => { setComment(""); setSelectedTask(id); }}
              renderTaskActions={(boardTask) => {
                const task = tasks.find((item) => item.id === boardTask.id);
                if (!task) return null;
                const next = boardTask.status === "todo" ? "in_progress" : "done";
                return (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" aria-label={`Ações de ${task.titulo}`} className="rounded-md p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <MoreHorizontal size={18} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => {
                        setEditingTask(task);
                        setTaskForm({ titulo: task.titulo, descricao: task.descricao || "", prazo: task.prazo || "", prioridade: task.prioridade, publico: Boolean(task.publico), atribuido_para: task.atribuido_para[0] || "" });
                        setFormType("kanban");
                      }}>Editar</DropdownMenuItem>
                      {boardTask.status !== "done" && <DropdownMenuItem onSelect={() => void persistBoardMove(boardTask, next)}>
                        {next === "done" ? "Concluir tarefa" : "Mover para Em andamento"}
                      </DropdownMenuItem>}
                      {task.pode_excluir && <div className="p-2"><DeleteButton labels={deleteTaskLabels} onDelete={() => deleteTask(task)} /></div>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              }}
              people={boardPeople}
              labels={[]}
            />
          ) : listTasks.length ? (
            <ul className="divide-y divide-border">
              {listTasks.map((task) => {
                const done = task.status === "CONCLUIDA";
                const updating = updatingTasks.includes(task.id);
                return (
                  <li key={task.id} className="flex items-start gap-3 py-3">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={done}
                        disabled={updating}
                        onChange={(event) => void toggleListTask(task, event.target.checked)}
                        className="mt-1 size-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className={`block break-words text-sm font-semibold ${done ? "line-through text-muted-foreground" : ""}`}>
                          {task.titulo}
                        </span>
                        {task.descricao && <span className="mt-1 block text-xs text-muted-foreground">{task.descricao}</span>}
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {({ BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta", URGENTE: "Urgente" } as Record<string, string>)[task.prioridade] ?? task.prioridade}
                          {task.prazo && ` · Prazo: ${task.prazo.split("-").reverse().join("/")}`}
                        </span>
                      </span>
                    </label>
                    {(done || updating) && <StatusIcon status={updating ? "syncing" : "success"} decorative />}
                    {task.pode_excluir && (
                      <DeleteButton disabled={updating} labels={deleteTaskLabels} onDelete={() => deleteTask(task)} />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EstadoVazio label="Nenhuma tarefa visível" />
          )}
        </section>
      )}
      {activeTask && (
        <section className={`${card} p-4`}>
          <div className="flex items-center justify-between">
            <CabecalhoSecao
              icon={<MessageSquare size={15} />}
              title="Comentários da tarefa"
              detail="Os envolvidos recebem uma notificação a cada comentário."
            />
            <div className="flex items-center gap-2">
              {activeTask.pode_excluir && (
                <DeleteButton labels={deleteTaskLabels} onDelete={() => deleteTask(activeTask)} />
              )}
              <button
                type="button"
                aria-label="Fechar comentários"
                onClick={() => setSelectedTask(null)}
                className="text-muted-foreground"
              >
                <X size={15} />
              </button>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {activeTask.comentarios.map((item) => (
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
          editingEventId={editingEventId}
          openEventId={calendarEventToOpenId}
          onNotifiedEventOpened={clearCalendarEventToOpen}
          usuarioId={usuarioId}
          onEdit={startEditEvent}
          onCancelEdit={cancelEditEvent}
          onDelete={deleteEvent}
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
        <div className="mt-3 flex justify-center">
          <NotificationStack
            items={notifications.map((item) => ({
              id: item.id,
              title: item.mensagem,
              description: item.criado_em,
              trailing: item.lido ? null : <span className="text-primary">Nova</span>,
            }))}
            emptyLabel="Nenhuma notificação"
            collapsedLabel="Notificações"
            expandedLabel="Ver todas"
            labels={{
              collapsedAria: "{count} notificações. Expandir.",
              expandedAria: "{count} notificações. {label}.",
            }}
            onViewAll={() => setShowNotifications(true)}
          />
        </div>
        <Dialog open={showNotifications} onOpenChange={setShowNotifications}>
          <DialogContent className="max-h-[85dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Notificações</DialogTitle>
            </DialogHeader>
            <ul className="divide-y divide-border">
              {notifications.map((item) => (
                <li key={item.id} className="space-y-1 py-3 text-sm">
                  <p>{item.mensagem}</p>
                  <p className="text-xs text-muted-foreground">{item.criado_em}{item.lido ? " · Lida" : ""}</p>
                  {!item.lido && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => void markRead(item.id)}>
                      Marcar como lida
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      </section>
    </Shell>
  );
}

function LockIcon() {
  return <span className="text-primary">●</span>;
}

function tituloEvento(event: import("@/lib/colaborador-api").LembreteCalendario) {
  return event.origem === "ANIVERSARIO"
    ? event.titulo.replace(/^(?:anivers[aá]rios?\s*[:·–-]?\s*)+/i, "").trim()
    : event.titulo;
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
  editingEventId,
  openEventId,
  onNotifiedEventOpened,
  usuarioId,
  onEdit,
  onCancelEdit,
  onDelete,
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
  onCreate: () => Promise<boolean>;
  editingEventId: string | null;
  openEventId: string | null;
  onNotifiedEventOpened: () => void;
  usuarioId: string;
  onEdit: (event: import("@/lib/colaborador-api").LembreteCalendario) => void;
  onCancelEdit: () => void;
  onDelete: (event: import("@/lib/colaborador-api").LembreteCalendario) => Promise<void>;
  categoryName: string;
  categoryColor: string;
  setCategoryName: (value: string) => void;
  setCategoryColor: (value: string) => void;
  onCreateCategory: () => void;
}) {
  const [selectedEvent, setSelectedEvent] = useState<import("@/lib/colaborador-api").LembreteCalendario | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!openEventId) return;
    const event = events.find((item) => item.id === openEventId);
    if (!event) return;
    setSelectedEvent(event);
    onNotifiedEventOpened();
  }, [events, onNotifiedEventOpened, openEventId]);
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
      <div className="mt-4 grid min-w-0 gap-4 ">
        <div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-muted-foreground">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
              <span key={day} className="py-2">
                {day}
              </span>
            ))}
          </div>
          <div className="grid min-w-0 grid-cols-7 gap-1">
            {days.map((day) => {
              const dayEvents = events.filter(
                (event) => event.data === day.key,
              );
              return (
                <div
                  key={day.key}
                  className={`min-h-[84px] min-w-0 rounded-lg border p-1 sm:p-2 ${day.current ? "border-border/70 bg-background/30" : "border-border/30 bg-background/10 opacity-50"}`}
                >
                  <p className="text-[11px] font-bold">{day.date.getDate()}</p>
                  <div className="mt-2 space-y-1">
                    {dayEvents.map((event) => (
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(event)}
                        key={event.id}
                        className={`block w-full truncate rounded px-1.5 py-1 text-[11px] font-semibold ${event.origem === "ANIVERSARIO" ? "ring-1 ring-amber-400/30" : ""}`}
                        style={{
                          backgroundColor: `${event.categoria_cor || "#2fb9a7"}22`,
                          color: event.categoria_cor || "#2fb9a7",
                        }}
                        title={event.descricao || event.titulo}
                      >
                        {event.origem === "ANIVERSARIO" ? <Cake size={12} className="mr-1 inline" aria-hidden="true" /> : event.hora ? `${event.hora} ` : ""}
                        {tituloEvento(event)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <CenterMorphModal open={creating} onOpenChange={(open) => { setCreating(open); if (!open && editingEventId) onCancelEdit(); }} labels={{ close: "Fechar", dismiss: "Fechar formulário" }}>
          <CenterMorphModalTrigger><Button type="button" className="w-fit">Novo evento</Button></CenterMorphModalTrigger>
          <CenterMorphModalContent ariaLabel="Criar evento" closeButtonLabel="Fechar" className="event-modal max-h-[calc(100dvh-3rem)] w-full min-w-0 max-w-xl overflow-x-hidden overflow-y-auto">
          <div className="min-w-0 p-4 sm:p-6">
          <h2 className="pr-10 text-lg font-semibold">{editingEventId ? "Editar lembrete" : "Novo evento"}</h2>
          <div className="event-form mt-4 grid min-w-0 gap-3">
            <Input
              aria-label="Título do evento"
              placeholder="Título"
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className={field}
            />
            <Textarea
              aria-label="Descrição do evento"
              placeholder="Descrição"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              className="min-h-[58px] bg-background/70 text-xs"
            />
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm">Data
            <Input
              aria-label="Data do evento"
              type="date"
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
              className={field}
            />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">Horário
            <Input
              aria-label="Horário do evento"
              type="time"
              value={form.hora}
              onChange={(e) => setForm({ ...form, hora: e.target.value })}
              className={field}
            />
            </label>
            </div>
            <Select
              value={form.visibilidade}
              onValueChange={(nextValue) =>
                setForm({ ...form, visibilidade: nextValue })
              }
            >
              <SelectTrigger aria-label="Visibilidade do lembrete" className={field}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[110]">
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
              <SelectContent className="z-[110]">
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
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  if (await onCreate()) setCreating(false);
                } finally { setSaving(false); }
              }}
              className="h-9 w-full text-xs"
            >
              <CalendarDays size={14} className="mr-1.5" /> {editingEventId ? "Salvar alterações" : "Salvar lembrete"}
            </Button>
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-[11px] font-bold">Nova categoria</p>
            <div className="event-form mt-2 flex min-w-0 gap-2">
              <Input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Pessoal, reunião..."
                className="h-11 min-w-0 flex-1 text-base sm:text-sm"
              />
              <Input
                type="color"
                value={categoryColor}
                onChange={(e) => setCategoryColor(e.target.value)}
                className="h-11 w-11 shrink-0 p-1"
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
          </CenterMorphModalContent>
        </CenterMorphModal>
      </div>
      <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => { if (!open) setSelectedEvent(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{selectedEvent && (selectedEvent.origem === "ANIVERSARIO" ? `Aniversário de ${tituloEvento(selectedEvent)}` : selectedEvent.titulo)}</DialogTitle></DialogHeader>
          {selectedEvent && <div className="space-y-3 text-sm">
            <p>{selectedEvent.data.split("-").reverse().join("/")}{selectedEvent.hora ? ` · ${selectedEvent.hora}` : " · Dia inteiro"}</p>
            <p className="whitespace-pre-wrap break-words">{selectedEvent.descricao || "Sem descrição"}</p>
            {selectedEvent.origem !== "ANIVERSARIO" && <p>{selectedEvent.categoria_nome || "Sem categoria"}</p>}
            <p>{selectedEvent.visibilidade === "TODOS" ? "Público" : "Privado"}</p>
            {selectedEvent.origem === "ANIVERSARIO" && <p>Recorrência anual</p>}
            {selectedEvent.origem !== "ANIVERSARIO" && selectedEvent.usuario_id === usuarioId && <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="h-8 text-xs" onClick={() => { onEdit(selectedEvent); setSelectedEvent(null); setCreating(true); }}>Editar</Button>
              <Button type="button" variant="destructive" className="h-8 text-xs" onClick={() => { const evento = selectedEvent; setSelectedEvent(null); void onDelete(evento); }}>Excluir</Button>
            </div>}
          </div>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
