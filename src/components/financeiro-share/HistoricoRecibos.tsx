import { Input as InputCalendario } from "@/components/ui/input";
import { userFacingMessage } from "@/lib/errors";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  FileText,
  FolderOpen,
  Mail,
  RotateCcw,
  Send,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EstadoVazio,
  EtiquetaStatus,
} from "@/components/dashboard/ComponentesDashboard";
import { colaboradorRequest, type Recibo as ReciboFinanceiro } from "@/lib/colaborador-api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

export type FiltrosHistoricoRecibos = {
  q?: string;
  data_inicial?: string;
  data_final?: string;
};

type Props = {
  recibos: ReciboFinanceiro[];
  carregando: boolean;
  onBuscar: (filtros: FiltrosHistoricoRecibos) => Promise<void>;
  onConfirmarReembolso: (id: string) => void | Promise<void>;
  onCancelar: (id: string) => void | Promise<void>;
  onReativar: (id: string, justificativa: string) => void | Promise<void>;
  onVisualizarPdf: (recibo: ReciboFinanceiro) => void | Promise<void>;
  onProgramarEmail: (recibo: ReciboFinanceiro) => void;
  pdfAbrindoId?: string | null;
  programandoReciboId?: string | null;
};

type PastaMes = {
  chave: string;
  titulo: string;
  total: number;
  recibos: ReciboFinanceiro[];
};

function moeda(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor || 0);
}

