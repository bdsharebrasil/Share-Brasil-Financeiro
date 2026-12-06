import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar,
  Gauge,
  Fuel,
  MapPin,
  DollarSign,
  Plane,
  Settings2,
  Info,
} from "lucide-react";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { buscarOpcoesDiario } from "@/lib/colaborador-api";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

interface CreateMonthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aircraftId: string;
  aircraftRegistration: string;
  month: number;
  year: number;
  currentModoCelula?: "tvoo" | "tempo_total" | null;
  previousMonthData: {
    celula_atual_ttotal?: number | null;
    celula_prox_revisao_ttotal?: number | null;
    horimetro_final?: number | null;
    aerodromo_base?: string | null;
    consumo_combustivel?: string | null;
    tem_tarifa_diaria?: boolean | null;
    tarifa_diaria?: number | null;
  } | null;
  onCreate: (data: any) => Promise<void>;
}

interface AerodromeRow {
  id: string;
  designativo: string;
  nome: string;
}

const MONTHS = [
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

export function CreateMonthDialog({
  open,
  onOpenChange,
  aircraftId,
  aircraftRegistration,
  month: initialMonth,
  year: initialYear,
  currentModoCelula,
  previousMonthData,
  onCreate,
}: CreateMonthDialogProps) {
  const [loading, setLoading] = useState(false);
  const [aerodromes, setAerodromes] = useState<{ id: string; designativo: string; name: string }[]>([]);
  const [aerodromesError, setAerodromesError] = useState<string | null>(null);

  // Modo de cálculo de célula
  const [modoCelula, setModoCelula] = useState<"tvoo" | "tempo_total">("tempo_total");
  const [modoConfirmed, setModoConfirmed] = useState(false);

  // Seleção de mês/ano
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [selectedYear, setSelectedYear] = useState(initialYear);

  // Form state
  const [formData, setFormData] = useState({
    celula_anterior: 0,
    celula_prox_revisao: 0,
    celula_anterior_tvoo: "",
    celula_prox_revisao_tvoo: 0,
    horimetro_inicio: 0,
    aerodromo_base: "",
    consumo_combustivel: "",
    tem_tarifa_diaria: false,
    tarifa_diaria: 0,
  });

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 7 }, (_, i) => currentYear - 4 + i);

  useEffect(() => {
    if (open) {
      fetchAerodromes();
      setSelectedMonth(initialMonth);
      setSelectedYear(initialYear);

      if (currentModoCelula) {
        setModoCelula(currentModoCelula);
        setModoConfirmed(false);
      } else {
        setModoCelula("tempo_total");
        setModoConfirmed(false);
      }

      if (previousMonthData?.celula_atual_ttotal) {
        setFormData({
          celula_anterior: previousMonthData.celula_atual_ttotal || 0,
          celula_prox_revisao: previousMonthData.celula_prox_revisao_ttotal || 0,
          celula_anterior_tvoo: "",
          celula_prox_revisao_tvoo: 0,
          horimetro_inicio: previousMonthData.horimetro_final || 0,
          aerodromo_base: previousMonthData.aerodromo_base || "",
          consumo_combustivel: previousMonthData.consumo_combustivel || "",
          tem_tarifa_diaria: previousMonthData.tem_tarifa_diaria || false,
          tarifa_diaria: previousMonthData.tarifa_diaria || 0,
        });
      } else {
        setFormData({
          celula_anterior: 0,
          celula_prox_revisao: 0,
          celula_anterior_tvoo: "",
          celula_prox_revisao_tvoo: 0,
          horimetro_inicio: 0,
          aerodromo_base: "",
          consumo_combustivel: "",
          tem_tarifa_diaria: false,
          tarifa_diaria: 0,
        });
      }
    }
  }, [open, previousMonthData, initialMonth, initialYear, currentModoCelula]);

  const fetchAerodromes = async () => {
    setAerodromesError(null);
    try {
      const data = await buscarOpcoesDiario();
      const aerodromesData = data as { aerodromos?: AerodromeRow[] };

      if (data && Array.isArray(aerodromesData.aerodromos)) {
        setFormData((current) => {
          const aerodromoAnterior = aerodromesData.aerodromos?.find((a) => a.id === current.aerodromo_base);
          return aerodromoAnterior ? { ...current, aerodromo_base: aerodromoAnterior.designativo } : current;
        });
        setAerodromes(
          aerodromesData.aerodromos.map((a) => ({
            id: a.id,
            designativo: a.designativo,
            name: a.nome,
          }))
        );
      } else {
        setAerodromes([]);
      }
    } catch (error) {
      console.error("Falha ao carregar aeródromos do D1:", error);
      setAerodromesError("Não foi possível carregar a lista de aeródromos.");
      setAerodromes([]);
    }
  };

  const revisaoTotalCalculada = formData.celula_prox_revisao > 0
    ? formData.celula_prox_revisao
    : formData.celula_prox_revisao_tvoo > 0
      && formData.celula_anterior_tvoo !== ""
      ? formData.celula_anterior + formData.celula_prox_revisao_tvoo - Number(formData.celula_anterior_tvoo)
      : 0;
  const revisaoTvooCalculada = formData.celula_prox_revisao_tvoo > 0
    ? formData.celula_prox_revisao_tvoo
    : formData.celula_prox_revisao > 0 && formData.celula_anterior_tvoo !== ""
      ? Number(formData.celula_anterior_tvoo) + formData.celula_prox_revisao - formData.celula_anterior
      : 0;

  const baseTvoo = formData.celula_anterior_tvoo === "" ? undefined : Number(formData.celula_anterior_tvoo);
  const baseTvooInvalida = baseTvoo !== undefined && (!Number.isFinite(baseTvoo) || baseTvoo < 0);

  const handleSubmit = async () => {
    if (baseTvooInvalida) return;

    setLoading(true);
    try {
      await onCreate({
        aeronave_id: aircraftId,
        mes: selectedMonth,
        ano: selectedYear,
        modo_celula: modoCelula,
        celula_anterior_ttotal: formData.celula_anterior || undefined,
        celula_atual_ttotal: formData.celula_anterior,
        celula_prox_revisao_ttotal: revisaoTotalCalculada || null,
        celula_anterior_tvoo: baseTvoo,
        celula_prox_revisao_tvoo: formData.celula_prox_revisao_tvoo || undefined,
        celula_disponivel_ttotal: formData.celula_prox_revisao
          ? formData.celula_prox_revisao - formData.celula_anterior
          : null,
        horimetro_inicio: formData.horimetro_inicio || null,
        horimetro_final: formData.horimetro_inicio || null,
        aerodromo_base: formData.aerodromo_base || null,
        consumo_combustivel: formData.consumo_combustivel || null,
        tem_tarifa_diaria: formData.tem_tarifa_diaria,
        tarifa_diaria: formData.tem_tarifa_diaria ? formData.tarifa_diaria : null,
      });
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  const horasDisponiveis = revisaoTotalCalculada - formData.celula_anterior;
  const horasDisponiveisTvoo = revisaoTvooCalculada - Number(formData.celula_anterior_tvoo);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-operacoes-folha="" className="db-month-dialog max-w-2xl">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Calendar size={17} /></span>
            Abrir diário mensal
          </DialogTitle>
          <DialogDescription className="text-sm">Configure os parâmetros da aeronave {aircraftRegistration} para o período selecionado.</DialogDescription>
        </DialogHeader>

        <div className="db-month-fields space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="diario-month" className="text-sm font-semibold">Mês</Label><Select value={String(selectedMonth)} onValueChange={(value) => setSelectedMonth(Number(value))}><SelectTrigger id="diario-month" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm"><SelectValue placeholder="Selecione o mês" /></SelectTrigger><SelectContent>{MONTHS.map((name, index) => <SelectItem key={name} value={String(index + 1)}>{name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="diario-year" className="text-sm font-semibold">Ano</Label><Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))}><SelectTrigger id="diario-year" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm"><SelectValue placeholder="Selecione o ano" /></SelectTrigger><SelectContent>{years.map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent></Select></div>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/[.04] p-4 shadow-sm">
            <div className="mb-3 flex items-start gap-3"><Settings2 size={17} className="mt-0.5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Modo de cálculo da célula</p><p className="mt-1 text-sm text-muted-foreground">Escolha qual referência será usada para controlar a disponibilidade.</p></div></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {([["tempo_total", "Tempo total", "Usa o horímetro total da aeronave."], ["tvoo", "Tempo de voo", "Usa somente as horas em voo."]] as const).map(([value, label, description]) => <button key={value} type="button" aria-pressed={modoCelula === value} onClick={() => { setModoCelula(value); setModoConfirmed(true); }} className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${modoCelula === value ? "border-primary bg-primary/10 text-primary shadow-sm" : "border-border bg-background/60 hover:border-primary/40 hover:bg-accent/50"}`}><span className="flex items-center gap-2 text-sm font-semibold"><Gauge size={15} /> {label}</span><span className="mt-1 block text-xs text-muted-foreground">{description}</span></button>)}
            </div>
            {modoConfirmed && <p className="mt-2 flex items-center gap-1.5 text-xs text-primary"><Info size={12} /> Modo selecionado: {modoCelula === "tvoo" ? "tempo de voo" : "tempo total"}.</p>}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="celula-anterior" className="text-sm font-medium">Célula anterior (h)</Label><Input id="celula-anterior" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.1" value={formData.celula_anterior || ""} onChange={(event) => setFormData((current) => ({ ...current, celula_anterior: Number(event.target.value) || 0 }))} placeholder="0,0" /></div>
            <div className="space-y-2"><Label htmlFor="celula-revisao" className="text-sm font-medium">Próxima revisão · Célula (h)</Label><Input id="celula-revisao" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.1" value={formData.celula_prox_revisao || ""} onChange={(event) => setFormData((current) => ({ ...current, celula_prox_revisao: Number(event.target.value) || 0 }))} placeholder="0,0" /><p className="text-xs text-muted-foreground">Disponível: {horasDisponiveis.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}h{!formData.celula_prox_revisao && revisaoTotalCalculada > 0 ? " · calculada pela TVOO" : ""}</p></div>
            <div className="space-y-2">
              <Label htmlFor="celula-anterior-tvoo" className="text-sm font-medium">Célula TVOO anterior (h)</Label>
              <Input id="celula-anterior-tvoo" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.01"
                value={formData.celula_anterior_tvoo} onChange={(event) => setFormData((current) => ({ ...current, celula_anterior_tvoo: event.target.value }))} placeholder="Herdar do mês anterior" />
            </div>
            <div className="space-y-2"><Label htmlFor="celula-revisao-tvoo" className="text-sm font-medium">Próxima revisão · Célula TVOO (h)</Label><Input id="celula-revisao-tvoo" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.1" value={formData.celula_prox_revisao_tvoo || ""} onChange={(event) => setFormData((current) => ({ ...current, celula_prox_revisao_tvoo: Number(event.target.value) || 0 }))} placeholder="0,0" /><p className="text-xs text-muted-foreground">Disponível: {formData.celula_anterior_tvoo === "" ? "calculado ao abrir o mês" : `${horasDisponiveisTvoo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`}{!formData.celula_prox_revisao_tvoo && revisaoTvooCalculada > 0 ? " · calculada pela CÉLULA" : ""}</p></div>
            <div className="space-y-2"><Label htmlFor="horimetro-inicio" className="text-sm font-medium">Horímetro inicial</Label><Input id="horimetro-inicio" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.1" value={formData.horimetro_inicio || ""} onChange={(event) => setFormData((current) => ({ ...current, horimetro_inicio: Number(event.target.value) || 0 }))} placeholder="0,0" /></div>
            <div className="space-y-2"><Label htmlFor="aerodromo-base" className="text-sm font-medium">Aeródromo base</Label><SearchableCombobox id="aerodromo-base" className="rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" items={aerodromes.map((aerodrome) => ({ id: aerodrome.designativo, label: `${aerodrome.designativo} · ${aerodrome.name}` }))} value={formData.aerodromo_base} onChange={(value, label) => setFormData((current) => ({ ...current, aerodromo_base: value || label.split(" · ")[0] }))} placeholder="Selecione o aeródromo" searchPlaceholder="Buscar aeródromo..." emptyMessage="Nenhum aeródromo encontrado." icon={<MapPin size={14} />} />{aerodromesError && <p className="text-xs text-destructive">{aerodromesError}</p>}</div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="consumo-combustivel" className="text-sm font-medium">Consumo de combustível</Label><div className="relative"><Fuel size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input id="consumo-combustivel" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 pl-9 shadow-sm" value={formData.consumo_combustivel} onChange={(event) => setFormData((current) => ({ ...current, consumo_combustivel: event.target.value }))} placeholder="Ex.: 180 L/H" /></div></div>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/30 px-4 py-3"><div><p className="flex items-center gap-1.5 text-sm font-medium"><DollarSign size={15} className="text-primary" /> Tarifa diária</p><p className="mt-1 text-xs text-muted-foreground">Aplicar tarifa aos lançamentos.</p></div><Switch checked={formData.tem_tarifa_diaria} onCheckedChange={(checked) => setFormData((current) => ({ ...current, tem_tarifa_diaria: checked }))} aria-label="Ativar tarifa diária" /></div>
            {formData.tem_tarifa_diaria && <div className="space-y-2 sm:col-start-2"><Label htmlFor="tarifa-diaria" className="text-sm font-medium">Valor da diária</Label><Input id="tarifa-diaria" className="h-11 rounded-xl border-[var(--app-card-line)] bg-background/70 shadow-sm" type="number" min="0" step="0.01" value={formData.tarifa_diaria || ""} onChange={(event) => setFormData((current) => ({ ...current, tarifa_diaria: Number(event.target.value) || 0 }))} placeholder="0,00" /></div>}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-secondary/30 p-3 text-sm text-muted-foreground"><Plane size={15} className="mt-0.5 shrink-0 text-primary" /><span>O diário será aberto para a aeronave selecionada e poderá receber os lançamentos de voo deste período.</span></div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancelar</Button><Button type="button" onClick={() => void handleSubmit()} disabled={loading || baseTvooInvalida} className="gap-2">{loading ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}{loading ? "Salvando..." : "Abrir diário"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
