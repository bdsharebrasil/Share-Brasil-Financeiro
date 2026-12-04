import type { ReembolsoVinculado } from '@/lib/status-pagamento-cotista';
import { formatarCentavos } from '@/lib/financeiro-share-api';

const data = (v?: string | null) => v?.slice(0, 10).split('-').reverse().join('/') || '—';
export function ReembolsosVinculados({ reembolsos }: { reembolsos: ReembolsoVinculado[] }) {
  if (!reembolsos.length) return null;
  return <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-foreground" aria-label="Reembolsos vinculados">
    <h3 className="text-sm font-semibold">Reembolsos vinculados ({reembolsos.length})</h3>
    {reembolsos.map(r => <article key={r.id} className="rounded-md border border-border p-3">
      <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs">
        <strong>{r.numero_recibo || r.numero_nf || r.numero_doc || 'Reembolso'} · {r.descricao}</strong>
        <span>{r.status === 'REEMBOLSADO' ? 'Reembolso recebido' : r.status === 'PARCIAL' ? 'Reembolso parcial' : r.status === 'CANCELADO' ? 'Cancelado' : r.status === 'SEM_RECEBIVEL' ? 'Recebível não localizado' : 'Reembolso pendente'}</span>
      </div>
      <dl className="grid gap-3 text-xs sm:grid-cols-3">
        <div><dt className="text-muted-foreground">Saída Share · fornecedor</dt><dd className="mt-1 font-semibold">{formatarCentavos(r.valor_saida_centavos ?? r.valor_centavos)} · {r.saida_paga ? 'Pago' : 'Em aberto'}</dd><dd className="mt-1">{data(r.data_pagamento)}</dd></div>
        <div><dt className="text-muted-foreground">Entrada Share · reembolso</dt><dd className="mt-1 font-semibold">{formatarCentavos(r.recebido_centavos || 0)} recebido</dd><dd className="mt-1">{data(r.data_recebimento)}</dd></div>
        <div><dt className="text-muted-foreground">Saldo a receber</dt><dd className="mt-1 font-semibold">{formatarCentavos(r.saldo_centavos ?? r.valor_centavos)}</dd><dd className="mt-1">{r.entrada_id ? 'Entrada vinculada ao recebível' : 'Entrada Share não localizada · conferir vínculo'}</dd></div>
      </dl>
    </article>)}
  </section>;
}