function dataBr(valor: string | null) {
  return valor
    ? new Date(`${valor.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR")
    : "—";
}

function chaveMes(recibo: ReciboFinanceiro) {
  return (
    String(recibo.data_emissao || recibo.criado_em || "").slice(0, 7) ||
    "sem-data"
  );
}

function tituloMes(chave: string) {
  if (chave === "sem-data") return "Sem data";
  const data = new Date(`${chave}-01T00:00:00`);
  const titulo = data.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return titulo.charAt(0).toUpperCase() + titulo.slice(1);
}

function tomStatus(status: ReciboFinanceiro["status"]) {
  if (
    ["emitido", "EMITIDO", "EMAIL_ENVIADO", "reembolsado", "REEMBOLSADO"].includes(
      String(status),
    )
  )
    return "green" as const;
  if (["aguardando_reembolso", "AGUARDANDO_REEMBOLSO"].includes(String(status)))
    return "amber" as const;
  if (["cancelado", "CANCELADO"].includes(String(status)))
    return "red" as const;
  return "neutral" as const;
}

function rotuloStatus(status: ReciboFinanceiro["status"]) {
  return (
    (
      {
        emitido: "Emitido",
        EMITIDO: "Emitido",
        EMAIL_ENVIADO: "E-mail enviado",
        aguardando_reembolso: "Aguardando reembolso",
        AGUARDANDO_REEMBOLSO: "Aguardando programação",
        reembolsado: "Reembolsado",
        REEMBOLSADO: "Reembolsado",
        cancelado: "Cancelado",
        CANCELADO: "Cancelado",
      } as Record<string, string>
    )[status] || status
  );
}

function rotuloTipo(tipo: ReciboFinanceiro["tipo_recibo"]) {
  return (
    (
      {
        recibo_reembolso: "Reembolso",
        recibo_colaborador: "Colaborador",
        recibo_pagamento: "Pagamento",
      } as Record<string, string>
    )[tipo] || tipo.replace(/_/g, " ")
  );
}

export default function HistoricoRecibos({
  recibos,
  carregando,
  onBuscar,
  onConfirmarReembolso: _onConfirmarReembolso,
  onCancelar,
  onReativar,
  onVisualizarPdf,
  onProgramarEmail,
  pdfAbrindoId,
  programandoReciboId,
}: Props) {
  const [filtros, setFiltros] = useState<FiltrosHistoricoRecibos>({
    q: "",
    data_inicial: "",
    data_final: "",
  });
  const [mesAberto, setMesAberto] = useState<string | null>(null);
  const [reativando, setReativando] = useState<ReciboFinanceiro | null>(null);
  const [justificativa, setJustificativa] = useState("");
  const [salvandoReativacao, setSalvandoReativacao] = useState(false);
  const [erroReativacao, setErroReativacao] = useState<string | null>(null);
  const [emprestimo, setEmprestimo] = useState<ReciboFinanceiro | null>(null);
  const [voosEmprestimo, setVoosEmprestimo] = useState<Array<{id:string;data_registro:string;trecho:string|null}>>([]);
  const [voosEscolhidos, setVoosEscolhidos] = useState<string[]>([]);
  const [salvandoEmprestimo, setSalvandoEmprestimo] = useState(false);
  const [erroEmprestimo, setErroEmprestimo] = useState<string|null>(null);
  const abrirEmprestimo = async (r: ReciboFinanceiro) => {
    setEmprestimo(r); setVoosEscolhidos([]); setVoosEmprestimo([]); setErroEmprestimo(null); setSalvandoEmprestimo(true);
    try { const dados=await colaboradorRequest<{voos: Array<{id:string;data_registro:string;trecho:string|null}>}>(`/api/financeiro/recibos/${encodeURIComponent(r.id)}/custo-emprestimo`); setVoosEmprestimo(dados.voos); }
    catch(e) { setErroEmprestimo(userFacingMessage(e,"Não foi possível localizar voos de empréstimo para este pagador.")); }
    finally { setSalvandoEmprestimo(false); }
  };
  const registrarEmprestimo = async () => {
    if(!emprestimo || !voosEscolhidos.length || salvandoEmprestimo)return;
    setSalvandoEmprestimo(true);setErroEmprestimo(null);
    try {
      await colaboradorRequest(`/api/financeiro/recibos/${encodeURIComponent(emprestimo.id)}/custo-emprestimo`,{method:"POST",body:JSON.stringify({voos_ids:voosEscolhidos})});
      await onBuscar(filtros); window.dispatchEvent(new Event("financeiro-atualizado"));setEmprestimo(null);
    } catch(e){setErroEmprestimo(userFacingMessage(e,"Não foi possível registrar o custo."));}
    finally{setSalvandoEmprestimo(false);}
  };


  const abrirReativacao = (recibo: ReciboFinanceiro) => {
    setReativando(recibo);
    setJustificativa("");
    setErroReativacao(null);
  };

  const fecharReativacao = () => {
    if (!salvandoReativacao) setReativando(null);
  };

  const confirmarReativacao = async () => {
    if (!reativando) return;
    const texto = justificativa.trim();
    if (texto.length < 5) {
      setErroReativacao("Informe a justificativa (mínimo de 5 caracteres).");
      return;
    }
    try {
      setSalvandoReativacao(true);
      setErroReativacao(null);
      await onReativar(reativando.id, texto);
      setReativando(null);
    } catch (error) {
      setErroReativacao(userFacingMessage(error, "Não foi possível reativar o recibo."));
    } finally {
      setSalvandoReativacao(false);
    }
  };

  const pastas = useMemo<PastaMes[]>(() => {
    const grupos = new Map<string, ReciboFinanceiro[]>();
    recibos.forEach((recibo) => {
      const chave = chaveMes(recibo);
      const grupo = grupos.get(chave) || [];
      grupo.push(recibo);
      grupos.set(chave, grupo);
    });
    return Array.from(grupos.entries())
      .map(([chave, itens]) => ({
        chave,
        titulo: tituloMes(chave),
        total: itens.length,
        recibos: itens,
      }))
      .sort((a, b) => b.chave.localeCompare(a.chave));
  }, [recibos]);

  useEffect(() => {
    if (mesAberto && !pastas.some((pasta) => pasta.chave === mesAberto))
      setMesAberto(null);
  }, [mesAberto, pastas]);

  const pastaSelecionada = pastas.find((pasta) => pasta.chave === mesAberto);
  const temFiltro = Boolean(
    filtros.q?.trim() || filtros.data_inicial || filtros.data_final,
  );

  const aplicarFiltros = async () => {
    if (
      filtros.data_inicial &&
      filtros.data_final &&
      filtros.data_inicial > filtros.data_final
    )
      return;
    await onBuscar({
      q: filtros.q?.trim() || undefined,
      data_inicial: filtros.data_inicial || undefined,
      data_final: filtros.data_final || undefined,
    });
    setMesAberto(null);
  };

  const limparFiltros = async () => {
    const limpos = { q: "", data_inicial: "", data_final: "" };
    setFiltros(limpos);
    setMesAberto(null);
    await onBuscar({});
  };

  return (
    <section className="documentos-despesas-painel overflow-hidden">
      <div className="documentos-despesas-secao">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <FolderOpen size={16} />
              <span className="text-[11px] font-black uppercase tracking-[.2em]">
                Arquivo financeiro
              </span>
            </div>
            <h2 className="mt-1 text-lg font-extrabold tracking-[-.035em] md:text-xl">
              Pastas de recibos
            </h2>
            <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-muted-foreground">
              Todos os recibos emitidos organizados por mês. Abra uma pasta para
              consultar documentos, status e ações.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-primary/20 bg-primary/[.07] px-3.5 py-2.5">
            <FileText size={16} className="text-primary" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted-foreground">
                Total arquivado
              </p>
              <p className="font-mono text-sm font-black">
                {recibos.length}{" "}
                <span className="font-sans text-[11px] font-semibold text-muted-foreground">
                  recibo(s)
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-2.5 rounded-2xl border border-border/80 bg-background/35 p-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_minmax(0,10rem)_auto_auto] xl:items-end">
          <label className="block md:col-span-1">
            <span className="mb-1.5 block px-1 text-[11px] font-black uppercase tracking-[.13em] text-muted-foreground">
              Buscar
            </span>
            <span className="relative block">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={filtros.q || ""}
                onChange={(event) =>
                  setFiltros((atual) => ({ ...atual, q: event.target.value }))
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") void aplicarFiltros();
                }}
                placeholder="Nome ou Nº do recibo..."
                className="h-10 w-full rounded-xl border border-border bg-card/80 pl-9 pr-3 text-[11px] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/70"
              />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block px-1 text-[11px] font-black uppercase tracking-[.13em] text-muted-foreground">
              Data inicial
            </span>
            <span className="relative block">
              <CalendarDays
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <InputCalendario
                type="date"
                value={filtros.data_inicial || ""}
                onChange={(event) =>
                  setFiltros((atual) => ({
                    ...atual,
                    data_inicial: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-xl border border-border bg-card/80 pl-9 pr-3 text-[11px] outline-none transition-colors focus:border-primary/70"
              />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block px-1 text-[11px] font-black uppercase tracking-[.13em] text-muted-foreground">
              Data final
            </span>
            <span className="relative block">
              <CalendarDays
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <InputCalendario
                type="date"
                value={filtros.data_final || ""}
                onChange={(event) =>
                  setFiltros((atual) => ({
                    ...atual,
                    data_final: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-xl border border-border bg-card/80 pl-9 pr-3 text-[11px] outline-none transition-colors focus:border-primary/70"
              />
            </span>
          </label>
          <Button
            type="button"
            onClick={() => void aplicarFiltros()}
            disabled={
              carregando ||
              Boolean(
                filtros.data_inicial &&
                filtros.data_final &&
                filtros.data_inicial > filtros.data_final,
              )
            }
            className="h-10 gap-2 rounded-xl px-4 text-[11px] font-bold"
          >
            <SlidersHorizontal size={14} /> Filtrar
          </Button>
          {temFiltro && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => void limparFiltros()}
              disabled={carregando}
              className="h-10 gap-1.5 rounded-xl px-3 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <X size={13} /> Limpar
            </Button>
          )}
        </div>
        {filtros.data_inicial &&
          filtros.data_final &&
          filtros.data_inicial > filtros.data_final && (
            <p className="mt-2 px-1 text-[11px] font-semibold text-red-400">
              A data inicial precisa ser anterior à data final.
            </p>
          )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5 md:px-7">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[.16em] text-muted-foreground">
            {temFiltro ? "Resultado da busca" : "Organização mensal"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {pastas.length} {pastas.length === 1 ? "pasta" : "pastas"}
          </p>
        </div>
        {pastaSelecionada && (
          <button
            type="button"
            onClick={() => setMesAberto(null)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/10"
          >
            Ver todas as pastas <ChevronRight size={13} />
          </button>
        )}
      </div>

      {carregando && !recibos.length ? (
        <div className="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="skeleton h-44 rounded-2xl" />
          <div className="skeleton h-44 rounded-2xl" />
          <div className="skeleton h-44 rounded-2xl" />
        </div>
      ) : !pastas.length ? (
        <div className="p-7">
          <EstadoVazio
            label={
              temFiltro
                ? "Nenhum recibo encontrado para os filtros informados"
                : "Nenhum recibo emitido"
            }
          />
        </div>
      ) : !pastaSelecionada ? (
        <div className="grid gap-x-5 gap-y-8 p-6 sm:grid-cols-2 lg:grid-cols-3 md:p-8">
          {pastas.map((pasta, indice) => (
            <button
              key={pasta.chave}
              type="button"
              onClick={() => setMesAberto(pasta.chave)}
              aria-label={`Abrir pasta ${pasta.titulo}`}
              className="group rounded-2xl p-2 text-center transition-all hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
              <div className="relative mx-auto h-[130px] w-[174px] max-w-full px-[6px] transition-transform duration-300 group-hover:scale-[1.04]">
                <span className="absolute left-2 top-0 z-0 h-6 w-20 rounded-t-[16px] bg-gradient-to-r from-orange-600 to-amber-500" />
                <span className="absolute left-3 top-4 z-10 h-4 w-[154px] rounded-t-lg border border-border dark:border-white/30 bg-gradient-to-r from-amber-100 to-white/80 dark:from-white/85 dark:to-slate-200/80" />
                <span className="absolute inset-x-0 top-5 bottom-0 z-20 overflow-hidden rounded-[15px] border border-amber-300/[.88] bg-gradient-to-br from-yellow-400 via-amber-400 to-orange-400">
                  <span className="absolute inset-x-3 top-2 h-1.5 rounded-full bg-white/25" />
                  <span className="absolute inset-x-0 bottom-0 h-9 bg-orange-500/10" />
                  <span className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-content-center rounded-full border border-border dark:border-white/30 bg-white/25 font-mono text-sm font-black text-amber-950">
                    {pasta.total}
                  </span>
                </span>
              </div>
              <strong
                className={`mt-2 block text-[13px] font-extrabold tracking-[-.02em] ${indice === 0 ? "text-primary" : "text-foreground"}`}
              >
                {pasta.titulo}
              </strong>
              <span className="mt-1 block text-[11px] font-medium text-muted-foreground">
                Clique para abrir
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-5 md:p-7">
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/[.06] px-4 py-3">
            <div className="grid h-10 w-10 place-content-center rounded-xl bg-gradient-to-br from-yellow-300 to-orange-500 text-amber-950 shadow-md">
              <FolderOpen size={20} />
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-[.15em] text-primary">
                Pasta aberta
              </p>
              <h3 className="text-base font-extrabold">
                {pastaSelecionada.titulo}
              </h3>
            </div>
            <span className="ml-auto rounded-full border border-primary/20 bg-card/70 px-2.5 py-1 font-mono text-[11px] font-bold">
              {pastaSelecionada.total} recibo(s)
            </span>
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70">
            {pastaSelecionada.recibos.map((recibo) => (
              <article
                key={recibo.id}
                className="flex flex-wrap items-center justify-between gap-4 bg-card/35 px-4 py-4 transition-colors hover:bg-secondary/20 md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="font-mono text-[11px]">
                      {recibo.numero_recibo}
                    </strong>
                    <EtiquetaStatus tone={tomStatus(recibo.status)}>
                      {rotuloStatus(recibo.status)}
                    </EtiquetaStatus>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      {rotuloTipo(recibo.tipo_recibo)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] font-bold">
                    {recibo.nome_pagador}{" "}
                    {recibo.recebedor_nome ? `→ ${recibo.recebedor_nome}` : ""}{" "}
                    · {recibo.descricao ?? recibo.descricao_servico}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Pagador:{" "}
                    {recibo.pagador_tipo === "cotista_aeronave"
                      ? `Cotista da aeronave (${recibo.nome_pagador || recibo.pagador_id || "não identificado"})`
                      : recibo.pagador_tipo === "cliente"
                        ? `${recibo.holding_id ? "Holding" : "Cliente"} (${recibo.nome_pagador || recibo.pagador_id || "não identificado"})`
                        : "Share Brasil"}{" "}
                    · {dataBr(recibo.data_emissao)}
                    {recibo.forma_pagamento
                      ? ` · ${recibo.forma_pagamento}`
                      : ""}
                    {recibo.numero_documento_anexo
                      ? ` · Doc. ${recibo.numero_documento_anexo}`
                      : ""}
                  </p>
                  {recibo.rateio_linhas?.length ? (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Rateio:{" "}
                      {recibo.rateio_linhas
                        .map(
                          (linha) =>
                            `${linha.cotista_nome || linha.cotista_id || "Cotista"} ${recibo.holding_id ? moeda(Number(linha.valor || 0) / 100) : `${Number(linha.percentual || 0).toFixed(3)}%`}`,
                        )
                        .join(" · ")}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void onVisualizarPdf(recibo)}
                    disabled={pdfAbrindoId === recibo.id}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline disabled:cursor-wait disabled:opacity-60"
                  >
                    {pdfAbrindoId === recibo.id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <FileText size={12} />
                    )}{" "}
                    Visualizar recibo
                  </button>
                </div>
                <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
                  <strong className="font-mono text-[11px]">
                    {moeda(Number(recibo.valor || 0) / 100)}
                  </strong>
                  <div className="flex items-center gap-1.5">
                    {recibo.custo_emprestimo_registrado ? <span className="text-xs font-medium text-primary">Custo de voo de empréstimo registrado</span> : recibo.despesa_programada ? (
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 size={13} /> {recibo.holding_id || recibo.tipo_recibo === "recibo_pagamento" ? "Despesa rateada" : "Despesa programada"}
                      </span>
                    ) : !recibo.elegivel_custo_emprestimo && (
                      recibo.tipo_recibo !== "recibo_colaborador" ||
                      ["EMITIDO", "EMAIL_ENVIADO"].includes(String(recibo.status).toUpperCase())
                    ) && ![
                      "CANCELADO",
                      "cancelado",
                      "REEMBOLSADO",
                      "reembolsado",
                    ].includes(String(recibo.status)) && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => onProgramarEmail(recibo)}
                        disabled={Boolean(programandoReciboId)}
                        className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px]"
                      >
                        {programandoReciboId === recibo.id
                          ? <Loader2 size={13} className="animate-spin" />
                          : recibo.tipo_recibo === "recibo_colaborador" || recibo.tipo_recibo === "recibo_pagamento"
                            ? <Send size={13} />
                            : <Mail size={13} />}
                        {recibo.tipo_recibo === "recibo_colaborador" ? "Enviar para programação Share" : recibo.holding_id ? (recibo.envio_email_registrado ? "Concluir rateio" : "Enviar e ratear despesa") : recibo.tipo_recibo === "recibo_pagamento" ? "Enviar despesa rateio" : String(recibo.status).toUpperCase() === "EMAIL_ENVIADO" ? "Programar contas a pagar" : "Programar e enviar email"}
                      </Button>
                    )}
                    {recibo.elegivel_custo_emprestimo && !recibo.custo_emprestimo_registrado && !recibo.despesa_programada && recibo.tipo_recibo === "recibo_pagamento" && recibo.pagador_tipo === "cotista_aeronave" && recibo.aeronave_id && !recibo.rateado && ["EMAIL_ENVIADO","EMITIDO"].includes(String(recibo.status).toUpperCase()) && <Button type="button" variant="outline" size="sm" onClick={()=>void abrirEmprestimo(recibo)}>Vincular voo de empréstimo</Button>}
                    {["cancelado", "CANCELADO"].includes(String(recibo.status)) && (
                      <Button type="button" variant="outline" onClick={() => abrirReativacao(recibo)} className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px]">
                        <RotateCcw size={13} /> Reativar recibo
                      </Button>
                    )}
                    {![
                      "cancelado",
                      "CANCELADO",
                      "reembolsado",
                      "REEMBOLSADO",
                    ].includes(String(recibo.status)) && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void onCancelar(recibo.id)}
                        className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] text-red-600 hover:text-red-700 dark:text-red-300"
                      >
                        <XCircle size={13} /> Cancelar
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
      {reativando && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={fecharReativacao}>
          <div role="dialog" aria-modal="true" aria-label="Reativar recibo" className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="text-base font-extrabold">Reativar recibo</h3><p className="mt-1 font-mono text-[11px] text-muted-foreground">{reativando.numero_recibo}</p></div>
              <button type="button" onClick={fecharReativacao} disabled={salvandoReativacao} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <label className="mt-4 block"><span className="mb-1.5 block text-[11px] font-black uppercase tracking-[.13em] text-muted-foreground">Justificativa</span><textarea value={justificativa} onChange={(event) => setJustificativa(event.target.value)} rows={4} maxLength={1000} placeholder="Explique o motivo da reativação..." className="w-full resize-none rounded-xl border border-border bg-card/80 p-3 text-[11px] outline-none focus:border-primary/70" /></label>
            {erroReativacao && <p className="mt-2 text-[11px] font-semibold text-red-400">{erroReativacao}</p>}
            <div className="mt-4 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={fecharReativacao} disabled={salvandoReativacao} className="h-9 rounded-xl px-4 text-[11px]">Voltar</Button><Button type="button" onClick={() => void confirmarReativacao()} disabled={salvandoReativacao || justificativa.trim().length < 5} className="h-9 gap-2 rounded-xl px-4 text-[11px] font-bold">{salvandoReativacao ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Salvar e reativar</Button></div>
          </div>
        </div>
      )}
    <Dialog open={Boolean(emprestimo)} onOpenChange={open=>{if(!open&&!salvandoEmprestimo)setEmprestimo(null);}}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Vincular custo a voo de empréstimo</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{emprestimo?.numero_recibo} · {moeda(Number(emprestimo?.valor||0)/100)} · competência {dataBr(emprestimo?.data_emissao??null)}. Selecione os trechos, inclusive de meses anteriores. Não será criado rateio nem baixa automática.</p>
        <div className="space-y-2 max-h-64 overflow-y-auto">{voosEmprestimo.map(v=><label key={v.id} className="flex items-center gap-2 rounded-md border border-border p-2 text-sm"><input type="checkbox" checked={voosEscolhidos.includes(v.id)} onChange={e=>setVoosEscolhidos(a=>e.target.checked?[...a,v.id]:a.filter(i=>i!==v.id))}/>{dataBr(v.data_registro)} · {v.trecho||"Trecho sem descrição"}</label>)}</div>
        {!salvandoEmprestimo&&!voosEmprestimo.length&&!erroEmprestimo&&<p className="text-sm">Nenhum voo compatível.</p>}
        {erroEmprestimo&&<p className="text-sm text-destructive">{erroEmprestimo}</p>}
        <DialogFooter><Button variant="outline" disabled={salvandoEmprestimo} onClick={()=>setEmprestimo(null)}>Cancelar</Button><Button disabled={salvandoEmprestimo||!voosEscolhidos.length} onClick={()=>void registrarEmprestimo()}>Registrar despesa sem rateio</Button></DialogFooter>
      </DialogContent>
    </Dialog>
</section>
  );
}
