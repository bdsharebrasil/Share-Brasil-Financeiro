import { useQuery } from "@tanstack/react-query";
import { type TripulanteAgendamento, buscarHorasTripulantesAgenda, buscarHorasVoadasOperacionais, buscarInspecoes100hAgenda } from "@/lib/colaborador-api";
import { consolidarHorasVoadas, formatarHorasVoadas } from "@/lib/horas-voadas-operacionais";
import { hojeBrasilia } from "@/lib/agendamentos-hoje";
import { IndicadoresAgenda } from "./ListaAgendaOperacional";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { selecionarTripulacaoAtiva, identidadeTripulante } from "./tripulacaoAgenda";
import { cardAgenda } from "./AgendamentoShell";

function ReferenciaHoras({ minutos, limite }: { minutos: number; limite: number }) {
  const fracao = minutos / (limite * 60);
  const cor = fracao >= 1 ? "var(--app-danger)" : fracao >= .9 ? "var(--app-warning)" : "var(--app-success)";
  return <div className="min-w-0 space-y-1">
    <div className="flex justify-between gap-1 text-xs tabular-nums"><strong>{formatarHorasVoadas(minutos)}</strong><span className="text-muted-foreground">/ {limite}h</span></div>
    <div role="meter" aria-label={`Referência de ${limite} horas`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(fracao*100))} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{width: Math.min(100,fracao*100)+"%",background:cor}} /></div>
  </div>;
}

export default function HorasAgenda({ cadastro }: { cadastro: TripulanteAgendamento[] }) {
  return <Tabs defaultValue="tripulantes" className="space-y-3">
    <TabsList aria-label="Horas voadas" className="w-full sm:w-auto">
      <TabsTrigger value="tripulantes" className="flex-1 [html:not(.dark)_&[data-state=active]]:!text-white">Tripulantes</TabsTrigger>
      <TabsTrigger value="aeronaves" className="flex-1 [html:not(.dark)_&[data-state=active]]:!text-white">Aeronaves</TabsTrigger>
    </TabsList>
    <TabsContent value="tripulantes"><HorasTripulantes cadastro={cadastro} /></TabsContent>
    <TabsContent value="aeronaves"><HorasAeronaves /></TabsContent>
  </Tabs>;
}

