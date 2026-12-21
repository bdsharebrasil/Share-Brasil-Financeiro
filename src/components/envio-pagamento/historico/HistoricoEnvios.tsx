import { TransientNotice } from "@/components/ui/transient-notice";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Folder,
  FolderOpen,
  History,
  Mail,
  RefreshCw,
  Search,
  SearchX,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EnvioPagamento, RascunhoEnvioPagamento } from "@/lib/colaborador-api";
import {
  agruparHistorico,
  agruparHistoricoPorAeronave,
  agruparHistoricoPorMes,
  dataHistorico,
  moeda,
  normalizarBusca,
  prepararHistorico,
  registro,
} from "./history-model";
import type { FiltroHistorico, GrupoHistorico, ItemHistorico } from "./history-model";
import { useNomesCotistas } from "./useNomesCotistas";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

export interface HistoricoEnviosProps {
  envios: EnvioPagamento[];
  focarId?: string | null;
  rascunhos: RascunhoEnvioPagamento[];
  aeronaves?: Array<{ id: string; matricula_registro: string }>;
  carregando: boolean;
  erro?: string;
  rotuloTipo: (tipo: EnvioPagamento["tipo"]) => string;
  restauracaoId?: string | null;
  conversaoId?: string | null;
  restaurandoRascunho?: boolean;
  excluindoRascunhoId?: string | null;
  onVoltar: () => void;
  onAtualizar: () => void | Promise<void>;
  onAbrirPendente: (envio: EnvioPagamento) => void | Promise<void>;
  onEnviarEmailPendente: (envio: EnvioPagamento) => void | Promise<void>;
  onRecuperarConversao: (envio: EnvioPagamento) => void | Promise<void>;
  onContinuarRascunho: (rascunho: RascunhoEnvioPagamento) => void | Promise<void>;
  onExcluirRascunho: (rascunho: RascunhoEnvioPagamento) => void;
}

const FILTROS: Array<{ id: FiltroHistorico; nome: string }> = [
  { id: "todos", nome: "Todos" },
  { id: "pendente", nome: "Pendentes" },
  { id: "pago", nome: "Pagos" },
  { id: "cancelado", nome: "Cancelados" },
];

const painel =
  "rounded-[var(--app-card-radius)] border border-[hsl(var(--card-border))] bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))] shadow-[var(--gestor-painel-relevo)]";

