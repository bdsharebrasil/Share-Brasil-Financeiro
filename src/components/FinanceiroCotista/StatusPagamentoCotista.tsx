import { statusPagamentoCotista } from '@/lib/status-pagamento-cotista';

export function StatusPagamentoCotista({ lancamento }: { lancamento: Parameters<typeof statusPagamentoCotista>[0] }) {
  const visual = statusPagamentoCotista(lancamento);
  return <span className={`cotista-status-pagamento cotista-status-${visual.tom}`} title={visual.detalhe || undefined}>
    {visual.rotulo}{visual.detalhe && <small>{visual.detalhe}</small>}
  </span>;
}

export function LegendaPagamentosCotista() {
  return <div className="cotista-legenda-pagamentos" aria-label="Legenda dos pagamentos">
    <strong>Legenda</strong>
    <span><i className="cotista-status-azul" aria-hidden="true" />Cotista pagou diretamente</span>
    <span><i className="cotista-status-roxo" aria-hidden="true" />Pago pela Share · aguardando ou parcial reembolso</span>
    <span><i className="cotista-status-verde" aria-hidden="true" />Pago pela Share · reembolso recebido</span>
  </div>;
}
