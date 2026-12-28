import { useMemo } from "react";
import { ArrowRight, History, PieChart, Users } from "lucide-react";
import type { DiarioLancamento } from "@/lib/colaborador-api";

const hm = (value: number) => {
  const total = Math.round(Math.abs(value) * 60);
  return `${value < 0 ? "-" : ""}${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const dataCurta = (valor: string) => {
  const [, mes, dia] = valor.slice(0, 10).split("-");
  return dia && mes ? `${dia}/${mes}` : valor;
};

type Emprestador = { nome: string; horas: number; voos: number };

export default function DiarioBancoHoras({ lancamentos, horasCotistas = [], horasEmprestadas = { horas_total: 0, quantidade: 0 } }: { lancamentos: DiarioLancamento[]; horasCotistas?: Array<{ cotista_id: string | null; cotista_nome: string; horas_voo: number }>; horasEmprestadas?: { horas_total: number; quantidade: number } }) {
  const emprestimos = useMemo(() => lancamentos.filter((entry) => Boolean(entry.voo_emprestado)), [lancamentos]);

  const emprestadores = useMemo(() => {
    const mapa = new Map<string, Emprestador>();
    for (const entry of emprestimos) {
      const nome = entry.socio_nome || entry.cliente_nome || "Não informado";
      const atual = mapa.get(nome) || { nome, horas: 0, voos: 0 };
      atual.horas += Number(entry.tempo_voo || 0);
      atual.voos += 1;
      mapa.set(nome, atual);
    }
    return [...mapa.values()].sort((a, b) => b.horas - a.horas);
  }, [emprestimos]);

  const totalEmprestado = emprestadores.reduce((total, item) => total + item.horas, 0);
  const totalHorasEmprestadas = horasEmprestadas.horas_total || totalEmprestado;
  const quantidadeEmprestimos = horasEmprestadas.quantidade || emprestimos.length;

  const totalCotistas = horasCotistas.reduce((total, item) => total + Number(item.horas_voo || 0), 0);

  return (
    <section className="mx-auto flex items-center justify-start gap-[43px] overflow-auto">
      <div className="flex flex-col items-start justify-center overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-amber-300/10 p-2 text-[var(--app-warning)]"><History size={16} /></span>
            <div>
              <h2 className="text-sm font-bold text-foreground">Banco de horas · voos emprestados</h2>
              <p className="mt-0.5 text-xs text-muted-foreground dark:text-slate-400">{quantidadeEmprestimos} voo(s) de empréstimo · {hm(totalHorasEmprestadas)} h no mês</p>
            </div>
          </div>
        </div>
        {!emprestimos.length ? (
          <p className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-5 sm:py-6">Nenhum voo emprestado registrado nesta competência.</p>
        ) : (
          <>
            <div className="space-y-3 border-b border-border p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Horas usadas por quem emprestou</p>
              {emprestadores.map((item) => {
                const percentual = totalEmprestado > 0 ? (item.horas / totalEmprestado) * 100 : 0;
                return (
                  <div key={item.nome}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="truncate text-xs font-semibold text-foreground">{item.nome}</span>
                      <span className="shrink-0 font-mono text-sm font-extrabold text-[var(--app-warning)]">{hm(item.horas)} <span className="text-[11px] font-semibold text-muted-foreground">· {item.voos} voo(s)</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-[var(--app-warning)] transition-all" style={{ width: `${Math.min(100, percentual)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div>
              <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:px-5">Voos emprestados</p>
              <div className="divide-y divide-border">
                {emprestimos.map((entry) => {
                  const emprestador = entry.socio_nome || entry.cliente_nome || "Não informado";
                  const tomador = entry.socio_tomador_nome || entry.cliente_tomador_nome || "Não informado";
                  return (
                    <div key={entry.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 sm:px-5">
                      <div className="text-right font-mono">
                        <p className="text-xs font-bold text-foreground">{dataCurta(entry.data_registro)}</p>
                        <p className="text-[11px] text-muted-foreground">{entry.numero_voo || `#${entry.numero_sequencial}`}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">{entry.trecho || `${entry.aerodromo_partida} → ${entry.aerodromo_chegada}`}</p>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground dark:text-slate-400">
                          <span className="min-w-0 truncate">{emprestador}</span>
                          <ArrowRight size={11} className="shrink-0" />
                          <span className="min-w-0 truncate">{tomador}</span>
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="block font-mono text-sm font-extrabold text-[var(--app-warning)]">{hm(Number(entry.tempo_voo || 0))}</span>
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">voo</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="my-[4px] ml-[50px] mr-[50px] flex flex-col flex-wrap items-start justify-center overflow-auto rounded-lg border border-border bg-card px-[25px] py-[3px] shadow-sm">
        <div className="flex flex-wrap items-center justify-start gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-start gap-2.5">
            <span className="rounded-xl bg-cyan-400/10 p-2 text-primary"><Users size={16} /></span>
            <div>
              <h2 className="text-sm font-bold text-foreground">Resumo por cotista</h2>
              <p className="mt-0.5 text-xs text-muted-foreground dark:text-slate-400">{horasCotistas.length} cotista(s) · {hm(totalCotistas)} h voadas no mês</p>
            </div>
          </div>
          <PieChart size={15} className="text-muted-foreground" />
        </div>
        {!horasCotistas.length ? (
          <p className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-5 sm:py-6">Ainda não há horas vinculadas a cotistas neste mês.</p>
        ) : (
          <div className="space-y-3 p-4 sm:p-5">
            {horasCotistas.map((item) => {
              const percentual = totalCotistas > 0 ? (Number(item.horas_voo || 0) / totalCotistas) * 100 : 0;
              return (
                <div key={item.cotista_id || item.cotista_nome}>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="truncate text-xs font-semibold text-foreground dark:text-slate-100">{item.cotista_nome}</span>
                    <span className="shrink-0 font-mono text-xs font-bold text-primary">{hm(Number(item.horas_voo || 0))} <span className="text-muted-foreground">({percentual.toFixed(0)}%)</span></span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, percentual)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
