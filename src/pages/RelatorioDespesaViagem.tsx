import "@/styles/documentos-despesas.css";
import { userFacingMessage } from "@/lib/errors";
import { podeRetornarRelatorioRascunho } from "@/lib/relatorio-viagem-rascunho";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  Plane,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  Users,
} from "lucide-react";
import { AnimatedBadge, type AnimatedBadgeStatus } from "@/components/motion/animated-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileUpload, rotulosUploadPtBr, type FileUploadItem } from "@/components/motion/file-upload";
import { DownloadStatus } from "@/components/ui/download-status";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { EnviarEmailClienteDialog } from "@/components/dashboard/financeiro/EnviarEmailClienteDialog";
import RelatorioFolder from "@/components/relatorio-viagem/RelatorioFolder";
import { gerarPdfRelatorioViagem } from "@/lib/relatorioViagemPdf";
import { anexosComDespesa } from "@/lib/relatorio-viagem-anexos";
import { dataProximaDespesa } from "@/lib/relatorioViagemDatas";
import { copyText } from "@/lib/utils";
import {
  atualizarRelatorioDespesaViagem,
  baixarAnexoRelatorio,
  baixarAnexoRejeicaoRelatorio,
  baixarPdfRelatorio,
  buscarOpcoesRelatorioViagem,
  buscarCotistasAeronave,
  buscarDespesasShareVoo,
  buscarRelatorioDespesaViagem,
  buscarRelatoriosDespesaViagem,
  criarRelatorioDespesaViagem,
  enviarAnexoRelatorio,
  enviarDespesaAoCliente,
  buscarProgramacaoReembolsoRelatorio,
  sincronizarReembolsoRelatorio,
  enviarPdfRelatorio,
  enviarRelatorioParaAprovacao,
  excluirRelatorioDespesaViagem,
  finalizarRelatorioDespesaViagem,
  voltarRelatorioDespesaViagemParaRascunho,
  type OpcoesRelatorioViagem,
  type CotistaAeronave,
  type RelatorioDespesaViagemAnexo,
  type RelatorioDespesaViagem as Relatorio,
} from "@/lib/colaborador-api";
import { toast } from "sonner";
import { opcoesPeriodicidade } from "@/data/opcoes";
import type { Periodicidade } from "@/types/financeiro";

const LIMITE_PDF_RELATORIO_BYTES = 25 * 1024 * 1024;

type PagoPor = "tripulante_1" | "tripulante_2" | "cliente" | "sharebrasil";
type Despesa = {
  id: string;
  data: string;
  categoria: string;
  descricao: string;
  valor: number;
  observacoes: string;
  pago_por: PagoPor;
};
const despesaImportadaShare = (d: { id?: string }) => String(d.id || "").startsWith("envio-share:");
function mesclarDespesasShare(atuais: Despesa[], importadas: Despesa[]): Despesa[] {
  const novas = new Map(importadas.map(d => [d.id, d]));
  const resultado = atuais.flatMap(d => {
    if (!despesaImportadaShare(d)) return [d];
    const nova = novas.get(d.id);
    novas.delete(d.id);
    return nova ? [nova] : [];
  });
  return [...resultado, ...novas.values()];
}
type Formulario = {
  numero_relatorio: string;
  numero_voo: string;
  cliente_id: string;
  socio_id: string;
  aeronave_id: string;
  rota: string;
  data_inicio: string;
  data_fim: string;
  quantidade_dias: string;
  tripulacao_id: string;
  nome_tripulante: string;
  tripulante_id_2: string;
  nome_tripulante_2: string;
  observacoes: string;
};
const categorias = [
  "Alimentação",
  "Hospedagem",
  "Transporte",
  "Combustível",
  "Outros",
];
const BASE_LINK_APROVACAO_RELATORIO = "https://gestao.sharebrasil.app/aprovar-relatorio";
const PERIODICIDADE_REEMBOLSO_PADRAO = "EVENTUAL";
const TIPO_RATEIO_REEMBOLSO_PADRAO = "VARIAVEL POR VOO";
const vazioFormulario = (): Formulario => ({
  numero_relatorio: "",
  numero_voo: "",
  cliente_id: "",
  socio_id: "",
  aeronave_id: "",
  rota: "",
  data_inicio: new Date().toISOString().slice(0, 10),
  data_fim: new Date().toISOString().slice(0, 10),
  quantidade_dias: "1",
  tripulacao_id: "",
  nome_tripulante: "",
  tripulante_id_2: "",
  nome_tripulante_2: "",
  observacoes: "",
});
const novaDespesa = (data = new Date().toISOString().slice(0, 10)): Despesa => ({
  id: crypto.randomUUID(),
  data,
  categoria: "Alimentação",
  descricao: "",
  valor: 0,
  observacoes: "",
  pago_por: "tripulante_1",
});
function ImagemAnexoRejeicao({ relatorioId, anexo }: { relatorioId: string; anexo: { id: string; nome_arquivo?: string } }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    void baixarAnexoRejeicaoRelatorio(relatorioId, anexo.id).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => undefined);
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [relatorioId, anexo.id]);
  return url ? <a href={url} target="_blank" rel="noreferrer" className="block w-fit"><img src={url} alt={anexo.nome_arquivo || "Imagem anexada à rejeição"} className="mt-3 max-h-64 max-w-full rounded-lg border border-rose-400/25 object-contain" /><span className="mt-1 block text-[10px] text-primary">{anexo.nome_arquivo || "Imagem enviada pelo tripulante"}</span></a> : null;
}

function moeda(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(valor) || 0);
}
function dataBr(data?: string | null) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : data;
}
function dataAgendadaBr(data?: string | null) {
  if (!data) return "";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return /^\d{4}$/.test(ano || "") && /^\d{2}$/.test(mes || "") && /^\d{2}$/.test(dia || "")
    ? `${dia}/${mes}/${ano.slice(-2)}`
    : "";
}
function dataHoraBr(data?: string | null) {
  if (!data) return "—";
  const valor = data.trim().replace(" ", "T");
  const dataComFuso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor) ? valor : `${valor}Z`;
  const instante = new Date(dataComFuso);
  if (!Number.isFinite(instante.getTime())) return data;
  const partes = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const parte = (tipo: string) => partes.find((item) => item.type === tipo)?.value || "";
  return `${parte("day")}/${parte("month")}/${parte("year")} ${parte("hour")}:${parte("minute")}`;
}
function linkAprovacaoRelatorio(relatorio: Relatorio | null | undefined, pos: 1 | 2) {
  if (!relatorio?.numero_relatorio) return undefined;
  const token = pos === 1
    ? relatorio.token_aprovacao_tripulante_1
    : relatorio.token_aprovacao_tripulante_2;
  if (!token) return undefined;
  return `${BASE_LINK_APROVACAO_RELATORIO}?${encodeURI(relatorio.numero_relatorio)}#${encodeURIComponent(String(token))}`;
}
function calcularQuantidadeDias(dataInicio: string, dataFim: string) {
  if (!dataInicio || !dataFim) return 1;
  const inicio = new Date(`${dataInicio}T00:00:00Z`).getTime();
  const fim = new Date(`${dataFim}T00:00:00Z`).getTime();
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) return 1;
  return Math.floor((fim - inicio) / 86_400_000) + 1;
}
function pagoPorLabel(pagoPor: PagoPor) {
  return (
    {
      tripulante_1: "Tripulante 1",
      tripulante_2: "Tripulante 2",
      cliente: "Cliente",
      sharebrasil: "ShareBrasil",
    } as Record<PagoPor, string>
  )[pagoPor];
}
function normalizarPagoPor(value: unknown): PagoPor {
  const normalized = String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");
  if (["tripulante_2", "tripulante2"].includes(normalized))
    return "tripulante_2";
  if (["cliente", "client"].includes(normalized)) return "cliente";
  if (["sharebrasil", "share_brasil", "share"].includes(normalized))
    return "sharebrasil";
  return "tripulante_1";
}
function statusLabel(status?: string) {
  return (
    (
      {
        rascunho: "Rascunho",
        finalizado: "Finalizado",
        aguardando_aprovacao: "Aguardando aprovação",
        ajuste_necessario: "Ajuste necessário",
        ajuste_concluido: "Ajuste concluído",
        aprovado: "Aprovado",
        enviado_cliente: "Enviado ao cliente",
      } as Record<string, string>
    )[status || ""] ||
    status ||
    "Rascunho"
  );
}
function statusClass(status?: string) {
  return status === "aprovado"
    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
    : status === "ajuste_necessario"
      ? "border-rose-400/30 bg-rose-400/10 text-rose-700 dark:text-rose-300"
      : status === "ajuste_concluido"
        ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-800 dark:text-cyan-200"
      : status === "aguardando_aprovacao"
        ? "border-amber-400/30 bg-amber-400/10 text-amber-800 dark:text-amber-200"
        : "border-border bg-secondary/50 text-muted-foreground";
}
function statusBadgeStatus(status?: string): AnimatedBadgeStatus {
  if (status === "aprovado") return "success";
  if (status === "ajuste_necessario") return "danger";
  if (status === "ajuste_concluido") return "info";
  if (status === "aguardando_aprovacao") return "warning";
  return "neutral";
}
function mensagemErroRelatorio(texto: string) {
  const codigo = texto.split(" — ", 1)[0].trim();
  const mensagens: Record<string, string> = {
    cliente_obrigatorio: "PREENCHER COTISTA",
    aeronave_obrigatoria: "PREENCHER AERONAVE",
    trecho_obrigatorio: "PREENCHER TRECHO",
    tripulante_obrigatorio: "PREENCHER TRIPULANTE 1",
    datas_obrigatorias: "PREENCHER AS DATAS DE INÍCIO E FIM",
    data_fim_antes_da_data_inicio: "A DATA FINAL NÃO PODE SER ANTERIOR À DATA INICIAL",
    relatorio_sem_despesas: "ADICIONE UMA DESPESA COM VALOR MAIOR QUE ZERO",
    numero_relatorio_obrigatorio: "PREENCHER O NÚMERO DO RELATÓRIO",
    formato_numero_relatorio_invalido: "O FORMATO DO NÚMERO DO RELATÓRIO É INVÁLIDO",
    numero_relatorio_ja_utilizado: "ESTE NÚMERO DE RELATÓRIO JÁ ESTÁ EM USO",
    numero_relatorio_ja_utilizado_ou_relatorio_alterado: "O RELATÓRIO FOI ALTERADO OU O NÚMERO JÁ ESTÁ EM USO. ATUALIZE E TENTE NOVAMENTE",
    numero_relatorio_alteravel_somente_em_rascunho: "O NÚMERO DO RELATÓRIO SÓ PODE SER ALTERADO NO RASCUNHO",
    relatorio_aprovacao_tripulante_nao_pendente: "A APROVAÇÃO DO TRIPULANTE PRECISA ESTAR PENDENTE PARA RETORNAR A RASCUNHO",
    relatorio_alterado_concorrente: "O RELATÓRIO FOI ALTERADO. ATUALIZE A PÁGINA E TENTE NOVAMENTE",
    relatorio_ja_finalizado: "ESTE RELATÓRIO JÁ FOI FINALIZADO",
    sessao_expirada: "SUA SESSÃO EXPIROU. ENTRE NOVAMENTE E TENTE DE NOVO",
    sessao_nao_encontrada: "NÃO FOI POSSÍVEL IDENTIFICAR SUA SESSÃO. ENTRE NOVAMENTE",
  };
  return mensagens[codigo] || texto.replace(/_/g, " ");
}

