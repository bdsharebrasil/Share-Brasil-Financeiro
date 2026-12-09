import { Fragment, useMemo, useState } from "react";
import { ArrowLeft, Folder, Plane } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hojeBrasilia } from "@/lib/agendamentos-hoje";
import { useQuery } from "@tanstack/react-query";
import {
  buscarHistoricoOperacionalAgenda, buscarPlanosVoo,
  type SolicitacaoVooInterna, type OpcoesAgendamentoResponse, type TripulanteAgendamento,
} from "@/lib/colaborador-api";
import { identidadeTripulante } from "./tripulacaoAgenda";
import { cardAgenda } from "./AgendamentoShell";
import { agruparHistoricoAgenda, duracaoAgenda, instanteAgenda, planoAgenda, historicoAgenda } from "./agendaOperacionalModel";

const TAMANHO_PAGINA = 25;
const colunas = ["Voo", "Rota", "Decolagem", "Pouso", "Tempo de voo", "Tripulação", "Jornada", "Status"];
const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES_CURTOS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
function cabecalhoDia(data: string) {
  const d = new Date(data.slice(0, 10) + "T12:00:00Z");
  const semana = DIAS_SEMANA[d.getUTCDay()].toLocaleUpperCase("pt-BR");
  return `${semana.slice(0, 3)} ${String(d.getUTCDate()).padStart(2, "0")} ${MESES_CURTOS[d.getUTCMonth()]} · ${semana}`;
}
function iniciaisNome(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]).join("").toLocaleUpperCase("pt-BR");
}
function sobrenome(nome: string) {
  return nome.trim().split(/\s+/).slice(-1)[0];
}
function horaUtc(ms: number | null | undefined) {
  return ms == null || !Number.isFinite(ms) ? "—" : new Date(ms).toISOString().slice(11, 16);
}

type AbaHistorico = "mes" | "cotistas";
export type NavegacaoHistorico = { aba: AbaHistorico; cotista: string | null; aeronave: string | null };
type ListaHistoricoProps = {
  itens: SolicitacaoVooInterna[];
  aoAbrir: (item: SolicitacaoVooInterna) => void;
  cadastro: TripulanteAgendamento[];
};

export default function HistoricoAgenda({ itens, aoAbrir, cadastro, opcoes, navegacao, aoNavegar }: ListaHistoricoProps & {
  opcoes: Pick<OpcoesAgendamentoResponse, "clientes" | "socios">;
  navegacao: NavegacaoHistorico;
  aoNavegar: (navegacao: NavegacaoHistorico) => void;
}) {
  return <Tabs value={navegacao.aba} onValueChange={aba => aoNavegar({ ...navegacao, aba: aba === "cotistas" ? "cotistas" : "mes" })} className="space-y-3">
    <TabsList aria-label="Histórico de voos" className="w-full sm:w-auto">
      <TabsTrigger value="mes" className="flex-1">Voos do mês</TabsTrigger>
      <TabsTrigger value="cotistas" className="flex-1">Por cotista</TabsTrigger>
    </TabsList>
    <TabsContent value="mes"><VoosDoMes itens={itens} aoAbrir={aoAbrir} cadastro={cadastro} /></TabsContent>
    <TabsContent value="cotistas"><PastasCotistas itens={itens} aoAbrir={aoAbrir} cadastro={cadastro} opcoes={opcoes}
      cotista={navegacao.cotista} aeronave={navegacao.aeronave}
      aoSelecionar={cotista => aoNavegar({ aba: "cotistas", cotista, aeronave: null })}
      aoSelecionarAeronave={aeronave => aoNavegar({ ...navegacao, aeronave })} /></TabsContent>
  </Tabs>;
}

