import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, Eye, FileCheck2, FileText, PenLine, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import VisualizadorArquivoPerfil, { type ArquivoPerfil } from "@/components/VisualizadorArquivoPerfil";
import {
  buscarFolhaColaborador,
  confirmarCienciaHolerite,
  type CienciaHoleriteColaborador,
  type PagamentoFolhaColaborador,
} from "@/lib/colaborador-api";
import { IconePasta } from "@/components/colaboradores/DocumentosColaborador";
import "./colaboradores/documentos-colaborador.css";

type DocumentoHolerite = { key: string; url: string; ciencia: CienciaHoleriteColaborador | null };
type GrupoCompetencia = { ano: number; mes: number; pagamentos: PagamentoFolhaColaborador[]; holerites: DocumentoHolerite[] };

function competenciaLabel(ano: number, mes: number) {
  return new Date(Date.UTC(ano, mes - 1, 1)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

function dataLabel(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("pt-BR");
}

function moedaCentavos(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number(value) || 0) / 100);
}

function statusPagamento(status: string) {
  return status.toUpperCase() === "PAGO" ? "Pago" : "Pendente";
}

function rotuloPagamento(rotulo: string | null, tipo: string | null) {
  const codigo = (rotulo || tipo || "PAGAMENTO").toUpperCase();
  const nomes: Record<string, string> = {
    SALARIO: "Salário",
    BENEFICIO: "Benefício",
    HORAS_VOO: "Horas de voo",
    EXTRA: "Pagamento extra",
    FERIAS: "Férias",
    "13_P1": "13º salário · 1ª parcela",
    "13_P2": "13º salário · 2ª parcela",
    RESCISAO: "Rescisão",
    ADIANTAMENTO: "Adiantamento",
    DECIMO_TERCEIRO: "13º salário",
  };
  return nomes[codigo] || codigo.replace(/_/g, " ").toLowerCase();
}

