import { userFacingMessage } from "@/lib/errors";
import DiarioConsumo, { DiarioDiscrepancias } from "@/components/diario/DiarioConsumo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, ChevronDown, Droplets, FileText, BookOpenCheck, CalendarDays, Check, Edit3, List, Plus, RefreshCw, Search, Trash2, X, PlaneTakeoff } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CircleAlert } from "lucide-react";
import { EstadoVazio, EtiquetaStatus } from "@/components/dashboard/ComponentesDashboard";
import DiarioAeronaveCard from "@/components/diario/DiarioAeronaveCard";
import { CreateMonthDialog } from "@/components/diario/CreateMonthDialog";
import DiarioBancoHoras from "@/components/diario/DiarioBancoHoras";
import DiarioLancamentoFormIntegrado from "@/components/diario/DiarioLancamentoForm";
import { AnimatedToastStack, useAnimatedToastStack } from "@/components/motion/animated-toast-stack";
import { atualizarHorimetroDiario, atualizarLancamentoDiario, atualizarMesDiario, buscarAeronavesShare, buscarDetalhesDiario, buscarOpcoesDiario, buscarResumoDiario, criarLancamentoDiario, criarMesDiario, excluirLancamentoDiario, anexarArquivoAbastecimento, type DiarioAeronaveResumo, type DiarioDetalhesResponse, type DiarioLancamento, type DiarioOpcoesResponse } from "@/lib/colaborador-api";

const card = "app-card";
const monthName = (month: number) => new Date(2000, month - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
const decimal = (value: number | string | null | undefined, digits = 1) => Number(value || 0).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const duration = (value: number | string | null | undefined) => {
  const totalMinutes = Math.max(0, Math.round(Number(value || 0) * 60));
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
};
const date = (value?: string | null) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const dataCurta = (value?: string | null) => value ? `${value.slice(8, 10)}/${value.slice(5, 7)}` : "—";
const time = (value?: string | null) => value ? value.slice(0, 5) : "—";
const tabelaDiarioStorageKey = (usuarioId: string) => `share-brasil:diario-bordo:tabela:${usuarioId}`;
const chaveDetalheDiario = (aeronaveId: string, periodo: { ano: number; mes: number }) => `${aeronaveId}:${periodo.ano}-${String(periodo.mes).padStart(2, "0")}`;
type PreferenciasTabelaDiario = { aba?: Aba; ascending?: boolean; modoCelula?: "ttotal" | "tvoo"; flightSearch?: string; expandidos?: string[] };
const nomeDestinoDiario = (entry: DiarioLancamento) => {
  if (entry.natureza_voo === "TR - Traslado" || entry.natureza_voo === "VT - Voo Teste") return entry.natureza_voo;
  return entry.voo_emprestado ? (entry.socio_tomador_nome || entry.cliente_tomador_nome || entry.socio_nome || entry.cliente_nome || "Não informado") : (entry.socio_nome || entry.cliente_nome || "Não informado");
};
function AjudaRegistros() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Ajuda sobre os registros de voo" className="no-print inline-flex size-8 shrink-0 items-center justify-center rounded-full text-primary hover:bg-muted focus-visible:outline-primary">
          <CircleAlert size={20} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label="Ajuda dos registros de voo" side="bottom" align="start" className="no-print w-80 max-w-[calc(100vw-2rem)] whitespace-normal text-sm">
        <dl className="m-0 space-y-3">
          <div>
            <dt className="font-semibold">Editar ou excluir</dt>
            <dd className="m-0 text-muted-foreground">Clique no número do voo (#). No celular, toque no voo para expandir e ver os botões de ação.</dd>
          </div>
          <div>
            <dt className="font-semibold">Expandir ou reduzir colunas</dt>
            <dd className="m-0 text-muted-foreground">No computador, arraste a borda direita da coluna. A largura fica salva neste navegador.</dd>
          </div>
        </dl>
      </PopoverContent>
    </Popover>
  );
}

