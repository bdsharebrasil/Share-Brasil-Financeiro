import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Ban,
  Building2,import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Ban,
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  CircleFadingArrowUpIcon,
  Clock,
  Edit3,
  FileText,
  Fuel,
  MapPin,
  MoreVertical,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { userFacingMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OriginButton } from "@/components/ui/origin-button";
import { AnimatedToastStack, useAnimatedToastStack } from "@/components/motion/animated-toast-stack";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EstadoVazio } from "@/components/dashboard/ComponentesDashboard";
import { abastecimentoCorrespondeBusca } from "@/lib/abastecimento-busca";
import {
  chaveDuplicidadeAbastecimento,
  identificarDuplicadosAbastecimento,
} from "@/lib/abastecimento-duplicados";
import {
  anexarArquivoAbastecimento,
  atualizarAbastecimento,
  atualizarFornecedorAbastecimento,
  baixarArquivoAbastecimento,
  buscarAbastecimentoOpcoes,
  buscarAbastecimentos,
  buscarNumerosVooAeronave,
  criarAbastecimento,
  criarFornecedorAbastecimento,
  excluirAbastecimento,
  type Abastecimento,
  type AbastecimentoOpcoes,
  type FornecedorCombustivel,
  type NumeroVooOpcao,
} from "@/lib/colaborador-api";

/* ============================================================
 * Estilos
 * ========================================================== */
const card =
  "rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#0C131B]";
const fieldControl =
  "campo h-10 rounded-[var(--app-control-radius)] border-[hsl(var(--input))] bg-[hsl(var(--card))] font-semibold text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-0";
const fieldLabel = "text-xs font-bold text-[hsl(var(--foreground))]";
const selectNativo =
  "h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-[#0C131B] dark:text-slate-200";
const gradePastas = "mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const gradeSimples = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";

/* ============================================================
 * Utilitários
 * ========================================================== */
type TipoAnexo = "comanda" | "nota" | "boleto";
type TipoArquivo = TipoAnexo | "comprovante";
const filtrosStatusPasta = [
  { value: "", label: "Todos" },
  { value: "pago", label: "Pago" },
  { value: "aberto", label: "Aberto" },
  { value: "rateio", label: "Em rateio" },
  { value: "cancelado", label: "Cancelado" },
];
const filtrosTipoVoo = [
  { value: "", label: "Todos" },
  { value: "vinculado", label: "Vinculados" },
  { value: "emprestimo", label: "Empréstimos" },
];

type StatusVisual = "pago" | "aberto" | "rateio" | "cancelado";

const FILTROS_CONSULTA = {
  inicio: "",
  fim: "",
  aeronave_id: "",
  fornecedor_id: "",
  status: "",
  valor_min: "",
  valor_max: "",
  busca: "",
};

/** Data de hoje no fuso local (toISOString usa UTC e adianta o dia à noite). */
const hojeLocal = () => {
  const agora = new Date();
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const money = (value?: number | null) =>
  Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value?: string | null) =>
  value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const litrosTexto = (value: number) =>
  `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`;
const isTrueFlag = (value: unknown) =>
  value === true ||
  value === 1 ||
  ["1", "true", "sim", "yes"].includes(String(value).trim().toLowerCase());

