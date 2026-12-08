import { Document, Image, Line, Page, Path, Rect, Svg, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import type { LancamentoEconomico } from "@/lib/financeiro-share-api";
import { nomeFornecedorLancamento, nomePagadoresDoLancamento, rateioDoCotista, tipoRateioLancamento, valorPagoLancamento, type OpcaoFornecedorLancamento } from "@/lib/financeiro-cotista-lancamentos";
import { fmt, horas, horasAtribuidas, money, norm, projetarCustos, type Balanco, type DashboardBalanco, type LinhaLancamento, type ParticipanteBalanco } from "@/lib/balanco-aeronave";
import { rotuloMesCotista } from "@/lib/financeiro-cotista-periodo";
import { calcularIndicadoresViagemCombustivel } from "@/lib/indicadores-despesas-cotista";
import { calcularAcertoContasCotistas, type ResultadoAcertoCotistas } from "@/lib/acerto-contas-cotistas";
import { numerosDocumentosDoLancamento } from "@/lib/financeiro-cotista-lancamentos";

const C = { navy: "#12365a", navy2: "#1c4b77", gold: "#d9ad59", ink: "#192b3d", muted: "#627386", line: "#dce4ec", soft: "#f2f6fa", blue: "#3475ae", green: "#4e8761", amber: "#d7a848", slate: "#8392a2", white: "#ffffff" };
const STYLE = StyleSheet.create({
  page: { padding: 28, paddingBottom: 43, fontFamily: "Helvetica", fontSize: 9, color: C.ink, backgroundColor: C.white },
  cover: { padding: 42, paddingBottom: 50, backgroundColor: C.navy, color: C.white, justifyContent: "space-between" },
  brand: { fontSize: 10, letterSpacing: 2.2, color: "#c4d7e8", fontFamily: "Helvetica-Bold" },
  coverBrandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  coverLogo: { width: 34, height: 34 },
  coverLabel: { color: C.gold, fontSize: 9, letterSpacing: 2.4, textTransform: "uppercase", marginBottom: 12 },
  coverTitle: { fontSize: 31, lineHeight: 1.12, fontFamily: "Helvetica-Bold", maxWidth: 430 },
  coverRule: { width: 58, height: 3, backgroundColor: C.gold, marginTop: 22, marginBottom: 20 },
  coverAircraft: { fontSize: 15, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  coverPeriod: { fontSize: 12, color: "#d4e1ed" },
  coverBottom: { borderTopWidth: 1, borderTopColor: "#49647f", paddingTop: 14, color: "#c4d7e8", fontSize: 8, lineHeight: 1.5 },
  sectionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 8, marginBottom: 16 },
  sectionName: { color: C.navy, fontSize: 8, letterSpacing: 1.4, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  period: { color: C.muted, fontSize: 8 },
  title: { color: C.navy, fontSize: 21, fontFamily: "Helvetica-Bold", marginBottom: 5 },
  subtitle: { color: C.muted, fontSize: 9, marginBottom: 14 },
  band: { backgroundColor: C.navy, color: C.white, padding: 16, borderRadius: 6, marginBottom: 13 },
  bandEyebrow: { fontSize: 8, color: "#c4d7e8", letterSpacing: 1, marginBottom: 5 },
  bandValue: { fontSize: 25, fontFamily: "Helvetica-Bold" },
  bandCaption: { fontSize: 8, color: "#d4e1ed", marginTop: 4 },
  kpis: { flexDirection: "row", gap: 8, marginBottom: 13 },
  kpi: { flex: 1, padding: 10, borderWidth: 1, borderColor: C.line, borderRadius: 6, backgroundColor: C.soft },
  kpiLabel: { color: C.muted, fontSize: 7.5 },
  kpiValue: { color: C.ink, fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 4 },
  sectionTitle: { color: C.navy, fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 7 },
  paragraph: { color: C.muted, fontSize: 8, lineHeight: 1.45, marginBottom: 5 },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 11, marginBottom: 10 },
  cardTitle: { color: C.navy, fontSize: 9, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "stretch", borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 5 },
  headRow: { flexDirection: "row", alignItems: "stretch", backgroundColor: C.soft, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 6 },
  cell: { fontSize: 7.2, color: C.ink, paddingHorizontal: 3, lineHeight: 1.25 },
  headCell: { fontSize: 7, color: C.muted, fontFamily: "Helvetica-Bold", paddingHorizontal: 3, lineHeight: 1.25 },
  totalRow: { flexDirection: "row", backgroundColor: C.soft, paddingVertical: 6, marginTop: 2 },
  foot: { position: "absolute", left: 28, right: 28, bottom: 18, borderTopWidth: 0.6, borderTopColor: C.line, paddingTop: 6, flexDirection: "row", justifyContent: "space-between", color: C.muted, fontSize: 7 },
  note: { backgroundColor: C.soft, borderLeftWidth: 3, borderLeftColor: C.gold, padding: 9, marginTop: 8, color: C.muted, fontSize: 8, lineHeight: 1.45 },
  legend: { flexDirection: "row", gap: 12, flexWrap: "wrap", marginTop: 7, marginBottom: 5 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4, fontSize: 7, color: C.muted },
  dot: { width: 7, height: 7, borderRadius: 4 },
  barTrack: { height: 7, backgroundColor: C.soft, borderRadius: 4, marginTop: 5, marginBottom: 6, overflow: "hidden" },
  footerSpace: { height: 2 },
});

const GROUPS = [
  { key: "fixos", label: "Fixos", color: C.blue },
  { key: "variaveis", label: "Variáveis", color: C.green },
  { key: "extras", label: "Extras", color: C.amber },
  { key: "naoClassificados", label: "Sem natureza informada", color: C.slate },
] as const;
type GroupKey = typeof GROUPS[number]["key"];

type Props = {
  balanco: Balanco;
  dashboard?: DashboardBalanco;
  participantes?: ParticipanteBalanco[];
  p?: ParticipanteBalanco;
  aeronave: string;
  cotistas?: CotistaAeronave[];
  fornecedores?: OpcaoFornecedorLancamento[];
  horasProjetadas?: number;
  fatorFixo?: number;
  lancamentos?: LinhaLancamento[];
  consolidado?: boolean;
  resultadoAcerto?: ResultadoAcertoCotistas;
};

function Kpi({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <View style={STYLE.kpi}><Text style={STYLE.kpiLabel}>{label}</Text><Text style={STYLE.kpiValue}>{value}</Text>{detail ? <Text style={[STYLE.paragraph, { marginTop: 3, marginBottom: 0 }]}>{detail}</Text> : null}</View>;
}

function Table({ headers, rows, widths, total, compact = false, textColumns = [0] }: { headers: string[]; rows: string[][]; widths?: number[]; total?: string[]; compact?: boolean; textColumns?: number[] }) {
  const flex = widths ?? headers.map(() => 1);
  const renderRow = (cells: string[], header = false, isTotal = false, key?: string | number) => (
    <View key={key} style={[isTotal ? STYLE.totalRow : header ? STYLE.headRow : STYLE.row, ...(compact ? [{paddingVertical:1.1}] : [])]} wrap={false}>
      {headers.map((_, index) => <Text key={index} style={[header ? STYLE.headCell : STYLE.cell, { flex: flex[index] ?? 1, textAlign: textColumns.includes(index) ? "left" : "right", ...(compact ? {fontSize:7,lineHeight:1.05} : {}) }]}>{cells[index] ?? "—"}</Text>)}
    </View>
  );
  return <View><View wrap={false}>{renderRow(headers, true)}</View>{rows.length ? rows.map((row, index) => renderRow(row, false, false, index)) : <Text style={STYLE.paragraph}>Não há registros para o período selecionado.</Text>}{total ? renderRow(total, false, true, "total") : null}</View>;
}

function PageFooter({ aeronave, participante }: { aeronave: string; participante?: string }) {
  return <View style={STYLE.foot} fixed><Text>SHARE BRASIL  ·  {aeronave}{participante ? `  ·  ${participante}` : ""}</Text><Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} /></View>;
}

function CategoryBars({ custo }: { custo: ParticipanteBalanco["custo"] }) {
  const groups = GROUPS.map(g=>({...g,value:custo[g.key]}));
  const max=Math.max(1,...groups.map(g=>g.value));
  const width=360, height=76, slot=width/groups.length;
  return <View>
    <Svg width={width} height={height}>
      <Line x1={0} y1={height-1} x2={width} y2={height-1} stroke={C.line} strokeWidth={1}/>
      {groups.map((g,i)=>{const h=Math.max(0,g.value/max*(height-8));return <Rect key={g.key} x={i*slot+slot*.25} y={height-1-h} width={slot*.5} height={h} fill={g.color}/>;})}
    </Svg>
    <View style={{width,flexDirection:"row"}}>{groups.map(g=><Text key={g.key} style={{flex:1,textAlign:"center",fontSize:7,color:C.muted}}>{g.label}</Text>)}</View>
    <View style={STYLE.legend}>{groups.map(g=><View key={g.key} style={STYLE.legendItem}><View style={[STYLE.dot,{backgroundColor:g.color}]}/><Text>{g.label}: {money(g.value)}</Text></View>)}</View>
  </View>;
}

function MonthlyChart({ mensal, emprestimos }: { mensal: ParticipanteBalanco["mensal"]; emprestimos?: Map<string, number> }) {
  const monthly = mensal;
  const width = 510;
  const height = 92;
  const slot = width / Math.max(monthly.length, 1);
  const barWidth = Math.min(slot * 0.56, 42);
  const max = Math.max(...monthly.map((item) => item.total+(emprestimos?.get(item.mes)??0)), 1);
  return <View>
    <Svg width={width} height={height}>
      <Line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke={C.line} strokeWidth={1} />
      {monthly.map((month, index) => {
        let y = height - 1;
        return [...GROUPS.map(group=>({...group,valor:month[group.key]})),{key:"emprestimo",color:C.gold,valor:emprestimos?.get(month.mes)??0}].map((group) => {
          const part = (group.valor / max) * (height - 12);
          y -= part;
          return part > 0 ? <Rect key={`${month.mes}-${group.key}`} x={index * slot + (slot - barWidth) / 2} y={y} width={barWidth} height={part} fill={group.color} /> : null;
        });
      })}
    </Svg>
    <View style={{ flexDirection: "row" }}>{monthly.map((month) => <Text key={month.mes} style={{ flex: 1, textAlign: "center", fontSize: 6.5, color: C.muted, marginTop: 3 }}>{month.nome}</Text>)}</View>
  </View>;
}

function ProjectionChart({ participante, meses, horasProjetadas, fatorFixo }: { participante: ParticipanteBalanco; meses: number; horasProjetadas: number; fatorFixo: number }) {
  if (participante.horas == null || participante.horas <= 0) return <Text style={STYLE.paragraph}>A projeção não está disponível para este cotista porque faltam horas registradas.</Text>;
  const data = Array.from({ length: 45 }, (_, index) => projetarCustos(participante.custo, participante.horas, meses, index + 1, fatorFixo)).filter((item) => item !== null);
  const values = data.map((item) => item.custoHora);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const path = values.map((value, index) => {
    const x = 6 + index * (498 / Math.max(values.length - 1, 1));
    const y = 78 - ((value - min) / Math.max(max - min, 1)) * 62;
    return `${index === 0 ? "M" : "L"} ${x} ${y}`;
  }).join(" ");
  const current = data[Math.max(0, Math.min(data.length - 1, horasProjetadas - 1))]?.custoHora;
  return <View>
    <Svg width={510} height={88}><Line x1="6" y1="78" x2="504" y2="78" stroke={C.line} strokeWidth={1} /><Path d={path} fill="none" stroke={C.blue} strokeWidth={2.5} /></Svg>
    <Text style={STYLE.paragraph}>Custo por hora estimado para {horasProjetadas} h/mês: {money(current)}. Estimativa pela natureza cadastrada ou classificada, ou pela média histórica do custo/hora, independente da forma de rateio.</Text>
  </View>;
}

function SectionHeading({ section, period }: { section: string; period: string }) {
  return <View style={STYLE.sectionTop}><Text style={STYLE.sectionName}>{section}</Text><Text style={STYLE.period}>{period}</Text></View>;
}

function participantLaunchRows(
  participant: ParticipanteBalanco,
  balanco: Balanco,
  dashboard: DashboardBalanco | undefined,
  cotistas: CotistaAeronave[],
  fornecedores: OpcaoFornecedorLancamento[],
  lancamentosLegados?: LinhaLancamento[],
) {
  const dashboardLancamentos = dashboard?.lancamentos ?? [];
  if (!dashboardLancamentos.length) {
    const linhas = lancamentosLegados?.length ? lancamentosLegados : participant.lancamentos;
    return {
      rows: linhas.map((linha) => [
        linha.data ? linha.data.slice(0, 10).split("-").reverse().join("/") : "—",
        "—",
        linha.descricao || "—",
        linha.fornecedor || "—",
        linha.categoria || "—",
        "—",
        "—",
        money(linha.totalCentavos),
        money(linha.suaParteCentavos),
      ]),
      totalParte: linhas.reduce((sum, linha) => sum + linha.suaParteCentavos, 0),
      totalBruto: linhas.reduce((sum, linha) => sum + linha.totalCentavos, 0),
    };
  }
  const cotista = cotistas.find((item) => [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].includes(participant.id))
    ?? cotistas.find((item) => item.nome.trim().toLocaleLowerCase("pt-BR") === participant.nome.trim().toLocaleLowerCase("pt-BR"));
  const originals = new Map(dashboardLancamentos.map((item) => [String(item.id), item]));
  const fallback = new Map(participant.lancamentos.map((line) => [line.id, line]));
  let totalParte = 0;
  let totalBruto = 0;
  const rows = dashboardLancamentos
    .filter((item) => balanco.meses.includes((item.dataEmissao || item.data).slice(0, 7)) && norm(item.fluxo) === "SAIDA" && !["CANCELADO", "CANCELADA"].includes(norm(item.status)))
    .flatMap((item) => {
      const original = originals.get(String(item.id)) as LancamentoEconomico | undefined;
      const line = fallback.get(String(item.id));
      const rateio = cotista && original ? rateioDoCotista(original, cotista, cotistas) : null;
      if (!rateio && !line) return [];
      const parteCentavos = rateio?.valorCentavos ?? line?.suaParteCentavos ?? 0;
      totalParte += parteCentavos;
      totalBruto += original ? valorPagoLancamento(original) : line?.totalCentavos ?? 0;
      return [[
        (item.dataEmissao || item.data).slice(0, 10).split("-").reverse().join("/"),
        original ? numerosDocumentosDoLancamento(original) || "—" : "—",
        item.descricao || "—",
        original ? nomeFornecedorLancamento(original, fornecedores) || line?.fornecedor || "—" : line?.fornecedor || "—",
        item.categoria || "Sem categoria",
        original ? tipoRateioLancamento(original) : "—",
        original ? nomePagadoresDoLancamento(original, cotistas) : "—",
        money(original ? valorPagoLancamento(original) : line?.totalCentavos),
        money(parteCentavos),
      ]];
    });
  return {
    rows,
    totalParte,
    totalBruto,
  };
}

function monthlyRows(participante: ParticipanteBalanco) {
  return participante.mensal.map((month) => [month.nome, money(month.fixos), money(month.variaveis), money(month.extras), money(month.naoClassificados), money(month.total), horas(month.horas), money(month.custoHora)]);
}

function AcertoPdf({resultado,ids}: {resultado:ResultadoAcertoCotistas;ids?:string[]}) {
  const b=resultado.balanco;
  return <View style={{marginTop:8}}>
    <Text style={STYLE.sectionTitle}>Acerto entre cotistas</Text>
    {!b ? <Text style={STYLE.paragraph}>{resultado.erro || "Fonte detalhada indisponível. Não foi utilizado saldo acumulado legado."}</Text> : <>
      <Text style={STYLE.paragraph}>Competências selecionadas · pagamentos pessoais confirmados até {b.fim.split("-").reverse().join("/")}.</Text>
      {b.avisos.length>0 && <Text style={STYLE.note}>Apuração preliminar: {b.avisos.length} aviso(s) de conciliação. Não efetue transferências antes de revisar as pendências na aba Acerto entre cotistas.</Text>}
      <Table headers={["Cotista","Custo atribuído","Pagamento pessoal","Diferença"]} widths={[2,1,1,1]} rows={b.saldos.filter(s=>s.dominio==="CLIENTES"&&(!ids||ids.includes(s.id))).map(s=>[s.nome,money(s.devidoCentavos),money(s.pagoCentavos),money(s.saldoCentavos)])}/>
      <Text style={STYLE.paragraph}>A diferença entre pagamento pessoal e custo não equivale necessariamente a uma dívida entre cotistas.</Text>
      {b.avisosDetalhados.length>0 && <View><Text style={STYLE.cardTitle}>Pendências de conciliação</Text>{b.avisosDetalhados.map(a=><Text key={a.mensagem} style={STYLE.paragraph}>{a.mensagem}{a.despesas.length ? " · "+[...new Set(a.despesas.map(d=>d.descricao||d.chave))].join("; ") : ""}</Text>)}</View>}
      <Text style={STYLE.cardTitle}>Quem deve a quem</Text>
      <Table headers={["Quem paga","Quem recebe","Valor"]} widths={[2,2,1]} textColumns={[0,1]} rows={b.compensacoes.filter(c=>!ids||ids.includes(c.deId)||ids.includes(c.paraId)).map(c=>[b.saldos.find(s=>s.id===c.deId)?.nome??c.deId,b.saldos.find(s=>s.id===c.paraId)?.nome??c.paraId,money(c.valorCentavos)])}/>
    </>}
  </View>;
}
export function ProjectionPage({aeronave,periodo,nome,rows,custo,meses,horasBase,fatorFixo}: {aeronave:string;periodo:string;nome:string;rows:string[][];custo:ParticipanteBalanco["custo"];meses:number;horasBase:number|null;fatorFixo:number}) {
  return <Page size="A4" orientation="landscape" style={[STYLE.page,{paddingTop:20,paddingBottom:36}]} wrap={false}>
    <View style={[STYLE.sectionTop,{marginBottom:7,paddingBottom:4}]}><Text style={STYLE.sectionName}>03 · Custo por hora</Text><Text style={STYLE.period}>{periodo}</Text></View>
    <Text style={[STYLE.title,{fontSize:16,marginBottom:3}]}>Tabela de projeção · 1 a 45 h/mês</Text>
    <Text style={[STYLE.subtitle,{marginBottom:5}]}>{nome} · {custo.naoClassificados===0?`Base fixa mensal: ${money(custo.fixos/Math.max(1,meses))} × ${fmt(fatorFixo)} · Horas registradas: ${horas(horasBase)}`:"Estimativa pela média histórica"}</Text>
    <Table compact headers={custo.naoClassificados===0?["Horas/mês","Fixo/h","Variável/h","Extra/h","Custo/h","Custo mensal"]:["Horas/mês","Custo/h histórico","Custo mensal estimado"]} rows={rows}/>
    <PageFooter aeronave={aeronave}/>
  </Page>;
}
function paginasConsolidadas({balanco,dashboardLancamentos,participantes,cotistas,fornecedores,aeronave,periodo,acerto,fatorFixo,horasProjetadas}: {balanco:Balanco;dashboardLancamentos:LancamentoEconomico[];participantes:ParticipanteBalanco[];cotistas:CotistaAeronave[];fornecedores:OpcaoFornecedorLancamento[];aeronave:string;periodo:string;acerto:ResultadoAcertoCotistas;fatorFixo:number;horasProjetadas:number}) {
  const despesas=dashboardLancamentos.slice().sort((a,b)=>(a.dataEmissao||a.data).localeCompare(b.dataEmissao||b.data)||String(a.id).localeCompare(String(b.id)));
  const cols=participantes.map(p=>({p,cotista:cotistas.find(c=>[c.id,c.cliente_id,c.socio_id,...(c.cotista_ids??[])].includes(p.id))}));
  const parte=(l:LancamentoEconomico,c:typeof cols[number])=>c.cotista?rateioDoCotista(l,c.cotista,cotistas):null;
  const rows=despesas.map(l=>[(l.dataEmissao||l.data).slice(0,10).split("-").reverse().join("/"),numerosDocumentosDoLancamento(l)||"—",l.descricao||"—",nomeFornecedorLancamento(l,fornecedores)||"—",l.categoria||"Sem categoria",tipoRateioLancamento(l),money(l.valorCentavos),nomePagadoresDoLancamento(l,cotistas),...cols.map(c=>{const r=parte(l,c);const fallback=c.p.lancamentos.find(item=>item.id===l.id);return r?`${fmt(r.percentual,2)}% · ${money(r.valorCentavos)}`:fallback?`${fmt(l.valorCentavos?fallback.suaParteCentavos/l.valorCentavos*100:0,2)}% · ${money(fallback.suaParteCentavos)}`:"—";}),l.vooEmprestimo||l.id.startsWith("emprestimo:")?money(l.valorCentavos):"—"]);
  const total=balanco.total;
  const proj=Array.from({length:45},(_,i)=>i+1).flatMap(h=>{const e=projetarCustos(total,balanco.totalHoras,balanco.meses.length,h,fatorFixo);return e?[e.metodo==="media_historica"?[`${h} h`,money(e.custoHora),money(e.custoMensal)]:[`${h} h`,money(e.fixoHora),money(e.variavelHora),money(e.extraHora),money(e.custoHora),money(e.custoMensal)]]:[];});
  const mRows=balanco.mensais.map(m=>[m.nome,...GROUPS.map(g=>money(m[g.key]-m.emprestimo[g.key])),money(m.total-m.emprestimo.total),money(m.emprestimo.total),money(m.total)]);
  const custoProjecao={...participantes[0],custo:total,horas:balanco.totalHoras};
  const semEmprestimo=total.total-balanco.totalEmprestimos;
  const mensalSemEmprestimo=balanco.mensais.map(m=>({...m,fixos:m.fixos-m.emprestimo.fixos,variaveis:m.variaveis-m.emprestimo.variaveis,extras:m.extras-m.emprestimo.extras,naoClassificados:m.naoClassificados-m.emprestimo.naoClassificados,total:m.total-m.emprestimo.total}));
  return [
    <Page key="consolidado-balanco" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="01 · Balanço" period={periodo}/>
      <Text style={STYLE.title}>Balanço consolidado · {aeronave}</Text>
      <View style={STYLE.kpis}><Kpi label="Gastos sem empréstimo" value={money(semEmprestimo)}/><Kpi label="Adicional de empréstimos" value={money(balanco.totalEmprestimos)}/><Kpi label="Total da aeronave" value={money(total.total)}/><Kpi label="Horas da aeronave" value={horas(balanco.totalHoras)}/></View>
      <Text style={STYLE.sectionTitle}>Composição do custo</Text>
      <View style={{flexDirection:"row",gap:14,alignItems:"center"}}><View style={{flex:1}}><CategoryBars custo={total}/></View><View style={{flex:1}}><Table headers={["Grupo","Valor"]} rows={GROUPS.map(g=>[g.label,money(total[g.key])])} total={["Total",money(total.total)]}/></View></View>
      <Text style={STYLE.sectionTitle}>Custo atribuído por cotista</Text>
      <Table headers={["Cotista","Cota","Custo atribuído","Horas","Custo/h"]} widths={[2,1,1,1,1]} rows={participantes.map(p=>[p.nome,p.quota==null?"—":`${fmt(p.quota)}%`,money(p.custo.total),horas(p.horas),money(p.custoHora)])}/>
      <PageFooter aeronave={aeronave}/>
    </Page>,
    <Page key="consolidado-analise" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="01 · Balanço" period={periodo}/>
      <Text style={STYLE.title}>Gastos por categoria da aeronave</Text>
      <Table headers={["Categoria","Sem empréstimo","Empréstimos","Total"]} widths={[2,1,1,1]} rows={balanco.categorias.map(c=>[c.nome,money(c.total-c.emprestimo),money(c.emprestimo),money(c.total)])} total={["Total",money(semEmprestimo),money(balanco.totalEmprestimos),money(total.total)]}/>
      <Text style={STYLE.sectionTitle}>Evolução da aeronave</Text>
      <MonthlyChart mensal={mensalSemEmprestimo} emprestimos={new Map(balanco.mensais.map(m=>[m.mes,m.emprestimo.total]))}/>
      <View style={STYLE.legend}>{GROUPS.map(g=><View key={g.key} style={STYLE.legendItem}><View style={[STYLE.dot,{backgroundColor:g.color}]}/><Text>{g.label}</Text></View>)}</View>
      <Text style={STYLE.paragraph}>Empréstimos (dourado) são adicionais ao custo dos proprietários, sem rateio entre eles.</Text>
      <Text style={STYLE.sectionTitle}>Detalhamento mensal de custos</Text>
      <Table compact headers={["Mês","Fixos","Variáveis","Extras","Sem natureza","Sem empréstimo","Empréstimos","Total"]} widths={[1.4,1,1,1,1,1,1,1]} rows={mRows} total={["Total",...GROUPS.map(g=>money(total[g.key]-balanco.mensais.reduce((s,m)=>s+m.emprestimo[g.key],0))),money(semEmprestimo),money(balanco.totalEmprestimos),money(total.total)]}/>
      <PageFooter aeronave={aeronave}/>
    </Page>,
    <Page key="consolidado-acerto" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="01 · Balanço" period={periodo}/><AcertoPdf resultado={acerto}/><PageFooter aeronave={aeronave}/>
    </Page>,
    <Page key="consolidado-lancamentos" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="02 · Lançamentos" period={periodo}/>
      <Text style={STYLE.title}>Lançamentos · todos os cotistas</Text>
      <Text style={STYLE.subtitle}>{despesas.length} despesas · rateio percentual e valor por cotista · cada lançamento listado uma vez</Text>
      <Table headers={["Emissão","Doc.","Descrição","Fornecedor","Categoria","Rateio","Valor total","Pago por",...cols.map(c=>c.p.nome),"Empréstimo"]} widths={[.7,.55,1.65,1,1,.7,.85,1.1,...cols.map(()=>1.1),.85]} textColumns={[0,1,2,3,4,5,7]} rows={rows} total={["","","","","","",money(total.total),"",...cols.map(c=>money(c.p.custo.total)),money(balanco.totalEmprestimos)]}/>
      <Text style={STYLE.note}>O valor total é o custo da despesa, não o valor efetivamente pago. Empréstimos não são distribuídos aos cotistas proprietários.</Text>
      <PageFooter aeronave={aeronave}/>
    </Page>,
    <Page key="consolidado-custo" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="03 · Custo por hora" period={periodo}/>
      <Text style={STYLE.title}>Utilização e projeção da aeronave</Text>
      <View style={STYLE.kpis}><Kpi label="Custo/hora da aeronave" value={money(balanco.custoHora)}/><Kpi label="Horas registradas" value={horas(balanco.totalHoras)}/></View>
      <View style={STYLE.card}><ProjectionChart participante={custoProjecao} meses={balanco.meses.length} horasProjetadas={horasProjetadas} fatorFixo={fatorFixo}/></View>
      <Text style={STYLE.note}>Projeção da aeronave completa, incluindo os empréstimos no custo histórico; não é previsão de manutenção nem compromisso de custo.</Text><PageFooter aeronave={aeronave}/>
    </Page>,
    ...(proj.length?[<ProjectionPage key="consolidado-projecao" aeronave={aeronave} periodo={periodo} nome="Aeronave completa" rows={proj} custo={total} meses={balanco.meses.length} horasBase={balanco.totalHoras} fatorFixo={fatorFixo}/>]:[]),
    <Page key="consolidado-diario" size="A4" orientation="landscape" style={STYLE.page}>
      <SectionHeading section="04 · Diário de bordo" period={periodo}/><Text style={STYLE.title}>Histórico de voos · {aeronave}</Text>
      <Table headers={["Data","Voo","Trecho","DEP","POU","Tempo voo","Tempo total","Tripulação","Natureza"]} widths={[.8,.5,1.6,.6,.6,.7,.7,1.4,1.1]} textColumns={[0,2,7,8]} rows={balanco.voos.map(v=>[v.data.slice(0,10).split("-").reverse().join("/"),v.numero??"—",v.trecho||`${v.origem||"—"} × ${v.destino||"—"}`,v.tempoDep?.slice(0,5)||"—",v.tempoPou?.slice(0,5)||"—",horas(v.horasVoo),horas(v.horas),[v.comandante,v.copiloto].filter(Boolean).join(" / ")||"—",v.emprestado?"Empréstimo":v.natureza||"—"])}/>
      <PageFooter aeronave={aeronave}/>
    </Page>
  ];
}

function reportTitle(period: string) {
  return period.includes(" · ") ? `${period.split(" · ").length} meses selecionados` : period;
}

export function BalancoClientePdf({ balanco, dashboard, participantes, p, aeronave, cotistas = [], fornecedores = [], horasProjetadas = 10, fatorFixo = 1, lancamentos, consolidado = false, resultadoAcerto }: Props) {
  const participantesDoPdf = participantes ?? (p ? [p] : []);
  const acerto = resultadoAcerto ?? calcularAcertoContasCotistas(dashboard?.balanco_fontes, balanco.meses);
  const periodo = balanco.meses.map(rotuloMesCotista).join(" · ");
  const periodoCurto = reportTitle(periodo);
  const geradoEm = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date());
  const dashboardLancamentos = dashboard?.lancamentos ?? [];
  const lancamentosDoPeriodo = dashboardLancamentos.filter((item) => balanco.meses.includes((item.dataEmissao || item.data || "").slice(0, 7)) && norm(item.fluxo) === "SAIDA" && !["CANCELADO", "CANCELADA"].includes(norm(item.status)));

  return <Document title={`Fechamento financeiro · ${aeronave} · ${periodo}`} author="Share Brasil" subject="Relatório completo do fechamento financeiro por cotista">
    <Page size="A4" orientation="landscape" style={STYLE.cover}>
      <View><View style={STYLE.coverBrandRow}><Image src="/icon.png" style={STYLE.coverLogo} /><Text style={STYLE.brand}>SHARE BRASIL</Text></View><View style={{ height: 1, backgroundColor: "#49647f", marginTop: 14 }} /></View>
      <View>
        <Text style={STYLE.coverLabel}>Relatório financeiro · fechamento completo</Text>
        <Text style={STYLE.coverTitle}>Balanço financeiro</Text>
        <View style={STYLE.coverRule} />
        <Text style={STYLE.coverAircraft}>{aeronave}</Text>
        <Text style={STYLE.coverPeriod}>{periodo}</Text>
      </View>
      <View style={STYLE.coverBottom}>
        <Text>Cotistas incluídos: {participantesDoPdf.map((item) => item.nome).join(" · ") || "Nenhum cotista selecionado"}</Text>
        <Text style={{ marginTop: 4 }}>Gerado em {geradoEm} · Dados do período selecionado no fechamento</Text>
      </View>
    </Page>

    {consolidado && dashboardLancamentos.length > 0 ? paginasConsolidadas({balanco, dashboardLancamentos:lancamentosDoPeriodo, participantes:participantesDoPdf, cotistas, fornecedores, aeronave, periodo:periodoCurto, acerto, fatorFixo, horasProjetadas}) : participantesDoPdf.map((participante) => {
      const indicadoresOperacionais = calcularIndicadoresViagemCombustivel(participante.lancamentos);
      const launchReport = participantLaunchRows(participante, balanco, dashboard, cotistas, fornecedores, lancamentos);
      const launchRows = launchReport.rows;
      const totalParte = launchReport.totalParte;
      const lancamentosIncluidos = dashboardLancamentos.length ? lancamentosDoPeriodo.length : launchRows.length;
      const vooRows = participante.voos.map((voo) => [
        voo.data ? voo.data.slice(0, 10).split("-").reverse().join("/") : "—",
        voo.numero || (voo.numeroSequencial == null ? "—" : String(voo.numeroSequencial)),
        voo.trecho || `${voo.origem || "—"} × ${voo.destino || "—"}`,
        voo.tempoDep?.slice(0, 5) || "—",
        voo.tempoPou?.slice(0, 5) || "—",
        horas(voo.horasVoo),
        horas(voo.horas),
        horas(horasAtribuidas(voo)),
        fmt(voo.pousos, 0),
        fmt(voo.distanciaNm),
        [voo.comandante, voo.copiloto].filter(Boolean).join(" / ") || "—",
        `${voo.natureza || (voo.emprestado ? "Voo emprestado" : "Operação da aeronave")}${voo.compartilhado ? ` · Compartilhado (${fmt(voo.percentualAtribuido)}%)` : ""}`,
      ]);
      const custoCategorias = GROUPS.map((group) => [group.label, money(participante.custo[group.key]), `${fmt(participante.custo.total ? participante.custo[group.key] / participante.custo.total * 100 : 0, 1)}%`]);
      const projecaoRows = Array.from({ length: 45 }, (_, index) => index + 1).flatMap((hours) => {
        const estimate = projetarCustos(participante.custo, participante.horas, balanco.meses.length, hours, fatorFixo);
        return estimate ? [estimate.metodo === "media_historica"
          ? [`${hours} h`, money(estimate.custoHora), money(estimate.custoMensal)]
          : [`${hours} h`, money(estimate.fixoHora), money(estimate.variavelHora), money(estimate.extraHora), money(estimate.custoHora), money(estimate.custoMensal)]] : [];
      });
      const mesesCotista = participante.mensal;
      const todosMesesCotista = mesesCotista.reduce((sum, month) => sum + month.total, 0);

      return [
        <Page key={`${participante.id}-balanco`} size="A4" orientation="landscape" style={STYLE.page}>
          <SectionHeading section="01 · Balanço" period={periodoCurto} />
          <Text style={STYLE.title}>{participante.nome}</Text>
          <Text style={STYLE.subtitle}>{participante.holding ? "Sócio de holding" : "Cotista"} · {aeronave} · Cota contratual {participante.quota == null ? "não informada" : `${fmt(participante.quota, 1)}%`}</Text>
          <View style={STYLE.band}><Text style={STYLE.bandEyebrow}>CUSTO ATRIBUÍDO NO PERÍODO</Text><Text style={STYLE.bandValue}>{money(participante.custo.total)}</Text><Text style={STYLE.bandCaption}>{periodo}</Text></View>
          <View style={STYLE.kpis}>
            <Kpi label="Média mensal" value={money(balanco.meses.length ? participante.custo.total / balanco.meses.length : 0)} detail={`${balanco.meses.length} mês(es)`} />
            <Kpi label="Horas atribuídas" value={horas(participante.horas)} detail={`${participante.voos.length} etapa(s) · ${horas(participante.horasCompartilhadas)} compartilhadas`} />
            <Kpi label="Custo por hora" value={money(participante.custoHora)} detail="Com base nas horas registradas" />
          </View>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }} wrap={false}>
            {[
              { titulo: "Despesas de viagem", indicador: indicadoresOperacionais.viagens, unidade: "lançamento(s)", ticket: "Ticket médio por lançamento" },
              { titulo: "Combustível", indicador: indicadoresOperacionais.combustivel, unidade: "abastecimento(s)", ticket: "Ticket médio por abastecimento" },
            ].map((item) => <View key={item.titulo} style={[STYLE.card, { flex: 1, marginBottom: 0, padding: 9 }]}>
              <Text style={STYLE.cardTitle}>{item.titulo}</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={STYLE.kpiLabel}>Custo atribuído no período</Text>
                  <Text style={STYLE.kpiValue}>{money(item.indicador.totalCentavos)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={STYLE.kpiLabel}>{item.ticket}</Text>
                  <Text style={STYLE.kpiValue}>{money(item.indicador.ticketMedioCentavos)}</Text>
                </View>
              </View>
              <Text style={[STYLE.paragraph, { marginTop: 4, marginBottom: 0 }]}>
                {item.indicador.quantidade} {item.unidade} · valores atribuídos ao cotista
              </Text>
            </View>)}
          </View>
          <Text style={STYLE.sectionTitle}>Composição do custo</Text>
          <View style={STYLE.card}><CategoryBars custo={participante.custo} /><Table headers={["Grupo", "Valor", "% do total"]} widths={[2, 1, 1]} rows={custoCategorias} total={["Total atribuído", money(participante.custo.total), "100%"]} /><Text style={[STYLE.paragraph, { marginTop: 6 }]}>Natureza: informação cadastrada ou regra da categoria e descrição. A forma de rateio permanece independente.</Text></View>
          <Text style={STYLE.sectionTitle}>Resumo mês a mês</Text>
          <View style={STYLE.card}><MonthlyChart mensal={participante.mensal} /><Table headers={["Mês", "Fixos", "Variáveis", "Extras", "Sem natureza", "Total", "Horas", "Custo/h"]} widths={[1.2, 1, 1, 1, 1, 1, .75, 1]} rows={monthlyRows(participante)} total={["Total", money(participante.custo.fixos), money(participante.custo.variaveis), money(participante.custo.extras), money(participante.custo.naoClassificados), money(todosMesesCotista), horas(participante.horas), money(participante.custoHora)]} /></View>
          <AcertoPdf resultado={acerto} ids={[participante.id]} />
          <PageFooter aeronave={aeronave} participante={participante.nome} />
        </Page>,

        <Page key={`${participante.id}-lancamentos`} size="A4" orientation="landscape" style={STYLE.page}>
          <SectionHeading section="02 · Lançamentos" period={periodoCurto} />
          <Text style={STYLE.title}>Despesas atribuídas a {participante.nome}</Text>
          <Text style={STYLE.subtitle}>{lancamentosIncluidos} lançamento(s) no relatório · {launchRows.length} com valor atribuído ao cotista</Text>
          <View style={STYLE.card}>
            <Table headers={["Emissão", "Documento", "Descrição", "Fornecedor", "Categoria", "Tipo de rateio", "Pago por", dashboardLancamentos.length ? "Valor pago" : "Valor registrado", "Parte do cotista"]}
              widths={[.8, .9, 1.5, 1.15, 1.05, 1.1, .9, .85, .95]} rows={launchRows}
              total={["", "", "", "", "", "", "Total atribuído", money(launchReport.totalBruto), money(totalParte)]} />
          </View>
          <Text style={STYLE.note}>{dashboardLancamentos.length ? "Os valores da coluna “Parte do cotista” seguem os rateios registrados. O valor pago é informado separadamente e não substitui o valor rateado." : "Detalhamento disponível no demonstrativo existente do cotista; os valores são apresentados como registrados, sem inferir pagamento ou rateio adicional."}</Text>
          <PageFooter aeronave={aeronave} participante={participante.nome} />
        </Page>,

        <Page key={`${participante.id}-custo-hora`} size="A4" orientation="landscape" style={STYLE.page}>
          <SectionHeading section="03 · Custo por hora" period={periodoCurto} />
          <Text style={STYLE.title}>Utilização e projeção</Text>
          <Text style={STYLE.subtitle}>{participante.nome} · valores calculados para o período selecionado</Text>
          <View style={STYLE.kpis}>
            <Kpi label="Custo/hora do cotista" value={money(participante.custoHora)} detail={`${horas(participante.horas)} registradas`} />
            <Kpi label="Custo/hora da aeronave" value={money(balanco.custoHora)} detail={`${horas(balanco.totalHoras)} totais`} />
            <Kpi label="Cota contratual" value={participante.quota == null ? "—" : `${fmt(participante.quota, 1)}%`} detail="Participação societária atual" />
          </View>
          <View style={STYLE.card}>
            <Text style={STYLE.cardTitle}>Composição mensal do custo</Text>
            <MonthlyChart mensal={participante.mensal} />
            <View style={STYLE.legend}>{GROUPS.map((group) => <View key={group.key} style={STYLE.legendItem}><View style={[STYLE.dot, { backgroundColor: group.color }]} /><Text>{group.label}</Text></View>)}</View>
          </View>
          <View style={STYLE.card}>
            <Text style={STYLE.cardTitle}>Projeção do custo por hora · {horasProjetadas} h/mês</Text>
            {participante.custo.naoClassificados === 0 ? <Text style={STYLE.paragraph}>Base fixa mensal: {money(participante.custo.fixos / balanco.meses.length)} × {fmt(fatorFixo)}. Ajuste aplicado apenas à projeção.</Text> : <Text style={STYLE.paragraph}>Estimativa pela média histórica do custo/hora. A forma de rateio não define a natureza econômica do gasto; não há separação presumida entre parcelas fixas, variáveis e extras.</Text>}
            <ProjectionChart participante={participante} meses={balanco.meses.length} horasProjetadas={horasProjetadas} fatorFixo={fatorFixo} />
            <Text style={[STYLE.paragraph, { marginTop: 7 }]}>Projeção estimada pela natureza cadastrada ou classificada, ou pela média histórica; não é previsão de manutenção nem compromisso de custo.</Text>
          </View>
          <View style={STYLE.card} wrap={false}>
            <Text style={STYLE.cardTitle}>Utilização frente à cota</Text>
            <Text style={STYLE.paragraph}>Participação nas horas voadas: {participante.uso == null ? "—" : `${fmt(participante.uso, 1)}%`} · Referência proporcional: {horas(participante.referencia)} · Diferença: {horas(participante.saldoHoras)}.</Text>
          </View>
          <PageFooter aeronave={aeronave} participante={participante.nome} />
        </Page>,

        ...(projecaoRows.length ? [<ProjectionPage key={`${participante.id}-projecao`} aeronave={aeronave} periodo={periodoCurto} nome={participante.nome} rows={projecaoRows} custo={participante.custo} meses={balanco.meses.length} horasBase={participante.horas} fatorFixo={fatorFixo}/>] : []),

        <Page key={`${participante.id}-diario`} size="A4" orientation="landscape" style={STYLE.page}>
          <SectionHeading section="04 · Diário de bordo" period={periodoCurto} />
          <Text style={STYLE.title}>Histórico de voos · {participante.nome}</Text>
          <Text style={STYLE.subtitle}>{participante.voos.length} etapa(s) vinculada(s) ao cotista no período selecionado</Text>
          {participante.voos.length ? <View style={STYLE.card}><Table headers={["Data", "Voo", "Trecho", "DEP", "POU", "T. voo", "T. total", "H. atribuídas", "Pousos", "Dist. NM", "Tripulação", "Natureza"]} widths={[.85, .4, 1.5, .55, .55, .6, .6, .7, .5, .6, 1.25, 1.3]} rows={vooRows} /></View> : <View style={STYLE.card}><Text style={STYLE.paragraph}>Nenhum voo operacional vinculado a este cotista no período selecionado.</Text></View>}
          <Text style={STYLE.note}>Custo/hora = custo atribuído ÷ horas totais atribuídas (acionamento até corte), calculadas pelos horários quando disponíveis; na ausência deles, usa o tempo registrado. Traslados e voos de teste são divididos igualmente entre cotistas ativos do cadastro atual, sem duplicar as horas da aeronave. Voos emprestados pertencem ao tomador identificado. Registros sem titular ficam pendentes de vínculo.</Text>
          {balanco.voosSemVinculo.length > 0 && <Text style={STYLE.note}>{balanco.voosSemVinculo.length} voo(s) da aeronave sem titular identificado no período; não compõem as horas deste cotista.</Text>}
          <PageFooter aeronave={aeronave} participante={participante.nome} />
        </Page>
      ];
    })}
  </Document>;
}

