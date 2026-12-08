import type { ComponentProps, ReactNode } from "react";
import { Circle, Defs, Document, Image, Line, LinearGradient, Page, Path, Rect, Stop, Svg, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import type { LancamentoEconomico } from "@/lib/financeiro-share-api";
import { nomeFornecedorLancamento, nomePagadoresDoLancamento, numerosDocumentosDoLancamento, rateioDoCotista, tipoRateioLancamento, valorPagoLancamento, type OpcaoFornecedorLancamento } from "@/lib/financeiro-cotista-lancamentos";
import { fmt, horas, horasAtribuidas, money, norm, projetarCustos, type Balanco, type DashboardBalanco, type LinhaLancamento, type ParticipanteBalanco } from "@/lib/balanco-aeronave";
import { rotuloMesCotista } from "@/lib/financeiro-cotista-periodo";
import { calcularIndicadoresViagemCombustivel } from "@/lib/indicadores-despesas-cotista";
import { calcularAcertoContasCotistas, type ResultadoAcertoCotistas } from "@/lib/acerto-contas-cotistas";

/* ───────────────────────── Paleta (cores fortes) ───────────────────────── */
const C = {
  navy: "#0a2540", navy2: "#14487a", navy3: "#06182c",
  gold: "#e5a823", goldSoft: "#fff1cc",
  ink: "#0f1f33", muted: "#5a6b7e", line: "#d3deea", soft: "#eaf1f8", zebra: "#f5f9fd",
  blue: "#1d6fd1", green: "#16a05a", amber: "#f0a500", red: "#c0392b", white: "#ffffff",
  shadow: "#6d86a1",
};

type ViewStyle = ComponentProps<typeof View>["style"];

const STYLE = StyleSheet.create({
  page: { padding: 28, paddingTop: 30, paddingBottom: 46, fontFamily: "Helvetica", fontSize: 9, color: C.ink, backgroundColor: C.white },
  cover: { padding: 0, backgroundColor: C.navy3, color: C.white },
  sectionName: { color: C.navy, fontSize: 9, letterSpacing: 1.6, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  period: { color: C.muted, fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  title: { color: C.navy, fontSize: 23, fontFamily: "Helvetica-Bold" },
  subtitle: { color: C.muted, fontSize: 9, marginTop: 5 },
  kpiLabel: { color: C.muted, fontSize: 7.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.6 },
  kpiValue: { color: C.navy, fontSize: 15, fontFamily: "Helvetica-Bold", marginTop: 4 },
  sectionTitle: { color: C.navy, fontSize: 12.5, fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 8 },
  paragraph: { color: C.muted, fontSize: 8, lineHeight: 1.4 },
  cardTitle: { color: C.navy, fontSize: 9.5, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  cell: { fontSize: 7.4, color: C.ink, paddingHorizontal: 4, lineHeight: 1.25 },
  foot: { position: "absolute", left: 28, right: 28, bottom: 16, borderTopWidth: 0.8, borderTopColor: C.line, paddingTop: 6, flexDirection: "row", justifyContent: "space-between", color: C.muted, fontSize: 7 },
  legend: { flexDirection: "row", gap: 12, flexWrap: "wrap", marginTop: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4, fontSize: 7.5, color: C.muted },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

/* Toda despesa tem categoria/natureza: eventual "sem natureza" é somado em Variáveis. */
const GROUPS = [
  { key: "fixos", label: "Fixos", color: C.blue },
  { key: "variaveis", label: "Variáveis", color: C.green },
  { key: "extras", label: "Extras", color: C.amber },
] as const;
type Nat = { fixos: number; variaveis: number; extras: number; naoClassificados: number };
const g3 = (x: Nat) => ({ fixos: x.fixos, variaveis: x.variaveis + x.naoClassificados, extras: x.extras });

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s);
const dataBr = (s: string) => s.slice(0, 10).split("-").reverse().join("/");
const mesCapa = (m: string) => {
  const [mes, ano] = rotuloMesCotista(m).split(" de ");
  return (ano ? `${mes} / ${ano}` : mes).toUpperCase();
};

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

/* ───────────────────────── Blocos visuais ───────────────────────── */

/** Cartão com sombra e relevo simulados (react-pdf não tem box-shadow). */
function Elevated({ children, style, accent, pad = 11, radius = 7 }: { children: ReactNode; style?: ViewStyle; accent?: string; pad?: number; radius?: number }) {
  return (
    <View style={[{ position: "relative", marginBottom: 11 }, style ?? {}]}>
      <View style={{ position: "absolute", top: 4, left: 3, right: -1, bottom: -4, backgroundColor: C.shadow, opacity: 0.16, borderRadius: radius + 1 }} />
      <View style={{ position: "absolute", top: 2, left: 1.5, right: -0.5, bottom: -2, backgroundColor: C.shadow, opacity: 0.24, borderRadius: radius }} />
      <View style={{ backgroundColor: C.white, borderWidth: 0.7, borderColor: C.line, borderRadius: radius, overflow: "hidden" }}>
        {accent ? <View style={{ height: 3.5, backgroundColor: accent }} /> : null}
        <View style={{ padding: pad }}>{children}</View>
      </View>
    </View>
  );
}

function Kpi({ label, value, detail, accent = C.blue, style }: { label: string; value: string; detail?: string; accent?: string; style?: ViewStyle }) {
  return (
    <Elevated accent={accent} style={[{ flex: 1, marginBottom: 0 }, style ?? {}]} pad={10}>
      <Text style={STYLE.kpiLabel}>{label}</Text>
      <Text style={STYLE.kpiValue}>{value}</Text>
      {detail ? <Text style={[STYLE.paragraph, { marginTop: 3 }]}>{detail}</Text> : null}
    </Elevated>
  );
}

type TableProps = {
  headers: string[]; rows: string[][]; widths?: number[]; total?: string[]; compact?: boolean; textColumns?: number[];
  tone?: (cell: string, col: number) => string | undefined;
};

function Table({ headers, rows, widths, total, compact = false, textColumns = [0], tone }: TableProps) {
  const flex = widths ?? headers.map(() => 1);
  const fs = compact ? 6.8 : 7.4;
  const pv = compact ? 2.5 : 4.4;
  const renderRow = (cells: string[], kind: "head" | "row" | "total", key: string | number, index = 0) => {
    const bg = kind === "head" ? C.navy : kind === "total" ? C.navy2 : index % 2 ? C.zebra : C.white;
    const color = kind === "row" ? C.ink : C.white;
    return (
      <View key={key} wrap={false} style={{
        flexDirection: "row", alignItems: "stretch", backgroundColor: bg, paddingVertical: pv,
        borderBottomWidth: kind === "row" ? 0.5 : 0, borderBottomColor: C.line,
        ...(kind === "head" ? { borderTopLeftRadius: 5, borderTopRightRadius: 5 } : {}),
        ...(kind === "total" ? { borderBottomLeftRadius: 5, borderBottomRightRadius: 5, borderTopWidth: 1.5, borderTopColor: C.gold } : {}),
      }}>
        {headers.map((_, i) => {
          const text = cells[i] ?? "—";
          const toned = kind === "row" ? tone?.(text, i) : undefined;
          return (
            <Text key={i} style={[STYLE.cell, {
              flex: flex[i] ?? 1, textAlign: textColumns.includes(i) ? "left" : "right", color: toned ?? color, fontSize: fs,
              ...(kind !== "row" ? { fontFamily: "Helvetica-Bold" } : {}),
              ...(kind === "head" ? { fontSize: fs - 0.2, letterSpacing: 0.3 } : {}),
            }]}>{text}</Text>
          );
        })}
      </View>
    );
  };
  const body = rows.map((r, i) => renderRow(r, "row", i, i));
  let content: ReactNode[];
  if (total) {
    const tail = <View key="tail" wrap={false}>{body.length ? body[body.length - 1] : null}{renderRow(total, "total", "total")}</View>;
    content = [...body.slice(0, -1), tail];
  } else content = body;
  return (
    <View style={{ borderRadius: 6, borderWidth: 0.7, borderColor: C.line }}>
      <View wrap={false}>{renderRow(headers, "head", "head")}</View>
      {rows.length ? content : <Text style={[STYLE.paragraph, { padding: 8 }]}>Não há registros para o período selecionado.</Text>}
    </View>
  );
}

function Chrome({ aeronave, participante }: { aeronave: string; participante?: string }) {
  return (
    <>
      <View fixed style={{ position: "absolute", top: 0, left: 0, right: 0, height: 7, backgroundColor: C.navy }} />
      <View fixed style={{ position: "absolute", top: 0, left: 0, width: 130, height: 7, backgroundColor: C.gold }} />
      <View style={STYLE.foot} fixed>
        <Text>SHARE BRASIL  ·  {aeronave}{participante ? `  ·  ${participante}` : ""}</Text>
        <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
      </View>
    </>
  );
}

function SectionHeading({ section, period }: { section: string; period: string }) {
  const [n, ...rest] = section.split(" · ");
  const numbered = rest.length > 0;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, paddingBottom: 7, borderBottomWidth: 1.6, borderBottomColor: C.gold }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        {numbered ? <View style={{ backgroundColor: C.navy, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 3 }}><Text style={{ color: C.gold, fontSize: 8.5, fontFamily: "Helvetica-Bold" }}>{n}</Text></View> : null}
        <Text style={STYLE.sectionName}>{numbered ? rest.join(" · ") : section}</Text>
      </View>
      <Text style={STYLE.period}>{period}</Text>
    </View>
  );
}

function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <View style={{ marginBottom: 13 }}>
      <Text style={STYLE.title}>{children}</Text>
      <View style={{ width: 48, height: 3.5, backgroundColor: C.gold, borderRadius: 2, marginTop: 5 }} />
      {sub ? <Text style={STYLE.subtitle}>{sub}</Text> : null}
    </View>
  );
}

/** Barras horizontais por grupo de custo. */
function GroupBars({ v }: { v: { fixos: number; variaveis: number; extras: number } }) {
  const total = Math.max(1, v.fixos + v.variaveis + v.extras);
  return (
    <View>
      {GROUPS.map((g) => {
        const value = v[g.key];
        const pct = value / total * 100;
        return (
          <View key={g.key} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
              <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", color: C.navy }}>{g.label}</Text>
              <Text style={{ fontSize: 8, color: C.muted }}>{money(value)}  ·  {fmt(pct, 1)}%</Text>
            </View>
            <View style={{ height: 9, backgroundColor: C.soft, borderRadius: 5, overflow: "hidden" }}>
              <View style={{ width: `${Math.max(pct, value > 0 ? 2 : 0)}%`, height: 9, backgroundColor: g.color, borderRadius: 5 }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

type Mes3 = { mes: string; nome: string; fixos: number; variaveis: number; extras: number; total: number };

function MonthlyChart({ mensal, emprestimos, width = 730, height = 78 }: { mensal: Mes3[]; emprestimos?: Map<string, number>; width?: number; height?: number }) {
  const slot = width / Math.max(mensal.length, 1);
  const barWidth = Math.min(slot * 0.5, 64);
  const max = Math.max(...mensal.map((m) => m.total + (emprestimos?.get(m.mes) ?? 0)), 1);
  return (
    <View>
      <Svg width={width} height={height}>
        {[0, 1, 2].map((i) => <Line key={i} x1={0} x2={width} y1={4 + i * (height - 5) / 2} y2={4 + i * (height - 5) / 2} stroke={C.line} strokeWidth={0.6} />)}
        {mensal.map((m, index) => {
          let y = height - 1;
          const parts = [...GROUPS.map((g) => ({ key: g.key, color: g.color, valor: m[g.key] })), { key: "emprestimo", color: C.gold, valor: emprestimos?.get(m.mes) ?? 0 }];
          return parts.map((part) => {
            const h = (part.valor / max) * (height - 10);
            y -= h;
            return h > 0 ? <Rect key={`${m.mes}-${part.key}`} x={index * slot + (slot - barWidth) / 2} y={y} width={barWidth} height={h} fill={part.color} /> : null;
          });
        })}
      </Svg>
      <View style={{ flexDirection: "row", marginTop: 3 }}>
        {mensal.map((m) => (
          <View key={m.mes} style={{ flex: 1, alignItems: "center" }}>
            <Text style={{ fontSize: 7, color: C.navy, fontFamily: "Helvetica-Bold" }}>{m.nome}</Text>
            <Text style={{ fontSize: 7, color: C.muted }}>{money(m.total + (emprestimos?.get(m.mes) ?? 0))}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Legend({ loan = false }: { loan?: boolean }) {
  return (
    <View style={STYLE.legend}>
      {GROUPS.map((g) => <View key={g.key} style={STYLE.legendItem}><View style={[STYLE.dot, { backgroundColor: g.color }]} /><Text>{g.label}</Text></View>)}
      {loan ? <View style={STYLE.legendItem}><View style={[STYLE.dot, { backgroundColor: C.gold }]} /><Text>Voos emprestados</Text></View> : null}
    </View>
  );
}

function ProjectionChart({ participante, meses, horasProjetadas, fatorFixo, width = 730, height = 150 }: { participante: ParticipanteBalanco; meses: number; horasProjetadas: number; fatorFixo: number; width?: number; height?: number }) {
  if (participante.horas == null || participante.horas <= 0) return <Text style={STYLE.paragraph}>Projeção indisponível: não há horas registradas no período.</Text>;
  const data = Array.from({ length: 45 }, (_, i) => projetarCustos(participante.custo, participante.horas, meses, i + 1, fatorFixo)).filter((x): x is NonNullable<typeof x> => x !== null);
  if (!data.length) return null;
  const values = data.map((d) => d.custoHora);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padX = 8, top = 10, bottom = height - 8;
  const px = (i: number) => padX + i * ((width - 2 * padX) / Math.max(values.length - 1, 1));
  const py = (v: number) => bottom - ((v - min) / Math.max(max - min, 1)) * (bottom - top);
  const path = values.map((v, i) => `${i === 0 ? "M" : "L"} ${px(i)} ${py(v)}`).join(" ");
  const area = `${path} L ${px(values.length - 1)} ${bottom} L ${px(0)} ${bottom} Z`;
  const idx = Math.max(0, Math.min(values.length - 1, horasProjetadas - 1));
  return (
    <View>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="pjArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.blue} stopOpacity={0.35} />
            <Stop offset="1" stopColor={C.blue} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        {[0, 1, 2, 3].map((i) => <Line key={i} x1={padX} x2={width - padX} y1={top + i * (bottom - top) / 3} y2={top + i * (bottom - top) / 3} stroke={C.line} strokeWidth={0.6} />)}
        <Path d={area} fill="url(#pjArea)" />
        <Path d={path} fill="none" stroke={C.blue} strokeWidth={2.8} />
        <Line x1={px(idx)} x2={px(idx)} y1={top} y2={bottom} stroke={C.gold} strokeWidth={1.1} strokeDasharray="3 3" />
        <Circle cx={px(idx)} cy={py(values[idx])} r={5} fill={C.gold} stroke={C.navy} strokeWidth={1.6} />
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 3 }}>
        <Text style={STYLE.paragraph}>1 h/mês · {money(values[0])}/h</Text>
        <Text style={[STYLE.paragraph, { color: C.navy, fontFamily: "Helvetica-Bold" }]}>{horasProjetadas} h/mês · {money(values[idx])}/h</Text>
        <Text style={STYLE.paragraph}>45 h/mês · {money(values[values.length - 1])}/h</Text>
      </View>
    </View>
  );
}

/* ───────────────────────── Dados ───────────────────────── */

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
        linha.data ? dataBr(linha.data) : "—", "—", cut(linha.descricao || "—", 95), cut(linha.fornecedor || "—", 32), linha.categoria || "—", "—", "—",
        money(linha.totalCentavos), money(linha.suaParteCentavos),
      ]),
      totalParte: linhas.reduce((sum, l) => sum + l.suaParteCentavos, 0),
      totalBruto: linhas.reduce((sum, l) => sum + l.totalCentavos, 0),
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
        dataBr(item.dataEmissao || item.data),
        original ? numerosDocumentosDoLancamento(original) || "—" : "—",
        cut(item.descricao || "—", 95),
        cut(original ? nomeFornecedorLancamento(original, fornecedores) || line?.fornecedor || "—" : line?.fornecedor || "—", 32),
        item.categoria || "Sem categoria",
        original ? tipoRateioLancamento(original) : "—",
        original ? nomePagadoresDoLancamento(original, cotistas) : "—",
        money(original ? valorPagoLancamento(original) : line?.totalCentavos),
        money(parteCentavos),
      ]];
    });
  return { rows, totalParte, totalBruto };
}

const tomSaldo = (cell: string) => (cell.startsWith("-") ? C.red : undefined);

/* ───────────────────────── Acerto entre cotistas ───────────────────────── */

function AcertoPage({ resultado, ids, aeronave, periodo, participante }: { resultado: ResultadoAcertoCotistas; ids?: string[]; aeronave: string; periodo: string; participante?: string }) {
  const b = resultado.balanco;
  const saldos = b ? b.saldos.filter((s) => s.dominio === "CLIENTES" && (!ids || ids.includes(s.id))) : [];
  const comps = b ? b.compensacoes.filter((c) => !ids || ids.includes(c.deId) || ids.includes(c.paraId)) : [];
  const nome = (id: string) => b?.saldos.find((s) => s.id === id)?.nome ?? id;
  return (
    <Page size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} participante={participante} />
      <SectionHeading section="01 · Balanço" period={periodo} />
      <Title sub="Custo atribuído × pagamentos pessoais confirmados no período">Acerto entre cotistas</Title>
      {!b ? <Elevated accent={C.gold}><Text style={STYLE.paragraph}>{resultado.erro || "Fonte detalhada indisponível para o acerto entre cotistas."}</Text></Elevated> : <>
        <Elevated accent={C.blue} pad={0}>
          <Table headers={["Cotista", "Custo atribuído", "Pagamento pessoal", "Diferença"]} widths={[2.4, 1, 1, 1]}
            rows={saldos.map((s) => [s.nome, money(s.devidoCentavos), money(s.pagoCentavos), money(s.saldoCentavos)])} tone={tomSaldo} />
        </Elevated>
        <Text style={[STYLE.sectionTitle, { marginTop: 12 }]}>Quem deve a quem</Text>
        {comps.length ? comps.map((c, i) => (
          <Elevated key={i} accent={C.gold} pad={0} style={{ marginBottom: 13 }}>
            <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 18, paddingHorizontal: 20 }}>
              <View style={{ flex: 1 }}>
                <Text style={STYLE.kpiLabel}>Quem paga</Text>
                <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", color: C.navy, marginTop: 4 }}>{nome(c.deId)}</Text>
              </View>
              <View style={{ width: 210, alignItems: "center" }}>
                <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", color: C.navy2, marginBottom: 5 }}>{money(c.valorCentavos)}</Text>
                <Svg width={170} height={16}>
                  <Line x1={0} y1={8} x2={156} y2={8} stroke={C.gold} strokeWidth={2.4} />
                  <Path d="M148 1.5 L168 8 L148 14.5 Z" fill={C.gold} />
                </Svg>
              </View>
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <Text style={STYLE.kpiLabel}>Quem recebe</Text>
                <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", color: C.navy, marginTop: 4, textAlign: "right" }}>{nome(c.paraId)}</Text>
              </View>
            </View>
          </Elevated>
        )) : <Elevated accent={C.green}><Text style={{ fontSize: 10.5, color: C.navy, fontFamily: "Helvetica-Bold" }}>Nenhuma transferência entre cotistas neste fechamento.</Text></Elevated>}
      </>}
    </Page>
  );
}

/* ───────────────────────── Projeção 1–45 h ───────────────────────── */

export function ProjectionPage({ aeronave, periodo, nome, rows, custo, meses, horasBase, fatorFixo, participante }: { aeronave: string; periodo: string; nome: string; rows: string[][]; custo: ParticipanteBalanco["custo"]; meses: number; horasBase: number | null; fatorFixo: number; participante?: string }) {
  const detalhado = custo.naoClassificados === 0;
  const headers = detalhado ? ["Horas/mês", "Fixo/h", "Variável/h", "Extra/h", "Custo/h", "Custo mensal"] : ["Horas/mês", "Custo/h histórico", "Custo mensal estimado"];
  const half = Math.ceil(rows.length / 2);
  return (
    <Page size="A4" orientation="landscape" style={[STYLE.page, { paddingTop: 30, paddingBottom: 40 }]}>
      <Chrome aeronave={aeronave} participante={participante} />
      <SectionHeading section="03 · Custo por hora" period={periodo} />
      <Title sub={`${nome} · ${detalhado ? `Base fixa mensal: ${money(custo.fixos / Math.max(1, meses))} × ${fmt(fatorFixo)} · Horas registradas: ${horas(horasBase)}` : "Estimativa pela média histórica"}`}>Tabela de projeção · 1 a 45 h/mês</Title>
      <View style={{ flexDirection: "row", gap: 14 }}>
        <View style={{ flex: 1 }}><Elevated pad={0}><Table compact headers={headers} rows={rows.slice(0, half)} /></Elevated></View>
        <View style={{ flex: 1 }}><Elevated pad={0}><Table compact headers={headers} rows={rows.slice(half)} /></Elevated></View>
      </View>
    </Page>
  );
}

/* ───────────────────────── Versão consolidada (aeronave) ───────────────────────── */

function paginasConsolidadas({ balanco, dashboardLancamentos, participantes, cotistas, fornecedores, aeronave, periodo, acerto, fatorFixo, horasProjetadas }: {
  balanco: Balanco; dashboardLancamentos: LancamentoEconomico[]; participantes: ParticipanteBalanco[]; cotistas: CotistaAeronave[]; fornecedores: OpcaoFornecedorLancamento[];
  aeronave: string; periodo: string; acerto: ResultadoAcertoCotistas; fatorFixo: number; horasProjetadas: number;
}) {
  const despesas = dashboardLancamentos.slice().sort((a, b) => (a.dataEmissao || a.data).localeCompare(b.dataEmissao || b.data) || String(a.id).localeCompare(String(b.id)));
  const cols = participantes.map((p) => ({ p, cotista: cotistas.find((c) => [c.id, c.cliente_id, c.socio_id, ...(c.cotista_ids ?? [])].includes(p.id)) }));
  const parte = (l: LancamentoEconomico, c: typeof cols[number]) => (c.cotista ? rateioDoCotista(l, c.cotista, cotistas) : null);
  const rows = despesas.map((l) => [
    dataBr(l.dataEmissao || l.data), numerosDocumentosDoLancamento(l) || "—", cut(l.descricao || "—", 80), cut(nomeFornecedorLancamento(l, fornecedores) || "—", 28),
    l.categoria || "Sem categoria", tipoRateioLancamento(l), money(l.valorCentavos), nomePagadoresDoLancamento(l, cotistas),
    ...cols.map((c) => {
      const r = parte(l, c);
      const fb = c.p.lancamentos.find((item) => item.id === l.id);
      return r ? `${fmt(r.percentual, 2)}%\n${money(r.valorCentavos)}` : fb ? `${fmt(l.valorCentavos ? fb.suaParteCentavos / l.valorCentavos * 100 : 0, 2)}%\n${money(fb.suaParteCentavos)}` : "—";
    }),
    l.vooEmprestimo || l.id.startsWith("emprestimo:") ? money(l.valorCentavos) : "—",
  ]);
  const total = balanco.total;
  const totalG = g3(total);
  const empG = balanco.mensais.reduce((s, m) => ({ fixos: s.fixos + m.emprestimo.fixos, variaveis: s.variaveis + m.emprestimo.variaveis + m.emprestimo.naoClassificados, extras: s.extras + m.emprestimo.extras }), { fixos: 0, variaveis: 0, extras: 0 });
  const totalCotistas = total.total - balanco.totalEmprestimos;
  const proj = Array.from({ length: 45 }, (_, i) => i + 1).flatMap((h) => {
    const e = projetarCustos(total, balanco.totalHoras, balanco.meses.length, h, fatorFixo);
    return e ? [e.metodo === "media_historica" ? [`${h} h`, money(e.custoHora), money(e.custoMensal)] : [`${h} h`, money(e.fixoHora), money(e.variavelHora), money(e.extraHora), money(e.custoHora), money(e.custoMensal)]] : [];
  });
  const mRows = balanco.mensais.map((m) => {
    const g = g3(m);
    return [m.nome, money(g.fixos - m.emprestimo.fixos), money(g.variaveis - m.emprestimo.variaveis - m.emprestimo.naoClassificados), money(g.extras - m.emprestimo.extras), money(m.total - m.emprestimo.total), money(m.emprestimo.total), money(m.total)];
  });
  const mensal3: Mes3[] = balanco.mensais.map((m) => {
    const g = g3(m);
    return { mes: m.mes, nome: m.nome, fixos: g.fixos - m.emprestimo.fixos, variaveis: g.variaveis - m.emprestimo.variaveis - m.emprestimo.naoClassificados, extras: g.extras - m.emprestimo.extras, total: m.total - m.emprestimo.total };
  });
  const custoProjecao = { ...participantes[0], custo: total, horas: balanco.totalHoras };

  return [
    <Page key="consolidado-balanco" size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} />
      <SectionHeading section="01 · Balanço" period={periodo} />
      <Title>Balanço consolidado · {aeronave}</Title>
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
        <Kpi accent={C.blue} label="Despesas total cotistas" value={money(totalCotistas)} detail="Custo rateado entre os cotistas" />
        <Kpi accent={C.gold} label="Despesas total aeronave" value={money(total.total)} detail="Inclui voos emprestados" />
        <Kpi accent={C.green} label="Horas da aeronave" value={horas(balanco.totalHoras)} detail={`Custo/h ${money(balanco.custoHora)}`} />
      </View>
      <Text style={STYLE.sectionTitle}>Composição do custo</Text>
      <View style={{ flexDirection: "row", gap: 14 }}>
        <Elevated style={{ flex: 1 }}><GroupBars v={totalG} /></Elevated>
        <Elevated style={{ flex: 1 }} pad={0}><Table headers={["Grupo", "Valor"]} rows={GROUPS.map((g) => [g.label, money(totalG[g.key])])} total={["Total aeronave", money(total.total)]} /></Elevated>
      </View>
      <Text style={STYLE.sectionTitle}>Custo atribuído por cotista</Text>
      <Elevated pad={0}><Table headers={["Cotista", "Cota", "Custo atribuído", "Horas", "Custo/h"]} widths={[2.4, 1, 1.2, 1, 1]} rows={participantes.map((p) => [p.nome, p.quota == null ? "—" : `${fmt(p.quota)}%`, money(p.custo.total), horas(p.horas), money(p.custoHora)])} /></Elevated>
    </Page>,

    <Page key="consolidado-analise" size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} />
      <SectionHeading section="01 · Balanço" period={periodo} />
      <Title>Despesas por categoria</Title>
      <Elevated pad={0}><Table headers={["Categoria", "Total cotistas", "Voos emprestados", "Total aeronave"]} widths={[2.4, 1, 1, 1]} rows={balanco.categorias.map((c) => [c.nome, money(c.total - c.emprestimo), money(c.emprestimo), money(c.total)])} total={["Total", money(totalCotistas), money(balanco.totalEmprestimos), money(total.total)]} /></Elevated>
      <Text style={STYLE.sectionTitle}>Evolução da aeronave</Text>
      <Elevated><MonthlyChart mensal={mensal3} emprestimos={new Map(balanco.mensais.map((m) => [m.mes, m.emprestimo.total]))} /><Legend loan /></Elevated>
      <Text style={STYLE.sectionTitle}>Detalhamento mensal</Text>
      <Elevated pad={0}><Table headers={["Mês", "Fixos", "Variáveis", "Extras", "Total cotistas", "Voos emprestados", "Total aeronave"]} widths={[1.4, 1, 1, 1, 1.1, 1.1, 1.1]} rows={mRows}
        total={["Total", money(totalG.fixos - empG.fixos), money(totalG.variaveis - empG.variaveis), money(totalG.extras - empG.extras), money(totalCotistas), money(balanco.totalEmprestimos), money(total.total)]} /></Elevated>
    </Page>,

    <AcertoPage key="consolidado-acerto" resultado={acerto} aeronave={aeronave} periodo={periodo} />,

    <Page key="consolidado-lancamentos" size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} />
      <SectionHeading section="02 · Lançamentos" period={periodo} />
      <Title sub={`${despesas.length} despesas · rateio percentual e valor por cotista`}>Lançamentos · todos os cotistas</Title>
      <Table compact headers={["Emissão", "Doc.", "Descrição", "Fornecedor", "Categoria", "Rateio", "Valor total", "Pago por", ...cols.map((c) => c.p.nome), "Empréstimo"]}
        widths={[.72, .6, 1.7, 1, 1.05, .72, .85, 1.05, ...cols.map(() => 1), .8]} textColumns={[0, 1, 2, 3, 4, 5, 7]} rows={rows}
        total={["Total", "", "", "", "", "", money(total.total), "", ...cols.map((c) => money(c.p.custo.total)), money(balanco.totalEmprestimos)]} />
    </Page>,

    <Page key="consolidado-custo" size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} />
      <SectionHeading section="03 · Custo por hora" period={periodo} />
      <Title sub="Projeção da aeronave completa, incluindo voos emprestados no custo histórico">Utilização e projeção da aeronave</Title>
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
        <Kpi accent={C.blue} label="Custo/hora da aeronave" value={money(balanco.custoHora)} />
        <Kpi accent={C.green} label="Horas registradas" value={horas(balanco.totalHoras)} />
        <Kpi accent={C.gold} label={`Projeção · ${horasProjetadas} h/mês`} value={money(projetarCustos(total, balanco.totalHoras, balanco.meses.length, horasProjetadas, fatorFixo)?.custoHora)} detail="Custo por hora estimado" />
      </View>
      <Elevated accent={C.blue} pad={14}>
        <Text style={STYLE.cardTitle}>Custo por hora × horas voadas no mês</Text>
        <ProjectionChart participante={custoProjecao} meses={balanco.meses.length} horasProjetadas={horasProjetadas} fatorFixo={fatorFixo} height={230} />
      </Elevated>
    </Page>,

    ...(proj.length ? [<ProjectionPage key="consolidado-projecao" aeronave={aeronave} periodo={periodo} nome="Aeronave completa" rows={proj} custo={total} meses={balanco.meses.length} horasBase={balanco.totalHoras} fatorFixo={fatorFixo} />] : []),

    <Page key="consolidado-diario" size="A4" orientation="landscape" style={STYLE.page}>
      <Chrome aeronave={aeronave} />
      <SectionHeading section="04 · Diário de bordo" period={periodo} />
      <Title sub={`${balanco.voos.length} etapa(s) no período`}>Histórico de voos · {aeronave}</Title>
      <Table headers={["Data", "Voo", "Trecho", "DEP", "POU", "Tempo voo", "Tempo total", "Tripulação", "Natureza"]} widths={[.8, .5, 1.6, .6, .6, .7, .7, 1.5, 1.1]} textColumns={[0, 2, 7, 8]}
        rows={balanco.voos.map((v) => [dataBr(v.data), v.numero ?? "—", v.trecho || `${v.origem || "—"} × ${v.destino || "—"}`, v.tempoDep?.slice(0, 5) || "—", v.tempoPou?.slice(0, 5) || "—", horas(v.horasVoo), horas(v.horas), [v.comandante, v.copiloto].filter(Boolean).join(" / ") || "—", v.emprestado ? "Empréstimo" : v.natureza || "—"])} />
    </Page>,
  ];
}

