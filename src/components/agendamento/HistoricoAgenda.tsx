import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  buscarHistoricoOperacionalAgenda, buscarPlanosVoo,
  type EtapaHistoricoAgenda, type SolicitacaoVooInterna,
} from "@/lib/colaborador-api";
import { IndicadoresAgenda } from "./ListaAgendaOperacional";
import { cardAgenda } from "./AgendamentoShell";
import { dataAgenda, duracaoAgenda, horaAgenda, instanteAgenda, planoAgenda, historicoAgenda } from "./agendaOperacionalModel";

const TOLERANCIA_MINUTOS = 15;
const TAMANHO_PAGINA = 25;
const colunas = ["Voo / data", "Trecho", "Partida prevista", "Partida real", "Chegada prevista", "Chegada real", "Atraso"];

function atrasoEtapa(etapa: EtapaHistoricoAgenda) {
  const previsto = instanteAgenda(etapa.data, etapa.partida_prevista);
  const real = instanteAgenda(etapa.data, etapa.partida_real);
  return previsto == null || real == null ? null : Math.round((real - previsto) / 60_000);
}

export default function HistoricoAgenda({ itens, aoAbrir }: {
  itens: SolicitacaoVooInterna[];
  aoAbrir: (item: SolicitacaoVooInterna) => void;
}) {
  const [dias, setDias] = useState(30);
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(0);
  const historico = useQuery({ queryKey: ["agenda-historico-operacional", dias], queryFn: () => buscarHistoricoOperacionalAgenda(dias), staleTime: 30_000 });
  const { data: planos = [] } = useQuery({ queryKey: ["agenda-shell-planos"], queryFn: buscarPlanosVoo, staleTime: 30_000 });
  const porId = useMemo(() => new Map(itens.map(item => [item.id, item])), [itens]);
  const termo = busca.trim().toUpperCase();
  const etapas = (historico.data?.etapas || []).filter(etapa =>
    !termo || [etapa.numero_voo, etapa.matricula_registro, etapa.origem, etapa.destino,
      porId.get(etapa.operacao_id)?.cliente_razao_social, porId.get(etapa.operacao_id)?.socio_nome].some(valor => valor?.toUpperCase().includes(termo)));
  const diaInicial = new Date(Date.now() - (dias - 1) * 86_400_000).toISOString().slice(0, 10);
  const comEtapa = new Set((historico.data?.etapas || []).flatMap(e => [e.operacao_id, e.trecho_agendado_id]));
  const outrosRegistros = itens.filter(item => historicoAgenda(item) && !comEtapa.has(item.id)
    && item.data_agendada.slice(0, 10) >= diaInicial
    && (!termo || [item.numero_voo, item.matricula_registro, item.origem, item.destino, item.cliente_razao_social, item.socio_nome].some(valor => valor?.toUpperCase().includes(termo))));
  const atrasos = etapas.map(atrasoEtapa).filter((n): n is number => n !== null);
  const jornadas = new Map(etapas.filter(e => e.minutos_jornada != null).map(e => [e.jornada_id, Number(e.minutos_jornada)]));
  const atrasadas = atrasos.filter(n => n > 0);
  const pontualidade = atrasos.length ? Math.round(100 * atrasos.filter(n => n <= TOLERANCIA_MINUTOS).length / atrasos.length) + "%" : "—";
  const ultimaPagina = Math.max(0, Math.ceil(etapas.length / TAMANHO_PAGINA) - 1);
  const paginaVisivel = Math.min(pagina, ultimaPagina);
  const inicio = paginaVisivel * TAMANHO_PAGINA;

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <input className="agenda-control flex-1" type="search" aria-label="Buscar no histórico"
        placeholder="Voo, matrícula, cliente ou aeródromo" value={busca} onChange={e => { setBusca(e.target.value); setPagina(0); }} />
      <select className="agenda-control" aria-label="Período do histórico" value={dias}
        onChange={e => { setDias(Number(e.target.value)); setPagina(0); }}>
        {[30, 90, 365].map(valor => <option key={valor} value={valor}>Últimos {valor} dias</option>)}
      </select>
    </div>
    {historico.isPending ? <p role="status" className="agenda-vazio">Carregando histórico…</p> : historico.isError
      ? <p role="alert" className="agenda-vazio">Não foi possível carregar o histórico. <button className="underline" onClick={() => void historico.refetch()}>Tentar novamente</button></p>
      : <>
        <IndicadoresAgenda valores={[
          { rotulo: "Etapas realizadas", valor: etapas.length },
          { rotulo: "Pontualidade em até 15 min", valor: pontualidade },
          { rotulo: "Atraso médio nas partidas atrasadas", valor: duracaoAgenda(atrasadas.length ? atrasadas.reduce((a, b) => a + b, 0) / atrasadas.length : null) },
          { rotulo: "Jornada média encerrada", valor: duracaoAgenda(jornadas.size ? [...jornadas.values()].reduce((a, b) => a + b, 0) / jornadas.size : null) },
        ]} />
        <div className={cardAgenda}>
          <h2 className="agenda-secao-titulo">Previsto × realizado <span className="text-xs font-normal text-muted-foreground">Horários UTC</span></h2>
          {etapas.length === 0 ? <p className="agenda-vazio">Nenhuma etapa encontrada.</p> : <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" aria-label="Horários previstos e realizados por etapa">
              <thead className="border-y border-border text-muted-foreground"><tr>{colunas.map(c => <th className="whitespace-nowrap p-2.5" scope="col" key={c}>{c}</th>)}</tr></thead>
              <tbody>{etapas.slice(inicio, inicio + TAMANHO_PAGINA).map(etapa => {
                const item = porId.get(etapa.trecho_agendado_id || "") || porId.get(etapa.operacao_id);
                const plano = item && planoAgenda(planos, { ...item, origem: etapa.origem, destino: etapa.destino, data_agendada: etapa.data });
                const partida = instanteAgenda(etapa.data, etapa.partida_prevista);
                const minutos = Number(plano?.payload?.minutos_voo);
                const chegada = partida != null && Number.isFinite(minutos) && minutos > 0 ? new Date(partida + minutos * 60_000).toISOString() : null;
                const atraso = atrasoEtapa(etapa);
                return <tr key={etapa.id} className="border-b border-border last:border-b-0">
                  <td className="whitespace-nowrap p-2.5">
                    {item ? <button type="button" className="font-semibold underline underline-offset-2" onClick={() => aoAbrir(item)}>{etapa.numero_voo || "Abrir voo"}</button> : <strong>{etapa.numero_voo || "—"}</strong>}
                    <span className="block text-muted-foreground">{[dataAgenda(etapa.data), etapa.matricula_registro].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className="whitespace-nowrap p-2.5 font-medium">{etapa.origem} → {etapa.destino}</td>
                  {[etapa.partida_prevista, etapa.partida_real, chegada, etapa.chegada_real].map((hora, i) => <td key={i} className="whitespace-nowrap p-2.5 tabular-nums">{horaAgenda(hora)}</td>)}
                  <td className="whitespace-nowrap p-2.5 tabular-nums">{atraso == null ? "—" : atraso > 0 ? "+" + atraso + " min" : "No horário"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
          {ultimaPagina > 0 && <div className="flex items-center justify-end gap-2 border-t border-border p-2 text-xs">
            <button type="button" className="agenda-control" disabled={!paginaVisivel} onClick={() => setPagina(paginaVisivel - 1)}>Anterior</button>
            <span>{paginaVisivel + 1} / {ultimaPagina + 1}</span>
            <button type="button" className="agenda-control" disabled={paginaVisivel >= ultimaPagina} onClick={() => setPagina(paginaVisivel + 1)}>Próxima</button>
          </div>}
        </div>
        {outrosRegistros.length > 0 && <details className={cardAgenda}>
          <summary className="cursor-pointer p-3 text-sm font-semibold">Encerrados sem etapa registrada ({outrosRegistros.length})</summary>
          <ul>{outrosRegistros.map(item => <li key={item.id} className="border-t border-border">
            <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm hover:bg-muted/30" onClick={() => aoAbrir(item)}>
              <strong>{item.numero_voo || item.socio_nome || item.cliente_razao_social || "Solicitação de voo"}</strong>
              <span>{item.origem} → {item.destino}</span>
              <span className="text-xs text-muted-foreground">{dataAgenda(item.data_agendada)}</span>
            </button>
          </li>)}</ul>
        </details>}
      </>}
  </section>;
}
