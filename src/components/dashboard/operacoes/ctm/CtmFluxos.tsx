import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { colaboradorRequest, type CtmRegistro } from "@/lib/colaborador-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

const base = (id: string) => `/api/ctm/coordenacao/aeronaves/${encodeURIComponent(id)}`;
const box = "rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5";
const select = "h-10 rounded-xl border border-input bg-background px-3 text-sm";
const rotulo = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

type ImportLinha = {
  id: string;
  entidade: string;
  chave_fonte: string;
  pagina?: number | null;
  linha_fonte?: string | number | null;
  texto_fonte?: string | null;
  avisos_extracao?: string[];
  dados: Record<string, unknown>;
  status: string;
  motivo?: string | null;
  erro?: string | null;
  duplicata_de?: string | null;
  duplicata_confirmada?: number;
  registro_id?: string | null;
};
type Importacao = {
  id: string;
  nome_arquivo?: string;
  sha256?: string;
  data_referencia?: string;
  status?: string | null;
  linhas?: ImportLinha[];
  falhas?: unknown;
};

export function EventosComponentes({
  aeronave,
  componentes,
  podeEditar,
}: {
  aeronave: string;
  componentes: CtmRegistro[];
  podeEditar: boolean;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const path = base(aeronave) + "/eventos-componentes";
  const q = useQuery({
    queryKey: [path],
    queryFn: () => colaboradorRequest<{ eventos?: CtmRegistro[]; registros?: CtmRegistro[] }>(path),
  });
  const [form, setForm] = useState<Record<string, string>>({ tipo: "instalacao" });
  const [erro, setErro] = useState("");
  const [saving, setSaving] = useState(false);
  const alterar = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErro("");
    try {
      await colaboradorRequest(path, {
        method: "POST",
        body: JSON.stringify({
          componente_id: form.componente_id,
          tipo: form.tipo,
          data_evento: form.data_evento,
          horas: form.horas,
          pousos: form.pousos,
          ciclos: form.ciclos,
          descricao: form.descricao,
        }),
      });
      setForm({ tipo: "instalacao" });
      await qc.invalidateQueries({ queryKey: [path] });
      toast({ title: "Evento registrado" });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar o evento.");
    } finally {
      setSaving(false);
    }
  }

  const linhas = q.data?.eventos || q.data?.registros || [];
  return (
    <div className="space-y-4">
      <section className={box}>
        <h3 className="font-semibold">Registrar evento de componente</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Instalação, remoção, inspeção, revisão, transferência ou ajuste de contadores.
        </p>
        {!podeEditar && (
          <p className="mt-3 text-xs text-muted-foreground">Perfil somente para consulta. Alterações desabilitadas.</p>
        )}
        <form onSubmit={salvar} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Componente
            <select
              className={select}
              required
              disabled={!podeEditar}
              value={form.componente_id || ""}
              onChange={(e) => alterar("componente_id", e.target.value)}
            >
              <option value="">Selecione componente</option>
              {componentes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome || c.descricao || c.numero_da_peca || c.id} · P/N {c.numero_da_peca || c.p_n || "—"} · S/N {c.numero_de_serie || c.s_n || "—"}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Tipo
            <select className={select} disabled={!podeEditar} value={form.tipo} onChange={(e) => alterar("tipo", e.target.value)}>
              {["instalacao", "remocao", "inspecao", "revisao", "transferencia", "ajuste"].map((v) => (
                <option key={v} value={v}>{rotulo(v)}</option>
              ))}
            </select>
          </label>
          {["data_evento", "horas", "pousos", "ciclos"].map((k) => (
            <label key={k} className="grid gap-1 text-sm">
              {k === "data_evento" ? "Data" : rotulo(k)}
              <Input
                type={k === "data_evento" ? "date" : "number"}
                step={k === "horas" ? "any" : "1"}
                min={k === "data_evento" ? undefined : 0}
                required={k === "data_evento"}
                disabled={!podeEditar}
                value={form[k] || ""}
                onChange={(e) => alterar(k, e.target.value)}
              />
            </label>
          ))}
          <label className="grid gap-1 text-sm sm:col-span-2">
            Descrição
            <Textarea disabled={!podeEditar} value={form.descricao || ""} onChange={(e) => alterar("descricao", e.target.value)} />
          </label>
          {erro && <p role="alert" className="text-sm text-destructive sm:col-span-2">{erro}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!podeEditar || saving}>{saving ? "Salvando…" : "Registrar evento"}</Button>
          </div>
        </form>
      </section>

      <section className={box}>
        <h3 className="font-semibold">Histórico de eventos</h3>
        {q.isPending ? (
          <p className="mt-3 text-sm">Carregando…</p>
        ) : q.isError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Falha ao carregar eventos. <Button variant="link" onClick={() => void q.refetch()}>Tentar novamente</Button>
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  {["Data", "Evento", "Componente", "Horas", "Pousos", "Ciclos", "Descrição"].map((x) => (
                    <th key={x} className="px-3 py-2">{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map((r, i) => (
                  <tr key={r.id || i} className="border-t">
                    <td className="px-3 py-2">{String(r.data_evento || r.data || r.criado_em || "—").slice(0, 10)}</td>
                    <td className="px-3 py-2">{rotulo(String(r.tipo_evento || r.tipo || "—"))}</td>
                    <td className="px-3 py-2">{r.componente_nome || r.nome || r.componente_id || "—"} · P/N {r.numero_da_peca || "—"} · S/N {r.numero_de_serie || "—"}</td>
                    <td className="px-3 py-2">{r.horas_aeronave ?? r.horas ?? "—"}</td>
                    <td className="px-3 py-2">{r.pousos_aeronave ?? r.pousos ?? "—"}</td>
                    <td className="px-3 py-2">{r.ciclos_aeronave ?? r.ciclos ?? "—"}</td>
                    <td className="px-3 py-2">{r.descricao || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!linhas.length && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum evento registrado.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

export function ImportacoesCtm({ aeronave, podeEditar }: { aeronave: string; podeEditar: boolean }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [selecionada, setSelecionada] = useState<Importacao | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [dadosEdicao, setDadosEdicao] = useState<Record<string, string>>({});
  const [erroJson, setErroJson] = useState<Record<string, string>>({});
  const path = base(aeronave) + "/importacoes";
  const q = useQuery({
    queryKey: [path],
    queryFn: () => colaboradorRequest<{ importacoes?: Importacao[]; registros?: Importacao[] }>(path),
  });
  const items = q.data?.importacoes || q.data?.registros || [];

  async function detalhe(id: string) {
    setErro("");
    try {
      const raw = await colaboradorRequest<Importacao>(`${path}/${encodeURIComponent(id)}`);
      const d: Importacao = {
        id: raw.id,
        nome_arquivo: raw.nome_arquivo,
        sha256: raw.sha256,
        data_referencia: raw.data_referencia,
        status: raw.status,
        linhas: Array.isArray(raw.linhas) ? raw.linhas : [],
        falhas: raw.falhas,
      };
      setSelecionada(d);
      setDadosEdicao(Object.fromEntries((d.linhas || []).map((l) => [l.id, JSON.stringify(l.dados, null, 2)])));
      setErroJson({});
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar a importação.");
    }
  }

  async function carregar(file?: File) {
    if (!file) return;
    setBusy(true);
    setErro("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.linhas)) throw new Error("O JSON precisa conter o array linhas.");
      const bytes = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const hashManifesto = Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
      const sha256 = typeof parsed.sha256 === "string" && /^[a-f\d]{64}$/i.test(parsed.sha256)
        ? parsed.sha256.toLowerCase()
        : hashManifesto;
      const payload = {
        nome_arquivo: typeof parsed.nome_arquivo === "string" && parsed.nome_arquivo.trim() ? parsed.nome_arquivo : file.name,
        sha256,
        data_referencia: parsed.data_referencia || new Date().toISOString().slice(0, 10),
        linhas: parsed.linhas,
      };
      const result = await colaboradorRequest<Importacao>(path + "/preview", { method: "POST", body: JSON.stringify(payload) });
      await qc.invalidateQueries({ queryKey: [path] });
      if (result.id) await detalhe(result.id);
      toast({ title: "Prévia criada", description: "Revise cada linha antes de aplicar." });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível processar o JSON.");
    } finally {
      setBusy(false);
    }
  }

  function validarDados(l: ImportLinha) {
    try {
      const parsed = JSON.parse(dadosEdicao[l.id] ?? JSON.stringify(l.dados));
      if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("Os dados devem ser um objeto JSON.");
      setErroJson((prev) => ({ ...prev, [l.id]: "" }));
      return parsed as Record<string, unknown>;
    } catch (e) {
      setErroJson((prev) => ({ ...prev, [l.id]: e instanceof Error ? e.message : "JSON inválido." }));
      return null;
    }
  }

  async function atualizarLinha(
    l: ImportLinha,
    status: "pendente" | "aprovado" | "rejeitado",
    motivo: string,
    confirmarDuplicata = false,
  ) {
    if (!selecionada) return;
    let dados: Record<string, unknown> = l.dados;
    if (status === "aprovado") {
      const parsed = validarDados(l);
      if (!parsed) {
        setErro("Corrija o JSON inválido antes de aprovar a linha.");
        return;
      }
      dados = parsed;
    } else {
      try {
        const parsed = JSON.parse(dadosEdicao[l.id] ?? JSON.stringify(l.dados));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) dados = parsed as Record<string, unknown>;
      } catch {
        // Para rejeição ou pendência, conserva os dados originais.
      }
    }
    setBusy(true);
    setErro("");
    try {
      await colaboradorRequest(`${path}/${encodeURIComponent(selecionada.id)}/linhas/${encodeURIComponent(l.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status, dados, motivo, confirmar_duplicata: confirmarDuplicata }),
      });
      await detalhe(selecionada.id);
      await qc.invalidateQueries({ queryKey: [path] });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao atualizar linha.");
    } finally {
      setBusy(false);
    }
  }

  async function aplicar() {
    if (!selecionada) return;
    setBusy(true);
    setErro("");
    try {
      await colaboradorRequest(`${path}/${encodeURIComponent(selecionada.id)}/aplicar`, { method: "POST" });
      await detalhe(selecionada.id);
      await qc.invalidateQueries({ queryKey: [path] });
      toast({ title: "Importação aplicada", description: "O servidor confirmou a aplicação das linhas aprovadas." });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "A aplicação falhou; nenhum dado foi marcado como importado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className={box}>
        <h3 className="font-semibold">Importar extração para revisão</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Selecione um JSON produzido pelo parser local. O hash e o nome do PDF original são preservados; os dados só são aplicados após revisão explícita.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Ferramenta de migração de planilhas e documentos históricos, com prévia e trilha de auditoria. Não é necessária para os lançamentos rotineiros do CTM.
        </p>
        <p className="mt-2 rounded-lg bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
          Cada linha MICCA é mantida como limite operacional independente. P/N e S/N repetidos não fundem tarefas nem alteram componentes físicos automaticamente.
        </p>
        <label className="mt-4 grid gap-2 text-sm font-medium">
          Arquivo de extração JSON (.json)
          <Input type="file" accept="application/json,.json" disabled={!podeEditar || busy} onChange={(e) => void carregar(e.target.files?.[0])} />
        </label>
        {!podeEditar && <p className="mt-2 text-xs text-muted-foreground">Perfil somente para consulta. Upload, revisão e aplicação desabilitados.</p>}
        {erro && <p role="alert" className="mt-3 text-sm text-destructive">{erro}</p>}
      </section>

      <section className={box}>
        <h3 className="font-semibold">Histórico de importações</h3>
        {q.isPending ? (
          <p className="mt-3 text-sm">Carregando…</p>
        ) : q.isError ? (
          <p className="mt-3 text-sm text-destructive">
            Falha ao consultar importações. <Button variant="link" onClick={() => void q.refetch()}>Tentar novamente</Button>
          </p>
        ) : items.length ? (
          <div className="mt-3 grid gap-2">
            {items.map((i, index) => (
              <button type="button" key={i.id || index} onClick={() => i.id && void detalhe(i.id)} className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-left hover:bg-muted/40">
                <strong className="mr-auto">{i.nome_arquivo || i.id || "Importação"}</strong>
                <span className="text-xs text-muted-foreground">{i.status === null ? "Status não informado" : i.status || "Prévia"}</span>
                <span className="text-xs text-muted-foreground">Referência: {i.data_referencia || "—"}</span>
                <span className="break-all text-xs text-muted-foreground">SHA-256: {i.sha256 || "—"}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Nenhuma importação registrada.</p>
        )}
      </section>

      {selecionada && (
        <section className={box}>
          <div className="flex flex-wrap items-start gap-2">
            <div className="mr-auto">
              <h3 className="font-semibold">Revisão · {selecionada.nome_arquivo || selecionada.id}</h3>
              <p className="break-all text-xs text-muted-foreground">
                SHA-256: {selecionada.sha256 || "—"} · Referência: {selecionada.data_referencia || "—"} · Estado do documento: {selecionada.status === null ? "não informado" : selecionada.status || "prévia"}
              </p>
            </div>
            <Button variant="outline" onClick={() => setSelecionada(null)}>Fechar</Button>
          </div>
          {selecionada.falhas != null && (
            <pre className="mt-3 overflow-auto rounded-lg bg-destructive/5 p-3 text-xs text-destructive">{JSON.stringify(selecionada.falhas, null, 2)}</pre>
          )}
          <div className="mt-4 space-y-3">
            {(selecionada.linhas || []).map((l, index) => (
              <article key={l.id || index} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="mr-auto">{l.entidade} · {l.chave_fonte}</strong>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs">Revisão: {l.status}</span>
                  <span className="text-xs text-muted-foreground">Origem: pág. {l.pagina ?? "—"}, linha {l.linha_fonte ?? "—"}</span>
                </div>
                {l.texto_fonte && <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">Texto bruto: {l.texto_fonte}</p>}
                {!!l.avisos_extracao?.length && (
                  <ul className="mt-2 list-disc rounded-lg bg-amber-500/10 px-5 py-2 text-xs text-amber-900 dark:text-amber-200">
                    {l.avisos_extracao.map((aviso, i) => <li key={i}>{aviso}</li>)}
                  </ul>
                )}
                {l.erro && <p role="alert" className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">Erro de validação / possível duplicata: {l.erro}</p>}
                {l.duplicata_de && (
                  <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-950 dark:text-amber-200">
                    Candidato de vínculo: {l.duplicata_de}. {l.duplicata_confirmada === 1
                      ? "Vínculo confirmado; a linha só ficará rastreada e não atualizará o componente existente."
                      : "Ainda não confirmado: aprove somente após comparar P/N, S/N e o registro candidato."}
                  </p>
                )}
                {l.registro_id && <p className="mt-2 text-xs text-muted-foreground">Registro criado ou vinculado: {l.registro_id}</p>}
                {l.entidade === "estatistica" && <p className="mt-2 rounded-lg bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">Snapshot documental de estatísticas; não é lançamento financeiro.</p>}
                {podeEditar ? (
                  <label className="mt-2 grid gap-1 text-xs font-medium">
                    Dados JSON da linha
                    <Textarea
                      disabled={busy}
                      rows={8}
                      className="font-mono text-xs"
                      value={dadosEdicao[l.id] ?? JSON.stringify(l.dados, null, 2)}
                      onChange={(e) => {
                        setDadosEdicao((prev) => ({ ...prev, [l.id]: e.target.value }));
                        setErroJson((prev) => ({ ...prev, [l.id]: "" }));
                      }}
                    />
                  </label>
                ) : (
                  <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-muted/40 p-2 text-xs">{JSON.stringify(l.dados, null, 2)}</pre>
                )}
                {erroJson[l.id] && <p role="alert" className="mt-1 text-xs text-destructive">JSON inválido: {erroJson[l.id]}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Chave de origem: {l.chave_fonte}{l.motivo ? ` · Motivo: ${l.motivo}` : ""}</p>
                {podeEditar && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void atualizarLinha(l, "aprovado", "Revisado e aprovado pelo responsável")}>
                      Salvar correção e aprovar
                    </Button>
                    {l.duplicata_de && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void atualizarLinha(l, "aprovado", "Vínculo com possível duplicata confirmado sem alteração do componente", true)}>
                        Confirmar vínculo sem alterar componente
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void atualizarLinha(l, "rejeitado", "Rejeitado na revisão")}>
                      Rejeitar
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void atualizarLinha(l, "pendente", "Mantido pendente para revisão")}>
                      Pendente
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
          {podeEditar && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button disabled={busy || !selecionada.linhas?.some((l) => l.status === "aprovado")} onClick={() => void aplicar()}>
                {busy ? "Processando…" : "Aplicar linhas aprovadas"}
              </Button>
              <span className="text-xs text-muted-foreground">As linhas pendentes bloqueiam a aplicação; duplicatas exigem confirmação explícita ou rejeição.</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
