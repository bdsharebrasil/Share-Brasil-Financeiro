export type ReembolsoVinculado = {
  id?: string;
  lancamento_origem_id?: string;
  saida_ids?: string[];
  valor_saida_centavos?: number;
  lancamento_cliente_id?: string;
  conta_receber_id?: string;
  entrada_id?: string | null;
  descricao?: string;
  numero_recibo?: string | null;
  numero_nf?: string | null;
  numero_doc?: string | null;
  data_emissao?: string | null;
  status: string;
  status_saida?: string;
  saida_paga?: boolean;
  valor_centavos: number;
  recebido_centavos?: number;
  saldo_centavos?: number;
  data_pagamento?: string | null;
  data_recebimento?: string | null;
  forma_pagamento?: string | null;
  banco?: string | null;
  comprovante_url?: string | null;
  observacoes?: string | null;
};

type Pagamento = {
  status?: string;
  pagoDiretamente?: boolean;
  reembolsavel?: boolean;
  baixaShare?: boolean;
  reembolsoShare?: ReembolsoVinculado | null;
  reembolsosShare?: ReembolsoVinculado[];
};
const norm = (v?: string) => (v || '').trim().toUpperCase();
export function reembolsosDoLancamento(item: Pagamento) {
  return item.reembolsosShare?.length ? item.reembolsosShare : item.reembolsoShare ? [item.reembolsoShare] : [];
}
export function statusPagamentoCotista(item: Pagamento) {
  const status = norm(item.status);
  const neutro = { tom: 'neutro', rotulo: status ? status.replace(/_/g, ' ') : 'Não informado', detalhe: '' };
  if (['CANCELADO', 'ESTORNO'].includes(status)) return neutro;
  const reembolsos = reembolsosDoLancamento(item);
  if (reembolsos.length) {
    if (reembolsos.some(r => r.saida_paga === false)) return { ...neutro, detalhe: 'Pagamento pela Share ainda não confirmado' };
    if (reembolsos.some(r => ['CANCELADO', 'SEM_RECEBIVEL'].includes(norm(r.status))))
      return { ...neutro, detalhe: 'Reembolso exige conferência' };
    const recebido = reembolsos.every(r => norm(r.status) === 'REEMBOLSADO');
    return { tom: recebido ? 'azul' : 'roxo', rotulo: 'Pago pela Share',
      detalhe: recebido ? 'Reembolso recebido' : reembolsos.some(r => norm(r.status) === 'PARCIAL')
        ? 'Reembolso parcial' : 'Reembolso pendente' };
  }
  if (item.reembolsavel || item.baixaShare)
    return { ...neutro, rotulo: 'Reembolso Share', detalhe: 'Pagamento pela Share ainda não confirmado' };
  if (status === 'PAGO_DIRETAMENTE' || (item.pagoDiretamente && ['PAGO','RECEBIDO'].includes(status)))
    return { tom: 'verde', rotulo: 'Pago diretamente', detalhe: 'Pagamento pelo cotista' };
  return neutro;
}
