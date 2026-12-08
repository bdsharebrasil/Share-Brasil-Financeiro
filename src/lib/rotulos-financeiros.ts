const ROTULOS: Record<string, string> = {
  EM_ABERTO: 'Em aberto', AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  AGUARDANDO_REEMBOLSO: 'Aguardando reembolso', PAGO_DIRETAMENTE: 'Pago diretamente',
  PARCIALMENTE_PAGO: 'Pago parcialmente', PARCIALMENTE_RECEBIDO: 'Recebido parcialmente',
  PAGO_PARCIAL: 'Pago parcialmente', RECEBIDO_PARCIAL: 'Recebido parcialmente',
  PAGO: 'Pago', RECEBIDO: 'Recebido', REEMBOLSADO: 'Reembolsado',
  EM_ATRASO: 'Em atraso', PENDENTE: 'Pendente', CONFIRMADO: 'Confirmado', LIQUIDADO: 'Liquidado',
  CANCELADO: 'Cancelado', ESTORNO: 'Estorno', VENCIDO: 'Vencido', ATRASADO: 'Atrasado',
  ENTRADA: 'Entrada', SAIDA: 'Saída', RECEITA: 'Receita', DESPESA: 'Despesa',
  TRANSFERENCIA: 'Transferência', CARTAO: 'Cartão', CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito', DEBITO_AUTOMATICO: 'Débito automático', DINHEIRO: 'Dinheiro', BOLETO: 'Boleto', PIX: 'PIX',
  NOTA_FISCAL: 'Nota fiscal', NF_SAIDA: 'Nota fiscal de saída', RECIBO_SAIDA: 'Recibo de saída',
  RECIBO_REEMBOLSO: 'Recibo de reembolso', COMPROVANTE_PAGAMENTO: 'Comprovante de pagamento',
  DESPESAS_EMPRESA: 'Despesas da empresa', DESPESAS_PARTICULARES: 'Despesas particulares',
  DESPESAS_REEMBOLSAVEIS: 'Despesas reembolsáveis', RECEITAS_OPERACIONAIS: 'Receitas operacionais',
  REEMBOLSOS_ENTRADAS: 'Reembolsos recebidos', FOLHA_DE_PAGAMENTO: 'Folha de pagamento',
  VARIAVEL_POR_VOO: 'Variável por voo', VARIAVEL_POR_HORA: 'Variável por hora', VARIAVEL_POR_USO: 'Variável por uso',
  FIXO: 'Fixo', EXTRA: 'Extra', CONTA_COTISTA: 'Conta do cotista', CONTA_HOLDING: 'Conta da holding',
};

/** Apenas apresentação: códigos, IDs e valores enviados à API permanecem intactos. */
export function rotuloFinanceiro(valor: string | null | undefined, vazio = '—'): string {
  const texto = valor?.trim();
  if (!texto) return vazio;
  const chave = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[\s_]+/g, '_');
  return ROTULOS[chave] ?? texto.replace(/_+/g, ' ').replace(/\s+/g, ' ');
}
