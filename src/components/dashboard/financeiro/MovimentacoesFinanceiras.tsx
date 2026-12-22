import { TransientNotice } from "@/components/ui/transient-notice";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  LoaderCircle,
  MailCheck,
  MailX,
  Plane,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  EstadoVazio,
  EtiquetaStatus,
  formatarMoeda,
} from "@/components/dashboard/ComponentesDashboard";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Folder } from "@/components/ui/Folder";
import { TabelaAbastecimentosPendentes } from "@/components/dashboard/financeiro/TabelaAbastecimentosPendentes";
import { classificarPastaFinanceira, deduplicarPastasMovimentacoes } from "@/lib/pastas-movimentacoes-financeiras";
import { anexosFinanceiros, type AnexoFinanceiro } from "@/lib/documentos-financeiros";
import { carregarDocumentoFinanceiro } from "@/lib/financeiro-share-api";
import { userFacingMessage } from "@/lib/errors";
import "@/styles/movimentacoes-financeiras.css";

import {
  buscarMovimentacoesFinanceiras,
  type AbastecimentoPendenteFinanceiro,
  type PastaMovimentacoesFinanceiras,
} from "@/lib/colaborador-api";
import ControleAbastecimento from "@/pages/ControleAbastecimento";

/* ===== TOKENS DA REFERÊNCIA (claro com bordas marcadas + relevo do gestor) ===== */
const painelGestor =
  "painel-gestor-referencia rounded-[var(--app-card-radius)] border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))] shadow-[var(--gestor-painel-relevo)]";
const badgeContagem =
  "cotista-badge-count rounded-full border border-[var(--app-info-line)] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums";

/* =========================================================
   TIPOS
========================================================= */

type Pasta = PastaMovimentacoesFinanceiras;
type Aeronave = Pasta["aeronaves"][number];
type Voo = Aeronave["voos"][number];
type Despesa = Voo["despesas"][number];

type DespesaExpandida = Despesa & {
  fornecedor?: string | null;
  fornecedor_nome?: string | null;

  status_email?: string | null;
  email_status?: string | null;
  email_enviado?: boolean | null;
};

/* =========================================================
   HELPERS
========================================================= */

function dataBruta(valor: string | null | undefined) {
  if (!valor) return "—";
  const data = new Date(`${valor.slice(0, 10)}T00:00:00`);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleDateString("pt-BR");
}