function reportTitle(period: string) {
  return period.includes(" · ") ? `${period.split(" · ").length} meses selecionados` : period;
}

/* ───────────────────────── Documento ───────────────────────── */

export function BalancoClientePdf({ balanco, dashboard, participantes, p, aeronave, cotistas = [], fornecedores = [], horasProjetadas = 10, fatorFixo = 1, lancamentos, consolidado = false, resultadoAcerto }: Props) {
  const participantesDoPdf = participantes ?? (p ? [p] : []);
  const acerto = resultadoAcerto ?? calcularAcertoContasCotistas(dashboard?.balanco_fontes, balanco.meses);
  const periodo = balanco.meses.map(rotuloMesCotista).join(" · ");
  const periodoCurto = reportTitle(periodo);
  const capaPeriodo = balanco.meses.length <= 1
    ? mesCapa(balanco.meses[0] ?? "")
    : `${mesCapa(balanco.meses[0])}  ·  ${mesCapa(balanco.meses[balanco.meses.length - 1])}`;
  const dashboardLancamentos = dashboard?.lancamentos ?? [];
  const lancamentosDoPeriodo = dashboardLancamentos.filter((item) => balanco.meses.includes((item.dataEmissao || item.data || "").slice(0, 7)) && norm(item.fluxo) === "SAIDA" && !["CANCELADO", "CANCELADA"].includes(norm(item.status)));

  return <Document title={`Balanço financeiro · ${aeronave} · ${periodo}`} author="Share Brasil" subject="Balanço financeiro por cotista">
    {/* ───── CAPA ───── */}
    <Page size="A4" orientation="landscape" style={STYLE.cover}>
      <Svg style={{ position: "absolute", top: 0, left: 0 }} width={842} height={595} viewBox="0 0 842 595">
        <Defs>
          <LinearGradient id="capaBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#06182c" />
            <Stop offset="0.55" stopColor="#0d3358" />
            <Stop offset="1" stopColor="#1b5a93" />
          </LinearGradient>
          <LinearGradient id="capaGold" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#f6cf6b" />
            <Stop offset="1" stopColor="#d79a1a" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={842} height={595} fill="url(#capaBg)" />
        <Circle cx={730} cy={110} r={240} fill="#ffffff" fillOpacity={0.04} />
        <Circle cx={650} cy={300} r={120} fill="#ffffff" fillOpacity={0.04} />
        <Circle cx={800} cy={540} r={170} fill="#e5a823" fillOpacity={0.12} />
        <Path d="M0 538 L842 416 L842 446 L0 570 Z" fill="url(#capaGold)" />
        <Path d="M0 580 L842 462 L842 468 L0 586 Z" fill="#ffffff" fillOpacity={0.18} />
      </Svg>
      <View style={{ paddingHorizontal: 58, paddingTop: 52 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ width: 82, height: 82, borderRadius: 41, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
            <Image src="/icon.png" style={{ width: 58, height: 58 }} />
          </View>
          <View>
            <Text style={{ fontSize: 28, letterSpacing: 6.5, color: C.white, fontFamily: "Helvetica-Bold" }}>SHARE BRASIL</Text>
            <Text style={{ fontSize: 8.5, letterSpacing: 3.6, color: C.gold, marginTop: 5, fontFamily: "Helvetica-Bold" }}>ADMINISTRADORA DE COTAS</Text>
          </View>
        </View>
        <View style={{ marginTop: 92 }}>
          <Text style={{ fontSize: 48, lineHeight: 1.05, color: C.white, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>BALANÇO FINANCEIRO</Text>
          <Text style={{ fontSize: 24, letterSpacing: 5, color: C.gold, marginTop: 14, fontFamily: "Helvetica-Bold" }}>{capaPeriodo}</Text>
          <View style={{ width: 84, height: 4, backgroundColor: C.gold, marginTop: 22, marginBottom: 24, borderRadius: 2 }} />
          <View style={{ alignSelf: "flex-start", borderWidth: 1.2, borderColor: C.gold, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)", paddingHorizontal: 24, paddingVertical: 12 }}>
            <Text style={{ fontSize: 9.5, letterSpacing: 4.5, color: "#c4d7e8", fontFamily: "Helvetica-Bold" }}>AERONAVE</Text>
            <Text style={{ fontSize: 40, color: C.white, fontFamily: "Helvetica-Bold", marginTop: 3, letterSpacing: 1.5 }}>{aeronave}</Text>
          </View>
        </View>
      </View>
    </Page>

    {consolidado && dashboardLancamentos.length > 0 ? paginasConsolidadas({ balanco, dashboardLancamentos: lancamentosDoPeriodo, participantes: participantesDoPdf, cotistas, fornecedores, aeronave, periodo: periodoCurto, acerto, fatorFixo, horasProjetadas }) : participantesDoPdf.map((participante) => {
      const ind = calcularIndicadoresViagemCombustivel(participante.lancamentos);
      const launchReport = participantLaunchRows(participante, balanco, dashboard, cotistas, fornecedores, lancamentos);
      const launchRows = launchReport.rows;
      const lancamentosIncluidos = dashboardLancamentos.length ? lancamentosDoPeriodo.length : launchRows.length;
      const gp = g3(participante.custo);
      const mensal3: Mes3[] = participante.mensal.map((m) => ({ ...g3(m), mes: m.mes, nome: m.nome, total: m.total }));
      const vooRows = participante.voos.map((voo) => [
        voo.data ? dataBr(voo.data) : "—",
        voo.numero || (voo.numeroSequencial == null ? "—" : String(voo.numeroSequencial)),
        voo.trecho || `${voo.origem || "—"} × ${voo.destino || "—"}`,
        voo.tempoDep?.slice(0, 5) || "—", voo.tempoPou?.slice(0, 5) || "—",
        horas(voo.horasVoo), horas(voo.horas), horas(horasAtribuidas(voo)), fmt(voo.pousos, 0), fmt(voo.distanciaNm),
        [voo.comandante, voo.copiloto].filter(Boolean).join(" / ") || "—",
        `${voo.natureza || (voo.emprestado ? "Voo emprestado" : "Operação da aeronave")}${voo.compartilhado ? ` · Compartilhado (${fmt(voo.percentualAtribuido)}%)` : ""}`,
      ]);
      const projecaoRows = Array.from({ length: 45 }, (_, i) => i + 1).flatMap((h) => {
        const e = projetarCustos(participante.custo, participante.horas, balanco.meses.length, h, fatorFixo);
        return e ? [e.metodo === "media_historica"
          ? [`${h} h`, money(e.custoHora), money(e.custoMensal)]
          : [`${h} h`, money(e.fixoHora), money(e.variavelHora), money(e.extraHora), money(e.custoHora), money(e.custoMensal)]] : [];
      });
      const totalMeses = participante.mensal.reduce((s, m) => s + m.total, 0);

      return [
        <Page key={`${participante.id}-balanco`} size="A4" orientation="landscape" style={STYLE.page}>
          <Chrome aeronave={aeronave} participante={participante.nome} />
          <SectionHeading section="01 · Balanço" period={periodoCurto} />
          <Title sub={`${participante.holding ? "Sócio de holding" : "Cotista"} · ${aeronave} · Cota contratual ${participante.quota == null ? "não informada" : `${fmt(participante.quota, 1)}%`}`}>{participante.nome}</Title>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
            <View style={{ flex: 1.7, position: "relative" }}>
              <View style={{ position: "absolute", top: 4, left: 3, right: -1, bottom: -4, backgroundColor: C.shadow, opacity: 0.25, borderRadius: 8 }} />
              <View style={{ backgroundColor: C.navy, borderRadius: 7, padding: 14, borderLeftWidth: 5, borderLeftColor: C.gold }}>
                <Text style={{ fontSize: 8, color: "#c4d7e8", letterSpacing: 1.2, fontFamily: "Helvetica-Bold" }}>CUSTO ATRIBUÍDO NO PERÍODO</Text>
                <Text style={{ fontSize: 26, color: C.white, fontFamily: "Helvetica-Bold", marginTop: 5 }}>{money(participante.custo.total)}</Text>
                <Text style={{ fontSize: 8, color: "#d4e1ed", marginTop: 3 }}>{periodo}</Text>
              </View>
            </View>
            <Kpi accent={C.blue} label="Média mensal" value={money(balanco.meses.length ? participante.custo.total / balanco.meses.length : 0)} detail={`${balanco.meses.length} mês(es)`} />
            <Kpi accent={C.green} label="Horas atribuídas" value={horas(participante.horas)} detail={`${participante.voos.length} etapa(s)`} />
            <Kpi accent={C.gold} label="Custo por hora" value={money(participante.custoHora)} detail="Sobre horas registradas" />
          </View>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 4 }}>
            {[
              { titulo: "Despesas de viagem", i: ind.viagens, un: "lançamento(s)", tk: "Ticket médio", cor: C.blue },
              { titulo: "Combustível", i: ind.combustivel, un: "abastecimento(s)", tk: "Ticket médio", cor: C.amber },
            ].map((item) => (
              <Elevated key={item.titulo} accent={item.cor} style={{ flex: 1, marginBottom: 8 }} pad={9}>
                <Text style={STYLE.cardTitle}>{item.titulo}</Text>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}><Text style={STYLE.kpiLabel}>Custo atribuído</Text><Text style={[STYLE.kpiValue, { fontSize: 13 }]}>{money(item.i.totalCentavos)}</Text></View>
                  <View style={{ flex: 1 }}><Text style={STYLE.kpiLabel}>{item.tk}</Text><Text style={[STYLE.kpiValue, { fontSize: 13 }]}>{money(item.i.ticketMedioCentavos)}</Text></View>
                  <View style={{ flex: 0.8 }}><Text style={STYLE.kpiLabel}>Quantidade</Text><Text style={[STYLE.kpiValue, { fontSize: 13 }]}>{item.i.quantidade}</Text></View>
                </View>
              </Elevated>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 12 }} wrap={false}>
            <View style={{ flex: 1 }}>
              <Text style={STYLE.sectionTitle}>Composição do custo</Text>
              <Elevated style={{ marginBottom: 0 }}><GroupBars v={gp} /></Elevated>
            </View>
            <View style={{ flex: 1.1 }}>
              <Text style={STYLE.sectionTitle}>Resumo por grupo</Text>
              <Elevated pad={0} style={{ marginBottom: 0 }}><Table headers={["Grupo", "Valor", "% do total"]} widths={[1.6, 1.2, 1]} rows={GROUPS.map((g) => [g.label, money(gp[g.key]), `${fmt(participante.custo.total ? gp[g.key] / participante.custo.total * 100 : 0, 1)}%`])} total={["Total atribuído", money(participante.custo.total), "100%"]} /></Elevated>
            </View>
          </View>
        </Page>,

        <Page key={`${participante.id}-mensal`} size="A4" orientation="landscape" style={STYLE.page}>
          <Chrome aeronave={aeronave} participante={participante.nome} />
          <SectionHeading section="01 · Balanço" period={periodoCurto} />
          <Title sub={participante.nome}>Resumo mês a mês</Title>
          <Elevated accent={C.blue} pad={14}><MonthlyChart mensal={mensal3} height={150} /><Legend /></Elevated>
          <Elevated pad={0}>
            <Table headers={["Mês", "Fixos", "Variáveis", "Extras", "Total", "Horas", "Custo/h"]} widths={[1.4, 1, 1, 1, 1.1, .8, 1]}
              rows={participante.mensal.map((m) => { const g = g3(m); return [m.nome, money(g.fixos), money(g.variaveis), money(g.extras), money(m.total), horas(m.horas), money(m.custoHora)]; })}
              total={["Total", money(gp.fixos), money(gp.variaveis), money(gp.extras), money(totalMeses), horas(participante.horas), money(participante.custoHora)]} />
          </Elevated>
        </Page>,

        <AcertoPage key={`${participante.id}-acerto`} resultado={acerto} ids={[participante.id]} aeronave={aeronave} periodo={periodoCurto} participante={participante.nome} />,

        <Page key={`${participante.id}-lancamentos`} size="A4" orientation="landscape" style={STYLE.page}>
          <Chrome aeronave={aeronave} participante={participante.nome} />
          <SectionHeading section="02 · Lançamentos" period={periodoCurto} />
          <Title sub={`${lancamentosIncluidos} lançamento(s) no relatório · ${launchRows.length} com valor atribuído ao cotista`}>Despesas atribuídas a {participante.nome}</Title>
          <Table compact headers={["Emissão", "Documento", "Descrição", "Fornecedor", "Categoria", "Tipo de rateio", "Pago por", dashboardLancamentos.length ? "Valor pago" : "Valor registrado", "Parte do cotista"]}
            widths={[.8, .9, 1.7, 1.15, 1.05, 1.0, .95, .85, .95]} textColumns={[0, 1, 2, 3, 4, 5, 6]} rows={launchRows}
            total={["Total", "", "", "", "", "", "", money(launchReport.totalBruto), money(launchReport.totalParte)]} />
        </Page>,

        <Page key={`${participante.id}-custo-hora`} size="A4" orientation="landscape" style={STYLE.page}>
          <Chrome aeronave={aeronave} participante={participante.nome} />
          <SectionHeading section="03 · Custo por hora" period={periodoCurto} />
          <Title sub={`${participante.nome} · valores calculados para o período selecionado`}>Utilização e projeção</Title>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
            <Kpi accent={C.blue} label="Custo/hora do cotista" value={money(participante.custoHora)} detail={`${horas(participante.horas)} registradas`} />
            <Kpi accent={C.gold} label="Custo/hora da aeronave" value={money(balanco.custoHora)} detail={`${horas(balanco.totalHoras)} totais`} />
            <Kpi accent={C.green} label="Cota contratual" value={participante.quota == null ? "—" : `${fmt(participante.quota, 1)}%`} detail={`Uso: ${participante.uso == null ? "—" : `${fmt(participante.uso, 1)}%`} das horas`} />
          </View>
          <Elevated accent={C.blue} pad={14}>
            <Text style={STYLE.cardTitle}>Projeção do custo por hora · {horasProjetadas} h/mês</Text>
            <ProjectionChart participante={participante} meses={balanco.meses.length} horasProjetadas={horasProjetadas} fatorFixo={fatorFixo} height={190} />
          </Elevated>
        </Page>,

        ...(projecaoRows.length ? [<ProjectionPage key={`${participante.id}-projecao`} aeronave={aeronave} periodo={periodoCurto} nome={participante.nome} participante={participante.nome} rows={projecaoRows} custo={participante.custo} meses={balanco.meses.length} horasBase={participante.horas} fatorFixo={fatorFixo} />] : []),

        <Page key={`${participante.id}-diario`} size="A4" orientation="landscape" style={STYLE.page}>
          <Chrome aeronave={aeronave} participante={participante.nome} />
          <SectionHeading section="04 · Diário de bordo" period={periodoCurto} />
          <Title sub={`${participante.voos.length} etapa(s) vinculada(s) ao cotista no período`}>Histórico de voos · {participante.nome}</Title>
          {participante.voos.length
            ? <Table compact headers={["Data", "Voo", "Trecho", "DEP", "POU", "T. voo", "T. total", "H. atribuídas", "Pousos", "Dist. NM", "Tripulação", "Natureza"]} widths={[.85, .4, 1.5, .55, .55, .6, .6, .7, .5, .6, 1.25, 1.3]} textColumns={[0, 1, 2, 10, 11]} rows={vooRows} />
            : <Elevated accent={C.gold}><Text style={STYLE.paragraph}>Nenhum voo operacional vinculado a este cotista no período selecionado.</Text></Elevated>}
        </Page>,
      ];
    })}
  </Document>;
}
