import { useState } from "react";
import { money } from "@/lib/balanco-aeronave";
import type { BalancoAcertoCotistas } from "@/lib/acerto-contas-cotistas";
import { definirResponsavelConta } from "@/lib/financeiro-share-api";

type Props = {
  aeronaveId: string;
  balanco: BalancoAcertoCotistas;
  /** Recarrega o painel: o saldo com o novo responsável vem do backend. */
  onSalvo?: () => Promise<void>;
};

export function ContasPagoPor({ aeronaveId, balanco, onSalvo }: Props) {
  const [salvando, setSalvando] = useState("");
  const [erro, setErro] = useState("");
  const clientes = balanco.saldos.filter((s) => s.dominio === "CLIENTES");
  const abertas = balanco.despesas.filter((d) => d.dominio === "CLIENTES" && d.pendenteCentavos > 0);
  const linhas = new Map(balanco.linhas.map((l) => [l.id, l]));
  if (!abertas.length) return null;

  const salvar = async (chave: string, ids: string[], responsavel: string | null) => {
    setSalvando(chave);
    setErro("");
    try {
      await definirResponsavelConta(aeronaveId, ids, responsavel);
      await onSalvo?.();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando("");
    }
  };

  return (
    <details className="rounded-xl border border-border bg-card p-4 text-xs print:hidden">
      <summary className="cursor-pointer text-sm font-bold text-foreground">
        Contas sem baixa: pago por ({abertas.length})
      </summary>
      <p className="mt-2 text-muted-foreground">
        Escolha um cotista só quando a conta inteira está com ele.
      </p>
      {erro && <p role="alert" className="mt-2 text-destructive">{erro}</p>}
      <ul className="mt-2 divide-y divide-border">
        {abertas.map((d) => {
          const ids = d.rateios.map((r) => r.id);
          const atual = ids.map((id) => linhas.get(id)?.responsavelId).find(Boolean) ?? "";
          return (
            <li key={d.chave} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 flex-1">
                {d.competencia.split("-").reverse().join("/")} · {d.descricao}
              </span>
              <b className="font-mono tabular-nums">{money(d.totalCentavos)}</b>
              <select
                aria-label={`Pago por: ${d.descricao}`}
                className="rounded-lg border border-input bg-background px-2 py-1"
                value={atual}
                disabled={Boolean(salvando)}
                onChange={(e) => void salvar(d.chave, ids, e.target.value || null)}
              >
                <option value="">Cada um paga a sua parte</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
