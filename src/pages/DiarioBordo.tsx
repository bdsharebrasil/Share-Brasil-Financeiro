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
import { LancamentosTableConfigurada } from "@/components/diario/LancamentosTabela";
import { date, decimal, duration, nomeDestinoDiario, tabelaDiarioStorageKey, type Aba, type PreferenciasTabelaDiario } from "@/components/diario/lancamentos-formatacao";
import { abrirDiarioFlutuante, fecharDiarioFlutuante, publicarSelecaoDiarioFlutuante, useDiarioFlutuante } from "@/components/diario/diario-janela-flutuante-store";
import { AnimatedToastStack, useAnimatedToastStack } from "@/components/motion/animated-toast-stack";
import { atualizarHorimetroDiario, atualizarLancamentoDiario, atualizarMesDiario, buscarAeronavesShare, buscarDetalhesDiario, buscarOpcoesDiario, buscarResumoDiario, criarLancamentoDiario, criarMesDiario, excluirLancamentoDiario, anexarArquivoAbastecimento, type DiarioAeronaveResumo, type DiarioDetalhesResponse, type DiarioLancamento, type DiarioOpcoesResponse } from "@/lib/colaborador-api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const card = "app-card";
const monthName = (month: number) => new Date(2000, month - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
const chaveDetalheDiario = (aeronaveId: string, periodo: { ano: number; mes: number }) => `${aeronaveId}:${periodo.ano}-${String(periodo.mes).padStart(2, "0")}`;
const chaveMesDiario = (periodo: { ano: number; mes: number }) => `${periodo.ano}-${String(periodo.mes).padStart(2, "0")}`;
type RelatorioDiarioImpressao = { meses: DiarioDetalhesResponse[]; modoConsumo: "celula" | "tvoo" };

export type DestinoLancamentoDiario = { lancamentoId: string; aeronaveId?: string; ano?: number; mes?: number; nonce: number };

export default function DiarioBordo({ usuarioId, aoVoltar, aoAbrirAerodromos, abastecimentoInicialId, destinoLancamento, aoAbrirAbastecimento }: { usuarioId?: string | null; aoVoltar?: () => void; aoAbrirAerodromos?: () => void; abastecimentoInicialId?: string; destinoLancamento?: DestinoLancamentoDiario; aoAbrirAbastecimento?: (abastecimentoId: string) => void }) {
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
  const [dialogoImpressao, setDialogoImpressao] = useState(false);
  const [mesesSelecionadosImpressao, setMesesSelecionadosImpressao] = useState<string[]>([]);
  const [preparandoImpressao, setPreparandoImpressao] = useState(false);
  const [erroImpressao, setErroImpressao] = useState<string | null>(null);
  const [relatorioImpressao, setRelatorioImpressao] = useState<RelatorioDiarioImpressao | null>(null);
  const [imprimirRelatorio, setImprimirRelatorio] = useState(false);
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
  const [lancamentoDestacadoId, setLancamentoDestacadoId] = useState<string | null>(null);
  const [preferenciasTabelaCarregadas, setPreferenciasTabelaCarregadas] = useState(false);
  const [editingHorimeter, setEditingHorimeter] = useState(false);
  const [horimeterDraft, setHorimeterDraft] = useState({ inicio: "", final: "", ativo: "" });
  const { aberta: tabelaFlutuante, selecao: selecaoTabelaFlutuante } = useDiarioFlutuante();
  const tabelaFlutuanteEstavaAberta = useRef(false);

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

  useEffect(() => {
    if (!selected) return;
    publicarSelecaoDiarioFlutuante({ aeronaveId: selected.id, matricula: selected.matricula_registro, ano: period.ano, mes: period.mes });
  }, [selected, period.ano, period.mes]);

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
  const mesesParaImprimir = useMemo(() => {
    const valores = new Map<string, { ano: number; mes: number }>();
    for (const item of details?.meses_disponiveis || []) {
      valores.set(chaveMesDiario(item), { ano: item.ano, mes: item.mes });
    }
    if (details?.diario_mes) {
      valores.set(chaveMesDiario(details.diario_mes), { ano: details.diario_mes.ano, mes: details.diario_mes.mes });
    }
    return [...valores.values()].sort((a, b) => b.ano - a.ano || b.mes - a.mes);
  }, [details]);

  const openAircraft = (aircraft: DiarioAeronaveResumo) => {
    const nextPeriod = { ano, mes: aircraft.mes_referencia || now.getMonth() + 1 };
    setEditingHorimeter(false); setCellEditor(null); detailsContext.current = chaveDetalheDiario(aircraft.id, nextPeriod); setDetails(null); setDetailsLoading(true); setSelected(aircraft); setPeriod(nextPeriod); setMonthEditor(false); setEntryEditor(false); setModoConsumo("celula"); void loadDetails(aircraft, nextPeriod, true);
  };
  const backToList = () => { detailsRequest.current++; detailsContext.current = null; setDetailsLoading(false); setSelected(null); setDetails(null); setEntryEditor(false); setMonthEditor(false); void loadList(true); };
  const changePeriod = useCallback((value: string) => { const [year, month] = value.split("-").map(Number); const next = { ano: year, mes: month }; setEditingHorimeter(false); setCellEditor(null); detailsContext.current = selected ? chaveDetalheDiario(selected.id, next) : null; setDetails(null); setDetailsLoading(Boolean(selected)); setPeriod(next); if (selected) void loadDetails(selected, next); setEntryEditor(false); setMonthEditor(false); }, [selected, loadDetails]);

  const destinoConsumido = useRef<number | null>(null);
  useEffect(() => {
    if (!destinoLancamento || destinoConsumido.current === destinoLancamento.nonce) return;
    destinoConsumido.current = destinoLancamento.nonce;
    setLancamentoDestacadoId(destinoLancamento.lancamentoId);
    setLancamentosExpandidos((current) => [...new Set([...current, destinoLancamento.lancamentoId])]);
    setFlightSearch("");
    setTableTab("todos");
    if (destinoLancamento.aeronaveId && aeronaves.length) {
      const aeronaveDestino = aeronaves.find((item) => item.id === destinoLancamento.aeronaveId);
      if (aeronaveDestino && selected?.id !== aeronaveDestino.id) {
        openAircraft(aeronaveDestino);
        if (destinoLancamento.ano && destinoLancamento.mes) {
          window.setTimeout(() => changePeriod(`${destinoLancamento.ano}-${destinoLancamento.mes}`), 0);
        }
        return;
      }
    }
    if (destinoLancamento.ano && destinoLancamento.mes && (destinoLancamento.ano !== period.ano || destinoLancamento.mes !== period.mes)) {
      changePeriod(`${destinoLancamento.ano}-${destinoLancamento.mes}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destinoLancamento?.nonce]);

  const abrirDialogoImpressao = () => {
    setErroImpressao(null);
    setMesesSelecionadosImpressao([chaveMesDiario(period)]);
    setDialogoImpressao(true);
  };
  const prepararImpressao = async () => {
    if (!selected || !mesesSelecionadosImpressao.length) return;
    const periodos = mesesParaImprimir
      .filter((item) => mesesSelecionadosImpressao.includes(chaveMesDiario(item)))
      .sort((a, b) => a.ano - b.ano || a.mes - b.mes);
    if (!periodos.length) {
      setErroImpressao("Selecione ao menos um mês disponível.");
      return;
    }
    setPreparandoImpressao(true);
    setErroImpressao(null);
    try {
      const meses = await Promise.all(periodos.map((item) => buscarDetalhesDiario(selected.id, item.ano, item.mes)));
      const indiceSemDiario = meses.findIndex((item) => !item.diario_mes);
      if (indiceSemDiario >= 0) {
        const indisponivel = periodos[indiceSemDiario];
        throw new Error(`O diário de ${monthName(indisponivel.mes)} ${indisponivel.ano} não está disponível para impressão.`);
      }
      setRelatorioImpressao({ meses, modoConsumo });
      setDialogoImpressao(false);
      setImprimirRelatorio(true);
    } catch (causa) {
      setErroImpressao(userFacingMessage(causa, "Não foi possível preparar a impressão."));
    } finally {
      setPreparandoImpressao(false);
    }
  };

  useEffect(() => {
    if (!imprimirRelatorio || !relatorioImpressao) return;
    const timer = window.setTimeout(() => window.print(), 100);
    const finalizarImpressao = () => {
      setImprimirRelatorio(false);
      setRelatorioImpressao(null);
    };
    window.addEventListener("afterprint", finalizarImpressao);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finalizarImpressao);
    };
  }, [imprimirRelatorio, relatorioImpressao]);

  useEffect(() => {
    if (tabelaFlutuante) {
      tabelaFlutuanteEstavaAberta.current = true;
      return;
    }
    if (!tabelaFlutuanteEstavaAberta.current) return;
    tabelaFlutuanteEstavaAberta.current = false;
    if (
      !selected ||
      selecaoTabelaFlutuante?.aeronaveId !== selected.id ||
      (selecaoTabelaFlutuante.ano === period.ano && selecaoTabelaFlutuante.mes === period.mes)
    ) return;
    changePeriod(`${selecaoTabelaFlutuante.ano}-${selecaoTabelaFlutuante.mes}`);
  }, [tabelaFlutuante, selecaoTabelaFlutuante, selected, period.ano, period.mes, changePeriod]);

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
      <>
      <div className={`app-page ${relatorioImpressao ? "" : "app-print-root"} diario-ref route-enter`} aria-busy={detailsLoading}>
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
            <button type="button" onClick={abrirDialogoImpressao} disabled={!month || detailsLoading} className="btn btn-secondary" title="Imprimir ou salvar como PDF"><FileText size={12} /> PDF</button>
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
            {!tabelaFlutuante && <div className="app-toolbar no-print">
              <label className="app-search"><Search size={13} /><input aria-label="Filtrar registros de voo" value={flightSearch} onChange={(event) => setFlightSearch(event.target.value)} placeholder="Filtrar registros..." /></label>
              <button type="button" className="btn" onClick={() => setAscending((value) => !value)}>{ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{ascending ? "Crescente" : "Decrescente"}</button>
              <button type="button" className="btn" aria-label="Atualizar diário" title="Atualizar diário" onClick={() => void loadDetails(selected)} disabled={detailsLoading}><RefreshCw size={12} className={detailsLoading ? "animate-spin" : ""} /></button>
            </div>}
            {tabelaFlutuante ? (
              <div className="app-card flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="m-0 text-sm text-muted-foreground">Os lançamentos estão em uma janela flutuante, que pode ficar em outra tela do sistema.</p>
                <button type="button" className="btn" onClick={fecharDiarioFlutuante}>Trazer de volta</button>
              </div>
            ) : (
              <LancamentosTableConfigurada usuarioId={usuarioId} aba={tableTab} setAba={setTableTab} modoCelula={modoCelula} setModoCelula={setModoCelula} lancamentos={visibleEntries} closed={closed} expandidos={lancamentosExpandidos} setExpandidos={setLancamentosExpandidos} onEdit={(entry) => openEntryEditor(entry)} onDelete={(entry) => void removeEntry(entry)} onDestacar={abrirDiarioFlutuante} onAbrirAbastecimento={aoAbrirAbastecimento} lancamentoDestacadoId={lancamentoDestacadoId} />
            )}
          </div>
        )}
        {month && <DiarioBancoHoras lancamentos={selectedDetails?.lancamentos || []} horasCotistas={selectedDetails?.horas_cotistas} horasEmprestadas={selectedDetails?.horas_emprestadas} />}
        {toastStack}
      </div>
      <Dialog open={dialogoImpressao} onOpenChange={(aberto) => { if (!preparandoImpressao) setDialogoImpressao(aberto); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Imprimir diário de bordo</DialogTitle>
            <DialogDescription>
              Selecione um ou mais meses. Cada mês será impresso com os registros de voo e, em uma página separada, o consumo de combustível.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 text-xs text-muted-foreground">{mesesSelecionadosImpressao.length} mês(es) selecionado(s)</p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setMesesSelecionadosImpressao(mesesParaImprimir.map(chaveMesDiario))} disabled={preparandoImpressao || !mesesParaImprimir.length}>Selecionar todos</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setMesesSelecionadosImpressao([])} disabled={preparandoImpressao}>Limpar</Button>
            </div>
          </div>
          <div className="scroll-fino max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
            {mesesParaImprimir.map((item) => {
              const chave = chaveMesDiario(item);
              return (
                <label key={chave} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted/60">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={mesesSelecionadosImpressao.includes(chave)}
                    disabled={preparandoImpressao}
                    onChange={(evento) => setMesesSelecionadosImpressao((atuais) =>
                      evento.target.checked ? [...new Set([...atuais, chave])] : atuais.filter((valor) => valor !== chave),
                    )}
                  />
                  <span className="capitalize">{monthName(item.mes)} {item.ano}</span>
                  {selectedMonthOptions.some((opcao) => opcao.ano === item.ano && opcao.mes === item.mes) && item.ano === period.ano && item.mes === period.mes && (
                    <span className="ml-auto text-xs text-muted-foreground">Mês atual</span>
                  )}
                </label>
              );
            })}
            {!mesesParaImprimir.length && <p className="p-3 text-sm text-muted-foreground">Nenhum mês disponível para impressão.</p>}
          </div>
          {erroImpressao && <p role="alert" className="text-sm text-destructive">{erroImpressao}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogoImpressao(false)} disabled={preparandoImpressao}>Cancelar</Button>
            <Button type="button" onClick={() => void prepararImpressao()} disabled={preparandoImpressao || !mesesSelecionadosImpressao.length}>
              <FileText size={14} /> {preparandoImpressao ? "Preparando..." : `Imprimir ${mesesSelecionadosImpressao.length || ""} mês(es)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {relatorioImpressao && <DiarioImpressao relatorio={relatorioImpressao} aeronave={selected} />}
      </>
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

function DiarioImpressao({ relatorio, aeronave }: { relatorio: RelatorioDiarioImpressao; aeronave: DiarioAeronaveResumo }) {
  return (
    <div className="diario-print-root app-print-root">
      {relatorio.meses.map((detalhes, indice) => {
        const mes = detalhes.diario_mes;
        if (!mes) return null;
        const totais = detalhes.lancamentos.reduce((acumulado, lancamento) => ({
          voo: acumulado.voo + Number(lancamento.tempo_voo || 0),
          total: acumulado.total + Number(lancamento.tempo_total || 0),
          pousos: acumulado.pousos + Number(lancamento.pousos_total || 0),
          abastecido: acumulado.abastecido + Number(lancamento.litros_combustivel_abastecido || 0),
          combustivelInicial: acumulado.combustivelInicial + Number(lancamento.litros_combustivel_inicio_voo || 0),
        }), { voo: 0, total: 0, pousos: 0, abastecido: 0, combustivelInicial: 0 });
        const cabecalho = (titulo: string) => (
          <header className="diario-print-header">
            <div>
              <h1>Diário de Bordo</h1>
              <p>{aeronave.matricula_registro} · {aeronave.modelo || "Aeronave"}</p>
            </div>
            <div className="diario-print-periodo">
              <h2>{titulo}</h2>
              <p>{monthName(mes.mes)} {mes.ano}</p>
            </div>
          </header>
        );
        return (
          <div key={mes.id} className="diario-print-month">
            <section className="diario-print-flights">
              {cabecalho("Registros de voo")}
              <div className="diario-print-resumo">
                <span>Base: {mes.aerodromo_base || "—"}</span>
                <span>{detalhes.lancamentos.length} voos registrados</span>
                <span>{mes.fechado ? "Diário fechado" : "Diário aberto"}</span>
              </div>
              <table className="diario-print-table">
                <thead>
                  <tr>
                    <th>#</th><th>DATA</th><th>DE</th><th>PARA</th><th>AC</th><th>DEP</th><th>POU</th><th>COR</th>
                    <th>T VOO</th><th>T DIA</th><th>T NOIT</th><th>IFR</th><th>T TOTAL</th><th>POUSOS</th><th>ABAST. L</th>
                    <th>FUEL L</th><th>CÉLULA</th><th>PIC</th><th>SIC</th><th>VOO PARA</th>
                  </tr>
                </thead>
                <tbody>
                  {detalhes.lancamentos.map((lancamento) => (
                    <tr key={lancamento.id}>
                      <td>{lancamento.numero_sequencial}</td>
                      <td>{date(lancamento.data_registro)}</td>
                      <td>{lancamento.aerodromo_partida}</td>
                      <td>{lancamento.aerodromo_chegada}</td>
                      <td>{lancamento.tempo_ac?.slice(0, 5) || "—"}</td>
                      <td>{lancamento.tempo_dep?.slice(0, 5) || "—"}</td>
                      <td>{lancamento.tempo_pou?.slice(0, 5) || "—"}</td>
                      <td>{lancamento.tempo_cor?.slice(0, 5) || "—"}</td>
                      <td>{duration(lancamento.tempo_voo)}</td>
                      <td>{duration(lancamento.horas_diurnas)}</td>
                      <td>{duration(lancamento.horas_noturnas)}</td>
                      <td>{duration(lancamento.tempo_ifr)}</td>
                      <td>{duration(lancamento.tempo_total)}</td>
                      <td>{lancamento.pousos_total}</td>
                      <td>{decimal(lancamento.litros_combustivel_abastecido, 1)}</td>
                      <td>{decimal(lancamento.litros_combustivel_inicio_voo, 1)}</td>
                      <td>{decimal(lancamento.celula, 2)}</td>
                      <td>{lancamento.pic_nome_exibicao || lancamento.pic_nome || lancamento.pic_canac || "—"}</td>
                      <td>{lancamento.sic_nome_exibicao || lancamento.sic_nome || lancamento.sic_canac || "—"}</td>
                      <td>{nomeDestinoDiario(lancamento)}</td>
                    </tr>
                  ))}
                  {!detalhes.lancamentos.length && <tr><td colSpan={20} className="diario-print-vazio">Nenhum voo registrado neste mês.</td></tr>}
                </tbody>
                {detalhes.lancamentos.length > 0 && (
                  <tfoot>
                    <tr>
                      <td colSpan={8}>TOTAIS</td>
                      <td>{duration(totais.voo)}</td><td colSpan={3} />
                      <td>{duration(totais.total)}</td><td>{totais.pousos}</td>
                      <td>{decimal(totais.abastecido, 1)}</td><td>{decimal(totais.combustivelInicial, 1)}</td><td colSpan={4} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </section>
            <section className={`diario-print-consumo${indice < relatorio.meses.length - 1 ? " diario-print-break-after" : ""}`}>
              {cabecalho("Consumo de combustível")}
              <DiarioConsumo lancamentos={detalhes.lancamentos} modo={relatorio.modoConsumo} />
            </section>
          </div>
        );
      })}
    </div>
  );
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
