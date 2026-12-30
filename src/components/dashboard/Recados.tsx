import { userFacingMessage } from "@/lib/errors";
import { useEffect, useState } from "react";
import { Bell, Check, Pin, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  buscarDepartamentosRecados,
  buscarRecados,
  criarRecado,
  excluirRecado,
  marcarRecadoLido,
  type RecadoColaborador,
} from "@/lib/colaborador-api";

type Props = { compact?: boolean; aoAbrir?: () => void };
const card = "rounded-xl border border-border bg-card shadow-sm dark:bg-card/75 dark:shadow-none";

function tempoRelativo(value: string) {
  const date = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z"));
  if (Number.isNaN(date.getTime())) return value;
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours}h`;
  return date.toLocaleDateString("pt-BR");
}

export function RecadosPanel({ compact = false, aoAbrir }: Props) {
  const [items, setItems] = useState<RecadoColaborador[]>([]);
  const [message, setMessage] = useState("");
  const [department, setDepartment] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const [fixed, setFixed] = useState(false);
  const [openForm, setOpenForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    void buscarRecados()
      .then((data) => setItems(data ?? []))
      .catch((e) => setError(userFacingMessage(e, "Não foi possível carregar os recados.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    void buscarDepartamentosRecados()
      .then((data) => setDepartments((data ?? []).map((item) => item.departamento)))
      .catch(() => undefined);
  }, []);

  const submit = async () => {
    if (!message.trim()) return setError("Digite a mensagem do recado.");
    setSaving(true);
    try {
      await criarRecado(message, department || null, fixed);
      setMessage("");
      setDepartment("");
      setFixed(false);
      setOpenForm(false);
      load();
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível criar o recado."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: RecadoColaborador) => {
    if (!window.confirm("Excluir este recado? Essa ação não pode ser desfeita.")) return;
    try {
      await excluirRecado(item.id);
      setItems((current) => current.filter((recado) => recado.id !== item.id));
    } catch (e) {
      setError(userFacingMessage(e, "Não foi possível excluir o recado."));
    }
  };

  const shown = compact ? items.slice(0, 3) : items;

  return (
    <section className={`${card} recados-card overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-[var(--erp-section-head)] px-4 py-3.5 dark:bg-[#0a101a]">
        <div className="flex min-w-0 items-center gap-2.5">
          <Bell size={15} className="text-primary" />
          <div>
            <h2 className="text-xs font-bold text-foreground">Recados</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Comunicação interna por departamento</p>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          {aoAbrir && <button type="button" onClick={aoAbrir} className="text-[11px] font-bold text-primary hover:underline">Abrir página</button>}
          <button type="button" onClick={() => setOpenForm((value) => !value)} className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"><Plus size={12} /> Novo recado</button>
        </div>
      </div>

      {openForm && (
        <div className="border-b border-border/70 bg-muted/30 p-4 dark:bg-background/30">
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Escreva um recado para a equipe" className="min-h-[82px] bg-card text-xs dark:bg-background/70" />
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <Select value={department || "__ALL__"} onValueChange={(v) => setDepartment(v === "__ALL__" ? "" : v)}>
              <SelectTrigger className="h-9 w-52 text-xs"><SelectValue placeholder="Visível para todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__ALL__">Visível para todos</SelectItem>
                {departments.filter(Boolean).map((item) => <SelectItem key={item} value={item}>Somente {item}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Checkbox id="recado-fixar" checked={fixed} onCheckedChange={(c) => setFixed(c === true)} />
              <Label htmlFor="recado-fixar" className="cursor-pointer text-[11px] text-muted-foreground">Fixar recado</Label>
            </div>
            <Button type="button" disabled={saving} onClick={() => void submit()} className="ml-auto h-9 gap-1.5 text-xs"><Send size={12} /> Publicar</Button>
          </div>
          {error && <p className="mt-2 text-[11px] font-medium text-red-600 dark:text-red-300">{error}</p>}
        </div>
      )}

      {loading ? (
        <p className="p-5 text-xs text-muted-foreground">Carregando recados...</p>
      ) : shown.length ? (
        <div className="grid gap-3 p-4 md:grid-cols-3">
          {shown.map((item) => (
            <article key={item.id} className={`rounded-lg border p-3.5 ${item.lido ? "border-border bg-secondary/40 dark:border-border/70 dark:bg-secondary/20" : "border-primary/30 bg-primary/[.05]"}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold leading-snug text-foreground">{item.mensagem}</p>
                <div className="flex shrink-0 items-center gap-1 text-primary">
                  {item.fixado && <Pin size={12} />}
                  {!item.lido && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">{item.autor_nome || "Colaborador"} · {tempoRelativo(item.criado_em)}</p>
              {item.pode_ver_leitores && (
                <p className="mt-1.5 text-[11px] text-muted-foreground" aria-label="Quem marcou o recado como lido">
                  <span className="font-medium">Lido por:</span>{" "}
                  {item.leitores?.length ? item.leitores.join(", ") : "Ainda não foi marcado como lido."}
                </p>
              )}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground dark:text-muted-foreground">{item.departamento || "Todos"}</span>
                <div className="flex items-center gap-2">
                  {!item.lido && <button type="button" onClick={() => void marcarRecadoLido(item.id).then(load)} className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"><Check size={11} /> Marcar lido</button>}
                  {item.pode_excluir && <button type="button" onClick={() => void remove(item)} aria-label="Excluir recado" title="Excluir recado" className="flex items-center gap-1 text-[11px] font-bold text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200"><Trash2 size={11} /> Excluir</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="p-5 text-xs text-muted-foreground">Nenhum recado para você.</div>
      )}
      {compact && items.length > 3 && <div className="border-t border-border/60 px-4 py-2 text-center text-[11px] text-muted-foreground">+ {items.length - 3} recado(s) disponível(is) na página completa.</div>}
    </section>
  );
}