type LinhaHistorico = { id: string; operacao: string; data: string; numero: string; origem: string; destino: string; partidaPrevista?: string | null; partida?: string | null; chegadaPrevista?: string | null; chegada?: string | null; minutosJornada?: number | null; jornada?: string; item?: SolicitacaoVooInterna };
function HorarioComparado({ data, previsto, real }: { data: string; previsto?: string | null; real?: string | null }) {
  const a = instanteAgenda(data, previsto), b = instanteAgenda(data, real);
  const desvio = a != null && b != null ? Math.round((b - a) / 60000) : 0;
  return <span className="inline-flex flex-wrap items-center gap-1 tabular-nums">
    {a != null && <span className="text-muted-foreground">{horaUtc(a)} →</span>}
    <strong>{horaUtc(b)}</strong>
    {desvio !== 0 && <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">{desvio > 0 ? `+${desvio}` : desvio}</span>}
  </span>;
}
function tripulacaoDoGrupo(linhas: LinhaHistorico[], cadastro: TripulanteAgendamento[]) {
  const porId = new Map(cadastro.map(t=>[t.id,t]));
  const pessoas = new Map<string,{ nome: string; foto: string | null }>();
  for(const l of linhas) for(const [id,nome] of [[l.item?.piloto_id,l.item?.piloto_nome],[l.item?.copiloto_id,l.item?.copiloto_nome]]) {
    const t = id ? porId.get(id) : undefined;
    const chave = t ? identidadeTripulante(t) : id ? "id:"+id : nome ? "nome:"+nome.trim().toLocaleLowerCase("pt-BR") : "";
    if(chave && (nome || t?.nome_completo)) pessoas.set(chave,{ nome: nome || t!.nome_completo, foto: t?.url_avatar && /^https?:\/\//i.test(t.url_avatar) ? t.url_avatar : null });
  }
  return [...pessoas.values()];
}
function limitesJornadas(linhas: LinhaHistorico[]) {
  const limites = new Map<string,{ inicio: number; fim: number }>();
  for(const l of linhas) {
    if(!l.jornada) continue;
    const inicio = instanteAgenda(l.data, l.partida || l.partidaPrevista);
    const fim = instanteAgenda(l.data, l.chegada || l.chegadaPrevista);
    const atual = limites.get(l.jornada) ?? { inicio: Infinity, fim: -Infinity };
    limites.set(l.jornada, { inicio: inicio != null ? Math.min(atual.inicio, inicio) : atual.inicio, fim: fim != null ? Math.max(atual.fim, fim) : atual.fim });
  }
  return limites;
}
function RegistroVoos({ itens, aoAbrir, cadastro, mesAtual, titulo }: ListaHistoricoProps & { mesAtual?: boolean; titulo: string }) {
  const [busca,setBusca] = useState("");
  const [pagina,setPagina] = useState(0);
  const hoje=hojeBrasilia(), mes=hoje.slice(0,7);
  const historico=useQuery({queryKey:["agenda-historico-operacional",mesAtual?mes:365],queryFn:()=>buscarHistoricoOperacionalAgenda(mesAtual?"mes-atual":365),staleTime:30000});
  const {data:planos=[]}=useQuery({queryKey:["agenda-shell-planos"],queryFn:buscarPlanosVoo,staleTime:30000});
  const porId=new Map(itens.map(i=>[i.id,i]));
  const operacoes=new Set(itens.map(i=>i.solicitacao_origem_id||i.id));
  const etapas=(historico.data?.etapas||[]).filter(e=>operacoes.has(e.operacao_id)&&(!mesAtual||e.data.startsWith(mes)));
  const cobertos=new Set(etapas.flatMap(e=>[e.operacao_id,e.trecho_agendado_id]));
  const linhas: LinhaHistorico[]=etapas.map(e=>{
    const item=porId.get(e.trecho_agendado_id||"")||porId.get(e.operacao_id);
    const plano=item&&planoAgenda(planos,{...item,origem:e.origem,destino:e.destino,data_agendada:e.data});
    const partida=instanteAgenda(e.data,e.partida_prevista), minutos=Number(plano?.payload?.minutos_voo);
    return {id:e.id,operacao:e.operacao_id,data:e.data,numero:e.numero_voo||item?.numero_voo||"—",origem:e.origem,destino:e.destino,partidaPrevista:e.partida_prevista,partida:e.partida_real,chegada:e.chegada_real,chegadaPrevista:partida!=null&&minutos>0?new Date(partida+minutos*60000).toISOString():null,minutosJornada:e.minutos_jornada,jornada:e.jornada_id,item};
  });
  for(const item of itens) if(historicoAgenda(item)&&!cobertos.has(item.id)&&(!mesAtual||item.data_agendada.startsWith(mes))&&item.data_agendada.slice(0,10)<=hoje) linhas.push({id:item.id,operacao:item.solicitacao_origem_id||item.id,data:item.data_agendada,numero:item.numero_voo||"—",origem:item.origem,destino:item.destino,partidaPrevista:item.horario_previsto_agendamento,partida:item.perna_atual_horario_dep,chegada:item.perna_atual_horario_pouso,item});
  const limitesJornada=limitesJornadas(linhas);
  const grupos=new Map<string,LinhaHistorico[]>();
  for(const l of linhas){const g=grupos.get(l.operacao)||[];g.push(l);grupos.set(l.operacao,g);}
  const termo=busca.trim().toLocaleUpperCase("pt-BR");
  const lista=[...grupos.values()].filter(g=>!termo||g.some(l=>[l.numero,l.origem,l.destino,l.item?.matricula_registro,l.item?.cliente_razao_social,l.item?.socio_nome].some(v=>v?.toLocaleUpperCase("pt-BR").includes(termo)))).map(g=>g.sort((a,b)=>a.data.localeCompare(b.data)||(a.partida||a.partidaPrevista||"").localeCompare(b.partida||b.partidaPrevista||""))).sort((a,b)=>b[b.length-1].data.localeCompare(a[a.length-1].data));
  const ultima=Math.max(0,Math.ceil(lista.length/TAMANHO_PAGINA)-1), atual=Math.min(pagina,ultima);
  const pernasPagina=lista.slice(atual*TAMANHO_PAGINA,(atual+1)*TAMANHO_PAGINA).flat()
    .sort((x,y)=>(instanteAgenda(y.data,y.partida||y.partidaPrevista||"00:00")??0)-(instanteAgenda(x.data,x.partida||x.partidaPrevista||"00:00")??0));
  return <section className={cardAgenda+" agenda-registro"}>
    <header className="flex flex-wrap items-center justify-between gap-2 p-3"><div><h2 className="text-sm font-bold">Registro de voos</h2><span className="text-xs text-muted-foreground">{titulo} · Horários UTC</span></div><input type="search" aria-label="Buscar no histórico" className="agenda-control max-w-full" placeholder="Filtrar voos" value={busca} onChange={e=>{setBusca(e.target.value);setPagina(0);}}/></header>
    {historico.isPending?<p className="agenda-vazio" role="status">Carregando histórico…</p>:historico.isError?<p className="agenda-vazio" role="alert">Horários detalhados indisponíveis. <button className="underline" onClick={()=>void historico.refetch()}>Tentar novamente</button></p>:null}
    <div className="overflow-x-auto"><table className="agenda-registro-tabela w-full text-left text-xs"><thead><tr>{colunas.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>
        {pernasPagina.map((l,n)=>{
          const a=instanteAgenda(l.data,l.partida),b=instanteAgenda(l.data,l.chegada);
          const tempo=a!=null&&b!=null&&b>=a?Math.round((b-a)/60000):null;
          const status=l.jornada?(l.minutosJornada!=null?"Concluído":"Jornada ativa"):(l.item?.status||"Sem registro");
          const inicioDia=n===0||pernasPagina[n-1].data.slice(0,10)!==l.data.slice(0,10);
          const equipe=tripulacaoDoGrupo([l],cadastro);
          const limite=l.jornada?limitesJornada.get(l.jornada):undefined;
          return <Fragment key={l.id}>
            {inicioDia&&<tr className="agenda-registro-grupo"><th colSpan={8} scope="rowgroup">{cabecalhoDia(l.data)}</th></tr>}
            <tr className="agenda-registro-linha">
              <td data-rotulo="Voo">{l.item?<button className="font-semibold text-primary" onClick={()=>aoAbrir(l.item!)}>{l.numero}</button>:l.numero}</td>
              <td data-rotulo="Rota" className="font-semibold">{l.origem} → {l.destino}</td>
              <td data-rotulo="Decolagem"><HorarioComparado data={l.data} previsto={l.partidaPrevista} real={l.partida}/></td>
              <td data-rotulo="Pouso"><HorarioComparado data={l.data} previsto={l.chegadaPrevista} real={l.chegada}/></td>
              <td data-rotulo="Tempo de voo" className="font-semibold">{duracaoAgenda(tempo)}</td>
              <td data-rotulo="Tripulação">{equipe.length?<span className="inline-flex items-center gap-2"><span className="inline-flex">{equipe.map((p,k)=><span key={p.nome} className={`grid size-6 place-items-center overflow-hidden rounded-full border border-background bg-muted text-[9px] font-bold ${k?"-ml-2":""}`}>{p.foto?<img src={p.foto} alt="" className="size-full object-cover"/>:iniciaisNome(p.nome)}</span>)}</span>{equipe.map(p=>sobrenome(p.nome)).join(" · ")}</span>:"—"}</td>
              <td data-rotulo="Jornada" className="tabular-nums">{limite?<span className="inline-flex flex-wrap items-center gap-1">
                <span>{horaUtc(limite.inicio)} → {l.minutosJornada!=null?horaUtc(limite.fim):"—"}</span>
                {l.minutosJornada!=null?<strong className="font-semibold">{duracaoAgenda(l.minutosJornada)}</strong>:<span className="text-sky-600 dark:text-sky-400">em curso</span>}
              </span>:"—"}</td>
              <td data-rotulo="Status"><span className="agenda-status" data-tone={status==="Concluído"?"success":status==="Jornada ativa"?"info":"neutral"}>{status}</span></td>
            </tr>
          </Fragment>;
        })}
      </tbody>
    </table></div>
    {!lista.length&&!historico.isPending&&<p className="agenda-vazio">Nenhum voo encontrado.</p>}
    {ultima>0&&<div className="flex justify-end items-center gap-2 p-2 text-xs"><button className="agenda-control" disabled={!atual} onClick={()=>setPagina(atual-1)}>Anterior</button>{atual+1} / {ultima+1}<button className="agenda-control" disabled={atual>=ultima} onClick={()=>setPagina(atual+1)}>Próxima</button></div>}
  </section>;
}
function VoosDoMes(props: ListaHistoricoProps) {
  const mes=hojeBrasilia().slice(0,7);
  const titulo=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(mes+"-01T12:00:00Z"));
  return <RegistroVoos {...props} mesAtual titulo={titulo}/>;
}

function aeronavesDaPasta(voos: SolicitacaoVooInterna[]) {
  const porAeronave = new Map<string, { id: string; matricula: string; voos: SolicitacaoVooInterna[] }>();
  for (const voo of voos) {
    const id = voo.aeronave_id || "sem-aeronave";
    const grupo = porAeronave.get(id) || { id, matricula: voo.matricula_registro || "Aeronave não identificada", voos: [] };
    grupo.voos.push(voo);
    porAeronave.set(id, grupo);
  }
  return [...porAeronave.values()].sort((a, b) => a.matricula.localeCompare(b.matricula, "pt-BR"));
}

function PastasCotistas({ itens, aoAbrir, cadastro, opcoes, cotista, aeronave: aeronaveAberta, aoSelecionar, aoSelecionarAeronave }: ListaHistoricoProps & {
  opcoes: Pick<OpcoesAgendamentoResponse, "clientes" | "socios">;
  cotista: string | null;
  aeronave: string | null;
  aoSelecionar: (id: string | null) => void;
  aoSelecionarAeronave: (id: string | null) => void;
}) {
  const [busca, setBusca] = useState("");
  const grupos = useMemo(() => agruparHistoricoAgenda(itens, opcoes.clientes, opcoes.socios), [itens, opcoes.clientes, opcoes.socios]);
  const pasta = grupos.find(([id]) => id === cotista)?.[1];
  const aeronaves = useMemo(() => aeronavesDaPasta(pasta?.reservas.flatMap(r => r.agendamentos) ?? []), [pasta]);
  const aeronave = aeronaves.find(a => a.id === aeronaveAberta);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");

  if (pasta && aeronave) return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="agenda-control" onClick={() => aoSelecionarAeronave(null)}><ArrowLeft size={15} aria-hidden /> Voltar às aeronaves</button>
      <h2 className="text-base font-semibold">{pasta.nome} · {aeronave.matricula}</h2>
    </div>
    <RegistroVoos itens={aeronave.voos} aoAbrir={aoAbrir} cadastro={cadastro} titulo={`${pasta.nome} · ${aeronave.matricula}`}/>
  </section>;

  if (pasta) return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="agenda-control" onClick={() => aoSelecionar(null)}><ArrowLeft size={15} aria-hidden /> Voltar às pastas</button>
      <h2 className="text-base font-semibold">{pasta.nome}</h2>
    </div>
    {aeronaves.length > 0 ? <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {aeronaves.map(a => <li key={a.id}>
        <button type="button" className={cardAgenda + " agenda-flight flex h-full w-full flex-col items-start gap-2 p-3 text-left"} onClick={() => aoSelecionarAeronave(a.id)}>
          <Plane size={24} className="text-primary" aria-hidden />
          <strong className="break-words text-sm">{a.matricula}</strong>
          <span className="text-xs text-muted-foreground">{a.voos.length} {a.voos.length === 1 ? "voo" : "voos"}</span>
        </button>
      </li>)}
    </ul> : <p className="agenda-vazio">Nenhuma aeronave encontrada.</p>}
  </section>;

  const lista = grupos.filter(([, grupo]) => !termo || grupo.nome.toLocaleLowerCase("pt-BR").includes(termo));
  return <section className="space-y-3">
    <input type="search" aria-label="Buscar cotista" className="agenda-control w-full sm:max-w-xs" placeholder="Buscar cotista"
      value={busca} onChange={event => setBusca(event.target.value)} />
    {lista.length > 0 ? <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {lista.map(([id, grupo]) => <li key={id}>
        <button type="button" className={cardAgenda + " agenda-flight flex h-full w-full flex-col items-start gap-2 p-3 text-left"} onClick={() => aoSelecionar(id)}>
          <Folder size={24} className="text-primary" aria-hidden />
          <strong className="break-words text-sm">{grupo.nome}</strong>
          <span className="text-xs text-muted-foreground">{grupo.reservas.length} {grupo.reservas.length === 1 ? "operação" : "operações"}</span>
        </button>
      </li>)}
    </ul> : <p className="agenda-vazio">Nenhuma pasta encontrada.</p>}
  </section>;
}
