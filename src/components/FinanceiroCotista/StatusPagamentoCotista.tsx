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
    <span><i className="cotista-status-verde" aria-hidden="true" />Cotista pagou diretamente</span>
    <span><i className="cotista-status-roxo" aria-hidden="true" />Share pagou · reembolso pendente ou parcial</span>
    <span><i className="cotista-status-azul" aria-hidden="true" />Share pagou · reembolso recebido</span>
  </div>;
}
