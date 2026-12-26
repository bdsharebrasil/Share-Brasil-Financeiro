import { AirplaneLoader } from "@/components/ui/airplane-loader";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Plane,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import "@/components/financeiro-design/baixa-dialog.css";
import { FlipCardFlow } from "@/components/financeiro-design/FlipCardFlow";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buscarContasBancariasHolding,
  abrirDocumentoFinanceiro,
  buscarMovimentosHoldingPendentes,
  darBaixaMovimentoHolding,
  formatarCentavos,
  formatarData,
  type ContaBancaria,
  type MovimentoHoldingPendente,
} from "@/lib/financeiro-share-api";
import { NovoMovimentoHoldingDialog } from "@/components/caixa-holding/NovoMovimentoHoldingDialog";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";

type MenuDockHolding = "LANCAMENTOS_MES" | "BANCO" | "ABERTOS";

interface FiltrosColunaHolding {
  movimento: string;
  holdingCotista: string;
  aeronave: string;
  dataRef: string;
  status: string;
}

const FILTROS_COLUNA_INICIAIS: FiltrosColunaHolding = {
  movimento: "",
  holdingCotista: "",
  aeronave: "",
  dataRef: "",
  status: "TODOS",
};

const ACEITOS_COMPROVANTE =
  "application/pdf,image/jpeg,image/png,image/apng,image/gif,image/webp,image/avif,image/bmp,image/svg+xml,image/x-icon,.pdf,.jpg,.jpeg,.png,.apng,.gif,.webp,.avif,.bmp,.svg,.ico";
const LIMITE_COMPROVANTE = 20 * 1024 * 1024;

function hojeLocal() {
  const agora = new Date();
  agora.setMinutes(agora.getMinutes() - agora.getTimezoneOffset());
  return agora.toISOString().slice(0, 10);
}

function mesAtualIso() {
  return hojeLocal().slice(0, 7);
}