export default function DiarioBordo({ usuarioId, aoVoltar, aoAbrirAerodromos }: { usuarioId?: string | null; aoVoltar?: () => void; aoAbrirAerodromos?: () => void }) {
  const now = useMemo(() => new Date(), []);
  const [ano, setAno] = useState(now.getFullYear());
  const [aeronaves, setAeronaves] = useState<DiarioAeronaveResumo[]>([]);
  const [options, setOptions] = useState<DiarioOpcoesResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const optionsRequest = useRef<Promise<boolean> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DiarioAeronaveResumo | null>(null);
  const [period, setPeriod] = useState({ ano, mes: now.getMonth() + 1 });
  const [details, setDetails] = useState<DiarioDetalhesResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const detailsContext = useRef<string | null>(null);
  const detailsRequest = useRef(0);
  const [monthEditor, setMonthEditor] = useState(false);
  const [entryEditor, setEntryEditor] = useState<DiarioLancamento | null | false>(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [flightSearch, setFlightSearch] = useState("");
  const [ascending, setAscending] = useState(true);
  const [tableTab, setTableTab] = useState<"todos" | "resumo" | "emprestimos" | "discrepancias">("todos");
  const [cellEditor, setCellEditor] = useState<{ tipo: "ttotal" | "tvoo"; campo: "anterior" | "revisao" } | null>(null);
  const [cellDraft, setCellDraft] = useState("");
  const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack({ limit: 4 });
  const showSuccess = useCallback((message: string) => showToast({ title: message, status: "success" }), [showToast]);
  const [modoConsumo, setModoConsumo] = useState<"celula" | "tvoo">("celula");
  const [modoCelula, setModoCelula] = useState<"ttotal" | "tvoo">("ttotal");
  const [lancamentosExpandidos, setLancamentosExpandidos] = useState<string[]>([]);
  const [preferenciasTabelaCarregadas, setPreferenciasTabelaCarregadas] = useState(false);
  const [editingHorimeter, setEditingHorimeter] = useState(false);
  const [horimeterDraft, setHorimeterDraft] = useState({ inicio: "", final: "", ativo: "" });

  useEffect(() => {
    setPreferenciasTabelaCarregadas(false);
    if (!usuarioId) return;
    try {
      const salvo = JSON.parse(window.localStorage.getItem(tabelaDiarioStorageKey(usuarioId)) || "null") as PreferenciasTabelaDiario | null;
      if (salvo?.aba) setTableTab(salvo.aba);
      if (typeof salvo?.ascending === "boolean") setAscending(salvo.ascending);
      if (salvo?.modoCelula) setModoCelula(salvo.modoCelula);
      if (typeof salvo?.flightSearch === "string") setFlightSearch(salvo.flightSearch);
      if (Array.isArray(salvo?.expandidos)) setLancamentosExpandidos(salvo.expandidos.filter((item): item is string => typeof item === "string"));
    } catch {
      // Preferências corrompidas não devem impedir o uso do diário.
    }
    setPreferenciasTabelaCarregadas(true);
  }, [usuarioId]);

  useEffect(() => {
    if (!usuarioId || !preferenciasTabelaCarregadas) return;
    try {
      const chave = tabelaDiarioStorageKey(usuarioId);
      const anterior = JSON.parse(window.localStorage.getItem(chave) || "null") as Record<string, unknown> | null;
      window.localStorage.setItem(chave, JSON.stringify({ ...anterior, aba: tableTab, ascending, modoCelula, flightSearch, expandidos: lancamentosExpandidos } satisfies PreferenciasTabelaDiario));
    } catch {
      // Preferências locais são opcionais.
    }
  }, [usuarioId, preferenciasTabelaCarregadas, tableTab, ascending, modoCelula, flightSearch, lancamentosExpandidos]);

  const loadList = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const [summary, frota] = await Promise.all([
        buscarResumoDiario(ano),
        buscarAeronavesShare("ativa").catch(() => null),
      ]);
      const dadosFrota = new Map((frota?.aeronaves || []).map((item) => [item.matricula_registro, { url_imagem: item.url_imagem, ano: item.ano }] as const));
      setAeronaves((Array.isArray(summary.aeronaves) ? summary.aeronaves : []).map((aircraft) => {
        const complemento = dadosFrota.get(aircraft.matricula_registro);
        return {
          ...aircraft,
          url_imagem: aircraft.url_imagem ?? complemento?.url_imagem ?? null,
          ano: aircraft.ano ?? complemento?.ano ?? null,
        };
      }));
    } catch (cause) {
      setError(userFacingMessage(cause, "Não foi possível carregar os diários de bordo."));
    } finally { setLoading(false); setRefreshing(false); }
  }, [ano]);

  const loadOptions = useCallback(async () => {
    if (options) return true;
    if (optionsRequest.current) return optionsRequest.current;
    setOptionsLoading(true);
    setOptionsError(null);
    const request = buscarOpcoesDiario()
      .then((loaded) => { setOptions(loaded); return true; })
      .catch((cause) => {
        setOptionsError(userFacingMessage(cause, "Não foi possível carregar as opções do formulário."));
        return false;
      })
      .finally(() => {
        setOptionsLoading(false);
        optionsRequest.current = null;
      });
    optionsRequest.current = request;
    return request;
  }, [options]);

  const openEntryEditor = (entry: DiarioLancamento | null = null) => {
    setEntryEditor(entry);
    if (!options) void loadOptions();
  };

  const loadDetails = useCallback(async (aircraft: DiarioAeronaveResumo, target = period, recuarSeVazio = false) => {
    const context = chaveDetalheDiario(aircraft.id, target);
    const request = ++detailsRequest.current;
    detailsContext.current = context;
    setDetails(null); setDetailsLoading(true); setError(null);
    try {
      let loaded = await buscarDetalhesDiario(aircraft.id, target.ano, target.mes);
      let alvoFinal = target;
      if (recuarSeVazio && !loaded.lancamentos?.length) {
        const indice = (item: { ano: number; mes: number }) => item.ano * 12 + item.mes;
        const anteriores = (loaded.meses_disponiveis || []).filter((item) => indice(item) < indice(target)).sort((a, b) => indice(b) - indice(a));
        for (const candidato of anteriores) {
          if (detailsRequest.current !== request) return;
          try {
            const tentativa = await buscarDetalhesDiario(aircraft.id, candidato.ano, candidato.mes);
            if (tentativa.lancamentos?.length) { loaded = tentativa; alvoFinal = { ano: candidato.ano, mes: candidato.mes }; break; }
          } catch {
            // Se um mês anterior falhar, mantém o mês inicial.
          }
        }
      }
      if (detailsRequest.current === request && detailsContext.current === context) {
        if (alvoFinal !== target) { detailsContext.current = chaveDetalheDiario(aircraft.id, alvoFinal); setPeriod(alvoFinal); }
        setDetails(loaded);
      }
    } catch (cause) {
      if (detailsRequest.current === request && detailsContext.current === context) setError(userFacingMessage(cause, "Não foi possível carregar este diário."));
    } finally {
      if (detailsRequest.current === request) setDetailsLoading(false);
    }
  }, [period]);

  useEffect(() => { void loadList(); }, [loadList]);

  const filteredAircraft = useMemo(() => aeronaves.filter((aircraft) => `${aircraft.matricula_registro} ${aircraft.fabricante || ""} ${aircraft.modelo || ""}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => compararTempoRestante(a, b)), [aeronaves, search]);
  const selectedMonthOptions = useMemo(() => {
    const values = new Map<string, { ano: number; mes: number }>();
    values.set(`${period.ano}-${period.mes}`, period);
    values.set(`${now.getFullYear()}-${now.getMonth() + 1}`, { ano: now.getFullYear(), mes: now.getMonth() + 1 });
    const detalhesAtivos = selected && detailsContext.current === chaveDetalheDiario(selected.id, period) ? details : null;
    for (const item of detalhesAtivos?.meses_disponiveis || []) values.set(`${item.ano}-${item.mes}`, { ano: item.ano, mes: item.mes });
    return [...values.values()].sort((a, b) => b.ano - a.ano || b.mes - a.mes);
  }, [details, selected, period, now]);

  const openAircraft = (aircraft: DiarioAeronaveResumo) => {
    const nextPeriod = { ano, mes: aircraft.mes_referencia || now.getMonth() + 1 };
    setEditingHorimeter(false); setCellEditor(null); detailsContext.current = chaveDetalheDiario(aircraft.id, nextPeriod); setDetails(null); setDetailsLoading(true); setSelected(aircraft); setPeriod(nextPeriod); setMonthEditor(false); setEntryEditor(false); setModoConsumo("celula"); void loadDetails(aircraft, nextPeriod, true);
  };
  const backToList = () => { detailsRequest.current++; detailsContext.current = null; setDetailsLoading(false); setSelected(null); setDetails(null); setEntryEditor(false); setMonthEditor(false); void loadList(true); };
  const changePeriod = (value: string) => { const [year, month] = value.split("-").map(Number); const next = { ano: year, mes: month }; setEditingHorimeter(false); setCellEditor(null); detailsContext.current = selected ? chaveDetalheDiario(selected.id, next) : null; setDetails(null); setDetailsLoading(Boolean(selected)); setPeriod(next); if (selected) void loadDetails(selected, next); setEntryEditor(false); setMonthEditor(false); };

  const saveMonth = async (payload: Record<string, unknown>, id?: string) => {
    if (!selected) return;
    setSaving(true); setError(null);
    try {
      if (id) await atualizarMesDiario(id, payload); else await criarMesDiario(payload);
      const next = { ano: Number(payload.ano), mes: Number(payload.mes) }; setPeriod(next); setMonthEditor(false); showSuccess(id ? "Parâmetros do diário atualizados." : "Diário mensal aberto."); await loadDetails(selected, next); await loadList(true);
    } catch (cause) { setError(userFacingMessage(cause, "Não foi possível salvar o diário mensal.")); }
    finally { setSaving(false); }
  };

  const saveEntry = async (payload: Record<string, unknown>, arquivos?: { comanda?: File | null; nota?: File | null }) => {
    if (!selected || !details?.diario_mes || detailsContext.current !== chaveDetalheDiario(selected.id, period)) return;
    setSaving(true); setError(null);
    let abastecimentoId: string | null = null;
    try {
      const salvo = entryEditor
        ? await atualizarLancamentoDiario(entryEditor.id, payload)
        : await criarLancamentoDiario(payload);
      abastecimentoId = salvo.abastecimento_id || null;
    } catch (cause) {
      const message = userFacingMessage(cause, "Não foi possível salvar o lançamento.");
      setError(message);
      setSaving(false);
      return;
    }
    let falhaUpload = false;
    if (abastecimentoId) {
      try {
        await Promise.all([
          arquivos?.comanda
            ? anexarArquivoAbastecimento(abastecimentoId, "comanda", arquivos.comanda)
            : Promise.resolve(),
          arquivos?.nota
            ? anexarArquivoAbastecimento(abastecimentoId, "nota", arquivos.nota)
            : Promise.resolve(),
        ]);
      } catch {
        falhaUpload = true;
      }
    } else if (arquivos?.comanda || arquivos?.nota) {
      falhaUpload = true;
    }
    setEntryEditor(false);
    if (falhaUpload) {
      showToast({
        title: entryEditor ? "Lançamento atualizado" : "Lançamento salvo",
        description: "Não foi possível enviar uma ou mais imagens do abastecimento.",
        status: "info",
      });
    } else {
      showSuccess(entryEditor ? "Lançamento atualizado." : "Lançamento salvo.");
    }
    try {
      await Promise.all([loadDetails(selected, period), loadList(true)]);
    } finally {
      setSaving(false);
    }
  };

  const saveHorimeter = async () => {
    if (!details?.diario_mes || !selected || detailsContext.current !== chaveDetalheDiario(selected.id, period)) return;
    const inicio = Number(horimeterDraft.inicio);
    const final = Number(horimeterDraft.final);
    const ativo = Number(horimeterDraft.ativo);
    if (![inicio, final, ativo].every(Number.isFinite) || [inicio, final, ativo].some((value) => value < 0)) {
      setError("Informe valores válidos e não negativos para o horímetro.");
      return;
    }
    setSaving(true); setError(null);
    try {
      await atualizarHorimetroDiario(details.diario_mes.id, { horimetro_inicio: inicio, horimetro_final: final, horimetro_ativo: ativo });
      setEditingHorimeter(false); showSuccess("Horímetro atualizado.");
      await loadDetails(selected, period); await loadList(true);
    } catch (cause) { setError(userFacingMessage(cause, "Não foi possível atualizar o horímetro.")); }
    finally { setSaving(false); }
  };

  const removeEntry = async (entry: DiarioLancamento) => {
    if (!window.confirm(`Excluir o lançamento ${entry.numero_sequencial || "selecionado"}? Esta ação não pode ser desfeita.`)) return;
    setError(null);
    try { await excluirLancamentoDiario(entry.id); showSuccess("Lançamento excluído."); if (selected) await loadDetails(selected, period); await loadList(true); }
    catch (cause) { setError(userFacingMessage(cause, "Não foi possível excluir o lançamento.")); }
  };

  const toastStack = (
    <AnimatedToastStack
      toasts={toasts}
      onDismiss={dismissToast}
      placement="fixed"
      position="top-right"
      onPause={pause}
      onResume={resume}
      labels={{ dismiss: "Fechar aviso", region: "Notificações", more: "Mais {count}" }}
    />
  );

  if (selected) {
    const selectedDetails = detailsContext.current === chaveDetalheDiario(selected.id, period) ? details : null;
    const month = selectedDetails?.diario_mes;
    const closed = Boolean(month?.fechado);
    const celulas = ([
      {
        tipo: "ttotal", titulo: "Célula Tempo TOTAL", intervalo: "Acionamento ao corte",
        anterior: month?.celula_anterior_ttotal,
        atual: month?.celula_atual_ttotal,
        revisao: month?.celula_prox_revisao_ttotal,
        disponivel: month?.celula_disponivel_ttotal,
        horas: month?.horas_periodo_ttotal,
      },
      {
        tipo: "tvoo", titulo: "Célula Tempo VOO", intervalo: "Decolagem ao pouso",
        anterior: month?.celula_anterior_tvoo,
        atual: month?.celula_atual_tvoo,
        revisao: month?.celula_prox_revisao_tvoo,
        disponivel: month?.celula_tvoo_com_referencia === false ? null : month?.celula_disponivel_tvoo,
        horas: month?.horas_periodo_tvoo,
      },
    ] as const).filter((celula) => celula.tipo === modoCelula);
    const leitura = (horas: number | null | undefined) => horas == null ? "—" : `${decimal(horas, 2)} h`;
    const years = [...new Set(selectedMonthOptions.map((item) => item.ano).concat(period.ano - 1, period.ano, period.ano + 1))].sort((a, b) => b - a);
    // O resumo original não declara o ano: só exibir se o Worker o fornecer.
    const aircraftYear = selected.ano_fabricacao ?? selected.ano ?? null;
    const visibleEntries = (selectedDetails?.lancamentos || []).filter((entry) => {
      const query = flightSearch.trim().toLocaleLowerCase("pt-BR");
      return !query || [entry.numero_sequencial, entry.data_registro, date(entry.data_registro), entry.trecho, entry.aerodromo_partida, entry.aerodromo_chegada, entry.pic_nome_exibicao, entry.pic_nome, entry.sic_nome, entry.socio_nome, entry.cliente_nome, entry.socio_tomador_nome, entry.cliente_tomador_nome, entry.natureza_voo].some((value) => String(value ?? "").toLocaleLowerCase("pt-BR").includes(query));
    }).sort((a, b) => {
      const result = String(a.data_registro || "").localeCompare(String(b.data_registro || "")) || Number(a.numero_sequencial || 0) - Number(b.numero_sequencial || 0);
      return ascending ? result : -result;
    });
    const editHorimeter = () => {
      if (!month || closed || detailsLoading) return;
      setHorimeterDraft({ inicio: String(month.horimetro_inicio ?? 0), final: String(month.horimetro_final ?? 0), ativo: String(month.horimetro_ativo ?? 0) });
      setEditingHorimeter(true);
    };
    const editCell = (tipo: "ttotal" | "tvoo", campo: "anterior" | "revisao", valor: number | null | undefined) => {
      setCellDraft(valor == null ? "" : String(valor));
      setCellEditor({ tipo, campo });
    };
    const saveCell = async () => {
      if (!month || !cellEditor || closed || detailsLoading) return;
      const value = Number(cellDraft.replace(",", "."));
      if (!cellDraft.trim() || !Number.isFinite(value) || value < 0) { setError("Informe um valor válido e não negativo para a célula."); return; }
      const field = `celula_${cellEditor.campo === "anterior" ? "anterior" : "prox_revisao"}_${cellEditor.tipo}`;
      setSaving(true); setError(null);
      try {
        await atualizarMesDiario(month.id, { [field]: value });
        setCellEditor(null); showSuccess("Célula atualizada.");
        await loadDetails(selected, period); await loadList(true);
      } catch (cause) { setError(userFacingMessage(cause, "Não foi possível atualizar a célula.")); }
      finally { setSaving(false); }
    };
    return (
      <div className="app-page app-print-root diario-ref route-enter" aria-busy={detailsLoading}>
        <header className="app-page-header">
          <div className="app-row">
            <button type="button" onClick={backToList} className="btn no-print"><ArrowLeft size={12} /> Voltar</button>
            <h1>Diário {monthName(period.mes)} {period.ano} — {selected.matricula_registro}</h1>
          </div>
          <div className="app-row no-print">
            <div className="app-row">
              <span className="app-stat-label font-semibold">PERÍODO</span>
              <select className="campo !w-auto" aria-label="Mês do diário" value={period.mes} onChange={(event) => changePeriod(`${period.ano}-${event.target.value}`)} disabled={saving}>
                {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{monthName(i + 1).slice(0, 3).toUpperCase()}</option>)}
              </select>
              <select className="campo !w-auto" aria-label="Ano do diário" value={period.ano} onChange={(event) => changePeriod(`${event.target.value}-${period.mes}`)} disabled={saving}>
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>
            <button type="button" onClick={() => openEntryEditor(null)} disabled={!month || closed || detailsLoading || saving} className="btn btn-primary db-new-flight"><Plus size={13} /> Novo Voo</button>
            <button type="button" onClick={() => window.print()} disabled={!month || detailsLoading} className="btn btn-secondary" title="Imprimir ou salvar como PDF"><FileText size={12} /> PDF</button>
            <button type="button" onClick={() => setMonthEditor(true)} disabled={detailsLoading || saving} className="btn btn-secondary"><CalendarDays size={12} /> Novo Mês</button>
          </div>
        </header>

        {entryEditor === false && <section className="app-card app-grid p-4 [--col:20rem] opacity-100 shadow-none">
          <div>
            <div className="mb-2"><span className="badge-info">Aeronave</span></div>
            <div className="app-stats [--col:7rem]">
              <StatTile label="MATRÍCULA" value={selected.matricula_registro} />
              <StatTile label="MODELO" value={selected.modelo || "—"} />
              <StatTile label="ANO" value={typeof aircraftYear === "number" || typeof aircraftYear === "string" ? String(aircraftYear) : "—"} />
              <StatTile label="BASE" value={month?.aerodromo_base || "—"} />
            </div>
          </div>
          {celulas.map((celula) => (
            <section key={celula.tipo} aria-label={celula.titulo} className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <button type="button" onClick={() => setModoCelula(celula.tipo === "tvoo" ? "ttotal" : "tvoo")} title={`Alternar para ${celula.tipo === "tvoo" ? "Célula" : "Célula TVOO"}`} aria-label={`${celula.titulo}. Clique para alternar entre Célula e Célula TVOO`} className={`${celula.tipo === "tvoo" ? "badge-violet" : "badge-info"} cursor-pointer`}>{celula.titulo} ⇄</button>
                <span className="text-xs text-muted-foreground">{celula.intervalo}</span>
              </div>
              <div className="app-stats [--col:7rem]">
                <StatTile label="Anterior" value={leitura(celula.anterior)} onClick={month && !closed && !detailsLoading ? () => editCell(celula.tipo, "anterior", celula.anterior) : undefined} />
                <StatTile label="Atual" value={leitura(celula.atual)} />
                <StatTile label="Próx. Revisão" value={celula.revisao ? leitura(celula.revisao) : "—"} onClick={month && !closed && !detailsLoading ? () => editCell(celula.tipo, "revisao", celula.revisao) : undefined} />
                <StatTile label="Disponível" value={celula.revisao ? leitura(celula.disponivel) : "—"} accent={celula.revisao && celula.disponivel != null ? (celula.disponivel < 0 ? "app-stat--danger" : "app-stat--success") : ""} />
              </div>
              {celula.horas != null && <p className="mt-2 text-xs text-muted-foreground">Somado no mês <strong className="ml-1 tabular-nums text-foreground">{duration(celula.horas)}</strong></p>}
              {celula.tipo === "tvoo" && month?.celula_tvoo_com_referencia === false && (
                <p className="mt-1 text-xs text-muted-foreground">Sem leitura anterior registrada.</p>
              )}
              {cellEditor?.tipo === celula.tipo && (
                <form className="app-row mt-2 items-end" onSubmit={(event) => { event.preventDefault(); void saveCell(); }}>
                  <label className="app-field flex-1 basis-40">
                    <span className="app-field-label">{cellEditor.campo === "anterior" ? `${celula.titulo} anterior` : `Próxima revisão · ${celula.titulo}`}</span>
                    <input className="campo" type="text" inputMode="decimal" value={cellDraft} onChange={(event) => setCellDraft(event.target.value)} disabled={saving} autoFocus />
                  </label>
                  <button type="button" className="btn" disabled={saving} onClick={() => setCellEditor(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>
                </form>
              )}
            </section>
          ))}
          <div>
            <div className="mb-2"><span className="badge-warning">HORÍMETRO</span></div>
            {editingHorimeter && month ? <form onSubmit={(event) => { event.preventDefault(); void saveHorimeter(); }}>
              <div className="app-stats [--col:5.5rem]">
                {(["inicio", "final", "ativo"] as const).map((field) => <label key={field} className="app-stat"><span className="app-stat-label">{field === "inicio" ? "Inicial" : field === "final" ? "Final" : "Ativo"}</span><input className="campo" aria-label={`Horímetro ${field}`} type="number" min="0" step="0.01" required value={horimeterDraft[field]} onChange={(event) => setHorimeterDraft((current) => { const value = event.target.value; if (field === "ativo") return { ...current, ativo: value }; const next = { ...current, [field]: value }; next.ativo = String(Math.max(0, Number(next.final) - Number(next.inicio)).toFixed(2)); return next; })} /></label>)}
              </div>
              <div className="app-row mt-2"><button type="button" className="btn" onClick={() => setEditingHorimeter(false)} disabled={saving}><X size={12} /> Cancelar</button><button type="submit" className="btn btn-primary" disabled={saving}><Check size={12} /> Salvar</button></div>
            </form> : <div className="app-stats [--col:5.5rem]">
              <StatTile label="Inicial" value={`${decimal(month?.horimetro_inicio)}h`} onClick={month && !closed && !detailsLoading ? editHorimeter : undefined} />
              <StatTile label="Final" value={`${decimal(month?.horimetro_final)}h`} onClick={month && !closed && !detailsLoading ? editHorimeter : undefined} />
              <StatTile label="Ativo" value={`${decimal(month?.horimetro_ativo)}h`} onClick={month && !closed && !detailsLoading ? editHorimeter : undefined} />
            </div>}
          </div>
        </section>}

        {error && <div role="alert" className="app-alert app-alert--error no-print">{error}</div>}
        {optionsLoading && <div className="app-alert no-print">Carregando opções do formulário de voo…</div>}
        {optionsError && <div className="app-alert app-alert--error no-print flex-wrap justify-between"><span>Os dados do diário foram carregados, mas as opções para incluir/editar voo não estão disponíveis: {optionsError}</span><Button type="button" variant="outline" onClick={() => void loadOptions()} disabled={optionsLoading} className="h-8">Tentar novamente</Button></div>}
        {detailsLoading && !details ? <div className="skeleton h-56 rounded-xl" /> : details && !month && <section className={`${card} flex flex-col items-center justify-center p-10 text-center`}><BookOpenCheck className="mb-3 text-primary" size={28} /><h2 className="text-sm font-bold">Este mês ainda não foi aberto</h2><p className="mt-1 max-w-md text-[11px] text-muted-foreground">Abra o diário de {monthName(period.mes)} para registrar voos.</p><Button type="button" onClick={() => setMonthEditor(true)} className="mt-4 h-9 gap-2 text-[11px]"><Plus size={13} /> Abrir diário do mês</Button></section>}
        {month && <details className="app-details group">
          <summary><span className="app-section-icon app-section-icon--warning"><Droplets size={16} /></span><span><strong className="block">Consumo de combustível</strong><small className="block text-xs font-normal text-muted-foreground">Referência: <b>{selected.consumo_combustivel == null ? "—" : decimal(selected.consumo_combustivel)} L/H</b><span className="ml-2">Detalhes do mês</span></small></span><ChevronDown size={14} className="app-chevron" /></summary>
          <div>
            <div className="app-row px-3 pt-3" role="group" aria-label="Base de cálculo do consumo">
              <button type="button" className="btn" aria-pressed={modoConsumo === "celula"} onClick={() => setModoConsumo("celula")}>Tempo total</button>
              <button type="button" className="btn" aria-pressed={modoConsumo === "tvoo"} onClick={() => setModoConsumo("tvoo")}>Tempo de voo</button>
            </div>
            <DiarioConsumo lancamentos={selectedDetails?.lancamentos || []} modo={modoConsumo} />
          </div>
        </details>}
        {monthEditor && <CreateMonthDialog open={monthEditor} onOpenChange={setMonthEditor} aircraftId={selected.id} aircraftRegistration={selected.matricula_registro} month={period.mes} year={period.ano} currentModoCelula={month?.modo_celula || null} previousMonthData={month ? { celula_atual_ttotal: month.celula_atual_ttotal, celula_prox_revisao_ttotal: month.celula_prox_revisao_ttotal, horimetro_final: month.horimetro_final, aerodromo_base: month.aerodromo_base, consumo_combustivel: month.consumo_combustivel, tem_tarifa_diaria: Boolean(month.tem_tarifa_diaria), tarifa_diaria: month.tarifa_diaria } : null} onCreate={(payload) => saveMonth(payload)} />}
        {entryEditor !== false && month && !closed && options && <div className="no-print"><DiarioLancamentoFormIntegrado aeronaveId={selected.id} consumoCombustivel={selected.consumo_combustivel} diarioMesId={month.id} opcoes={options} initialData={entryEditor || null} sugestaoTrecho={selectedDetails?.lancamentos?.length ? selectedDetails.lancamentos[selectedDetails.lancamentos.length - 1].trecho || `${selectedDetails.lancamentos[selectedDetails.lancamentos.length - 1].aerodromo_partida} X ${selectedDetails.lancamentos[selectedDetails.lancamentos.length - 1].aerodromo_chegada}` : undefined} temDiaria={Boolean(month.tem_tarifa_diaria)} onSubmit={saveEntry} onCancel={() => setEntryEditor(false)} saving={saving} /></div>}
        {month && (
          <div className="app-stack">
            <div className="app-toolbar no-print">
              <label className="app-search"><Search size={13} /><input aria-label="Filtrar registros de voo" value={flightSearch} onChange={(event) => setFlightSearch(event.target.value)} placeholder="Filtrar registros..." /></label>
              <button type="button" className="btn" onClick={() => setAscending((value) => !value)}>{ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{ascending ? "Crescente" : "Decrescente"}</button>
              <button type="button" className="btn" aria-label="Atualizar diário" title="Atualizar diário" onClick={() => void loadDetails(selected)} disabled={detailsLoading}><RefreshCw size={12} className={detailsLoading ? "animate-spin" : ""} /></button>
            </div>
            <LancamentosTableConfigurada usuarioId={usuarioId} aba={tableTab} setAba={setTableTab} modoCelula={modoCelula} setModoCelula={setModoCelula} lancamentos={visibleEntries} closed={closed} expandidos={lancamentosExpandidos} setExpandidos={setLancamentosExpandidos} onEdit={(entry) => openEntryEditor(entry)} onDelete={(entry) => void removeEntry(entry)} />
          </div>
        )}
        {month && <DiarioBancoHoras lancamentos={selectedDetails?.lancamentos || []} horasCotistas={selectedDetails?.horas_cotistas} horasEmprestadas={selectedDetails?.horas_emprestadas} />}
        {toastStack}
      </div>
    );
  }

  return (
    <div className="app-page diario-ref route-enter">
      <div className="app-page-header">
        <div className="min-w-0"><h1 className="app-row !flex-nowrap"><BookOpenCheck className="text-primary" size={26} /> Diários de bordo</h1><p className="mt-1.5 text-xs text-muted-foreground">Gerencie Diários de Bordo.</p></div>
        <div className="app-row">{aoVoltar && <Button type="button" variant="outline" onClick={aoVoltar} className="h-9 gap-1.5 text-sm"><ArrowLeft size={13} /> Voltar</Button>}{aoAbrirAerodromos && <Button type="button" variant="outline" onClick={aoAbrirAerodromos} className="h-9 px-3 text-sm">Aeródromos</Button>}</div>
      </div>
      {error && <div role="alert" className="app-alert app-alert--error">{error}</div>}
      <div className="app-row">
        <label className="app-search flex-1 sm:flex-none"><Search size={13} /><input aria-label="Buscar aeronave" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar aeronave..." className="sm:w-60" /></label>
        <select aria-label="Ano dos diários" value={ano} onChange={(event) => setAno(Number(event.target.value))} className="campo !w-[5.5rem] font-bold"><option value={ano}>{ano}</option><option value={ano - 1}>{ano - 1}</option><option value={ano + 1}>{ano + 1}</option></select>
      </div>
      <AircraftListContent loading={loading} aeronaves={filteredAircraft} ano={ano} search={search} onOpen={openAircraft} />
      {toastStack}
    </div>
  );
}

function StatTile({ label, value, accent = "", onClick }: { label: string; value: string; accent?: string; onClick?: () => void }) {
  const content = <><span className="app-stat-label">{label}</span><strong>{value}</strong>{onClick && <Edit3 size={12} aria-hidden="true" className="absolute right-2 top-2 text-muted-foreground" />}</>;
  return onClick ? <button type="button" className={`app-stat cursor-pointer pr-6 ${accent}`} onClick={onClick} aria-label={`Editar ${label}: ${value}`}>{content}</button> : <div className={`app-stat ${accent}`}>{content}</div>;
}

function tempoRestanteAeronave(aeronave: DiarioAeronaveResumo) {
  const atual = Math.max(Number(aeronave.celula_atual_ttotal || 0), Number(aeronave.horas_ano || 0));
  const revisao = Number(aeronave.celula_prox_revisao_ttotal || 0);
  if (revisao <= 0) return Number.POSITIVE_INFINITY;
  return Number(aeronave.celula_disponivel_ttotal ?? (revisao - atual));
}

function compararTempoRestante(a: DiarioAeronaveResumo, b: DiarioAeronaveResumo) {
  const tempoA = tempoRestanteAeronave(a);
  const tempoB = tempoRestanteAeronave(b);
  return tempoA === tempoB ? 0 : tempoA < tempoB ? -1 : 1;
}

function AircraftListContent({ loading, aeronaves, ano, search, onOpen }: { loading: boolean; aeronaves: DiarioAeronaveResumo[]; ano: number; search: string; onOpen: (aeronave: DiarioAeronaveResumo) => void }) {
  if (loading) return <div className="app-grid app-grid--cards">{Array.from({ length: 6 }, (_, index) => <div key={index} className="skeleton h-48 rounded-lg" />)}</div>;
  if (aeronaves.length > 0) return <div className="app-grid app-grid--cards">{aeronaves.map((aircraft) => <DiarioAeronaveCard key={aircraft.id} aeronave={aircraft} ano={ano} onOpen={() => onOpen(aircraft)} />)}</div>;
  return <EstadoVazio label={search ? "Nenhuma aeronave corresponde à busca" : "Nenhuma aeronave ativa encontrada"} />;
}

type Aba = "todos" | "resumo" | "emprestimos" | "discrepancias";

function LancamentosTableConfigurada({ usuarioId, aba, setAba, modoCelula, setModoCelula, lancamentos, closed, expandidos, setExpandidos, onEdit, onDelete }: { usuarioId?: string | null; aba: Aba; setAba: (value: Aba) => void; modoCelula: "ttotal" | "tvoo"; setModoCelula: (value: "ttotal" | "tvoo") => void; lancamentos: DiarioLancamento[]; closed: boolean; expandidos: string[]; setExpandidos: (value: string[] | ((current: string[]) => string[])) => void; onEdit: (entry: DiarioLancamento) => void; onDelete: (entry: DiarioLancamento) => void }) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startScroll: 0 });
  const isWithinTable = (event: React.SyntheticEvent<HTMLDivElement>) =>
    event.target instanceof Node && event.currentTarget.contains(event.target);
  const iniciarArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (event.pointerType !== "mouse" || (event.target as HTMLElement).closest("button")) {
      drag.current.moved = false;
      return;
    }
    const area = event.currentTarget;
    drag.current = { active: true, moved: false, startX: event.clientX, startScroll: area.scrollLeft };
    area.setPointerCapture(event.pointerId);
  };
  const moverArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (!drag.current.active || !scrollRef.current) return;
    const deslocamento = event.clientX - drag.current.startX;
    if (Math.abs(deslocamento) > 3) drag.current.moved = true;
    scrollRef.current.scrollLeft = drag.current.startScroll - deslocamento;
  };
  const pararArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (drag.current.active && event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current.active = false;
  };
  const bloquearCliqueAposArraste = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (!drag.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
    drag.current.moved = false;
  };
  const exibidos = aba === "emprestimos" ? lancamentos.filter((entry) => Boolean(entry.voo_emprestado)) : aba === "discrepancias" ? lancamentos.filter((entry) => entry.discrepancias?.trim() || entry.acoes_corretivas?.trim()) : lancamentos;
  const botaoCelula = <button type="button" onClick={() => setModoCelula(modoCelula === "tvoo" ? "ttotal" : "tvoo")} aria-pressed={modoCelula === "tvoo"} title="Alternar entre Célula Tempo Total e Célula Tempo Voo" className={`${modoCelula === "tvoo" ? "badge-violet" : "badge-info"} cursor-pointer whitespace-nowrap`}>{modoCelula === "tvoo" ? "Célula TVOO" : "Célula"} ⇄</button>;
  const colunas = useMemo(() => [
    { key: "ref", label: "", width: 52, className: "text-center text-primary", render: (entry: DiarioLancamento) => `#${entry.numero_sequencial}` },
    { key: "data", label: "DATA", width: 72, render: (entry: DiarioLancamento) => dataCurta(entry.data_registro) },
    { key: "de", label: "DE", width: 76, minimo: 68, render: (entry: DiarioLancamento) => entry.aerodromo_partida },
    { key: "para", label: "PARA", width: 76, minimo: 68, render: (entry: DiarioLancamento) => entry.aerodromo_chegada },
    { key: "ac", label: "AC", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_ac) },
    { key: "dep", label: "DEP", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_dep) },
    { key: "pou", label: "POU", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_pou) },
    { key: "cor", label: "COR", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_cor) },
    { key: "tvoo", label: "T VOO", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.tempo_voo) },
    { key: "tdia", label: "T DIA", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.horas_diurnas) },
    { key: "tnoit", label: "T NOIT", width: 92, className: "text-[var(--app-violet)]", render: (entry: DiarioLancamento) => duration(entry.horas_noturnas) },
    { key: "ifr", label: "IFR", width: 92, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => duration(entry.tempo_ifr) },
    { key: "ttotal", label: "T TOTAL", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.tempo_total) },
    { key: "pousos", label: "POUSOS", width: 84, className: "text-center text-[var(--app-success)]", render: (entry: DiarioLancamento) => entry.pousos_total },
    { key: "abast", label: "ABAST+", width: 84, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => decimal(entry.litros_combustivel_abastecido, 1) },
    { key: "fuel", label: "FUEL", width: 54, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => decimal(entry.litros_combustivel_inicio_voo, 1) },
    { key: "celula", label: modoCelula === "tvoo" ? "CÉLULA TVOO" : "CÉLULA", width: 160, render: (entry: DiarioLancamento) => { const valor = modoCelula === "tvoo" ? entry.celula_tvoo : entry.celula; return valor == null ? "—" : `${decimal(valor, 2)} h`; } },
    { key: "pic", label: "PIC", width: 100, render: (entry: DiarioLancamento) => entry.pic_nome_exibicao || entry.pic_nome || entry.pic_canac || "—" },
    { key: "sic", label: "SIC", width: 100, render: (entry: DiarioLancamento) => entry.sic_nome_exibicao || entry.sic_nome || entry.sic_canac || "—" },
    { key: "voopara", label: "VOO PARA", width: 120, render: (entry: DiarioLancamento) => nomeDestinoDiario(entry) },
  ], [modoCelula]);
  const colunasCartao = colunas.filter(({ key }) => aba === "resumo"
    ? ["dep", "pou", "cor", "ttotal", "celula", "voopara"].includes(key)
    : !["ref", "data", "de", "para", "tvoo"].includes(key));
  const totais = exibidos.reduce((acc, entry) => ({ voo: acc.voo + Math.round(Number(entry.tempo_voo || 0) * 60), total: acc.total + Math.round(Number(entry.tempo_total || 0) * 60), pousos: acc.pousos + Number(entry.pousos_total || 0), abast: acc.abast + Number(entry.litros_combustivel_abastecido || 0), fuel: acc.fuel + Number(entry.litros_combustivel_inicio_voo || 0) }), { voo: 0, total: 0, pousos: 0, abast: 0, fuel: 0 });
  const largurasPadrao = useMemo(() => Object.fromEntries(colunas.map((coluna) => [coluna.key, coluna.width])), [colunas]);
  const [largurasColunas, setLargurasColunas] = useState<Record<string, number>>(largurasPadrao);
  const [largurasCarregadas, setLargurasCarregadas] = useState(false);
  useEffect(() => {
    setLargurasCarregadas(false);
    if (!usuarioId) return;
    try {
      const salvo = JSON.parse(window.localStorage.getItem(tabelaDiarioStorageKey(usuarioId)) || "null") as { larguras?: Record<string, number>; versaoLarguras?: number } | null;
      const larguras = salvo?.versaoLarguras === 2 ? salvo.larguras || {} : {};
      setLargurasColunas(Object.fromEntries(colunas.map((coluna) => [coluna.key, typeof larguras[coluna.key] === "number" ? Math.max(coluna.minimo ?? 44, larguras[coluna.key]) : coluna.width])));
    } catch {
      setLargurasColunas(largurasPadrao);
    }
    setLargurasCarregadas(true);
  }, [usuarioId, colunas, largurasPadrao]);
  useEffect(() => {
    if (!usuarioId || !largurasCarregadas) return;
    try {
      const chave = tabelaDiarioStorageKey(usuarioId);
      const salvo = JSON.parse(window.localStorage.getItem(chave) || "null") as PreferenciasTabelaDiario & { larguras?: Record<string, number> } | null;
      window.localStorage.setItem(chave, JSON.stringify({ ...salvo, larguras: largurasColunas, versaoLarguras: 2 }));
    } catch {
      // Preferências locais são opcionais.
    }
  }, [usuarioId, largurasCarregadas, largurasColunas]);
  const iniciarRedimensionamento = (event: React.PointerEvent<HTMLSpanElement>, key: string, larguraAtual: number) => {
    event.preventDefault();
    event.stopPropagation();
    const inicioX = event.clientX;
    const minimo = colunas.find((coluna) => coluna.key === key)?.minimo ?? 44;
    const mover = (moveEvent: PointerEvent) => setLargurasColunas((current) => ({ ...current, [key]: Math.max(minimo, larguraAtual + moveEvent.clientX - inicioX) }));
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const finalizar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", finalizar);
      window.removeEventListener("pointercancel", finalizar);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", finalizar, { once: true });
    window.addEventListener("pointercancel", finalizar, { once: true });
  };
  const tab = (ativa: boolean, tom: "primary" | "warning" = "primary") =>
    `inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${ativa ? (tom === "primary" ? "border-primary/40 bg-card text-primary shadow-sm" : "border-[var(--app-warning-line)] bg-card text-[var(--app-warning)] shadow-sm") : "border-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground"}`;
  const totalEmprestimos = lancamentos.filter((entry) => Boolean(entry.voo_emprestado)).length;
  const totalDiscrepancias = lancamentos.filter((entry) => entry.discrepancias?.trim() || entry.acoes_corretivas?.trim()).length;
  return <section className="app-card overflow-hidden">
    <div className="app-section-header">
      <h2 className="app-row text-[15px] font-bold"><PlaneTakeoff size={13} /> Registros de Voo<span className="app-mobile-only"><AjudaRegistros /></span></h2>
      <div className="app-row">{closed && <EtiquetaStatus tone="amber">Mês fechado</EtiquetaStatus>}<span className="text-xs tabular-nums text-muted-foreground">{exibidos.length} {exibidos.length === 1 ? "voo" : "voos"}</span>
      </div>
    </div>
    <div className="app-row no-print flex-nowrap overflow-x-auto border-b border-border bg-secondary px-3 py-2" role="group" aria-label="Visualização dos registros">
      <button type="button" aria-pressed={aba === "todos"} onClick={() => setAba("todos")} className={tab(aba === "todos")}><List size={12} className="mr-1 inline" /> Todos os voos</button>
      <button type="button" aria-pressed={aba === "resumo"} onClick={() => setAba("resumo")} className={tab(aba === "resumo")}><List size={12} className="mr-1 inline" /> Resumo de Voo</button>
      <button type="button" aria-pressed={aba === "emprestimos"} onClick={() => setAba("emprestimos")} className={tab(aba === "emprestimos", "warning")}><PlaneTakeoff size={12} className="mr-1 inline" /> Voos empréstimo <span className="badge-warning ml-1">{totalEmprestimos}</span></button>
      <button type="button" aria-pressed={aba === "discrepancias"} onClick={() => setAba("discrepancias")} className={tab(aba === "discrepancias", "warning")}>Discrepâncias <span className="badge-warning ml-1">{totalDiscrepancias}</span></button>
    </div>
    <div className={aba === "discrepancias" ? "hidden" : ""}>
    {exibidos.length > 0 && aba !== "discrepancias" && (
      <div className="app-mobile-only">
        {exibidos.map((entry) => (
          <details className="group border-b border-border" key={entry.id} open={expandidos.includes(entry.id)} onToggle={(event) => { const aberto = event.currentTarget.open; setExpandidos((current) => aberto ? [...new Set([...current, entry.id])] : current.filter((id) => id !== entry.id)); }}>
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-3 [&::-webkit-details-marker]:hidden">
              <span><small className="block text-xs text-muted-foreground">#{entry.numero_sequencial} · {date(entry.data_registro)}</small>
                <strong className="break-words">{entry.trecho || `${entry.aerodromo_partida} → ${entry.aerodromo_chegada}`}</strong></span>
              <span><small className="block text-xs text-muted-foreground">Tempo de voo</small><b className="tabular-nums">{duration(entry.tempo_voo)}</b></span>
              <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </summary>
            <dl className="app-grid m-0 bg-secondary p-3 [--col:7rem]">
              {colunasCartao.map((coluna) => (
                <div key={coluna.key}><dt className="app-stat-label">{coluna.label}</dt><dd className="m-0 break-words font-semibold tabular-nums">{coluna.render(entry)}</dd></div>
              ))}
            </dl>
            {!closed && <div className="app-row border-t border-border px-3 py-2">
              <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={() => onEdit(entry)}><Edit3 size={14} /> Editar</button>
              <button type="button" className="btn flex-1 text-[var(--app-danger)] sm:flex-none" onClick={() => onDelete(entry)}><Trash2 size={14} /> Excluir</button>
            </div>}
          </details>
        ))}
        <p className="m-0 bg-secondary px-3 py-2 text-[13px] tabular-nums"><strong>Totais</strong> · Voo {duration(totais.voo / 60)} · Total {duration(totais.total / 60)} · Pousos {totais.pousos} · Abastecido {decimal(totais.abast)} L · Combustível inicial {decimal(totais.fuel)} L</p>
      </div>
    )}
    {!exibidos.length ? <EstadoVazio label={aba === "emprestimos" ? "Nenhum voo empréstimo neste mês" : "Nenhum voo registrado neste mês"} /> : aba === "resumo" ? <div className="app-desktop-only"><div className="responsive-table rounded-none border-0 shadow-none"><table className="w-full text-left [&_th]:px-1.5 [&_td]:px-1.5"><thead><tr><th><AjudaRegistros /></th><th>DATA</th><th>TRECHO</th><th>DEP</th><th>POU</th><th className="text-primary">T VOO</th><th>T TOTAL</th><th>{botaoCelula}</th><th>VOO PARA</th></tr></thead><tbody>{exibidos.map((entry) => <tr key={entry.id}><td><button type="button" disabled={closed} onClick={() => onEdit(entry)} className="font-mono font-bold text-primary underline decoration-primary/50 underline-offset-2 hover:text-primary/80">#{entry.numero_sequencial}</button></td><td className="whitespace-nowrap">{date(entry.data_registro)}</td><td className="font-mono font-bold">{entry.trecho || `${entry.aerodromo_partida} X ${entry.aerodromo_chegada}`}</td><td className="font-mono text-muted-foreground">{time(entry.tempo_dep)}</td><td className="font-mono text-muted-foreground">{time(entry.tempo_pou)}</td><td className="font-mono font-bold text-primary">{duration(entry.tempo_voo)}</td><td className="font-mono">{duration(entry.tempo_total)}</td><td className="font-mono">{colunas.find((coluna) => coluna.key === "celula")?.render(entry)}</td><td className="max-w-[260px] truncate font-bold">{nomeDestinoDiario(entry)}</td></tr>)}</tbody></table></div></div> : <div className="app-desktop-only"><div ref={scrollRef} className="responsive-table cursor-grab select-none rounded-none border-0 shadow-none active:cursor-grabbing" onPointerDown={iniciarArraste} onPointerMove={moverArraste} onPointerUp={pararArraste} onPointerCancel={pararArraste} onClickCapture={bloquearCliqueAposArraste}><table className="w-full min-w-[1400px] text-left lg:min-w-0" style={{ tableLayout: "fixed" }}><colgroup>{colunas.map((coluna) => <col key={coluna.key} style={{ width: largurasColunas[coluna.key] ?? coluna.width }} />)}</colgroup><thead className="sticky top-0 z-10"><tr>{colunas.map((coluna) => <th key={coluna.key} className={`relative select-none whitespace-nowrap border-r px-1.5 py-2 sm:px-2 sm:py-3 db-cabecalho ${coluna.className || ""}`} style={{ width: largurasColunas[coluna.key] ?? coluna.width }}>{coluna.key === "ref" ? <AjudaRegistros /> : coluna.key === "celula" ? <span className="pr-2">{botaoCelula}</span> : <span className="block truncate pr-2">{coluna.label}</span>}<span role="separator" aria-label={`Redimensionar coluna ${coluna.label || "de referência"}`} onPointerDown={(event) => iniciarRedimensionamento(event, coluna.key, largurasColunas[coluna.key] ?? coluna.width)} className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize rounded-sm bg-transparent transition-colors hover:bg-primary/70 active:bg-primary" /></th>)}</tr></thead><tbody>{exibidos.map((entry) => <tr key={entry.id}><td className="relative border-r border-border text-center font-mono font-bold text-primary"><DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" disabled={closed} aria-label={`Ações do lançamento ${entry.numero_sequencial}`} className="underline underline-offset-2">#{entry.numero_sequencial}</button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={() => onEdit(entry)}><Edit3 size={14} /> Editar</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onDelete(entry)}><Trash2 size={14} /> Excluir</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu></td>{colunas.slice(1).map((coluna) => <td key={coluna.key} className={`overflow-hidden text-ellipsis whitespace-nowrap border-r border-border/60 px-1.5 sm:px-2 font-mono ${coluna.className || ""}`}>{coluna.render(entry)}</td>)}</tr>)}</tbody><tfoot className="sticky bottom-0 text-xs font-bold"><tr><td className="text-center text-primary">TOTAL</td><td colSpan={7} /><td className="font-mono text-primary">{duration(totais.voo / 60)}</td><td colSpan={3} /><td className="font-mono text-primary">{duration(totais.total / 60)}</td><td className="text-center text-[var(--app-success)]">{totais.pousos}</td><td className="text-[var(--app-warning)]">{decimal(totais.abast, 1)}</td><td className="text-[var(--app-warning)]">{decimal(totais.fuel, 1)}</td><td colSpan={4} /></tr></tfoot></table></div></div>}
    </div>
    {aba === "discrepancias" && <DiarioDiscrepancias lancamentos={lancamentos} fechado={closed} onEdit={onEdit} />}
  </section>;
}
