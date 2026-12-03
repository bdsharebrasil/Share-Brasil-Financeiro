import { Paperclip } from "lucide-react";
import { formatarCentavos, type LancamentoEconomico, type PagamentoLancamentoCotista } from "@/lib/financeiro-share-api";

const FORMAS: Record<string, string> = { PIX: "PIX", TRANSFERENCIA: "Transferência", BOLETO: "Boleto", DINHEIRO: "Dinheiro", CARTAO: "Cartão" };

export function PagamentosLancamentoCotista({ lancamento, aoAbrirComprovante }: {
  lancamento: LancamentoEconomico;
  aoAbrirComprovante: (nome: string, url: string) => void;
}) {
  const reembolso = lancamento.reembolsoShare;
  const pagamentos = lancamento.pagamentos ?? [];
  if (!reembolso && !pagamentos.length) return null;

  const fornecedor: PagamentoLancamentoCotista | null = reembolso ? {
    id: "fornecedor",
    pagador: "SHARE BRASIL",
    valorCentavos: reembolso.valor_centavos,
    data: reembolso.data_pagamento,
    forma: reembolso.forma_pagamento,
    banco: reembolso.banco,
    comprovante: reembolso.comprovante_url,
    observacoes: reembolso.observacoes,
  } : null;

  return <section className="mt-3 space-y-2 border-t border-border pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold text-foreground">Pagamentos registrados</h3>
      {reembolso && <span className="rounded-md border border-border bg-muted/40 px-2 py-1 font-medium text-foreground">
        {reembolso.status === "REEMBOLSADO" ? "Reembolso recebido" :
          reembolso.status === "CANCELADO" ? "Reembolso cancelado" : "Reembolso pendente"}
      </span>}
    </div>
    <ul className="grid gap-2 sm:grid-cols-2">
      {(fornecedor ? [fornecedor, ...pagamentos] : pagamentos).map(p => {
        const aoFornecedor = p === fornecedor;
        const nome = aoFornecedor ? "Comprovante do fornecedor" : "Comprovante do pagamento";
        const data = p.data?.slice(0, 10).split("-").reverse().join("/");
        const detalhes = [data, FORMAS[p.forma || ""] || p.forma, p.banco].filter(Boolean);
        return <li key={p.id} className="min-w-0 rounded-md border border-border bg-card p-3 text-foreground">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <strong className="break-words font-semibold">{p.pagador || "Pagador não identificado"}</strong>
            <span className="shrink-0 font-semibold tabular-nums">{formatarCentavos(p.valorCentavos)}</span>
          </div>
          {(aoFornecedor || reembolso || p.cotista) && <p className="mt-1 break-words text-muted-foreground">
            {aoFornecedor ? "Pagamento ao fornecedor" : reembolso ? "Reembolso à Share" : `Cotista da despesa: ${p.cotista}`}
          </p>}
          {!!detalhes.length && <p className="mt-1 break-words text-muted-foreground">{detalhes.join(" · ")}</p>}
          {p.observacoes && <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{p.observacoes}</p>}
          {p.comprovante && <button type="button" className="mt-2 inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            onClick={() => aoAbrirComprovante(nome, p.comprovante!)}>
            <Paperclip size={13}/> Ver comprovante
          </button>}
        </li>;
      })}
    </ul>
  </section>;
}
