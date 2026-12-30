import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle, ArrowDownToLine, CalendarClock, CalendarDays, CheckCircle2, Clock3, Eye,
  FileCheck2, FileText, Gauge, Image as ImageIcon, Plus, RefreshCw, Trash2, UploadCloud, Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import {
  documentosAeronaveShareApi,
  type CtmDocumentoAeronave,
  type CtmDocumentoAeronavePayload,
  type VencimentoAeronave,
} from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";
import {
  diasAteVencimento,
  estadoVencimentoAeronave,
  grupoDocumentoAeronave,
  grupoItemVencimentoAeronave,
  hojeAeronave,
  ordenarPorUrgenciaAeronave,
  resumirVencimentosAeronave,
  validadeDocumentoAeronave,
  type EstadoVencimentoAeronave,
  type GrupoVencimentoAeronave,
  type LinhaVencimentoAeronave,
} from "@/lib/vencimentos-aeronave";

type Filtro = "TODOS" | GrupoVencimentoAeronave;
type ElementoVencimento =
  | (CtmDocumentoAeronave & { kind: "DOCUMENTO"; data_validade: string | null })
  | (VencimentoAeronave & { kind: "ITEM" });
type FormDocumento = { nome: string; descricao: string; tipo_documento: string; data_validade: string; dias_alerta: string };

type GrupoConfig = { id: GrupoVencimentoAeronave; nome: string; titulo: string; detalhe: string; Icone: LucideIcon };
const GRUPOS: GrupoConfig[] = [
  { id: "DOCUMENTOS", nome: "Documentos", titulo: "Vencimentos de Documentos", detalhe: "Certificados, seguro e documentos próprios da aeronave", Icone: FileCheck2 },
  { id: "PAINEL", nome: "Painel", titulo: "Vencimentos de Painel", detalhe: "Aviónicos, bases de dados, cartas e assinaturas de painel", Icone: Gauge },
  { id: "MANUTENCAO", nome: "Manutenção", titulo: "Vencimentos de Manutenção", detalhe: "Inspeções, componentes e intervenções programadas", Icone: Wrench },
];
const TIPOS_DOCUMENTO = [
  ["certificado_aeronavegabilidade", "Certificado de Aeronavegabilidade"],
  ["certificado_matricula", "Certificado de Matrícula"],
  ["seguro", "Seguro aeronáutico"],
  ["inspecao", "Inspeção"],
  ["licenca", "Licença / autorização"],
  ["painel", "Documento de painel"],
  ["micca", "MICCA · Componentes"],
  ["cartao_cnpj", "Cartão CNPJ · permanente"],
  ["outro", "Outro documento da aeronave"],
] as const;
const FORM_VAZIO: FormDocumento = { nome: "", descricao: "", tipo_documento: "certificado_aeronavegabilidade", data_validade: "", dias_alerta: "30" };
const LIMITE_ARQUIVO = 25 * 1024 * 1024;
const ESTILO_ESTADO: Record<EstadoVencimentoAeronave, { card: string; badge: string; texto: string; icone: string }> = {
  VENCIDO: { card: "border-rose-400/30 bg-rose-400/[0.045]", badge: "border-rose-400/25 bg-rose-400/10 text-rose-300", texto: "text-rose-300", icone: "bg-rose-400/10 text-rose-300" },
  ATENCAO: { card: "border-amber-400/30 bg-amber-400/[0.045]", badge: "border-amber-400/25 bg-amber-400/10 text-amber-200", texto: "text-amber-200", icone: "bg-amber-400/10 text-amber-200" },
  EM_DIA: { card: "border-emerald-400/25 bg-emerald-400/[0.035]", badge: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300", texto: "text-emerald-300", icone: "bg-emerald-400/10 text-emerald-300" },
  SEM_VENCIMENTO: { card: "border-border/80 bg-background/40", badge: "border-border bg-secondary/50 text-muted-foreground", texto: "text-muted-foreground", icone: "bg-secondary text-muted-foreground" },
};

function nomeTipoDocumento(tipo: string | null | undefined) {
  return TIPOS_DOCUMENTO.find(([chave]) => chave === tipo)?.[1] ?? (tipo ? tipo.replace(/[_-]/g, " ") : "Documento da aeronave");
}
function dataBrasileira(data: string | null | undefined) {
  if (!data) return "Sem vencimento";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : data;
}
function tamanhoLegivel(valor: number | null) {
  if (!valor || valor < 0) return "Tamanho indisponível";
  return valor < 1024 * 1024 ? `${Math.max(1, Math.round(valor / 1024))} KB` : `${(valor / (1024 * 1024)).toFixed(1)} MB`;
}
function textoEstado(data: string | null, hoje: string, alerta = 30, semData = "Sem vencimento") {
  const estado = estadoVencimentoAeronave(data, hoje, alerta);
  const dias = diasAteVencimento(data, hoje);
  if (estado === "SEM_VENCIMENTO") return semData;
  if (estado === "VENCIDO") return `Vencido há ${Math.abs(dias ?? 0)} ${Math.abs(dias ?? 0) === 1 ? "dia" : "dias"}`;
  if (estado === "ATENCAO") return dias === 0 ? "Vence hoje" : `Atenção · ${dias} d`;
  return dias === null ? "Em dia" : `Em dia · ${dias} d`;
}
function categoriaLegivel(categoria: VencimentoAeronave["categoria"]) {
  const rotulos: Record<VencimentoAeronave["categoria"], string> = {
    PAINEL: "Painel / aviónicos",
    JEPPESEN: "Jeppesen",
    GARMIN: "Garmin",
    OUTRO: "Manutenção / outros",
  };
  return rotulos[categoria];
}

function Contadores({ itens, hoje }: { itens: readonly ElementoVencimento[]; hoje: string }) {
  const resumo = resumirVencimentosAeronave(itens as readonly LinhaVencimentoAeronave[], hoje);
  return <div className="flex flex-wrap gap-1.5" aria-label="Resumo de vencimentos">
    <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-2 py-1 text-[10px] font-semibold text-rose-300"><b className="tabular-nums">{resumo.vencidos}</b> vencidos</span>
    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/20 bg-amber-400/[0.07] px-2 py-1 text-[10px] font-semibold text-amber-200"><b className="tabular-nums">{resumo.atencao}</b> atenção</span>
    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.07] px-2 py-1 text-[10px] font-semibold text-emerald-300"><b className="tabular-nums">{resumo.emDia}</b> em dia</span>
  </div>;
}