function Badge({ item }: { item: ItemHistorico }) {
  const tone =
    item.situacao === "pago"
      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : item.situacao === "cancelado"
        ? "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300"
        : "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-300";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap ${tone}`}>
      {item.status}
    </span>
  );
}

function EmailBadge({
  item,
  disabled,
  onEnviar,
}: {
  item: ItemHistorico;
  disabled: boolean;
  onEnviar: (envio: EnvioPagamento) => void | Promise<void>;
}) {
  if (item.emailEnviado) {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
        E-mail enviado
      </span>
    );
  }
  if (item.programacaoFeita && item.envio) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => void onEnviar(item.envio!)}
        className="inline-flex cursor-pointer items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-2.5 py-0.5 text-[11px] font-bold text-[hsl(var(--foreground))] hover:bg-[hsl(var(--secondary))] disabled:opacity-50"
      >
        E-mail pendente · Enviar
      </button>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-2.5 py-0.5 text-[11px] font-bold text-[hsl(var(--muted-foreground))]">
      E-mail pendente
    </span>
  );
}

function Info({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-bold text-[hsl(var(--muted-foreground))]">{titulo}</dt>
      <dd className="mt-0.5 text-xs font-extrabold text-[hsl(var(--foreground))]">{children || "Não informado"}</dd>
    </div>
  );
}

function Evento({
  icone,
  titulo,
  detalhe,
  tom = "neutro",
}: {
  icone: ReactNode;
  titulo: string;
  detalhe: string;
  tom?: "neutro" | "ok" | "erro";
}) {
  const border =
    tom === "ok"
      ? "border-emerald-500/35"
      : tom === "erro"
        ? "border-rose-500/35"
        : "border-[hsl(var(--border))]";
  return (
    <li className={`flex items-start gap-2.5 rounded-xl border ${border} bg-[hsl(var(--muted))]/50 p-2.5`}>
      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))]" aria-hidden="true">
        {icone}
      </span>
      <div className="min-w-0">
        <strong className="block text-xs font-extrabold">{titulo}</strong>
        <p className="mt-0.5 text-[11px] font-semibold text-[hsl(var(--muted-foreground))]">{detalhe}</p>
      </div>
    </li>
  );
}

function Detalhe({
  item,
  props,
  onFechar,
}: {
  item: ItemHistorico;
  props: HistoricoEnviosProps;
  onFechar: () => void;
}) {
  const tituloId = useId();
  const ocupado = Boolean(
    props.restauracaoId || props.restaurandoRascunho || props.conversaoId || props.excluindoRascunhoId,
  );
  const restaurando =
    item.envio?.id === props.restauracaoId || (item.origem === "rascunho" && props.restaurandoRascunho);
  const rotulo = props.rotuloTipo(item.tipo as EnvioPagamento["tipo"]) || "Programação de pagamento";
  const fonte = registro(item.envio);
  const recuperar =
    item.envio &&
    item.tipo === "cliente" &&
    item.situacao === "pendente" &&
    !item.lancamentoId &&
    (item.status === "Programação feita" ||
      fonte.conversao_pendente === true ||
      Boolean(fonte.erro_conversao));

  return (
    <article className={`${painel} space-y-4 p-5`} aria-labelledby={tituloId}>
      <header className="space-y-2 border-b border-[hsl(var(--border))] pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            {rotulo}
          </span>
          <Button type="button" variant="outline" size="icon" className="size-8" onClick={onFechar} aria-label="Fechar detalhes">
            <X size={15} />
          </Button>
        </div>
        <Badge item={item} />
        <h2 id={tituloId} data-history-detail tabIndex={-1} className="text-base font-extrabold leading-snug focus:outline-none">
          {item.descricao}
        </h2>
        <p className="text-xs font-bold text-[hsl(var(--muted-foreground))]">
          {item.cliente} · {item.fornecedor}
        </p>
        <p className="text-xl font-extrabold tabular-nums">{moeda(item.valorCentavos)}</p>
        {item.origem === "rascunho" && item.envioVinculado && (
          <p className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-3 py-2 text-xs font-semibold">
            Vinculado a uma programação já criada. Este valor não é somado novamente no histórico.
          </p>
        )}
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Info titulo="Responsável">{item.responsavel}</Info>
        <Info titulo={item.origem === "rascunho" ? "Atualizado em" : "Criado em"}>
          {dataHistorico(item.origem === "rascunho" ? item.atualizadoEm : item.criadoEm, true)}
        </Info>
        <Info titulo="Emissão">{dataHistorico(item.emissao)}</Info>
        <Info titulo="Vencimento">{dataHistorico(item.vencimento)}</Info>
        <Info titulo="Destino">
          {item.tipo === "cliente" ? "Caixa Cliente" : item.tipo === "reembolso" ? "Caixa Share + reembolso" : "Caixa Share"}
        </Info>
        <Info titulo={item.origem === "rascunho" ? "Etapa salva" : "Pagamento"}>
          {item.origem === "rascunho" ? `Etapa ${item.etapa + 1}` : dataHistorico(item.pagamento)}
        </Info>
        {item.origem === "envio" && (
          <Info titulo="E-mail">
            <EmailBadge item={item} disabled={ocupado} onEnviar={props.onEnviarEmailPendente} />
          </Info>
        )}
        {item.categoria && <Info titulo="Categoria">{item.categoria}</Info>}
        {item.aeronave && <Info titulo="Aeronave">{item.aeronave}</Info>}
      </dl>

      {item.observacoes && (
        <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50 p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            Observações
          </p>
          <p className="mt-1 whitespace-pre-wrap text-xs font-semibold">{item.observacoes}</p>
        </div>
      )}

      <section className="space-y-2" aria-label="Trilha da programação">
        <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
          Trilha da programação
        </h3>
        <ol className="space-y-2">
          {item.origem === "rascunho" ? (
            <Evento
              icone={<FileText size={15} />}
              titulo={item.status === "E-mail pendente" ? "Envio de e-mail em andamento" : "Rascunho salvo"}
              detalhe={`${dataHistorico(item.atualizadoEm, true)} · etapa ${item.etapa + 1}`}
            />
          ) : (
            <Evento
              icone={<FileText size={15} />}
              titulo={item.lancamentoId ? "Programação feita" : "Programação criada"}
              detalhe={`${dataHistorico(item.criadoEm, true)} · ${item.responsavel}`}
            />
          )}
          {item.lancamentoId && (
            <Evento
              icone={<Send size={15} />}
              titulo="Lançamento financeiro vinculado"
              detalhe={item.tipo === "cliente" ? "Registro vinculado no fluxo do cliente." : "Registro vinculado no fluxo da Share."}
            />
          )}
          {item.emailEnviado && (
            <Evento
              icone={<Mail size={15} />}
              titulo="E-mail enviado"
              detalhe={[item.emailDestinatario, item.emailEm ? dataHistorico(item.emailEm, true) : "Envio confirmado no registro"]
                .filter(Boolean)
                .join(" · ")}
            />
          )}
          {item.origem === "envio" && !item.emailEnviado && (
            <Evento icone={<Mail size={15} />} titulo="E-mail não enviado" detalhe="A programação foi registrada sem envio de e-mail." />
          )}
          {item.situacao === "pendente" && (
            <Evento
              icone={<Clock3 size={15} />}
              titulo={item.status === "Em aprovação" ? "Aguardando aprovação" : "Programação pendente"}
              detalhe={item.vencimento ? `Vencimento em ${dataHistorico(item.vencimento)}.` : "Aguardando atualização do financeiro."}
            />
          )}
          {item.situacao === "pago" && (
            <Evento
              icone={<CheckCircle2 size={15} />}
              titulo="Pagamento feito"
              detalhe={item.pagamento ? dataHistorico(item.pagamento, true) : "Status de quitação informado pelo financeiro."}
              tom="ok"
            />
          )}
          {item.situacao === "cancelado" && (
            <Evento
              icone={<XCircle size={15} />}
              titulo={item.status}
              detalhe={item.observacoes || "Situação informada no registro financeiro."}
              tom="erro"
            />
          )}
        </ol>
      </section>

      {(item.rascunho || (item.envio && item.situacao === "pendente")) && (
        <footer className="flex flex-wrap gap-2 border-t border-[hsl(var(--border))] pt-3.5">
          {item.rascunho && (
            <>
              <Button type="button" disabled={ocupado} onClick={() => item.rascunho && void props.onContinuarRascunho(item.rascunho)}>
                {restaurando ? <Loader2 className="animate-spin" size={15} /> : <ArrowRight size={15} />}
                Continuar rascunho
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={ocupado}
                onClick={() => item.rascunho && props.onExcluirRascunho(item.rascunho)}
              >
                <Trash2 size={14} />
                Excluir rascunho
              </Button>
            </>
          )}
          {item.envio && item.situacao === "pendente" && (
            <Button type="button" disabled={ocupado} onClick={() => item.envio && void props.onAbrirPendente(item.envio)}>
              {restaurando ? <Loader2 className="animate-spin" size={15} /> : <ArrowRight size={15} />}
              Abrir programação
            </Button>
          )}
          {recuperar && (
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => item.envio && void props.onRecuperarConversao(item.envio)}>
              {props.conversaoId === item.envio?.id ? <Loader2 className="animate-spin" size={14} /> : <RefreshCw size={14} />}
              Recuperar rateio
            </Button>
          )}
        </footer>
      )}
    </article>
  );
}

function Pasta({
  grupo,
  aberto,
  onAlternar,
  onAbrirAeronave,
  selecao,
  onSelecionar,
  onEnviarEmailPendente,
  emailPendenteOcupado,
  uid,
  detalhe,
}: {
  grupo: GrupoHistorico;
  aberto: boolean;
  onAlternar: () => void;
  onAbrirAeronave?: () => void;
  selecao: string | null;
  onSelecionar: (id: string) => void;
  onEnviarEmailPendente: (envio: EnvioPagamento) => void | Promise<void>;
  emailPendenteOcupado: boolean;
  uid: string;
  detalhe?: ReactNode;
}) {
  const painelId = useId();
  const navegacao = Boolean(onAbrirAeronave);
  return (
    <section className={`${painel} overflow-hidden`}>
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={navegacao ? undefined : aberto}
          aria-controls={navegacao ? undefined : painelId}
          aria-label={navegacao ? `Abrir histórico da aeronave ${grupo.nome}` : undefined}
          onClick={onAbrirAeronave ?? onAlternar}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[hsl(var(--table-row-hover))]"
        >
          <ChevronRight
            size={16}
            className={`shrink-0 text-[hsl(var(--muted-foreground))] transition-transform ${!navegacao && aberto ? "rotate-90" : ""}`}
            aria-hidden="true"
          />
          {!navegacao && aberto ? (
            <FolderOpen className="shrink-0 text-[hsl(var(--foreground))]" size={18} aria-hidden="true" />
          ) : (
            <Folder className="shrink-0 text-[hsl(var(--foreground))]" size={18} aria-hidden="true" />
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-extrabold">{grupo.nome}</span>
            <span className="text-[11px] font-bold text-[hsl(var(--muted-foreground))]">
              {grupo.itens.length} {grupo.itens.length === 1 ? "programação" : "programações"}
              {grupo.pendentes > 0 ? ` · ${grupo.pendentes} pendente${grupo.pendentes > 1 ? "s" : ""}` : ""}
            </span>
          </span>
          <span className="text-xs font-extrabold tabular-nums">{moeda(grupo.totalCentavos)}</span>
        </button>
      </h3>
      <div id={painelId} hidden={navegacao || !aberto}>
        <ul className="divide-y divide-[hsl(var(--table-line))] border-t border-[hsl(var(--table-line))]">
          {grupo.itens.map((item) => (
            <li key={item.id} className={selecao === item.id ? "bg-[hsl(var(--table-row-hover))]" : ""}>
              <button
                id={`${uid}-${item.id}`}
                type="button"
                aria-expanded={selecao === item.id}
                onClick={() => onSelecionar(item.id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[hsl(var(--table-row-hover))]"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-xs font-extrabold">{item.descricao}</span>
                  <span className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))]">{item.fornecedor}</span>
                  <span className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))]">
                    {item.origem === "rascunho" ? `Atualizado ${dataHistorico(item.atualizadoEm)}` : `Venc. ${dataHistorico(item.vencimento)}`} · {item.responsavel}
                  </span>
                  <span className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))]">{item.cliente}</span>
                  <span className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))]">
                    {item.documentos.length ? `Doc. ${item.documentos.join(" · ")}` : "Sem documento anexado"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <span className="text-xs font-extrabold tabular-nums">{moeda(item.valorCentavos)}</span>
                  <Badge item={item} />
                  {item.lancamentoId && <Send size={12} className="text-[hsl(var(--muted-foreground))]" aria-label="Lançamento vinculado" />}
                  <ChevronRight size={14} className="text-[hsl(var(--muted-foreground))]" aria-hidden="true" />
                </span>
              </button>
              {item.origem === "envio" && (
                <div className="px-4 pb-2.5">
                  <EmailBadge item={item} disabled={emailPendenteOcupado} onEnviar={onEnviarEmailPendente} />
                </div>
              )}
              {selecao === item.id && <div className="px-3 pb-3 lg:hidden">{detalhe}</div>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HistoricoEnvios(props: HistoricoEnviosProps) {
  const [aba, setAba] = useState<"historico" | "rascunhos">("historico");
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroHistorico>("todos");
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());
  const [fechadosNaBusca, setFechadosNaBusca] = useState<Set<string>>(() => new Set());
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const uid = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const cabecalho = useRef<HTMLHeadingElement>(null);
  const nomesCotistas = useNomesCotistas(props.envios, props.rascunhos);
  const matriculasAeronaves = useMemo(
    () => Object.fromEntries((props.aeronaves ?? []).map((aeronave) => [aeronave.id, aeronave.matricula_registro])),
    [props.aeronaves],
  );
  const { historico, rascunhos } = useMemo(
    () => prepararHistorico(props.envios, props.rascunhos, nomesCotistas, matriculasAeronaves),
    [props.envios, props.rascunhos, nomesCotistas, matriculasAeronaves],
  );
  const registrosAba = aba === "historico" ? historico : rascunhos;
  const origem = aeronaveSelecionada ? registrosAba.filter((item) => item.aeronaveGrupoId === aeronaveSelecionada) : registrosAba;
  const termo = normalizarBusca(busca);
  const pesquisados = useMemo(() => origem.filter((item) => !termo || item.busca.includes(termo)), [origem, termo]);
  const contagens = useMemo(() => {
    const counts: Record<FiltroHistorico, number> = { todos: pesquisados.length, pendente: 0, pago: 0, cancelado: 0, outro: 0, rascunho: 0 };
    pesquisados.forEach((item) => counts[item.situacao]++);
    return counts;
  }, [pesquisados]);
  const visiveis = useMemo(() => pesquisados.filter((item) => filtro === "todos" || item.situacao === filtro), [pesquisados, filtro]);
  const aeronaves = useMemo(() => agruparHistoricoPorAeronave(historico), [historico]);
  const aeronaveAtual = aeronaves.find((grupo) => grupo.id === aeronaveSelecionada);
  const grupos = useMemo(
    () =>
      aeronaveSelecionada && aba === "historico"
        ? agruparHistoricoPorMes(visiveis)
        : aba === "historico"
          ? agruparHistoricoPorAeronave(visiveis)
          : agruparHistorico(visiveis),
    [visiveis, aeronaveSelecionada, aba],
  );
  const selecao = visiveis.find((item) => item.id === selecionado) ?? null;
  const filtrosAtivos = Boolean(termo || filtro !== "todos");

  useEffect(() => {
    if (!props.focarId) return;
    const item = historico.find((registro) => registro.id === props.focarId);
    if (!item) return;
    setAba("historico");
    setAeronaveSelecionada(item.aeronaveGrupoId || null);
    setFiltro("todos");
    setBusca("");
    setSelecionado(item.id);
  }, [props.focarId, historico]);

  useEffect(() => {
    setFechadosNaBusca(new Set());
  }, [termo, filtro, aba]);

  useEffect(() => {
    if (!selecionado) return;
    const frame = requestAnimationFrame(() => {
      const titulo = Array.from(raiz.current?.querySelectorAll<HTMLElement>("[data-history-detail]") ?? []).find(
        (elemento) => elemento.getClientRects().length > 0,
      );
      titulo?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selecionado]);

  const alternar = (id: string) => {
    const atualizar = (atuais: Set<string>) => {
      const proximos = new Set(atuais);
      proximos.has(id) ? proximos.delete(id) : proximos.add(id);
      return proximos;
    };
    if (filtrosAtivos) setFechadosNaBusca(atualizar);
    else setAbertos(atualizar);
    if (selecao && grupos.find((grupo) => grupo.id === id)?.itens.some((item) => item.id === selecao.id)) setSelecionado(null);
  };
  const selecionar = (id: string) => setSelecionado((atual) => (atual === id ? null : id));
  const fecharDetalhe = () => {
    const anterior = selecionado;
    setSelecionado(null);
    requestAnimationFrame(() => document.getElementById(`${uid}-${anterior}`)?.focus({ preventScroll: true }));
  };
  const abrirAeronave = (id: string) => {
    setAeronaveSelecionada(id);
    setBusca("");
    setFiltro("todos");
    setSelecionado(null);
  };
  const voltarAeronaves = () => {
    setAeronaveSelecionada(null);
    setSelecionado(null);
  };
  const trocarAba = (proxima: "historico" | "rascunhos") => {
    setAba(proxima);
    setAeronaveSelecionada(null);
    setFiltro("todos");
    setSelecionado(null);
  };
  const limpar = () => {
    setBusca("");
    setFiltro("todos");
    setSelecionado(null);
  };
  const detalhe = selecao ? <Detalhe item={selecao} props={props} onFechar={fecharDetalhe} /> : null;
  const filtros: Array<{ id: FiltroHistorico; nome: string }> =
    contagens.outro > 0 ? [...FILTROS, { id: "outro", nome: "Outros" }] : FILTROS;

  return (
    <div className="min-w-0 space-y-4" ref={raiz} aria-busy={props.carregando}>
      <header className={`${painel} flex flex-wrap items-center gap-3 px-4 py-3.5`}>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={aeronaveSelecionada ? voltarAeronaves : props.onVoltar}
          aria-label={aeronaveSelecionada ? "Voltar para lista de aeronaves" : "Voltar para programar pagamento"}
        >
          <ArrowLeft size={17} />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 ref={cabecalho} tabIndex={-1} className="text-xl font-extrabold tracking-tight focus:outline-none md:text-2xl">
            {aeronaveSelecionada ? aeronaveAtual?.nome ?? "Histórico da aeronave" : "Histórico de lançamentos"}
          </h1>
          {aeronaveSelecionada && <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">Envios por mês e ano</p>}
        </div>
        <Button type="button" variant="outline" onClick={() => void props.onAtualizar()} disabled={props.carregando}>
          <RefreshCw size={15} className={props.carregando ? "animate-spin" : ""} />
          Atualizar
        </Button>
      </header>

      {!aeronaveSelecionada && (
        <nav className="app-segmented w-fit max-w-full" aria-label="Seção de pagamentos">
          <button
            type="button"
            aria-current={aba === "historico" ? "page" : undefined}
            onClick={() => trocarAba("historico")}
            className={aba === "historico" ? "is-active" : ""}
          >
            <History size={15} className="mr-1.5 inline" />
            Histórico <span className="ml-1 rounded-full bg-[hsl(var(--muted))] px-1.5 py-0.5 text-[11px] tabular-nums">{historico.length}</span>
          </button>
          <button
            type="button"
            aria-current={aba === "rascunhos" ? "page" : undefined}
            onClick={() => trocarAba("rascunhos")}
            className={aba === "rascunhos" ? "is-active" : ""}
          >
            <FileText size={15} className="mr-1.5 inline" />
            Rascunhos <span className="ml-1 rounded-full bg-[hsl(var(--muted))] px-1.5 py-0.5 text-[11px] tabular-nums">{rascunhos.length}</span>
          </button>
        </nav>
      )}

      <section className={`${painel} space-y-3 p-4`} aria-label="Buscar e filtrar">
        <div className="app-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(event) => {
              setBusca(event.target.value);
              setSelecionado(null);
            }}
            placeholder={
              aeronaveSelecionada
                ? "Buscar no histórico desta aeronave"
                : "Buscar por aeronave, cliente, fornecedor ou responsável"
            }
            aria-label="Buscar programações de pagamento"
          />
          {busca && (
            <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca" className="text-[hsl(var(--muted-foreground))]">
              <X size={15} />
            </button>
          )}
        </div>

        {aba === "historico" && (
          <div className="hp-status-tabs" aria-label="Situação">
  {filtros.map((opcao) => (
    <button
      type="button"
      key={opcao.id}
      data-status={opcao.id}
      className="hp-status-tab"
      aria-pressed={filtro === opcao.id}
      onClick={() => {
        setFiltro(opcao.id);
        setSelecionado(null);
      }}
    >
      {opcao.nome}
      <span>{contagens[opcao.id]}</span>
    </button>
  ))}
</div>
        )}

        <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))]" role="status" aria-live="polite">
          {visiveis.length} de {origem.length} {aba === "historico" ? "programações" : "rascunhos"}
          {aba === "rascunhos"
            ? " · Valores dos rascunhos não compõem o valor programado."
            : filtrosAtivos
              ? " · Filtros aplicados"
              : ""}
        </p>
      </section>

      {props.erro && (
        <TransientNotice status="error">
          <div className="app-alert app-alert--error flex flex-wrap items-center justify-between gap-3 font-bold" role="alert">
            <span>{props.erro}</span>
            <Button type="button" variant="outline" size="sm" disabled={props.carregando} onClick={() => void props.onAtualizar()}>
              Tentar novamente
            </Button>
          </div>
        </TransientNotice>
      )}

      {props.carregando && origem.length === 0 ? (
        <div className={`${painel} grid place-items-center gap-2 py-12 text-center`} role="status">
          <Loader2 size={25} className="animate-spin" />
          <p className="text-sm font-semibold text-[hsl(var(--muted-foreground))]">Carregando histórico…</p>
        </div>
      ) : grupos.length === 0 ? (
        <div className={`${painel} grid place-items-center gap-2 py-12 text-center`}>
          <SearchX size={26} aria-hidden="true" />
          <h2 className="text-base font-extrabold">
            {filtrosAtivos
              ? "Nenhum resultado encontrado"
              : aeronaveSelecionada
                ? "Nenhuma programação para esta aeronave"
                : aba === "rascunhos"
                  ? "Nenhum rascunho em andamento"
                  : "Nenhuma programação registrada"}
          </h2>
          <p className="max-w-md text-xs font-semibold text-[hsl(var(--muted-foreground))]">
            {filtrosAtivos
              ? "Ajuste a busca ou os filtros para encontrar uma programação."
              : aeronaveSelecionada
                ? "Os envios desta aeronave aparecerão aqui."
                : aba === "rascunhos"
                  ? "Seus preenchimentos salvos aparecerão nesta seção."
                  : "Nenhuma programação registrada."}
          </p>
          {filtrosAtivos && (
            <Button type="button" variant="outline" onClick={limpar}>
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className={`grid gap-4 align-start ${selecao ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,.9fr)]" : ""}`}>
          <div className="min-w-0 space-y-3">
            {grupos.map((grupo) => (
              <Pasta
                key={grupo.id}
                grupo={grupo}
                aberto={filtrosAtivos ? !fechadosNaBusca.has(grupo.id) : abertos.has(grupo.id)}
                onAlternar={() => alternar(grupo.id)}
                onAbrirAeronave={aba === "historico" && !aeronaveSelecionada ? () => abrirAeronave(grupo.id) : undefined}
                selecao={selecao?.id ?? null}
                onSelecionar={selecionar}
                onEnviarEmailPendente={props.onEnviarEmailPendente}
                emailPendenteOcupado={Boolean(props.restauracaoId || props.restaurandoRascunho || props.conversaoId)}
                uid={uid}
                detalhe={detalhe}
              />
            ))}
          </div>
          {selecao && (
            <aside className="hidden lg:sticky lg:top-3 lg:block" aria-label="Detalhes da programação">
              {detalhe}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}