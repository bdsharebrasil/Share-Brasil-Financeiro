import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { VencimentoAeronave } from "@/lib/colaborador-api";

const categorias: Record<VencimentoAeronave["categoria"], string> = {
  PAINEL: "Painel",
  JEPPESEN: "Jeppesen",
  GARMIN: "Garmin",
  OUTRO: "Outro",
};
const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });

function situacao(data: string) {
  if (!data) return { texto: "Sem data", classe: "text-muted-foreground" };
  const hoje = dateFormat.format(new Date());
  const dias = (Date.parse(data) - Date.parse(hoje)) / 86400000;
  if (dias < 0) return { texto: "Vencido", classe: "border-destructive/30 text-destructive" };
  if (dias <= 30) return { texto: dias === 0 ? "Vence hoje" : `Vence em ${dias} d`, classe: "border-warning/35 text-warning" };
  return { texto: "Vigente", classe: "border-success/35 text-success" };
}

export function EditorVencimentosAeronave({ itens, aoAlterar, erro }: {
  itens: VencimentoAeronave[];
  aoAlterar: (itens: VencimentoAeronave[]) => void;
  erro?: string;
}) {
  const atualizar = (id: string, alteracao: Partial<VencimentoAeronave>) =>
    aoAlterar(itens.map(item => item.id === id ? { ...item, ...alteracao } : item));

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4 text-primary" /> Vencimentos da aeronave</h2>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={itens.length >= 50} onClick={() =>
          aoAlterar([...itens, { id: crypto.randomUUID(), categoria: "PAINEL", descricao: "", data_vencimento: "", observacoes: null }])
        }><Plus className="size-4" /> Adicionar vencimento</Button>
      </header>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      {itens.length === 0 && <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">Nenhum vencimento cadastrado.</p>}
      {itens.map(item => {
        const status = situacao(item.data_vencimento);
        const id = `vencimento-${item.id}`;
        const tom = status.texto === "Vencido" ? "danger" : status.texto === "Vigente" ? "success" : "warning";
        return (
          <div key={item.id} className={`aero-card aero-tom-${tom} grid min-w-0 gap-3 p-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-end`}>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-categoria`}>Categoria</Label>
              <select id={`${id}-categoria`} value={item.categoria} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" onChange={event => atualizar(item.id, { categoria: event.target.value as VencimentoAeronave["categoria"] })}>
                {Object.entries(categorias).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-descricao`}>Item *</Label>
              <Input id={`${id}-descricao`} value={item.descricao} maxLength={120} placeholder="Ex.: Banco de navegação" required onChange={event => atualizar(item.id, { descricao: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-data`}>Data de vencimento *</Label>
              <Input id={`${id}-data`} type="date" lang="pt-BR" value={item.data_vencimento} required onChange={event => atualizar(item.id, { data_vencimento: event.target.value })} />
            </div>
            <div className="flex min-h-10 items-center justify-between gap-1.5">
              <span className={`whitespace-nowrap rounded-md border px-2 py-1 text-xs ${status.classe}`}>{status.texto}</span>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${item.descricao || "vencimento"}`} onClick={() => aoAlterar(itens.filter(atual => atual.id !== item.id))}><Trash2 className="size-4 text-destructive" /></Button>
            </div>
            <div className="space-y-1.5 sm:col-span-full">
              <Label htmlFor={`${id}-observacoes`}>Observações</Label>
              <Input id={`${id}-observacoes`} value={item.observacoes ?? ""} maxLength={500} onChange={event => atualizar(item.id, { observacoes: event.target.value || null })} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