function CartaoDocumento({ documento, hoje, aoAbrir, aoEditar, aoArquivar, abrindo }: {
  documento: CtmDocumentoAeronave;
  hoje: string;
  aoAbrir: () => void;
  aoEditar: () => void;
  aoArquivar: () => void;
  abrindo: boolean;
}) {
  const validade = validadeDocumentoAeronave(documento);
  const estado = estadoVencimentoAeronave(validade, hoje, documento.dias_alerta ?? 30);
  const estilo = ESTILO_ESTADO[estado];
  const ePdf = documento.tipo_arquivo === "application/pdf";
  const IconeArquivo = ePdf ? FileText : ImageIcon;
  return <article className={`relative min-w-0 overflow-hidden rounded-xl border p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${estilo.card}`}>
    <span className={`absolute inset-y-0 left-0 w-1 ${estado === "VENCIDO" ? "bg-rose-400" : estado === "ATENCAO" ? "bg-amber-300" : estado === "EM_DIA" ? "bg-emerald-400" : "bg-slate-500"}`} />
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={`rounded-lg p-2 ${estilo.icone}`}><IconeArquivo className="size-4" /></span>
        <div className="min-w-0"><h3 className="truncate text-sm font-bold" title={documento.nome}>{documento.nome}</h3><p className="mt-0.5 truncate text-[10px] text-muted-foreground">{nomeTipoDocumento(documento.tipo_documento)} · {tamanhoLegivel(documento.tamanho_arquivo)}</p></div>
      </div>
      <span className={`shrink-0 rounded-lg border px-2 py-1 text-[9px] font-bold ${estilo.badge}`}>{textoEstado(validade, hoje, documento.dias_alerta ?? 30)}</span>
    </div>
    <div className="mt-3 grid gap-2 rounded-lg border border-border/60 bg-background/45 px-3 py-2.5 sm:grid-cols-2">
      <div><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">O que é</p><p className="mt-0.5 truncate text-xs font-semibold">{nomeTipoDocumento(documento.tipo_documento)}</p></div>
      <div><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Data de vencimento</p><p className={`mt-0.5 text-xs font-semibold ${estilo.texto}`}>{validade ? dataBrasileira(validade) : "Não se aplica · documento permanente"}</p></div>
    </div>
    {documento.descricao && <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">{documento.descricao}</p>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
      <Button type="button" size="sm" variant="outline" onClick={aoAbrir} disabled={abrindo} className="h-8 gap-1.5 text-[10px]">{abrindo ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />}Abrir</Button>
      <div className="flex gap-1.5"><Button type="button" size="sm" variant="ghost" onClick={aoEditar} className="h-8 text-[10px]">Editar</Button><Button type="button" size="sm" variant="ghost" onClick={aoArquivar} className="h-8 gap-1 text-[10px] text-rose-300 hover:text-rose-200"><Trash2 className="size-3.5" />Arquivar</Button></div>
    </div>
  </article>;
}

function CartaoVencimento({ item, grupo, hoje, atualizar, remover }: {
  item: VencimentoAeronave;
  grupo: GrupoVencimentoAeronave;
  hoje: string;
  atualizar: (id: string, dados: Partial<VencimentoAeronave>) => void;
  remover: (id: string) => void;
}) {
  const estado = estadoVencimentoAeronave(item.data_vencimento, hoje);
  const estilo = ESTILO_ESTADO[estado];
  const id = `venc-${item.id}`;
  const opcoes = grupo === "PAINEL"
    ? [["PAINEL", "Painel / aviónicos"], ["JEPPESEN", "Jeppesen"], ["GARMIN", "Garmin"]] as const
    : [["OUTRO", "Manutenção / outros"]] as const;
  return <article className={`relative min-w-0 rounded-xl border p-3.5 ${estilo.card}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2"><span className={`rounded-lg p-2 ${estilo.icone}`}>{grupo === "PAINEL" ? <Gauge className="size-4" /> : <Wrench className="size-4" />}</span><div className="min-w-0"><h3 className="truncate text-xs font-bold">{item.descricao || "Novo item de vencimento"}</h3><p className="mt-0.5 text-[10px] text-muted-foreground">{categoriaLegivel(item.categoria)}</p></div></div>
      <span className={`shrink-0 rounded-lg border px-2 py-1 text-[9px] font-bold ${estilo.badge}`}>{textoEstado(item.data_vencimento || null, hoje, 30, "Defina a data")}</span>
    </div>
    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_auto] sm:items-end">
      <div className="space-y-1"><Label htmlFor={`${id}-descricao`} className="text-[10px]">Item / referência *</Label><Input id={`${id}-descricao`} value={item.descricao} maxLength={120} placeholder={grupo === "PAINEL" ? "Ex.: Actualização NavData / Jeppesen" : "Ex.: Inspeção de 100 horas"} required onChange={event => atualizar(item.id, { descricao: event.target.value.toLocaleUpperCase("pt-BR") })} className="h-9 text-xs" /></div>
      <div className="space-y-1"><Label htmlFor={`${id}-data`} className="text-[10px]">Próxima data *</Label><Input id={`${id}-data`} type="date" lang="pt-BR" value={item.data_vencimento} required onChange={event => atualizar(item.id, { data_vencimento: event.target.value })} className="h-9 text-xs" /></div>
      <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${item.descricao || "vencimento"}`} onClick={() => remover(item.id)} className="h-9 w-9 text-rose-300"><Trash2 className="size-4" /></Button>
    </div>
    <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      {grupo === "PAINEL" && <div className="space-y-1"><Label htmlFor={`${id}-categoria`} className="text-[10px]">Categoria</Label><select id={`${id}-categoria`} value={item.categoria} className="campo h-9 text-xs" onChange={event => atualizar(item.id, { categoria: event.target.value as VencimentoAeronave["categoria"] })}>{opcoes.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}</select></div>}
      <div className={`space-y-1 ${grupo === "MANUTENCAO" ? "sm:col-span-2" : ""}`}><Label htmlFor={`${id}-observacoes`} className="text-[10px]">Observações</Label><Input id={`${id}-observacoes`} value={item.observacoes ?? ""} maxLength={500} placeholder="Opcional" onChange={event => atualizar(item.id, { observacoes: event.target.value || null })} className="h-9 text-xs" /></div>
    </div>
  </article>;
}

export function VencimentosAeronave({ aeronaveId, itens, aoAlterar, erro }: {
  aeronaveId?: string;
  itens: VencimentoAeronave[];
  aoAlterar: (itens: VencimentoAeronave[]) => void;
  erro?: string;
}) {
  const [filtro, setFiltro] = useState<Filtro>("TODOS");
  const [documentos, setDocumentos] = useState<CtmDocumentoAeronave[]>([]);
  const [carregandoDocumentos, setCarregandoDocumentos] = useState(false);
  const [atualizandoDocumentos, setAtualizandoDocumentos] = useState(false);
  const [erroDocumentos, setErroDocumentos] = useState("");
  const [dialogDocumento, setDialogDocumento] = useState(false);
  const [documentoEditando, setDocumentoEditando] = useState<CtmDocumentoAeronave | null>(null);
  const [formDocumento, setFormDocumento] = useState<FormDocumento>(FORM_VAZIO);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [salvandoDocumento, setSalvandoDocumento] = useState(false);
  const [documentoVisualizado, setDocumentoVisualizado] = useState<{ documento: CtmDocumentoAeronave; url: string } | null>(null);
  const [carregandoArquivo, setCarregandoArquivo] = useState("");
  const hoje = hojeAeronave();
  const urlPreview = documentoVisualizado?.url ?? null;

  const carregarDocumentos = useCallback(async (silencioso = false) => {
    if (!aeronaveId) { setDocumentos([]); setCarregandoDocumentos(false); setErroDocumentos(""); return; }
    if (silencioso) setAtualizandoDocumentos(true); else setCarregandoDocumentos(true);
    setErroDocumentos("");
    try {
      const resposta = await documentosAeronaveShareApi.buscar(aeronaveId);
      setDocumentos(Array.isArray(resposta.documentos) ? resposta.documentos : []);
    } catch (error) {
      setErroDocumentos(userFacingMessage(error, "Não foi possível carregar os documentos desta aeronave."));
    } finally {
      setCarregandoDocumentos(false);
      setAtualizandoDocumentos(false);
    }
  }, [aeronaveId]);
  useEffect(() => { void carregarDocumentos(); }, [carregarDocumentos]);
  useEffect(() => () => { if (urlPreview) URL.revokeObjectURL(urlPreview); }, [urlPreview]);

  const grupos = useMemo(() => {
    const resultado: Record<GrupoVencimentoAeronave, ElementoVencimento[]> = { DOCUMENTOS: [], PAINEL: [], MANUTENCAO: [] };
    for (const documento of documentos.filter(item => !item.arquivado)) {
      const grupo = grupoDocumentoAeronave(documento.tipo_documento);
      resultado[grupo].push({ ...documento, kind: "DOCUMENTO", data_validade: validadeDocumentoAeronave(documento) });
    }
    for (const item of itens) {
      const grupo = grupoItemVencimentoAeronave(item.categoria);
      resultado[grupo].push({ ...item, kind: "ITEM" });
    }
    for (const grupo of GRUPOS) {
      resultado[grupo.id] = ordenarPorUrgenciaAeronave(resultado[grupo.id] as LinhaVencimentoAeronave[], hoje) as ElementoVencimento[];
    }
    return resultado;
  }, [documentos, itens, hoje]);

  function atualizarItem(id: string, alteracao: Partial<VencimentoAeronave>) {
    aoAlterar(itens.map(item => item.id === id ? { ...item, ...alteracao } : item));
  }
  function adicionarItem(grupo: GrupoVencimentoAeronave) {
    if (itens.length >= 50) { toast.error("O limite é de 50 vencimentos por aeronave."); return; }
    const categoria: VencimentoAeronave["categoria"] = grupo === "MANUTENCAO" ? "OUTRO" : "PAINEL";
    aoAlterar([...itens, { id: crypto.randomUUID(), categoria, descricao: "", data_vencimento: "", observacoes: null }]);
    setFiltro(grupo);
  }
  function abrirNovoDocumento() {
    if (!aeronaveId) { toast.info("Salve o cadastro da aeronave para anexar documentos."); return; }
    setDocumentoEditando(null);
    setFormDocumento(FORM_VAZIO);
    setArquivo(null);
    setDialogDocumento(true);
    setFiltro("DOCUMENTOS");
  }
  function abrirEdicaoDocumento(documento: CtmDocumentoAeronave) {
    setDocumentoEditando(documento);
    setFormDocumento({
      nome: documento.nome,
      descricao: documento.descricao || "",
      tipo_documento: documento.tipo_documento || "outro",
      data_validade: validadeDocumentoAeronave(documento) || "",
      dias_alerta: String(documento.dias_alerta ?? 30),
    });
    setArquivo(null);
    setDialogDocumento(true);
    setFiltro(grupoDocumentoAeronave(documento.tipo_documento));
  }
  function escolherArquivo(file?: File) {
    if (!file) { setArquivo(null); return; }
    if (file.size > LIMITE_ARQUIVO) { setArquivo(null); toast.error("O limite por arquivo é de 25 MB."); return; }
    const permitidos = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
    if (file.type && !permitidos.includes(file.type)) { setArquivo(null); toast.error("Envie PDF, JPEG, PNG, WebP ou GIF."); return; }
    setArquivo(file);
    if (!formDocumento.nome.trim()) setFormDocumento(atual => ({ ...atual, nome: file.name.replace(/\.[^.]+$/, "") }));
  }
  async function salvarDocumento(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!aeronaveId) return;
    if (!formDocumento.nome.trim()) { toast.error("Informe o nome do documento."); return; }
    if (!documentoEditando && !arquivo) { toast.error("Selecione o arquivo do documento."); return; }
    const semVencimento = formDocumento.tipo_documento === "cartao_cnpj";
    const diasAlerta = semVencimento ? 0 : Number(formDocumento.dias_alerta);
    if (!Number.isInteger(diasAlerta) || diasAlerta < 0 || diasAlerta > 3650) { toast.error("O prazo de atenção deve estar entre 0 e 3.650 dias."); return; }
    const payload: CtmDocumentoAeronavePayload = {
      nome: formDocumento.nome.trim(),
      descricao: formDocumento.descricao.trim() || null,
      tipo_documento: formDocumento.tipo_documento,
      data_validade: semVencimento ? null : formDocumento.data_validade || null,
      dias_alerta: diasAlerta,
    };
    setSalvandoDocumento(true);
    try {
      if (documentoEditando) {
        await documentosAeronaveShareApi.atualizar(aeronaveId, documentoEditando.id, payload);
        toast.success("Documento actualizado.");
      } else if (arquivo) {
        await documentosAeronaveShareApi.enviar(aeronaveId, payload, arquivo);
        toast.success("Documento anexado à aeronave.");
      }
      setDialogDocumento(false);
      await carregarDocumentos(true);
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível guardar o documento."));
    } finally {
      setSalvandoDocumento(false);
    }
  }
  async function visualizarDocumento(documento: CtmDocumentoAeronave) {
    if (!aeronaveId) return;
    setCarregandoArquivo(documento.id);
    try {
      const blob = await documentosAeronaveShareApi.carregarArquivo(aeronaveId, documento.id);
      setDocumentoVisualizado({ documento, url: URL.createObjectURL(blob) });
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível abrir o arquivo."));
    } finally {
      setCarregandoArquivo("");
    }
  }
  async function arquivarDocumento(documento: CtmDocumentoAeronave) {
    if (!aeronaveId || !window.confirm(`Arquivar “${documento.nome}”?`)) return;
    try {
      await documentosAeronaveShareApi.excluir(aeronaveId, documento.id);
      toast.success("Documento arquivado.");
      await carregarDocumentos(true);
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível arquivar o documento."));
    }
  }

  const gruposVisiveis = filtro === "TODOS" ? GRUPOS : GRUPOS.filter(grupo => grupo.id === filtro);
  const totalTodos = GRUPOS.reduce((total, grupo) => total + grupos[grupo.id].length, 0);
  const filtros: { id: Filtro; nome: string; quantidade: number }[] = [
    { id: "TODOS", nome: "Todos os quadros", quantidade: totalTodos },
    ...GRUPOS.map(grupo => ({ id: grupo.id, nome: grupo.nome, quantidade: grupos[grupo.id].length })),
  ];

  return <section className="space-y-4">
    <header className="aero-card relative overflow-hidden border-sky-400/20 p-4 sm:p-5">
      <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-sky-400 via-blue-500 to-indigo-500" />
      <div className="flex flex-wrap items-center justify-between gap-3 pl-1">
        <div className="flex min-w-0 items-center gap-3"><span className="rounded-xl border border-sky-400/15 bg-sky-400/10 p-2.5 text-sky-300"><CalendarClock className="size-5" /></span><div className="min-w-0"><h2 className="text-sm font-bold">Vencimentos</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Documentos da aeronave, painel e manutenção — ordenados pela urgência.</p></div></div>
        <Button type="button" variant="outline" size="sm" onClick={() => void carregarDocumentos(true)} disabled={!aeronaveId || carregandoDocumentos || atualizandoDocumentos} className="h-8 gap-1.5 text-[10px]"><RefreshCw className={`size-3.5 ${atualizandoDocumentos ? "animate-spin" : ""}`} />Actualizar</Button>
      </div>
      <nav aria-label="Filtrar vencimentos" className="mt-4 flex gap-1.5 overflow-x-auto border-t border-border/60 pt-3">
        {filtros.map(item => <button key={item.id} type="button" aria-pressed={filtro === item.id} onClick={() => setFiltro(item.id)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition ${filtro === item.id ? "border-primary/50 bg-primary/10 text-primary" : "border-border/70 bg-background/40 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}>
          {item.id === "PAINEL" && <Gauge className="size-3" />}{item.id === "MANUTENCAO" && <Wrench className="size-3" />}{item.id === "DOCUMENTOS" && <FileText className="size-3" />}{item.nome} <span className="rounded-md bg-background/70 px-1.5 py-0.5 tabular-nums">{item.quantidade}</span>
        </button>)}
      </nav>
    </header>

    {erro && <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-xs text-rose-300">{erro}</p>}
    {erroDocumentos && <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-xs text-rose-300"><span>{erroDocumentos}</span><Button type="button" variant="outline" size="sm" onClick={() => void carregarDocumentos()} className="h-7 border-rose-400/30 text-[10px]">Tentar novamente</Button></div>}

    <div className="space-y-4">
      {gruposVisiveis.map(grupo => {
        const elementos = grupos[grupo.id];
        const Icone = grupo.Icone;
        const quantidadeDocumentos = elementos.filter(item => item.kind === "DOCUMENTO").length;
        const estaCarregando = grupo.id !== "DOCUMENTOS" ? false : carregandoDocumentos;
        return <section key={grupo.id} className="overflow-hidden rounded-xl border border-border/80 bg-card/45 shadow-sm" aria-labelledby={`titulo-${grupo.id}`}>
          <header className="border-b border-border/70 bg-background/30 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5"><span className="rounded-lg border border-primary/15 bg-primary/10 p-2 text-primary"><Icone className="size-4" /></span><div className="min-w-0"><h3 id={`titulo-${grupo.id}`} className="text-xs font-bold sm:text-sm">{grupo.titulo}</h3><p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">{grupo.detalhe}</p></div></div>
              <Button type="button" variant="outline" size="sm" onClick={() => grupo.id === "DOCUMENTOS" ? abrirNovoDocumento() : adicionarItem(grupo.id)} disabled={grupo.id === "DOCUMENTOS" && !aeronaveId} className="h-8 shrink-0 gap-1.5 text-[10px]"><Plus className="size-3.5" />{grupo.id === "DOCUMENTOS" ? "Adicionar documento" : "Adicionar vencimento"}</Button>
            </div>
            <div className="mt-3"><Contadores itens={elementos} hoje={hoje} /></div>
          </header>
          {estaCarregando ? <div className="grid gap-3 p-3 sm:grid-cols-2"><div className="h-36 animate-pulse rounded-xl bg-secondary/40" /><div className="h-36 animate-pulse rounded-xl bg-secondary/40" /></div> : elementos.length > 0 ? <div className="grid gap-3 p-3 sm:grid-cols-2">
            {elementos.map(elemento => elemento.kind === "DOCUMENTO"
              ? <CartaoDocumento key={`doc-${elemento.id}`} documento={elemento} hoje={hoje} aoAbrir={() => void visualizarDocumento(elemento)} aoEditar={() => abrirEdicaoDocumento(elemento)} aoArquivar={() => void arquivarDocumento(elemento)} abrindo={carregandoArquivo === elemento.id} />
              : <CartaoVencimento key={`venc-${elemento.id}`} item={elemento} grupo={grupo.id} hoje={hoje} atualizar={atualizarItem} remover={id => aoAlterar(itens.filter(atual => atual.id !== id))} />)}
          </div> : grupo.id === "DOCUMENTOS" && !aeronaveId ? <div className="p-4"><div className="rounded-lg border border-dashed border-border p-4 text-center"><FileCheck2 className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-xs font-semibold">Documentos da aeronave</p><p className="mx-auto mt-1 max-w-sm text-[10px] leading-relaxed text-muted-foreground">Guarde primeiro a aeronave. Depois poderá anexar certificados e outros documentos com ou sem data de validade.</p></div></div> : <div className="flex flex-col items-center p-5 text-center"><span className="rounded-xl border border-border bg-background/60 p-2.5 text-muted-foreground"><CalendarDays className="size-4" /></span><p className="mt-2 text-xs font-semibold">Sem itens nesta categoria</p><p className="mt-0.5 text-[10px] text-muted-foreground">{grupo.id === "DOCUMENTOS" ? "Anexe certificados, seguro ou outros documentos da aeronave." : "Adicione o primeiro vencimento para acompanhar os prazos."}</p></div>}
          {grupo.id === "DOCUMENTOS" && documentos.length > 0 && !quantidadeDocumentos && <p className="border-t border-border/60 px-4 py-2 text-[10px] text-muted-foreground">Os documentos disponíveis estão arquivados.</p>}
        </section>;
      })}
    </div>

    <Dialog open={dialogDocumento} onOpenChange={aberto => { if (!salvandoDocumento) setDialogDocumento(aberto); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={event => void salvarDocumento(event)}>
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-base"><FileCheck2 className="size-4 text-primary" />{documentoEditando ? "Editar documento da aeronave" : "Adicionar documento da aeronave"}</DialogTitle><DialogDescription>Certificados, seguro e outros documentos técnicos; a validade só é contada quando se aplica.</DialogDescription></DialogHeader>
          <div className="space-y-4 py-4">
            {!documentoEditando && <div className="rounded-xl border border-dashed border-primary/25 bg-primary/[0.04] p-3"><Label htmlFor="aero-documento-arquivo" className="mb-2 flex items-center gap-2 text-xs font-semibold"><UploadCloud className="size-4 text-primary" />Arquivo PDF ou imagem *</Label><Input id="aero-documento-arquivo" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif,.pdf,.jpg,.jpeg,.png,.webp,.gif" required={!documentoEditando} onChange={event => escolherArquivo(event.target.files?.[0])} className="text-xs" />{arquivo && <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground"><CheckCircle2 className="size-3.5 text-emerald-400" />{arquivo.name} · {tamanhoLegivel(arquivo.size)}</p>}<p className="mt-1.5 text-[9px] text-muted-foreground">PDF, JPEG, PNG, WebP ou GIF · até 25 MB</p></div>}
            {documentoEditando && <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 p-3"><FileText className="size-4 text-primary" /><div className="min-w-0"><p className="truncate text-xs font-semibold">{documentoEditando.nome}</p><p className="text-[10px] text-muted-foreground">Arquivo existente · {tamanhoLegivel(documentoEditando.tamanho_arquivo)}</p></div></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="aero-documento-nome">O que é este documento? *</Label><Input id="aero-documento-nome" required maxLength={180} value={formDocumento.nome} onChange={event => setFormDocumento(atual => ({ ...atual, nome: event.target.value }))} placeholder="Ex.: Certificado de Aeronavegabilidade" /></div>
              <div className="space-y-1.5"><Label htmlFor="aero-documento-tipo">Tipo</Label><select id="aero-documento-tipo" value={formDocumento.tipo_documento} onChange={event => setFormDocumento(atual => ({ ...atual, tipo_documento: event.target.value, data_validade: event.target.value === "cartao_cnpj" ? "" : atual.data_validade }))} className="campo h-10 w-full text-xs">{TIPOS_DOCUMENTO.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}</select></div>
              {formDocumento.tipo_documento === "cartao_cnpj" ? <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 text-[10px] text-muted-foreground"><CheckCircle2 className="size-4 shrink-0 text-emerald-400" />Documento permanente; sem data de vencimento ou alerta.</div> : <div className="space-y-1.5"><Label htmlFor="aero-documento-validade">Data de vencimento</Label><Input id="aero-documento-validade" type="date" value={formDocumento.data_validade} onChange={event => setFormDocumento(atual => ({ ...atual, data_validade: event.target.value }))} /></div>}
              {formDocumento.tipo_documento !== "cartao_cnpj" && <div className="space-y-1.5"><Label htmlFor="aero-documento-alerta">Iniciar atenção com quantos dias?</Label><Input id="aero-documento-alerta" type="number" min={0} max={3650} step={1} value={formDocumento.dias_alerta} onChange={event => setFormDocumento(atual => ({ ...atual, dias_alerta: event.target.value }))} /><p className="text-[9px] text-muted-foreground">Este prazo determina quando o contador passa para “Atenção”.</p></div>}
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="aero-documento-descricao">Observações</Label><textarea id="aero-documento-descricao" rows={3} maxLength={2000} value={formDocumento.descricao} onChange={event => setFormDocumento(atual => ({ ...atual, descricao: event.target.value }))} placeholder="Informações úteis sobre o documento…" className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" /></div>
            </div>
          </div>
          <DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={() => setDialogDocumento(false)} disabled={salvandoDocumento}>Cancelar</Button><Button type="submit" disabled={salvandoDocumento} className="gap-2">{salvandoDocumento ? <><Loader2 className="size-4 animate-spin" />A guardar…</> : <><CheckCircle2 className="size-4" />{documentoEditando ? "Guardar documento" : "Anexar documento"}</>}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={Boolean(documentoVisualizado)} onOpenChange={aberto => { if (!aberto) setDocumentoVisualizado(null); }}>
      <DialogContent className="flex h-[min(92dvh,900px)] max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-row items-center justify-between border-b border-border/70 px-4 py-3 pr-12"><div className="min-w-0"><DialogTitle className="truncate text-sm">{documentoVisualizado?.documento.nome || "Documento da aeronave"}</DialogTitle><DialogDescription className="mt-1 truncate text-[10px]">{documentoVisualizado ? `${nomeTipoDocumento(documentoVisualizado.documento.tipo_documento)} · ${dataBrasileira(validadeDocumentoAeronave(documentoVisualizado.documento))}` : "Pré-visualização do documento"}</DialogDescription></div>{documentoVisualizado && <a href={documentoVisualizado.url} download={documentoVisualizado.documento.nome} className="absolute right-12 top-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[10px] font-semibold hover:bg-secondary"><ArrowDownToLine className="size-3.5" />Baixar</a>}</DialogHeader>
        <div className="min-h-0 flex-1 bg-slate-950/90 p-2 sm:p-4">{documentoVisualizado?.url && (documentoVisualizado.documento.tipo_arquivo?.startsWith("image/") ? <div className="flex h-full items-center justify-center overflow-auto"><img src={documentoVisualizado.url} alt={documentoVisualizado.documento.nome} className="max-h-full max-w-full rounded-lg object-contain" /></div> : <iframe src={documentoVisualizado.url} title={`Pré-visualização de ${documentoVisualizado.documento.nome}`} className="h-full w-full rounded-lg bg-white" />)}</div>
      </DialogContent>
    </Dialog>
  </section>;
}
