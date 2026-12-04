/** Cancelados ficam disponíveis somente na consulta explícita ao histórico. */
export function situacaoVisivelNoCaixa(situacao: string, filtro: string) {
  if (filtro === 'TODAS') return situacao !== 'CANCELADO'
  return situacao === filtro
}