function rotuloMes(mes: string) {
  if (!/^\d{4}-\d{2}$/.test(mes)) return mes;
  const nome = new Date(`${mes}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} ${mes.slice(0, 4)}`;
}

function deslocarMes(mes: string, delta: number) {
  const base = /^\d{4}-\d{2}$/.test(mes) ? mes : mesAtualIso();
  const d = new Date(`${base}-01T12:00:00`);
  d.setMonth(d.getMonth() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function rotuloStatus(status: string) {
  return String(status || "PENDENTE")
    .replace(/_/g, " ")
    .toLocaleUpperCase("pt-BR");
}

function ehStatusEmAberto(status: string) {
  const norm = String(status || "PENDENTE").trim().toUpperCase();
  return !["PAGO", "QUITADO", "RECEBIDO", "BAIXADO", "CANCELADO", "ESTORNADO"].includes(norm);
}

function ehStatusPago(status: string) {
  const norm = String(status || "").trim().toUpperCase();
  return ["PAGO", "QUITADO", "RECEBIDO", "BAIXADO"].includes(norm);
}

function movimentoEhEntrada(movimento: MovimentoHoldingPendente | null) {
  return ["ENTRADA", "APORTE", "ESTORNO", "REEMBOLSO"].includes(
    String(movimento?.fluxo ?? "").toUpperCase(),
  );
}

function ehAporte(movimento: MovimentoHoldingPendente) {
  const fluxo = String(movimento.fluxo ?? "").toUpperCase();
  const cat = String(movimento.categoria_nome ?? "").toUpperCase();
  return fluxo === "APORTE" || fluxo === "ENTRADA" || cat.includes("APORTE");
}

function dataReferenciaMovimento(movimento: MovimentoHoldingPendente) {
  const raw = movimento as unknown as Record<string, unknown>;
  return String(
    raw.data_pagamento ??
      raw.dataPagamento ??
      movimento.data_vencimento ??
      raw.data_lancamento ??
      raw.dataLancamento ??
      "",
  );
}

function documentosMovimento(movimento: MovimentoHoldingPendente) {
  return [
    { label: "Nota fiscal", numero: movimento.numero_nf, url: movimento.url_nf },
    { label: "Recibo", numero: movimento.numero_recibo, url: movimento.url_recibo },
    { label: "Boleto", numero: movimento.numero_boleto, url: movimento.url_boleto },
    {
      label: "Demonstrativo",
      numero: movimento.numero_demonstrativo,
      url: movimento.url_demonstrativo,
    },
    { label: "Documento", numero: movimento.numero_doc, url: movimento.url_doc },
    { label: "Comprovante", numero: null, url: movimento.comprovante_url },
  ].filter(
    (documento): documento is { label: string; numero: string | null | undefined; url: string } =>
      Boolean(documento.url),
  );
}

export function AbaMovimentosHolding() {
  const [movimentos, setMovimentos] = useState<MovimentoHoldingPendente[]>([]);
  const [contas, setContas] = useState<ContaBancaria[]>([]);

  // Navegação do Dock
  const [menuAtivo, setMenuAtivo] = useState<MenuDockHolding>("LANCAMENTOS_MES");

  // Filtros principais
  const [mes, setMes] = useState<string>(mesAtualIso);
  const [filtrarPorMes, setFiltrarPorMes] = useState<boolean>(true);
  const [socioFiltro, setSocioFiltro] = useState<string>("TODOS");
  const [busca, setBusca] = useState("");

  // Filtros por coluna
  const [filtrosColuna, setFiltrosColuna] =
    useState<FiltrosColunaHolding>(FILTROS_COLUNA_INICIAIS);

  // Estados de carregamento e baixa
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<MovimentoHoldingPendente | null>(null);
  const [data, setData] = useState(hojeLocal);
  const [contaId, setContaId] = useState("");
  const [pagamentoDireto, setPagamentoDireto] = useState(false);
  const [novoAberto, setNovoAberto] = useState(false);
  const [comprovanteArquivo, setComprovanteArquivo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [listaMovimentos, opcoes] = await Promise.all([
        buscarMovimentosHoldingPendentes(),
        buscarContasBancariasHolding(),
      ]);
      setMovimentos(listaMovimentos ?? []);
      setContas(opcoes ?? []);
      setContaId((atual) =>
        opcoes.some((item) => item.id === atual) ? atual : opcoes[0]?.id ?? "",
      );
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível carregar movimentos de holdings."));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  // Lista única de sócios para o filtro de sócio
  const opcoesSocios = useMemo(() => {
    const nomes = new Set<string>();
    for (const m of movimentos) {
      const socio = String(m.socio_nome ?? "").trim();
      if (socio) nomes.add(socio);
    }
    return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [movimentos]);

  // Opções de status para o filtro da coluna Status
  const opcoesStatus = useMemo(() => {
    const setStatus = new Set<string>();
    for (const m of movimentos) {
      setStatus.add(rotuloStatus(m.status));
    }
    return [...setStatus].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [movimentos]);

  // Filtra de acordo com o menu do Dock selecionado
  const movimentosPorMenu = useMemo(() => {
    return movimentos.filter((movimento) => {
      const dtRef = dataReferenciaMovimento(movimento);
      const pertenceAoMes = !filtrarPorMes || !mes || dtRef.slice(0, 7) === mes;

      if (menuAtivo === "LANCAMENTOS_MES") {
        return pertenceAoMes;
      }

      if (menuAtivo === "BANCO") {
        // Aportes e saídas da conta holding (pagos/baixados ou aportes/saídas no mês selecionado)
        const temContaOuPago =
          ehStatusPago(movimento.status) ||
          Boolean((movimento as unknown as Record<string, unknown>).conta_bancaria_id) ||
          Boolean((movimento as unknown as Record<string, unknown>).contaBancariaId);
        return pertenceAoMes && (temContaOuPago || ehAporte(movimento));
      }

      if (menuAtivo === "ABERTOS") {
        // Despesas em aberto (saídas pendentes)
        return !movimentoEhEntrada(movimento) && ehStatusEmAberto(movimento.status);
      }

      return true;
    });
  }, [movimentos, menuAtivo, mes, filtrarPorMes]);

  // Aplica filtro de sócio, busca geral e filtros de cada coluna
  const movimentosFiltrados = useMemo(() => {
    const termoBusca = busca.trim().toLocaleLowerCase("pt-BR");
    const colMov = filtrosColuna.movimento.trim().toLocaleLowerCase("pt-BR");
    const colHoldCot = filtrosColuna.holdingCotista.trim().toLocaleLowerCase("pt-BR");
    const colAero = filtrosColuna.aeronave.trim().toLocaleLowerCase("pt-BR");
    const colData = filtrosColuna.dataRef.trim().toLocaleLowerCase("pt-BR");
    const colStatus = filtrosColuna.status;

    return movimentosPorMenu.filter((movimento) => {
      if (socioFiltro !== "TODOS") {
        const socioAtual = String(movimento.socio_nome ?? "").trim();
        if (socioFiltro === "SEM_SOCIO") {
          if (socioAtual) return false;
        } else if (socioAtual !== socioFiltro) {
          return false;
        }
      }

      if (colStatus !== "TODOS" && rotuloStatus(movimento.status) !== colStatus) {
        return false;
      }

      const textoMovimento = [
        movimento.descricao,
        movimento.categoria_nome,
        movimento.fornecedor_nome,
        movimentoEhEntrada(movimento) ? "entrada aporte" : "saída saida",
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");

      if (colMov && !textoMovimento.includes(colMov)) return false;

      const textoHoldCot = [movimento.holding_nome, movimento.socio_nome]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      if (colHoldCot && !textoHoldCot.includes(colHoldCot)) return false;

      const textoAero = String(movimento.aeronave ?? "").toLocaleLowerCase("pt-BR");
      if (colAero && !textoAero.includes(colAero)) return false;

      const dtRaw = dataReferenciaMovimento(movimento);
      const dtFmt = dtRaw ? formatarData(dtRaw) : "";
      const textoData = `${dtRaw} ${dtFmt}`.toLocaleLowerCase("pt-BR");
      if (colData && !textoData.includes(colData)) return false;

      if (termoBusca) {
        const correspondeGeral = [
          movimento.descricao,
          movimento.categoria_nome,
          movimento.holding_nome,
          movimento.socio_nome,
          movimento.aeronave,
          movimento.fornecedor_nome,
          movimento.status,
          dtFmt,
        ].some((valor) => String(valor ?? "").toLocaleLowerCase("pt-BR").includes(termoBusca));
        if (!correspondeGeral) return false;
      }

      return true;
    });
  }, [movimentosPorMenu, socioFiltro, filtrosColuna, busca]);

  const resumoCards = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    let qtdEntradas = 0;
    let qtdSaidas = 0;

    for (const m of movimentosFiltrados) {
      if (movimentoEhEntrada(m)) {
        entradas += m.valor_centavos;
        qtdEntradas += 1;
      } else {
        saidas += m.valor_centavos;
        qtdSaidas += 1;
      }
    }

    return {
      totalCentavos: movimentosFiltrados.reduce((acc, m) => acc + m.valor_centavos, 0),
      entradas,
      saidas,
      saldo: entradas - saidas,
      qtdEntradas,
      qtdSaidas,
    };
  }, [movimentosFiltrados]);

  const temFiltroAtivo =
    busca.trim() !== "" ||
    socioFiltro !== "TODOS" ||
    filtrosColuna.movimento.trim() !== "" ||
    filtrosColuna.holdingCotista.trim() !== "" ||
    filtrosColuna.aeronave.trim() !== "" ||
    filtrosColuna.dataRef.trim() !== "" ||
    filtrosColuna.status !== "TODOS";

  function limparFiltros() {
    setBusca("");
    setSocioFiltro("TODOS");
    setFiltrosColuna(FILTROS_COLUNA_INICIAIS);
  }

  async function confirmarBaixa() {
    if (
      !alvo ||
      (!movimentoEhEntrada(alvo) && pagamentoDireto === false && !contaId) ||
      (movimentoEhEntrada(alvo) && !contaId)
    ) {
      return;
    }
    setSalvando(true);
    try {
      let comprovanteUrl = alvo.comprovante_url || undefined;
      if (comprovanteArquivo) {
        if (
          !tipoAnexoLancamentoPermitido(comprovanteArquivo) ||
          comprovanteArquivo.size > LIMITE_COMPROVANTE
        ) {
          throw new Error("Selecione um PDF ou imagem compatível de até 20 MB.");
        }
        comprovanteUrl = (
          await enviarAnexoDocumentoSaida(comprovanteArquivo, comprovanteArquivo.name, {
            origem: "lancamento",
            documentoId: alvo.id,
          })
        ).url;
      }
      await darBaixaMovimentoHolding(alvo.id, {
        dataPagamento: data,
        contaBancariaId: pagamentoDireto ? "" : contaId,
        formaPagamento: "TRANSFERENCIA",
        comprovanteUrl,
        caixaOrigem: "HOLDING",
        pagoDiretamente: pagamentoDireto && !movimentoEhEntrada(alvo),
      });
      toast.success(
        movimentoEhEntrada(alvo)
          ? "Recebimento e rateios da holding registrados."
          : "Pagamento e rateios da holding atualizados.",
      );
      setAlvo(null);
      setComprovanteArquivo(null);
      await carregar();
    } catch (cause) {
      toast.error(userFacingMessage(cause, "Não foi possível baixar o movimento da holding."));
    } finally {
      setSalvando(false);
    }
  }

  function abrirBaixa(movimento: MovimentoHoldingPendente) {
    setAlvo(movimento);
    setData(hojeLocal());
    setComprovanteArquivo(null);
    setContaId(contas.find((conta) => conta.holding_id === movimento.holding_id)?.id ?? "");
    setPagamentoDireto(false);
  }

  const tituloMenu =
    menuAtivo === "LANCAMENTOS_MES"
      ? `Lançamentos Mês${filtrarPorMes && mes ? ` · ${rotuloMes(mes)}` : ""}`
      : menuAtivo === "BANCO"
        ? "Banco · Aportes e Saídas da Conta Holding"
        : "Despesas em Aberto";

  const subtituloMenu =
    menuAtivo === "LANCAMENTOS_MES"
      ? "Visão unificada dos lançamentos da holding com filtros por mês, sócio e colunas."
      : menuAtivo === "BANCO"
        ? "Acompanhe aportes, entradas e saídas na conta bancária da holding."
        : "Despesas pendentes de pagamento nas holdings com baixa rápida.";

  return (
    <section
      className="min-w-0 space-y-4 pb-20 md:pb-16"
      aria-labelledby="holding-unificado-titulo"
      aria-busy={carregando}
    >
      {/* Cabeçalho padrão Lançamentos Unificados */}
      <header className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          
          <h2 id="holding-unificado-titulo" className="mt-1 text-base font-bold tracking-tight">
            {tituloMenu}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{subtituloMenu}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button size="sm" onClick={() => setNovoAberto(true)} className="h-9 gap-2">
            <Plus size={14} aria-hidden="true" />
            Novo lançamento
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void carregar()}
            disabled={carregando}
            className="h-9 gap-2"
          >
            <RefreshCw size={14} className={carregando ? "animate-spin" : ""} aria-hidden="true" />
            Atualizar
          </Button>
        </div>
      </header>

      {erro && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="min-w-0 break-words">{erro}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void carregar()}
            className="shrink-0 self-start sm:self-auto"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {/* Barra de filtros unificada: Mês + Sócio + Busca */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/80 p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Mês (igual ao padrão de Lançamentos Unificados) */}
          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => {
                setFiltrarPorMes(true);
                setMes((atual) => deslocarMes(atual, -1));
              }}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Mês anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <DateInput
              aria-label="Filtrar por mês"
              value={`${mes}-01`}
              onChange={(e) => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                  setFiltrarPorMes(true);
                  setMes(e.target.value.slice(0, 7));
                }
              }}
              className="h-8 w-[175px] border-0 bg-transparent px-2 py-1 text-xs font-semibold text-foreground shadow-none focus-visible:ring-0"
            />
            <button
              type="button"
              onClick={() => {
                setFiltrarPorMes(true);
                setMes((atual) => deslocarMes(atual, 1));
              }}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Próximo mês"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFiltrarPorMes((v) => !v)}
            className={`h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              filtrarPorMes
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
            title="Alternar entre filtrar pelo mês selecionado ou exibir todos os meses"
          >
            {filtrarPorMes ? "Mês ativo" : "Todos os meses"}
          </button>

          {/* Filtro de Sócio */}
          <Select value={socioFiltro} onValueChange={setSocioFiltro}>
            <SelectTrigger aria-label="Filtrar por sócio" className="h-9 w-[195px] bg-background text-xs">
              <SelectValue placeholder="Filtrar por sócio" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS">Todos os sócios</SelectItem>
              <SelectItem value="SEM_SOCIO">Sem sócio vinculado</SelectItem>
              {opcoesSocios.map((socio) => (
                <SelectItem key={socio} value={socio}>
                  {socio}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {temFiltroAtivo && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={limparFiltros}
              className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw size={13} />
              Limpar filtros
            </Button>
          )}
        </div>

        <div className="flex flex-1 items-center justify-between gap-3 lg:max-w-md">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">Buscar movimentos de holding</span>
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar movimento, holding, cotista, aeronave…"
              className="h-9 pl-9 text-xs"
            />
          </label>
          <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
            {carregando ? "Carregando…" : `${movimentosFiltrados.length} item(ns)`}
          </span>
        </div>
      </div>

      {/* Cards de resumo adaptados ao menu ativo */}
      {menuAtivo === "BANCO" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ArrowDownLeft size={17} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Aportes / Entradas (Conta Holding)
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {carregando ? "—" : formatarCentavos(resumoCards.entradas)}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <ArrowUpRight size={17} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Saídas (Conta Holding)
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {carregando ? "—" : formatarCentavos(resumoCards.saidas)}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-300">
                <Wallet size={17} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Saldo líquido no período
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {carregando ? "—" : formatarCentavos(resumoCards.saldo)}
                </p>
              </div>
            </div>
          </article>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <article className="rounded-xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-300">
                <Building2 size={17} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {menuAtivo === "ABERTOS" ? "Despesas em aberto" : "Lançamentos listados"}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {carregando ? "—" : movimentosFiltrados.length}
                </p>
              </div>
            </div>
          </article>
          <article className="rounded-xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-300">
                <Wallet size={17} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Valor listado
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {carregando ? "—" : formatarCentavos(resumoCards.totalCentavos)}
                </p>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Tabela com filtros em todas as colunas */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1040px] text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[9px] font-bold uppercase tracking-[.11em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Movimento</th>
                <th className="px-4 py-3">Holding / cotista</th>
                <th className="px-4 py-3">Aeronave</th>
                <th className="px-4 py-3">Vencimento / Data</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
              {/* Linha de filtros por coluna */}
              <tr className="border-t border-border/70 bg-background/70 font-normal normal-case tracking-normal">
                <th className="px-3 py-2">
                  <Input
                    value={filtrosColuna.movimento}
                    onChange={(e) =>
                      setFiltrosColuna((prev) => ({ ...prev, movimento: e.target.value }))
                    }
                    placeholder="Filtrar descrição, cat., aporte…"
                    aria-label="Filtrar coluna movimento"
                    className="h-7 text-[11px]"
                  />
                </th>
                <th className="px-3 py-2">
                  <Input
                    value={filtrosColuna.holdingCotista}
                    onChange={(e) =>
                      setFiltrosColuna((prev) => ({ ...prev, holdingCotista: e.target.value }))
                    }
                    placeholder="Filtrar holding ou sócio…"
                    aria-label="Filtrar coluna holding e cotista"
                    className="h-7 text-[11px]"
                  />
                </th>
                <th className="px-3 py-2">
                  <Input
                    value={filtrosColuna.aeronave}
                    onChange={(e) =>
                      setFiltrosColuna((prev) => ({ ...prev, aeronave: e.target.value }))
                    }
                    placeholder="Filtrar aeronave…"
                    aria-label="Filtrar coluna aeronave"
                    className="h-7 text-[11px]"
                  />
                </th>
                <th className="px-3 py-2">
                  <Input
                    value={filtrosColuna.dataRef}
                    onChange={(e) =>
                      setFiltrosColuna((prev) => ({ ...prev, dataRef: e.target.value }))
                    }
                    placeholder="Ex: 15/12 ou 2026-12…"
                    aria-label="Filtrar coluna data"
                    className="h-7 text-[11px]"
                  />
                </th>
                <th className="px-3 py-2 text-right text-[10px] text-muted-foreground tabular-nums">
                  {formatarCentavos(resumoCards.totalCentavos)}
                </th>
                <th className="px-3 py-2">
                  <select
                    aria-label="Filtrar coluna status"
                    value={filtrosColuna.status}
                    onChange={(e) =>
                      setFiltrosColuna((prev) => ({ ...prev, status: e.target.value }))
                    }
                    className="h-7 w-full rounded-md border border-input bg-background px-2 text-[11px] text-foreground outline-none focus:border-primary"
                  >
                    <option value="TODOS">Todos status</option>
                    {opcoesStatus.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </th>
                <th className="px-3 py-2 text-right">
                  {temFiltroAtivo && (
                    <button
                      type="button"
                      onClick={limparFiltros}
                      className="text-[10px] font-medium text-primary hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {carregando ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-muted-foreground">
                    <span className="flex flex-col items-center justify-center gap-2">
                      <AirplaneLoader size={80} label="Carregando movimentos" />
                      <span aria-hidden="true">Carregando movimentos…</span>
                    </span>
                  </td>
                </tr>
              ) : movimentosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-muted-foreground">
                    {movimentosPorMenu.length
                      ? "Nenhum movimento corresponde aos filtros aplicados."
                      : "Nenhum movimento encontrado para este menu."}
                  </td>
                </tr>
              ) : (
                movimentosFiltrados.map((movimento) => {
                  const isEntrada = movimentoEhEntrada(movimento);
                  const dtRef = dataReferenciaMovimento(movimento);
                  const docs = documentosMovimento(movimento);

                  return (
                    <tr key={movimento.id} className="transition-colors hover:bg-muted/25">
                      <td className="max-w-[300px] px-4 py-3.5">
                        <p className="truncate font-semibold text-foreground" title={movimento.descricao}>
                          {movimento.descricao}
                        </p>
                        <p className="mt-1 truncate text-[10px] text-muted-foreground">
                          {isEntrada ? "Entrada / Aporte" : "Saída"} ·{" "}
                          {movimento.fornecedor_nome || "Sem fornecedor"} ·{" "}
                          {movimento.categoria_nome || "Sem categoria"}
                        </p>
                        {docs.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {docs.map((documento) => (
                              <button
                                key={`${documento.label}-${documento.url}`}
                                type="button"
                                onClick={() => { void abrirDocumentoFinanceiro(documento.url).catch(() => toast.error("Não foi possível abrir o anexo.")); }}
                                className="inline-flex max-w-full items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[9px] text-primary hover:bg-muted"
                              >
                                <FileText size={11} />
                                {documento.label}
                                {documento.numero ? ` · ${documento.numero}` : ""}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium">
                          {movimento.holding_nome ?? "Holding não identificada"}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {movimento.socio_nome ?? "Cotista não identificado"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">{movimento.aeronave ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {dtRef ? formatarData(dtRef) : "—"}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                          isEntrada
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {isEntrada ? "+" : "-"}
                        {formatarCentavos(movimento.valor_centavos)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-amber-500/10 px-2.5 py-1 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                          {rotuloStatus(movimento.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {ehStatusEmAberto(movimento.status) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8"
                            onClick={() => abrirBaixa(movimento)}
                          >
                            {isEntrada ? "Receber" : "Dar baixa"}
                          </Button>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Concluído</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Versão mobile */}
        <div className="divide-y divide-border md:hidden">
          {carregando ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              <span className="flex flex-col items-center justify-center gap-2">
                      <AirplaneLoader size={80} label="Carregando movimentos" />
                      <span aria-hidden="true">Carregando movimentos…</span>
                    </span>
            </p>
          ) : movimentosFiltrados.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {movimentosPorMenu.length
                ? "Nenhum movimento corresponde aos filtros aplicados."
                : "Nenhum movimento encontrado para este menu."}
            </p>
          ) : (
            movimentosFiltrados.map((movimento) => {
              const isEntrada = movimentoEhEntrada(movimento);
              const dtRef = dataReferenciaMovimento(movimento);
              const docs = documentosMovimento(movimento);

              return (
                <article key={movimento.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold leading-5">
                        {movimento.descricao}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {isEntrada ? "Entrada / Aporte" : "Saída"} ·{" "}
                        {movimento.fornecedor_nome || "Sem fornecedor"} ·{" "}
                        {movimento.categoria_nome || "Sem categoria"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-1 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                      {rotuloStatus(movimento.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-[11px]">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                        <Building2 size={11} />
                        Holding / cotista
                      </p>
                      <p className="mt-1 break-words font-medium">
                        {movimento.holding_nome ?? "Holding não identificada"}
                      </p>
                      <p className="break-words text-muted-foreground">
                        {movimento.socio_nome ?? "Cotista não identificado"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                        <Plane size={11} />
                        Aeronave
                      </p>
                      <p className="mt-1 break-words font-medium">
                        {movimento.aeronave ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                        <CalendarDays size={11} />
                        Data / Vencimento
                      </p>
                      <p className="mt-1 font-medium">{dtRef ? formatarData(dtRef) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                        Valor do movimento
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums text-foreground">
                        {formatarCentavos(movimento.valor_centavos)}
                      </p>
                    </div>
                  </div>

                  {docs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {docs.map((documento) => (
                        <button
                          key={`${documento.label}-${documento.url}`}
                          type="button"
                          onClick={() => { void abrirDocumentoFinanceiro(documento.url).catch(() => toast.error("Não foi possível abrir o anexo.")); }}
                          className="inline-flex max-w-full items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] text-primary"
                        >
                          <FileText size={12} />
                          {documento.label}
                          {documento.numero ? ` · ${documento.numero}` : ""}
                        </button>
                      ))}
                    </div>
                  )}

                  {ehStatusEmAberto(movimento.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10 w-full"
                      onClick={() => abrirBaixa(movimento)}
                    >
                      {isEntrada ? "Registrar recebimento" : "Dar baixa"}
                    </Button>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Dock flutuante com os menus */}
      <nav
        aria-label="Menus rápidos da Holding"
        className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-700/70 bg-[rgb(8,17,32)] p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur [html:not(.dark)_&]:border-[rgb(16,19,25)] [html:not(.dark)_&]:bg-[rgb(5,5,10)]"
      >
        <button
          type="button"
          onClick={() => setMenuAtivo("LANCAMENTOS_MES")}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            menuAtivo === "LANCAMENTOS_MES"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Layers size={14} aria-hidden="true" />
          <span>Lançamentos Mês</span>
        </button>

        <button
          type="button"
          onClick={() => setMenuAtivo("BANCO")}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            menuAtivo === "BANCO"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Wallet size={14} aria-hidden="true" />
          <span>Banco</span>
        </button>

        <button
          type="button"
          onClick={() => setMenuAtivo("ABERTOS")}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            menuAtivo === "ABERTOS"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Building2 size={14} aria-hidden="true" />
          <span>Despesas em Aberto</span>
        </button>
      </nav>

      {/* Modal de baixa / recebimento */}
      <Dialog open={Boolean(alvo)} onOpenChange={(aberto) => { if (!aberto && !salvando) setAlvo(null); }}>
        <DialogContent className="despesas-theme baixa-dialog [&>button]:hidden" aria-busy={salvando} onEscapeKeyDown={event => { if (salvando) event.preventDefault(); }} onPointerDownOutside={event => { if (salvando) event.preventDefault(); }}>
          <DialogTitle className="sr-only">
            {movimentoEhEntrada(alvo)
              ? "Registrar recebimento da holding"
              : "Dar baixa no pagamento da holding"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {pagamentoDireto
              ? "Registre a despesa como paga diretamente pelo sócio, sem movimentar o caixa da holding."
              : "Confirme a entrada ou saída na conta bancária da própria Holding."}
          </DialogDescription>
          <FlipCardFlow
            ariaLabel="Cartão de baixa do Caixa Holding"
            appearance="baixa"
            kicker={`Caixa Holding · ${movimentoEhEntrada(alvo) ? "Entrada" : "Saída"}`}
            title={movimentoEhEntrada(alvo)
              ? "Registrar recebimento da holding"
              : "Dar baixa no pagamento da holding"}
            backTitle={movimentoEhEntrada(alvo) ? "Dados do recebimento" : "Dados da baixa"}
            frontActionLabel={movimentoEhEntrada(alvo)
              ? "Informar dados do recebimento"
              : "Informar dados da baixa"}
            onClose={() => setAlvo(null)}
            disabled={salvando}
            closeDisabled={salvando}
            front={
              <>
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-white/60">
                    {movimentoEhEntrada(alvo) ? "Entrada pendente" : "Saída pendente"}
                  </p>
                  <p className="break-words text-base font-semibold text-white">{alvo?.descricao}</p>
                  <p className="mt-1 text-sm text-white/60">{alvo?.holding_nome}</p>
                </div>
                <dl className="baixa-totais">
                  <div>
                    <dt className="text-muted-foreground">Valor do movimento</dt>
                    <dd className="mt-1 font-semibold">{formatarCentavos(alvo?.valor_centavos ?? 0)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Tipo</dt>
                    <dd className="mt-1 font-semibold">{movimentoEhEntrada(alvo) ? "Recebimento" : "Pagamento"}</dd>
                  </div>
                </dl>
                {pagamentoDireto && (
                  <p className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/70">
                    Registre a despesa como paga diretamente pelo sócio, sem movimentar o caixa da holding.
                  </p>
                )}
              </>
            }
            back={
              <>
                <fieldset disabled={salvando} className="baixa-body baixa-campos">
                  <div className="grid gap-2">
                    <Label htmlFor="holding-data">
                      {movimentoEhEntrada(alvo) ? "Data do recebimento" : "Data do pagamento"}
                    </Label>
                    <Input
                      id="holding-data"
                      type="date"
                      value={data}
                      onChange={(event) => setData(event.target.value)}
                    />
                  </div>
                  {!movimentoEhEntrada(alvo) && (
                    <div className="grid gap-2">
                      <Label htmlFor="holding-tipo-saida">Tipo de saída</Label>
                      <Select
                        value={pagamentoDireto ? "DIRETO" : "HOLDING"}
                        onValueChange={(value) => setPagamentoDireto(value === "DIRETO")}
                      >
                        <SelectTrigger id="holding-tipo-saida">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="HOLDING">Pagamento pela conta da holding</SelectItem>
                          <SelectItem value="DIRETO">Pagamento direto pela conta do sócio</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {(!pagamentoDireto || movimentoEhEntrada(alvo)) && (
                    <div className="grid gap-2">
                      <Label htmlFor="holding-conta">Conta bancária da holding</Label>
                      <Select value={contaId} onValueChange={setContaId}>
                        <SelectTrigger id="holding-conta">
                          <SelectValue placeholder="Selecione a conta" />
                        </SelectTrigger>
                        <SelectContent>
                          {contas
                            .filter((conta) => conta.holding_id === alvo?.holding_id)
                            .map((conta) => (
                              <SelectItem key={conta.id} value={conta.id}>
                                {conta.banco}
                                {conta.numero_conta ? ` · ${conta.numero_conta}` : ""}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <AnexosDinamicos inline className="baixa-campo-inteiro"
                    disabled={salvando}
                    file={comprovanteArquivo}
                    onFileChange={(file) => {
                      if (
                        file &&
                        (!tipoAnexoLancamentoPermitido(file) || file.size > LIMITE_COMPROVANTE)
                      ) {
                        toast.error("Selecione um PDF ou imagem compatível de até 20 MB.");
                        return;
                      }
                      setComprovanteArquivo(file);
                    }}
                    accept={ACEITOS_COMPROVANTE}
                    maxSizeMb={20}
                    label="Comprovante"
                    description="PDF ou imagem · até 20 MB"
                    existingUrl={alvo?.comprovante_url ?? null}
                    existingName={alvo?.comprovante_url ? "Comprovante já anexado" : null}
                    onView={(url) => { void abrirDocumentoFinanceiro(url).catch(() => toast.error("Não foi possível abrir o anexo.")); }}
                  />
                </fieldset>
                <DialogFooter className="mt-4 border-t border-border pt-3">
                  <Button variant="outline" onClick={() => setAlvo(null)}>
                    Cancelar
                  </Button>
                  <Button
                    disabled={salvando || (!pagamentoDireto && !contaId)}
                    onClick={() => void confirmarBaixa()}
                  >
                    <CheckCircle2 size={15} className="mr-2" />
                    {salvando
                      ? "Salvando…"
                      : movimentoEhEntrada(alvo)
                        ? "Confirmar recebimento"
                        : "Confirmar baixa"}
                  </Button>
                </DialogFooter>
              </>
            }
          />
        </DialogContent>
      </Dialog>

      <NovoMovimentoHoldingDialog
        aberto={novoAberto}
        aoFechar={() => setNovoAberto(false)}
        aoSalvar={carregar}
      />
    </section>
  );
}