export default function RelatorioDespesaViagem({
  aoVoltar,
  aoResetarRolagem,
}: {
  aoVoltar?: () => void;
  aoResetarRolagem?: () => void;
}) {
  const [opcoes, setOpcoes] = useState<OpcoesRelatorioViagem>({
    clientes: [],
    cotistas: [],
    aeronaves: [],
    tripulantes: [],
    voos: [],
    socios: [],
  });
  const [relatorios, setRelatorios] = useState<Relatorio[]>([]);
  const [cotistasAeronave, setCotistasAeronave] = useState<CotistaAeronave[]>([]);
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);
  const [form, setForm] = useState<Formulario>(vazioFormulario);
  const [despesas, setDespesas] = useState<Despesa[]>([novaDespesa()]);
  const [pendentesShare, setPendentesShare] = useState(0);
  const [carregandoShare, setCarregandoShare] = useState(false);
  const [erroShare, setErroShare] = useState(false);
  const [revisaoShare, setRevisaoShare] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{
    tipo: "ok" | "erro";
    texto: string;
  } | null>(null);
  const [anexando, setAnexando] = useState(false);
  const [filaAnexos, setFilaAnexos] = useState<Record<string, FileUploadItem>>({});
  const uploadAtivo = useRef(false);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [anexoVisualizado, setAnexoVisualizado] = useState<{
    anexo: RelatorioDespesaViagemAnexo;
    url: string;
  } | null>(null);
  const [carregandoAnexo, setCarregandoAnexo] = useState(false);
  const [aba, setAba] = useState<"lista" | "editor">("lista");
  const [visaoLista, setVisaoLista] = useState<"finalizados" | "rascunhos" | "revisao">(
    "finalizados",
  );
  const [comentarioTripulacao, setComentarioTripulacao] = useState("");
  const [pdfPreview, setPdfPreview] = useState<{ item: Relatorio; blob: Blob; url: string } | null>(null);
  const [mensagensAprovacao, setMensagensAprovacao] = useState<Partial<Record<1 | 2, string>>>({});
  const [ajustesAbertos, setAjustesAbertos] = useState(false);
  const [rateioExclusivo, setRateioExclusivo] = useState(false);
  const [basesRateio, setBasesRateio] = useState<Record<string, number>>({});
  const [reembolsoForm, setReembolsoForm] = useState<{ aberto: boolean; vencimento: string; periodicidade: Periodicidade; tipoRateio: string; prefill: any | null }>({ aberto: false, vencimento: new Date().toISOString().slice(0, 10), periodicidade: PERIODICIDADE_REEMBOLSO_PADRAO, tipoRateio: TIPO_RATEIO_REEMBOLSO_PADRAO, prefill: null });
  const [emailReembolsoAberto, setEmailReembolsoAberto] = useState(false);
  const [emailReembolsoConcluido, setEmailReembolsoConcluido] = useState(false);

  useEffect(() => {
    aoResetarRolagem?.();
  }, [aba, aoResetarRolagem]);

  useEffect(
    () => () => {
      if (anexoVisualizado) URL.revokeObjectURL(anexoVisualizado.url);
    },
    [anexoVisualizado],
  );

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [options, reports] = await Promise.all([
        buscarOpcoesRelatorioViagem(),
        buscarRelatoriosDespesaViagem(),
      ]);
      setOpcoes({
        clientes: Array.isArray(options?.clientes) ? options.clientes : [],
        cotistas: Array.isArray(options?.cotistas) ? options.cotistas : [],
        aeronaves: Array.isArray(options?.aeronaves) ? options.aeronaves : [],
        tripulantes: Array.isArray(options?.tripulantes)
          ? options.tripulantes
          : [],
        voos: Array.isArray(options?.voos) ? options.voos : [],
        socios: Array.isArray(options?.socios) ? options.socios : [],
      });
      const lista = Array.isArray(reports?.relatorios) ? reports.relatorios : [];
      setRelatorios(lista);
      const aeronaveIds = [...new Set([...lista.map((item) => item.aeronave_id), ...(options?.aeronaves || []).map((item) => item.id)].filter(Boolean) as string[])];
      const vinculos = await Promise.all(aeronaveIds.map((id) => buscarCotistasAeronave(id).catch(() => ({ cotistas: [] }))));
      setCotistasAeronave(vinculos.flatMap((item) => item.cotistas || []));
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível carregar os relatórios."),
      });
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const total = useMemo(
    () => despesas.reduce((soma, item) => soma + (Number(item.valor) || 0), 0),
    [despesas],
  );
  const clienteSelecionado = opcoes.clientes.find(
    (item) => item.id === form.cliente_id,
  );
  const quantidadeDiasCalculada = calcularQuantidadeDias(form.data_inicio, form.data_fim);
  const aeronaveSelecionada = opcoes.aeronaves.find(
    (item) => item.id === form.aeronave_id,
  );
  const tripulantes = (Array.isArray(opcoes.tripulantes) ? opcoes.tripulantes : []).map((item) => ({
    id: item.id,
    label: `${item.nome_completo || (item as { nome?: string }).nome || "Tripulante"} · ${item.canac || item.origem}`,
  }));
  const cotistas = [
    ...opcoes.clientes.map((item) => ({
      id: `cliente:${item.id}`,
      label: `${item.razao_social || "Cotista sem nome"}${item.codigo_cliente ? ` · ${item.codigo_cliente}` : ""}${item.holding ? " · Holding" : ""}`,
    })),
    ...opcoes.socios.map((item) => ({
      id: `socio:${item.id}`,
      label: `${item.nome} · Sócio`,
    })),
  ];
  const clienteIdDoVoo = (voo: OpcoesRelatorioViagem["voos"][number]) =>
    (voo.socio_id ? opcoes.socios.find((item) => item.id === voo.socio_id)?.holding_id : null) || voo.cliente_id || "";
  const vooCompativel = (voo: OpcoesRelatorioViagem["voos"][number]) => {
    const clienteId = clienteIdDoVoo(voo);
    const cotistaCompativel = form.socio_id
      ? voo.socio_id === form.socio_id && clienteId === form.cliente_id
      : !voo.socio_id && clienteId === form.cliente_id;
    return (!form.cliente_id && !form.socio_id || cotistaCompativel) && (!form.aeronave_id || voo.aeronave_id === form.aeronave_id);
  };
  const voosDisponiveis = opcoes.voos.filter(vooCompativel);
  const alinharDataInicialDespesa = (dataAnterior: string, dataInicio: string) => {
    setDespesas((atuais) => atuais.map((despesa, index) =>
      index === 0 && !despesaImportadaShare(despesa) && (!despesa.data || despesa.data === dataAnterior)
        ? { ...despesa, data: dataInicio }
        : despesa,
    ));
  };
  const limparCamposVoo = () => {
    alinharDataInicialDespesa(form.data_inicio, "");
    setForm((atual) => ({ ...atual, numero_voo: "", cliente_id: "", socio_id: "", aeronave_id: "", rota: "", data_inicio: "", data_fim: "", quantidade_dias: "1", tripulacao_id: "", nome_tripulante: "", tripulante_id_2: "", nome_tripulante_2: "" }));
  };
  const limparVoo = () => {
    toast("Deseja realmente retirar o número de voo ?", {
      position: "top-center",
      duration: 10000,
      action: { label: "Sim", onClick: limparCamposVoo },
      cancel: { label: "Não", onClick: () => undefined },
    });
  };
  const setCampo = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => {
    if (campo === "numero_voo") {
      const voo = opcoes.voos.find((item) => item.numero_voo === valor);
      if (voo) aplicarVoo(String(valor));
      return;
    }
    if (campo === "data_inicio") {
      const dataInicio = String(valor);
      setForm((atual) => ({ ...atual, data_inicio: dataInicio }));
      alinharDataInicialDespesa(form.data_inicio, dataInicio);
      return;
    }
    if (campo === "aeronave_id" || campo === "cliente_id" || campo === "socio_id") {
      setForm((atual) => ({ ...atual, [campo]: valor, numero_voo: "" }));
      return;
    }
    setForm((atual) => ({ ...atual, [campo]: valor }));
  };
  const aplicarVoo = (numeroVoo: string) => {
    const voo = opcoes.voos.find((item) => item.numero_voo === numeroVoo);
    if (!voo || !vooCompativel(voo)) return;
    const dataInicio = voo.data_agendada || form.data_inicio;
    const dias = Math.max(1, Number(voo.dias_duracao) || 1);
    const clienteId = clienteIdDoVoo(voo);
    const dataFim = dataInicio ? new Date(new Date(`${dataInicio}T00:00:00Z`).getTime() + (dias - 1) * 86_400_000).toISOString().slice(0, 10) : form.data_fim;
    alinharDataInicialDespesa(form.data_inicio, dataInicio);
    setForm((atual) => ({ ...atual, numero_voo: voo.numero_voo, cliente_id: clienteId, socio_id: voo.socio_id || "", aeronave_id: voo.aeronave_id || "", rota: voo.rota_nome || [voo.origem, voo.destino].filter(Boolean).join("-"), data_inicio: dataInicio, data_fim: dataFim, quantidade_dias: String(dias), tripulacao_id: voo.piloto_id || "", nome_tripulante: voo.tripulante_nome || "", tripulante_id_2: voo.copiloto_id || "", nome_tripulante_2: voo.tripulante_nome_2 || "" }));
  };
  useEffect(() => {
    if (aba !== "editor" || (relatorio && !["rascunho", "ajuste_necessario"].includes(relatorio.status))) return;
    let ativo = true;
    setPendentesShare(0);
    setErroShare(false);
    if (!form.numero_voo || !form.aeronave_id || !form.cliente_id) {
      setCarregandoShare(false);
      setDespesas(atuais => mesclarDespesasShare(atuais, []));
      return;
    }
    setCarregandoShare(true);
    buscarDespesasShareVoo({ numero_voo: form.numero_voo, aeronave_id: form.aeronave_id, cliente_id: form.cliente_id, socio_id: form.socio_id })
      .then(dados => {
        if (!ativo) return;
        setDespesas(atuais => mesclarDespesasShare(atuais, dados.despesas));
        setPendentesShare(dados.pendentes);
      })
      .catch(() => { if (ativo) setErroShare(true); })
      .finally(() => { if (ativo) setCarregandoShare(false); });
    return () => { ativo = false; };
  }, [aba, form.numero_voo, form.aeronave_id, form.cliente_id, form.socio_id, relatorio?.id, relatorio?.status, revisaoShare]);
  const iniciarNovo = () => {
    setRelatorio(null);
    const formulario = vazioFormulario();
    setForm(formulario);
    setDespesas([novaDespesa(formulario.data_inicio)]);
    setMensagem(null);
    setAba("editor");
  };
  const abrirRelatorio = useCallback(async (item: Relatorio) => {
    setMensagem(null);
    try {
      const resposta = await buscarRelatorioDespesaViagem(item.id);
      item = resposta.relatorio;
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível carregar os anexos do relatório."),
      });
    }
    setRelatorio(item);
    setForm({
      numero_relatorio: item.numero_relatorio || "",
      numero_voo: item.numero_voo || "",
      cliente_id: item.cliente_id || "",
      socio_id: item.socio_id || "",
      aeronave_id: item.aeronave_id || "",
      rota: item.rota || "",
      data_inicio: item.data_inicio || "",
      data_fim: item.data_fim || "",
      quantidade_dias: String(item.quantidade_dias || 1),
      tripulacao_id: item.tripulacao_id || "",
      nome_tripulante: item.nome_tripulante || "",
      tripulante_id_2: item.tripulante_id_2 || "",
      nome_tripulante_2: item.nome_tripulante_2 || "",
      observacoes: item.observacoes || "",
    });
    setDespesas(
      (Array.isArray(item.despesas) ? item.despesas : []).map(
        (despesa: {
          id?: string;
          data?: string;
          categoria?: string;
          descricao?: string;
          valor?: number;
          observacoes?: string;
          pago_por?: string;
          paid_by?: string;
        }, index) => ({
          id: despesa.id || `${item.id}-despesa-${index}`,
          data: despesa.data || "",
          categoria: despesa.categoria || "Outros",
          descricao: despesa.descricao || "",
          valor: Number(despesa.valor) || 0,
          observacoes: despesa.observacoes || "",
          pago_por: normalizarPagoPor(despesa.pago_por || despesa.paid_by),
        }),
      ) || [novaDespesa()],
    );
    setAba("editor");
  }, []);
  useEffect(() => {
    const relatorioNotificado = window.sessionStorage.getItem("share:relatorio-notificacao");
    if (!relatorioNotificado) return;
    const item = relatorios.find((relatorio) => relatorio.id === relatorioNotificado);
    if (!item) return;
    window.sessionStorage.removeItem("share:relatorio-notificacao");
    void abrirRelatorio(item);
  }, [abrirRelatorio, relatorios]);
  const totaisPorPagador = useMemo(
    () =>
      despesas.reduce(
        (acc, item) => {
          acc[item.pago_por] += Number(item.valor) || 0;
          return acc;
        },
        {
          tripulante_1: 0,
          tripulante_2: 0,
          cliente: 0,
          sharebrasil: 0,
        } as Record<PagoPor, number>,
      ),
    [despesas],
  );
  const totaisPorCategoria = useMemo(
    () =>
      despesas.reduce(
        (acc, item) => {
          const categoria = String(item.categoria || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
          const valor = Number(item.valor) || 0;
          if (categoria.includes("combust")) acc.total_combustivel += valor;
          else if (categoria.includes("hosped")) acc.total_hospedagem += valor;
          else if (categoria.includes("aliment"))
            acc.total_alimentacao += valor;
          else if (categoria.includes("transport"))
            acc.total_transporte += valor;
          else acc.total_outros += valor;
          return acc;
        },
        {
          total_combustivel: 0,
          total_hospedagem: 0,
          total_alimentacao: 0,
          total_transporte: 0,
          total_outros: 0,
        },
      ),
    [despesas],
  );
  const payload = () => ({
    numero_relatorio: form.numero_relatorio.trim(),
    numero_voo: form.numero_voo,
    cliente_id: form.cliente_id,
    socio_id: form.socio_id,
    aeronave_id: form.aeronave_id,
    rota: form.rota,
    data_inicio: form.data_inicio,
    data_fim: form.data_fim,
    tripulacao_id: form.tripulacao_id,
    nome_tripulante: form.nome_tripulante,
    tripulante_id_2: form.tripulante_id_2,
    nome_tripulante_2: form.nome_tripulante_2,
    observacoes: form.observacoes,
    quantidade_dias: quantidadeDiasCalculada,
    despesas: despesas.map(({ id, ...item }) => ({
      id,
      ...item,
      valor: Number(item.valor) || 0,
      pago_por: item.pago_por,
    })),
    matricula_aeronave: aeronaveSelecionada?.matricula_registro || null,
    ...totaisPorCategoria,
    total_tripulacao:
      totaisPorPagador.tripulante_1 + totaisPorPagador.tripulante_2,
    total_tripulante_1: totaisPorPagador.tripulante_1,
    total_tripulante_2: totaisPorPagador.tripulante_2,
    total_cliente: totaisPorPagador.cliente,
    total_sharebrasil: totaisPorPagador.sharebrasil,
    total_valor: total,
  });
  const validarFormulario = () => {
    if (!form.cliente_id) return "PREENCHER COTISTA";
    if (!form.aeronave_id) return "PREENCHER AERONAVE";
    if (!form.rota.trim()) return "PREENCHER TRECHO";
    if (!form.tripulacao_id && !form.nome_tripulante.trim()) return "PREENCHER TRIPULANTE 1";
    if (!form.data_inicio || !form.data_fim) return "PREENCHER AS DATAS DE INÍCIO E FIM";
    if (form.data_fim < form.data_inicio) return "A DATA FINAL NÃO PODE SER ANTERIOR À DATA INICIAL";
    return null;
  };
  const salvar = async (silencioso = false) => {
    const pendencia = validarFormulario();
    if (pendencia) {
      setMensagem({ tipo: "erro", texto: pendencia });
      return null;
    }
    setSalvando(true);
    setMensagem(null);
    try {
      const resposta = relatorio
        ? await atualizarRelatorioDespesaViagem(relatorio.id, payload())
        : await criarRelatorioDespesaViagem(payload());
      let salvo = resposta.relatorio;
      const identificadoresAlterados = Boolean(relatorio && relatorio.status === "finalizado" && (relatorio.cliente_id !== salvo.cliente_id || relatorio.socio_id !== salvo.socio_id || relatorio.aeronave_id !== salvo.aeronave_id || relatorio.numero_voo !== salvo.numero_voo));
      if (identificadoresAlterados) {
        const blob = await prepararPdf(salvo);
        const pdf = await gerarPdf(salvo, blob);
        salvo = { ...salvo, pdf_url: pdf.pdf_url, pdf_path: pdf.pdf_path };
      }
      if (relatorio && relatorio.numero_relatorio !== salvo.numero_relatorio) {
        setPdfPreview((atual) => { if (atual) URL.revokeObjectURL(atual.url); return null; });
      }
      setRelatorio(salvo);
      setDespesas(atuais => mesclarDespesasShare(atuais, (Array.isArray(salvo.despesas) ? salvo.despesas : []).filter(despesaImportadaShare).map(d => ({ id: String(d.id), data: d.data || "", categoria: d.categoria || "Outros", descricao: d.descricao || "", valor: Number(d.valor) || 0, observacoes: d.observacoes || "", pago_por: "sharebrasil" as const }))));
      setForm((atual) => ({ ...atual, numero_relatorio: salvo.numero_relatorio || atual.numero_relatorio }));
      setRelatorios((atuais) => [salvo, ...atuais.filter((item) => item.id !== salvo.id)]);
      if (!silencioso) setMensagem({ tipo: "ok", texto: identificadoresAlterados ? "Alterações salvas e PDF atualizado." : "Relatório salvo com sucesso." });
      return salvo;
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível salvar o relatório."),
      });
      return null;
    } finally {
      setSalvando(false);
    }
  };
  const tripulanteAssinou = Boolean(relatorio && (
    relatorio.aprovado_tripulante_1_em || relatorio.aprovado_tripulante_2_em || relatorio.aprovado_tripulante_em ||
    String(relatorio.status_aprovacao_tripulante || "").toLowerCase() === "aprovado" ||
    String(relatorio.status_aprovacao_tripulante_2 || "").toLowerCase() === "aprovado"
  ));
  const voltarParaRascunho = async () => {
    if (!relatorio || !podeRetornarRelatorioRascunho(relatorio)) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const resposta = await voltarRelatorioDespesaViagemParaRascunho(relatorio.id);
      const atualizado = resposta.relatorio;
      setRelatorio(atualizado);
      setForm((atual) => ({ ...atual, numero_relatorio: atualizado.numero_relatorio || atual.numero_relatorio }));
      setRelatorios((atuais) => atuais.map((item) => item.id === atualizado.id ? atualizado : item));
      setMensagensAprovacao({});
      setPdfPreview((atual) => { if (atual) URL.revokeObjectURL(atual.url); return null; });
      setMensagem({ tipo: "ok", texto: "Relatório retornou a rascunho. O PDF e os links de aprovação anteriores foram invalidados; finalize novamente para gerar uma nova versão." });
    } catch (error) {
      setMensagem({ tipo: "erro", texto: userFacingMessage(error, "Não foi possível voltar o relatório para rascunho.") });
    } finally {
      setSalvando(false);
    }
  };
  const excluirRascunho = async () => {
    if (!relatorio || relatorio.status !== "rascunho") return;
    if (
      !window.confirm("Excluir este rascunho? Essa ação não pode ser desfeita.")
    )
      return;
    setSalvando(true);
    setMensagem(null);
    try {
      await excluirRelatorioDespesaViagem(relatorio.id);
      setRelatorios((atuais) =>
        atuais.filter((item) => item.id !== relatorio.id),
      );
      setRelatorio(null);
      setAba("lista");
      setMensagem({ tipo: "ok", texto: "Rascunho excluído com sucesso." });
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível excluir o rascunho."),
      });
    } finally {
      setSalvando(false);
    }
  };
  const prepararPdf = async (item: Relatorio) => {
    const despesasDoRelatorio: Despesa[] = (Array.isArray(item.despesas) ? item.despesas : []).map((despesa: any, indice: number) => ({
      id: String(despesa.id || `${item.id}-despesa-${indice + 1}`),
      data: String(despesa.data || ""),
      categoria: String(despesa.categoria || "Outros"),
      descricao: String(despesa.descricao || ""),
      valor: Number(despesa.valor ?? despesa.amount) || 0,
      observacoes: String(despesa.observacoes || ""),
      pago_por: normalizarPagoPor(despesa.pago_por || despesa.paid_by),
    }));
    const anexosVinculados = anexosComDespesa(item.anexos || [], despesasDoRelatorio.length);
    const anexos = await Promise.all(
      anexosVinculados.map(async ({ anexo }) => ({
        nome_arquivo: anexo.nome_arquivo,
        tipo_arquivo: anexo.tipo_arquivo,
        indice_despesa: anexo.indice_despesa,
        arquivo: await baixarAnexoRelatorio(item.id, anexo.id),
      })),
    );
    const blob = await gerarPdfRelatorioViagem({
      ...item,
      cliente_nome: item.cliente_nome,
      aeronave_matricula: item.aeronave_matricula || item.matricula_aeronave,
      nome_tripulante: item.nome_tripulante,
      nome_tripulante_2: item.nome_tripulante_2,
      despesas: despesasDoRelatorio,
      total_valor: Number(item.total_valor) || despesasDoRelatorio.reduce((soma, despesa) => soma + despesa.valor, 0),
      anexos,
    });
    return blob;
  };
  const gerarPdf = async (item: Relatorio, blob?: Blob) => {
    const pdfBlob = blob || await prepararPdf(item);
    if (pdfBlob.size > LIMITE_PDF_RELATORIO_BYTES) {
      throw new Error("O PDF ainda excede 25 MB após a compressão. Reduza ou remova alguns anexos e tente novamente.");
    }
    const nomeSeguro = String(item.numero_relatorio || item.id).replace(/[^a-zA-Z0-9._-]+/g, "_");
    const arquivo = new File([pdfBlob], `relatorio-${nomeSeguro}.pdf`, {
      type: "application/pdf",
    });
    const resposta = await enviarPdfRelatorio(item.id, arquivo);
    setRelatorio((atual) => atual?.id === item.id ? { ...atual, pdf_url: resposta.pdf_url, pdf_path: resposta.pdf_path } : atual);
    setRelatorios((atuais) => atuais.map((atual) => atual.id === item.id ? { ...atual, pdf_url: resposta.pdf_url, pdf_path: resposta.pdf_path } : atual));
    return resposta;
  };
  const baixarPdf = async (item: Relatorio) => {
    if (baixandoPdf) return;
    setBaixandoPdf(true);
    try {
      const url = URL.createObjectURL(await baixarPdfRelatorio(item.id));
      const link = document.createElement("a");
      const nomeSeguro = String(item.numero_relatorio || item.id).replace(/[^a-zA-Z0-9._-]+/g, "_");
      link.href = url;
      link.download = `relatorio-${nomeSeguro}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      setMensagem({ tipo: "erro", texto: userFacingMessage(error, "Não foi possível baixar o PDF.") });
    } finally {
      setBaixandoPdf(false);
    }
  };
  const abrirPdf = async (id: string) => {
    try {
      const url = URL.createObjectURL(await baixarPdfRelatorio(id));
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível abrir o PDF."),
      });
    }
  };
  const finalizar = async () => {
    const pendencia = validarFormulario();
    if (pendencia) {
      setMensagem({ tipo: "erro", texto: pendencia });
      return;
    }
    if (!despesas.some((despesa) => Number(despesa.valor) > 0)) {
      setMensagem({ tipo: "erro", texto: "ADICIONE UMA DESPESA COM VALOR MAIOR QUE ZERO" });
      return;
    }
    const salvo = await salvar(true);
    if (!salvo) return;
    setSalvando(true);
    try {
      const resposta = await finalizarRelatorioDespesaViagem(salvo.id);
      const relatorioFinalizado = resposta.relatorio;
      setRelatorio(relatorioFinalizado);
      setRelatorios((atuais) =>
        atuais.map((item) =>
          item.id === salvo.id ? relatorioFinalizado : item,
        ),
      );
      const blob = await prepararPdf(relatorioFinalizado);
      const pdf = await gerarPdf(relatorioFinalizado, blob);
      const relatorioComPdf = { ...relatorioFinalizado, pdf_url: pdf.pdf_url, pdf_path: pdf.pdf_path };
      setRelatorio(relatorioComPdf);
      setRelatorios((atuais) => atuais.map((item) => item.id === relatorioComPdf.id ? relatorioComPdf : item));
      const url = URL.createObjectURL(blob);
      setPdfPreview({ item: relatorioComPdf, blob, url });
      setMensagem({
        tipo: "ok",
        texto: "Relatório finalizado e PDF salvo. Você já pode baixá-lo ou enviá-lo para aprovação.",
      });
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível finalizar o relatório."),
      });
    } finally {
      setSalvando(false);
    }
  };
  const gerarPdfDoRelatorio = async () => {
    if (!relatorio) return;
    setSalvando(true);
    try {
      await gerarPdf(relatorio);
      setMensagem({ tipo: "ok", texto: "PDF gerado e salvo. Use Baixar PDF para fazer o download." });
    } catch (error) {
      setMensagem({ tipo: "erro", texto: userFacingMessage(error, "Não foi possível gerar o PDF.") });
    } finally { setSalvando(false); }
  };
  const visualizarPreviaRascunho = async () => {
    if (!relatorio || relatorio.status !== "rascunho") return;
    const salvo = await salvar(true);
    if (!salvo) return;
    setSalvando(true);
    try {
      const blob = await prepararPdf(salvo);
      const url = URL.createObjectURL(blob);
      setPdfPreview((atual) => {
        if (atual) URL.revokeObjectURL(atual.url);
        return { item: salvo, blob, url };
      });
    } catch (error) {
      setMensagem({ tipo: "erro", texto: userFacingMessage(error, "Não foi possível gerar a prévia do PDF.") });
    } finally {
      setSalvando(false);
    }
  };
  const fecharPdfPreview = () => {
    if (pdfPreview) URL.revokeObjectURL(pdfPreview.url);
    setPdfPreview(null);
  };
  const [escolhaPagador, setEscolhaPagador] = useState<{ id: string; tripulante: 1 | 2 } | null>(null);
  const escolhaPagadorAtual = escolhaPagador?.id === relatorio?.id ? escolhaPagador : null;
  const reembolsoHolding = Boolean(relatorio?.reembolso_holding || relatorio?.socio_id);
  const enviarAprovacao = async (pos: 1 | 2, reembolsoCaixaShare?: boolean) => {
    if (!relatorio || salvando) return;
    if (despesas.some(despesaImportadaShare)) reembolsoCaixaShare = true;
    if (!reembolsoHolding && relatorio.reembolso_caixa_share == null && reembolsoCaixaShare === undefined) {
      setEscolhaPagador({ id: relatorio.id, tripulante: pos });
      return;
    }
    setEscolhaPagador(null);
    setSalvando(true);
    try {
      if (!relatorio.pdf_path && !relatorio.pdf_url) await gerarPdf(relatorio);
      const resposta = await enviarRelatorioParaAprovacao(relatorio.id, pos, reembolsoCaixaShare);
      setRelatorio(resposta.relatorio);
      setRelatorios((atuais) =>
        atuais.map((item) =>
          item.id === relatorio.id ? resposta.relatorio : item,
        ),
      );
      setMensagensAprovacao((atuais) => ({ ...atuais, [pos]: resposta.mensagem }));
      setMensagem({
        tipo: "ok",
        texto: `Relatório enviado para aprovação do tripulante ${pos}.`,
      });
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível enviar para aprovação."),
      });
    } finally {
      setSalvando(false);
    }
  };
  const copiarLinkAprovacao = async (link: string) => {
    try {
      const copiado = navigator.clipboard?.writeText
        ? await navigator.clipboard.writeText(link).then(
            () => true,
            () => copyText(link),
          )
        : copyText(link);
      if (!copiado) throw new Error("copia_indisponivel");
      return true;
    } catch {
      setMensagem({
        tipo: "erro",
        texto: "Não foi possível copiar o link. Copie-o manualmente.",
      });
      return false;
    }
  };
  const copiarMensagemAprovacao = async (mensagem: string) => {
    try {
      const copiado = navigator.clipboard?.writeText
        ? await navigator.clipboard.writeText(mensagem).then(() => true, () => copyText(mensagem))
        : copyText(mensagem);
      if (!copiado) throw new Error("copia_indisponivel");
      setMensagem({ tipo: "ok", texto: "Mensagem pronta copiada para envio ao tripulante." });
    } catch {
      setMensagem({ tipo: "erro", texto: "Não foi possível copiar a mensagem." });
    }
  };
  const estadoReembolso = relatorio?.reembolso_sync_status;
  const sincronizarReembolso = async () => {
    if (!relatorio || salvando) return;
    const { id } = relatorio;
    setSalvando(true);
    try {
      const { relatorio: atualizado } = await sincronizarReembolsoRelatorio(id);
      setRelatorio((atual) => atual?.id === id ? atualizado : atual);
      setRelatorios((atuais) => atuais.map((item) => item.id === id ? atualizado : item));
      if (atualizado.reembolso_sync_status === "falhou") {
        toast.error("A aprovação foi mantida. A sincronização do reembolso falhou.");
      } else if (atualizado.reembolso_sync_status === "concluido") {
        toast.success("Reembolso sincronizado.");
      }
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível sincronizar o reembolso."));
    } finally {
      setSalvando(false);
    }
  };
  const envioDireto = relatorio?.reembolso_caixa_share === 0;
  const enviarCliente = async () => {
    if (!relatorio) return;
    try {
      const prefill = await buscarProgramacaoReembolsoRelatorio(relatorio.id);
      setRateioExclusivo(false);
      setBasesRateio({});
      setReembolsoForm({
        aberto: true,
        vencimento: prefill.data_vencimento_reembolso || new Date().toISOString().slice(0, 10),
        periodicidade: prefill.periodicidade || PERIODICIDADE_REEMBOLSO_PADRAO,
        tipoRateio: prefill.tipo_rateio || TIPO_RATEIO_REEMBOLSO_PADRAO,
        prefill,
      });
    } catch (error) {
      setMensagem({ tipo: "erro", texto: userFacingMessage(error, "Não foi possível iniciar o envio.") });
    }
  };
  const atualizarRelatorioEnvio = (item: Relatorio) => {
    setRelatorio((atual) => atual?.id === item.id ? item : atual);
    setRelatorios((atuais) => atuais.map((atual) => atual.id === item.id ? item : atual));
  };
  const confirmarReembolso = async () => {
    if (!relatorio || !reembolsoForm.vencimento || salvando) return;
    setSalvando(true);
    try {
      let prefill = reembolsoForm.prefill;
      if (!prefill?.preparado) {
        await gerarPdf(relatorio);
        const resposta = await enviarDespesaAoCliente(relatorio.id, {
          data_vencimento: reembolsoForm.vencimento,
          periodicidade: reembolsoForm.periodicidade,
          tipo_rateio: reembolsoForm.tipoRateio,
          rateio_exclusivo: rateioExclusivo,
          bases_rateio: basesRateio,
        });
        if (resposta.relatorio) atualizarRelatorioEnvio(resposta.relatorio as Relatorio);
        prefill = await buscarProgramacaoReembolsoRelatorio(relatorio.id);
      }
      setReembolsoForm((atual) => ({ ...atual, aberto: false, prefill }));
      setEmailReembolsoConcluido(false);
      setEmailReembolsoAberto(true);
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível registrar a despesa antes do envio."));
    } finally {
      setSalvando(false);
    }
  };
  const confirmarEmailRegistrado = async () => {
    if (!relatorio) return;
    setEmailReembolsoConcluido(true);
    atualizarRelatorioEnvio({ ...relatorio, status: "enviado_cliente" });
    toast.success("Relatório enviado ao cotista.");
  };
  const resumoEnvio = reembolsoForm.prefill?.resumo as {
    custoCentavos: number;
    pagoPeloCotistaCentavos: number;
    adiantadoPelaShareCentavos: number;
    favorecidos: Array<{ favorecido: string; centavos: number }>;
  } | undefined;
  const linhasResumoEnvio = resumoEnvio ? [
    `Custo total: ${moeda(resumoEnvio.custoCentavos / 100)}`,
    `Já pago pelo cotista: ${moeda(resumoEnvio.pagoPeloCotistaCentavos / 100)}`,
    ...resumoEnvio.favorecidos.map(linha => `A pagar a ${linha.favorecido}: ${moeda(linha.centavos / 100)}`),
    ...((reembolsoForm.prefill?.rateio_registrado || []) as Array<{ cotista: string; custo_centavos: number; saldo_centavos: number }>).map(linha =>
      `Rateio de ${linha.cotista}: custo de ${moeda(linha.custo_centavos / 100)}, saldo de ${moeda(linha.saldo_centavos / 100)}`),
  ] : [];
  const uploadAnexo = async (item: FileUploadItem, despesaId: string, indiceDespesa: number) => {
    if (!item.file || uploadAtivo.current) return;
    uploadAtivo.current = true;
    setAnexando(true);
    setFilaAnexos((atual) => ({
      ...atual, [despesaId]: { ...item, error: undefined, progress: undefined, status: "uploading" },
    }));
    try {
      if (!item.file.size || item.file.size > 10 * 1024 * 1024) throw new Error("Selecione um arquivo de até 10 MB.");
      const relatorioAtual = await salvar(true);
      if (!relatorioAtual) throw new Error("Confira os dados do relatório antes de tentar novamente.");
      const { anexo } = await enviarAnexoRelatorio(relatorioAtual.id, item.file, indiceDespesa, despesaId);
      const adicionarAnexo = (atual: Relatorio) => atual.id === relatorioAtual.id
        ? { ...atual, anexos: [...(atual.anexos ?? []), anexo] }
        : atual;
      setRelatorio((atual) => atual && adicionarAnexo(atual));
      setRelatorios((atuais) => atuais.map(adicionarAnexo));
      removerDaFila(despesaId);
    } catch (error) {
      setFilaAnexos((atual) => ({
        ...atual, [despesaId]: { ...item, status: "error", error: userFacingMessage(error, "Não foi possível anexar o comprovante.") },
      }));
    } finally {
      uploadAtivo.current = false;
      setAnexando(false);
    }
  };
  const removerDaFila = (despesaId: string) => {
    setFilaAnexos((atual) => {
      const proxima = { ...atual };
      delete proxima[despesaId];
      return proxima;
    });
  };
  const visualizarAnexo = async (anexo: RelatorioDespesaViagemAnexo) => {
    if (!relatorio) return;
    setCarregandoAnexo(true);
    try {
      const url = URL.createObjectURL(
        await baixarAnexoRelatorio(relatorio.id, anexo.id),
      );
      setAnexoVisualizado((atual) => {
        if (atual) URL.revokeObjectURL(atual.url);
        return { anexo, url };
      });
    } catch (error) {
      setMensagem({
        tipo: "erro",
        texto:
          userFacingMessage(error, "Não foi possível visualizar o comprovante."),
      });
    } finally {
      setCarregandoAnexo(false);
    }
  };
  const fecharVisualizacaoAnexo = () => {
    setAnexoVisualizado((atual) => {
      if (atual) URL.revokeObjectURL(atual.url);
      return null;
    });
  };
  const anexosDaDespesa = (indice: number) =>
    (relatorio?.anexos || []).filter((anexo) => anexo.indice_despesa === indice);
  const atualizarDespesa = (
    id: string,
    campo: keyof Despesa,
    valor: string | number,
  ) =>
    setDespesas((atuais) =>
      atuais.map((item) =>
        item.id === id && !despesaImportadaShare(item) ? { ...item, [campo]: valor } : item,
      ),
    );
  const aprovado = relatorio?.status === "aprovado";
  const podeVoltarParaRascunho = podeRetornarRelatorioRascunho(relatorio);
  const reabertoPorReprovacao = Boolean(relatorio && !tripulanteAssinou && !(["aprovado", "enviado_cliente"].includes(relatorio.status)) && [relatorio.status_aprovacao_tripulante, relatorio.status_aprovacao_tripulante_2].some((status) => ["reprovado", "rejeitado"].includes(String(status || "").toLowerCase())));
  const podeEnviarAprovacao = ["finalizado", "ajuste_necessario", "ajuste_concluido", ...(reabertoPorReprovacao ? [] : ["aguardando_aprovacao"])];
  const bloqueado = Boolean(relatorio && !reabertoPorReprovacao && relatorio.status !== "ajuste_necessario" && (
    !["rascunho", "finalizado"].includes(relatorio.status) ||
    ["aguardando_aprovacao", "aprovado", "enviado_cliente"].includes(relatorio.status) ||
    relatorio.enviado_para_tripulante_em || relatorio.enviado_para_tripulante_2_em ||
    relatorio.aprovado_tripulante_1_em || relatorio.aprovado_tripulante_2_em || relatorio.aprovado_tripulante_em ||
    ["aprovado", "reprovado"].includes(String(relatorio.status_aprovacao_tripulante || "").toLowerCase()) ||
    ["aprovado", "reprovado"].includes(String(relatorio.status_aprovacao_tripulante_2 || "").toLowerCase())
  ));

  if (aba === "lista")
    return (
      <>
        {mensagem && <Feedback {...mensagem} onFechar={() => setMensagem(null)} />}
        <RelatorioFolder
          carregando={carregando}
          clientes={opcoes.clientes}
          cotistas={cotistasAeronave.length ? cotistasAeronave : opcoes.cotistas || []}
          relatorios={relatorios}
          visao={visaoLista}
          onMudarVisao={setVisaoLista}
          onAbrirRelatorio={abrirRelatorio}
          onNovoRelatorio={iniciarNovo}
        />
      </>
    );

  return (
    <div className="route-enter documentos-despesas">
      <div className="documentos-despesas-cabecalho">
        <div className="flex min-w-0 items-start gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setAba("lista");
              void carregar();
            }}
            disabled={anexando}
            aria-label="Voltar para relatórios"
          >
            <ArrowLeft size={18} />
          </Button>
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-extrabold tracking-tight">
              {relatorio?.numero_relatorio || "Novo relatório de despesa"}
            </h1>
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {podeVoltarParaRascunho && (
            <Button type="button" variant="outline" onClick={() => void voltarParaRascunho()} disabled={salvando || anexando} className="gap-2">
              <ArrowLeft size={15} /> Retornar a rascunho
            </Button>
          )}
          {relatorio?.status === "rascunho" && (
            <div className="flex flex-col items-start gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => void excluirRascunho()}
                disabled={salvando || anexando}
                className="gap-2 text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:hover:text-rose-200"
              >
                <Trash2 size={15} /> Excluir rascunho
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void visualizarPreviaRascunho()}
                disabled={salvando || anexando}
                className="gap-2"
              >
                <FileText size={15} /> VER PRÉVIA
              </Button>
            </div>
          )}
        </div>
      </div>
      {mensagem && <Feedback {...mensagem} onFechar={() => setMensagem(null)} />}
      {relatorio && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/70 px-4 py-3">
          <AnimatedBadge size="sm" status={statusBadgeStatus(relatorio.status)} className={statusClass(relatorio.status)}>
            {statusLabel(relatorio.status)}
          </AnimatedBadge>
          <span className="min-w-0 text-xs text-muted-foreground">
            Última atualização: {dataBr(relatorio.atualizado_em)}
          </span>
          {relatorio.pdf_url || relatorio.pdf_path ? (
            <>
              <button
                type="button"
                onClick={() => void baixarPdf(relatorio)}
                disabled={baixandoPdf}
                className="inline-flex w-full shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:ml-auto sm:w-auto"
              >
                <DownloadStatus ativo={baixandoPdf} rotulo="Baixar PDF" />
              </button>
              <button
                type="button"
                onClick={() => void abrirPdf(relatorio.id)}
                className="inline-flex w-full shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:w-auto"
              >
                <FileText size={14} /> Visualizar PDF
              </button>
            </>
          ) : relatorio.status !== "rascunho" ? (
            <button
              type="button"
              onClick={() => void gerarPdfDoRelatorio()}
              disabled={salvando || anexando}
              className="inline-flex w-full shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:ml-auto sm:w-auto disabled:opacity-50"
            >
              <FileDown size={14} /> Gerar PDF
            </button>
          ) : null}
        </div>
      )}
      <Card className="documentos-despesas-painel">
        <CardHeader className="documentos-despesas-secao">
          <CardTitle className="text-base">Informações da viagem</CardTitle>
          <CardDescription>
            Todos os seletores de consulta usam busca para localizar rapidamente
            os cadastros.
          </CardDescription>
        </CardHeader>
        <CardContent className="documentos-despesas-conteudo grid grid-cols-1 gap-4 md:grid-cols-2 [&>*]:min-w-0">
          <Campo label="Número do relatório" required={relatorio?.status === "rascunho"}>
            {relatorio?.status === "rascunho" ? (
              <Input
                value={form.numero_relatorio}
                onChange={(e) => setCampo("numero_relatorio", e.target.value)}
                maxLength={100}
                disabled={salvando || bloqueado}
                placeholder="REL-COTISTA-001/26 MATRÍCULA"
                className="font-mono"
              />
            ) : (
              <div className="flex h-10 items-center rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 text-sm font-mono text-primary">
                {relatorio?.numero_relatorio || "Será gerado automaticamente ao criar o rascunho"}
              </div>
            )}
          </Campo>
          <Campo label="Número do voo">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SearchableCombobox
                  items={voosDisponiveis.map((item) => {
                    const trecho = item.rota_nome || (item.origem && item.destino ? `${item.origem} x ${item.destino}` : "");
                    const dataAgendada = dataAgendadaBr(item.data_agendada);
                    return { id: item.numero_voo, label: [item.numero_voo, trecho, dataAgendada].filter(Boolean).join(" ") };
                  })}
                  value={form.numero_voo}
                  selectedLabel={form.numero_voo}
                  onChange={(valor) => setCampo("numero_voo", valor)}
                  placeholder="Busque por um voo válido..."
                  searchPlaceholder="Buscar voo..."
                  disabled={bloqueado}
                />
              </div>
              {form.numero_voo && <Button type="button" variant="outline" size="icon" onClick={limparVoo} disabled={bloqueado} aria-label="Limpar voo" title="Limpar voo"><X size={15} /></Button>}
            </div>
            {form.cliente_id || form.socio_id || form.aeronave_id ? <p className="mt-1 text-xs text-muted-foreground">A lista mostra somente voos compatíveis com o cotista e a aeronave selecionados.</p> : null}
          </Campo>
          <Campo label="Cotista ou holding" required>
            <SearchableCombobox
              items={cotistas}
              value={form.socio_id ? `socio:${form.socio_id}` : form.cliente_id ? `cliente:${form.cliente_id}` : ""}
              onChange={(valor) => {
                const [tipo, id] = valor.split(":");
                const socio = tipo === "socio" ? opcoes.socios.find((item) => item.id === id) : null;
                setForm((atual) => ({
                  ...atual,
                  numero_voo: "",
                  cliente_id: socio?.holding_id || (tipo === "cliente" ? id : ""),
                  socio_id: socio ? id : "",
                }));
              }}
              placeholder="Selecione um cotista ou holding"
              searchPlaceholder="Buscar cotista..."
              disabled={bloqueado}
            />
          </Campo>
          {(form.socio_id || opcoes.clientes.some((cliente) => cliente.id === form.cliente_id && Number(cliente.holding) === 1)) && (
            <p className="despesa-rateio-aviso md:col-span-2">
              O reembolso das despesas adiantadas pelos tripulantes será pago pelo Caixa Holding.
            </p>
          )}
          <Campo label="Aeronave" required>
            <SearchableCombobox
              items={opcoes.aeronaves.map((item) => ({
                id: item.id,
                label: `${item.matricula_registro} · ${item.fabricante} ${item.modelo}`,
              }))}
              value={form.aeronave_id}
              onChange={(valor) => setCampo("aeronave_id", valor)}
              placeholder="Selecione a aeronave..."
              searchPlaceholder="Buscar matrícula ou modelo..."
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Trecho / rota" required>
            <Input
              value={form.rota}
              onChange={(e) => setCampo("rota", e.target.value)}
              placeholder="Ex.: SBPF — SBGR — SBPF"
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Tripulante 1" required>
            <SearchableCombobox
              items={tripulantes}
              value={form.tripulacao_id}
              onChange={(valor, label) => {
                setCampo("tripulacao_id", valor);
                setCampo("nome_tripulante", label.split(" · ")[0]);
              }}
              placeholder="Selecione o comandante..."
              searchPlaceholder="Buscar tripulante..."
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Tripulante 2">
            <SearchableCombobox
              items={tripulantes.filter(
                (item) => item.id !== form.tripulacao_id,
              )}
              value={form.tripulante_id_2}
              onChange={(valor, label) => {
                setCampo("tripulante_id_2", valor);
                setCampo("nome_tripulante_2", label.split(" · ")[0]);
              }}
              placeholder="Adicionar segundo tripulante..."
              searchPlaceholder="Buscar tripulante..."
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Data início" required>
            <Input
              type="date"
              value={form.data_inicio}
              onChange={(e) => setCampo("data_inicio", e.target.value)}
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Data fim" required>
            <Input
              type="date"
              value={form.data_fim}
              onChange={(e) => setCampo("data_fim", e.target.value)}
              disabled={bloqueado}
            />
          </Campo>
          <Campo label="Quantidade de dias">
            <Input
              type="number"
              min={1}
              value={quantidadeDiasCalculada}
              readOnly
              disabled={bloqueado}
            />
          </Campo>
          <div className="min-w-0 md:col-span-2">
            <Campo label="Observações">
              <Textarea
                value={form.observacoes}
                onChange={(e) => setCampo("observacoes", e.target.value)}
                placeholder="Informações complementares da viagem..."
                disabled={bloqueado}
              />
            </Campo>
          </div>
        </CardContent>
      </Card>
      <Card className="documentos-despesas-painel">
        <CardHeader className="documentos-despesas-secao flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base">Despesas lançadas</CardTitle>
            <CardDescription>
              Registre cada comprovante separadamente. O campo “Pago por” define
              o fluxo financeiro na finalização.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDespesas((atuais) => [
              ...atuais,
              novaDespesa(dataProximaDespesa(atuais, form.data_inicio, form.data_fim) || form.data_inicio),
            ])}
            disabled={bloqueado}
            className="w-full shrink-0 gap-1.5 sm:w-auto"
          >
            <Plus size={14} /> Adicionar despesa
          </Button>
        </CardHeader>
        <CardContent className="documentos-despesas-conteudo flex flex-col gap-3">
          {!bloqueado && form.numero_voo && (!relatorio || ["rascunho", "ajuste_necessario"].includes(relatorio.status)) && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm"><span>{carregandoShare ? "Buscando despesas Share do voo…" : erroShare ? "Não foi possível consultar as despesas Share." : `${despesas.filter(despesaImportadaShare).length} despesa(s) Share importada(s)${pendentesShare ? ` · ${pendentesShare} aguardando baixa` : ""}`}</span><Button type="button" variant="outline" size="sm" disabled={carregandoShare || salvando || anexando} onClick={() => setRevisaoShare(v => v + 1)}>Atualizar despesas Share</Button></div>}
          {despesas
  .map((despesa, index) => ({ despesa, index }))
  .reverse()
  .map(({ despesa, index }) => {
    const primeira = index === despesas.length - 1;
    const somenteLeitura = bloqueado || despesaImportadaShare(despesa);
    return (
      <div
        key={despesa.id}
        className="grid grid-cols-1 gap-3 rounded-xl border border-border/70 bg-background/30 p-3 md:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0"
      >
        {despesaImportadaShare(despesa) && (
          <p className="col-span-full text-xs font-semibold text-primary">
            Importada do envio de pagamento · Share Brasil
          </p>
        )}

        <Campo label={primeira ? "Categoria *" : undefined}>
          <SearchableCombobox
            items={categorias.map((item) => ({ id: item, label: item }))}
            value={despesa.categoria}
            onChange={(valor) => atualizarDespesa(despesa.id, "categoria", valor)}
            placeholder="Selecione"
            searchPlaceholder="Buscar categoria..."
            disabled={somenteLeitura}
          />
        </Campo>

        <Campo label={primeira ? "Data da Despesa" : undefined}>
          <Input
            type="date"
            value={despesa.data}
            onChange={(e) => atualizarDespesa(despesa.id, "data", e.target.value)}
            disabled={somenteLeitura}
          />
        </Campo>

        <Campo label={primeira ? "Valor (R$) *" : undefined}>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={despesa.valor}
            onChange={(e) => atualizarDespesa(despesa.id, "valor", Number(e.target.value))}
            disabled={somenteLeitura}
          />
        </Campo>

        <Campo label={primeira ? "Pago Por *" : undefined}>
          <select
            value={despesa.pago_por}
            onChange={(e) => atualizarDespesa(despesa.id, "pago_por", e.target.value)}
            disabled={somenteLeitura}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="tripulante_1">{pagoPorLabel("tripulante_1")}</option>
            <option value="tripulante_2">{pagoPorLabel("tripulante_2")}</option>
            <option value="cliente">{pagoPorLabel("cliente")}</option>
            <option value="sharebrasil">{pagoPorLabel("sharebrasil")}</option>
          </select>
        </Campo>

        <div className="md:col-span-1 xl:col-span-2">
          <Campo label={primeira ? "Descrição" : undefined}>
            <Input
              value={despesa.descricao}
              onChange={(e) => atualizarDespesa(despesa.id, "descricao", e.target.value)}
              placeholder="Ex.: refeição da tripulação"
              disabled={somenteLeitura}
            />
          </Campo>
        </div>

        <div className="md:col-span-2 xl:col-span-2">
          <Campo label={primeira ? "Comprovante" : undefined}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                {anexosDaDespesa(index).map((anexo) => (
                  <div
                    key={anexo.id}
                    className="flex min-w-0 items-center gap-2 rounded-lg border border-border/70 bg-background/35 px-3 py-2"
                  >
                    <FileText size={15} className="shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate text-xs" title={anexo.nome_arquivo}>
                      {anexo.nome_arquivo}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0"
                      onClick={() => void visualizarAnexo(anexo)}
                      disabled={carregandoAnexo}
                    >
                      {carregandoAnexo ? "Carregando…" : "Visualizar"}
                    </Button>
                  </div>
                ))}
                {!bloqueado && (
                  <FileUpload
                    value={filaAnexos[despesa.id] ? [filaAnexos[despesa.id]] : []}
                    multiple={false}
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    disabled={anexando || salvando}
                    title={anexosDaDespesa(index).length ? "Adicionar comprovante" : "Anexar comprovante"}
                    description="Imagem ou PDF de até 10 MB"
                    browseLabel="Escolher"
                    labels={rotulosUploadPtBr}
                    onFilesAdded={([item]) => { if (item) void uploadAnexo(item, despesa.id, index); }}
                    onRetry={(item) => void uploadAnexo(item, despesa.id, index)}
                    onRemove={() => removerDaFila(despesa.id)}
                  />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remover despesa"
                className="shrink-0"
                onClick={() =>
                  setDespesas((atuais) =>
                    atuais.length > 1 ? atuais.filter((item) => item.id !== despesa.id) : atuais,
                  )
                }
                disabled={bloqueado || anexando || salvando}
              >
                <Trash2 size={16} className="text-rose-700 dark:text-rose-300" />
              </Button>
            </div>
          </Campo>
        </div>
      </div>
    );
  })}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>
                Trip. 1: <strong>{moeda(totaisPorPagador.tripulante_1)}</strong>
              </span>
              <span>
                Trip. 2: <strong>{moeda(totaisPorPagador.tripulante_2)}</strong>
              </span>
              <span>
                Cliente: <strong>{moeda(totaisPorPagador.cliente)}</strong>
              </span>
              <span>
                ShareBrasil:{" "}
                <strong>{moeda(totaisPorPagador.sharebrasil)}</strong>
              </span>
            </div>
            <div className="w-full text-left sm:w-auto sm:text-right">
              <span className="block text-sm font-semibold text-muted-foreground">
                Total do relatório
              </span>
              <span className="text-xl font-extrabold text-primary">
                {moeda(total)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => void salvar()}
              disabled={salvando || bloqueado}
              className="gap-2"
            >
              <Save size={15} /> {relatorio?.status === "ajuste_necessario" || reabertoPorReprovacao ? "Salvar ajustes" : "Salvar rascunho"}
            </Button>
            {relatorio && (
              <Button
                type="button"
                onClick={() => void finalizar()}
                disabled={salvando || bloqueado || !(["rascunho", "ajuste_necessario"].includes(relatorio.status) || reabertoPorReprovacao)}
                className="gap-2"
              >
                <CheckCircle2 size={15} /> Finalizar relatório
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      <Card className="documentos-despesas-painel">
          <CardHeader className="documentos-despesas-secao">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users size={16} /> Aprovação da tripulação
            </CardTitle>
            <CardDescription>
              Se houver dois tripulantes, cada envio gera uma aprovação
              independente.
            </CardDescription>
          </CardHeader>
          <CardContent className="documentos-despesas-conteudo space-y-3">
            {estadoReembolso && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span role="status">
                  {estadoReembolso === "concluido" ? "Reembolso sincronizado" :
                    estadoReembolso === "processando" ? "Reembolso em processamento" :
                    estadoReembolso === "falhou" ? "Falha na sincronização do reembolso" : "Reembolso pendente de sincronização"}
                </span>
                {relatorio?.status === "aprovado" && estadoReembolso !== "concluido" && (
                  <Button type="button" variant="outline" size="sm" disabled={salvando} onClick={() => void sincronizarReembolso()}>
                    {estadoReembolso === "processando" ? "Verificar sincronização" : "Sincronizar reembolso"}
                  </Button>
                )}
              </div>
            )}
            <AprovacaoLinha
              pos={1}
              nome={relatorio?.nome_tripulante || form.nome_tripulante}
              status={relatorio?.status_aprovacao_tripulante}
              enviado={relatorio?.enviado_para_tripulante_em}
              aprovadoEm={relatorio?.aprovado_tripulante_1_em || relatorio?.aprovado_tripulante_em}
              onEnviar={() => void enviarAprovacao(1)}
              link={linkAprovacaoRelatorio(relatorio, 1)}
              onCopiar={copiarLinkAprovacao}
              mensagem={mensagensAprovacao[1]}
              onCopiarMensagem={copiarMensagemAprovacao}
              disabled={
                !relatorio ||
                !podeEnviarAprovacao.includes(relatorio.status) ||
                salvando ||
                aprovado
              }
            />
            <AprovacaoLinha
              pos={2}
              nome={relatorio?.nome_tripulante_2 || form.nome_tripulante_2}
              status={relatorio?.status_aprovacao_tripulante_2}
              enviado={relatorio?.enviado_para_tripulante_2_em}
              aprovadoEm={relatorio?.aprovado_tripulante_2_em}
              naoAplicavel={Boolean(relatorio?.tripulante_id_2 && totaisPorPagador.tripulante_2 <= 0)}
              onEnviar={() => void enviarAprovacao(2)}
              link={linkAprovacaoRelatorio(relatorio, 2)}
              onCopiar={copiarLinkAprovacao}
              mensagem={mensagensAprovacao[2]}
              onCopiarMensagem={copiarMensagemAprovacao}
              disabled={
                !relatorio?.tripulante_id_2 ||
                !podeEnviarAprovacao.includes(relatorio.status) ||
                salvando ||
                aprovado
              }
            />
            {(relatorio?.motivo_reprovacao_tripulante_1 ||
              relatorio?.motivo_reprovacao_tripulante_2 ||
              relatorio?.observacoes_aprovacao_tripulante ||
              relatorio?.observacoes_aprovacao_tripulante_2 ||
              relatorio?.anexos_rejeicao) && (
              <div className="rounded-lg border border-rose-400/25 bg-rose-400/5 p-3 text-xs">
                <button type="button" onClick={() => setAjustesAbertos((aberto) => !aberto)} className="flex w-full items-center justify-between gap-3 text-left font-bold text-rose-700 dark:text-rose-300">
                  <span>Ajustes solicitados pela tripulação</span>
                  {ajustesAbertos ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {ajustesAbertos && <div>
                {(relatorio.motivo_reprovacao_tripulante_1 || relatorio.observacoes_aprovacao_tripulante) && (
                  <p className="mt-2 text-muted-foreground">
                    <strong>Tripulante 1:</strong>{" "}
                    {relatorio.motivo_reprovacao_tripulante_1 || relatorio.observacoes_aprovacao_tripulante}
                  </p>
                )}
                {(relatorio.motivo_reprovacao_tripulante_2 || relatorio.observacoes_aprovacao_tripulante_2) && (
                  <p className="mt-2 text-muted-foreground">
                    <strong>Tripulante 2:</strong>{" "}
                    {relatorio.motivo_reprovacao_tripulante_2 || relatorio.observacoes_aprovacao_tripulante_2}
                  </p>
                )}
                {(() => {
                  let anexos: Array<{ id: string; nome_arquivo?: string }> = [];
                  try { const parsed = typeof relatorio.anexos_rejeicao === "string" ? JSON.parse(relatorio.anexos_rejeicao) : relatorio.anexos_rejeicao; if (Array.isArray(parsed)) anexos = parsed; } catch { /* campo legado ou inválido */ }
                  return anexos.map((anexo) => <ImagemAnexoRejeicao key={anexo.id} relatorioId={relatorio.id} anexo={anexo} />);
                })()}
                </div>}
              </div>
            )}
            <Textarea
              value={comentarioTripulacao}
              onChange={(e) => setComentarioTripulacao(e.target.value)}
              placeholder="Observações internas sobre a conferência..."
              disabled={bloqueado}
            />
            {aprovado && reembolsoHolding && <p className="text-sm text-muted-foreground">Os reembolsos aos tripulantes são pagos no Caixa Holding.</p>}
            {aprovado && !reembolsoHolding && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={salvando || relatorio.status === "enviado_cliente"}
                  onClick={() => void enviarCliente()}
                  className="gap-2"
                >
                  <Send size={15} /> {envioDireto
                    ? (relatorio.status === "enviado_cliente" ? "Despesa enviada ao cotista" : "Enviar despesa ao cotista")
                    : (relatorio.status === "enviado_cliente" ? "Reembolso enviado ao cliente" : "Programar para pagamento")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
        <Dialog open={Boolean(escolhaPagadorAtual)} onOpenChange={(aberto) => !aberto && setEscolhaPagador(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Quem vai reembolsar a tripulação?</DialogTitle>
              <DialogDescription>Escolha o pagador antes de enviar o relatório para aprovação.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Button type="button" variant="outline" onClick={() => escolhaPagadorAtual && void enviarAprovacao(escolhaPagadorAtual.tripulante, false)}>
                Cotista paga direto ao tripulante
              </Button>
              <Button type="button" variant="outline" onClick={() => escolhaPagadorAtual && void enviarAprovacao(escolhaPagadorAtual.tripulante, true)}>
                Share paga o tripulante
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        {anexoVisualizado && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Visualização de ${anexoVisualizado.anexo.nome_arquivo}`}
            onClick={fecharVisualizacaoAnexo}
          >
            <div
              className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <p className="min-w-0 truncate text-sm font-semibold">
                  {anexoVisualizado.anexo.nome_arquivo}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Fechar visualização"
                  onClick={fecharVisualizacaoAnexo}
                >
                  <X size={18} />
                </Button>
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-black/20 p-3 sm:p-4">
                {anexoVisualizado.anexo.tipo_arquivo?.startsWith("image/") ? (
                  <img
                    src={anexoVisualizado.url}
                    alt={anexoVisualizado.anexo.nome_arquivo}
                    className="max-h-[72vh] max-w-full object-contain"
                  />
                ) : (
                  <iframe
                    src={anexoVisualizado.url}
                    title={anexoVisualizado.anexo.nome_arquivo}
                    className="h-[min(72dvh,720px)] min-h-[320px] w-full rounded-md bg-background"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      <Dialog open={Boolean(pdfPreview)} onOpenChange={(open) => { if (!open) fecharPdfPreview(); }}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-5xl flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Prévia do relatório em PDF</DialogTitle>
            <DialogDescription>{pdfPreview?.item.status === "rascunho" ? "Prévia do rascunho. Este PDF ainda não foi finalizado nem salvo no relatório." : "O PDF foi salvo no relatório. Você pode conferir a prévia e baixar uma cópia agora."}</DialogDescription>
          </DialogHeader>
          {pdfPreview && <iframe src={pdfPreview.url} title="Prévia do relatório" className="h-[min(70dvh,720px)] min-h-[320px] w-full min-w-0 flex-1 rounded-md border bg-white" />}
          <DialogFooter className="shrink-0">
            <Button type="button" variant="outline" onClick={fecharPdfPreview}>Fechar</Button>
            {pdfPreview && <Button type="button" onClick={() => {
              const link = document.createElement("a");
              const nomeSeguro = String(pdfPreview.item.numero_relatorio || pdfPreview.item.id).replace(/[^a-zA-Z0-9._-]+/g, "_");
              link.href = pdfPreview.url;
              link.download = `relatorio-${nomeSeguro}.pdf`;
              document.body.appendChild(link);
              link.click();
              link.remove();
            }}><FileDown size={15} /> Baixar PDF</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={reembolsoForm.aberto} onOpenChange={(open) => setReembolsoForm((atual) => ({ ...atual, aberto: open }))}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{envioDireto ? "Enviar despesa ao cotista" : "Programar reembolso ao cotista"}</DialogTitle>
            <DialogDescription>Confira os dados antes de enviar a despesa e gerar os lançamentos financeiros.</DialogDescription>
          </DialogHeader>
          {reembolsoForm.prefill && <div className="space-y-4">
            <div className="break-words rounded-md border bg-muted/30 p-3 text-sm">
              <p className="font-semibold">{reembolsoForm.prefill.descricao}</p>
              {linhasResumoEnvio.map(linha => <p key={linha}>{linha}</p>)}
            </div>
            {reembolsoForm.prefill.preparado ? <p className="text-sm">Lançamento confirmado. Retome o envio por e-mail.</p> : <>
              <div><Label htmlFor="reembolso-vencimento">Vencimento</Label><Input id="reembolso-vencimento" type="date" value={reembolsoForm.vencimento} onChange={(e) => setReembolsoForm((atual) => ({ ...atual, vencimento: e.target.value }))} /></div>
              <div><Label htmlFor="reembolso-periodicidade">Periodicidade</Label><select id="reembolso-periodicidade" className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={reembolsoForm.periodicidade} onChange={(e) => setReembolsoForm((atual) => ({ ...atual, periodicidade: e.target.value as Periodicidade }))}>{opcoesPeriodicidade.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></div>
              {envioDireto && <>
                <div>
                  <Label htmlFor="reembolso-rateio">Tipo de rateio</Label>
                  <select id="reembolso-rateio" className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={reembolsoForm.tipoRateio} onChange={(e) => {
                    setRateioExclusivo(false);
                    setBasesRateio({});
                    setReembolsoForm((atual) => ({ ...atual, tipoRateio: e.target.value }));
                  }}>{["FIXO", "VARIAVEL POR VOO", "VARIAVEL POR HORA", "VARIAVEL POR USO", "EXTRA"].map((item) => <option key={item}>{item}</option>)}</select>
                </div>
                {reembolsoForm.tipoRateio !== "FIXO" && <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={rateioExclusivo} onChange={(e) => setRateioExclusivo(e.target.checked)} />
                  Despesa exclusiva do cotista do relatório
                </label>}
                {!rateioExclusivo && reembolsoForm.tipoRateio !== "FIXO" && <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">{reembolsoForm.tipoRateio === "EXTRA" ? "Percentual acordado (%)" : reembolsoForm.tipoRateio === "VARIAVEL POR USO" ? "Percentual de uso (%)" : reembolsoForm.tipoRateio === "VARIAVEL POR HORA" ? "Horas registradas por cotista" : "Voos registrados por cotista"}</legend>
                  {(reembolsoForm.prefill.cotistas_rateio as Array<{ id: string; nome: string }> | undefined)?.map(cotista => <label key={cotista.id} className="flex items-center justify-between gap-3 text-sm">
                    {cotista.nome}<Input className="w-24" type="number" min={0} step={reembolsoForm.tipoRateio === "VARIAVEL POR VOO" ? 1 : "any"} max={reembolsoForm.tipoRateio === "VARIAVEL POR USO" || reembolsoForm.tipoRateio === "EXTRA" ? 100 : undefined} value={basesRateio[cotista.id] ?? ""} onChange={(event) => setBasesRateio(atual => ({ ...atual, [cotista.id]: Number(event.target.value) }))} />
                  </label>)}
                </fieldset>}
              </>}
            </>}
          </div>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setReembolsoForm((atual) => ({ ...atual, aberto: false }))}>Cancelar</Button><Button type="button" onClick={() => void confirmarReembolso()} disabled={salvando || !reembolsoForm.vencimento}><Send size={15} /> Enviar por e-mail</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      {reembolsoForm.prefill && relatorio && <EnviarEmailClienteDialog
        open={emailReembolsoAberto}
        onOpenChange={(open) => {
          setEmailReembolsoAberto(open);
          if (!open && !emailReembolsoConcluido && !salvando) setReembolsoForm((atual) => ({ ...atual, aberto: true }));
        }}
        onSent={() => void confirmarEmailRegistrado()}
        referencias={[`envio_relatorio_viagem:${relatorio.id}`]}
        envioExtra={{ idempotency_key: `relatorio-viagem:${relatorio.id}` }}
        assuntoSugerido={`Relatório de despesa de viagem ${relatorio.numero_relatorio}`}
        mensagemSugerida={["Prezados,", "", `Segue o relatório de despesa de viagem ${relatorio.numero_relatorio}.`, "", ...linhasResumoEnvio, `Vencimento: ${dataBr(reembolsoForm.vencimento)}`].join("\n")}
        anexos={[{ id: `relatorio_pdf:${relatorio.id}`, url: reembolsoForm.prefill.pdf_url, label: `Relatório ${relatorio.numero_relatorio}.pdf`, filename: `relatorio-${relatorio.numero_relatorio}.pdf` }]}
      />}
    </div>
  );
}

type BibliotecaRelatoriosProps = {
  carregando: boolean;
  clientes: OpcoesRelatorioViagem["clientes"];
  clienteAberto: string | null;
  onAbrirCliente: (id: string) => void;
  onAbrirRelatorio: (relatorio: Relatorio) => void;
  onNovoRelatorio: () => void;
  onVoltarPastas: () => void;
  relatorios: Relatorio[];
  visao: "finalizados" | "rascunhos";
  onMudarVisao: (visao: "finalizados" | "rascunhos") => void;
};

function BibliotecaRelatorios({
  carregando,
  clientes,
  clienteAberto,
  onAbrirCliente,
  onAbrirRelatorio,
  onNovoRelatorio,
  onVoltarPastas,
  relatorios,
  visao,
  onMudarVisao,
}: BibliotecaRelatoriosProps) {
  const relatoriosFinalizados = relatorios.filter(
    // "finalizado" é somente o estado local antes do envio ao tripulante.
    // O relatório só entra na biblioteca depois que a aprovação foi
    // enviada, quando passa para aguardando_aprovacao (ou para um estado
    // posterior do fluxo).
    (item) => item.status !== "rascunho" && item.status !== "finalizado",
  );
  const rascunhos = relatorios.filter((item) => item.status === "rascunho");
  const pastas = useMemo(() => {
    const pastaPorCliente = new Map(
      clientes.map((cliente) => [
        cliente.id,
        {
          id: cliente.id,
          nome: cliente.razao_social || "Cliente sem razão social",
          codigo: cliente.codigo_cliente || "",
          relatorios: [] as Relatorio[],
        },
      ]),
    );
    relatoriosFinalizados.forEach((item) => {
      const id = item.cliente_id || "sem-cliente";
      const pasta = pastaPorCliente.get(id) || {
        id,
        nome:
          item.cliente_nome || item.socio_nome || "Cliente não identificado",
        codigo: "",
        relatorios: [] as Relatorio[],
      };
      pasta.relatorios.push(item);
      pastaPorCliente.set(id, pasta);
    });
    return Array.from(pastaPorCliente.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR"),
    );
  }, [clientes, relatoriosFinalizados]);
  const pastaAtual = pastas.find((pasta) => pasta.id === clienteAberto);

  return (
    <section className="route-enter space-y-6">
      <div className="flex flex-col gap-5 border-b border-border pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-primary">
            Financeiro · Despesas
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Relatório de despesa de viagem
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize os relatórios por cliente e acompanhe os lançamentos em
            elaboração.
          </p>
        </div>
        <Button
          type="button"
          onClick={onNovoRelatorio}
          className="gap-2 self-start lg:self-auto"
        >
          <Plus size={16} /> Criar novo
        </Button>
      </div>

      <div
        className="flex items-center gap-1 border-b border-border"
        role="tablist"
        aria-label="Relatórios de viagem"
      >
        <button
          type="button"
          role="tab"
          aria-selected={visao === "finalizados"}
          onClick={() => onMudarVisao("finalizados")}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${visao === "finalizados" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <Folder size={15} /> Relatórios finalizados{" "}
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {relatoriosFinalizados.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={visao === "rascunhos"}
          onClick={() => onMudarVisao("rascunhos")}
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${visao === "rascunhos" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <FileText size={15} /> Rascunhos{" "}
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {rascunhos.length}
          </span>
        </button>
      </div>

      {carregando ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="skeleton h-36 rounded-2xl" />
          ))}
        </div>
      ) : visao === "rascunhos" ? (
        <ListaRelatorios
          relatorios={rascunhos}
          vazio="Não há rascunhos no momento."
          onAbrir={onAbrirRelatorio}
        />
      ) : clienteAberto && pastaAtual ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={onVoltarPastas}
              aria-label="Voltar para as pastas"
            >
              <ArrowLeft size={17} />
            </Button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-primary">
                Pasta de cliente
              </p>
              <h2 className="text-lg font-bold">{pastaAtual.nome}</h2>
            </div>
          </div>
          <ListaRelatoriosPorAeronave
            relatorios={pastaAtual.relatorios}
            vazio="Esta pasta ainda não possui relatórios finalizados."
            onAbrir={onAbrirRelatorio}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold">Pastas de clientes</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Selecione uma pasta para ver os relatórios finalizados daquele
              cliente.
            </p>
          </div>
          {pastas.length === 0 ? (
            <EstadoVazioPastas />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {pastas.map((pasta) => (
                <button
                  key={pasta.id}
                  type="button"
                  onClick={() => onAbrirCliente(pasta.id)}
                  className="group relative min-h-36 overflow-hidden rounded-2xl border border-border bg-card/70 p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-lg hover:shadow-primary/5"
                >
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                  <div className="relative flex h-full flex-col justify-between">
                    <div className="relative w-fit">
                      <Folder
                        className="fill-primary/20 text-primary"
                        size={52}
                        strokeWidth={1.6}
                      />
                      <Plane
                        className="absolute bottom-2 left-4 text-primary"
                        size={15}
                        strokeWidth={2}
                      />
                    </div>
                    <div>
                      <p className="truncate text-xs font-bold uppercase tracking-wide">
                        {pasta.nome}
                      </p>
                      {pasta.codigo && (
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          Cliente {pasta.codigo}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-muted-foreground">
                        {pasta.relatorios.length}{" "}
                        {pasta.relatorios.length === 1
                          ? "relatório finalizado"
                          : "relatórios finalizados"}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ListaRelatorios({
  relatorios,
  vazio,
  onAbrir,
}: {
  relatorios: Relatorio[];
  vazio: string;
  onAbrir: (relatorio: Relatorio) => void;
}) {
  if (relatorios.length === 0)
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
        <FilePlus2 className="mx-auto text-muted-foreground" size={28} />
        <p className="mt-3 text-sm font-semibold">{vazio}</p>
      </div>
    );
  return (
    <div className="space-y-2">
      {relatorios.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onAbrir(item)}
          className="flex w-full flex-col gap-3 rounded-xl border border-border bg-card/70 px-4 py-4 text-left transition-colors hover:border-primary/45 hover:bg-card sm:flex-row sm:items-center"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FileText size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-sm font-bold">
                {item.numero_relatorio || "Sem número"}
              </p>
              <AnimatedBadge size="sm" status={statusBadgeStatus(item.status)} className={statusClass(item.status)}>
                {statusLabel(item.status)}
              </AnimatedBadge>
            </div>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {[
                item.numero_voo && `Voo ${item.numero_voo}`,
                item.rota,
                `${dataBr(item.data_inicio)} a ${dataBr(item.data_fim)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-sm font-bold text-primary">
            {moeda(
              Number(item.total_valor) ||
                item.despesas.reduce(
                  (total, despesa) => total + (Number(despesa.valor) || 0),
                  0,
                ),
            )}
          </div>
        </button>
      ))}
    </div>
  );
}

function ListaRelatoriosPorAeronave({
  relatorios,
  vazio,
  onAbrir,
}: {
  relatorios: Relatorio[];
  vazio: string;
  onAbrir: (relatorio: Relatorio) => void;
}) {
  const [aeronaveAberta, setAeronaveAberta] = useState<string | null>(null);
  if (relatorios.length === 0)
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
        <FilePlus2 className="mx-auto text-muted-foreground" size={28} />
        <p className="mt-3 text-sm font-semibold">{vazio}</p>
      </div>
    );
  const porAeronave = new Map<string, Relatorio[]>();
  relatorios.forEach((relatorio) => {
    const chave =
      relatorio.aeronave_id ||
      relatorio.aeronave_matricula ||
      relatorio.matricula_aeronave ||
      "sem-aeronave";
    porAeronave.set(chave, [...(porAeronave.get(chave) || []), relatorio]);
  });
  if (aeronaveAberta) {
    const itens = porAeronave.get(aeronaveAberta) || [];
    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setAeronaveAberta(null)}
          className="gap-2 px-0 text-xs"
        >
          <ArrowLeft size={15} /> Voltar para aeronaves
        </Button>
        <ListaRelatorios relatorios={itens} vazio={vazio} onAbrir={onAbrir} />
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Array.from(porAeronave.entries()).map(([chave, itens]) => (
        <button
          key={chave}
          type="button"
          onClick={() => setAeronaveAberta(chave)}
          className="group flex min-h-24 items-center gap-4 rounded-xl border border-border bg-card/70 px-4 py-4 text-left transition-colors hover:border-primary/45 hover:bg-card"
        >
          <Folder
            className="shrink-0 fill-primary/20 text-primary"
            size={42}
            strokeWidth={1.6}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {itens[0].aeronave_matricula ||
                itens[0].matricula_aeronave ||
                "Aeronave não identificada"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {itens.length} {itens.length === 1 ? "relatório" : "relatórios"}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}

function EstadoVazioPastas() {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
      <FolderOpen className="mx-auto text-muted-foreground" size={30} />
      <p className="mt-3 text-sm font-semibold">Nenhum cliente cadastrado</p>
      <p className="mt-1 text-xs text-muted-foreground">
        As pastas aparecem automaticamente quando houver clientes disponíveis.
      </p>
    </div>
  );
}

function Campo({
  label,
  required,
  children,
}: {
  label?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <Label className="text-xs font-semibold text-muted-foreground">
          {label}
          {required && <span className="ml-1 text-rose-700 dark:text-rose-300">*</span>}
        </Label>
      )}
      {children}
    </div>
  );
}
function Feedback({ tipo, texto, onFechar }: { tipo: "ok" | "erro"; texto: string; onFechar: () => void }) {
  if (tipo === "erro") {
    return (
      <Dialog open onOpenChange={(open) => { if (!open) onFechar(); }}>
        <DialogContent className="max-w-md border-rose-400/40">
          <DialogHeader>
            <DialogTitle className="flex items-start gap-2 pr-6 text-rose-700 dark:text-rose-200">
              <CircleAlert className="mt-0.5 shrink-0" size={18} />
              <span>{mensagemErroRelatorio(texto)}</span>
            </DialogTitle>
            <DialogDescription>Revise o campo ou a informação indicada e tente novamente.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={onFechar}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <div
      className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-200"
    >
      <CheckCircle2 size={15} />
      {texto}
    </div>
  );
}
function AprovacaoLinha({
  pos,
  nome,
  status,
  enviado,
  aprovadoEm,
  naoAplicavel = false,
  link,
  onEnviar,
  onCopiar,
  mensagem,
  onCopiarMensagem,
  disabled,
}: {
  pos: 1 | 2;
  nome?: string | null;
  status?: string | null;
  enviado?: string | null;
  aprovadoEm?: string | null;
  naoAplicavel?: boolean;
  link?: string;
  onEnviar: () => void;
  onCopiar: (link: string) => Promise<boolean>;
  mensagem?: string;
  onCopiarMensagem: (mensagem: string) => void;
  disabled: boolean;
}) {
  const [linkCopiado, setLinkCopiado] = useState(false);
  useEffect(() => {
    if (!linkCopiado) return;
    const timeout = window.setTimeout(() => setLinkCopiado(false), 2200);
    return () => window.clearTimeout(timeout);
  }, [linkCopiado]);
  const copiarLink = async () => {
    if (link && await onCopiar(link)) setLinkCopiado(true);
  };
  // Relatórios aprovados antes da correção do backend podem vir com o status
  // do tripulante vazio, mas com a data de aprovação preenchida.
  const aprovado = status === "aprovado" || Boolean(aprovadoEm && !["reprovado", "rejeitado"].includes(String(status || "").toLowerCase()));
  const reprovado = status === "reprovado";
  const relatorioAjustado = status === "ajuste_concluido";
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-background/30 p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold">Tripulante {pos}</p>
        <p className="truncate text-xs text-muted-foreground">
          {nome || "Não informado"}
        </p>
        {enviado && (
          <p className="mt-1 text-[10px] text-muted-foreground">
            Enviado em {dataHoraBr(enviado)}
          </p>
        )}
        {aprovado && aprovadoEm && (
          <p className="mt-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
            Aprovado pelo tripulante em {dataHoraBr(aprovadoEm)}
          </p>
        )}
      </div>
      <AnimatedBadge
        size="sm"
        status={aprovado ? "success" : reprovado ? "danger" : "neutral"}
        className={
          aprovado
            ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
            : reprovado
              ? "border-rose-400/30 bg-rose-400/10 text-rose-700 dark:text-rose-300"
              : "border-border bg-secondary/50 text-muted-foreground"
        }
      >
        {naoAplicavel
          ? "Sem despesa"
          : aprovado
            ? "Conferido como correto"
          : reprovado
            ? "Não aprovado"
            : "Pendente"}
      </AnimatedBadge>
      {!naoAplicavel && <span className="relative inline-flex w-full sm:w-auto">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => enviado && link ? void copiarLink() : onEnviar()}
          disabled={disabled}
          className="w-full justify-center gap-1.5 whitespace-normal text-center transition-colors active:scale-95 sm:w-auto sm:whitespace-nowrap"
        >
          {enviado && link
            ? <><Copy size={14} /> COPIAR LINK</>
            : <><Send size={13} /> {relatorioAjustado ? "ENVIAR RELATORIO AJUSTADO" : "Enviar para aprovação tripulação"}</>}
        </Button>
        {linkCopiado && <span role="status" className="absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 shadow-md">Link copiado</span>}
      </span>}
      {mensagem && (
        <div className="w-full rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs sm:basis-full">
          <p className="font-semibold text-primary">Mensagem automática para envio</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{mensagem}</p>
          <Button type="button" size="sm" variant="ghost" onClick={() => onCopiarMensagem(mensagem)} className="mt-1 h-8 gap-1 px-2 text-xs">
            <Copy size={13} /> Copiar mensagem
          </Button>
        </div>
      )}
    </div>
  );
}
