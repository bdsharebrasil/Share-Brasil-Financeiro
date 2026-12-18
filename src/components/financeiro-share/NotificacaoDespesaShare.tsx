import { useCallback, useEffect, useMemo, useState } from "react";
import { userFacingMessage } from "@/lib/errors";
import { TaskNotificationStack, type TaskNotificationItem } from "@/components/ui/task-notification-stack";
import {
  agendarLembreteVencimentoDespesaShare,
  adiarNotificacaoDespesaShare,
  buscarNotificacoesDespesasShare,
  type NotificacaoDespesaShare as DespesaShare,
} from "@/lib/financeiro-share-api";

type Props = {
  habilitada: boolean;
  aoAbrirSolicitacoes: () => void;
};

function valorEmReais(valorCentavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valorCentavos / 100);
}

function dataLegivel(data: string | null) {
  if (!data) return "sem vencimento definido";
  const parsed = new Date(`${data.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? data : new Intl.DateTimeFormat("pt-BR").format(parsed);
}

export function NotificacaoDespesaShare({ habilitada, aoAbrirSolicitacoes }: Props) {
  const [despesas, setDespesas] = useState<DespesaShare[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [processandoId, setProcessandoId] = useState<string | null>(null);

  const atualizar = useCallback(async () => {
    try {
      const resposta = await buscarNotificacoesDespesasShare();
      setDespesas(resposta.despesas ?? []);
      setErro(null);
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível carregar as despesas a pagar da Share."));
    }
  }, []);

  useEffect(() => {
    if (!habilitada) {
      setDespesas([]);
      setErro(null);
      return;
    }

    void atualizar();
    const timer = window.setInterval(() => void atualizar(), 30_000);
    return () => window.clearInterval(timer);
  }, [atualizar, habilitada]);

  const lembrar = useCallback(async (despesa: DespesaShare) => {
    if (processandoId) return;
    setProcessandoId(despesa.id);
    setErro(null);
    try {
      await adiarNotificacaoDespesaShare(despesa.id);
      setDespesas((atuais) => atuais.filter((item) => item.id !== despesa.id));
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível atualizar esta notificação."));
    } finally {
      setProcessandoId(null);
    }
  }, [processandoId]);

  const configurarLembreteVencimento = useCallback(async (despesa: DespesaShare, diasAntes: 1 | 2 | 3) => {
    if (processandoId) throw new Error("Outra notificação está sendo atualizada.");
    setProcessandoId(despesa.id);
    setErro(null);
    try {
      await agendarLembreteVencimentoDespesaShare(despesa.id, diasAntes);
      setDespesas((atuais) => atuais.filter((item) => item.id !== despesa.id));
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível configurar o lembrete de vencimento."));
      throw error;
    } finally {
      setProcessandoId(null);
    }
  }, [processandoId]);

  const tarefas = useMemo<TaskNotificationItem[]>(() => despesas.map((despesa) => {
    const descricao = despesa.descricao?.trim() || despesa.lancamento_descricao?.trim() || "Sem descrição";
    const beneficiario = despesa.beneficiario || "Beneficiário não informado";
    const valor = valorEmReais(Number(despesa.valor_centavos) || 0);
    const vencimento = dataLegivel(despesa.data_vencimento);
    const aeronave = despesa.aeronave ? ` • Aeronave ${despesa.aeronave}` : "";

    return {
      id: despesa.id,
      title: `${descricao} · ${valor}`,
      subtitle: despesa.categoria_nome?.trim() || "Conta a pagar",
      metadata: `${beneficiario} • vence ${vencimento}${aeronave}`,
      primaryLabel: "Efetuar pagamento",
      secondaryLabel: "Lembrar em 30 min",
      dueDateReminderEnabled: Boolean(despesa.data_vencimento),
    };
  }), [despesas]);

  const despesaPorId = useMemo(() => new Map(despesas.map((despesa) => [despesa.id, despesa])), [despesas]);

  const tratarConclusao = useCallback(() => {
    aoAbrirSolicitacoes();
  }, [aoAbrirSolicitacoes]);

  const tratarAdiamento = useCallback((tarefa: TaskNotificationItem) => {
    const despesa = despesaPorId.get(tarefa.id);
    if (despesa) void lembrar(despesa);
  }, [despesaPorId, lembrar]);

  const tratarAgendamentoVencimento = useCallback((tarefa: TaskNotificationItem, diasAntes: 1 | 2 | 3) => {
    const despesa = despesaPorId.get(tarefa.id);
    if (despesa) return configurarLembreteVencimento(despesa, diasAntes);
  }, [despesaPorId, configurarLembreteVencimento]);

  const lembrarTodas = useCallback(async () => {
    const pendentes = [...despesas];
    if (!pendentes.length) return;
    setDespesas([]);
    setErro(null);
    const resultados = await Promise.allSettled(
      pendentes.map((despesa) => adiarNotificacaoDespesaShare(despesa.id)),
    );
    const falha = resultados.find((resultado) => resultado.status === "rejected");
    if (falha?.status === "rejected") {
      await atualizar();
      const falhas = resultados.filter((resultado) => resultado.status === "rejected").length;
      setErro(userFacingMessage(
        falha.reason,
        `Não foi possível adiar ${falhas} de ${pendentes.length} lembretes.`,
      ));
    }
  }, [atualizar, despesas]);

  if (!habilitada || (!tarefas.length && !erro)) return null;

  return (
    <aside
      className="fixed bottom-4 right-3 z-[1100] w-[min(400px,calc(100vw-24px))] sm:bottom-6 sm:right-6"
      aria-live="polite"
    >
      {erro && (
        <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-red-400/40 bg-[#171016] px-4 py-3 text-xs text-red-100 shadow-xl">
          <span>{erro}</span>
          <button type="button" onClick={() => void atualizar()} className="shrink-0 font-semibold underline underline-offset-2">
            Tentar novamente
          </button>
        </div>
      )}
      {tarefas.length > 0 && (
        <TaskNotificationStack
          tasks={tarefas}
          theme="auto"
          stackDepth={Math.min(4, tarefas.length)}
          enableSwipe
          soundEnabled
          showUndoToast={false}
          onCompleteTask={tratarConclusao}
          onSnoozeTask={tratarAdiamento}
          onScheduleDueReminder={tratarAgendamentoVencimento}
          onDismissTask={() => void lembrarTodas()}
          onDismissAll={() => void lembrarTodas()}
          dismissButtonLabel="Lembrar todas as despesas em 30 min"
          className="max-w-none"
        />
      )}
    </aside>
  );
}