const nomeMes = (mes: string) => {
  const nome = new Date(2000, Number(mes) - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
};
const nomeMesAno = (chave: string) =>
  /^\d{4}-\d{2}$/.test(chave) ? `${nomeMes(chave.slice(5, 7))} de ${chave.slice(0, 4)}` : "Sem data";

function statusVisual(record: Abastecimento): StatusVisual {
  const status = String(record.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (status === "pago") return "pago";
  if (status === "cancelado") return "cancelado";
  if (status === "rateio" || status === "em_rateio" || isTrueFlag(record.rateio_entre_cotistas)) {
    return "rateio";
  }
  return "aberto";
}

function cotistasDoRegistro(record: Abastecimento): string[] {
  const ids = [record.cliente_id, record.socio_id, ...(record.cotista_ids || [])];
  return Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
}

/** Soma litros e valor, ignorando lançamentos cancelados. */
function somar(registros: Abastecimento[]) {
  return registros.reduce(
    (total, item) => {
      if (statusVisual(item) === "cancelado") return total;
      return {
        litros: total.litros + Number(item.litros || 0),
        valor: total.valor + Number(item.valor_total || 0),
      };
    },
    { litros: 0, valor: 0 }
  );
}

type GrupoMes = { chave: string; registros: Abastecimento[] };
type GrupoAeronave = {
  chave: string;
  matricula: string;
  registros: Abastecimento[];
  meses: GrupoMes[];
};

/** Aeronave → mês/ano (mais recente primeiro) → registros. */
function agruparPorAeronaveEMes(registros: Abastecimento[]): GrupoAeronave[] {
  const aeronaves = new Map<string, { matricula: string; registros: Abastecimento[] }>();
  registros.forEach((item) => {
    const matricula = item.matricula_registro || "Sem aeronave";
    const grupo = aeronaves.get(matricula) || { matricula, registros: [] };
    grupo.registros.push(item);
    aeronaves.set(matricula, grupo);
  });

  return Array.from(aeronaves.entries())
    .map(([chave, grupo]) => {
      const meses = new Map<string, Abastecimento[]>();
      [...grupo.registros]
        .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
        .forEach((item) => {
          const mes = String(item.data || "").slice(0, 7);
          meses.set(mes, [...(meses.get(mes) || []), item]);
        });
      return {
        chave,
        ...grupo,
        meses: Array.from(meses.entries()).map(([mes, itens]) => ({ chave: mes, registros: itens })),
      };
    })
    .sort((a, b) => a.matricula.localeCompare(b.matricula));
}

/* ============================================================
 * Formulário: valores iniciais
 * ========================================================== */
const novoForm = () => ({
  abastecimento_id: "",
  aeronave_id: "",
  data: hojeLocal(),
  tipo_combustivel: "JET A1",
  trecho: "",
  local: "",
  numero_comanda: "",
  numero_nf: "",
  litros: "",
  valor_unitario: "",
  valor_total: "",
  desconto: "",
  fornecedor_id: "",
  status: "pendente",
  observacao: "",
  forma_pagamento: "",
  data_vencimento_boleto: "",
  lancamento_diario_id: "",
  data_pagamento: "",
  voo_emprestado: false,
  rateio_entre_cotistas: false,
  numero_voo: "",
});

type Form = ReturnType<typeof novoForm>;
type Arquivos = Record<TipoAnexo, File | null>;
const semArquivos = (): Arquivos => ({ comanda: null, nota: null, boleto: null });

/* ============================================================
 * Componentes pequenos
 * ========================================================== */
function StatusAbastecimentoTag({ record }: { record: Abastecimento }) {
  const estilo = {
    pago: { label: "Pago", Icon: CheckCircle2, text: "text-[#15803D] dark:text-[#2EE076]", bg: "bg-[#16C75E]/10 border-[#16C75E]/25" },
    rateio: { label: "Em rateio", Icon: RefreshCw, text: "text-[#003D6B] dark:text-[#38BDF8]", bg: "bg-sky-500/10 border-sky-500/25" },
    aberto: { label: "Aberto", Icon: Clock, text: "text-amber-700 dark:text-[#E6B84C]", bg: "bg-amber-500/10 border-amber-500/25" },
    cancelado: { label: "Cancelado", Icon: Ban, text: "text-slate-600 dark:text-slate-300", bg: "bg-slate-500/10 border-slate-500/25" },
  };
  const { label, Icon, text, bg } = estilo[statusVisual(record)];

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${bg}`}>
        {label}
      </span>
    </span>
  );
}

function FuelPumpGlyph({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="6"
        y="5"
        width="16"
        height="26"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <rect
        x="9.5"
        y="8.5"
        width="9"
        height="6.5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M3.5 31H24.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M22 18.5H23.5C24.8 18.5 25.5 19.4 25.5 20.6V24.8C25.5 26.8 27.1 28.2 29 28.2C30.9 28.2 32.2 26.8 32.2 24.8V14.2L28.5 10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29.4 13.8L32.2 14.2L30.8 17.5C29.8 17.1 29.2 16 29.4 14.8V13.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function FuelFolderGlassCard({
  clientName,
  aircraftList = [],
  liters = 0,
  year,
  totalValue = 0,
  count = 0,
  openCount = 0,
  fillPct = 0,
  isOpen = false,
  onClick,
}: {
  clientName: string;
  aircraftList?: string[];
  liters?: number;
  year: number;
  totalValue?: number;
  count?: number;
  openCount?: number;
  fillPct?: number;
  isOpen?: boolean;
  onClick: () => void;
}) {
  const safeLiters = Number.isFinite(Number(liters)) ? Number(liters) : 0;
  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0;
  const safeOpenCount = Number.isFinite(Number(openCount)) ? Number(openCount) : 0;
  const clampedFill = Math.max(8, Math.min(100, Number(fillPct) || 0));
const accentColor = openCount > 0 ? '#E6B84C' : '#2EE076';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isOpen}
      aria-label={`Abrir pasta ${clientName}`}
      className="group relative w-full cursor-pointer rounded-2xl pt-5 text-left transition-transform duration-200 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003D6B] dark:focus-visible:ring-[#2EE076]"
    >
      {/* Corpo traseiro da pasta + aba superior com borda definitiva */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-2">
        <div className="flex h-6 w-[48%] items-center rounded-t-xl border border-b-0 border-[#003D6B]/45 bg-slate-100 px-3 dark:border-[#2EE076]/45 dark:bg-[#132234]/95">
          <span className="truncate font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-200">
            {aircraftList.join(" · ") || "FROTA"}
          </span>
        </div>
        <div className="h-[calc(100%-1.5rem)] w-full rounded-tr-2xl rounded-b-2xl border border-[#003D6B]/35 bg-[rgba(248,248,71,0.9)] dark:border-[#2EE076]/35 dark:bg-transparent" />
      </div>

      {/* Folha interna de NF (só move no hover) */}
      <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex h-8 items-center justify-between rounded-t-lg border border-[#003D6B]/25 bg-white px-3 transition-transform duration-200 ease-out group-hover:-translate-y-2 dark:border-white/20 dark:bg-white/[0.14]">
        <div className="flex items-center gap-1.5">
          <span className="h-1 w-7 rounded-full bg-slate-400 dark:bg-white/35" />
          <span className="h-1 w-4 rounded-full bg-slate-300 dark:bg-white/20" />
        </div>
        <span className="font-mono text-[9px] font-semibold text-slate-600 dark:text-slate-200">
          {safeCount} {safeCount === 1 ? "NF" : "NFs"}
        </span>
      </div>

      {/* Frente da pasta com borda definitiva */}
      <div
        className={`relative flex min-h-[146px] flex-col justify-between overflow-hidden rounded-2xl border bg-[rgba(213,231,238,1)] p-5 dark:bg-[#0F1B2B]/95 ${
          isOpen
            ? "border-[#1f98a1] ring-1 ring-[#1f98a1]/40 dark:border-[#2EE076] dark:ring-[#2EE076]/40"
            : "border-[rgba(19,112,119,0.69)] dark:border-[#2EE076]/45"
        } shadow-[0_8px_20px_-10px_rgba(0,61,107,0.22)] dark:shadow-[0_14px_30px_-12px_rgba(0,0,0,0.65)]`}
      >
        <FuelPumpGlyph className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-24 text-[#003D6B]/[0.08] dark:text-white/[0.06]" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {clientName}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium">
              {safeOpenCount > 0 ? (
                <span className="text-amber-700 dark:text-[#E6B84C]">
                  {safeOpenCount} em aberto
                </span>

              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  {safeCount > 0 ? "Sem pendências" : "Pasta vazia"}
                </span>
              )}
            </p>
          </div>

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#003D6B]/25 bg-slate-50 text-[#003D6B] dark:border-white/[0.14] dark:bg-white/[0.06] dark:text-[#2EE076]">
            <FuelPumpGlyph
              className={`h-5 w-5 ${
                safeOpenCount > 0
                  ? "text-amber-600 dark:text-[#E6B84C]"
                  : "text-[#003D6B] dark:text-[#2EE076]"
              }`}
            />
          </span>
        </div>

        <div className="relative z-10 mt-5 space-y-2.5">
          <div className="flex items-end justify-between gap-2 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Volume / {String(year).slice(-2)}
              </div>
              <div className="mt-0.5 text-base leading-tight font-semibold text-slate-900 dark:text-white">
                {safeLiters.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} L
              </div>
            </div>
            <div>
            </div>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.1]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${safeCount > 0 ? clampedFill : 0}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>
      </div>
    </button>
  );
}

/* ============================================================
 * Pasta simples (aeronave e mês)
 * ========================================================== */
function FolderCard({
  name,
  description,
  count,
  duplicates = 0,
  onClick,
}: {
  name: string;
  description: string;
  count: number;
  duplicates?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[158px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-background/40 p-4 text-center transition-all duration-200 hover:border-primary/40 hover:bg-primary/[0.03] focus:outline-none focus:ring-2 focus:ring-primary/30"
    >
      <div aria-hidden="true" className="relative h-[52px] w-[58px] shrink-0">
        <div className="absolute left-[2px] top-0 h-[15px] w-[27px] rounded-t-[5px] bg-[#159bd3]" />
        <div className="absolute bottom-[2px] left-0 h-[39px] w-[58px] rounded-[3px_3px_6px_6px] bg-gradient-to-b from-[#19a8df] to-[#078ac5] shadow-[0_4px_8px_rgba(0,0,0,0.20)] transition-transform duration-200 group-hover:-translate-y-[1px]" />
        <div className="absolute bottom-[7px] left-[6px] h-[29px] w-[49px] rounded-[2px_2px_4px_4px] bg-gradient-to-b from-[#25b1e8] to-[#0b96d0] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200 group-hover:brightness-110" />
        <div className="absolute left-[15px] top-[7px] h-[8px] w-[40px] rounded-[2px] bg-[#3db7e7] opacity-90" />
      </div>
      <span className="flex max-w-full items-center justify-center gap-1.5 text-sm font-semibold text-foreground">
        {duplicates > 0 && (
          <span
            title={`${duplicates} lançamentos duplicados`}
            className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-amber-500/50 bg-amber-500/15 px-1.5 text-[11px] font-bold tabular-nums text-amber-700 dark:text-amber-300"
          >
            {duplicates}
            <span className="sr-only"> lançamentos duplicados em </span>
          </span>
        )}
        <span className="truncate">{name}</span>
      </span>
      <span className="block max-w-full truncate text-xs text-muted-foreground">{description}</span>
      <span className="text-[11px] text-muted-foreground">
        {count} {count === 1 ? "documento" : "documentos"}
      </span>
    </button>
  );
}

function AttachmentNumber({
  record,
  type,
  onPreview,
  className = "",
}: {
  record: Abastecimento;
  type: "comanda" | "nota" | "boleto";
  onPreview: (id: string, type: "comanda" | "nota" | "boleto") => void;
  className?: string;
}) {
  const fileUrl =
    type === "comanda"
      ? record.comanda_url
      : type === "nota"
        ? record.nota_url
        : record.boleto_url;
  const number = type === "comanda" ? record.numero_comanda : type === "nota" ? record.numero_nf : "";
  const label = number || (fileUrl ? "Ver" : "—");
  if (!fileUrl) {
    return (
      <span title={label} className={`font-semibold ${className}`}>
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      title={`Abrir anexo ${type === "comanda" ? "da comanda" : type === "nota" ? "da nota fiscal" : "do boleto"}: ${label}`}
      onClick={() => void onPreview(record.id, type)}
      className={`font-extrabold text-[var(--app-info)] underline decoration-[var(--app-info-line)] underline-offset-2 hover:opacity-80 ${className}`}
    >
      {label}
    </button>
  );
}

function AbastecimentoLinhaCotista({
  record,
  onEdit,
  onDelete,
  selected,
  onToggleSelect,
  deletingSelected,
  onUpload,
  onPreview,
  onAbrirDiario,
}: {
  record: Abastecimento;
  onEdit: (record: Abastecimento) => void;
  onDelete: (id: string) => void;
  selected: boolean;
  onToggleSelect: (id: string, selected: boolean) => void;
  deletingSelected: boolean;
  onUpload: (id: string, type: TipoArquivo, file?: File) => void;
  onPreview: (id: string, type: TipoArquivo) => void;
  onAbrirDiario?: (record: Abastecimento) => void;
}) {
  const comandaInputRef = useRef<HTMLInputElement>(null);
  const notaInputRef = useRef<HTMLInputElement>(null);
  const boletoInputRef = useRef<HTMLInputElement>(null);
  const recordLabel =
    record.numero_comanda || record.numero_nf || record.numero_voo || date(record.data);
  const vinculadoDiario = Boolean(record.lancamento_diario_id);

  return (
    <tr
      aria-selected={selected}
      className={`transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
        selected ? "bg-sky-50 dark:bg-white/[0.06]" : ""
      }`}
    >
      <td className="px-2 py-3 text-center">
        <input
          type="checkbox"
          aria-label={`Selecionar abastecimento ${recordLabel}`}
          checked={selected}
          disabled={deletingSelected}
          onChange={(event) => onToggleSelect(record.id, event.target.checked)}
          className="h-4 w-4 accent-[#003D6B] dark:accent-[#2EE076]"
        />
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-mono tabular-nums text-slate-900 dark:text-white">
        {date(record.data)}
      </td>
      <td className="px-3 py-3 font-mono tabular-nums text-slate-900 dark:text-white">
        {vinculadoDiario ? (
          <button
            type="button"
            onClick={() => onAbrirDiario?.(record)}
            title="Abrir lançamento no Diário de Bordo"
            aria-label={`Abrir lançamento do abastecimento ${recordLabel} no Diário de Bordo`}
            className="cursor-pointer break-words text-left text-sm font-bold leading-tight text-amber-700 underline decoration-amber-500 decoration-2 underline-offset-2 hover:opacity-80 dark:text-amber-300"
          >
            {record.numero_voo || "Ver no Diário"}
          </button>
        ) : (
          <div
            title={record.numero_voo || undefined}
            className="break-words text-sm leading-tight"
          >
            {record.numero_voo || "—"}
          </div>
        )}
        {record.matricula_registro && (
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            {record.matricula_registro}
          </div>
        )}
      </td>
      <td className="px-3 py-3">
        <div className="max-w-[220px] truncate font-mono font-semibold text-slate-900 dark:text-white">
          {record.aerodromo_nome || record.local || "—"}
        </div>
        <div className="max-w-[220px] truncate text-[11px] text-slate-500 dark:text-slate-400">
          {record.aerodromo_icao ? `${record.aerodromo_icao}` : "ICAO não informado"}
        </div>
      </td>
      <td className="px-3 py-3" title={record.trecho || undefined}>
        <div className="max-w-[180px] truncate font-medium text-slate-700 dark:text-slate-300">
          {record.trecho || "—"}
        </div>
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.comanda_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="comanda"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar comanda"
              title="Anexar imagem da comanda"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => comandaInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.nota_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="nota"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar nota fiscal"
              title="Anexar nota fiscal"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => notaInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.boleto_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="boleto"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar boleto"
              title="Anexar boleto"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => boletoInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
        <div className={vinculadoDiario ? "font-black text-yellow-500 dark:text-yellow-300" : "font-semibold text-slate-900 dark:text-white"}>
          {Number(record.litros || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1 })} L
        </div>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
        {record.valor_unitario ? `${money(record.valor_unitario)}/L` : "—"}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
        {money(record.valor_total)}
      </td>
      <td className="px-3 py-3">
        <StatusAbastecimentoTag record={record} />
      </td>

      <td className="px-2 py-3">
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Ações do abastecimento ${recordLabel}`}
                title="Ações"
                disabled={deletingSelected}
                className="btn min-h-0 p-1.5"
              >
                <MoreVertical size={14} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" collisionPadding={12} className="w-40">
              <DropdownMenuItem onSelect={() => onEdit(record)} className="gap-2 text-xs font-bold">
                <Edit3 size={13} /> Editar
              </DropdownMenuItem>
              {!record.comanda_url && (
                <DropdownMenuItem
                  onSelect={() => comandaInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar comanda
                </DropdownMenuItem>
              )}
              {!record.nota_url && (
                <DropdownMenuItem
                  onSelect={() => notaInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar NF
                </DropdownMenuItem>
              )}
              {!record.boleto_url && (
                <DropdownMenuItem
                  onSelect={() => boletoInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar boleto
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => onDelete(record.id)}
                className="gap-2 text-xs font-bold text-[var(--app-danger)] focus:text-[var(--app-danger)]"
              >
                <Trash2 size={13} /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <input
          ref={comandaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "comanda", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={notaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "nota", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={boletoInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "boleto", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </td>
    </tr>
  );
}

/* ============================================================
 * Tela principal
 * ========================================================== */
const FILTROS_PASTA = { ano: "", status: "", tipo: "", busca: "" };

export default function ControleAbastecimento({
  aoVoltar,
  initialRecordId,
  aoAbrirLancamentoDiario,
}: {
  aoVoltar?: () => void;
  initialRecordId?: string;
  aoAbrirLancamentoDiario?: (destino: { lancamentoId: string; aeronaveId?: string; ano?: number; mes?: number }) => void;
}) {
  const [tab, setTab] = useState<"registros" | "fornecedores">("registros");
  const [options, setOptions] = useState<AbastecimentoOpcoes | null>(null);
  const [records, setRecords] = useState<Abastecimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [buscaCliente, setBuscaCliente] = useState("");
  const [filtros, setFiltros] = useState(FILTROS_PASTA);
  const [aeronaveSel, setAeronaveSel] = useState<string | null>(null);
  const [mesSel, setMesSel] = useState<string | null>(null);
  const [somenteDuplicados, setSomenteDuplicados] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());
  const [excluindo, setExcluindo] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<Form>(novoForm);
  const [files, setFiles] = useState<Arquivos>(semArquivos);
  const [editing, setEditing] = useState<Abastecimento | null>(null);
  const [persistedId, setPersistedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [voos, setVoos] = useState<NumeroVooOpcao[]>([]);
  const [preview, setPreview] = useState<{ url: string; mime: string; tipo: string } | null>(null);

  const initialOpened = useRef(false);
  const loadRequestId = useRef(0);
  const anoAtual = new Date().getFullYear();

  const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack({ limit: 1 });
  const notifySuccess = useCallback(
    (title: string) => showToast({ title, status: "success" }),
    [showToast]
  );
  const notifyError = useCallback(
    (title: string) => showToast({ title, status: "error" }),
    [showToast]
  );

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    try {
      const [op, list] = await Promise.all([
        buscarAbastecimentoOpcoes(),
        buscarAbastecimentos(FILTROS_CONSULTA),
      ]);
      if (requestId !== loadRequestId.current) return;
      setOptions({
        clientes: op?.clientes || [],
        socios: op?.socios || [],
        aeronaves: op?.aeronaves || [],
        fornecedores: op?.fornecedores || [],
        trechos_diario: op?.trechos_diario || [],
        diarios: op?.diarios || [],
        aerodromos: op?.aerodromos || [],
      });
      setRecords(list?.abastecimentos || []);
    } catch (reason) {
      if (requestId === loadRequestId.current)
        notifyError(userFacingMessage(reason, "Não foi possível carregar os abastecimentos."));
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    void load();
  }, [load]);

  /* Voos e trechos do diário da aeronave escolhida no formulário */
  useEffect(() => {
    setVoos([]);
    if (!formOpen || !form.aeronave_id) return;
    let ativo = true;

    void buscarNumerosVooAeronave(form.aeronave_id)
      .then((resposta) => {
        if (ativo) setVoos(resposta.voos || []);
      })
      .catch((reason) => {
        if (ativo) notifyError(userFacingMessage(reason, "Não foi possível buscar os números de voo."));
      });

    void buscarAbastecimentoOpcoes(form.aeronave_id)
      .then((op) => {
        if (ativo)
          setOptions(
            (atual) =>
              atual && {
                ...atual,
                diarios: op?.diarios || [],
                trechos_diario: op?.trechos_diario || [],
              }
          );
      })
      .catch((reason) => {
        if (ativo) notifyError(userFacingMessage(reason, "Não foi possível buscar o diário de bordo."));
      });

    return () => {
      ativo = false;
    };
  }, [form.aeronave_id, formOpen, notifyError]);

  /* ---------- Pastas ---------- */
  const cotistas = useMemo(() => {
    const nomes = new Map<string, string>();
    [...(options?.clientes || []), ...(options?.socios || [])].forEach((c) => {
      if (c.id) nomes.set(c.id, c.nome || "");
    });
    records.forEach((r) => {
      cotistasDoRegistro(r).forEach((id) => {
        if (nomes.get(id)) return;
        const nome = id === r.cliente_id ? r.cliente_nome : id === r.socio_id ? r.socio_nome : "";
        nomes.set(id, nome || "");
      });
    });

    return Array.from(nomes.entries())
      .map(([id, nome]) => {
        const registros = records.filter((r) => cotistasDoRegistro(r).includes(id));
        return {
          id,
          nome: nome || "Cotista sem nome",
          quantidade: registros.length,
          litros: somar(registros.filter((r) => String(r.data || "").startsWith(String(anoAtual)))).litros,
          abertos: registros.filter((r) => ["aberto", "rateio"].includes(statusVisual(r))).length,
          aeronaves: Array.from(
            new Set(registros.map((r) => r.matricula_registro).filter((m): m is string => Boolean(m)))
          ),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [options, records, anoAtual]);

  const cotistasFiltrados = useMemo(() => {
    const consulta = buscaCliente.trim();
    if (!consulta) return cotistas;
    return cotistas.filter(
      (c) =>
        abastecimentoCorrespondeBusca({ nome: c.nome }, consulta) ||
        records.some(
          (r) => cotistasDoRegistro(r).includes(c.id) && abastecimentoCorrespondeBusca(r, consulta)
        )
    );
  }, [cotistas, records, buscaCliente]);

  const maxLitros = Math.max(1, ...cotistas.map((c) => c.litros));
  const cotista = cotistas.find((c) => c.id === clienteId);

  /* ---------- Pasta aberta ---------- */
  const registrosCotista = useMemo(
    () => (clienteId ? records.filter((r) => cotistasDoRegistro(r).includes(clienteId)) : []),
    [records, clienteId]
  );
  const temEmprestimo = registrosCotista.some((r) => isTrueFlag(r.voo_emprestado));
  const duplicados = useMemo(
    () => identificarDuplicadosAbastecimento(registrosCotista),
    [registrosCotista]
  );

  const registrosVisiveis = useMemo(
    () =>
      registrosCotista.filter((r) => {
        const data = String(r.data || "");
        return (
          (!filtros.ano || data.slice(0, 4) === filtros.ano) &&
          (!filtros.status || statusVisual(r) === filtros.status) &&
          (!filtros.tipo || isTrueFlag(r.voo_emprestado) === (filtros.tipo === "emprestimo")) &&
          (!filtros.busca.trim() || abastecimentoCorrespondeBusca(r, filtros.busca)) &&
          (!somenteDuplicados || duplicados.has(chaveDuplicidadeAbastecimento(r)))
        );
      }),
    [registrosCotista, filtros, somenteDuplicados, duplicados]
  );
  const grupos = useMemo(() => agruparPorAeronaveEMes(registrosCotista), [registrosCotista]);

  /* Com mais de uma aeronave, o avião é escolhido antes do mês. */
  const variasAeronaves =
    new Set(registrosCotista.map((r) => r.matricula_registro || "Sem aeronave")).size > 1;
  const grupoAeronave = variasAeronaves ? grupos.find((g) => g.chave === aeronaveSel) : grupos[0];
  const grupoMes = grupoAeronave?.meses.find((m) => m.chave === mesSel);
  const idsMes = new Set(grupoMes?.registros.map((r) => r.id));
  const registrosTabela = registrosVisiveis.filter((r) => idsMes.has(r.id));
  const totais = registrosTabela.reduce(
    (soma, r) => ({
      litros: soma.litros + Number(r.litros || 0),
      valor: soma.valor + Number(r.valor_total || 0),
    }),
    { litros: 0, valor: 0 }
  );
  const totaisMes = somar(grupoMes?.registros || []);
  const codigoClienteSelecionado =
    options?.clientes.find((c) => c.id === clienteId)?.codigo_cliente ?? "";
  const visibleRecordIds = registrosTabela.map((r) => r.id);
  const allVisibleRecordsSelected =
    visibleRecordIds.length > 0 && visibleRecordIds.every((id) => selecionados.has(id));
  const someVisibleRecordsSelected = visibleRecordIds.some((id) => selecionados.has(id));
  const selectVisibleRecords = (marcado: boolean) => selecionar(visibleRecordIds, marcado);
  const selectAllRecordsRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input) input.indeterminate = someVisibleRecordsSelected && !allVisibleRecordsSelected;
    },
    [someVisibleRecordsSelected, allVisibleRecordsSelected]
  );
  const duplicadosNoMes =
    grupoMes?.registros.filter((r) => duplicados.has(chaveDuplicidadeAbastecimento(r))).length ?? 0;

  /* Só permanece selecionado o que está na tabela aberta. */
  const idsTabela = registrosTabela.map((r) => r.id).join("|");
  useEffect(() => {
    const visiveis = new Set(idsTabela.split("|"));
    setSelecionados((atual) => {
      const proximo = new Set([...atual].filter((id) => visiveis.has(id)));
      return proximo.size === atual.size ? atual : proximo;
    });
  }, [idsTabela]);

  const selecionar = (ids: string[], marcado: boolean) =>
    setSelecionados((atual) => {
      const proximo = new Set(atual);
      ids.forEach((id) => (marcado ? proximo.add(id) : proximo.delete(id)));
      return proximo;
    });

  const setFiltro = (chave: keyof typeof FILTROS_PASTA, valor: string) =>
    setFiltros((atual) => ({ ...atual, [chave]: valor }));

  /* ---------- Formulário ---------- */
  const setField = (key: keyof Form, value: string | boolean) => {
    setForm((atual) => {
      const next = { ...atual, [key]: value };
      if (key === "litros" || key === "valor_unitario") {
        const litros = Number(next.litros);
        const unitario = Number(next.valor_unitario);
        if (litros > 0 && unitario > 0) next.valor_total = (litros * unitario).toFixed(2);
      }
      return next;
    });
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setPersistedId(null);
    setFiles(semArquivos());
    setForm(novoForm());
  };

  const abrirPasta = (id: string) => {
    const consulta = buscaCliente.trim();
    const achouRegistro =
      Boolean(consulta) &&
      records.some(
        (r) => cotistasDoRegistro(r).includes(id) && abastecimentoCorrespondeBusca(r, consulta)
      );
    closeForm();
    setFiltros({ ...FILTROS_PASTA, busca: achouRegistro ? consulta : "" });
    setSomenteDuplicados(false);
    setAeronaveSel(null);
    setMesSel(null);
    setClienteId(id);
  };

  const editRecord = useCallback((item: Abastecimento) => {
    const valores = Object.fromEntries(
      Object.entries(item)
        .filter(([key]) => key in novoForm())
        .map(([key, value]) => [
          key,
          key === "voo_emprestado" || key === "rateio_entre_cotistas"
            ? isTrueFlag(value)
            : String(value ?? ""),
        ])
    );
    const ids = cotistasDoRegistro(item);
    setClienteId((atual) => (atual && ids.includes(atual) ? atual : ids[0] || null));
    setForm({ ...novoForm(), ...valores } as Form);
    setAeronaveSel(item.matricula_registro || "Sem aeronave");
    setMesSel(String(item.data || "").slice(0, 7));
    setFiles(semArquivos());
    setEditing(item);
    setPersistedId(item.id);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (!initialRecordId || loading || initialOpened.current) return;
    initialOpened.current = true;
    const item = records.find((r) => r.id === initialRecordId);
    if (item) editRecord(item);
    else notifyError("O abastecimento pendente não foi encontrado no controle.");
  }, [editRecord, initialRecordId, loading, notifyError, records]);

  const save = async () => {
    const litros = Number(form.litros);
    const valorTotal = Number(form.valor_total || litros * Number(form.valor_unitario || 0));
    if (!form.data || !form.local || !form.aeronave_id || !(litros > 0) || !(valorTotal > 0)) {
      notifyError("Informe data, local, aeronave, litros e valor total válidos.");
      return;
    }
    if (form.status === "pago" && !form.data_pagamento) {
      notifyError("Informe a data do pagamento para um abastecimento pago.");
      return;
    }

    setSaving(true);
    try {
      const ehSocio = Boolean(options?.socios.some((s) => s.id === clienteId));
      const payload = {
        ...form,
        abastecimento_id: undefined,
        /* Na edição o responsável original é preservado. */
        cliente_id: editing ? editing.cliente_id || null : ehSocio ? null : clienteId,
        socio_id: editing ? editing.socio_id || null : ehSocio ? clienteId : null,
        litros,
        valor_unitario: Number(form.valor_unitario || valorTotal / litros),
        valor_total: valorTotal,
        desconto: form.desconto ? Number(form.desconto) : null,
      };

      let recordId = editing?.id || persistedId;
      if (recordId) {
        await atualizarAbastecimento(recordId, payload);
      } else {
        const criado = await criarAbastecimento(payload);
        recordId = criado.id;
        setPersistedId(recordId);
      }
      if (!recordId) throw new Error("O Worker não retornou o ID do abastecimento.");

      const falhas: string[] = [];
      for (const type of ["comanda", "nota", "boleto"] as const) {
        const file = files[type];
        if (!file) continue;
        try {
          await anexarArquivoAbastecimento(recordId, type, file);
          setFiles((atual) => ({ ...atual, [type]: null }));
        } catch {
          falhas.push(type);
        }
      }

      if (falhas.length) {
        notifyError(`Abastecimento salvo. Não foi possível enviar: ${falhas.join(", ")}.`);
      } else {
        notifySuccess(editing ? "Abastecimento atualizado." : "Abastecimento registrado.");
        closeForm();
      }
      await load();
    } catch (reason) {
      const erro = reason as { code?: string; message?: string } | null;
      const codigo = String(erro?.code || erro?.message || "").toLowerCase();
      notifyError(
        codigo.includes("abastecimento_duplicado")
          ? "Este abastecimento já está lançado para o mesmo cotista, data, nota, comanda, litros e valor."
          : userFacingMessage(reason, "Não foi possível salvar o abastecimento.")
      );
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Ações ---------- */
  const remove = async (id: string) => {
    if (!window.confirm("Excluir este abastecimento?")) return;
    try {
      await excluirAbastecimento(id);
      if (editing?.id === id) closeForm();
      notifySuccess("Abastecimento excluído.");
      await load();
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível excluir o abastecimento."));
    }
  };

  const removeSelected = async () => {
    const ids = Array.from(selecionados);
    if (!ids.length || excluindo) return;
    if (!window.confirm(`Excluir ${ids.length} abastecimento(s)? Esta ação não pode ser desfeita.`)) return;

    setExcluindo(true);
    const resultados = await Promise.allSettled(ids.map((id) => excluirAbastecimento(id)));
    const falhas = ids.filter((_, i) => resultados[i].status === "rejected");
    if (editing && ids.includes(editing.id) && !falhas.includes(editing.id)) closeForm();
    setSelecionados(new Set(falhas));
    if (falhas.length) {
      notifyError(`${ids.length - falhas.length} excluído(s), ${falhas.length} com falha.`);
    } else {
      notifySuccess(`${ids.length} abastecimento(s) excluído(s).`);
    }
    await load();
    setExcluindo(false);
  };

  const upload = async (id: string, type: TipoArquivo, file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notifyError("O arquivo deve ter no máximo 10 MB.");
      return;
    }
    try {
      await anexarArquivoAbastecimento(id, type, file);
      notifySuccess("Arquivo anexado.");
      await load();
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível anexar o arquivo."));
    }
  };

  const previewFile = async (id: string, type: TipoArquivo) => {
    try {
      const blob = await baixarArquivoAbastecimento(id, type);
      setPreview({ url: URL.createObjectURL(blob), mime: blob.type, tipo: type });
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível abrir o anexo."));
    }
  };

  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const visualizarAnexoDoFormulario = (type: TipoAnexo, file: File | null) => {
    if (!file) {
      if (editing) void previewFile(editing.id, type);
      return;
    }
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview({ url: URL.createObjectURL(file), mime: file.type, tipo: type });
  };

  return (
    <div className="app-page diario-bordo route-enter space-y-5">
      <AnimatedToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        placement="fixed"
        position="top-right"
        maxVisible={1}
        onPause={pause}
        onResume={resume}
        labels={{ dismiss: "Fechar aviso", region: "Notificações", more: "Mais {count}" }}
      />

      {!clienteId && (
        <>
          <div className="app-page-header">
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-[hsl(var(--foreground))]">
              <span className="app-section-icon app-section-icon--info">
                <Fuel size={18} />
              </span>
              Controle de Abastecimento
            </h1>
            {aoVoltar && (
              <Button type="button" variant="outline" onClick={aoVoltar} className="btn gap-1.5">
                <ChevronLeft size={15} /> Voltar
              </Button>
            )}
          </div>
          <div className="app-segmented" role="tablist">
            {(
              [
                ["registros", "Histórico de abastecimentos", Fuel],
                ["fornecedores", "Fornecedores", Building2],
              ] as const
            ).map(([valor, rotulo, Icon]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={tab === valor}
                onClick={() => setTab(valor)}
                className={tab === valor ? "is-active" : ""}
              >
                <Icon size={14} className="mr-1.5 inline" /> {rotulo}
              </button>
            ))}
          </div>
        </>
      )}

      {tab === "fornecedores" && !clienteId ? (
        <FornecedorTab options={options} onSaved={() => void load()} onError={notifyError} />
      ) : (
        <>
          {formOpen && (
            <AbastecimentoForm
              key={editing?.id || "novo"}
              form={form}
              options={options}
              voos={voos}
              editing={editing}
              saving={saving}
              files={files}
              setFiles={setFiles}
              setField={setField}
              onVisualizarAnexo={visualizarAnexoDoFormulario}
              onError={notifyError}
              onClose={closeForm}
              onSave={() => void save()}
            />
          )}

          {!clienteId ? (
            <section className="rounded-2xl border border-slate-200/80 bg-slate-100/50 p-5 dark:border-white/[0.06] dark:bg-transparent sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/[0.08]">
                <Field className="w-full gap-1.5 sm:max-w-xs">
                  <FieldLabel className={fieldLabel}>Buscar em todos os registros</FieldLabel>
                  <div className="app-search">
                    <Search size={14} />
                    <input
                      value={buscaCliente}
                      onChange={(e) => setBuscaCliente(e.target.value)}
                      aria-label="Buscar cotista ou qualquer dado dos abastecimentos"
                      placeholder="Número, comanda, nota, local..."
                    />
                  </div>
                </Field>
              </div>
              <nav aria-label="Pastas de abastecimento por cotista" className={gradePastas}>
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-44 rounded-2xl" />)
                ) : cotistasFiltrados.length ? (
                  cotistasFiltrados.map((c) => (
                    <FuelFolderGlassCard
                      key={c.id}
                      clientName={c.nome}
                      aircraftList={c.aeronaves}
                      liters={c.litros}
                      year={anoAtual}
                      count={c.quantidade}
                      openCount={c.abertos}
                      fillPct={(c.litros / maxLitros) * 100}
                      onClick={() => abrirPasta(c.id)}
                    />
                  ))
                ) : (
                  <div className="col-span-full">
                    <EstadoVazio label="Nenhum cotista ou registro encontrado." />
                  </div>
                )}
              </nav>
            </section>
          ) : (
            <div className="space-y-4">
              {!grupoMes && (
              <OriginButton
                type="button"
                className="h-9 w-auto gap-1.5 rounded-lg px-3 text-xs"
                onClick={() => {
                  closeForm();
                  if (variasAeronaves && grupoAeronave) setAeronaveSel(null);
                  else setClienteId(null);
                }}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {variasAeronaves && grupoAeronave
                    ? "Voltar para as aeronaves"
                    : "Voltar para todas as pastas"}
              </OriginButton>
              )}

              {grupoAeronave && grupoMes && (
                <>
              {/* Cabeçalho da pasta aberta */}
              <div className="space-y-4 rounded-xl border border-[rgba(17,46,85,1)] bg-white p-5 dark:border-white/[0.08] dark:bg-[#0C131B]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <OriginButton
                    type="button"
                    onClick={() => {
                      closeForm();
                      setMesSel(null);
                      setFiltros(FILTROS_PASTA);
                      setSomenteDuplicados(false);
                    }}
                    className="h-9 w-auto gap-1.5 rounded-lg px-3 text-xs"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar para os meses
                  </OriginButton>
                  <OriginButton
                    type="button"
                    onClick={() => {
                      closeForm();
                      setFormOpen(true);
                    }}
                    className="h-9 w-auto whitespace-nowrap rounded-lg px-3.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Lançar para {(cotista?.nome || "Cotista")}
                  </OriginButton>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#003D6B]/20 bg-[#003D6B]/10 text-[#003D6B] dark:border-[#2EE076]/30 dark:bg-[#16C75E]/10 dark:text-[#2EE076]">
                      <FuelPumpGlyph className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {(cotista?.nome || "Cotista")}
                      </h2>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {grupoAeronave.matricula} · {nomeMesAno(grupoMes.chave)}
                        {codigoClienteSelecionado ? ` · Código ${codigoClienteSelecionado}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6 text-right font-mono tabular-nums">
                    {[
                      ["Litros", `${totaisMes.litros.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} L`],
                      ["Valor total", money(totaisMes.valor)],
                      ["Média / L", totaisMes.litros > 0 ? money(totaisMes.valor / totaisMes.litros) : "—"],
                    ].map(([rotulo, valor]) => (
                      <div key={rotulo}>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">{rotulo}</div>
                        <div className={`text-base font-semibold ${rotulo === "Valor total" ? "text-[#003D6B] dark:text-[#2EE076]" : "text-slate-900 dark:text-white"}`}>{valor}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Tabs
                    value={filtros.status || "todos"}
                    onValueChange={(value) => setFiltro("status", value === "todos" ? "" : value)}
                    className="w-fit"
                  >
                    <TabsList aria-label="Filtrar por status" className="w-fit">
                      {filtrosStatusPasta.map(({ value, label }) => (
                        <TabsTrigger
                          key={label}
                          value={value || "todos"}
                          className="px-3 py-1.5 text-xs dark:!text-slate-200 data-[state=active]:!text-white dark:data-[state=active]:!text-[#08210F]"
                        >
                          {label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  {temEmprestimo && (
                    <Tabs
                      value={filtros.tipo || "todos"}
                      onValueChange={(value) => setFiltro("tipo", value === "todos" ? "" : value)}
                      className="w-fit"
                    >
                      <TabsList aria-label="Tipo de voo" className="w-fit">
                        {filtrosTipoVoo.map(({ value, label }) => (
                          <TabsTrigger
                            key={label}
                            value={value || "todos"}
                            className="px-3 py-1.5 text-xs dark:!text-slate-200 data-[state=active]:!text-white dark:data-[state=active]:!text-[#08210F]"
                          >
                            {label}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  )}
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <label className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      value={filtros.busca}
                      onChange={(event) => setFiltro("busca", event.target.value)}
                      placeholder="Buscar em qualquer dado do registro..."
                      aria-label="Buscar abastecimentos"
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-white/[0.08] dark:bg-[#0C131B] dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    aria-pressed={somenteDuplicados}
                    onClick={() => setSomenteDuplicados((current) => !current)}
                    className={`btn text-xs font-medium ${somenteDuplicados ? "border-amber-500/50 text-amber-700 dark:text-amber-300" : ""}`}
                  >
                    Duplicados ({duplicadosNoMes})
                  </button>
                </div>
              </div>

              {selecionados.size > 0 && (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#0C131B]"
                  role="region"
                  aria-label="Ações dos abastecimentos selecionados"
                >
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {selecionados.size}{" "}
                    {selecionados.size === 1 ? "abastecimento selecionado" : "abastecimentos selecionados"}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={excluindo || loading}
                    onClick={() => void removeSelected()}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    {excluindo ? "Excluindo..." : "Excluir selecionados"}
                  </Button>
                </div>
              )}

              {/* Tabela de lançamentos */}
              <div className="overflow-hidden rounded-xl border border-[rgba(34,62,100,1)] bg-white dark:border-white/[0.08] dark:bg-[#0C131B]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1040px] table-fixed border-collapse text-[11px]">
                    <colgroup>
                      <col style={{ width: "3%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "7%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "6%" }} />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                        <th className="px-2 py-3 text-center">
                          <input
                            ref={selectAllRecordsRef}
                            type="checkbox"
                            aria-label="Selecionar todos os abastecimentos visíveis"
                            checked={allVisibleRecordsSelected}
                            disabled={loading || excluindo || visibleRecordIds.length === 0}
                            onChange={(event) => selectVisibleRecords(event.target.checked)}
                            className="h-4 w-4 accent-[#003D6B] dark:accent-[#2EE076]"
                          />
                        </th>
                        <th className="px-5 py-3 font-medium">Data</th>
                        <th className="px-3 py-3 font-medium">Nº voo</th>
                        <th className="px-3 py-3 font-medium">Local</th>
                        <th className="px-3 py-3 font-medium">Trecho</th>
                        <th className="px-3 py-3 font-medium">Comanda</th>
                        <th className="px-3 py-3 font-medium">Nº da nota</th>
                        <th className="px-3 py-3 font-medium">Boleto</th>
                        <th className="px-3 py-3 text-right font-medium">Litros</th>
                        <th className="whitespace-nowrap px-3 py-3 text-right font-medium">Valor Un.</th>
                        <th className="px-3 py-3 text-right font-medium">Valor total</th>
                        <th className="px-3 py-3 font-medium">Status</th>
                        <th className="px-2 py-3 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {loading ? (
                        <tr>
                          <td colSpan={13} className="p-5">
                            <div className="skeleton h-10 rounded-lg" />
                          </td>
                        </tr>
                      ) : registrosTabela.length ? (
                        registrosTabela.map((record) => (
                          <AbastecimentoLinhaCotista
                            key={record.id}
                            record={record}
                            onEdit={editRecord}
                            onDelete={(id) => void remove(id)}
                            selected={selecionados.has(record.id)}
                            onToggleSelect={(id, selected) => selecionar([id], selected)}
                            deletingSelected={excluindo}
                            onUpload={(id, type, file) => void upload(id, type, file)}
                            onPreview={(id, type) => void previewFile(id, type)}
                            onAbrirDiario={(item) => {
                              if (!item.lancamento_diario_id) return;
                              const ano = Number(String(item.data || "").slice(0, 4));
                              const mes = Number(String(item.data || "").slice(5, 7));
                              aoAbrirLancamentoDiario?.({
                                lancamentoId: item.lancamento_diario_id,
                                aeronaveId: item.aeronave_id ?? undefined,
                                ano: Number.isFinite(ano) && ano > 0 ? ano : undefined,
                                mes: Number.isFinite(mes) && mes > 0 ? mes : undefined,
                              });
                            }}
                          />
                        ))
                      ) : (
                        <tr>
                          <td colSpan={13} className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                            Nenhum lançamento encontrado nesta pasta.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    {!loading && registrosTabela.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50/70 font-mono font-semibold tabular-nums text-slate-900 dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-white">
                          <td />
                          <td colSpan={4} className="px-5 py-3">
                            Total ({registrosTabela.length} lançamento(s))
                          </td>
                          <td />
                          <td />
                          <td />
                          <td className="px-3 py-3 text-right">
                            {totais.litros.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L
                          </td>
                          <td />
                          <td className="px-3 py-3 text-right text-[#003D6B] dark:text-[#2EE076]">
                            {money(totais.valor)}
                          </td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
                </>
              )}

              {loading && !records.length ? (
                <div className="skeleton h-40 rounded-xl" />
              ) : grupoAeronave && grupoMes ? null : grupoAeronave ? (
                <nav aria-label="Pastas por mês" className={gradeSimples}>
                  {grupoAeronave.meses.map((mes) => (
                    <FolderCard
                      key={mes.chave}
                      name={nomeMesAno(mes.chave)}
                      description={`${litrosTexto(somar(mes.registros).litros)} · ${money(somar(mes.registros).valor)}`}
                      count={mes.registros.length}
                      duplicates={mes.registros.filter((r) => duplicados.has(chaveDuplicidadeAbastecimento(r))).length}
                      onClick={() => setMesSel(mes.chave)}
                    />
                  ))}
                </nav>
              ) : grupos.length ? (
                <nav aria-label="Pastas por aeronave" className={gradeSimples}>
                  {grupos.map((grupo) => (
                    <FolderCard
                      key={grupo.chave}
                      name={grupo.matricula}
                      description={`${litrosTexto(somar(grupo.registros).litros)} · ${money(somar(grupo.registros).valor)}`}
                      count={grupo.registros.length}
                      onClick={() => {
                        setAeronaveSel(grupo.chave);
                        setMesSel(null);
                      }}
                    />
                  ))}
                </nav>
              ) : (
                <div className="space-y-3 text-center">
                  <EstadoVazio label="Nenhum lançamento encontrado nesta pasta." />
                  <Button
                    type="button"
                    className="btn btn-primary gap-1.5 font-bold"
                    onClick={() => {
                      closeForm();
                      setFormOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Novo abastecimento
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="w-[min(92vw,960px)] max-w-5xl p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-extrabold uppercase">Anexo · {preview?.tipo}</DialogTitle>
          </DialogHeader>
          {preview &&
            (preview.mime.startsWith("image/") ? (
              <img src={preview.url} alt={`Anexo ${preview.tipo}`} className="mx-auto max-h-[78vh] object-contain" />
            ) : (
              <iframe src={preview.url} title={`Anexo ${preview.tipo}`} className="h-[78vh] w-full rounded-xl bg-white" />
            ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
 * Formulário de abastecimento
 * ========================================================== */
function CampoAnexo({
  label,
  file,
  existingUrl,
  onFileChange,
  onVisualizar,
  onError,
}: {
  label: string;
  file: File | null;
  existingUrl?: string | null;
  onFileChange: (file: File) => void;
  onVisualizar: () => void;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const anexado = Boolean(file || existingUrl);
  const nome = file?.name || (existingUrl ? "Anexado" : "");

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={anexado ? `Visualizar ${label} anexado` : `Anexar ${label}`}
        title={anexado ? `Abrir ${label} anexado` : `Anexar ${label}`}
        className={`h-10 w-10 min-h-0 shrink-0 p-0 ${anexado ? "text-[var(--app-info)]" : ""}`}
        onClick={() => (anexado ? onVisualizar() : inputRef.current?.click())}
      >
        <CircleFadingArrowUpIcon aria-hidden="true" />
      </Button>
      {anexado && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Substituir ${label}`}
          title={`Substituir ${label}`}
          className="h-8 w-8 min-h-0 shrink-0 p-0"
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={14} aria-hidden="true" />
        </Button>
      )}
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={(event) => {
          const escolhido = event.currentTarget.files?.[0];
          if (escolhido) {
            if (escolhido.size > 10 * 1024 * 1024) onError("O arquivo deve ter no máximo 10 MB.");
            else onFileChange(escolhido);
          }
          event.currentTarget.value = "";
        }}
      />
      {nome && <span className="max-w-20 truncate text-[10px] font-semibold">{nome}</span>}
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Field className="gap-1.5">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      {children}
    </Field>
  );
}

function AbastecimentoForm({
  form,
  options,
  voos,
  editing,
  saving,
  files,
  setFiles,
  setField,
  onVisualizarAnexo,
  onError,
  onClose,
  onSave,
}: {
  form: Form;
  options: AbastecimentoOpcoes | null;
  voos: NumeroVooOpcao[];
  editing: Abastecimento | null;
  saving: boolean;
  files: Arquivos;
  setFiles: React.Dispatch<React.SetStateAction<Arquivos>>;
  setField: (key: keyof Form, value: string | boolean) => void;
  onVisualizarAnexo: (type: TipoAnexo, file: File | null) => void;
  onError: (message: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const [trechosAberto, setTrechosAberto] = useState(false);
  const [mesTrechos, setMesTrechos] = useState(() => (form.data || hojeLocal()).slice(0, 7));
  const [confirmarEmprestimo, setConfirmarEmprestimo] = useState(false);
  const formRef = useRef<HTMLElement>(null);

  /* Leva a tela até o formulário ao clicar em Editar. */
  useEffect(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const diariosDoMes = (options?.trechos_diario || []).filter(
    (d) => d.aeronave_id === form.aeronave_id && String(d.data_registro || "").slice(0, 7) === mesTrechos
  );

  const opcoesVoo = new Map<string, { id: string; label: string; origem?: string | null; destino?: string | null }>();
  voos.forEach((voo) => {
    const numero = voo.numero_voo?.trim();
    if (!numero || opcoesVoo.has(numero)) return;
    const rota = voo.origem || voo.destino ? ` · ${voo.origem || "?"} X ${voo.destino || "?"}` : "";
    const quando = voo.data_agendada ? ` · ${date(voo.data_agendada)}` : "";
    opcoesVoo.set(numero, { id: numero, label: `${numero}${quando}${rota}`, origem: voo.origem, destino: voo.destino });
  });
  const vooAtual = form.numero_voo.trim();
  if (vooAtual && !opcoesVoo.has(vooAtual)) opcoesVoo.set(vooAtual, { id: vooAtual, label: vooAtual });

  const anexo = (type: TipoAnexo, label: string, existingUrl?: string | null) => (
    <CampoAnexo
      label={label}
      file={files[type]}
      existingUrl={existingUrl}
      onFileChange={(file) => setFiles((atual) => ({ ...atual, [type]: file }))}
      onVisualizar={() => onVisualizarAnexo(type, files[type])}
      onError={onError}
    />
  );
  const entrada = (key: keyof Form, type = "text", placeholder?: string) => (
    <Input
      type={type}
      step={type === "number" ? "0.01" : undefined}
      placeholder={placeholder}
      value={String(form[key])}
      onChange={(e) => setField(key, e.target.value)}
      className={`${fieldControl} min-w-0 flex-1`}
    />
  );
  const statusConhecido = ["pendente", "pago", "cancelado"].includes(form.status);

  return (
    <section ref={formRef} className="my-[55px] space-y-4 rounded-xl border border-[rgba(25,55,93,1)] bg-white px-5 py-3.5 dark:border-white/[0.08] dark:bg-[#0C131B]">
      <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3">
        <h3 className="text-sm font-extrabold">{editing ? "Editar abastecimento" : "Novo abastecimento"}</h3>
        <button type="button" onClick={onClose} aria-label="Fechar formulário" className="btn min-h-0 p-1.5">
          <X size={14} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex items-center gap-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={form.voo_emprestado}
            onChange={(e) =>
              e.target.checked ? setConfirmarEmprestimo(true) : setField("voo_emprestado", false)
            }
            className="h-4 w-4"
          />
          Voo emprestado
        </label>

        <Campo label="Responsabilidade financeira">
          <Select
            value={form.rateio_entre_cotistas ? "rateado" : "cotista"}
            onValueChange={(v) => setField("rateio_entre_cotistas", v === "rateado")}
          >
            <SelectTrigger aria-label="Responsabilidade financeira" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cotista">Somente o cotista selecionado</SelectItem>
              <SelectItem value="rateado">Rateado entre cotistas</SelectItem>
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Status">
          <Select
            value={form.status || "pendente"}
            onValueChange={(v) => {
              setField("status", v);
              if (v !== "pago") setField("data_pagamento", "");
            }}
          >
            <SelectTrigger aria-label="Status" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pendente">Pendente</SelectItem>
              <SelectItem value="pago">Pago</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
              {form.status && !statusConhecido && <SelectItem value={form.status}>{form.status}</SelectItem>}
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Aeronave *">
          <SearchableCombobox
            items={(options?.aeronaves || []).map((a) => ({
              id: a.id,
              label: `${a.matricula_registro} · ${a.fabricante || ""} ${a.modelo || ""}`,
            }))}
            value={form.aeronave_id}
            onChange={(v) => {
              setField("aeronave_id", v);
              setField("lancamento_diario_id", "");
              setField("numero_voo", "");
              setField("trecho", "");
            }}
            placeholder="Selecione a aeronave"
            searchPlaceholder="Buscar matrícula ou modelo"
            emptyMessage="Nenhuma aeronave encontrada."
            icon={<Plane size={14} />}
          />
        </Campo>

        <Campo label="Número do voo">
          <SearchableCombobox
            items={Array.from(opcoesVoo.values()).map(({ id, label }) => ({ id, label }))}
            value={form.numero_voo}
            onChange={(v) => {
              const voo = opcoesVoo.get(v);
              setField("numero_voo", v);
              setField("lancamento_diario_id", "");
              if (voo?.origem || voo?.destino)
                setField("trecho", `${voo.origem || "?"} X ${voo.destino || "?"}`);
            }}
            placeholder={form.aeronave_id ? "Selecione o voo (opcional)" : "Selecione a aeronave"}
            searchPlaceholder="Buscar número do voo"
            emptyMessage="Nenhum voo encontrado."
            icon={<Plane size={14} />}
            disabled={!form.aeronave_id}
            clearable
          />
        </Campo>

        <Campo label="Data *">{entrada("data", "date")}</Campo>

        <Campo label="Local / aeródromo *">
          <SearchableCombobox
            items={(options?.aerodromos || []).map((a) => ({
              id: a.id,
              label: `${a.designativo_icao || a.id} · ${a.nome || ""}`,
            }))}
            value={form.local}
            onChange={(v) => setField("local", v)}
            placeholder="Selecione o aeródromo"
            searchPlaceholder="Buscar ICAO ou nome"
            emptyMessage="Nenhum aeródromo encontrado."
            icon={<MapPin size={14} />}
          />
        </Campo>

        <div className="relative">
          <Campo label="Trecho">
            <div className="flex gap-2">
              {entrada("trecho", "text", "Informe ou selecione no diário")}
              <Button
                type="button"
                size="icon"
                variant="outline"
                title="Trechos do diário de bordo"
                disabled={!form.aeronave_id}
                onClick={() => setTrechosAberto((v) => !v)}
                className="h-10 w-10 shrink-0 p-0"
              >
                <CalendarRange size={14} />
              </Button>
            </div>
          </Campo>
          {trechosAberto && (
            <div className="absolute right-0 z-30 mt-1 w-[min(420px,calc(100vw-3rem))] rounded-xl border border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-3 shadow-xl">
              <input
                type="month"
                value={mesTrechos}
                onChange={(e) => setMesTrechos(e.target.value)}
                className={`${selectNativo} mb-2 w-full`}
              />
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {diariosDoMes.length ? (
                  diariosDoMes.map((d) => {
                    const trecho = d.trecho || `${d.aerodromo_partida || ""} X ${d.aerodromo_chegada || ""}`;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setField("lancamento_diario_id", d.id);
                          setField("numero_voo", d.numero_voo || "");
                          setField("trecho", trecho);
                          setTrechosAberto(false);
                        }}
                        className="w-full rounded-lg border border-[hsl(var(--border))] p-2 text-left text-xs"
                      >
                        <strong className="block">
                          {date(d.data_registro)} · {trecho}
                        </strong>
                        <span className="text-[var(--app-muted)]">
                          {d.cliente_nome || d.socio_nome || d.holding_nome || "Cotista não informado"}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="py-4 text-center text-xs">Nenhum lançamento neste mês.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <Campo label="Fornecedor">
          <SearchableCombobox
            items={(options?.fornecedores || []).map((f) => ({
              id: f.id,
              label: `${f.nome_fornecedor} · ${f.nome_cidade}${f.codigo_icao ? ` · ${f.codigo_icao}` : ""}`,
            }))}
            value={form.fornecedor_id}
            onChange={(v) => setField("fornecedor_id", v)}
            placeholder="Selecione o fornecedor"
            searchPlaceholder="Buscar fornecedor"
            emptyMessage="Nenhum fornecedor encontrado."
            icon={<Building2 size={14} />}
          />
        </Campo>

        <Campo label="Combustível">
          <Select value={form.tipo_combustivel || "JET A1"} onValueChange={(v) => setField("tipo_combustivel", v)}>
            <SelectTrigger aria-label="Combustível" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="JET A1">JET A1</SelectItem>
              <SelectItem value="AVGAS">AVGAS</SelectItem>
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Litros *">{entrada("litros", "number")}</Campo>
        <Campo label="Valor unitário (R$)">{entrada("valor_unitario", "number")}</Campo>
        <Campo label="Valor total (R$) *">{entrada("valor_total", "number")}</Campo>
        <Campo label="Desconto (R$)">{entrada("desconto", "number")}</Campo>
        <Campo label="Nº comanda">
          <div className="flex min-w-0 gap-2">
            {entrada("numero_comanda", "text", "Comanda")}
            {anexo("comanda", "comanda", editing?.comanda_url)}
          </div>
        </Campo>
        <Campo label="Nº NF">
          <div className="flex min-w-0 gap-2">
            {entrada("numero_nf", "text", "NF")}
            {anexo("nota", "nota fiscal", editing?.nota_url)}
          </div>
        </Campo>
        <Campo label="Boleto">{anexo("boleto", "boleto", editing?.boleto_url)}</Campo>
        <Campo label="Vencimento do boleto">{entrada("data_vencimento_boleto", "date")}</Campo>
        {form.status === "pago" && <Campo label="Data do pagamento">{entrada("data_pagamento", "date")}</Campo>}
      </div>

      <Campo label="Observações">
        <Textarea
          value={form.observacao}
          onChange={(e) => setField("observacao", e.target.value)}
          className={`${fieldControl} min-h-20 resize-y`}
        />
      </Campo>

      <div className="flex justify-end gap-2 border-t border-[hsl(var(--border))] pt-4">
        <Button type="button" variant="outline" onClick={onClose} className="btn">
          Cancelar
        </Button>
        <Button type="button" disabled={saving} onClick={onSave} className="btn btn-primary font-bold">
          {saving ? "Salvando..." : "Salvar abastecimento"}
        </Button>
      </div>

      <Dialog open={confirmarEmprestimo} onOpenChange={setConfirmarEmprestimo}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-center text-base font-extrabold">
              Confirmar que este voo é de empréstimo?
            </DialogTitle>
          </DialogHeader>
          <div className="mt-3 flex justify-center gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmarEmprestimo(false)} className="btn">
              Cancelar
            </Button>
            <Button
              type="button"
              className="btn btn-primary font-bold"
              onClick={() => {
                setField("voo_emprestado", true);
                setConfirmarEmprestimo(false);
              }}
            >
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================================================
 * Fornecedores
 * ========================================================== */
const fornecedorVazio = {
  nome_cidade: "",
  codigo_icao: "",
  nome_fornecedor: "",
  pessoa_contato: "",
  telefone: "",
  preco_avgas: "",
  preco_jet: "",
};

const camposFornecedor: [keyof typeof fornecedorVazio, string][] = [
  ["nome_cidade", "Cidade *"],
  ["codigo_icao", "ICAO"],
  ["nome_fornecedor", "Fornecedor *"],
  ["pessoa_contato", "Pessoa de contato"],
  ["telefone", "Telefone"],
  ["preco_avgas", "Preço AVGAS"],
  ["preco_jet", "Preço JET"],
];

function FornecedorTab({
  options,
  onSaved,
  onError,
}: {
  options: AbastecimentoOpcoes | null;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(fornecedorVazio);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const fornecedores = (options?.fornecedores || []).filter((f) =>
    [f.nome_fornecedor, f.nome_cidade, f.codigo_icao, f.pessoa_contato]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const closeForm = () => {
    setForm(fornecedorVazio);
    setEditingId(null);
    setFormOpen(false);
  };

  const editar = (f: FornecedorCombustivel) => {
    setEditingId(f.id);
    setForm({
      nome_cidade: f.nome_cidade || "",
      codigo_icao: f.codigo_icao || "",
      nome_fornecedor: f.nome_fornecedor,
      pessoa_contato: f.pessoa_contato || "",
      telefone: f.telefone || "",
      preco_avgas: String(f.preco_avgas ?? ""),
      preco_jet: String(f.preco_jet ?? ""),
    });
    setFormOpen(true);
  };

  const salvar = async () => {
    if (!form.nome_cidade.trim() || !form.nome_fornecedor.trim()) {
      onError("Informe a cidade e o nome do fornecedor.");
      return;
    }
    const precoAvgas = form.preco_avgas.trim() ? Number(form.preco_avgas) : null;
    const precoJet = form.preco_jet.trim() ? Number(form.preco_jet) : null;
    if ([precoAvgas, precoJet].some((p) => p != null && (!Number.isFinite(p) || p < 0))) {
      onError("Informe preços válidos e não negativos.");
      return;
    }
    const payload = {
      nome_cidade: form.nome_cidade.trim(),
      codigo_icao: form.codigo_icao.trim().toUpperCase() || null,
      nome_fornecedor: form.nome_fornecedor.trim(),
      pessoa_contato: form.pessoa_contato.trim() || null,
      telefone: form.telefone.trim() || null,
      preco_avgas: precoAvgas,
      preco_jet: precoJet,
    };
    setSaving(true);
    try {
      if (editingId) await atualizarFornecedorAbastecimento(editingId, payload);
      else await criarFornecedorAbastecimento(payload);
      closeForm();
      onSaved();
    } catch (reason) {
      onError(userFacingMessage(reason, "Não foi possível salvar o fornecedor."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="app-search w-full sm:w-72">
          <Search size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar fornecedor..." />
        </div>
        <Button
          type="button"
          className="btn btn-primary gap-1.5 font-bold"
          onClick={() => {
            closeForm();
            setFormOpen(true);
          }}
        >
          <Plus size={13} /> Novo fornecedor
        </Button>
      </div>

      {formOpen && (
        <section className={`${card} space-y-3 p-4`}>
          <h3 className="text-sm font-extrabold">{editingId ? "Editar fornecedor" : "Novo fornecedor"}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {camposFornecedor.map(([key, label]) => (
              <Campo key={key} label={label}>
                <Input
                  type={key.startsWith("preco_") ? "number" : "text"}
                  min={key.startsWith("preco_") ? "0" : undefined}
                  step={key.startsWith("preco_") ? "0.01" : undefined}
                  maxLength={key === "codigo_icao" ? 4 : undefined}
                  value={form[key]}
                  onChange={(e) => setForm((atual) => ({ ...atual, [key]: e.target.value }))}
                  className={fieldControl}
                />
              </Campo>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeForm} className="btn">
              Cancelar
            </Button>
            <Button type="button" disabled={saving} onClick={() => void salvar()} className="btn btn-primary font-bold">
              {saving ? "Salvando..." : "Salvar fornecedor"}
            </Button>
          </div>
        </section>
      )}

      <section className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[900px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/[0.08]">
              {["Cidade", "ICAO", "Fornecedor", "Contato", "Telefone", "Preço AVGAS", "Preço JET", "Ações"].map((t) => (
                <th key={t} className="px-3 py-3 font-semibold text-slate-500">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
            {fornecedores.length ? (
              fornecedores.map((f) => (
                <tr key={f.id}>
                  <td className="px-3 py-3">{f.nome_cidade || "—"}</td>
                  <td className="px-3 py-3 font-bold text-[var(--app-info)]">{f.codigo_icao || "—"}</td>
                  <td className="px-3 py-3 font-bold">{f.nome_fornecedor}</td>
                  <td className="px-3 py-3">{f.pessoa_contato || "—"}</td>
                  <td className="px-3 py-3">{f.telefone || "—"}</td>
                  <td className="px-3 py-3">{f.preco_avgas != null ? money(Number(f.preco_avgas)) : "—"}</td>
                  <td className="px-3 py-3">{f.preco_jet != null ? money(Number(f.preco_jet)) : "—"}</td>
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => editar(f)} className="inline-flex items-center gap-1 font-bold text-[var(--app-info)]">
                      <Edit3 size={12} /> Editar
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="py-8 text-center">
                  Nenhum fornecedor encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  CircleFadingArrowUpIcon,
  Clock,
  Edit3,
  FileText,
  Fuel,
  MapPin,
  MoreVertical,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { userFacingMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OriginButton } from "@/components/ui/origin-button";
import { AnimatedToastStack, useAnimatedToastStack } from "@/components/motion/animated-toast-stack";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EstadoVazio } from "@/components/dashboard/ComponentesDashboard";
import { abastecimentoCorrespondeBusca } from "@/lib/abastecimento-busca";
import {
  chaveDuplicidadeAbastecimento,
  identificarDuplicadosAbastecimento,
} from "@/lib/abastecimento-duplicados";
import {
  anexarArquivoAbastecimento,
  atualizarAbastecimento,
  atualizarFornecedorAbastecimento,
  baixarArquivoAbastecimento,
  buscarAbastecimentoOpcoes,
  buscarAbastecimentos,
  buscarNumerosVooAeronave,
  criarAbastecimento,
  criarFornecedorAbastecimento,
  excluirAbastecimento,
  type Abastecimento,
  type AbastecimentoOpcoes,
  type FornecedorCombustivel,
  type NumeroVooOpcao,
} from "@/lib/colaborador-api";

/* ============================================================
 * Estilos
 * ========================================================== */
const card =
  "rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#0C131B]";
const fieldControl =
  "campo h-10 rounded-[var(--app-control-radius)] border-[hsl(var(--input))] bg-[hsl(var(--card))] font-semibold text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-0";
const fieldLabel = "text-xs font-bold text-[hsl(var(--foreground))]";
const selectNativo =
  "h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-[#0C131B] dark:text-slate-200";
const gradePastas = "mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const gradeSimples = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";

/* ============================================================
 * Utilitários
 * ========================================================== */
type TipoAnexo = "comanda" | "nota" | "boleto";
type TipoArquivo = TipoAnexo | "comprovante";
const filtrosStatusPasta = [
  { value: "", label: "Todos" },
  { value: "pago", label: "Pago" },
  { value: "aberto", label: "Aberto" },
  { value: "rateio", label: "Em rateio" },
  { value: "cancelado", label: "Cancelado" },
];
const filtrosTipoVoo = [
  { value: "", label: "Todos" },
  { value: "vinculado", label: "Vinculados" },
  { value: "emprestimo", label: "Empréstimos" },
];

type StatusVisual = "pago" | "aberto" | "rateio" | "cancelado";

const FILTROS_CONSULTA = {
  inicio: "",
  fim: "",
  aeronave_id: "",
  fornecedor_id: "",
  status: "",
  valor_min: "",
  valor_max: "",
  busca: "",
};

/** Data de hoje no fuso local (toISOString usa UTC e adianta o dia à noite). */
const hojeLocal = () => {
  const agora = new Date();
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const money = (value?: number | null) =>
  Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value?: string | null) =>
  value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const litrosTexto = (value: number) =>
  `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`;
const isTrueFlag = (value: unknown) =>
  value === true ||
  value === 1 ||
  ["1", "true", "sim", "yes"].includes(String(value).trim().toLowerCase());

const nomeMes = (mes: string) => {
  const nome = new Date(2000, Number(mes) - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
};
const nomeMesAno = (chave: string) =>
  /^\d{4}-\d{2}$/.test(chave) ? `${nomeMes(chave.slice(5, 7))} de ${chave.slice(0, 4)}` : "Sem data";

function statusVisual(record: Abastecimento): StatusVisual {
  const status = String(record.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (status === "pago") return "pago";
  if (status === "cancelado") return "cancelado";
  if (status === "rateio" || status === "em_rateio" || isTrueFlag(record.rateio_entre_cotistas)) {
    return "rateio";
  }
  return "aberto";
}

function cotistasDoRegistro(record: Abastecimento): string[] {
  const ids = [record.cliente_id, record.socio_id, ...(record.cotista_ids || [])];
  return Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
}

/** Soma litros e valor, ignorando lançamentos cancelados. */
function somar(registros: Abastecimento[]) {
  return registros.reduce(
    (total, item) => {
      if (statusVisual(item) === "cancelado") return total;
      return {
        litros: total.litros + Number(item.litros || 0),
        valor: total.valor + Number(item.valor_total || 0),
      };
    },
    { litros: 0, valor: 0 }
  );
}

type GrupoMes = { chave: string; registros: Abastecimento[] };
type GrupoAeronave = {
  chave: string;
  matricula: string;
  registros: Abastecimento[];
  meses: GrupoMes[];
};

/** Aeronave → mês/ano (mais recente primeiro) → registros. */
function agruparPorAeronaveEMes(registros: Abastecimento[]): GrupoAeronave[] {
  const aeronaves = new Map<string, { matricula: string; registros: Abastecimento[] }>();
  registros.forEach((item) => {
    const matricula = item.matricula_registro || "Sem aeronave";
    const grupo = aeronaves.get(matricula) || { matricula, registros: [] };
    grupo.registros.push(item);
    aeronaves.set(matricula, grupo);
  });

  return Array.from(aeronaves.entries())
    .map(([chave, grupo]) => {
      const meses = new Map<string, Abastecimento[]>();
      [...grupo.registros]
        .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
        .forEach((item) => {
          const mes = String(item.data || "").slice(0, 7);
          meses.set(mes, [...(meses.get(mes) || []), item]);
        });
      return {
        chave,
        ...grupo,
        meses: Array.from(meses.entries()).map(([mes, itens]) => ({ chave: mes, registros: itens })),
      };
    })
    .sort((a, b) => a.matricula.localeCompare(b.matricula));
}

/* ============================================================
 * Formulário: valores iniciais
 * ========================================================== */
const novoForm = () => ({
  abastecimento_id: "",
  aeronave_id: "",
  data: hojeLocal(),
  tipo_combustivel: "JET A1",
  trecho: "",
  local: "",
  numero_comanda: "",
  numero_nf: "",
  litros: "",
  valor_unitario: "",
  valor_total: "",
  desconto: "",
  fornecedor_id: "",
  status: "pendente",
  observacao: "",
  forma_pagamento: "",
  data_vencimento_boleto: "",
  lancamento_diario_id: "",
  data_pagamento: "",
  voo_emprestado: false,
  rateio_entre_cotistas: false,
  numero_voo: "",
});

type Form = ReturnType<typeof novoForm>;
type Arquivos = Record<TipoAnexo, File | null>;
const semArquivos = (): Arquivos => ({ comanda: null, nota: null, boleto: null });

/* ============================================================
 * Componentes pequenos
 * ========================================================== */
function StatusAbastecimentoTag({ record }: { record: Abastecimento }) {
  const estilo = {
    pago: { label: "Pago", Icon: CheckCircle2, text: "text-[#15803D] dark:text-[#2EE076]", bg: "bg-[#16C75E]/10 border-[#16C75E]/25" },
    rateio: { label: "Em rateio", Icon: RefreshCw, text: "text-[#003D6B] dark:text-[#38BDF8]", bg: "bg-sky-500/10 border-sky-500/25" },
    aberto: { label: "Aberto", Icon: Clock, text: "text-amber-700 dark:text-[#E6B84C]", bg: "bg-amber-500/10 border-amber-500/25" },
    cancelado: { label: "Cancelado", Icon: Ban, text: "text-slate-600 dark:text-slate-300", bg: "bg-slate-500/10 border-slate-500/25" },
  };
  const { label, Icon, text, bg } = estilo[statusVisual(record)];

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${bg}`}>
        {label}
      </span>
    </span>
  );
}

function FuelPumpGlyph({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="6"
        y="5"
        width="16"
        height="26"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <rect
        x="9.5"
        y="8.5"
        width="9"
        height="6.5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M3.5 31H24.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M22 18.5H23.5C24.8 18.5 25.5 19.4 25.5 20.6V24.8C25.5 26.8 27.1 28.2 29 28.2C30.9 28.2 32.2 26.8 32.2 24.8V14.2L28.5 10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29.4 13.8L32.2 14.2L30.8 17.5C29.8 17.1 29.2 16 29.4 14.8V13.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function FuelFolderGlassCard({
  clientName,
  aircraftList = [],
  liters = 0,
  year,
  totalValue = 0,
  count = 0,
  openCount = 0,
  fillPct = 0,
  isOpen = false,
  onClick,
}: {
  clientName: string;
  aircraftList?: string[];
  liters?: number;
  year: number;
  totalValue?: number;
  count?: number;
  openCount?: number;
  fillPct?: number;
  isOpen?: boolean;
  onClick: () => void;
}) {
  const safeLiters = Number.isFinite(Number(liters)) ? Number(liters) : 0;
  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0;
  const safeOpenCount = Number.isFinite(Number(openCount)) ? Number(openCount) : 0;
  const clampedFill = Math.max(8, Math.min(100, Number(fillPct) || 0));
const accentColor = openCount > 0 ? '#E6B84C' : '#2EE076';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isOpen}
      aria-label={`Abrir pasta ${clientName}`}
      className="group relative w-full cursor-pointer rounded-2xl pt-5 text-left transition-transform duration-200 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003D6B] dark:focus-visible:ring-[#2EE076]"
    >
      {/* Corpo traseiro da pasta + aba superior com borda definitiva */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-2">
        <div className="flex h-6 w-[48%] items-center rounded-t-xl border border-b-0 border-[#003D6B]/45 bg-slate-100 px-3 dark:border-[#2EE076]/45 dark:bg-[#132234]/95">
          <span className="truncate font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-200">
            {aircraftList.join(" · ") || "FROTA"}
          </span>
        </div>
        <div className="h-[calc(100%-1.5rem)] w-full rounded-tr-2xl rounded-b-2xl border border-[#003D6B]/35 bg-[rgba(248,248,71,0.9)] dark:border-[#2EE076]/35 dark:bg-transparent" />
      </div>

      {/* Folha interna de NF (só move no hover) */}
      <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex h-8 items-center justify-between rounded-t-lg border border-[#003D6B]/25 bg-white px-3 transition-transform duration-200 ease-out group-hover:-translate-y-2 dark:border-white/20 dark:bg-white/[0.14]">
        <div className="flex items-center gap-1.5">
          <span className="h-1 w-7 rounded-full bg-slate-400 dark:bg-white/35" />
          <span className="h-1 w-4 rounded-full bg-slate-300 dark:bg-white/20" />
        </div>
        <span className="font-mono text-[9px] font-semibold text-slate-600 dark:text-slate-200">
          {safeCount} {safeCount === 1 ? "NF" : "NFs"}
        </span>
      </div>

      {/* Frente da pasta com borda definitiva */}
      <div
        className={`relative flex min-h-[146px] flex-col justify-between overflow-hidden rounded-2xl border bg-[rgba(213,231,238,1)] p-5 dark:bg-[#0F1B2B]/95 ${
          isOpen
            ? "border-[#1f98a1] ring-1 ring-[#1f98a1]/40 dark:border-[#2EE076] dark:ring-[#2EE076]/40"
            : "border-[rgba(19,112,119,0.69)] dark:border-[#2EE076]/45"
        } shadow-[0_8px_20px_-10px_rgba(0,61,107,0.22)] dark:shadow-[0_14px_30px_-12px_rgba(0,0,0,0.65)]`}
      >
        <FuelPumpGlyph className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-24 text-[#003D6B]/[0.08] dark:text-white/[0.06]" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {clientName}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium">
              {safeOpenCount > 0 ? (
                <span className="text-amber-700 dark:text-[#E6B84C]">
                  {safeOpenCount} em aberto
                </span>

              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  {safeCount > 0 ? "Sem pendências" : "Pasta vazia"}
                </span>
              )}
            </p>
          </div>

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#003D6B]/25 bg-slate-50 text-[#003D6B] dark:border-white/[0.14] dark:bg-white/[0.06] dark:text-[#2EE076]">
            <FuelPumpGlyph
              className={`h-5 w-5 ${
                safeOpenCount > 0
                  ? "text-amber-600 dark:text-[#E6B84C]"
                  : "text-[#003D6B] dark:text-[#2EE076]"
              }`}
            />
          </span>
        </div>

        <div className="relative z-10 mt-5 space-y-2.5">
          <div className="flex items-end justify-between gap-2 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Volume / {String(year).slice(-2)}
              </div>
              <div className="mt-0.5 text-base leading-tight font-semibold text-slate-900 dark:text-white">
                {safeLiters.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} L
              </div>
            </div>
            <div>
            </div>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.1]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${safeCount > 0 ? clampedFill : 0}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>
      </div>
    </button>
  );
}

/* ============================================================
 * Pasta simples (aeronave e mês)
 * ========================================================== */
function FolderCard({
  name,
  description,
  count,
  duplicates = 0,
  onClick,
}: {
  name: string;
  description: string;
  count: number;
  duplicates?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[158px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-background/40 p-4 text-center transition-all duration-200 hover:border-primary/40 hover:bg-primary/[0.03] focus:outline-none focus:ring-2 focus:ring-primary/30"
    >
      <div aria-hidden="true" className="relative h-[52px] w-[58px] shrink-0">
        <div className="absolute left-[2px] top-0 h-[15px] w-[27px] rounded-t-[5px] bg-[#159bd3]" />
        <div className="absolute bottom-[2px] left-0 h-[39px] w-[58px] rounded-[3px_3px_6px_6px] bg-gradient-to-b from-[#19a8df] to-[#078ac5] shadow-[0_4px_8px_rgba(0,0,0,0.20)] transition-transform duration-200 group-hover:-translate-y-[1px]" />
        <div className="absolute bottom-[7px] left-[6px] h-[29px] w-[49px] rounded-[2px_2px_4px_4px] bg-gradient-to-b from-[#25b1e8] to-[#0b96d0] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200 group-hover:brightness-110" />
        <div className="absolute left-[15px] top-[7px] h-[8px] w-[40px] rounded-[2px] bg-[#3db7e7] opacity-90" />
      </div>
      <span className="flex max-w-full items-center justify-center gap-1.5 text-sm font-semibold text-foreground">
        {duplicates > 0 && (
          <span
            title={`${duplicates} lançamentos duplicados`}
            className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-amber-500/50 bg-amber-500/15 px-1.5 text-[11px] font-bold tabular-nums text-amber-700 dark:text-amber-300"
          >
            {duplicates}
            <span className="sr-only"> lançamentos duplicados em </span>
          </span>
        )}
        <span className="truncate">{name}</span>
      </span>
      <span className="block max-w-full truncate text-xs text-muted-foreground">{description}</span>
      <span className="text-[11px] text-muted-foreground">
        {count} {count === 1 ? "documento" : "documentos"}
      </span>
    </button>
  );
}

function AttachmentNumber({
  record,
  type,
  onPreview,
  className = "",
}: {
  record: Abastecimento;
  type: "comanda" | "nota" | "boleto";
  onPreview: (id: string, type: "comanda" | "nota" | "boleto") => void;
  className?: string;
}) {
  const fileUrl =
    type === "comanda"
      ? record.comanda_url
      : type === "nota"
        ? record.nota_url
        : record.boleto_url;
  const number = type === "comanda" ? record.numero_comanda : type === "nota" ? record.numero_nf : "";
  const label = number || (fileUrl ? "Ver" : "—");
  if (!fileUrl) {
    return (
      <span title={label} className={`font-semibold ${className}`}>
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      title={`Abrir anexo ${type === "comanda" ? "da comanda" : type === "nota" ? "da nota fiscal" : "do boleto"}: ${label}`}
      onClick={() => void onPreview(record.id, type)}
      className={`font-extrabold text-[var(--app-info)] underline decoration-[var(--app-info-line)] underline-offset-2 hover:opacity-80 ${className}`}
    >
      {label}
    </button>
  );
}

function AbastecimentoLinhaCotista({
  record,
  onEdit,
  onDelete,
  selected,
  onToggleSelect,
  deletingSelected,
  onUpload,
  onPreview,
  onAbrirDiario,
}: {
  record: Abastecimento;
  onEdit: (record: Abastecimento) => void;
  onDelete: (id: string) => void;
  selected: boolean;
  onToggleSelect: (id: string, selected: boolean) => void;
  deletingSelected: boolean;
  onUpload: (id: string, type: TipoArquivo, file?: File) => void;
  onPreview: (id: string, type: TipoArquivo) => void;
  onAbrirDiario?: (record: Abastecimento) => void;
}) {
  const comandaInputRef = useRef<HTMLInputElement>(null);
  const notaInputRef = useRef<HTMLInputElement>(null);
  const boletoInputRef = useRef<HTMLInputElement>(null);
  const recordLabel =
    record.numero_comanda || record.numero_nf || record.numero_voo || date(record.data);
  const vinculadoDiario = Boolean(record.lancamento_diario_id);

  return (
    <tr
      aria-selected={selected}
      className={`transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
        selected ? "bg-sky-50 dark:bg-white/[0.06]" : ""
      }`}
    >
      <td className="px-2 py-3 text-center">
        <input
          type="checkbox"
          aria-label={`Selecionar abastecimento ${recordLabel}`}
          checked={selected}
          disabled={deletingSelected}
          onChange={(event) => onToggleSelect(record.id, event.target.checked)}
          className="h-4 w-4 accent-[#003D6B] dark:accent-[#2EE076]"
        />
      </td>
      <td className="whitespace-nowrap px-5 py-3 font-mono tabular-nums text-slate-900 dark:text-white">
        {date(record.data)}
      </td>
      <td className="px-3 py-3 font-mono tabular-nums text-slate-900 dark:text-white">
        {vinculadoDiario ? (
          <button
            type="button"
            onClick={() => onAbrirDiario?.(record)}
            title="Abrir lançamento no Diário de Bordo"
            aria-label={`Abrir lançamento do abastecimento ${recordLabel} no Diário de Bordo`}
            className="cursor-pointer break-words text-left text-sm font-bold leading-tight text-amber-700 underline decoration-amber-500 decoration-2 underline-offset-2 hover:opacity-80 dark:text-amber-300"
          >
            {record.numero_voo || "Ver no Diário"}
          </button>
        ) : (
          <div
            title={record.numero_voo || undefined}
            className="break-words text-sm leading-tight"
          >
            {record.numero_voo || "—"}
          </div>
        )}
        {record.matricula_registro && (
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            {record.matricula_registro}
          </div>
        )}
      </td>
      <td className="px-3 py-3">
        <div className="max-w-[220px] truncate font-mono font-semibold text-slate-900 dark:text-white">
          {record.aerodromo_nome || record.local || "—"}
        </div>
        <div className="max-w-[220px] truncate text-[11px] text-slate-500 dark:text-slate-400">
          {record.aerodromo_icao ? `${record.aerodromo_icao}` : "ICAO não informado"}
        </div>
      </td>
      <td className="px-3 py-3" title={record.trecho || undefined}>
        <div className="max-w-[180px] truncate font-medium text-slate-700 dark:text-slate-300">
          {record.trecho || "—"}
        </div>
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.comanda_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="comanda"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar comanda"
              title="Anexar imagem da comanda"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => comandaInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.nota_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="nota"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar nota fiscal"
              title="Anexar nota fiscal"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => notaInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="overflow-hidden px-3 py-3 font-mono">
        {record.boleto_url ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <AttachmentNumber
              record={record}
              type="boleto"
              onPreview={onPreview}
              className="min-w-0 flex-1 truncate"
            />
          </span>
        ) : (
          <div className="flex justify-center">
            <Button
              type="button"
              aria-label="Anexar boleto"
              title="Anexar boleto"
              size="icon"
              variant="outline"
              className="h-8 w-8 min-h-0 shrink-0 p-0"
              onClick={() => boletoInputRef.current?.click()}
            >
              <CircleFadingArrowUpIcon aria-hidden="true" />
            </Button>
          </div>
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
        <div className={vinculadoDiario ? "font-black text-yellow-500 dark:text-yellow-300" : "font-semibold text-slate-900 dark:text-white"}>
          {Number(record.litros || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1 })} L
        </div>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
        {record.valor_unitario ? `${money(record.valor_unitario)}/L` : "—"}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
        {money(record.valor_total)}
      </td>
      <td className="px-3 py-3">
        <StatusAbastecimentoTag record={record} />
      </td>

      <td className="px-2 py-3">
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Ações do abastecimento ${recordLabel}`}
                title="Ações"
                disabled={deletingSelected}
                className="btn min-h-0 p-1.5"
              >
                <MoreVertical size={14} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" collisionPadding={12} className="w-40">
              <DropdownMenuItem onSelect={() => onEdit(record)} className="gap-2 text-xs font-bold">
                <Edit3 size={13} /> Editar
              </DropdownMenuItem>
              {!record.comanda_url && (
                <DropdownMenuItem
                  onSelect={() => comandaInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar comanda
                </DropdownMenuItem>
              )}
              {!record.nota_url && (
                <DropdownMenuItem
                  onSelect={() => notaInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar NF
                </DropdownMenuItem>
              )}
              {!record.boleto_url && (
                <DropdownMenuItem
                  onSelect={() => boletoInputRef.current?.click()}
                  className="gap-2 text-xs font-bold"
                >
                  <Upload size={13} /> Anexar boleto
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => onDelete(record.id)}
                className="gap-2 text-xs font-bold text-[var(--app-danger)] focus:text-[var(--app-danger)]"
              >
                <Trash2 size={13} /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <input
          ref={comandaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "comanda", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={notaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "nota", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <input
          ref={boletoInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(event) => {
            void onUpload(record.id, "boleto", event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </td>
    </tr>
  );
}

/* ============================================================
 * Tela principal
 * ========================================================== */
const FILTROS_PASTA = { ano: "", status: "", tipo: "", busca: "" };

export default function ControleAbastecimento({
  aoVoltar,
  initialRecordId,
  aoAbrirLancamentoDiario,
}: {
  aoVoltar?: () => void;
  initialRecordId?: string;
  aoAbrirLancamentoDiario?: (destino: { lancamentoId: string; aeronaveId?: string; ano?: number; mes?: number }) => void;
}) {
  const [tab, setTab] = useState<"registros" | "fornecedores">("registros");
  const [options, setOptions] = useState<AbastecimentoOpcoes | null>(null);
  const [records, setRecords] = useState<Abastecimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [buscaCliente, setBuscaCliente] = useState("");
  const [filtros, setFiltros] = useState(FILTROS_PASTA);
  const [aeronaveSel, setAeronaveSel] = useState<string | null>(null);
  const [mesSel, setMesSel] = useState<string | null>(null);
  const [somenteDuplicados, setSomenteDuplicados] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());
  const [excluindo, setExcluindo] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<Form>(novoForm);
  const [files, setFiles] = useState<Arquivos>(semArquivos);
  const [editing, setEditing] = useState<Abastecimento | null>(null);
  const [persistedId, setPersistedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [voos, setVoos] = useState<NumeroVooOpcao[]>([]);
  const [preview, setPreview] = useState<{ url: string; mime: string; tipo: string } | null>(null);

  const initialOpened = useRef(false);
  const loadRequestId = useRef(0);
  const anoAtual = new Date().getFullYear();

  const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack({ limit: 1 });
  const notifySuccess = useCallback(
    (title: string) => showToast({ title, status: "success" }),
    [showToast]
  );
  const notifyError = useCallback(
    (title: string) => showToast({ title, status: "error" }),
    [showToast]
  );

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    try {
      const [op, list] = await Promise.all([
        buscarAbastecimentoOpcoes(),
        buscarAbastecimentos(FILTROS_CONSULTA),
      ]);
      if (requestId !== loadRequestId.current) return;
      setOptions({
        clientes: op?.clientes || [],
        socios: op?.socios || [],
        aeronaves: op?.aeronaves || [],
        fornecedores: op?.fornecedores || [],
        trechos_diario: op?.trechos_diario || [],
        diarios: op?.diarios || [],
        aerodromos: op?.aerodromos || [],
      });
      setRecords(list?.abastecimentos || []);
    } catch (reason) {
      if (requestId === loadRequestId.current)
        notifyError(userFacingMessage(reason, "Não foi possível carregar os abastecimentos."));
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    void load();
  }, [load]);

  /* Voos e trechos do diário da aeronave escolhida no formulário */
  useEffect(() => {
    setVoos([]);
    if (!formOpen || !form.aeronave_id) return;
    let ativo = true;

    void buscarNumerosVooAeronave(form.aeronave_id)
      .then((resposta) => {
        if (ativo) setVoos(resposta.voos || []);
      })
      .catch((reason) => {
        if (ativo) notifyError(userFacingMessage(reason, "Não foi possível buscar os números de voo."));
      });

    void buscarAbastecimentoOpcoes(form.aeronave_id)
      .then((op) => {
        if (ativo)
          setOptions(
            (atual) =>
              atual && {
                ...atual,
                diarios: op?.diarios || [],
                trechos_diario: op?.trechos_diario || [],
              }
          );
      })
      .catch((reason) => {
        if (ativo) notifyError(userFacingMessage(reason, "Não foi possível buscar o diário de bordo."));
      });

    return () => {
      ativo = false;
    };
  }, [form.aeronave_id, formOpen, notifyError]);

  /* ---------- Pastas ---------- */
  const cotistas = useMemo(() => {
    const nomes = new Map<string, string>();
    [...(options?.clientes || []), ...(options?.socios || [])].forEach((c) => {
      if (c.id) nomes.set(c.id, c.nome || "");
    });
    records.forEach((r) => {
      cotistasDoRegistro(r).forEach((id) => {
        if (nomes.get(id)) return;
        const nome = id === r.cliente_id ? r.cliente_nome : id === r.socio_id ? r.socio_nome : "";
        nomes.set(id, nome || "");
      });
    });

    return Array.from(nomes.entries())
      .map(([id, nome]) => {
        const registros = records.filter((r) => cotistasDoRegistro(r).includes(id));
        return {
          id,
          nome: nome || "Cotista sem nome",
          quantidade: registros.length,
          litros: somar(registros.filter((r) => String(r.data || "").startsWith(String(anoAtual)))).litros,
          abertos: registros.filter((r) => ["aberto", "rateio"].includes(statusVisual(r))).length,
          aeronaves: Array.from(
            new Set(registros.map((r) => r.matricula_registro).filter((m): m is string => Boolean(m)))
          ),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [options, records, anoAtual]);

  const cotistasFiltrados = useMemo(() => {
    const consulta = buscaCliente.trim();
    if (!consulta) return cotistas;
    return cotistas.filter(
      (c) =>
        abastecimentoCorrespondeBusca({ nome: c.nome }, consulta) ||
        records.some(
          (r) => cotistasDoRegistro(r).includes(c.id) && abastecimentoCorrespondeBusca(r, consulta)
        )
    );
  }, [cotistas, records, buscaCliente]);

  const maxLitros = Math.max(1, ...cotistas.map((c) => c.litros));
  const cotista = cotistas.find((c) => c.id === clienteId);

  /* ---------- Pasta aberta ---------- */
  const registrosCotista = useMemo(
    () => (clienteId ? records.filter((r) => cotistasDoRegistro(r).includes(clienteId)) : []),
    [records, clienteId]
  );
  const temEmprestimo = registrosCotista.some((r) => isTrueFlag(r.voo_emprestado));
  const duplicados = useMemo(
    () => identificarDuplicadosAbastecimento(registrosCotista),
    [registrosCotista]
  );

  const registrosVisiveis = useMemo(
    () =>
      registrosCotista.filter((r) => {
        const data = String(r.data || "");
        return (
          (!filtros.ano || data.slice(0, 4) === filtros.ano) &&
          (!filtros.status || statusVisual(r) === filtros.status) &&
          (!filtros.tipo || isTrueFlag(r.voo_emprestado) === (filtros.tipo === "emprestimo")) &&
          (!filtros.busca.trim() || abastecimentoCorrespondeBusca(r, filtros.busca)) &&
          (!somenteDuplicados || duplicados.has(chaveDuplicidadeAbastecimento(r)))
        );
      }),
    [registrosCotista, filtros, somenteDuplicados, duplicados]
  );
  const grupos = useMemo(() => agruparPorAeronaveEMes(registrosCotista), [registrosCotista]);

  /* Com mais de uma aeronave, o avião é escolhido antes do mês. */
  const variasAeronaves =
    new Set(registrosCotista.map((r) => r.matricula_registro || "Sem aeronave")).size > 1;
  const grupoAeronave = variasAeronaves ? grupos.find((g) => g.chave === aeronaveSel) : grupos[0];
  const grupoMes = grupoAeronave?.meses.find((m) => m.chave === mesSel);
  const idsMes = new Set(grupoMes?.registros.map((r) => r.id));
  const registrosTabela = registrosVisiveis.filter((r) => idsMes.has(r.id));
  const totais = registrosTabela.reduce(
    (soma, r) => ({
      litros: soma.litros + Number(r.litros || 0),
      valor: soma.valor + Number(r.valor_total || 0),
    }),
    { litros: 0, valor: 0 }
  );
  const totaisMes = somar(grupoMes?.registros || []);
  const codigoClienteSelecionado =
    options?.clientes.find((c) => c.id === clienteId)?.codigo_cliente ?? "";
  const visibleRecordIds = registrosTabela.map((r) => r.id);
  const allVisibleRecordsSelected =
    visibleRecordIds.length > 0 && visibleRecordIds.every((id) => selecionados.has(id));
  const someVisibleRecordsSelected = visibleRecordIds.some((id) => selecionados.has(id));
  const selectVisibleRecords = (marcado: boolean) => selecionar(visibleRecordIds, marcado);
  const selectAllRecordsRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input) input.indeterminate = someVisibleRecordsSelected && !allVisibleRecordsSelected;
    },
    [someVisibleRecordsSelected, allVisibleRecordsSelected]
  );
  const duplicadosNoMes =
    grupoMes?.registros.filter((r) => duplicados.has(chaveDuplicidadeAbastecimento(r))).length ?? 0;

  /* Só permanece selecionado o que está na tabela aberta. */
  const idsTabela = registrosTabela.map((r) => r.id).join("|");
  useEffect(() => {
    const visiveis = new Set(idsTabela.split("|"));
    setSelecionados((atual) => {
      const proximo = new Set([...atual].filter((id) => visiveis.has(id)));
      return proximo.size === atual.size ? atual : proximo;
    });
  }, [idsTabela]);

  const selecionar = (ids: string[], marcado: boolean) =>
    setSelecionados((atual) => {
      const proximo = new Set(atual);
      ids.forEach((id) => (marcado ? proximo.add(id) : proximo.delete(id)));
      return proximo;
    });

  const setFiltro = (chave: keyof typeof FILTROS_PASTA, valor: string) =>
    setFiltros((atual) => ({ ...atual, [chave]: valor }));

  /* ---------- Formulário ---------- */
  const setField = (key: keyof Form, value: string | boolean) => {
    setForm((atual) => {
      const next = { ...atual, [key]: value };
      if (key === "litros" || key === "valor_unitario") {
        const litros = Number(next.litros);
        const unitario = Number(next.valor_unitario);
        if (litros > 0 && unitario > 0) next.valor_total = (litros * unitario).toFixed(2);
      }
      return next;
    });
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setPersistedId(null);
    setFiles(semArquivos());
    setForm(novoForm());
  };

  const abrirPasta = (id: string) => {
    const consulta = buscaCliente.trim();
    const achouRegistro =
      Boolean(consulta) &&
      records.some(
        (r) => cotistasDoRegistro(r).includes(id) && abastecimentoCorrespondeBusca(r, consulta)
      );
    closeForm();
    setFiltros({ ...FILTROS_PASTA, busca: achouRegistro ? consulta : "" });
    setSomenteDuplicados(false);
    setAeronaveSel(null);
    setMesSel(null);
    setClienteId(id);
  };

  const editRecord = useCallback((item: Abastecimento) => {
    const valores = Object.fromEntries(
      Object.entries(item)
        .filter(([key]) => key in novoForm())
        .map(([key, value]) => [
          key,
          key === "voo_emprestado" || key === "rateio_entre_cotistas"
            ? isTrueFlag(value)
            : String(value ?? ""),
        ])
    );
    const ids = cotistasDoRegistro(item);
    setClienteId((atual) => (atual && ids.includes(atual) ? atual : ids[0] || null));
    setForm({ ...novoForm(), ...valores } as Form);
    setAeronaveSel(item.matricula_registro || "Sem aeronave");
    setMesSel(String(item.data || "").slice(0, 7));
    setFiles(semArquivos());
    setEditing(item);
    setPersistedId(item.id);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (!initialRecordId || loading || initialOpened.current) return;
    initialOpened.current = true;
    const item = records.find((r) => r.id === initialRecordId);
    if (item) editRecord(item);
    else notifyError("O abastecimento pendente não foi encontrado no controle.");
  }, [editRecord, initialRecordId, loading, notifyError, records]);

  const save = async () => {
    const litros = Number(form.litros);
    const valorTotal = Number(form.valor_total || litros * Number(form.valor_unitario || 0));
    if (!form.data || !form.local || !form.aeronave_id || !(litros > 0) || !(valorTotal > 0)) {
      notifyError("Informe data, local, aeronave, litros e valor total válidos.");
      return;
    }
    if (form.status === "pago" && !form.data_pagamento) {
      notifyError("Informe a data do pagamento para um abastecimento pago.");
      return;
    }

    setSaving(true);
    try {
      const ehSocio = Boolean(options?.socios.some((s) => s.id === clienteId));
      const payload = {
        ...form,
        abastecimento_id: undefined,
        /* Na edição o responsável original é preservado. */
        cliente_id: editing ? editing.cliente_id || null : ehSocio ? null : clienteId,
        socio_id: editing ? editing.socio_id || null : ehSocio ? clienteId : null,
        litros,
        valor_unitario: Number(form.valor_unitario || valorTotal / litros),
        valor_total: valorTotal,
        desconto: form.desconto ? Number(form.desconto) : null,
      };

      let recordId = editing?.id || persistedId;
      if (recordId) {
        await atualizarAbastecimento(recordId, payload);
      } else {
        const criado = await criarAbastecimento(payload);
        recordId = criado.id;
        setPersistedId(recordId);
      }
      if (!recordId) throw new Error("O Worker não retornou o ID do abastecimento.");

      const falhas: string[] = [];
      for (const type of ["comanda", "nota", "boleto"] as const) {
        const file = files[type];
        if (!file) continue;
        try {
          await anexarArquivoAbastecimento(recordId, type, file);
          setFiles((atual) => ({ ...atual, [type]: null }));
        } catch {
          falhas.push(type);
        }
      }

      if (falhas.length) {
        notifyError(`Abastecimento salvo. Não foi possível enviar: ${falhas.join(", ")}.`);
      } else {
        notifySuccess(editing ? "Abastecimento atualizado." : "Abastecimento registrado.");
        closeForm();
      }
      await load();
    } catch (reason) {
      const erro = reason as { code?: string; message?: string } | null;
      const codigo = String(erro?.code || erro?.message || "").toLowerCase();
      notifyError(
        codigo.includes("abastecimento_duplicado")
          ? "Este abastecimento já está lançado para o mesmo cotista, data, nota, comanda, litros e valor."
          : userFacingMessage(reason, "Não foi possível salvar o abastecimento.")
      );
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Ações ---------- */
  const remove = async (id: string) => {
    if (!window.confirm("Excluir este abastecimento?")) return;
    try {
      await excluirAbastecimento(id);
      if (editing?.id === id) closeForm();
      notifySuccess("Abastecimento excluído.");
      await load();
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível excluir o abastecimento."));
    }
  };

  const removeSelected = async () => {
    const ids = Array.from(selecionados);
    if (!ids.length || excluindo) return;
    if (!window.confirm(`Excluir ${ids.length} abastecimento(s)? Esta ação não pode ser desfeita.`)) return;

    setExcluindo(true);
    const resultados = await Promise.allSettled(ids.map((id) => excluirAbastecimento(id)));
    const falhas = ids.filter((_, i) => resultados[i].status === "rejected");
    if (editing && ids.includes(editing.id) && !falhas.includes(editing.id)) closeForm();
    setSelecionados(new Set(falhas));
    if (falhas.length) {
      notifyError(`${ids.length - falhas.length} excluído(s), ${falhas.length} com falha.`);
    } else {
      notifySuccess(`${ids.length} abastecimento(s) excluído(s).`);
    }
    await load();
    setExcluindo(false);
  };

  const upload = async (id: string, type: TipoArquivo, file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notifyError("O arquivo deve ter no máximo 10 MB.");
      return;
    }
    try {
      await anexarArquivoAbastecimento(id, type, file);
      notifySuccess("Arquivo anexado.");
      await load();
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível anexar o arquivo."));
    }
  };

  const previewFile = async (id: string, type: TipoArquivo) => {
    try {
      const blob = await baixarArquivoAbastecimento(id, type);
      setPreview({ url: URL.createObjectURL(blob), mime: blob.type, tipo: type });
    } catch (reason) {
      notifyError(userFacingMessage(reason, "Não foi possível abrir o anexo."));
    }
  };

  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const visualizarAnexoDoFormulario = (type: TipoAnexo, file: File | null) => {
    if (!file) {
      if (editing) void previewFile(editing.id, type);
      return;
    }
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview({ url: URL.createObjectURL(file), mime: file.type, tipo: type });
  };

  return (
    <div className="app-page diario-bordo route-enter space-y-5">
      <AnimatedToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        placement="fixed"
        position="top-right"
        maxVisible={1}
        onPause={pause}
        onResume={resume}
        labels={{ dismiss: "Fechar aviso", region: "Notificações", more: "Mais {count}" }}
      />

      {!clienteId && (
        <>
          <div className="app-page-header">
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-[hsl(var(--foreground))]">
              <span className="app-section-icon app-section-icon--info">
                <Fuel size={18} />
              </span>
              Controle de Abastecimento
            </h1>
            {aoVoltar && (
              <Button type="button" variant="outline" onClick={aoVoltar} className="btn gap-1.5">
                <ChevronLeft size={15} /> Voltar
              </Button>
            )}
          </div>
          <div className="app-segmented" role="tablist">
            {(
              [
                ["registros", "Histórico de abastecimentos", Fuel],
                ["fornecedores", "Fornecedores", Building2],
              ] as const
            ).map(([valor, rotulo, Icon]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={tab === valor}
                onClick={() => setTab(valor)}
                className={tab === valor ? "is-active" : ""}
              >
                <Icon size={14} className="mr-1.5 inline" /> {rotulo}
              </button>
            ))}
          </div>
        </>
      )}

      {tab === "fornecedores" && !clienteId ? (
        <FornecedorTab options={options} onSaved={() => void load()} onError={notifyError} />
      ) : (
        <>
          {formOpen && (
            <AbastecimentoForm
              key={editing?.id || "novo"}
              form={form}
              options={options}
              voos={voos}
              editing={editing}
              saving={saving}
              files={files}
              setFiles={setFiles}
              setField={setField}
              onVisualizarAnexo={visualizarAnexoDoFormulario}
              onError={notifyError}
              onClose={closeForm}
              onSave={() => void save()}
            />
          )}

          {!clienteId ? (
            <section className="rounded-2xl border border-slate-200/80 bg-slate-100/50 p-5 dark:border-white/[0.06] dark:bg-transparent sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/[0.08]">
                <Field className="w-full gap-1.5 sm:max-w-xs">
                  <FieldLabel className={fieldLabel}>Buscar em todos os registros</FieldLabel>
                  <div className="app-search">
                    <Search size={14} />
                    <input
                      value={buscaCliente}
                      onChange={(e) => setBuscaCliente(e.target.value)}
                      aria-label="Buscar cotista ou qualquer dado dos abastecimentos"
                      placeholder="Número, comanda, nota, local..."
                    />
                  </div>
                </Field>
              </div>
              <nav aria-label="Pastas de abastecimento por cotista" className={gradePastas}>
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-44 rounded-2xl" />)
                ) : cotistasFiltrados.length ? (
                  cotistasFiltrados.map((c) => (
                    <FuelFolderGlassCard
                      key={c.id}
                      clientName={c.nome}
                      aircraftList={c.aeronaves}
                      liters={c.litros}
                      year={anoAtual}
                      count={c.quantidade}
                      openCount={c.abertos}
                      fillPct={(c.litros / maxLitros) * 100}
                      onClick={() => abrirPasta(c.id)}
                    />
                  ))
                ) : (
                  <div className="col-span-full">
                    <EstadoVazio label="Nenhum cotista ou registro encontrado." />
                  </div>
                )}
              </nav>
            </section>
          ) : (
            <div className="space-y-4">
              {!grupoMes && (
              <OriginButton
                type="button"
                className="h-9 w-auto gap-1.5 rounded-lg px-3 text-xs"
                onClick={() => {
                  closeForm();
                  if (variasAeronaves && grupoAeronave) setAeronaveSel(null);
                  else setClienteId(null);
                }}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {variasAeronaves && grupoAeronave
                    ? "Voltar para as aeronaves"
                    : "Voltar para todas as pastas"}
              </OriginButton>
              )}

              {grupoAeronave && grupoMes && (
                <>
              {/* Cabeçalho da pasta aberta */}
              <div className="space-y-4 rounded-xl border border-[rgba(17,46,85,1)] bg-white p-5 dark:border-white/[0.08] dark:bg-[#0C131B]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <OriginButton
                    type="button"
                    onClick={() => {
                      closeForm();
                      setMesSel(null);
                      setFiltros(FILTROS_PASTA);
                      setSomenteDuplicados(false);
                    }}
                    className="h-9 w-auto gap-1.5 rounded-lg px-3 text-xs"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar para os meses
                  </OriginButton>
                  <OriginButton
                    type="button"
                    onClick={() => {
                      closeForm();
                      setFormOpen(true);
                    }}
                    className="h-9 w-auto whitespace-nowrap rounded-lg px-3.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Lançar para {(cotista?.nome || "Cotista")}
                  </OriginButton>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#003D6B]/20 bg-[#003D6B]/10 text-[#003D6B] dark:border-[#2EE076]/30 dark:bg-[#16C75E]/10 dark:text-[#2EE076]">
                      <FuelPumpGlyph className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {(cotista?.nome || "Cotista")}
                      </h2>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {grupoAeronave.matricula} · {nomeMesAno(grupoMes.chave)}
                        {codigoClienteSelecionado ? ` · Código ${codigoClienteSelecionado}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6 text-right font-mono tabular-nums">
                    {[
                      ["Litros", `${totaisMes.litros.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} L`],
                      ["Valor total", money(totaisMes.valor)],
                      ["Média / L", totaisMes.litros > 0 ? money(totaisMes.valor / totaisMes.litros) : "—"],
                    ].map(([rotulo, valor]) => (
                      <div key={rotulo}>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">{rotulo}</div>
                        <div className={`text-base font-semibold ${rotulo === "Valor total" ? "text-[#003D6B] dark:text-[#2EE076]" : "text-slate-900 dark:text-white"}`}>{valor}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Tabs
                    value={filtros.status || "todos"}
                    onValueChange={(value) => setFiltro("status", value === "todos" ? "" : value)}
                    className="w-fit"
                  >
                    <TabsList aria-label="Filtrar por status" className="w-fit">
                      {filtrosStatusPasta.map(({ value, label }) => (
                        <TabsTrigger
                          key={label}
                          value={value || "todos"}
                          className="px-3 py-1.5 text-xs dark:!text-slate-200 data-[state=active]:!text-white dark:data-[state=active]:!text-[#08210F]"
                        >
                          {label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  {temEmprestimo && (
                    <Tabs
                      value={filtros.tipo || "todos"}
                      onValueChange={(value) => setFiltro("tipo", value === "todos" ? "" : value)}
                      className="w-fit"
                    >
                      <TabsList aria-label="Tipo de voo" className="w-fit">
                        {filtrosTipoVoo.map(({ value, label }) => (
                          <TabsTrigger
                            key={label}
                            value={value || "todos"}
                            className="px-3 py-1.5 text-xs dark:!text-slate-200 data-[state=active]:!text-white dark:data-[state=active]:!text-[#08210F]"
                          >
                            {label}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  )}
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <label className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      value={filtros.busca}
                      onChange={(event) => setFiltro("busca", event.target.value)}
                      placeholder="Buscar em qualquer dado do registro..."
                      aria-label="Buscar abastecimentos"
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-white/[0.08] dark:bg-[#0C131B] dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    aria-pressed={somenteDuplicados}
                    onClick={() => setSomenteDuplicados((current) => !current)}
                    className={`btn text-xs font-medium ${somenteDuplicados ? "border-amber-500/50 text-amber-700 dark:text-amber-300" : ""}`}
                  >
                    Duplicados ({duplicadosNoMes})
                  </button>
                </div>
              </div>

              {selecionados.size > 0 && (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#0C131B]"
                  role="region"
                  aria-label="Ações dos abastecimentos selecionados"
                >
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {selecionados.size}{" "}
                    {selecionados.size === 1 ? "abastecimento selecionado" : "abastecimentos selecionados"}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={excluindo || loading}
                    onClick={() => void removeSelected()}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    {excluindo ? "Excluindo..." : "Excluir selecionados"}
                  </Button>
                </div>
              )}

              {/* Tabela de lançamentos */}
              <div className="overflow-hidden rounded-xl border border-[rgba(34,62,100,1)] bg-white dark:border-white/[0.08] dark:bg-[#0C131B]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1040px] table-fixed border-collapse text-[11px]">
                    <colgroup>
                      <col style={{ width: "3%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "7%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "6%" }} />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                        <th className="px-2 py-3 text-center">
                          <input
                            ref={selectAllRecordsRef}
                            type="checkbox"
                            aria-label="Selecionar todos os abastecimentos visíveis"
                            checked={allVisibleRecordsSelected}
                            disabled={loading || excluindo || visibleRecordIds.length === 0}
                            onChange={(event) => selectVisibleRecords(event.target.checked)}
                            className="h-4 w-4 accent-[#003D6B] dark:accent-[#2EE076]"
                          />
                        </th>
                        <th className="px-5 py-3 font-medium">Data</th>
                        <th className="px-3 py-3 font-medium">Nº voo</th>
                        <th className="px-3 py-3 font-medium">Local</th>
                        <th className="px-3 py-3 font-medium">Trecho</th>
                        <th className="px-3 py-3 font-medium">Comanda</th>
                        <th className="px-3 py-3 font-medium">Nº da nota</th>
                        <th className="px-3 py-3 font-medium">Boleto</th>
                        <th className="px-3 py-3 text-right font-medium">Litros</th>
                        <th className="whitespace-nowrap px-3 py-3 text-right font-medium">Valor Un.</th>
                        <th className="px-3 py-3 text-right font-medium">Valor total</th>
                        <th className="px-3 py-3 font-medium">Status</th>
                        <th className="px-2 py-3 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {loading ? (
                        <tr>
                          <td colSpan={13} className="p-5">
                            <div className="skeleton h-10 rounded-lg" />
                          </td>
                        </tr>
                      ) : registrosTabela.length ? (
                        registrosTabela.map((record) => (
                          <AbastecimentoLinhaCotista
                            key={record.id}
                            record={record}
                            onEdit={editRecord}
                            onDelete={(id) => void remove(id)}
                            selected={selecionados.has(record.id)}
                            onToggleSelect={(id, selected) => selecionar([id], selected)}
                            deletingSelected={excluindo}
                            onUpload={(id, type, file) => void upload(id, type, file)}
                            onPreview={(id, type) => void previewFile(id, type)}
                            onAbrirDiario={(item) => {
                              if (!item.lancamento_diario_id) return;
                              const ano = Number(String(item.data || "").slice(0, 4));
                              const mes = Number(String(item.data || "").slice(5, 7));
                              aoAbrirLancamentoDiario?.({
                                lancamentoId: item.lancamento_diario_id,
                                aeronaveId: item.aeronave_id ?? undefined,
                                ano: Number.isFinite(ano) && ano > 0 ? ano : undefined,
                                mes: Number.isFinite(mes) && mes > 0 ? mes : undefined,
                              });
                            }}
                          />
                        ))
                      ) : (
                        <tr>
                          <td colSpan={13} className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                            Nenhum lançamento encontrado nesta pasta.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    {!loading && registrosTabela.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50/70 font-mono font-semibold tabular-nums text-slate-900 dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-white">
                          <td />
                          <td colSpan={4} className="px-5 py-3">
                            Total ({registrosTabela.length} lançamento(s))
                          </td>
                          <td />
                          <td />
                          <td />
                          <td className="px-3 py-3 text-right">
                            {totais.litros.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L
                          </td>
                          <td />
                          <td className="px-3 py-3 text-right text-[#003D6B] dark:text-[#2EE076]">
                            {money(totais.valor)}
                          </td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
                </>
              )}

              {loading && !records.length ? (
                <div className="skeleton h-40 rounded-xl" />
              ) : grupoAeronave && grupoMes ? null : grupoAeronave ? (
                <nav aria-label="Pastas por mês" className={gradeSimples}>
                  {grupoAeronave.meses.map((mes) => (
                    <FolderCard
                      key={mes.chave}
                      name={nomeMesAno(mes.chave)}
                      description={`${litrosTexto(somar(mes.registros).litros)} · ${money(somar(mes.registros).valor)}`}
                      count={mes.registros.length}
                      duplicates={mes.registros.filter((r) => duplicados.has(chaveDuplicidadeAbastecimento(r))).length}
                      onClick={() => setMesSel(mes.chave)}
                    />
                  ))}
                </nav>
              ) : grupos.length ? (
                <nav aria-label="Pastas por aeronave" className={gradeSimples}>
                  {grupos.map((grupo) => (
                    <FolderCard
                      key={grupo.chave}
                      name={grupo.matricula}
                      description={`${litrosTexto(somar(grupo.registros).litros)} · ${money(somar(grupo.registros).valor)}`}
                      count={grupo.registros.length}
                      onClick={() => {
                        setAeronaveSel(grupo.chave);
                        setMesSel(null);
                      }}
                    />
                  ))}
                </nav>
              ) : (
                <div className="space-y-3 text-center">
                  <EstadoVazio label="Nenhum lançamento encontrado nesta pasta." />
                  <Button
                    type="button"
                    className="btn btn-primary gap-1.5 font-bold"
                    onClick={() => {
                      closeForm();
                      setFormOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Novo abastecimento
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="w-[min(92vw,960px)] max-w-5xl p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-extrabold uppercase">Anexo · {preview?.tipo}</DialogTitle>
          </DialogHeader>
          {preview &&
            (preview.mime.startsWith("image/") ? (
              <img src={preview.url} alt={`Anexo ${preview.tipo}`} className="mx-auto max-h-[78vh] object-contain" />
            ) : (
              <iframe src={preview.url} title={`Anexo ${preview.tipo}`} className="h-[78vh] w-full rounded-xl bg-white" />
            ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
 * Formulário de abastecimento
 * ========================================================== */
function CampoAnexo({
  label,
  file,
  existingUrl,
  onFileChange,
  onVisualizar,
  onError,
}: {
  label: string;
  file: File | null;
  existingUrl?: string | null;
  onFileChange: (file: File) => void;
  onVisualizar: () => void;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const anexado = Boolean(file || existingUrl);
  const nome = file?.name || (existingUrl ? "Anexado" : "");

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={anexado ? `Visualizar ${label} anexado` : `Anexar ${label}`}
        title={anexado ? `Abrir ${label} anexado` : `Anexar ${label}`}
        className={`h-10 w-10 min-h-0 shrink-0 p-0 ${anexado ? "text-[var(--app-info)]" : ""}`}
        onClick={() => (anexado ? onVisualizar() : inputRef.current?.click())}
      >
        <CircleFadingArrowUpIcon aria-hidden="true" />
      </Button>
      {anexado && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Substituir ${label}`}
          title={`Substituir ${label}`}
          className="h-8 w-8 min-h-0 shrink-0 p-0"
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={14} aria-hidden="true" />
        </Button>
      )}
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={(event) => {
          const escolhido = event.currentTarget.files?.[0];
          if (escolhido) {
            if (escolhido.size > 10 * 1024 * 1024) onError("O arquivo deve ter no máximo 10 MB.");
            else onFileChange(escolhido);
          }
          event.currentTarget.value = "";
        }}
      />
      {nome && <span className="max-w-20 truncate text-[10px] font-semibold">{nome}</span>}
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Field className="gap-1.5">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      {children}
    </Field>
  );
}

function AbastecimentoForm({
  form,
  options,
  voos,
  editing,
  saving,
  files,
  setFiles,
  setField,
  onVisualizarAnexo,
  onError,
  onClose,
  onSave,
}: {
  form: Form;
  options: AbastecimentoOpcoes | null;
  voos: NumeroVooOpcao[];
  editing: Abastecimento | null;
  saving: boolean;
  files: Arquivos;
  setFiles: React.Dispatch<React.SetStateAction<Arquivos>>;
  setField: (key: keyof Form, value: string | boolean) => void;
  onVisualizarAnexo: (type: TipoAnexo, file: File | null) => void;
  onError: (message: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const [trechosAberto, setTrechosAberto] = useState(false);
  const [mesTrechos, setMesTrechos] = useState(() => (form.data || hojeLocal()).slice(0, 7));
  const [confirmarEmprestimo, setConfirmarEmprestimo] = useState(false);
  const formRef = useRef<HTMLElement>(null);

  /* Leva a tela até o formulário ao clicar em Editar. */
  useEffect(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const diariosDoMes = (options?.trechos_diario || []).filter(
    (d) => d.aeronave_id === form.aeronave_id && String(d.data_registro || "").slice(0, 7) === mesTrechos
  );

  const opcoesVoo = new Map<string, { id: string; label: string; origem?: string | null; destino?: string | null }>();
  voos.forEach((voo) => {
    const numero = voo.numero_voo?.trim();
    if (!numero || opcoesVoo.has(numero)) return;
    const rota = voo.origem || voo.destino ? ` · ${voo.origem || "?"} X ${voo.destino || "?"}` : "";
    const quando = voo.data_agendada ? ` · ${date(voo.data_agendada)}` : "";
    opcoesVoo.set(numero, { id: numero, label: `${numero}${quando}${rota}`, origem: voo.origem, destino: voo.destino });
  });
  const vooAtual = form.numero_voo.trim();
  if (vooAtual && !opcoesVoo.has(vooAtual)) opcoesVoo.set(vooAtual, { id: vooAtual, label: vooAtual });

  const anexo = (type: TipoAnexo, label: string, existingUrl?: string | null) => (
    <CampoAnexo
      label={label}
      file={files[type]}
      existingUrl={existingUrl}
      onFileChange={(file) => setFiles((atual) => ({ ...atual, [type]: file }))}
      onVisualizar={() => onVisualizarAnexo(type, files[type])}
      onError={onError}
    />
  );
  const entrada = (key: keyof Form, type = "text", placeholder?: string) => (
    <Input
      type={type}
      step={type === "number" ? "0.01" : undefined}
      placeholder={placeholder}
      value={String(form[key])}
      onChange={(e) => setField(key, e.target.value)}
      className={`${fieldControl} min-w-0 flex-1`}
    />
  );
  const statusConhecido = ["pendente", "pago", "cancelado"].includes(form.status);

  return (
    <section ref={formRef} className="my-[55px] space-y-4 rounded-xl border border-[rgba(25,55,93,1)] bg-white px-5 py-3.5 dark:border-white/[0.08] dark:bg-[#0C131B]">
      <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3">
        <h3 className="text-sm font-extrabold">{editing ? "Editar abastecimento" : "Novo abastecimento"}</h3>
        <button type="button" onClick={onClose} aria-label="Fechar formulário" className="btn min-h-0 p-1.5">
          <X size={14} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex items-center gap-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={form.voo_emprestado}
            onChange={(e) =>
              e.target.checked ? setConfirmarEmprestimo(true) : setField("voo_emprestado", false)
            }
            className="h-4 w-4"
          />
          Voo emprestado
        </label>

        <Campo label="Responsabilidade financeira">
          <Select
            value={form.rateio_entre_cotistas ? "rateado" : "cotista"}
            onValueChange={(v) => setField("rateio_entre_cotistas", v === "rateado")}
          >
            <SelectTrigger aria-label="Responsabilidade financeira" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cotista">Somente o cotista selecionado</SelectItem>
              <SelectItem value="rateado">Rateado entre cotistas</SelectItem>
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Status">
          <Select
            value={form.status || "pendente"}
            onValueChange={(v) => {
              setField("status", v);
              if (v !== "pago") setField("data_pagamento", "");
            }}
          >
            <SelectTrigger aria-label="Status" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pendente">Pendente</SelectItem>
              <SelectItem value="pago">Pago</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
              {form.status && !statusConhecido && <SelectItem value={form.status}>{form.status}</SelectItem>}
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Aeronave *">
          <SearchableCombobox
            items={(options?.aeronaves || []).map((a) => ({
              id: a.id,
              label: `${a.matricula_registro} · ${a.fabricante || ""} ${a.modelo || ""}`,
            }))}
            value={form.aeronave_id}
            onChange={(v) => {
              setField("aeronave_id", v);
              setField("lancamento_diario_id", "");
              setField("numero_voo", "");
              setField("trecho", "");
            }}
            placeholder="Selecione a aeronave"
            searchPlaceholder="Buscar matrícula ou modelo"
            emptyMessage="Nenhuma aeronave encontrada."
            icon={<Plane size={14} />}
          />
        </Campo>

        <Campo label="Número do voo">
          <SearchableCombobox
            items={Array.from(opcoesVoo.values()).map(({ id, label }) => ({ id, label }))}
            value={form.numero_voo}
            onChange={(v) => {
              const voo = opcoesVoo.get(v);
              setField("numero_voo", v);
              setField("lancamento_diario_id", "");
              if (voo?.origem || voo?.destino)
                setField("trecho", `${voo.origem || "?"} X ${voo.destino || "?"}`);
            }}
            placeholder={form.aeronave_id ? "Selecione o voo (opcional)" : "Selecione a aeronave"}
            searchPlaceholder="Buscar número do voo"
            emptyMessage="Nenhum voo encontrado."
            icon={<Plane size={14} />}
            disabled={!form.aeronave_id}
            clearable
          />
        </Campo>

        <Campo label="Data *">{entrada("data", "date")}</Campo>

        <Campo label="Local / aeródromo *">
          <SearchableCombobox
            items={(options?.aerodromos || []).map((a) => ({
              id: a.id,
              label: `${a.designativo_icao || a.id} · ${a.nome || ""}`,
            }))}
            value={form.local}
            onChange={(v) => setField("local", v)}
            placeholder="Selecione o aeródromo"
            searchPlaceholder="Buscar ICAO ou nome"
            emptyMessage="Nenhum aeródromo encontrado."
            icon={<MapPin size={14} />}
          />
        </Campo>

        <div className="relative">
          <Campo label="Trecho">
            <div className="flex gap-2">
              {entrada("trecho", "text", "Informe ou selecione no diário")}
              <Button
                type="button"
                size="icon"
                variant="outline"
                title="Trechos do diário de bordo"
                disabled={!form.aeronave_id}
                onClick={() => setTrechosAberto((v) => !v)}
                className="h-10 w-10 shrink-0 p-0"
              >
                <CalendarRange size={14} />
              </Button>
            </div>
          </Campo>
          {trechosAberto && (
            <div className="absolute right-0 z-30 mt-1 w-[min(420px,calc(100vw-3rem))] rounded-xl border border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-3 shadow-xl">
              <input
                type="month"
                value={mesTrechos}
                onChange={(e) => setMesTrechos(e.target.value)}
                className={`${selectNativo} mb-2 w-full`}
              />
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {diariosDoMes.length ? (
                  diariosDoMes.map((d) => {
                    const trecho = d.trecho || `${d.aerodromo_partida || ""} X ${d.aerodromo_chegada || ""}`;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setField("lancamento_diario_id", d.id);
                          setField("numero_voo", d.numero_voo || "");
                          setField("trecho", trecho);
                          setTrechosAberto(false);
                        }}
                        className="w-full rounded-lg border border-[hsl(var(--border))] p-2 text-left text-xs"
                      >
                        <strong className="block">
                          {date(d.data_registro)} · {trecho}
                        </strong>
                        <span className="text-[var(--app-muted)]">
                          {d.cliente_nome || d.socio_nome || d.holding_nome || "Cotista não informado"}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="py-4 text-center text-xs">Nenhum lançamento neste mês.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <Campo label="Fornecedor">
          <SearchableCombobox
            items={(options?.fornecedores || []).map((f) => ({
              id: f.id,
              label: `${f.nome_fornecedor} · ${f.nome_cidade}${f.codigo_icao ? ` · ${f.codigo_icao}` : ""}`,
            }))}
            value={form.fornecedor_id}
            onChange={(v) => setField("fornecedor_id", v)}
            placeholder="Selecione o fornecedor"
            searchPlaceholder="Buscar fornecedor"
            emptyMessage="Nenhum fornecedor encontrado."
            icon={<Building2 size={14} />}
          />
        </Campo>

        <Campo label="Combustível">
          <Select value={form.tipo_combustivel || "JET A1"} onValueChange={(v) => setField("tipo_combustivel", v)}>
            <SelectTrigger aria-label="Combustível" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="JET A1">JET A1</SelectItem>
              <SelectItem value="AVGAS">AVGAS</SelectItem>
            </SelectContent>
          </Select>
        </Campo>

        <Campo label="Litros *">{entrada("litros", "number")}</Campo>
        <Campo label="Valor unitário (R$)">{entrada("valor_unitario", "number")}</Campo>
        <Campo label="Valor total (R$) *">{entrada("valor_total", "number")}</Campo>
        <Campo label="Desconto (R$)">{entrada("desconto", "number")}</Campo>
        <Campo label="Nº comanda">
          <div className="flex min-w-0 gap-2">
            {entrada("numero_comanda", "text", "Comanda")}
            {anexo("comanda", "comanda", editing?.comanda_url)}
          </div>
        </Campo>
        <Campo label="Nº NF">
          <div className="flex min-w-0 gap-2">
            {entrada("numero_nf", "text", "NF")}
            {anexo("nota", "nota fiscal", editing?.nota_url)}
          </div>
        </Campo>
        <Campo label="Boleto">{anexo("boleto", "boleto", editing?.boleto_url)}</Campo>
        <Campo label="Vencimento do boleto">{entrada("data_vencimento_boleto", "date")}</Campo>
        {form.status === "pago" && <Campo label="Data do pagamento">{entrada("data_pagamento", "date")}</Campo>}
      </div>

      <Campo label="Observações">
        <Textarea
          value={form.observacao}
          onChange={(e) => setField("observacao", e.target.value)}
          className={`${fieldControl} min-h-20 resize-y`}
        />
      </Campo>

      <div className="flex justify-end gap-2 border-t border-[hsl(var(--border))] pt-4">
        <Button type="button" variant="outline" onClick={onClose} className="btn">
          Cancelar
        </Button>
        <Button type="button" disabled={saving} onClick={onSave} className="btn btn-primary font-bold">
          {saving ? "Salvando..." : "Salvar abastecimento"}
        </Button>
      </div>

      <Dialog open={confirmarEmprestimo} onOpenChange={setConfirmarEmprestimo}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-center text-base font-extrabold">
              Confirmar que este voo é de empréstimo?
            </DialogTitle>
          </DialogHeader>
          <div className="mt-3 flex justify-center gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmarEmprestimo(false)} className="btn">
              Cancelar
            </Button>
            <Button
              type="button"
              className="btn btn-primary font-bold"
              onClick={() => {
                setField("voo_emprestado", true);
                setConfirmarEmprestimo(false);
              }}
            >
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================================================
 * Fornecedores
 * ========================================================== */
const fornecedorVazio = {
  nome_cidade: "",
  codigo_icao: "",
  nome_fornecedor: "",
  pessoa_contato: "",
  telefone: "",
  preco_avgas: "",
  preco_jet: "",
};

const camposFornecedor: [keyof typeof fornecedorVazio, string][] = [
  ["nome_cidade", "Cidade *"],
  ["codigo_icao", "ICAO"],
  ["nome_fornecedor", "Fornecedor *"],
  ["pessoa_contato", "Pessoa de contato"],
  ["telefone", "Telefone"],
  ["preco_avgas", "Preço AVGAS"],
  ["preco_jet", "Preço JET"],
];

function FornecedorTab({
  options,
  onSaved,
  onError,
}: {
  options: AbastecimentoOpcoes | null;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(fornecedorVazio);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const fornecedores = (options?.fornecedores || []).filter((f) =>
    [f.nome_fornecedor, f.nome_cidade, f.codigo_icao, f.pessoa_contato]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const closeForm = () => {
    setForm(fornecedorVazio);
    setEditingId(null);
    setFormOpen(false);
  };

  const editar = (f: FornecedorCombustivel) => {
    setEditingId(f.id);
    setForm({
      nome_cidade: f.nome_cidade || "",
      codigo_icao: f.codigo_icao || "",
      nome_fornecedor: f.nome_fornecedor,
      pessoa_contato: f.pessoa_contato || "",
      telefone: f.telefone || "",
      preco_avgas: String(f.preco_avgas ?? ""),
      preco_jet: String(f.preco_jet ?? ""),
    });
    setFormOpen(true);
  };

  const salvar = async () => {
    if (!form.nome_cidade.trim() || !form.nome_fornecedor.trim()) {
      onError("Informe a cidade e o nome do fornecedor.");
      return;
    }
    const precoAvgas = form.preco_avgas.trim() ? Number(form.preco_avgas) : null;
    const precoJet = form.preco_jet.trim() ? Number(form.preco_jet) : null;
    if ([precoAvgas, precoJet].some((p) => p != null && (!Number.isFinite(p) || p < 0))) {
      onError("Informe preços válidos e não negativos.");
      return;
    }
    const payload = {
      nome_cidade: form.nome_cidade.trim(),
      codigo_icao: form.codigo_icao.trim().toUpperCase() || null,
      nome_fornecedor: form.nome_fornecedor.trim(),
      pessoa_contato: form.pessoa_contato.trim() || null,
      telefone: form.telefone.trim() || null,
      preco_avgas: precoAvgas,
      preco_jet: precoJet,
    };
    setSaving(true);
    try {
      if (editingId) await atualizarFornecedorAbastecimento(editingId, payload);
      else await criarFornecedorAbastecimento(payload);
      closeForm();
      onSaved();
    } catch (reason) {
      onError(userFacingMessage(reason, "Não foi possível salvar o fornecedor."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="app-search w-full sm:w-72">
          <Search size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar fornecedor..." />
        </div>
        <Button
          type="button"
          className="btn btn-primary gap-1.5 font-bold"
          onClick={() => {
            closeForm();
            setFormOpen(true);
          }}
        >
          <Plus size={13} /> Novo fornecedor
        </Button>
      </div>

      {formOpen && (
        <section className={`${card} space-y-3 p-4`}>
          <h3 className="text-sm font-extrabold">{editingId ? "Editar fornecedor" : "Novo fornecedor"}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {camposFornecedor.map(([key, label]) => (
              <Campo key={key} label={label}>
                <Input
                  type={key.startsWith("preco_") ? "number" : "text"}
                  min={key.startsWith("preco_") ? "0" : undefined}
                  step={key.startsWith("preco_") ? "0.01" : undefined}
                  maxLength={key === "codigo_icao" ? 4 : undefined}
                  value={form[key]}
                  onChange={(e) => setForm((atual) => ({ ...atual, [key]: e.target.value }))}
                  className={fieldControl}
                />
              </Campo>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeForm} className="btn">
              Cancelar
            </Button>
            <Button type="button" disabled={saving} onClick={() => void salvar()} className="btn btn-primary font-bold">
              {saving ? "Salvando..." : "Salvar fornecedor"}
            </Button>
          </div>
        </section>
      )}

      <section className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[900px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/[0.08]">
              {["Cidade", "ICAO", "Fornecedor", "Contato", "Telefone", "Preço AVGAS", "Preço JET", "Ações"].map((t) => (
                <th key={t} className="px-3 py-3 font-semibold text-slate-500">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
            {fornecedores.length ? (
              fornecedores.map((f) => (
                <tr key={f.id}>
                  <td className="px-3 py-3">{f.nome_cidade || "—"}</td>
                  <td className="px-3 py-3 font-bold text-[var(--app-info)]">{f.codigo_icao || "—"}</td>
                  <td className="px-3 py-3 font-bold">{f.nome_fornecedor}</td>
                  <td className="px-3 py-3">{f.pessoa_contato || "—"}</td>
                  <td className="px-3 py-3">{f.telefone || "—"}</td>
                  <td className="px-3 py-3">{f.preco_avgas != null ? money(Number(f.preco_avgas)) : "—"}</td>
                  <td className="px-3 py-3">{f.preco_jet != null ? money(Number(f.preco_jet)) : "—"}</td>
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => editar(f)} className="inline-flex items-center gap-1 font-bold text-[var(--app-info)]">
                      <Edit3 size={12} /> Editar
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="py-8 text-center">
                  Nenhum fornecedor encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