export default function HoleritesPerfil() {
  const { toast } = useToast();
  const [pagamentos, setPagamentos] = useState<PagamentoFolhaColaborador[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [versaoAtualizacao, setVersaoAtualizacao] = useState(0);
  const [anoSelecionado, setAnoSelecionado] = useState("todos");
  const [chaveAberta, setChaveAberta] = useState<string | null>(null);
  const [documentoAlvo, setDocumentoAlvo] = useState<(DocumentoHolerite & { ano: number; mes: number }) | null>(null);
  const [aceitou, setAceitou] = useState(false);
  const [salvandoCiencia, setSalvandoCiencia] = useState(false);
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);

  useEffect(() => {
    let ativo = true;
    void buscarFolhaColaborador().then((resultado) => {
      if (ativo) setPagamentos(resultado.pagamentos || []);
    }).catch(() => {
      if (ativo) toast({ title: "Não foi possível carregar os holerites", description: "Atualize a página e tente novamente.", variant: "destructive" });
    }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [toast, versaoAtualizacao]);

  const grupos = useMemo(() => {
    const mapa = new Map<string, GrupoCompetencia>();
    for (const pagamento of pagamentos) {
      const ano = Number(pagamento.competencia_ano);
      const mes = Number(pagamento.competencia_mes);
      if (!Number.isInteger(ano) || !Number.isInteger(mes) || mes < 1 || mes > 12) continue;
      const chave = `${ano}-${String(mes).padStart(2, "0")}`;
      let grupo = mapa.get(chave);
      if (!grupo) {
        grupo = { ano, mes, pagamentos: [], holerites: [] };
        mapa.set(chave, grupo);
      }
      grupo.pagamentos.push(pagamento);
      if (pagamento.holerite_url && pagamento.holerite_key && !grupo.holerites.some((arquivo) => arquivo.key === pagamento.holerite_key)) {
        grupo.holerites.push({ key: pagamento.holerite_key, url: pagamento.holerite_url, ciencia: pagamento.ciencia || null });
      }
    }
    return [...mapa.values()]
      .filter((grupo) => grupo.holerites.length > 0)
      .filter((grupo) => anoSelecionado === "todos" || String(grupo.ano) === anoSelecionado)
      .sort((a, b) => b.ano - a.ano || b.mes - a.mes);
  }, [pagamentos, anoSelecionado]);

  const anos = [...new Set(pagamentos.map((item) => Number(item.competencia_ano)).filter(Number.isInteger))].sort((a, b) => b - a);
  const grupoAberto = grupos.find((grupo) => `${grupo.ano}-${String(grupo.mes).padStart(2, "0")}` === chaveAberta);

  const abrirArquivo = (url: string, nome: string) => setArquivoAberto({ url, nome, pessoal: true });

  const iniciarCiencia = (grupo: GrupoCompetencia, documento: DocumentoHolerite) => {
    setAceitou(false);
    setDocumentoAlvo({ ...documento, ano: grupo.ano, mes: grupo.mes });
  };

  const registrarCiencia = async () => {
    if (!documentoAlvo || !aceitou || salvandoCiencia) return;
    setSalvandoCiencia(true);
    try {
      const resposta = await confirmarCienciaHolerite(documentoAlvo.ano, documentoAlvo.mes, documentoAlvo.key);
      setPagamentos((atuais) => atuais.map((item) => item.holerite_key === documentoAlvo.key ? { ...item, ciencia: resposta.ciencia } : item));
      setDocumentoAlvo(null);
      setAceitou(false);
      toast({ title: "Ciência registrada", description: "O registro foi vinculado a este arquivo do holerite." });
    } catch {
      toast({ title: "Não foi possível registrar a ciência", description: "Atualize a tela e tente novamente.", variant: "destructive" });
    } finally {
      setSalvandoCiencia(false);
    }
  };

  if (carregando) return <div className="p-8 text-center text-xs text-muted-foreground">Carregando holerites...</div>;
  if (!pagamentos.length) return <div className="p-8 text-center text-xs text-muted-foreground">Nenhum pagamento de folha foi disponibilizado para você.</div>;

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h3 className="text-sm font-bold">Holerites por competência</h3><p className="mt-1 text-[11px] text-muted-foreground">Os documentos e atualizações da folha aparecem aqui automaticamente.</p></div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">Ano
            <select aria-label="Filtrar holerites por ano" value={anoSelecionado} onChange={(event) => setAnoSelecionado(event.target.value)} className="h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground">
              <option value="todos">Todos</option>{anos.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
            </select>
          </label>
          <Button type="button" size="sm" variant="outline" onClick={() => { setCarregando(true); setVersaoAtualizacao((valor) => valor + 1); }} disabled={carregando}>Atualizar</Button>
        </div>
      </div>

      {!grupos.length ? <div className="rounded-lg border border-border p-6 text-center text-xs text-muted-foreground">Nenhum registro encontrado para este ano.</div> : grupoAberto ? (
        <div className="space-y-3">
          <Button type="button" variant="outline" size="sm" onClick={() => setChaveAberta(null)}>
            <ChevronLeft size={15} /> Voltar
          </Button>
          {renderizarGrupo(grupoAberto)}
        </div>
      ) : (
        <div className="rh-folder-list rh-enter">
          {grupos.map((grupo) => {
            const chave = `${grupo.ano}-${String(grupo.mes).padStart(2, "0")}`;
            return (
              <button type="button" className="rh-folder-item" key={chave} onClick={() => setChaveAberta(chave)}>
                <IconePasta tom={3} />
                <span>
                  <strong className="capitalize">{competenciaLabel(grupo.ano, grupo.mes)}</strong>
                  <small>{`${grupo.holerites.length} ${grupo.holerites.length === 1 ? "holerite" : "holerites"} · ${grupo.pagamentos.length} ${grupo.pagamentos.length === 1 ? "rubrica" : "rubricas"}`}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <VisualizadorArquivoPerfil arquivo={arquivoAberto} onClose={() => setArquivoAberto(null)} />
      <Dialog open={Boolean(documentoAlvo)} onOpenChange={(aberto) => { if (!aberto && !salvandoCiencia) { setDocumentoAlvo(null); setAceitou(false); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirmar ciência do holerite</DialogTitle><DialogDescription>O registro fica vinculado ao hash do arquivo e guarda usuário, data/hora, endereço IP e navegador para auditoria.</DialogDescription></DialogHeader>
          {documentoAlvo && <div className="space-y-4 rounded-lg border border-border bg-secondary/20 p-4">
            <p className="text-xs leading-relaxed">Ao confirmar, registro que tive acesso e estou ciente do conteúdo do holerite de {competenciaLabel(documentoAlvo.ano, documentoAlvo.mes)}. Esta confirmação registra ciência/recebimento do documento; <strong>não constitui declaração de quitação nem comprova depósito do salário</strong>.</p>
            <div className="flex items-start gap-2"><Checkbox id="ciencia-holerite" checked={aceitou} onCheckedChange={(checked) => setAceitou(checked === true)} /><label htmlFor="ciencia-holerite" className="cursor-pointer text-xs leading-relaxed">Li o holerite e confirmo eletronicamente minha ciência e recebimento deste documento.</label></div>
          </div>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setDocumentoAlvo(null)} disabled={salvandoCiencia}>Cancelar</Button><Button type="button" onClick={() => void registrarCiencia()} disabled={!aceitou || salvandoCiencia}><CheckCircle2 size={14} className="mr-1.5" />{salvandoCiencia ? "Registrando..." : "Confirmar ciência"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  function renderizarGrupo(grupo: GrupoCompetencia) {
        const total = grupo.pagamentos.reduce((soma, item) => soma + Number(item.valor_centavos || 0), 0);
        const pagos = grupo.pagamentos.filter((item) => item.status.toUpperCase() === "PAGO").length;
        return (
          <section key={`${grupo.ano}-${grupo.mes}`} className="overflow-hidden rounded-xl border border-border bg-background/50">
            <div className="flex flex-col gap-2 border-b border-border bg-secondary/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h4 className="text-sm font-bold capitalize">{competenciaLabel(grupo.ano, grupo.mes)}</h4><p className="mt-1 text-[11px] text-muted-foreground">{pagos} de {grupo.pagamentos.length} rubrica(s) paga(s) · Total: {moedaCentavos(total)}</p></div>
              <span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-bold ${pagos === grupo.pagamentos.length ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : pagos > 0 ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-secondary text-muted-foreground"}`}>
                {pagos === grupo.pagamentos.length ? "Pago" : pagos > 0 ? "Parcialmente pago" : "Pendente"}
              </span>
            </div>

            {grupo.holerites.length ? <div className="divide-y divide-border/70">{grupo.holerites.map((documento) => (
              <div key={documento.key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileText size={18} /></div>
                <div className="min-w-0 flex-1"><p className="text-xs font-bold">Holerite · {competenciaLabel(grupo.ano, grupo.mes)}</p><p className="mt-1 text-[11px] text-muted-foreground">Arquivo referente à competência selecionada.</p>
                  {documento.ciencia ? <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><ShieldCheck size={13} /> Ciência confirmada em {dataLabel(documento.ciencia.registrado_em)}</p> : <p className="mt-2 text-[11px] text-muted-foreground">Ainda não há confirmação de ciência.</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => void abrirArquivo(documento.url, `holerite-${grupo.ano}-${String(grupo.mes).padStart(2, "0")}.pdf`)}><Eye size={14} />Abrir holerite</Button>
                  {!documento.ciencia && <Button type="button" size="sm" className="gap-1.5" onClick={() => iniciarCiencia(grupo, documento)}><PenLine size={14} />Assinar / confirmar ciência</Button>}
                </div>
              </div>
            ))}</div> : <div className="px-4 py-4 text-xs text-muted-foreground">Não há arquivo de holerite anexado para esta competência.</div>}

            <div className="border-t border-border/70 px-4 py-3">
              <h5 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Rubricas e pagamentos</h5>
              <div className="divide-y divide-border/50">{grupo.pagamentos.map((item) => {
                const comprovantes = item.comprovantes || [];
                return <div key={item.id} className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1"><p className="text-xs font-semibold">{rotuloPagamento(item.rotulo, item.tipo_pagamento)}</p><p className="mt-1 text-[11px] text-muted-foreground">{statusPagamento(item.status)}{item.data_pagamento ? ` · Pago em ${dataLabel(item.data_pagamento)}` : item.data_prevista ? ` · Previsto para ${dataLabel(item.data_prevista)}` : ""}</p>
                    {comprovantes.length ? <div className="mt-2 flex flex-wrap gap-2">{comprovantes.map((comprovante, indice) => <button key={comprovante.id} type="button" className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-primary hover:bg-secondary" onClick={() => void abrirArquivo(comprovante.url, `comprovante-${item.id}-${indice + 1}`)}><FileCheck2 size={12} />Comprovante {comprovantes.length > 1 ? indice + 1 : "anexado"}</button>)}</div> : item.status.toUpperCase() === "PAGO" ? <p className="mt-1 text-[10px] text-muted-foreground">Pagamento marcado como pago; comprovante não anexado.</p> : null}
                  </div><strong className="font-mono text-xs">{moedaCentavos(item.valor_centavos)}</strong>
                </div>;
              })}</div>
            </div>
          </section>
        );
  }
}
