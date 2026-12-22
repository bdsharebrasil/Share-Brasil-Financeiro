import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Building2,
  ChevronLeft,
  CalendarRange,
  FolderOpen,
  MoreVertical,
  Edit3,
  Fuel,
  MapPin,
  Plane,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { abastecimentoCorrespondeBusca } from "@/lib/abastecimento-busca";
import {
  chaveDuplicidadeAbastecimento,
  contarDuplicadosAbastecimentoPorMes,
  identificarDuplicadosAbastecimento,
} from "@/lib/abastecimento-duplicados";
import { agruparAbastecimentosPorAeronave } from "@/lib/abastecimento-pastas";
import { AeronavePasta } from "@/components/ui/aeronavepasta";
import {
  anexarArquivoAbastecimento,
  atualizarAbastecimento,
  baixarArquivoAbastecimento,
  buscarAbastecimentoOpcoes,
  buscarAbastecimentos,
  buscarNumerosVooAeronave,
  criarAbastecimento,
  criarFornecedorAbastecimento,
  atualizarFornecedorAbastecimento,
  excluirAbastecimento,
  type Abastecimento,
  type AbastecimentoOpcoes,
  type FornecedorCombustivel,
  type NumeroVooOpcao,
} from "@/lib/colaborador-api";

/* ===== TOKENS DA REFERÊNCIA (claro com bordas marcadas + relevo do gestor) ===== */
const card =
  "painel-gestor-referencia rounded-[var(--app-card-radius)] border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))] shadow-[var(--gestor-painel-relevo)]";
const fieldControl =
  "campo h-10 rounded-[var(--app-control-radius)] border-[hsl(var(--input))] bg-[hsl(var(--card))] font-semibold text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-0";
const fieldLabel = "text-xs font-bold text-[hsl(var(--foreground))]";

const FORMA_PAGAMENTO_VAZIA = "__NONE__";
const money = (value: number) =>
  Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (value?: string | null) =>
  value ? new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const isTrueFlag = (value: unknown) =>
  value === true ||
  value === 1 ||
  ["1", "true", "sim", "yes"].includes(String(value).trim().toLowerCase());

const emptyForm = {
  abastecimento_id: "",
  aeronave_id: "",
  data: new Date().toISOString().slice(0, 10),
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
};

type Form = typeof emptyForm;

