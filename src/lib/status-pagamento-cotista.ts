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
  tipo?: string | null;
  caixa?: string | null;
  grupoCategoria?: string | null;
  pagoDiretamente?: boolean;
  reembolsavel?: boolean;
  baixaShare?: boolean;
  rateios?: Array<{ pagoDiretamente?: boolean; pagoPor?: string | null; status?: string | null }>;
  reembolsoShare?: ReembolsoVinculado | null;
  reembolsosShare?: ReembolsoVinculado[];
};
const norm = (v?: string | null) => (v || '').trim().toUpperCase();
const normGrupo = (v?: string | null) => (v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
const ehRateioPagamentoDireto = (item: Pagamento) => {
  const tipo = norm(item.tipo);
  const caixa = norm(item.caixa);
  const grupo = normGrupo(item.grupoCategoria);
  if (item.reembolsavel || ['DESPESAS REEMBOLSAVEIS', 'REEMBOLSOS ENTRADAS', 'DESPESAS EMPRESA', 'DESPESAS PARTICULARES'].includes(grupo)) return false;
  return (tipo === 'RATEIO_DESPESAS' && caixa === 'CLIENTE' && grupo === 'CAIXA CLIENTE')
    || (tipo === 'RATEIO_HOLD' && ['HOLD', 'HOLDING'].includes(caixa));
};
const ehReembolsoShare = (item: Pagamento) => {
  const grupo = normGrupo(item.grupoCategoria);
  return norm(item.caixa) === 'SHARE' && (
    item.reembolsavel === true
    || ['DESPESAS REEMBOLSAVEIS', 'REEMBOLSOS ENTRADAS'].includes(grupo)
  );
};
export function reembolsosDoLancamento(item: Pagamento) {
  return item.reembolsosShare?.length ? item.reembolsosShare : item.reembolsoShare ? [item.reembolsoShare] : [];
}
export function statusPagamentoCotista(item: Pagamento) {
  const status = norm(item.status);
  const pagamentoDireto = ehRateioPagamentoDireto(item);
  const rateioPagoDiretamente = item.rateios?.some(rateio => rateio.pagoDiretamente) ?? false;
  const statusNeutro = status === 'PAGO_DIRETAMENTE' && !pagamentoDireto ? 'PAGO' : status;
  const neutro = { tom: 'neutro', rotulo: statusNeutro ? statusNeutro.replace(/_/g, ' ') : 'Não informado', detalhe: '' };
  if (['CANCELADO', 'ESTORNO'].includes(status)) return neutro;
  const reembolsos = reembolsosDoLancamento(item);
  if (reembolsos.length) {
    if (reembolsos.some(r => r.saida_paga === false)) return { tom: 'neutro', rotulo: 'Reembolso Share', detalhe: 'Pagamento pela Share ainda não confirmado' };
    if (reembolsos.some(r => ['CANCELADO', 'SEM_RECEBIVEL'].includes(norm(r.status))))
      return { tom: 'neutro', rotulo: 'Reembolso Share', detalhe: 'Reembolso exige conferência' };
    const recebido = reembolsos.every(r => norm(r.status) === 'REEMBOLSADO');
    return { tom: recebido ? 'verde' : 'roxo', rotulo: 'Pago pela Share',
      detalhe: recebido ? 'Reembolso recebido' : reembolsos.some(r => norm(r.status) === 'PARCIAL')
        ? 'Reembolso parcial' : 'Aguardando reembolso' };
  }
  if (status === 'AGUARDANDO_REEMBOLSO') return { tom: 'roxo', rotulo: 'Pago pela Share', detalhe: 'Aguardando reembolso' };
  if (status === 'REEMBOLSADO') return { tom: 'verde', rotulo: 'Pago pela Share', detalhe: 'Reembolso recebido' };
  if (ehReembolsoShare(item))
    return { tom: 'neutro', rotulo: 'Reembolso Share', detalhe: 'Pagamento pela Share ainda não confirmado' };
  if (pagamentoDireto && (status === 'PAGO_DIRETAMENTE' || ((item.pagoDiretamente || rateioPagoDiretamente) && ['PAGO','RECEBIDO'].includes(status))))
    return { tom: 'azul', rotulo: 'Pago diretamente', detalhe: 'Pagamento pelo cotista' };
  return neutro;
}