function rotuloPeriodo(periodo: string | null | undefined) {
  if (!periodo) return "";
  const valor = periodo.trim();
  const iso = valor.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
  const brasileiro = valor.match(/^(\d{1,2})\/(\d{4})$/);
  const ano = Number(iso?.[1] ?? brasileiro?.[2]);
  const mes = Number(iso?.[2] ?? brasileiro?.[1]);
  if (!ano || mes < 1 || mes > 12) return valor;
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function statusLabel(status: string | null | undefined) {
  return status ? status.replace(/_/g, " ") : "Sem status";
}

function statusTone(
  status: string | null | undefined,
): "green" | "amber" | "red" | "blue" | "violet" | "neutral" {
  const value = (status || "").toLowerCase();
  if (["pago", "aprovado", "recebido", "reembolsado"].includes(value)) return "green";
  if (["cancelado", "reprovado", "estorno"].includes(value)) return "red";
  if (["pendente", "em_aberto", "aguardando_reembolso"].includes(value)) return "amber";
  if (["enviado"].includes(value)) return "blue";
  return "neutral";
}

function obterFornecedor(despesa: DespesaExpandida) {
  return despesa.fornecedor || despesa.fornecedor_nome || "—";
}

function obterStatusEmail(despesa: DespesaExpandida) {
  const status = despesa.status_email || despesa.email_status;
  if (status) {
    const normalizado = status.toLowerCase().replace(/_/g, " ").trim();
    if (normalizado === "enviado" || normalizado === "sent") return { label: "Enviado", enviado: true };
    if (normalizado === "não enviado" || normalizado === "nao enviado" || normalizado === "not sent") {
      return { label: "Não enviado", enviado: false };
    }
    return { label: status.replace(/_/g, " "), enviado: false };
  }
  if (despesa.email_enviado === true) return { label: "Enviado", enviado: true };
  if (despesa.email_enviado === false) return { label: "Não enviado", enviado: false };
  return { label: "Não enviado", enviado: false };
}

/* =========================================================
   TABELA
========================================================= */

function DespesasTabela({
  despesas,
  onAbrirDocumento,
}: {
  despesas: Despesa[];
  onAbrirDocumento: (anexo: AnexoFinanceiro) => void;
}) {
  return (
    <div className={`${painelGestor} w-full min-w-0 overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/60 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="app-section-icon app-section-icon--info">
            <FileText size={17} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-[hsl(var(--foreground))] md:text-base">
              Documentos e movimentações
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-[var(--app-muted)]">
              Documento e descrição de cada lançamento
            </p>
          </div>
          <span className={`${badgeContagem} ml-1 shrink-0`}>
            {despesas.length} {despesas.length === 1 ? "item" : "itens"}
          </span>
        </div>
      </div>

      <div className="app-table-frame hidden w-full max-w-full overflow-x-auto rounded-none border-0 shadow-none lg:block">
        <table
          aria-label="Lista de documentos e despesas"
          className="app-table w-full min-w-[980px] table-fixed border-collapse text-left text-sm"
        >
          <colgroup>
            <col className="w-[210px]" />
            <col />
            <col className="w-[135px]" />
            <col className="w-[125px]" />
            <col className="w-[145px]" />
          </colgroup>
          <thead>
            <tr>
              <th className="db-cabecalho">Documento</th>
              <th className="db-cabecalho">Descrição</th>
              <th className="db-cabecalho text-right">Valor</th>
              <th className="db-cabecalho">Status</th>
              <th className="db-cabecalho">E-mail</th>
            </tr>
          </thead>

          <tbody>
            {despesas.map((item) => {
              const despesa = item as DespesaExpandida;
              const fornecedor = obterFornecedor(despesa);
              const email = obterStatusEmail(despesa);
              const anexos = anexosFinanceiros(despesa);
              const numeroDoc = String(
                despesa.numero_doc ?? despesa.numero_nf ?? despesa.numero_comanda ?? "",
              ).trim();

              return (
                <tr key={`${despesa.id}-${despesa.origem || "despesa"}`}>
                  <td className="align-middle">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[hsl(var(--primary))]/30 bg-[hsl(var(--primary))]/10 text-[hsl(var(--primary))]">
                        <FileText size={16} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        {anexos.length ? (
                          <div className="flex min-w-0 flex-col items-start gap-1">
                            {anexos.map((anexo, index) => (
                              <button
                                key={`${anexo.url}-${index}`}
                                type="button"
                                title={`Abrir ${anexo.nome}`}
                                onClick={() => onAbrirDocumento(anexo)}
                                className="inline-flex max-w-full items-center gap-1.5 rounded-md text-left text-sm font-extrabold text-[var(--app-info)] outline-none transition-colors hover:opacity-80 focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                              >
                                <span className="truncate">{anexo.numero || numeroDoc || anexo.nome}</span>
                                <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                              </button>
                            ))}
                            <span className="truncate text-[11px] font-semibold text-[var(--app-muted)]">
                              {dataBruta(despesa.data)}
                            </span>
                          </div>
                        ) : (
                          <>
                            <p
                              className="truncate text-sm font-bold text-[hsl(var(--foreground))]"
                              title={numeroDoc || "Documento não informado"}
                            >
                              {numeroDoc || "Documento não informado"}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-[var(--app-muted)]">
                              {dataBruta(despesa.data)} · Sem arquivo anexado
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="align-middle">
                    <div className="min-w-0">
                      <p
                        className="truncate font-bold text-[hsl(var(--foreground))]"
                        title={despesa.descricao || "Despesa sem descrição"}
                      >
                        {despesa.descricao || "Despesa sem descrição"}
                      </p>
                      <p className="mt-1 truncate text-xs font-semibold text-[var(--app-muted)]" title={fornecedor}>
                        {fornecedor}
                      </p>
                    </div>
                  </td>

                  <td className="whitespace-nowrap text-right align-middle font-extrabold tabular-nums text-[hsl(var(--foreground))]">
                    {formatarMoeda(Number(despesa.valor) || 0)}
                  </td>

                  <td className="align-middle">
                    <EtiquetaStatus tone={statusTone(despesa.status)}>
                      {statusLabel(despesa.status)}
                    </EtiquetaStatus>
                  </td>

                  <td className="align-middle">
                    <div
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold ${
                        email.enviado ? "text-[var(--app-success)]" : "text-[var(--app-muted)]"
                      }`}
                    >
                      {email.enviado ? (
                        <MailCheck size={14} className="shrink-0" />
                      ) : (
                        <MailX size={14} className="shrink-0" />
                      )}
                      <span>{email.label}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid w-full gap-3 p-3 lg:hidden">
        {despesas.map((item) => {
          const despesa = item as DespesaExpandida;
          const email = obterStatusEmail(despesa);
          const anexos = anexosFinanceiros(despesa);
          const numeroDoc = String(
            despesa.numero_doc ?? despesa.numero_nf ?? despesa.numero_comanda ?? "",
          ).trim();

          return (
            <article
              key={`${despesa.id}-${despesa.origem || "despesa"}`}
              className={`${painelGestor} min-w-0 p-3.5`}
            >
              <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[hsl(var(--primary))]/30 bg-[hsl(var(--primary))]/10 text-[hsl(var(--primary))]">
                    <FileText size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                      Documento
                    </p>
                    {anexos.length ? (
                      anexos.map((anexo, index) => (
                        <button
                          key={`${anexo.url}-${index}`}
                          type="button"
                          title={`Abrir ${anexo.nome}`}
                          onClick={() => onAbrirDocumento(anexo)}
                          className="mt-1 inline-flex max-w-full items-center gap-1.5 text-left text-xs font-extrabold text-[var(--app-info)] hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                        >
                          <span className="truncate">{anexo.numero || numeroDoc || anexo.nome}</span>
                          <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                        </button>
                      ))
                    ) : (
                      <p className="mt-1 truncate text-xs font-bold text-[hsl(var(--foreground))]">
                        {numeroDoc || "Sem documento anexado"}
                      </p>
                    )}
                    <p className="mt-1 truncate text-[11px] font-semibold text-[var(--app-muted)]">
                      {dataBruta(despesa.data)}
                    </p>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                    Descrição
                  </p>
                  <p
                    className="mt-1 truncate text-sm font-extrabold text-[hsl(var(--foreground))]"
                    title={despesa.descricao || "Despesa sem descrição"}
                  >
                    {despesa.descricao || "Despesa sem descrição"}
                  </p>
                  <p
                    className="mt-1 truncate text-xs font-semibold text-[var(--app-muted)]"
                    title={obterFornecedor(despesa)}
                  >
                    {obterFornecedor(despesa)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[hsl(var(--border))] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <EtiquetaStatus tone={statusTone(despesa.status)}>
                    {statusLabel(despesa.status)}
                  </EtiquetaStatus>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      email.enviado ? "text-[var(--app-success)]" : "text-[var(--app-muted)]"
                    }`}
                  >
                    {email.enviado ? <MailCheck size={13} /> : <MailX size={13} />}
                    {email.label}
                  </span>
                </div>
                <p className="text-sm font-extrabold tabular-nums text-[hsl(var(--foreground))]">
                  {formatarMoeda(Number(despesa.valor) || 0)}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function VisualizadorDocumento({
  anexo,
  onFechar,
}: {
  anexo: AnexoFinanceiro;
  onFechar: () => void;
}) {
  const [arquivo, setArquivo] = useState<{ url: string; tipo: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let urlObjeto: string | null = null;
    setArquivo(null);
    setErro(null);
    setCarregando(true);

    void carregarDocumentoFinanceiro(anexo.url, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        urlObjeto = URL.createObjectURL(blob);
        setArquivo({ url: urlObjeto, tipo: blob.type.split(";")[0].toLowerCase() });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErro(userFacingMessage(cause, "Não foi possível carregar o documento."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregando(false);
      });

    return () => {
      controller.abort();
      if (urlObjeto) URL.revokeObjectURL(urlObjeto);
    };
  }, [anexo.url, tentativa]);

  return (
    <Dialog open onOpenChange={(open) => !open && onFechar()}>
      <DialogContent className="grid max-w-5xl gap-0 overflow-hidden rounded-[var(--app-card-radius)] border-[hsl(var(--popover-border))] bg-[hsl(var(--popover))] p-0">
        <DialogHeader className="border-b border-[hsl(var(--border))] px-5 py-4 pr-12">
          <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
            <FileText size={17} className="text-[var(--app-info)]" aria-hidden="true" />
            {anexo.nome}
          </DialogTitle>
          <DialogDescription className="font-semibold text-[var(--app-muted)]">
            Visualização do documento anexado à movimentação.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-[45dvh] place-items-center bg-[hsl(var(--muted))]/40 p-4 sm:min-h-[60dvh]">
          {carregando ? (
            <p role="status" className="inline-flex items-center gap-2 text-sm font-bold text-[var(--app-muted)]">
              <LoaderCircle size={17} className="animate-spin" />
              Carregando documento…
            </p>
          ) : erro ? (
            <div role="alert" className="app-alert app-alert--error max-w-md flex-col items-center text-center">
              <CircleAlert size={20} aria-hidden="true" />
              <p className="font-bold">{erro}</p>
              <Button type="button" variant="outline" size="sm" className="btn mt-2" onClick={() => setTentativa((valor) => valor + 1)}>
                Tentar novamente
              </Button>
            </div>
          ) : arquivo?.tipo.startsWith("image/") ? (
            <img src={arquivo.url} alt={anexo.nome} className="max-h-[60dvh] max-w-full rounded-xl object-contain" />
          ) : arquivo?.tipo === "application/pdf" ? (
            <iframe title={anexo.nome} src={arquivo.url} className="h-[60dvh] w-full rounded-xl border border-[hsl(var(--border))] bg-white" />
          ) : arquivo ? (
            <div className="text-center">
              <FileText size={32} className="mx-auto text-[var(--app-muted)]" aria-hidden="true" />
              <p className="mt-2 text-sm font-extrabold text-[hsl(var(--foreground))]">Prévia indisponível para este formato.</p>
              <p className="mt-1 text-xs font-semibold text-[var(--app-muted)]">Baixe o arquivo para abri-lo.</p>
            </div>
          ) : null}
        </div>

        <DialogFooter className="border-t border-[hsl(var(--border))] px-5 py-3">
          {arquivo && (
            <Button asChild size="sm" className="btn btn-primary font-bold">
              <a href={arquivo.url} download={anexo.nome}>
                <Download size={15} />
                Baixar documento
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* =========================================================
   PÁGINA
========================================================= */

export default function MovimentacoesFinanceiras({
  aoVoltar,
}: {
  aoVoltar: () => void;
}) {
  const [pastas, setPastas] = useState<Pasta[]>([]);
  const [abastecimentosPendentes, setAbastecimentosPendentes] = useState<AbastecimentoPendenteFinanceiro[]>([]);
  const [abaSelecionada, setAbaSelecionada] = useState<"movimentacoes" | "abastecimentos_pendentes">("movimentacoes");
  const [abastecimentoEmEdicao, setAbastecimentoEmEdicao] = useState<string | null>(null);
  const [documentoAberto, setDocumentoAberto] = useState<AnexoFinanceiro | null>(null);
  const [pastaAberta, setPastaAberta] = useState<string | null>(null);
  const [aeronaveAberta, setAeronaveAberta] = useState<string | null>(null);
  const [vooAberto, setVooAberto] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = async () => {
    setCarregando(true);
    setErro(null);

    try {
      const resposta = await buscarMovimentacoesFinanceiras();
      setPastas(deduplicarPastasMovimentacoes(resposta?.pastas ?? []));
      setAbastecimentosPendentes(resposta?.abastecimentos_pendentes ?? []);
    } catch (error) {
      console.error("Erro ao carregar movimentações:", error);
      setErro("Não foi possível carregar todas as movimentações financeiras.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregar();
  }, []);

  const pastaSelecionada = useMemo(
    () => pastas.find((pasta) => pasta.id === pastaAberta) || null,
    [pastas, pastaAberta],
  );

  const aeronaveSelecionada = useMemo(
    () => pastaSelecionada?.aeronaves.find((aeronave) => aeronave.id === aeronaveAberta) || null,
    [pastaSelecionada, aeronaveAberta],
  );

  const vooSelecionado = useMemo(
    () => aeronaveSelecionada?.voos.find((voo) => voo.id === vooAberto) || null,
    [aeronaveSelecionada, vooAberto],
  );

  const abrirPasta = (id: string) => {
    setPastaAberta(id);
    setAeronaveAberta(null);
    setVooAberto(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const abrirAeronave = (id: string) => {
    setAeronaveAberta(id);
    setVooAberto(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const abrirVoo = (id: string) => {
    setVooAberto(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const voltar = () => {
    if (vooAberto) {
      setVooAberto(null);
      return;
    }
    if (aeronaveAberta) {
      setAeronaveAberta(null);
      return;
    }
    if (pastaAberta) {
      setPastaAberta(null);
      return;
    }
    aoVoltar();
  };

  const voltarDaEdicaoAbastecimento = () => {
    setAbastecimentoEmEdicao(null);
    setAbaSelecionada("abastecimentos_pendentes");
    void carregar();
  };

  if (abastecimentoEmEdicao) {
    return <ControleAbastecimento initialRecordId={abastecimentoEmEdicao} aoVoltar={voltarDaEdicaoAbastecimento} />;
  }

  return (
    <>
      <div className="app-page financeiro-movimentacoes route-enter min-w-0 space-y-5">
        {/* HEADER */}
        <header className="app-page-header">
          <div className="min-w-0">
            <span className="ct-sobre">Financeiro / Movimentações</span>
            <h1 className="financeiro-movimentacoes__titulo mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[hsl(var(--foreground))] md:text-3xl">
              Todas as movimentações financeiras
            </h1>
          </div>

          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" className="btn gap-2" onClick={voltar}>
              <ArrowLeft size={15} />
              {pastaAberta ? "Voltar" : "Sair"}
            </Button>

            <Button
              type="button"
              variant="outline"
              className="btn gap-2"
              onClick={() => void carregar()}
              disabled={carregando}
            >
              <RefreshCw size={14} className={carregando ? "animate-spin" : ""} />
              Atualizar
            </Button>
          </div>
        </header>

        {/* ABAS SEGMENTADAS */}
        <div className="app-segmented financeiro-movimentacoes__tabs" role="tablist" aria-label="Abas de movimentações financeiras">
          <button
            type="button"
            role="tab"
            aria-selected={abaSelecionada === "movimentacoes"}
            onClick={() => setAbaSelecionada("movimentacoes")}
            className={`financeiro-movimentacoes__tab ${abaSelecionada === "movimentacoes" ? "is-active" : ""}`}
          >
            Movimentações
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaSelecionada === "abastecimentos_pendentes"}
            onClick={() => setAbaSelecionada("abastecimentos_pendentes")}
            className={`financeiro-movimentacoes__tab inline-flex items-center gap-2 ${
              abaSelecionada === "abastecimentos_pendentes" ? "is-active" : ""
            }`}
          >
            Abastecimentos pendentes
            <span className="badge-warning badge-solid !shadow-none px-2 py-0.5 text-[11px] font-extrabold">
              {abastecimentosPendentes.length}
            </span>
          </button>
        </div>

        {/* ERRO */}
        {erro && (
          <TransientNotice status="error">
            <div role="alert" className="app-alert app-alert--error font-bold">
              {erro}
            </div>
          </TransientNotice>
        )}

        {/* CONTEÚDO */}
        {abaSelecionada === "abastecimentos_pendentes" ? (
          carregando ? (
            <div className="space-y-3" aria-label="Carregando abastecimentos">
              <div className="h-16 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />
              <div className="h-16 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />
            </div>
          ) : (
            <section className="space-y-4">
              <div className={`${painelGestor} px-5 py-4`}>
                <h2 className="text-lg font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                  Abastecimentos pendentes
                </h2>
                <p className="mt-1 text-xs font-semibold text-[var(--app-muted)]">
                  Registros do checklist pré-voo que ainda precisam de dados ou documentos fiscais.
                </p>
              </div>
              <div className={`${painelGestor} overflow-hidden p-3 sm:p-4`}>
                <TabelaAbastecimentosPendentes
                  abastecimentos={abastecimentosPendentes}
                  onEditar={setAbastecimentoEmEdicao}
                  formatarData={dataBruta}
                />
              </div>
            </section>
          )
        ) : carregando ? (
          <div className="space-y-3" aria-label="Carregando movimentações">
            <div className="h-16 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />
            <div className="h-16 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />
            <div className="h-16 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />
          </div>
        ) : !pastaSelecionada ? (
          /* LISTAGEM DE PASTAS */
          <section className={`${painelGestor} space-y-5 p-5`}>
            <div className="border-b border-[hsl(var(--border))] pb-4">
              <h2 className="text-lg font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                Pastas de cotistas
              </h2>
              <p className="mt-1 max-w-2xl text-xs font-semibold text-[var(--app-muted)]">
                Abra a pasta de um cotista e selecione a aeronave para consultar as movimentações por voo e competência.
              </p>
            </div>

            {!pastas.length ? (
              <EstadoVazio label="Nenhuma movimentação financeira encontrada" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {pastas.map((pasta) => {
                  const categoria = classificarPastaFinanceira(pasta);
                  const labelCategoria =
                    categoria === "socio_hold"
                      ? "SÓCIO HOLD"
                      : categoria === "holding"
                        ? "HOLDING"
                        : "CLIENTE";
                  const corPasta = categoria === "cliente" ? "blue" : "orange";
                  const corHover =
                    categoria === "cliente"
                      ? "hover:border-blue-600/60"
                      : "hover:border-orange-600/60";

                  return (
                    <button
                      key={pasta.id}
                      type="button"
                      title={pasta.nome}
                      onClick={() => abrirPasta(pasta.id)}
                      className={`aero-card group relative flex min-w-0 flex-col items-center gap-2 p-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] ${corHover}`}
                    >
                      <Folder color={corPasta} size="xs" label={labelCategoria} />
                      <span className="w-full truncate text-sm font-extrabold text-[hsl(var(--foreground))]">
                        {pasta.nome}
                      </span>
                      <span className="text-xs font-bold text-[var(--app-muted)]">
                        {pasta.quantidade} {pasta.quantidade === 1 ? "movimentação" : "movimentações"}
                      </span>
                      <ChevronRight
                        className="absolute right-3 top-3 size-4 text-[var(--app-muted)] transition group-hover:translate-x-0.5 group-hover:text-[hsl(var(--foreground))]"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : !aeronaveSelecionada ? (
          /* LISTAGEM DE AERONAVES */
          <section className="space-y-5">
            <div className={`${painelGestor} flex items-start gap-3.5 px-5 py-4`}>
              <span className="app-section-icon app-section-icon--info">
                <FolderOpen size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  Pasta do cotista
                </p>
                <h2 className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                  {pastaSelecionada.nome}
                </h2>
              </div>
            </div>

            {!pastaSelecionada.aeronaves.length ? (
              <EstadoVazio label="Nenhuma aeronave com despesas vinculadas" />
            ) : (
              <div className={`${painelGestor} financeiro-movimentacoes__lista overflow-hidden`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_24px] items-center border-b border-[hsl(var(--border))] bg-[var(--erp-table-head)] px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erp-table-text)] sm:grid-cols-[minmax(0,1fr)_160px_24px] sm:px-5">
                  <span>Aeronave</span>
                  <span className="hidden text-right sm:block">Movimentações</span>
                  <span aria-hidden="true" />
                </div>
                <div className="divide-y divide-[hsl(var(--table-line))]">
                  {pastaSelecionada.aeronaves.map((aeronave: Aeronave) => (
                    <button
                      key={aeronave.id}
                      type="button"
                      onClick={() => abrirAeronave(aeronave.id)}
                      className="financeiro-movimentacoes__linha group grid w-full grid-cols-[minmax(0,1fr)_auto_24px] items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[hsl(var(--table-row-hover))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring))] sm:grid-cols-[minmax(0,1fr)_160px_24px] sm:px-5"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] group-hover:text-[var(--app-info)]">
                          <Plane size={16} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-extrabold text-[hsl(var(--foreground))]">
                            {aeronave.aeronave}
                          </span>
                          <span className="financeiro-movimentacoes__subtitulo mt-0.5 block text-xs font-semibold text-[var(--app-muted)]">
                            Aeronave do cotista
                          </span>
                        </span>
                      </span>
                      <span className={`${badgeContagem} financeiro-movimentacoes__contagem whitespace-nowrap text-right`}>
                        {aeronave.quantidade} {aeronave.quantidade === 1 ? "movimentação" : "movimentações"}
                      </span>
                      <ChevronRight
                        size={16}
                        className="text-[var(--app-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[hsl(var(--foreground))]"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : !vooSelecionado ? (
          /* LISTAGEM DE VOOS */
          <section className="space-y-5">
            <div className={`${painelGestor} flex items-start gap-3.5 px-5 py-4`}>
              <span className="app-section-icon app-section-icon--info">
                <Plane size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  {pastaSelecionada.nome}
                </p>
                <h2 className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                  {aeronaveSelecionada.aeronave}
                </h2>
              </div>
            </div>

            {!aeronaveSelecionada.voos.length ? (
              <EstadoVazio label="Nenhum voo com despesas vinculadas" />
            ) : (
              <div className={`${painelGestor} financeiro-movimentacoes__lista overflow-hidden`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_24px] items-center border-b border-[hsl(var(--border))] bg-[var(--erp-table-head)] px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--erp-table-text)] sm:grid-cols-[minmax(0,1fr)_160px_24px] sm:px-5">
                  <span>Competência / voo</span>
                  <span className="hidden text-right sm:block">Movimentações</span>
                  <span aria-hidden="true" />
                </div>
                <div className="divide-y divide-[hsl(var(--table-line))]">
                  {aeronaveSelecionada.voos.map((voo: Voo) => {
                    const porMes = Boolean(voo.periodo);
                    const rotulo = porMes ? rotuloPeriodo(voo.periodo) : `Voo ${voo.numero_voo}`;
                    return (
                      <button
                        key={voo.id}
                        type="button"
                        onClick={() => abrirVoo(voo.id)}
                        className="financeiro-movimentacoes__linha group grid w-full grid-cols-[minmax(0,1fr)_auto_24px] items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[hsl(var(--table-row-hover))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring))] sm:grid-cols-[minmax(0,1fr)_160px_24px] sm:px-5"
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] group-hover:text-[var(--app-info)]">
                            {porMes ? <CalendarDays size={16} aria-hidden="true" /> : <Plane size={16} aria-hidden="true" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-extrabold text-[hsl(var(--foreground))]">
                              {rotulo}
                            </span>
                            <span className="financeiro-movimentacoes__subtitulo mt-0.5 block text-xs font-semibold text-[var(--app-muted)]">
                              {porMes ? "Competência financeira" : "Movimentações do voo"}
                            </span>
                          </span>
                        </span>
                        <span className={`${badgeContagem} financeiro-movimentacoes__contagem whitespace-nowrap text-right`}>
                          {voo.quantidade} {voo.quantidade === 1 ? "movimentação" : "movimentações"}
                        </span>
                        <ChevronRight
                          size={16}
                          className="text-[var(--app-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[hsl(var(--foreground))]"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        ) : (
          /* DESPESAS DO VOO */
          <section className="min-w-0 space-y-5">
            <div className={`${painelGestor} flex items-start gap-3.5 px-5 py-4`}>
              <span className="app-section-icon app-section-icon--info">
                <Plane size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  {pastaSelecionada.nome} · {aeronaveSelecionada.aeronave}
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[hsl(var(--foreground))]">
                  {vooSelecionado.periodo ? rotuloPeriodo(vooSelecionado.periodo) : `Voo ${vooSelecionado.numero_voo}`}
                </h2>
                <p className="mt-1 text-xs font-bold text-[var(--app-muted)]">
                  {vooSelecionado.quantidade}{" "}
                  {vooSelecionado.quantidade === 1 ? "despesa vinculada" : "despesas vinculadas"}
                </p>
              </div>
            </div>

            <DespesasTabela despesas={vooSelecionado.despesas} onAbrirDocumento={setDocumentoAberto} />
          </section>
        )}
      </div>
      {documentoAberto && (
        <VisualizadorDocumento anexo={documentoAberto} onFechar={() => setDocumentoAberto(null)} />
      )}
    </>
  );
}