export default function ControleAbastecimento({
  aoVoltar,
  initialRecordId,
}: {
  aoVoltar?: () => void;
  initialRecordId?: string;
}) {
  const [tab, setTab] = useState<"registros" | "fornecedores">("registros");
  const [tabCliente, setTabCliente] = useState<"vinculados" | "emprestimo">("vinculados");
  const [options, setOptions] = useState<AbastecimentoOpcoes | null>(null);
  const [records, setRecords] = useState<Abastecimento[]>([]);
  const [voosDisponiveis, setVoosDisponiveis] = useState<NumeroVooOpcao[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
  const [files, setFiles] = useState<
    Record<"comanda" | "nota" | "boleto" | "comprovante", File | null>
  >({ comanda: null, nota: null, boleto: null, comprovante: null });
  const [persistedRecordId, setPersistedRecordId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Abastecimento | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [filters, setFilters] = useState({
    inicio: "",
    fim: "",
    aeronave_id: "",
    fornecedor_id: "",
    status: "",
    valor_min: "",
    valor_max: "",
    busca: "",
  });

  const [loading, setLoading] = useState(true);
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; mime: string; tipo: string } | null>(null);
  const [clienteSelecionado, setClienteSelecionado] = useState<string | null>(null);
  const [buscaCliente, setBuscaCliente] = useState("");
  const [aeronaveAberta, setAeronaveAberta] = useState<string | null>(null);
  const [mesAberto, setMesAberto] = useState<string | null>(null);
  const [somenteDuplicados, setSomenteDuplicados] = useState(false);
  const initialRecordOpened = useRef(false);
  const loadRequestId = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setBuscaAplicada(filters.busca), 250);
    return () => window.clearTimeout(timer);
  }, [filters.busca]);

  const filtrosConsulta = useMemo(
    () => ({ ...filters, busca: buscaAplicada }),
    [filters, buscaAplicada]
  );

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    try {
      const [op, list] = await Promise.all([
        buscarAbastecimentoOpcoes(),
        buscarAbastecimentos(filtrosConsulta),
      ]);
      if (requestId !== loadRequestId.current) return;
      setOptions({
        clientes: Array.isArray(op?.clientes) ? op.clientes : [],
        socios: Array.isArray(op?.socios) ? op.socios : [],
        aeronaves: Array.isArray(op?.aeronaves) ? op.aeronaves : [],
        fornecedores: Array.isArray(op?.fornecedores) ? op.fornecedores : [],
        diarios: Array.isArray(op?.diarios) ? op.diarios : [],
        aerodromos: Array.isArray(op?.aerodromos) ? op.aerodromos : [],
      });
      setRecords(Array.isArray(list?.abastecimentos) ? list.abastecimentos : []);
    } catch (reason) {
      if (requestId === loadRequestId.current)
        setError(userFacingMessage(reason, "Não foi possível carregar os abastecimentos."));
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [filtrosConsulta]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!formOpen || !form.aeronave_id) {
      setVoosDisponiveis([]);
      return;
    }
    let ativo = true;
    void buscarNumerosVooAeronave(form.aeronave_id)
      .then((resposta) => {
        if (ativo) setVoosDisponiveis(resposta.voos || []);
      })
      .catch((reason) => {
        if (ativo) setError(userFacingMessage(reason, "Não foi possível buscar os números de voo."));
      });
    return () => {
      ativo = false;
    };
  }, [form.aeronave_id, formOpen]);

  useEffect(() => {
    if (!formOpen || !form.aeronave_id) return;
    let ativo = true;
    void buscarAbastecimentoOpcoes(form.aeronave_id)
      .then((op) => {
        if (ativo)
          setOptions(
            (atual) => atual && { ...atual, diarios: Array.isArray(op?.diarios) ? op.diarios : [] }
          );
      })
      .catch((reason) => {
        if (ativo)
          setError(
            userFacingMessage(reason, "Não foi possível buscar os lançamentos do diário de bordo.")
          );
      });
    return () => {
      ativo = false;
    };
  }, [form.aeronave_id, formOpen]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const cotistasDisponiveis = useMemo(() => {
    const mapa = new Map<string, { id: string; nome: string; quantidade: number }>();
    (options?.clientes || []).forEach((cotista) => {
      if (cotista.id)
        mapa.set(cotista.id, {
          id: cotista.id,
          nome: cotista.nome || "Cotista sem nome",
          quantidade: 0,
        });
    });
    (options?.socios || []).forEach((cotista) => {
      if (cotista.id && !mapa.has(cotista.id))
        mapa.set(cotista.id, {
          id: cotista.id,
          nome: cotista.nome || "Cotista sem nome",
          quantidade: 0,
        });
    });
    records.forEach((item) => {
      const ids = new Set([
        item.cliente_id,
        item.socio_id,
        ...(Array.isArray(item.cotista_ids) ? item.cotista_ids : []),
      ].filter((id): id is string => Boolean(id)));
      ids.forEach((id) => {
        const atual = mapa.get(id);
        if (atual) atual.quantidade += 1;
        else if (id === item.cliente_id || id === item.socio_id)
          mapa.set(id, {
            id,
            nome: item.cliente_nome || item.socio_nome || "Cotista sem nome",
            quantidade: 1,
          });
      });
    });
    return Array.from(mapa.values()).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [options, records]);

  const cotistasFiltrados = useMemo(
    () =>
      cotistasDisponiveis.filter((cotista) =>
        cotista.nome.toLowerCase().includes(buscaCliente.toLowerCase())
      ),
    [cotistasDisponiveis, buscaCliente]
  );

  const registrosCliente = useMemo(() => {
    if (!clienteSelecionado) return [];
    let itens = records.filter((item) => {
      const pertenceAoCotista =
        item.cliente_id === clienteSelecionado ||
        item.socio_id === clienteSelecionado ||
        Boolean(item.cotista_ids?.includes(clienteSelecionado));
      const vooEmprestado = isTrueFlag(item.voo_emprestado);
      return pertenceAoCotista && vooEmprestado === (tabCliente === "emprestimo");
    });
    if (filters.busca.trim())
      itens = itens.filter((item) => abastecimentoCorrespondeBusca(item, filters.busca));
    if (filters.status) itens = itens.filter((item) => item.status === filters.status);
    return itens.sort((a, b) => new Date(b.data || "").getTime() - new Date(a.data || "").getTime());
  }, [clienteSelecionado, records, filters, tabCliente]);

  const chavesDuplicadas = useMemo(
    () => identificarDuplicadosAbastecimento(registrosCliente),
    [registrosCliente]
  );

  const { grupos: pastasPorAeronave, temMultiplasAeronaves } = useMemo(
    () => agruparAbastecimentosPorAeronave(registrosCliente, options?.aeronaves || []),
    [registrosCliente, options?.aeronaves]
  );
  const quantidadeAeronavesCotista = pastasPorAeronave.filter((pasta) => pasta.id !== "sem-aeronave").length;
  const aeronaveAbertaSelecionada = pastasPorAeronave.find((pasta) => pasta.id === aeronaveAberta);
  const registrosClienteVisiveis = temMultiplasAeronaves && aeronaveAberta
    ? aeronaveAbertaSelecionada?.registros || []
    : registrosCliente;

  const duplicadosPorMes = useMemo(
    () => contarDuplicadosAbastecimentoPorMes(registrosClienteVisiveis, chavesDuplicadas),
    [registrosClienteVisiveis, chavesDuplicadas]
  );

  const registrosClientePorMes = useMemo(() => {
    const grupos = new Map<string, Abastecimento[]>();
    registrosClienteVisiveis.forEach((item) => {
      const mes = String(item.data || "").slice(0, 7) || "sem-data";
      grupos.set(mes, [...(grupos.get(mes) || []), item]);
    });
    return Array.from(grupos.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [registrosClienteVisiveis]);

  useEffect(() => {
    if (aeronaveAberta && (!temMultiplasAeronaves || !aeronaveAbertaSelecionada)) {
      setAeronaveAberta(null);
      setMesAberto(null);
    }
  }, [aeronaveAberta, temMultiplasAeronaves, aeronaveAbertaSelecionada]);

  useEffect(() => {
    if (mesAberto && !registrosClientePorMes.some(([mes]) => mes === mesAberto)) {
      setMesAberto(null);
      setSomenteDuplicados(false);
    }
  }, [mesAberto, registrosClientePorMes]);

  const pastaSelecionada = registrosClientePorMes.find(([mes]) => mes === mesAberto);
  const registrosPastaVisiveis = useMemo(() => {
    if (!pastaSelecionada) return [];
    return somenteDuplicados
      ? pastaSelecionada[1].filter((item) => chavesDuplicadas.has(chaveDuplicidadeAbastecimento(item)))
      : pastaSelecionada[1];
  }, [pastaSelecionada, somenteDuplicados, chavesDuplicadas]);
  const buscaAtiva = Boolean(filters.busca.trim());
  const nomeClienteSelecionado =
    cotistasDisponiveis.find((cotista) => cotista.id === clienteSelecionado)?.nome || "Cotista";
  const totalLitrosCliente = useMemo(
    () => registrosClienteVisiveis.reduce((sum, item) => sum + Number(item.litros || 0), 0),
    [registrosClienteVisiveis]
  );
  const totalValorCliente = useMemo(
    () => registrosClienteVisiveis.reduce((sum, item) => sum + Number(item.valor_total || 0), 0),
    [registrosClienteVisiveis]
  );

  const setField = (key: keyof Form, value: string | boolean) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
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
    setPersistedRecordId(null);
    setFiles({ comanda: null, nota: null, boleto: null, comprovante: null });
    setForm(emptyForm);
  };

  const editRecord = useCallback((item: Abastecimento) => {
    setClienteSelecionado(item.cliente_id || item.socio_id || null);
    setTabCliente(isTrueFlag(item.voo_emprestado) ? "emprestimo" : "vinculados");
    setAeronaveAberta(null);
    setMesAberto(null);
    setSomenteDuplicados(false);
    setEditing(item);
    setForm({
      ...emptyForm,
      ...Object.fromEntries(
        Object.entries(item)
          .filter(([key]) => key in emptyForm)
          .map(([key, value]) => [
            key,
            key === "voo_emprestado" || key === "rateio_entre_cotistas"
              ? isTrueFlag(value)
              : value == null
                ? ""
                : String(value),
          ])
      ),
    } as Form);
    setFiles({ comanda: null, nota: null, boleto: null, comprovante: null });
    setPersistedRecordId(item.id);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (!initialRecordId || loading || initialRecordOpened.current) return;
    initialRecordOpened.current = true;
    const item = records.find((record) => record.id === initialRecordId);
    if (item) editRecord(item);
    else setError("O abastecimento pendente não foi encontrado no controle.");
  }, [editRecord, initialRecordId, loading, records]);

  const save = async () => {
    const litros = Number(form.litros);
    const valorTotal = Number(form.valor_total || litros * Number(form.valor_unitario || 0));
    if (
      !form.data ||
      !form.local ||
      !form.aeronave_id ||
      !Number.isFinite(litros) ||
      litros <= 0 ||
      !Number.isFinite(valorTotal) ||
      valorTotal <= 0
    ) {
      setError("Informe data, local, aeronave, litros e valor total válidos.");
      return;
    }
    if (form.status === "pago" && !form.data_pagamento) {
      setError("Informe a data do pagamento para um abastecimento pago.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const socioSelecionado =
        options?.socios.find((socio) => socio.id === clienteSelecionado) || null;
      const payload = {
        ...form,
        abastecimento_id: undefined,
        cliente_id: socioSelecionado ? null : clienteSelecionado || editing?.cliente_id || null,
        socio_id: socioSelecionado?.id || editing?.socio_id || null,
        litros,
        valor_unitario: Number(form.valor_unitario || valorTotal / litros),
        valor_total: valorTotal,
        desconto: form.desconto ? Number(form.desconto) : null,
        voo_emprestado: Boolean(form.voo_emprestado),
      };

      let recordId = editing?.id || persistedRecordId;
      if (recordId) {
        await atualizarAbastecimento(recordId, payload);
      } else {
        const created = await criarAbastecimento(payload);
        recordId = created.id;
        setPersistedRecordId(recordId);
      }
      if (!recordId) throw new Error("O Worker não retornou o ID do abastecimento.");

      const failedUploads: string[] = [];
      for (const type of ["comanda", "nota", "boleto", "comprovante"] as const) {
        const file = files[type];
        if (!file) continue;
        try {
          await anexarArquivoAbastecimento(recordId, type, file);
          setFiles((current) => ({ ...current, [type]: null }));
        } catch {
          failedUploads.push(type);
        }
      }

      if (failedUploads.length) {
        setError(`Abastecimento salvo. Não foi possível enviar: ${failedUploads.join(", ")}.`);
        await load();
        return;
      }

      setMessage(editing ? "Abastecimento atualizado." : "Abastecimento registrado.");
      closeForm();
      await load();
    } catch (reason) {
      const code = String((reason as any)?.code || (reason as any)?.message || "");
      setError(code.includes("abastecimento_duplicado") || code.includes("ABASTECIMENTO_DUPLICADO")
        ? "Este abastecimento já está lançado para o mesmo cotista, data, nota, comanda, litros e valor. O novo lançamento foi bloqueado."
        : userFacingMessage(reason, "Não foi possível salvar o abastecimento."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Excluir este abastecimento?")) return;
    try {
      await excluirAbastecimento(id);
      setMessage("Abastecimento excluído.");
      await load();
    } catch (reason) {
      setError(userFacingMessage(reason, "Não foi possível excluir o abastecimento."));
    }
  };

  const upload = async (
    id: string,
    type: "comanda" | "nota" | "boleto" | "comprovante",
    file?: File
  ) => {
    if (!file) return;
    try {
      await anexarArquivoAbastecimento(id, type, file);
      setMessage("Arquivo anexado.");
      await load();
    } catch (reason) {
      setError(userFacingMessage(reason, "Não foi possível anexar o arquivo."));
    }
  };

  const previewFile = async (id: string, type: "comanda" | "nota" | "boleto" | "comprovante") => {
    try {
      const blob = await baixarArquivoAbastecimento(id, type);
      setPreview({ url: URL.createObjectURL(blob), mime: blob.type, tipo: type });
    } catch (reason) {
      setError(userFacingMessage(reason, "Não foi possível abrir o anexo."));
    }
  };

  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  return (
    <div className="app-page diario-bordo route-enter space-y-5">
      {/* HEADER PRINCIPAL */}
      <div className="app-page-header">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-[-0.03em] text-[hsl(var(--foreground))] md:text-[30px]">
            <span className="app-section-icon app-section-icon--info">
              <Fuel size={18} />
            </span>
            Controle de Abastecimento
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {aoVoltar && (
            <Button type="button" variant="outline" onClick={aoVoltar} className="btn gap-1.5">
              <ChevronLeft size={15} /> Voltar
            </Button>
          )}
        </div>
      </div>

      {/* ALERTAS */}
      {(message || error) && (
        <div className={`app-alert ${error ? "app-alert--error" : "app-alert--success"} font-bold`}>
          {error || message}
        </div>
      )}

      {/* ABAS SEGMENTADAS (estilo .ct-abas / .app-segmented) */}
      <div className="app-segmented" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "registros"}
          onClick={() => setTab("registros")}
          className={tab === "registros" ? "is-active" : ""}
        >
          <Fuel size={14} className="mr-1.5 inline" /> Histórico de abastecimentos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "fornecedores"}
          onClick={() => setTab("fornecedores")}
          className={tab === "fornecedores" ? "is-active" : ""}
        >
          <Building2 size={14} className="mr-1.5 inline" /> Fornecedores
        </button>
      </div>

      {tab === "fornecedores" ? (
        <FornecedorTab options={options} onSaved={() => void load()} onError={setError} />
      ) : (
        <div className="space-y-4">
          <aside className={clienteSelecionado ? "hidden" : ""}>
            <section className={`${card} p-5`}>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[hsl(var(--border))] pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[hsl(var(--foreground))]">
                    Pastas por cotista
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-[var(--app-muted)]">
                    Abra uma pasta para consultar o histórico de abastecimentos.
                  </p>
                </div>
                <Field className="w-full gap-1.5 sm:max-w-xs">
                  <FieldLabel className={fieldLabel}>Buscar cotista</FieldLabel>
                  <div className="app-search">
                    <Search size={14} />
                    <input
                      value={buscaCliente}
                      onChange={(e) => setBuscaCliente(e.target.value)}
                      placeholder="Nome do cotista"
                    />
                  </div>
                </Field>
              </div>
              <nav
                aria-label="Pastas de abastecimento por cotista"
                className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
              >
                {loading || filters.busca !== filtrosConsulta.busca ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="skeleton h-40 rounded-[var(--app-card-radius)]" />
                  ))
                ) : cotistasFiltrados.length ? (
                  cotistasFiltrados.map((item) => (
                    <AeronavePasta
                      key={item.id}
                      label={item.nome}
                      count={item.quantidade}
                      unidade={{ singular: "registro", plural: "registros" }}
                      isOpen={clienteSelecionado === item.id}
                      onClick={() => {
                        setTabCliente("vinculados");
                        setAeronaveAberta(null);
                        setMesAberto(null);
                        setSomenteDuplicados(false);
                        setClienteSelecionado(item.id);
                      }}
                    />
                  ))
                ) : (
                  <div className="col-span-full">
                    <EstadoVazio label="Nenhum cotista encontrado." />
                  </div>
                )}
              </nav>
            </section>
          </aside>

          <main className={`min-w-0 space-y-4 ${!clienteSelecionado ? "hidden" : ""}`}>
            {formOpen && (
              <AbastecimentoForm
                form={form}
                options={options}
                voos={voosDisponiveis}
                editing={editing}
                saving={saving}
                files={files}
                setFiles={setFiles}
                setField={setField}
                onClose={closeForm}
                onSave={() => void save()}
              />
            )}
            {!clienteSelecionado ? (
              <section
                className={`${card} flex min-h-64 items-center justify-center p-8 text-center text-sm font-semibold text-[var(--app-muted)]`}
              >
                Selecione um cotista à esquerda para consultar os abastecimentos.
              </section>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setClienteSelecionado(null);
                      setAeronaveAberta(null);
                      setMesAberto(null);
                      setTabCliente("vinculados");
                      setSomenteDuplicados(false);
                    }}
                    className="btn gap-1.5"
                  >
                    <ChevronLeft size={14} /> Voltar para cotistas
                  </button>
                  <Button
                    type="button"
                    onClick={() => {
                      closeForm();
                      setFormOpen(true);
                    }}
                    className="btn btn-primary gap-1.5 font-bold"
                  >
                    <Plus size={14} /> Novo registro
                  </Button>
                </div>

                {/* RESUMO DO COTISTA */}
                <div className={`${card} px-5 py-4`}>
                  <h2 className="text-lg font-extrabold text-[hsl(var(--foreground))]">
                    {nomeClienteSelecionado}
                  </h2>
                  <div className="app-segmented mt-3" role="tablist" aria-label="Histórico do cotista">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tabCliente === "vinculados"}
                      onClick={() => {
                        setTabCliente("vinculados");
                        setAeronaveAberta(null);
                        setMesAberto(null);
                        setSomenteDuplicados(false);
                      }}
                      className={tabCliente === "vinculados" ? "is-active" : ""}
                    >
                      <Fuel size={13} className="mr-1.5 inline" /> Aeronaves vinculadas
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tabCliente === "emprestimo"}
                      onClick={() => {
                        setTabCliente("emprestimo");
                        setAeronaveAberta(null);
                        setMesAberto(null);
                        setSomenteDuplicados(false);
                      }}
                      className={tabCliente === "emprestimo" ? "is-active" : ""}
                    >
                      <Plane size={13} className="mr-1.5 inline" /> Voos Empréstimo
                    </button>
                  </div>
                </div>

                <section className={`${card} p-4`}>
                  <Field className="gap-1.5">
                    <FieldLabel className={fieldLabel}>Buscar abastecimento</FieldLabel>
                    <div className="app-search">
                      <Search size={14} />
                      <input
                        value={filters.busca}
                        onChange={(event) =>
                          setFilters({ ...filters, busca: event.target.value })
                        }
                        placeholder="Comanda, nota, voo, fornecedor, local, data, valor..."
                      />
                    </div>
                  </Field>
                </section>

                {buscaAtiva ? (
                  <section className={`${card} space-y-3 p-4`} aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[hsl(var(--foreground))]">
                        Resultados relacionados
                      </h3>
                      <span className="text-xs font-semibold text-[var(--app-muted)]">
                        {loading || filters.busca !== filtrosConsulta.busca
                          ? "Buscando..."
                          : `${registrosCliente.length} registro(s) encontrado(s)`}
                      </span>
                    </div>
                    {loading ? (
                      <p className="py-4 text-center text-sm text-[var(--app-muted)]">
                        Buscando abastecimentos...
                      </p>
                    ) : registrosCliente.length ? (
                      <div className="grid gap-3 md:grid-cols-2">
                        {registrosCliente.map((record) => (
                          <AbastecimentoCard
                            key={record.id}
                            record={record}
                            onEdit={editRecord}
                            onDelete={remove}
                            onUpload={upload}
                            onPreview={previewFile}
                          />
                        ))}
                      </div>
                    ) : (
                      <EstadoVazio label="Nenhum abastecimento relacionado à busca." />
                    )}
                  </section>
                ) : (
                  <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <StatTile
                    label="Registros encontrados"
                    value={String(registrosClienteVisiveis.length)}
                    icon={<FolderOpen size={15} />}
                  />
                  <StatTile
                    label="Volume total"
                    value={`${totalLitrosCliente.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} L`}
                    icon={<Fuel size={15} />}
                  />
                  <StatTile
                    label="Valor total"
                    value={money(totalValorCliente)}
                    icon={<FileText size={15} />}
                    accent="text-[var(--app-success)]"
                  />
                </div>

                {temMultiplasAeronaves && !aeronaveAberta ? (
                  <section className={`${card} p-5`}>
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-[hsl(var(--foreground))]">
                          Pastas por aeronave
                        </h3>
                        <p className="mt-1 text-xs font-semibold text-[var(--app-muted)]">
                          Selecione uma aeronave para consultar seus abastecimentos.
                        </p>
                      </div>
                      <span className="cotista-badge-count rounded-full border border-[var(--app-info-line)] px-3 py-1 text-xs font-extrabold tabular-nums">
                        {quantidadeAeronavesCotista} aeronaves
                      </span>
                    </div>
                    <nav aria-label={`Pastas de abastecimento por aeronave de ${nomeClienteSelecionado}`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {pastasPorAeronave.map((pasta) => (
                        <AeronavePasta
                          key={pasta.id}
                          label={pasta.nome}
                          count={pasta.registros.length}
                          unidade={{ singular: "registro", plural: "registros" }}
                          isOpen={aeronaveAberta === pasta.id}
                          onClick={() => {
                            setMesAberto(null);
                            setSomenteDuplicados(false);
                            setAeronaveAberta(pasta.id);
                          }}
                        />
                      ))}
                    </nav>
                  </section>
                ) : !pastaSelecionada ? (
                  <>
                  {temMultiplasAeronaves && aeronaveAbertaSelecionada && (
                    <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-info)]">
                          Pasta da aeronave
                        </p>
                        <strong className="text-sm font-extrabold text-[hsl(var(--foreground))]">
                          {aeronaveAbertaSelecionada.nome}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMesAberto(null);
                          setSomenteDuplicados(false);
                          setAeronaveAberta(null);
                        }}
                        className="text-xs font-extrabold text-[var(--app-info)] hover:underline"
                      >
                        Voltar para aeronaves
                      </button>
                    </div>
                  )}
                  <div className={`${card} grid gap-x-4 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3`}>
                    {registrosClientePorMes.length ? (
                      registrosClientePorMes.map(([mes, registros], indice) => {
                        const titulo =
                          mes === "sem-data"
                            ? "Sem data"
                            : new Date(`${mes}-01T12:00:00`).toLocaleDateString("pt-BR", {
                                month: "long",
                                year: "numeric",
                              });
                        return (
                          <button
                            key={mes}
                            type="button"
                            onClick={(event) => {
                              const clicouDuplicados = event.target instanceof HTMLElement
                                && Boolean(event.target.closest("[data-duplicate-badge]"));
                              setSomenteDuplicados(clicouDuplicados);
                              setMesAberto(mes);
                            }}
                            aria-label={`Abrir pasta ${titulo}${duplicadosPorMes.get(mes) ? `; ${duplicadosPorMes.get(mes)} lançamentos duplicados` : ""}`}
                            className="aero-card group rounded-[var(--app-card-radius)] p-3 text-center transition-all hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                          >
                            <div className="relative mx-auto h-[92px] w-[124px] max-w-full px-[4px] transition-transform duration-300 group-hover:scale-[1.04]">
                              <span className="absolute left-1.5 top-0 z-0 h-4 w-14 rounded-t-[11px] bg-gradient-to-r from-orange-600 to-amber-500" />
                              <span className="absolute left-2 top-3 z-10 h-3 w-[108px] rounded-t border border-[hsl(var(--border))] bg-gradient-to-r from-amber-100 to-white/90 dark:border-white/30 dark:from-white/85 dark:to-slate-200/80" />
                              <span className="absolute inset-x-0 top-3.5 bottom-0 z-20 overflow-hidden rounded-[12px] border border-amber-500/80 bg-gradient-to-br from-yellow-400 via-amber-400 to-orange-500">
                                <span className="absolute inset-x-2 top-1.5 h-1 rounded-full bg-white/30" />
                                <span className="absolute inset-x-0 bottom-0 h-9 bg-orange-600/15" />
                                <span className="absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-content-center rounded-full border border-amber-950/25 bg-white/45 text-xs font-extrabold text-amber-950">
                                  {registros.length}
                                </span>
                              </span>
                            </div>
                            <strong
                              className={`mt-2 block text-xs font-extrabold tracking-tight ${
                                indice === 0 ? "text-[var(--app-info)]" : "text-[hsl(var(--foreground))]"
                              }`}
                            >
                              {titulo.charAt(0).toUpperCase() + titulo.slice(1)}
                            </strong>
                            {duplicadosPorMes.get(mes) ? (
                              <span data-duplicate-badge title="Clique para abrir apenas os duplicados" className="mt-1 inline-flex rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-extrabold text-red-700">
                                {duplicadosPorMes.get(mes)} duplicado(s)
                              </span>
                            ) : null}
                            <span className="mt-1 block text-[11px] font-semibold text-[var(--app-muted)]">
                              Clique para abrir
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="col-span-full">
                        <EstadoVazio
                          label={
                            tabCliente === "emprestimo"
                              ? "Nenhum abastecimento de aeronave emprestada encontrado."
                              : "Nenhum abastecimento de aeronave vinculada encontrado."
                          }
                        />
                      </div>
                    )}
                  </div>
                  </>
                ) : (
                  <>
                    <div className={`${card} flex flex-wrap items-center gap-3 px-4 py-3.5`}>
                      <div className="grid h-10 w-10 place-content-center rounded-xl bg-gradient-to-br from-yellow-300 to-orange-500 text-amber-950 shadow-md">
                        <FolderOpen size={20} />
                      </div>
                      <div>
                        {aeronaveAbertaSelecionada && (
                          <p className="text-[11px] font-semibold text-[var(--app-muted)]">
                            {aeronaveAbertaSelecionada.nome}
                          </p>
                        )}
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-info)]">
                          Pasta aberta
                        </p>
                        <h3 className="text-base font-extrabold text-[hsl(var(--foreground))]">
                          {pastaSelecionada[0] === "sem-data"
                            ? "Sem data"
                            : new Date(`${pastaSelecionada[0]}-01T12:00:00`).toLocaleDateString(
                                "pt-BR",
                                { month: "long", year: "numeric" }
                              )}
                        </h3>
                      </div>
                      <span className="cotista-badge-count ml-auto rounded-full border border-[var(--app-info-line)] px-3 py-1 text-xs font-extrabold tabular-nums">
                        {registrosPastaVisiveis.length} registro(s)
                      </span>
                      <Button type="button" variant={somenteDuplicados ? "default" : "outline"} size="sm" disabled={!duplicadosPorMes.get(pastaSelecionada[0])} onClick={() => setSomenteDuplicados((value) => !value)}>
                        {somenteDuplicados ? "Mostrar todos" : `Somente duplicados${duplicadosPorMes.get(pastaSelecionada[0]) ? ` (${duplicadosPorMes.get(pastaSelecionada[0])})` : ""}`}
                      </Button>
                      <button
                        type="button"
                        onClick={() => {
                          setMesAberto(null);
                          setSomenteDuplicados(false);
                        }}
                        className="basis-full text-left text-xs font-extrabold text-[var(--app-info)] hover:underline sm:basis-auto"
                      >
                        Ver todas as pastas
                      </button>
                      {temMultiplasAeronaves && aeronaveAberta && (
                        <button
                          type="button"
                          onClick={() => {
                            setMesAberto(null);
                            setSomenteDuplicados(false);
                            setAeronaveAberta(null);
                          }}
                          className="basis-full text-left text-xs font-extrabold text-[var(--app-info)] hover:underline sm:basis-auto"
                        >
                          Ver pastas por aeronave
                        </button>
                      )}
                    </div>

                    {/* FILTROS E TABELA (usa tokens --table-head, --table-line, --table-row-alt) */}
                    <section className={`${card} abastecimento-registros overflow-hidden p-4`}>
                      <div className="abastecimento-tabela app-table-frame overflow-x-auto">
                        <table className="app-table w-full table-fixed border-collapse text-left text-xs">
                          <colgroup>
                            <col style={{ width: "9%" }} />
                            <col style={{ width: "10%" }} />
                            <col style={{ width: "17%" }} />
                            <col style={{ width: "12%" }} />
                            <col className="hidden xl:table-column" style={{ width: "9%" }} />
                            <col className="hidden xl:table-column" style={{ width: "8%" }} />
                            <col style={{ width: "10%" }} />
                            <col className="hidden lg:table-column" style={{ width: "9%" }} />
                            <col style={{ width: "10%" }} />
                            <col style={{ width: "6%" }} />
                          </colgroup>
                          <thead>
                            <tr>
                              <th className="db-cabecalho">Data</th>
                              <th className="db-cabecalho">Voo / Matrícula</th>
                              <th className="db-cabecalho">Trecho</th>
                              <th className="db-cabecalho">Local</th>
                              <th className="db-cabecalho hidden xl:table-cell">Comanda</th>
                              <th className="db-cabecalho hidden xl:table-cell">N.F.</th>
                              <th className="db-cabecalho text-right">Litros</th>
                              <th className="db-cabecalho hidden text-right lg:table-cell">
                                Valor Unit.
                              </th>
                              <th className="db-cabecalho text-right">Total</th>
                              <th className="db-cabecalho text-right">Ações</th>
                            </tr>
                          </thead>
                          <tbody>
                            {registrosPastaVisiveis.length ? (
                              registrosPastaVisiveis.map((record) => (
                                <AbastecimentoRow
                                  key={record.id}
                                  record={record}
                                  onEdit={editRecord}
                                  onDelete={remove}
                                  onUpload={upload}
                                  onPreview={previewFile}
                                />
                              ))
                            ) : (
                              <tr>
                                <td
                                  colSpan={10}
                                  className="py-8 text-center font-semibold text-[var(--app-muted)]"
                                >
                                  {somenteDuplicados
                                    ? "Nenhum registro duplicado nesta pasta."
                                    : tabCliente === "emprestimo"
                                    ? "Nenhum abastecimento de aeronave emprestada encontrado."
                                    : "Nenhum abastecimento de aeronave vinculada encontrado."}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="abastecimento-cartoes mt-3 space-y-2.5">
                        {registrosPastaVisiveis.length ? (
                          registrosPastaVisiveis.map((record) => (
                            <AbastecimentoCard
                              key={record.id}
                              record={record}
                              onEdit={editRecord}
                              onDelete={remove}
                              onUpload={upload}
                              onPreview={previewFile}
                            />
                          ))
                        ) : (
                          <EstadoVazio label={somenteDuplicados ? "Nenhum registro duplicado nesta pasta." : "Nenhum abastecimento nesta pasta."} />
                        )}
                      </div>
                    </section>
                  </>
                )}
                  </>
                )}
              </div>
            )}
          </main>
        </div>
      )}

      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) closePreview();
        }}
      >
        <DialogContent className="w-[min(92vw,960px)] max-w-5xl rounded-[var(--app-card-radius)] border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
              Anexo · {preview?.tipo}
            </DialogTitle>
          </DialogHeader>
          {preview &&
            (preview.mime.startsWith("image/") ? (
              <img
                src={preview.url}
                alt={`Anexo ${preview.tipo}`}
                className="mx-auto max-h-[78vh] max-w-full rounded-xl object-contain"
              />
            ) : (
              <iframe
                src={preview.url}
                title={`Anexo ${preview.tipo}`}
                className="h-[78vh] w-full rounded-xl border border-[hsl(var(--border))] bg-white"
              />
            ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon,
  accent = "text-[hsl(var(--foreground))]",
  className = "",
}: {
  label: string;
  value: string;
  icon?: ReactNode;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={`${card} p-4 ${className}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
          {label}
        </span>
        {icon && (
          <span className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] p-1.5 text-[var(--app-info)]">
            {icon}
          </span>
        )}
      </div>
      <p className={`truncate text-lg font-extrabold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

function AttachmentNumber({
  record,
  type,
  onPreview,
}: {
  record: Abastecimento;
  type: "comanda" | "nota";
  onPreview: (id: string, type: "comanda" | "nota") => void;
}) {
  const fileUrl = type === "comanda" ? record.comanda_url : record.nota_url;
  const number = type === "comanda" ? record.numero_comanda : record.numero_nf;
  const label = number || (fileUrl ? "Ver" : "—");
  if (!fileUrl) return <span className="font-semibold">{label}</span>;
  return (
    <button
      type="button"
      title={type === "comanda" ? "Abrir anexo da comanda" : "Abrir anexo da nota fiscal"}
      onClick={() => void onPreview(record.id, type)}
      className="font-extrabold text-[var(--app-info)] underline decoration-[var(--app-info-line)] underline-offset-2 hover:opacity-80"
    >
      {label}
    </button>
  );
}

function StatusBorder({ record }: { record: Abastecimento }) {
  return record.status === "pago"
    ? "border-l-4 border-l-[var(--app-success-solid)]"
    : record.status === "cancelado"
      ? "border-l-4 border-l-[var(--app-danger-solid)]"
      : "border-l-4 border-l-[var(--app-warning-solid)]";
}

function corTotalAbastecimento(status: string | null) {
  const normalizedStatus = status?.toLowerCase();
  return normalizedStatus === "pago"
    ? "text-[var(--app-success)]"
    : normalizedStatus === "pendente"
      ? "text-[var(--app-warning)]"
      : "text-[hsl(var(--foreground))]";
}

function AbastecimentoCard({
  record,
  onEdit,
  onDelete,
  onUpload,
  onPreview,
}: {
  record: Abastecimento;
  onEdit: (record: Abastecimento) => void;
  onDelete: (id: string) => void;
  onUpload: (id: string, type: "comanda" | "nota" | "boleto" | "comprovante", file?: File) => void;
  onPreview: (id: string, type: "comanda" | "nota" | "boleto" | "comprovante") => void;
}) {
  return (
    <article className={`${card} p-3.5 ${StatusBorder({ record })}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[var(--app-info)]">
            {record.numero_voo || record.matricula_registro || "Abastecimento"}
          </p>
          <p className="mt-1 truncate text-xs font-semibold text-[var(--app-muted)]">
            {record.trecho || "Trecho não informado"}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">Data / local</span>
          <strong className="font-bold">
            {date(record.data)} · {record.aerodromo_nome || record.local || "—"}
            {record.fornecedor_nome ? ` · ${record.fornecedor_nome}` : ""}
          </strong>
        </div>
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">Volume</span>
          <strong className="font-extrabold tabular-nums">
            {Number(record.litros || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} L
          </strong>
        </div>
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">Documentos</span>
          <strong className="font-bold">
            <AttachmentNumber record={record} type="comanda" onPreview={onPreview} /> ·{" "}
            <AttachmentNumber record={record} type="nota" onPreview={onPreview} />
          </strong>
        </div>
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">Total</span>
          <strong className={`font-extrabold tabular-nums ${corTotalAbastecimento(record.status)}`}>
            {money(record.valor_total)}
          </strong>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onEdit(record)}
          className="btn min-h-9 flex-1 text-xs font-extrabold text-[var(--app-info)]"
        >
          Editar
        </button>
        {!record.comanda_url && (
          <label className="btn flex min-h-9 cursor-pointer items-center justify-center text-xs font-bold">
            <Upload size={12} className="mr-1" /> Comanda
            <input
              className="hidden"
              type="file"
              accept="application/pdf,image/*"
              onChange={(event) => void onUpload(record.id, "comanda", event.target.files?.[0])}
            />
          </label>
        )}
        {!record.nota_url && (
          <label className="btn flex min-h-9 cursor-pointer items-center justify-center text-xs font-bold">
            <Upload size={12} className="mr-1" /> NF
            <input
              className="hidden"
              type="file"
              accept="application/pdf,image/*"
              onChange={(event) => void onUpload(record.id, "nota", event.target.files?.[0])}
            />
          </label>
        )}
        <button
          type="button"
          onClick={() => void onDelete(record.id)}
          className="btn btn-danger min-h-9 text-xs font-bold"
        >
          Excluir
        </button>
      </div>
    </article>
  );
}

function AbastecimentoRow({
  record,
  onEdit,
  onDelete,
  onUpload,
  onPreview,
}: {
  record: Abastecimento;
  onEdit: (record: Abastecimento) => void;
  onDelete: (id: string) => void;
  onUpload: (id: string, type: "comanda" | "nota" | "boleto" | "comprovante", file?: File) => void;
  onPreview: (id: string, type: "comanda" | "nota" | "boleto" | "comprovante") => void;
}) {
  const comandaInputRef = useRef<HTMLInputElement>(null);
  const notaInputRef = useRef<HTMLInputElement>(null);
  return (
    <tr className={StatusBorder({ record })}>
      <td className="whitespace-nowrap px-3 py-3 font-bold tabular-nums">{date(record.data)}</td>
      <td className="px-3 py-3 font-extrabold text-[var(--app-info)]">
        {record.numero_voo || record.matricula_registro || "—"}
      </td>
      <td className="px-3 py-3 font-bold">{record.trecho || "—"}</td>
      <td className="px-3 py-3 font-semibold text-[var(--app-muted)]">
        <div className="flex items-center gap-1">
          <MapPin size={12} />
          {record.aerodromo_nome || record.local || "—"}
          {record.fornecedor_nome ? ` · ${record.fornecedor_nome}` : ""}
        </div>
      </td>
      <td className="hidden whitespace-nowrap px-2 py-3 xl:table-cell">
        <AttachmentNumber record={record} type="comanda" onPreview={onPreview} />
      </td>
      <td className="hidden whitespace-nowrap px-2 py-3 xl:table-cell">
        <AttachmentNumber record={record} type="nota" onPreview={onPreview} />
      </td>
      <td className="px-3 py-3 text-right font-bold tabular-nums">
        {Number(record.litros || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} L
      </td>
      <td className="hidden px-3 py-3 text-right font-semibold tabular-nums text-[var(--app-muted)] lg:table-cell">
        {money(record.valor_unitario)}
      </td>
      <td className={`px-3 py-3 text-right font-extrabold tabular-nums ${corTotalAbastecimento(record.status)}`}>
        {money(record.valor_total)}
      </td>
      <td className="px-3 py-3 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Ações do abastecimento"
              className="btn min-h-0 p-1.5"
            >
              <MoreVertical size={14} />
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
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => void onDelete(record.id)}
              className="gap-2 text-xs font-bold text-[var(--app-danger)] focus:text-[var(--app-danger)]"
            >
              <Trash2 size={13} /> Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={comandaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(e) => {
            void onUpload(record.id, "comanda", e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={notaInputRef}
          className="hidden"
          type="file"
          accept="application/pdf,image/*"
          onChange={(e) => {
            void onUpload(record.id, "nota", e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </td>
    </tr>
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
  onClose,
  onSave,
}: {
  form: Form;
  options: AbastecimentoOpcoes | null;
  voos: NumeroVooOpcao[];
  editing: Abastecimento | null;
  saving: boolean;
  files: Record<"comanda" | "nota" | "boleto" | "comprovante", File | null>;
  setFiles: React.Dispatch<
    React.SetStateAction<Record<"comanda" | "nota" | "boleto" | "comprovante", File | null>>
  >;
  setField: (key: keyof Form, value: string | boolean) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const aeronaves = Array.isArray(options?.aeronaves) ? options.aeronaves : [];
  const fornecedores = Array.isArray(options?.fornecedores) ? options.fornecedores : [];
  const diarios = (options?.trechos_diario || []).filter(
    (diario: any) => diario.aeronave_id === form.aeronave_id
  );
  const voosUnicos = new Map<string, NumeroVooOpcao>();
  voos.forEach((voo) => {
    if (voo.numero_voo?.trim() && !voosUnicos.has(voo.numero_voo.trim()))
      voosUnicos.set(voo.numero_voo.trim(), voo);
  });
  if (form.numero_voo.trim() && !voosUnicos.has(form.numero_voo.trim()))
    voosUnicos.set(form.numero_voo.trim(), {
      solicitacao_id: "registro-atual",
      numero_voo: form.numero_voo.trim(),
      origem: null,
      destino: null,
      data_agendada: null,
      cliente_id: null,
      socio_id: null,
      voo_emprestado: null,
      cliente_emprestimo_id: null,
      socio_emprestimo_id: null,
      piloto_id: null,
      copiloto_id: null,
      pic_canac: null,
      pic_nome: null,
      sic_canac: null,
      sic_nome: null,
    });
  const opcoesVoo = Array.from(voosUnicos.values());
  const [trechosAberto, setTrechosAberto] = useState(false);
  const [mesTrechos, setMesTrechos] = useState(
    () => form.data.slice(0, 7) || new Date().toISOString().slice(0, 7)
  );
  const [confirmarVooEmprestado, setConfirmarVooEmprestado] = useState(false);
  const diariosDoMes = diarios.filter(
    (diario: any) => String(diario.data_registro || "").slice(0, 7) === mesTrechos
  );
  const selecionarTrecho = (diario: any) => {
    setField("lancamento_diario_id", diario.id);
    setField("numero_voo", diario.numero_voo || "");
    setField(
      "trecho",
      diario.trecho || `${diario.aerodromo_partida || ""} X ${diario.aerodromo_chegada || ""}`
    );
    setTrechosAberto(false);
  };
  const addFile = (type: "comanda" | "nota" | "boleto" | "comprovante", file?: File) =>
    setFiles((current) => ({ ...current, [type]: file || null }));

  return (
    <section className={`${card} space-y-4 p-5`}>
      <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3">
        <h3 className="text-sm font-extrabold text-[hsl(var(--foreground))]">
          {editing ? "Editar abastecimento" : "Novo abastecimento"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar formulário"
          className="btn min-h-0 p-1.5"
        >
          <X size={14} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Aeronave *</FieldLabel>
          <SearchableCombobox
            items={aeronaves.map((a) => ({
              id: a.id,
              label: `${a.matricula_registro} · ${a.fabricante || ""} ${a.modelo || ""}`,
            }))}
            value={form.aeronave_id}
            onChange={(value) => {
              setField("aeronave_id", value);
              setField("lancamento_diario_id", "");
              setField("abastecimento_id", "");
              setField("numero_voo", "");
              setField("trecho", "");
            }}
            placeholder="Selecione a aeronave"
            searchPlaceholder="Buscar matrícula, fabricante ou modelo"
            emptyMessage="Nenhuma aeronave encontrada."
            icon={<Plane size={14} />}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Número do voo</FieldLabel>
          <SearchableCombobox
            items={opcoesVoo.map((voo) => ({
              id: voo.numero_voo,
              label: `${voo.numero_voo}${voo.data_agendada ? ` · ${date(voo.data_agendada)}` : ""}${voo.origem || voo.destino ? ` · ${voo.origem || "?"} X ${voo.destino || "?"}` : ""}`,
            }))}
            value={form.numero_voo}
            onChange={(value) => {
              const voo = opcoesVoo.find((item) => item.numero_voo === value);
              setField("numero_voo", value);
              setField("lancamento_diario_id", "");
              if (voo?.origem || voo?.destino)
                setField("trecho", `${voo.origem || "?"} X ${voo.destino || "?"}`);
            }}
            placeholder={
              form.aeronave_id ? "Selecione o voo (opcional)" : "Selecione primeiro a aeronave"
            }
            searchPlaceholder="Buscar número do voo"
            emptyMessage="Nenhum voo encontrado para a aeronave."
            icon={<Plane size={14} />}
            disabled={!form.aeronave_id}
            clearable
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Data *</FieldLabel>
          <Input
            type="date"
            value={form.data}
            onChange={(e) => setField("data", e.target.value)}
            className={fieldControl}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Local / aeródromo *</FieldLabel>
          <SearchableCombobox
            items={(options?.aerodromos || []).map((a: any) => ({
              id: a.id,
              label: `${a.designativo_icao || a.id} · ${a.nome || ""}`,
            }))}
            value={form.local}
            onChange={(value) => setField("local", value)}
            placeholder="Selecione o aeródromo"
            searchPlaceholder="Buscar ICAO ou nome"
            emptyMessage="Nenhum aeródromo encontrado."
            icon={<MapPin size={14} />}
          />
        </Field>
        <div className="relative space-y-1.5">
          <div className="flex items-center justify-between">
            <FieldLabel className={fieldLabel}>Trecho</FieldLabel>
            <button
              type="button"
              onClick={() => setTrechosAberto((aberto) => !aberto)}
              disabled={!form.aeronave_id}
              title="Consultar trechos do diário de bordo"
              className="btn min-h-0 p-1 text-[var(--app-info)]"
            >
              <CalendarRange size={14} />
            </button>
          </div>
          <Input
            placeholder="Informe manualmente ou selecione no diário"
            value={form.trecho}
            onChange={(e) => setField("trecho", e.target.value)}
            className={fieldControl}
          />
          {trechosAberto && (
            <div className="absolute z-30 mt-1 w-[min(520px,calc(100vw-3rem))] rounded-[var(--app-card-radius)] border border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-3 shadow-[var(--app-elevation-popover)]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <strong className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-info)]">
                  Trechos do diário de bordo
                </strong>
                <Input
                  type="month"
                  value={mesTrechos}
                  onChange={(e) => setMesTrechos(e.target.value)}
                  className={`${fieldControl} h-8 w-auto text-xs`}
                />
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {diariosDoMes.length ? (
                  diariosDoMes.map((diario: any) => (
                    <button
                      key={diario.id}
                      type="button"
                      onClick={() => selecionarTrecho(diario)}
                      className="w-full rounded-xl border border-[hsl(var(--border))] p-2 text-left text-xs hover:bg-[var(--table-row-hover)]"
                    >
                      <strong className="block text-[var(--app-info)]">
                        {date(diario.data_registro)} ·{" "}
                        {diario.trecho ||
                          `${diario.aerodromo_partida || ""} X ${diario.aerodromo_chegada || ""}`}
                      </strong>
                      <span className="mt-1 block text-[var(--app-muted)]">
                        {[
                          diario.cliente_nome && `Cliente: ${diario.cliente_nome}`,
                          diario.holding_nome && `Holding: ${diario.holding_nome}`,
                          diario.socio_nome && `Sócio: ${diario.socio_nome}`,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Cotista não informado"}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="py-5 text-center text-xs text-[var(--app-muted)]">
                    Nenhum lançamento para esta aeronave no mês selecionado.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Fornecedor</FieldLabel>
          <SearchableCombobox
            items={fornecedores.map((f) => ({
              id: f.id,
              label: `${f.nome_fornecedor} · ${f.nome_cidade}${f.codigo_icao ? ` · ${f.codigo_icao}` : ""}`,
            }))}
            value={form.fornecedor_id}
            onChange={(value) => setField("fornecedor_id", value)}
            placeholder="Selecione o fornecedor"
            searchPlaceholder="Buscar fornecedor"
            emptyMessage="Nenhum fornecedor de combustível encontrado."
            icon={<Building2 size={14} />}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Combustível</FieldLabel>
          <Select
            value={form.tipo_combustivel || "JET A1"}
            onValueChange={(value) => setField("tipo_combustivel", value)}
          >
            <SelectTrigger aria-label="Combustível" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="JET A1">JET A1</SelectItem>
              <SelectItem value="AVGAS">AVGAS</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Nº Comanda</FieldLabel>
          <Input
            placeholder="Comanda"
            value={form.numero_comanda}
            onChange={(e) => setField("numero_comanda", e.target.value)}
            className={fieldControl}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Nº NF</FieldLabel>
          <Input
            placeholder="NF"
            value={form.numero_nf}
            onChange={(e) => setField("numero_nf", e.target.value)}
            className={fieldControl}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Litros</FieldLabel>
          <Input
            type="number"
            step="0.01"
            value={form.litros}
            onChange={(e) => setField("litros", e.target.value)}
            className={`${fieldControl} tabular-nums`}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Valor Unitário</FieldLabel>
          <Input
            type="number"
            step="0.01"
            value={form.valor_unitario}
            onChange={(e) => setField("valor_unitario", e.target.value)}
            className={`${fieldControl} tabular-nums`}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Desconto (R$)</FieldLabel>
          <Input
            type="number"
            step="0.01"
            value={form.desconto}
            onChange={(e) => setField("desconto", e.target.value)}
            className={`${fieldControl} tabular-nums`}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Valor Total (R$) *</FieldLabel>
          <Input
            type="number"
            step="0.01"
            value={form.valor_total}
            onChange={(e) => setField("valor_total", e.target.value)}
            className={`${fieldControl} font-extrabold tabular-nums`}
          />
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Responsabilidade financeira</FieldLabel>
          <Select
            value={form.rateio_entre_cotistas ? "rateado" : "cotista"}
            onValueChange={(value) => setField("rateio_entre_cotistas", value === "rateado")}
          >
            <SelectTrigger aria-label="Responsabilidade financeira" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cotista">Somente o cotista selecionado</SelectItem>
              <SelectItem value="rateado">Rateado entre cotistas</SelectItem>
            </SelectContent>
          </Select>
          <span className="block text-[11px] font-semibold text-[var(--app-muted)]">
            O vínculo operacional do cotista é mantido; no modo rateado, o total não é lançado como
            despesa individual integral.
          </span>
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Forma de pagamento</FieldLabel>
          <Select
            value={form.forma_pagamento || FORMA_PAGAMENTO_VAZIA}
            onValueChange={(value) =>
              setField("forma_pagamento", value === FORMA_PAGAMENTO_VAZIA ? "" : value)
            }
          >
            <SelectTrigger aria-label="Forma de pagamento" className={fieldControl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FORMA_PAGAMENTO_VAZIA}>Selecionar</SelectItem>
              <SelectItem value="PIX">PIX</SelectItem>
              <SelectItem value="Cartão de crédito">Cartão de crédito</SelectItem>
              <SelectItem value="Boleto">Boleto</SelectItem>
              <SelectItem value="Transferência">Transferência</SelectItem>
              <SelectItem value="Dinheiro">Dinheiro</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field className="gap-1.5">
          <FieldLabel className={fieldLabel}>Vencimento do boleto</FieldLabel>
          <Input
            type="date"
            value={form.data_vencimento_boleto}
            onChange={(e) => setField("data_vencimento_boleto", e.target.value)}
            className={fieldControl}
          />
        </Field>
        {form.status === "pago" && (
          <Field className="gap-1.5">
            <FieldLabel className={fieldLabel}>Data do pagamento</FieldLabel>
            <Input
              type="date"
              value={form.data_pagamento}
              onChange={(e) => setField("data_pagamento", e.target.value)}
              className={fieldControl}
            />
          </Field>
        )}
        <label className="flex items-center gap-2 pt-6 text-xs font-bold text-[hsl(var(--foreground))]">
          <input
            type="checkbox"
            checked={Boolean(form.voo_emprestado)}
            onChange={(e) => {
              if (e.target.checked && !form.voo_emprestado) {
                setConfirmarVooEmprestado(true);
                return;
              }
              setField("voo_emprestado", e.target.checked);
            }}
            className="h-4 w-4 accent-[hsl(var(--primary))]"
          />
          Voo emprestado
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(["comanda", "nota", "boleto", "comprovante"] as const).map((type) => {
          const existingUrl =
            type === "comanda"
              ? editing?.comanda_url
              : type === "nota"
                ? editing?.nota_url
                : type === "boleto"
                  ? editing?.boleto_url
                  : editing?.comprovante_url;
          const labels = {
            comanda: "Comanda",
            nota: "Nota fiscal",
            boleto: "Boleto",
            comprovante: "Comprovante",
          };
          return (
            <AnexosDinamicos
              key={type}
              file={files[type]}
              onFileChange={(file) => addFile(type, file || undefined)}
              existingUrl={existingUrl}
              existingName={existingUrl ? `${labels[type]} já anexado` : null}
              label={labels[type]}
              description="PDF ou imagem"
            />
          );
        })}
      </div>

      <Field className="gap-1.5">
        <FieldLabel className={fieldLabel}>Observações</FieldLabel>
        <Textarea
          value={form.observacao}
          onChange={(e) => setField("observacao", e.target.value)}
          className={`${fieldControl} min-h-20 resize-y`}
        />
      </Field>

      <div className="flex justify-end gap-2 border-t border-[hsl(var(--border))] pt-4">
        <Button type="button" variant="outline" onClick={onClose} className="btn">
          Cancelar
        </Button>
        <Button type="button" disabled={saving} onClick={onSave} className="btn btn-primary font-bold">
          {saving ? "Salvando..." : "Salvar abastecimento"}
        </Button>
      </div>

      <Dialog open={confirmarVooEmprestado} onOpenChange={setConfirmarVooEmprestado}>
        <DialogContent className="max-w-lg rounded-[var(--app-card-radius)] p-6">
          <DialogHeader>
            <DialogTitle className="text-center text-base font-extrabold leading-relaxed sm:text-lg">
              DESEJA CONFIRMAR QUE ESSE VOO É DE EMPRÉSTIMO?
            </DialogTitle>
          </DialogHeader>
          <div className="mt-3 flex flex-col-reverse justify-center gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmarVooEmprestado(false)}
              className="btn w-full sm:w-36"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                setField("voo_emprestado", true);
                setConfirmarVooEmprestado(false);
              }}
              className="btn btn-primary w-full font-bold sm:w-36"
            >
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

type FornecedorForm = {
  nome_cidade: string;
  codigo_icao: string;
  nome_fornecedor: string;
  pessoa_contato: string;
  telefone: string;
  preco_avgas: string;
  preco_jet: string;
};
const emptyFornecedor: FornecedorForm = {
  nome_cidade: "",
  codigo_icao: "",
  nome_fornecedor: "",
  pessoa_contato: "",
  telefone: "",
  preco_avgas: "",
  preco_jet: "",
};

function FornecedorCard({
  supplier,
  onEdit,
}: {
  supplier: FornecedorCombustivel;
  onEdit: (supplier: FornecedorCombustivel) => void;
}) {
  return (
    <article className={`${card} p-3.5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold">{supplier.nome_fornecedor}</p>
          <p className="mt-1 text-[11px] font-bold text-[var(--app-info)]">
            {supplier.codigo_icao || "ICAO não informado"}
          </p>
        </div>
        <span className="text-right text-[11px] font-bold text-[var(--app-muted)]">
          {supplier.nome_cidade || "Cidade não informada"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">Telefone</span>
          <strong className="font-bold">{supplier.telefone || "—"}</strong>
        </div>
        <div>
          <span className="block text-[11px] font-bold text-[var(--app-muted)]">AVGAS / JET</span>
          <strong className="font-extrabold tabular-nums text-[var(--app-success)]">
            {Number(supplier.preco_avgas || 0) ? money(Number(supplier.preco_avgas)) : "—"} ·{" "}
            {Number(supplier.preco_jet || 0) ? money(Number(supplier.preco_jet)) : "—"}
          </strong>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onEdit(supplier)}
        className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-info)]"
      >
        <Edit3 size={12} /> Editar fornecedor
      </button>
    </article>
  );
}

function FornecedorTab({
  options,
  onSaved,
  onError,
}: {
  options: AbastecimentoOpcoes | null;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<FornecedorForm>(emptyFornecedor);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const suppliers = (options?.fornecedores || []).filter((supplier) =>
    [
      supplier.nome_fornecedor,
      supplier.nome_cidade,
      supplier.codigo_icao,
      supplier.pessoa_contato,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase())
  );
  const setField = (key: keyof FornecedorForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const editSupplier = (supplier: FornecedorCombustivel) => {
    setEditingId(supplier.id);
    setForm({
      nome_cidade: supplier.nome_cidade,
      codigo_icao: supplier.codigo_icao || "",
      nome_fornecedor: supplier.nome_fornecedor,
      pessoa_contato: supplier.pessoa_contato || "",
      telefone: supplier.telefone || "",
      preco_avgas: supplier.preco_avgas == null ? "" : String(supplier.preco_avgas),
      preco_jet: supplier.preco_jet == null ? "" : String(supplier.preco_jet),
    });
    setFormOpen(true);
  };
  const closeForm = () => {
    setForm(emptyFornecedor);
    setEditingId(null);
    setFormOpen(false);
  };
  const saveSupplier = async () => {
    if (!form.nome_cidade.trim() || !form.nome_fornecedor.trim()) {
      onError("Informe a cidade e o nome do fornecedor.");
      return;
    }
    const precoAvgas = form.preco_avgas.trim() ? Number(form.preco_avgas) : null;
    const precoJet = form.preco_jet.trim() ? Number(form.preco_jet) : null;
    if (
      [precoAvgas, precoJet].some(
        (preco) => preco != null && (!Number.isFinite(preco) || preco < 0)
      )
    ) {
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
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar fornecedor..."
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            closeForm();
            setFormOpen(true);
          }}
          className="btn btn-primary gap-1.5 font-bold"
        >
          <Plus size={13} /> Novo fornecedor
        </Button>
      </div>

      {formOpen && (
        <section className={`${card} space-y-3 p-4`}>
          <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-3">
            <h3 className="text-sm font-extrabold">
              {editingId ? "Editar fornecedor" : "Novo fornecedor"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Fechar fornecedor"
              className="btn min-h-0 p-1.5"
            >
              <X size={14} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Cidade *</FieldLabel>
              <Input
                value={form.nome_cidade}
                onChange={(event) => setField("nome_cidade", event.target.value)}
                className={fieldControl}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>ICAO</FieldLabel>
              <Input
                maxLength={4}
                value={form.codigo_icao}
                onChange={(event) => setField("codigo_icao", event.target.value)}
                className={`${fieldControl} uppercase`}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Fornecedor *</FieldLabel>
              <Input
                value={form.nome_fornecedor}
                onChange={(event) => setField("nome_fornecedor", event.target.value)}
                className={fieldControl}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Pessoa de contato</FieldLabel>
              <Input
                value={form.pessoa_contato}
                onChange={(event) => setField("pessoa_contato", event.target.value)}
                className={fieldControl}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Telefone</FieldLabel>
              <Input
                value={form.telefone}
                onChange={(event) => setField("telefone", event.target.value)}
                className={fieldControl}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Preço AVGAS</FieldLabel>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.preco_avgas}
                onChange={(event) => setField("preco_avgas", event.target.value)}
                className={`${fieldControl} tabular-nums`}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel className={fieldLabel}>Preço JET</FieldLabel>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.preco_jet}
                onChange={(event) => setField("preco_jet", event.target.value)}
                className={`${fieldControl} tabular-nums`}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeForm} className="btn">
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void saveSupplier()}
              className="btn btn-primary font-bold"
            >
              {saving ? "Salvando..." : "Salvar fornecedor"}
            </Button>
          </div>
        </section>
      )}

      <section className={`${card} overflow-hidden p-4`}>
        <div className="app-table-frame hidden md:block">
          <table className="app-table w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr>
                <th className="db-cabecalho">Cidade</th>
                <th className="db-cabecalho">ICAO</th>
                <th className="db-cabecalho">Fornecedor</th>
                <th className="db-cabecalho">Contato</th>
                <th className="db-cabecalho">Telefone</th>
                <th className="db-cabecalho text-right">Preço AVGAS</th>
                <th className="db-cabecalho text-right">Preço JET</th>
                <th className="db-cabecalho">Ações</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.length ? (
                suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td className="font-semibold text-[var(--app-muted)]">
                      {supplier.nome_cidade || "—"}
                    </td>
                    <td className="font-extrabold text-[var(--app-info)]">
                      {supplier.codigo_icao || "—"}
                    </td>
                    <td className="font-extrabold">{supplier.nome_fornecedor}</td>
                    <td className="font-semibold text-[var(--app-muted)]">
                      {supplier.pessoa_contato || "—"}
                    </td>
                    <td className="font-semibold tabular-nums">{supplier.telefone || "—"}</td>
                    <td className="text-right font-bold tabular-nums">
                      {supplier.preco_avgas != null ? money(Number(supplier.preco_avgas)) : "—"}
                    </td>
                    <td className="text-right font-extrabold tabular-nums text-[var(--app-success)]">
                      {supplier.preco_jet != null ? money(Number(supplier.preco_jet)) : "—"}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => editSupplier(supplier)}
                        className="inline-flex items-center gap-1 font-extrabold text-[var(--app-info)] hover:underline"
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center font-semibold text-[var(--app-muted)]"
                  >
                    Nenhum fornecedor encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="space-y-2 md:hidden">
          {suppliers.length ? (
            suppliers.map((supplier) => (
              <FornecedorCard key={supplier.id} supplier={supplier} onEdit={editSupplier} />
            ))
          ) : (
            <EstadoVazio label="Nenhum fornecedor encontrado." />
          )}
        </div>
      </section>
    </div>
  );
}
