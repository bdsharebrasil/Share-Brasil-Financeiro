import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Clock3, ReceiptText } from "lucide-react";
import { userFacingMessage } from "@/lib/errors";
import {
  adiarNotificacaoDespesaShare,
  buscarNotificacoesDespesasShare,
  type NotificacaoDespesaShare as DespesaShare,
} from "@/lib/financeiro-share-api";

type Props = {
  habilitada: boolean;
  aoAbrirConta: (id: string) => void;
};

function valorEmReais(valorCentavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valorCentavos / 100);
}

function dataLegivel(data: string | null) {
  if (!data) return "Sem vencimento definido";
  const parsed = new Date(`${data.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? data : new Intl.DateTimeFormat("pt-BR").format(parsed);
}

export function NotificacaoDespesaShare({ habilitada, aoAbrirConta }: Props) {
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

  async function lembrar(id: string, abrirConta: boolean) {
    if (processandoId) return;
    setProcessandoId(id);
    setErro(null);
    if (abrirConta) aoAbrirConta(id);
    try {
      await adiarNotificacaoDespesaShare(id);
      setDespesas((atuais) => atuais.filter((despesa) => despesa.id !== id));
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível adiar esta notificação."));
    } finally {
      setProcessandoId(null);
    }
  }

  if (!habilitada || (!despesas.length && !erro)) return null;

  const despesa = despesas[0];
  const descricao = despesa?.descricao || despesa?.lancamento_descricao || "Despesa Share";

  return (
    <aside className="fixed bottom-4 right-3 z-[1100] w-[min(420px,calc(100vw-24px))] sm:bottom-6 sm:right-6" aria-live="polite">
      {erro && (
        <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-red-400/40 bg-[#171016] px-4 py-3 text-xs text-red-100 shadow-xl">
          <span>{erro}</span>
          <button type="button" onClick={() => void atualizar()} className="shrink-0 font-semibold underline underline-offset-2">
            Tentar novamente
          </button>
        </div>
      )}
      {despesa && (
        <div className="relative pt-2">
          {despesas.length > 1 && <div aria-hidden="true" className="absolute inset-x-4 top-0 h-5 rounded-t-2xl border border-slate-600/70 bg-[#18212b]" />}
          <section className="relative overflow-hidden rounded-2xl border border-slate-600 bg-[#0c131c] p-4 text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,.5)] sm:p-5">
            <header className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <ReceiptText size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold leading-tight">Nova solicitação de pagamento</h2>
                <p className="mt-1 text-[11px] text-slate-400">Despesa a pagar pela Share</p>
              </div>
              {despesas.length > 1 && <span className="rounded-full bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200">{despesas.length} pendentes</span>}
            </header>

            <div className="mt-4 space-y-2 border-y border-slate-700/80 py-3">
              <p className="break-words text-sm font-semibold text-white">{descricao}</p>
              <p className="break-words text-xs text-slate-300">Pagar para: <strong className="text-slate-100">{despesa.beneficiario || "Beneficiário não informado"}</strong></p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Vencimento: {dataLegivel(despesa.data_vencimento)}</span>
                <strong className="text-base tabular-nums text-white">{valorEmReais(Number(despesa.valor_centavos) || 0)}</strong>
              </div>
              {despesa.aeronave && <p className="text-[11px] text-slate-500">Aeronave {despesa.aeronave}</p>}
            </div>

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                disabled={processandoId !== null}
                onClick={() => void lembrar(despesa.id, false)}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
              >
                <Clock3 size={14} aria-hidden="true" />
                {processandoId === despesa.id ? "Salvando..." : "Lembrar daqui 30 min"}
              </button>
              <button
                type="button"
                disabled={processandoId !== null}
                onClick={() => void lembrar(despesa.id, true)}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:cursor-wait disabled:opacity-60"
              >
                Efetuar pagamento
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] text-slate-500">Abrir a conta não registra a baixa. O pagamento só é confirmado no fluxo financeiro.</p>
          </section>
        </div>
      )}
    </aside>
  );
}
