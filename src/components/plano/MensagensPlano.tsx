import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  FileText,
  History,
  Mail,
  MailOpen,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { Aviso } from "@/components/plano/AvisoPlano";
import { Secao, TituloPlano } from "@/components/plano/Secao";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePlnMensagens, type HistoricoPlnItem, type MensagemPln, type TipoMensagemPln } from "@/hooks/usePlnMensagens";
import { userFacingMessage } from "@/lib/errors";

const ROTULO_TIPO: Record<TipoMensagemPln, string> = {
  APROVACAO: "Plano aprovado",
  REJEICAO: "Rejeição / erro",
  AVISO: "Aviso do PLN",
  VALIDACAO: "Validação",
  ENVIO: "Envio confirmado",
  OUTRO: "Mensagem do PLN",
};

const CLASSE_TIPO: Record<TipoMensagemPln, string> = {
  APROVACAO: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  REJEICAO: "border-destructive/30 bg-destructive/10 text-destructive",
  AVISO: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  VALIDACAO: "border-primary/30 bg-primary/10 text-primary",
  ENVIO: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  OUTRO: "border-border bg-muted/50 text-muted-foreground",
};

function IconeTipo({ tipo }: { tipo: TipoMensagemPln }) {
  if (tipo === "APROVACAO" || tipo === "ENVIO") return <CheckCircle2 size={17} aria-hidden="true" />;
  if (tipo === "REJEICAO") return <XCircle size={17} aria-hidden="true" />;
  if (tipo === "AVISO") return <AlertTriangle size={17} aria-hidden="true" />;
  return <Bell size={17} aria-hidden="true" />;
}

function dataHora(valor: string | null | undefined) {
  if (!valor) return "—";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(data);
}

function resumoResposta(item: HistoricoPlnItem) {
  const resposta = item.resposta && typeof item.resposta === "object" ? (item.resposta as Record<string, unknown>) : null;
  if (!resposta) return item.status;
  const partes: string[] = [];
  if (typeof resposta.status === "string") partes.push(`Status SIGMA: ${resposta.status}`);
  if (Array.isArray(resposta.notificationMessages)) partes.push(...resposta.notificationMessages.map((m) => String(m)));
  if (Array.isArray(resposta.warnings)) partes.push(...resposta.warnings.map((w) => `Aviso: ${typeof w === "string" ? w : JSON.stringify(w)}`));
  if (typeof resposta.erro === "string") partes.push(resposta.erro);
  return partes.length ? partes.join(" · ") : item.status;
}

type Props = {
  ativo: boolean;
  aoVerAprovada?: (mensagem: MensagemPln) => void;
  aoAbrirPlano?: () => void;
};

