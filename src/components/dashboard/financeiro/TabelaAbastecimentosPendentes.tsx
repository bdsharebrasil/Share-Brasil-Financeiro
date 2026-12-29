import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EstadoVazio, formatarMoeda } from "@/components/dashboard/ComponentesDashboard";
import type { AbastecimentoPendenteFinanceiro } from "@/lib/colaborador-api";

export function TabelaAbastecimentosPendentes({
  abastecimentos,
  onEditar,
  formatarData,
}: {
  abastecimentos: AbastecimentoPendenteFinanceiro[];
  onEditar: (id: string) => void;
  formatarData: (valor: string | null | undefined) => string;
}) {
  if (!abastecimentos.length) return <EstadoVazio label="Nenhum abastecimento pré-voo aguardando dados fiscais." />;

  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {abastecimentos.map((item) => (
          <li key={item.id} className="space-y-3 rounded-xl border border-border bg-background/60 p-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{formatarData(item.data)}</p>
                <p className="mt-1 truncate text-sm font-bold">{item.cotista_nome || "Não informado"}</p>
              </div>
              <p className="shrink-0 font-mono text-sm font-bold">{formatarMoeda(Number(item.valor_total || 0))}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Voo</dt>
                <dd className="font-mono font-bold text-primary">{item.numero_voo || "—"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Aeronave</dt>
                <dd>{item.matricula_registro || "—"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Local / trecho</dt>
                <dd>{item.local || item.trecho || "—"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Nº NF</dt>
                <dd className="font-mono">{item.numero_nf?.trim() || <span className="text-warning">Pendente</span>}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Nota fiscal</dt>
                <dd>{item.nota_url ? <span className="text-success">Anexada</span> : <span className="text-warning">Pendente</span>}</dd>
              </div>
            </dl>
            <Button type="button" variant="outline" className="h-9 w-full gap-1.5 text-xs" onClick={() => onEditar(item.id)}>
              <Pencil size={12} /> Completar
            </Button>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card shadow-[var(--app-elevation-card)] md:block">
        <table className="w-full min-w-[950px] border-collapse text-left text-xs">
          <thead className="bg-muted/30 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Voo</th>
              <th className="px-4 py-3">Cotista</th>
              <th className="px-4 py-3">Aeronave</th>
              <th className="px-4 py-3">Local / trecho</th>
              <th className="px-4 py-3">Nº NF</th>
              <th className="px-4 py-3">Nota fiscal</th>
              <th className="px-4 py-3 text-right">Valor</th>
              <th className="px-4 py-3">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {abastecimentos.map((item) => (
              <tr key={item.id} className="hover:bg-primary/5">
                <td className="whitespace-nowrap px-4 py-3">{formatarData(item.data)}</td>
                <td className="px-4 py-3 font-mono font-bold text-primary">{item.numero_voo || "—"}</td>
                <td className="px-4 py-3">{item.cotista_nome || "Não informado"}</td>
                <td className="px-4 py-3">{item.matricula_registro || "—"}</td>
                <td className="px-4 py-3">{item.local || item.trecho || "—"}</td>
                <td className="px-4 py-3 font-mono">{item.numero_nf?.trim() || <span className="text-warning">Pendente</span>}</td>
                <td className="px-4 py-3">{item.nota_url ? <span className="text-success">Anexada</span> : <span className="text-warning">Pendente</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono">{formatarMoeda(Number(item.valor_total || 0))}</td>
                <td className="px-4 py-3">
                  <Button type="button" variant="outline" className="h-8 gap-1.5 text-[10px]" onClick={() => onEditar(item.id)}>
                    <Pencil size={12} /> Completar
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
