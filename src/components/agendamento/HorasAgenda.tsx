import { useQuery } from "@tanstack/react-query";
import { buscarHorasTripulantesAgenda, buscarHorasVoadasOperacionais, buscarInspecoes100hAgenda } from "@/lib/colaborador-api";
import { consolidarHorasVoadas, formatarHorasVoadas } from "@/lib/horas-voadas-operacionais";
import { hojeBrasilia } from "@/lib/agendamentos-hoje";
import { IndicadoresAgenda } from "./ListaAgendaOperacional";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cardAgenda } from "./AgendamentoShell";

function ReferenciaHoras({ minutos, limite }: { minutos: number; limite: number }) {
  const fracao = minutos / (limite * 60);
  return <span>
    {formatarHorasVoadas(minutos)} / {limite}h
    {fracao >= 0.9 && <span className="block font-semibold text-[color:var(--app-warning)]">
      {fracao > 1 ? "Referência ultrapassada" : fracao === 1 ? "Referência atingida" : "Próximo da referência"}
    </span>}
  </span>;
}

export default function HorasAgenda() {
  return <Tabs defaultValue="tripulantes" className="space-y-3">
    <TabsList aria-label="Horas voadas" className="w-full sm:w-auto">
      <TabsTrigger value="tripulantes" className="flex-1">Tripulantes</TabsTrigger>
      <TabsTrigger value="aeronaves" className="flex-1">Aeronaves</TabsTrigger>
    </TabsList>
    <TabsContent value="tripulantes"><HorasTripulantes /></TabsContent>
    <TabsContent value="aeronaves"><HorasAeronaves /></TabsContent>
  </Tabs>;
}

function HorasTripulantes() {
  const hoje = hojeBrasilia();
  const tripulacao = useQuery({ queryKey: ["agenda-horas-tripulantes", hoje], queryFn: buscarHorasTripulantesAgenda, staleTime: 30_000 });
  return <section className={cardAgenda}>
      {tripulacao.isPending ? <p role="status" className="agenda-vazio">Carregando tripulantes…</p> : tripulacao.isError
        ? <p role="alert" className="agenda-vazio">Horas por tripulante indisponíveis. <button className="underline" type="button" onClick={() => void tripulacao.refetch()}>Tentar novamente</button></p>
        : <>
          <p className="p-3 text-xs text-muted-foreground">Horas do Diário de Bordo. As referências de 100h e 1.000h são operacionais.</p>
          {tripulacao.data.tripulantes.length ? <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" aria-label="Horas de voo por tripulante">
              <thead className="border-y border-border text-muted-foreground"><tr>{["Tripulante", "7 dias", "28 dias", "Ano"].map(t => <th className="whitespace-nowrap p-2.5" scope="col" key={t}>{t}</th>)}</tr></thead>
              <tbody>{tripulacao.data.tripulantes.map(t => <tr key={t.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="p-2.5">
                  {t.nome}
                  {(t.canac || t.identificacao_ambigua) && <span className="block text-xs font-normal text-muted-foreground">{t.canac ? `CANAC ${t.canac}` : "Identificação a conferir"}</span>}
                </th><td className="p-2.5 tabular-nums">{formatarHorasVoadas(t.minutos_7d)}</td>
                <td className="p-2.5 tabular-nums"><ReferenciaHoras minutos={t.minutos_28d} limite={100} /></td>
                <td className="p-2.5 tabular-nums"><ReferenciaHoras minutos={t.minutos_ano} limite={1000} /></td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="agenda-vazio">Nenhuma hora atribuída a tripulantes no período.</p>}
        </>}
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
          <div><strong className="text-sm">{a.matricula_registro}</strong><span className="block text-muted-foreground">{a.modeloExibicao}</span></div>
          <div><span className="block text-muted-foreground">No mês</span><strong>{formatarHorasVoadas(a.minutos)}</strong></div>
          <div><span className="block text-muted-foreground">No ano</span><strong>{formatarHorasVoadas((frota.data?.dias || []).filter(d => d.aeronave_id === a.id && d.data.startsWith(String(ano))).reduce((n,d) => n + d.minutos, 0))}</strong></div>
          <div><span className="block text-muted-foreground">Inspeção de 100h</span>
            <strong>{restante == null ? inspecoes.isPending ? "Carregando…" : inspecoes.isError ? "Indisponível" : revisao ? "Sem leitura ou execução anterior" : "Sem inspeção cadastrada" : restante < 0 ? "Vencida há " + formatarHorasVoadas(-restante) : formatarHorasVoadas(restante) + " restantes"}</strong></div>
        </li>;
      })}</ul>
    </section>
  </section>;
}
