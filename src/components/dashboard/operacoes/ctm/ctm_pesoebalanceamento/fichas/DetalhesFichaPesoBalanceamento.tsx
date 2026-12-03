import { useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type FichaPesoBalanceamentoLista, type PontoEnvelopePeso } from "@/lib/colaborador-api";
import { GraficoEnvelope, pontosEnvelope } from "../componentes/GraficoEnvelope";
import { IndicadorCgAeronave } from "../componentes/IndicadorCgAeronave";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Props = { ficha: FichaPesoBalanceamentoLista; onClose: () => void };
type FaseFicha = { fase: "decolagem" | "pouso" | "zero_fuel"; rotulo: string; peso: number; cg: number; dentroEnvelope: boolean | null; dentroPeso: boolean | null };
const numero = (valor: unknown, casas = 2) => valor == null || valor === "" || !Number.isFinite(Number(valor)) ? "—" : Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const data = (valor: unknown) => valor ? new Date(`${String(valor).slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : "—";
const booleanoPersistido = (valor: unknown): boolean | null => valor === true || valor === 1 || valor === "1" ? true : valor === false || valor === 0 || valor === "0" ? false : null;

function gerarPdf(ficha: FichaPesoBalanceamentoLista) {
  const documento = new jsPDF({ unit: "mm", format: "a4" });
  documento.setFont("helvetica", "bold"); documento.setFontSize(16); documento.text("Ficha de Peso e Balanceamento", 14, 18);
  documento.setFont("helvetica", "normal"); documento.setFontSize(9); documento.setTextColor(90); documento.text("Share Brasil · Controle Técnico de Aeronaves", 14, 24); documento.setTextColor(20);
  autoTable(documento, { startY: 31, theme: "grid", head: [["Identificação", "Valor", "Identificação", "Valor"]], body: [["Voo", ficha.numero_voo || "—", "Data", data(ficha.data_voo)], ["Aeronave", ficha.matricula_registro || "—", "Modelo", ficha.modelo || "—"], ["Origem", ficha.origem || "—", "Destino", ficha.destino || "—"], ["Responsável", ficha.piloto_responsavel || ficha.assinatura_nome || "—", "Status", ficha.status || "RASCUNHO"]], styles: { fontSize: 8 }, headStyles: { fillColor: [15, 77, 112] } });
  const depoisIdentificacao = (documento as any).lastAutoTable.finalY + 8;
  documento.setFont("helvetica", "bold"); documento.setFontSize(11); documento.text("Resultado calculado", 14, depoisIdentificacao);
  const resultadoFicha = booleanoPersistido(ficha.dentro_dos_limites);
  autoTable(documento, { startY: depoisIdentificacao + 4, theme: "striped", head: [["Métrica", "Valor", "Limite"]], body: [["Peso total", `${numero(ficha.peso_total_kg)} kg`, `MTOW ${numero(ficha.peso_maximo_decolagem)} kg`], ["Momento total", numero(ficha.momento_total), "—"], ["Centro de gravidade", numero(ficha.cg_calculado), `${numero(ficha.cg_limite_dianteiro)} — ${numero(ficha.cg_limite_traseiro)}`], ["Peso máximo de pouso", `${numero(ficha.peso_maximo_pouso)} kg`, "—"], ["Peso máximo zero combustível", `${numero(ficha.peso_maximo_sem_combustivel)} kg`, "—"], ["Resultado", resultadoFicha == null ? "NÃO AVALIADO" : resultadoFicha ? "DENTRO DOS PARÂMETROS" : "FORA DOS PARÂMETROS", "Validação da aeronave"]], styles: { fontSize: 8 }, headStyles: { fillColor: [15, 77, 112] } });
  const itens = Array.isArray(ficha.itens_carregamento) ? ficha.itens_carregamento : [];
  const depoisResultado = (documento as any).lastAutoTable.finalY + 8;
  documento.setFont("helvetica", "bold"); documento.setFontSize(11); documento.text("Itens de carregamento", 14, depoisResultado);
  autoTable(documento, { startY: depoisResultado + 4, theme: "grid", head: [["Item", "Peso (kg)", "Braço", "Momento"]], body: itens.length ? itens.map((item) => [item.descricao || "—", numero(item.peso), numero(item.braco), numero(Number(item.peso || 0) * Number(item.braco || 0))]) : [["Nenhum item registrado", "—", "—", "—"]], styles: { fontSize: 8 }, headStyles: { fillColor: [15, 77, 112] } });
  const rodape = (documento as any).lastAutoTable.finalY + 12; documento.setFont("helvetica", "normal"); documento.setFontSize(8); documento.setTextColor(90); documento.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, rodape); if (ficha.observacoes) documento.text(`Observações: ${ficha.observacoes}`, 14, rodape + 6, { maxWidth: 180 });
  documento.save(`ficha-peso-balanceamento-${ficha.numero_voo || ficha.id}.pdf`);
}

export default function DetalhesFichaPesoBalanceamento({ ficha, onClose }: Props) {
  const [gerando, setGerando] = useState(false);
  const itens = Array.isArray(ficha.itens_carregamento) ? ficha.itens_carregamento : [];
  const snapshot = ficha.snapshot_limites ?? {};
  const envelope = pontosEnvelope({ envelope_pontos_json: snapshot.envelope_pontos_json as PontoEnvelopePeso[] | string | null });
  const fases: FaseFicha[] = ([
    { fase: "decolagem", rotulo: "Decolagem", peso: "peso_decolagem_kg", cg: "cg_decolagem_estacao", envelope: "envelope_decolagem_ok", limite: ficha.peso_maximo_decolagem },
    { fase: "pouso", rotulo: "Pouso", peso: "peso_pouso_kg", cg: "cg_pouso_estacao", envelope: "envelope_pouso_ok", limite: ficha.peso_maximo_pouso },
    { fase: "zero_fuel", rotulo: "Sem combustível", peso: "peso_sem_combustivel_kg", cg: "cg_zero_combustivel_estacao", envelope: "envelope_zero_combustivel_ok", limite: ficha.peso_maximo_sem_combustivel },
  ] as const).flatMap((fase) => {
    if (snapshot[fase.peso] == null || snapshot[fase.cg] == null || !Number.isFinite(Number(snapshot[fase.peso])) || !Number.isFinite(Number(snapshot[fase.cg]))) return [];
    const peso = Number(snapshot[fase.peso]);
    return [{ fase: fase.fase, rotulo: fase.rotulo, peso, cg: Number(snapshot[fase.cg]), dentroEnvelope: booleanoPersistido(snapshot[fase.envelope]), dentroPeso: fase.limite == null ? null : peso <= Number(fase.limite) }];
  });
  // Rascunhos podem ter CG/peso total, mas sem resultado salvo por fase; exibe a posição sem fingir validação.
  if (fases.length === 0 && ficha.cg_calculado != null && ficha.peso_total_kg != null && Number.isFinite(Number(ficha.cg_calculado)) && Number.isFinite(Number(ficha.peso_total_kg))) {
    fases.push({ fase: "decolagem", rotulo: "Resultado registrado (sem validação por fase)", peso: Number(ficha.peso_total_kg), cg: Number(ficha.cg_calculado), dentroEnvelope: null, dentroPeso: null });
  }
  const avaliavel = ficha.status === "FINALIZADA" && fases.length === 3 && fases.every((fase) => fase.dentroEnvelope != null && fase.dentroPeso != null);
  const resultadoFicha = booleanoPersistido(ficha.dentro_dos_limites);
  const baixar = () => { setGerando(true); window.setTimeout(() => { gerarPdf(ficha); setGerando(false); }, 0); };

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 sm:p-6"><div className="max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl"><div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card/95 p-4 backdrop-blur"><div><p className="text-[9px] font-bold uppercase tracking-[.14em] text-primary">Detalhamento da ficha</p><h2 className="text-lg font-extrabold">Voo {ficha.numero_voo || "sem número"}</h2></div><div className="flex items-center gap-2"><Button onClick={baixar} disabled={gerando} className="h-9 gap-2 text-xs"><Download size={14} />{gerando ? "Gerando PDF..." : "Baixar PDF"}</Button><button type="button" onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-secondary" aria-label="Fechar"><X size={18} /></button></div></div><div className="space-y-5 p-4 sm:p-6"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Data", data(ficha.data_voo)], ["Aeronave", ficha.matricula_registro || "—"], ["Rota", `${ficha.origem || "—"} → ${ficha.destino || "—"}`], ["Status", ficha.status || "RASCUNHO"]].map(([label, valor]) => <div key={label} className="rounded-xl border border-border bg-background/40 p-3"><span className="block text-[9px] font-bold uppercase tracking-[.12em] text-muted-foreground">{label}</span><strong className="mt-2 block text-sm">{valor}</strong></div>)}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Peso total", `${numero(ficha.peso_total_kg)} kg`], ["Momento total", numero(ficha.momento_total)], ["Centro de gravidade", numero(ficha.cg_calculado)], ["Parâmetros", resultadoFicha == null ? "Não avaliado" : resultadoFicha ? "Dentro dos parâmetros" : "Fora dos parâmetros"]].map(([label, valor]) => <div key={label} className="rounded-xl border border-border bg-background/40 p-3"><span className="block text-[9px] font-bold uppercase tracking-[.12em] text-muted-foreground">{label}</span><strong className="mt-2 block text-sm">{valor}</strong></div>)}</div><GraficoEnvelope titulo="Envelope registrado na ficha" pontos={envelope} fases={fases} avaliavel={avaliavel} motivo={envelope.length ? undefined : "Esta ficha não contém os vértices do envelope utilizado."} /><IndicadorCgAeronave fases={fases} limiteDianteiro={ficha.cg_limite_dianteiro} limiteTraseiro={ficha.cg_limite_traseiro} validacaoDisponivel={ficha.status === "FINALIZADA"} /><section className="overflow-hidden rounded-xl border border-border"><div className="border-b border-border p-4"><h3 className="text-sm font-extrabold">Itens de carregamento</h3><p className="text-[10px] text-muted-foreground">Pesos, braços e momentos registrados na ficha.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="border-b border-border text-[9px] uppercase tracking-[.12em] text-muted-foreground"><tr><th className="px-4 py-3">Item</th><th className="px-4 py-3">Peso</th><th className="px-4 py-3">Braço</th><th className="px-4 py-3">Momento</th></tr></thead><tbody>{itens.length ? itens.map((item) => <tr key={item.id} className="border-b border-border/60"><td className="px-4 py-3 font-semibold">{item.descricao || "—"}</td><td className="px-4 py-3">{numero(item.peso)} kg</td><td className="px-4 py-3">{numero(item.braco)}</td><td className="px-4 py-3">{numero(Number(item.peso || 0) * Number(item.braco || 0))}</td></tr>) : <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-muted-foreground">Nenhum item de carregamento registrado.</td></tr>}</tbody></table></div></section>{ficha.observacoes && <section className="rounded-xl border border-border bg-background/40 p-4"><h3 className="text-sm font-extrabold">Observações</h3><p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{ficha.observacoes}</p></section>}<p className="text-[10px] text-muted-foreground">Revisão técnica utilizada: {ficha.peso_balanceamento_id || "não informado"}</p></div></div></div>;
}