function HorasTripulantes({ cadastro }: { cadastro: TripulanteAgendamento[] }) {
  const hoje = hojeBrasilia();
  const tripulacao = useQuery({ queryKey: ["agenda-horas-tripulantes", hoje], queryFn: buscarHorasTripulantesAgenda, staleTime: 30_000 });
  const ativos = [...selecionarTripulacaoAtiva(cadastro)].sort((a, b) => Number(a.origem === "freelancer") - Number(b.origem === "freelancer"));
  const totais = new Map((tripulacao.data?.tripulantes || []).map(t => [t.id, t]));
  return <section className={cardAgenda}>
    <header className="p-3 sm:p-4"><h2 className="text-sm font-bold">Horas por tripulante</h2><p className="text-xs text-muted-foreground">Referências de acompanhamento: 100h em 28 dias · 1.000h no ano civil</p></header>
    {tripulacao.isPending ? <p role="status" className="agenda-vazio">Carregando tripulantes…</p> : tripulacao.isError
      ? <p role="alert" className="agenda-vazio">Horas por tripulante indisponíveis. <button className="underline" type="button" onClick={() => void tripulacao.refetch()}>Tentar novamente</button></p>
      : <ul className="divide-y divide-border">{ativos.map(t => {
        const total = totais.get(identidadeTripulante(t));
        const semana = total?.minutos_7d ?? 0, mes = total?.minutos_28d ?? 0, ano = total?.minutos_ano ?? 0;
        const fracao = Math.max(mes/6000,ano/60000);
        const foto = t.url_avatar && /^https?:\/\//i.test(t.url_avatar) ? t.url_avatar : null;
        return <li key={identidadeTripulante(t)} className="grid grid-cols-2 items-center gap-3 px-3 py-3 text-xs sm:grid-cols-[minmax(150px,1.4fr)_70px_1fr_1fr_110px]">
          <div className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1">
            {foto ? <img src={foto} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted font-semibold">{t.nome_completo.split(/\s+/).slice(0,2).map(n=>n[0]).join("")}</span>}
            <div className="min-w-0"><strong className="block truncate text-sm">{t.nome_completo}</strong><span className="text-muted-foreground">{[t.tipo_licenca,t.canac && "CANAC "+t.canac].filter(Boolean).join(" · ")}</span></div>
          </div>
          <div><span className="block text-[10px] text-muted-foreground">7 DIAS</span><strong>{formatarHorasVoadas(semana)}</strong></div>
          <div><span className="block text-[10px] text-muted-foreground">28 DIAS</span><ReferenciaHoras minutos={mes} limite={100}/></div>
          <div><span className="block text-[10px] text-muted-foreground">ANO</span><ReferenciaHoras minutos={ano} limite={1000}/></div>
          <span className={`justify-self-end rounded-full px-2 py-1 text-[10px] font-semibold ${fracao>=1?"bg-red-500/10 text-red-700 dark:text-red-300":fracao>=.9?"bg-amber-500/10 text-amber-700 dark:text-amber-300":"bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>{fracao>=1?"Referência atingida":fracao>=.9?"Próximo da referência":"Regular"}</span>
        </li>;
      })}{!ativos.length && <li className="agenda-vazio">Nenhum tripulante ativo.</li>}</ul>}
  </section>;
}

function HorasAeronaves() {
  const hoje = hojeBrasilia();
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const frota = useQuery({ queryKey: ["agenda-horas-voadas", ano], queryFn: () => buscarHorasVoadasOperacionais(ano), staleTime: 30_000 });
  const inspecoes = useQuery({ queryKey: ["agenda-revisao-diario", ano], queryFn: buscarInspecoes100hAgenda, staleTime: 30_000 });
  const resumo = consolidarHorasVoadas(frota.data ?? null, ano, mes);
  const data = new Date(hoje + "T00:00:00Z");
  data.setUTCDate(data.getUTCDate() - (data.getUTCDay() + 6) % 7);
  const segunda = data.toISOString().slice(0, 10);
  const aeronavesAtivas = new Set(resumo.porAeronave.map(a => a.id));
  const semana = (frota.data?.dias || []).reduce((total, dia) => total +
    (aeronavesAtivas.has(dia.aeronave_id) && dia.data >= segunda && dia.data <= hoje ? Number(dia.minutos) : 0), 0);
  const anual = resumo.porAno.find(registro => registro.ano === ano);
  const revisoes = new Map((inspecoes.data?.inspecoes || []).map(a => [a.aeronave_id, a]));

  return <section className="space-y-3">
    {frota.isPending ? <p role="status" className="agenda-vazio">Carregando horas do Diário de Bordo…</p> : frota.isError
      ? <p role="alert" className="agenda-vazio">Horas da frota indisponíveis. <button className="underline" type="button" onClick={() => void frota.refetch()}>Tentar novamente</button></p>
      : <IndicadoresAgenda valores={[
        { rotulo: "Semana", valor: formatarHorasVoadas(semana) },
        { rotulo: "Mês", valor: formatarHorasVoadas(resumo.totalMes.minutos) },
        { rotulo: "Ano", valor: formatarHorasVoadas(anual?.minutos || 0) },
        { rotulo: "Média por etapa no ano", valor: anual?.trechos ? formatarHorasVoadas(anual.minutos / anual.trechos) : "—" },
      ]} />}
    <section className={cardAgenda}>
      {inspecoes.isError && <p className="agenda-vazio" role="alert">Dados de revisão indisponíveis. <button className="underline" type="button" onClick={() => void inspecoes.refetch()}>Tentar novamente</button></p>}
      {frota.isSuccess && !resumo.porAeronave.length && <p className="agenda-vazio">Nenhuma aeronave ativa.</p>}
      <ul>{resumo.porAeronave.map(a => {
        const revisao = revisoes.get(a.id);
        const restante = revisao?.minutos_restantes;
        return <li key={a.id} className="grid grid-cols-2 gap-2 border-t border-border p-3 text-xs sm:grid-cols-4">
          <div><strong className="text-sm">{a.matricula_registro}</strong></div>
          <div><span className="block text-muted-foreground">No mês</span><strong>{formatarHorasVoadas(a.minutos)}</strong></div>
          <div><span className="block text-muted-foreground">No ano</span><strong>{formatarHorasVoadas((frota.data?.dias || []).filter(d => d.aeronave_id === a.id && d.data.startsWith(String(ano))).reduce((n,d) => n + d.minutos, 0))}</strong></div>
          <div><span className="block text-muted-foreground">Inspeção de 100h</span>
            <strong>{restante == null ? inspecoes.isPending ? "Carregando…" : inspecoes.isError ? "Indisponível" : revisao ? "Sem leitura ou execução anterior" : "Sem inspeção cadastrada" : restante < 0 ? "Vencida há " + formatarHorasVoadas(-restante) : formatarHorasVoadas(restante) + " restantes"}</strong></div>
        </li>;
      })}</ul>
    </section>
  </section>;
}
