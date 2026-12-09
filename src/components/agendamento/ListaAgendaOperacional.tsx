import { ChevronRight, Radio } from "lucide-react";
import { useState, lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { buscarHistoricoRastreio, type SolicitacaoVooInterna, type VooEmOperacao } from "@/lib/colaborador-api";
import { combinarTrilhas, vooComSinalNoAr } from "@/lib/rastreio";
import { emVooAgenda, horaAgenda, statusOperacionalAgenda, statusLinhaAgenda } from "./agendaOperacionalModel";
import { AnimatedBadge, type AnimatedBadgeStatus } from "@/components/motion/animated-badge";
import { operacaoAbertaAgenda } from "./agendamentoFluxo";
import { botaoAgenda, cardAgenda } from "./AgendamentoShell";

const MapaAoVivo = lazy(() => import("@/components/dashboard/operacoes/VooEmOperacaoMapa"));

export function StatusAgenda({ item, trecho = false, operacao, ocultarJornadaEncerrada = false }: { item: SolicitacaoVooInterna; trecho?: boolean; operacao?: SolicitacaoVooInterna; ocultarJornadaEncerrada?: boolean }) {
  const status = trecho ? statusLinhaAgenda(item, operacao ?? item) : statusOperacionalAgenda(item);
  const jornadaEncerrada = !item.solicitacao_origem_id && Number(item.jornadas_encerradas || 0) > 0 && Number(item.jornadas_abertas || 0) === 0;
  const [rotulo, cor]: [string, AnimatedBadgeStatus] = status === "jornada_encerrada" || status === "em_solo" && jornadaEncerrada ? ["Jornada encerrada", "success"] :
    status === "trecho_encerrado" ? ["Jornada encerrada", "success"] :
    emVooAgenda(item) ? ["Em voo", "info"] :
    status === "em_solo" ? ["Em solo", "info"] :
    status === "acionado" ? ["Acionado", "info"] :
    status === "pendente" ? ["Pendente", "warning"] :
    operacaoAbertaAgenda(item) ? ["Em operação", "info"] :
    ["aprovada", "aprovado", "confirmada", "confirmado", "escalada", "escalado"].includes(status) ? [item.piloto_id || item.piloto_nome || item.copiloto_id || item.copiloto_nome ? "Escalado" : "Aprovado", "success"] :
    status === "concluida" || status === "encerrada" ? ["Encerrado", "neutral"] :
    status === "reprovada" ? ["Recusado", "danger"] :
    status === "cancelada" ? ["Cancelado", "danger"] :
    [status.replace(/_/g, " ").replace(/^./, (letra) => letra.toUpperCase()), "neutral"];
  if (ocultarJornadaEncerrada && rotulo === "Jornada encerrada") return null;
  const ajusteJornadaEncerrada = rotulo === "Jornada encerrada" ? "mx-px my-[7px] px-[17px] py-1 justify-center border-[rgba(20,102,79,1)] bg-[rgba(124,219,175,1)] text-[10px] font-semibold" : undefined;
  return <AnimatedBadge size="sm" status={cor} contentKey={rotulo} className={ajusteJornadaEncerrada}>{rotulo}</AnimatedBadge>;
}

export function IndicadoresAgenda({ valores }: { valores: { rotulo: string; valor: string | number }[] }) {
  return <dl className="grid grid-cols-2 gap-[27px] sm:grid-cols-4">
    {valores.map(({ rotulo, valor }) => <div key={rotulo} className={cardAgenda + " px-3 py-2.5 sm:px-4"}>
      <dt className="text-xs font-medium text-muted-foreground">{rotulo}</dt>
      <dd className="text-xl font-bold tracking-tight tabular-nums">{valor}</dd>
    </div>)}
  </dl>;
}

export function AoVivoAgenda({ voos, carregando, erro, atualizado, itens, aoAbrir }: { voos: VooEmOperacao[]; carregando: boolean; erro: string | null; atualizado: string | null; itens: SolicitacaoVooInterna[]; aoAbrir: (v: SolicitacaoVooInterna) => void }) {
  const [id, setId] = useState<string | null>(null);
  const operacoes = new Map<string, { voo?: VooEmOperacao; item?: SolicitacaoVooInterna }>(
    voos.map(voo => [voo.id, { voo, item: itens.find(item => item.id === voo.id) }]),
  );
  for (const item of itens) {
    if (!operacoes.has(item.id) && operacaoAbertaAgenda(item)) operacoes.set(item.id, { item });
  }
  const chave = id && operacoes.has(id) ? id : operacoes.keys().next().value;
  const selecionada = chave ? operacoes.get(chave) : undefined;
  const vivo = selecionada?.voo;
  const idHistorico = selecionada?.item?.id ?? (!vivo?.sem_agendamento ? vivo?.id : undefined);
  const historico = useQuery({
    queryKey: ["agenda-shell-rastreio", idHistorico],
    queryFn: () => buscarHistoricoRastreio(idHistorico!),
    enabled: Boolean(idHistorico && (vivo?.trilha?.length ?? 0) < 2),
    staleTime: 30_000,
    retry: 1,
  });
  const voo = vivo ? { ...vivo, trilha: combinarTrilhas(historico.data?.trilha, vivo.trilha) } : historico.data;
  const item = selecionada?.item;
  const sinal = Boolean(vivo && !erro && vooComSinalNoAr(vivo));
  const legendaSinal = sinal ? "Sinal ADS-B em voo"
    : voo?.rastreio_status === "atrasado" ? "Última posição recebida com atraso"
    : voo?.rastreio_status === "indisponivel" || erro ? "Provedor ADS-B indisponível"
    : voo?.rastreio_status === "sem_identificador" ? "Matrícula ou código ICAO ausente"
    : voo?.rastreio?.no_solo ? "Transponder em solo" : "Sem sinal ADS-B";

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><Radio size={17} aria-hidden /> Voos em operação</h2>
      {atualizado && <span className="text-xs text-muted-foreground">Rastreio atualizado às {horaAgenda(atualizado)}</span>}
    </div>
    {erro && <p role="alert" className="text-sm text-[color:var(--app-warning)]">Rastreio indisponível. Os horários registrados continuam na ficha do voo.</p>}
    {!selecionada ? <p className="py-10 text-center text-sm text-muted-foreground">
      {carregando ? "Carregando operações…" : "Nenhum voo em operação neste momento."}
    </p> : <div className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_minmax(0,3fr)]">
      <ul aria-label="Operações abertas" className="space-y-2">
        {[...operacoes].map(([operacaoId, registro]) => {
          const atual = registro.item;
          const rota = registro.voo ?? atual;
          return <li key={operacaoId}><button type="button" aria-pressed={operacaoId === chave}
            className="agenda-panel w-full space-y-1 p-3 text-left hover:bg-muted/30 aria-pressed:border-primary"
            onClick={() => setId(operacaoId)}>
            <strong className="block text-sm">{rota?.numero_voo || rota?.matricula_registro || "Voo sem número"}</strong>
            <span className="block text-xs text-muted-foreground">{rota?.origem || "—"} → {rota?.destino || "—"}</span>
            {atual && <StatusAgenda item={atual} />}
          </button></li>;
        })}
      </ul>
      <div className={cardAgenda + " min-w-0 space-y-3 p-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>{voo?.matricula_registro || item?.matricula_registro || "Aeronave não informada"}</strong>
            <p className="text-xs text-muted-foreground">{legendaSinal}</p>
          </div>
          {item && <button type="button" className={botaoAgenda} onClick={() => aoAbrir(item)}>
            Abrir operação <ChevronRight size={15} aria-hidden />
          </button>}
        </div>
        {voo?.gravacao_rastreio === "indisponivel" && <p role="alert" className="text-sm text-[color:var(--app-warning)]">O banco não confirmou a gravação do rastreio.</p>}
        {Boolean(voo?.trilha?.length) && <p className="text-xs text-muted-foreground">{voo?.trilha?.length} posições gravadas</p>}
        {voo && <Suspense fallback={<p role="status">Carregando mapa…</p>}>
          <MapaAoVivo key={voo.id} voo={voo} historico={!sinal} altura={400} priorizarRastreio modoInicial="terrestre" />
        </Suspense>}
      </div>
    </div>}
  </section>;
}