export default function MensagensPlano({ ativo, aoVerAprovada, aoAbrirPlano }: Props) {
  const { mensagens, dlas, historico, carregando, erro, naoLidas, carregar, marcarLida, criarDla } = usePlnMensagens(ativo);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todas" | TipoMensagemPln>("todas");
  const [selecionada, setSelecionada] = useState<MensagemPln | null>(null);
  const [motivoDla, setMotivoDla] = useState("");
  const [gerandoDla, setGerandoDla] = useState(false);
  const [erroDla, setErroDla] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return mensagens.filter((item) => {
      if (filtro !== "todas" && item.tipo !== filtro) return false;
      if (!termo) return true;
      return `${item.titulo} ${item.texto} ${ROTULO_TIPO[item.tipo]}`.toLocaleLowerCase("pt-BR").includes(termo);
    });
  }, [busca, filtro, mensagens]);

  const podeGerarDla = (item: MensagemPln) => item.tipo === "APROVACAO" || item.tipo === "ENVIO";

  const abrirMensagem = (item: MensagemPln) => {
    setSelecionada(item);
    setMotivoDla("");
    setErroDla(null);
    setCopiado(false);
    if (item.status === "NAO_LIDA") void marcarLida(item.id);
  };

  const gerar = async () => {
    if (!selecionada) return;
    setGerandoDla(true);
    setErroDla(null);
    try {
      await criarDla(selecionada.id, motivoDla);
    } catch (error) {
      setErroDla(userFacingMessage(error, "Não foi possível gerar a DLA."));
    } finally {
      setGerandoDla(false);
    }
  };

  const copiarTexto = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <header className="plano-faixa-cabecalho plano-faixa-avulsa flex-1">
          <TituloPlano titulo="Mensagens de resposta do PLN" descricao="Aprovações, rejeições, avisos e envios · atualiza a cada 30 segundos" icone={Mail} />
        </header>
        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input aria-label="Buscar mensagens" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar nas mensagens" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary" />
          </div>
          <button type="button" onClick={() => void carregar()} disabled={carregando} className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-45">
            <RefreshCw size={14} className={carregando ? "animate-spin" : ""} aria-hidden="true" />
            {carregando ? "Atualizando…" : "Atualizar"}
          </button>
        </div>
      </div>

      {naoLidas > 0 && <Aviso>{naoLidas} {naoLidas === 1 ? "mensagem não lida" : "mensagens não lidas"} do PLN/SIGMA.</Aviso>}
      {erro && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <p>{erro}</p>
          <button type="button" onClick={() => void carregar()} className="mt-3 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-bold">Tentar novamente</button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar mensagens por tipo">
        {(["todas", "APROVACAO", "REJEICAO", "AVISO", "VALIDACAO", "ENVIO", "OUTRO"] as const).map((tipo) => (
          <button
            key={tipo}
            type="button"
            onClick={() => setFiltro(tipo)}
            aria-pressed={filtro === tipo}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${filtro === tipo ? "border-primary/35 bg-primary/15 text-primary" : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
          >
            {tipo === "todas" ? "Todas" : ROTULO_TIPO[tipo]}
            <span className="rounded bg-muted px-1.5 font-mono text-[10px]">
              {tipo === "todas" ? mensagens.length : mensagens.filter((item) => item.tipo === tipo).length}
            </span>
          </button>
        ))}
      </div>

      <Secao titulo="Caixa de mensagens" descricao="Respostas do PLN/SIGMA às validações e envios" icone={MailOpen}>
        {carregando && !mensagens.length ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-xl border border-border bg-muted/40" />)}
          </div>
        ) : !filtradas.length ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <MailOpen size={28} className="mx-auto text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold text-foreground">{mensagens.length ? "Nenhuma mensagem corresponde ao filtro." : "Nenhuma mensagem do PLN ainda."}</p>
            <p className="mt-1 text-xs text-muted-foreground">Valide ou envie um plano na aba Planejamento para a resposta aparecer aqui.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtradas.map((item) => (
              <button key={item.id} type="button" onClick={() => abrirMensagem(item)} className={`flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors sm:flex-row sm:items-center ${item.status === "NAO_LIDA" ? "border-primary/40 bg-primary/[.05] hover:border-primary/60" : "border-border bg-card hover:border-primary/50"}`}>
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${CLASSE_TIPO[item.tipo]}`}>
                  <IconeTipo tipo={item.tipo} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-sm font-bold text-foreground">{item.titulo}</span>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${CLASSE_TIPO[item.tipo]}`}>{ROTULO_TIPO[item.tipo]}</span>
                    {item.status === "NAO_LIDA" && <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">Não lida</span>}
                    {item.message_id && <span className="font-mono text-[11px] text-muted-foreground">Protocolo {item.message_id}</span>}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{item.texto}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <time>{dataHora(item.created_at)}</time>
                  <ChevronRight size={15} />
                </span>
              </button>
            ))}
          </div>
        )}
      </Secao>

      <Secao titulo="DLAs geradas" descricao="Mensagens de atraso (DLA) criadas a partir de planos aprovados" icone={Clock3}>
        {!dlas.length ? (
          <p className="text-sm text-muted-foreground">Nenhuma DLA gerada ainda. Abra uma mensagem de plano aprovado e use “Gerar DLA”.</p>
        ) : (
          <div className="space-y-3">
            {dlas.map((dla) => (
              <div key={dla.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-mono text-xs font-bold text-foreground">{dla.protocolo ? `Protocolo ${dla.protocolo}` : "DLA sem protocolo"}</span>
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">{dla.status}</span>
                  <time className="text-xs text-muted-foreground">{dataHora(dla.created_at)}</time>
                </div>
                <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded border border-border bg-muted/30 p-3 font-mono text-[11px] leading-relaxed">{dla.texto_dla}</pre>
                {dla.motivo && <p className="mt-2 text-xs text-muted-foreground">Motivo: {dla.motivo}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copiarTexto(dla.texto_dla)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 text-xs font-bold text-primary hover:bg-primary/10">
                    <Copy size={14} /> Copiar texto DLA
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          A DLA é gerada como rascunho a partir do plano aprovado. O envio à rede AFTN depende dos endpoints reais do SIGMA, ainda não capturados.
        </p>
      </Secao>

      <Secao titulo="Histórico de validações e envios" descricao="Registro completo das respostas do PLN/SIGMA" icone={History}>
        {!historico.length ? (
          <p className="text-sm text-muted-foreground">Nenhum registro de validação ou envio encontrado.</p>
        ) : (
          <div className="space-y-3">
            {historico.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><FileText size={17} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-xs font-bold uppercase text-foreground">{item.status}</span>
                    {item.message_id && <span className="font-mono text-[11px] text-muted-foreground">Protocolo {item.message_id}</span>}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{resumoResposta(item)}</span>
                </span>
                <time className="shrink-0 text-xs font-semibold text-muted-foreground">{dataHora(item.timestamp)}</time>
              </div>
            ))}
          </div>
        )}
      </Secao>

      <Dialog open={!!selecionada} onOpenChange={(aberto) => !aberto && setSelecionada(null)}>
        <DialogContent className="max-h-[min(85dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem))] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selecionada?.titulo} · {selecionada ? ROTULO_TIPO[selecionada.tipo] : ""}</DialogTitle>
          </DialogHeader>
          {selecionada && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <time>{dataHora(selecionada.created_at)}</time>
                {selecionada.message_id && <span className="font-mono">Protocolo {selecionada.message_id}</span>}
                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${CLASSE_TIPO[selecionada.tipo]}`}>{ROTULO_TIPO[selecionada.tipo]}</span>
              </div>

              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded border border-border bg-muted/30 p-3 font-mono text-xs leading-relaxed">{selecionada.texto}</pre>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copiarTexto(selecionada.texto)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 text-xs font-bold text-primary hover:bg-primary/10">
                  <Copy size={14} /> {copiado ? "Copiado" : "Copiar texto"}
                </button>
                {podeGerarDla(selecionada) && aoVerAprovada && (
                  <button type="button" onClick={() => { setSelecionada(null); aoVerAprovada(selecionada); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-bold text-foreground hover:bg-muted/50">
                    <FileText size={14} /> Ver plano aprovado
                  </button>
                )}
                {aoAbrirPlano && (
                  <button type="button" onClick={() => { setSelecionada(null); aoAbrirPlano(); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-bold text-foreground hover:bg-muted/50">
                    Ir ao planejamento
                  </button>
                )}
              </div>

              {podeGerarDla(selecionada) ? (
                <section className="space-y-3 rounded-lg border border-border bg-card p-3">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    <Clock3 size={14} /> Criar DLA deste plano aprovado
                  </h3>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-foreground/80">Motivo do atraso (opcional)</span>
                    <input value={motivoDla} onChange={(event) => setMotivoDla(event.target.value)} placeholder="Ex.: condições meteorológicas no destino" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary" />
                  </label>
                  {erroDla && <Aviso erro>{erroDla}</Aviso>}
                  <button type="button" onClick={() => void gerar()} disabled={gerandoDla} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45">
                    <Send size={15} /> {gerandoDla ? "Gerando DLA…" : "Gerar DLA"}
                  </button>
                  <p className="text-xs text-muted-foreground">A DLA será salva como rascunho na seção “DLAs geradas” acima, com o texto ICAO pronto para uso.</p>
                </section>
              ) : (
                <p className="text-xs text-muted-foreground">A DLA só pode ser criada a partir de uma mensagem de plano aprovado ou de envio confirmado.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
