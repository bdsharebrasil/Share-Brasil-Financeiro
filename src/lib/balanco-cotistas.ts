/**
 * Tipos do acerto entre cotistas e a simulação da próxima despesa. Valores em centavos.
 * O balanço em si é calculado só no backend (`src/financeiro/balancoMensal.ts` do
 * backend-share) e chega pronto em `acerto_cotistas`: não refazer essa conta aqui.
 */
export type SaldoCotista = {
  id: string; nome: string; dominio: string
  devidoCentavos: number; pagoCentavos: number; emAbertoCentavos: number; saldoCentavos: number
}
export type CompensacaoCotistas = { deId: string; paraId: string; valorCentavos: number }
export type BalancoCotistas = {
  inicio: string; fim: string
  saldos: SaldoCotista[]
  compensacoes: CompensacaoCotistas[]
  matrizBruta: Record<string, Record<string, number>>
  linhas: Array<{ id: string; responsavelId: string | null }>
  despesas: Array<{
    chave: string; dominio: string; competencia: string; descricao: string
    totalCentavos: number; pendenteCentavos: number; rateios: Array<{ id: string }>
  }>
  avisos: string[]
  avisosDetalhados: Array<{
    mensagem: string
    despesas: Array<{
      chave: string; descricao: string; categoria: string; competencia: string
      rateios: Array<{ id: string; participante: string; valorCentavos: number }>
    }>
  }>
}
/** Resposta do backend: só os meses escolhidos e todo o histórico, com a mesma data de corte. */
export type AcertoCotistas = {
  versao: 1; meses: string[]; inicio: string; fim: string
  periodo: BalancoCotistas; acumulado: BalancoCotistas
}
function centavos(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Valor deve ser inteiro não negativo em centavos')
  return n
}
/** Rateio por cotas, horas ou percentuais: pesos não negativos; soma exata. */
export function distribuirCentavos(total: number, pesos: number[]): number[] {
  centavos(total)
  if (pesos.some(p => !Number.isFinite(p) || p < 0)) throw new Error('Pesos inválidos')
  const soma = pesos.reduce((s, n) => s + n, 0)
  if (!soma) { if (total) throw new Error('Sem base de rateio: informar percentual ou horas'); return pesos.map(() => 0) }
  const valores = pesos.map(p => total * p / soma)
  const partes = valores.map(Math.floor)
  const ordem = valores.map((v, i) => ({ i, resto: v - partes[i] })).sort((a, b) => b.resto - a.resto || a.i - b.i)
  const sobra = total - partes.reduce((s, n) => s + n, 0)
  for (let k = 0; k < sobra; k++) partes[ordem[k].i]++
  return partes
}

/** Simulação de uma NOVA despesa integralmente paga. Não grava nem troca responsabilidades. */
export function simularProximaDespesa(
  balanco: BalancoCotistas, valor: number,
  pesos: Array<{ id: string; peso: number }>,
) {
  centavos(valor)
  const clientes = balanco.saldos.filter(s => s.dominio === 'CLIENTES')
  const ids = new Set(clientes.map(s => s.id))
  if (new Set(pesos.map(p => p.id)).size !== pesos.length || pesos.some(p => !ids.has(p.id))) throw new Error('Participantes inválidos')
  // Pendências não bloqueiam a prévia: os valores já apurados são a base.
  const partes = distribuirCentavos(valor, pesos.map(p => p.peso))
  const devido = new Map(pesos.map((p,i) => [p.id, partes[i]]))
  const custoAtual = balanco.compensacoes.reduce((s,c) => s+c.valorCentavos,0)
  const cenarios = clientes.map(pagador => {
    const compensacoes: Array<{deId:string;paraId:string;valorCentavos:number}> = []
    for (let i=0;i<clientes.length;i++) for(let j=i+1;j<clientes.length;j++) {
      const a=clientes[i].id,b=clientes[j].id
      const liquido=(balanco.matrizBruta[a]?.[b]||0)-(balanco.matrizBruta[b]?.[a]||0)
        +(pagador.id===a?(devido.get(b)||0):0)-(pagador.id===b?(devido.get(a)||0):0)
      if(liquido) compensacoes.push({deId:liquido>0?b:a,paraId:liquido>0?a:b,valorCentavos:Math.abs(liquido)})
    }
    const totalAcertoCentavos=compensacoes.reduce((s,c)=>s+c.valorCentavos,0)
    return {pagadorId:pagador.id,nome:pagador.nome,totalAcertoCentavos,reducaoCentavos:custoAtual-totalAcertoCentavos,compensacoes,
      saldos:clientes.map(s=>({...s,devidoCentavos:s.devidoCentavos+(devido.get(s.id)||0),pagoCentavos:s.pagoCentavos+(s.id===pagador.id?valor:0),saldoCentavos:s.saldoCentavos+(s.id===pagador.id?valor:0)-(devido.get(s.id)||0)}))}
  })
  // Empate no acerto é comum com três ou mais cotistas: vence quem deve mais hoje.
  const saldoAtual = new Map(clientes.map(s => [s.id, s.saldoCentavos]))
  cenarios.sort((a,b)=>a.totalAcertoCentavos-b.totalAcertoCentavos
    ||(saldoAtual.get(a.pagadorId)??0)-(saldoAtual.get(b.pagadorId)??0)
    ||a.nome.localeCompare(b.nome))
  return {preliminar:balanco.avisos.length > 0,custoAtualCentavos:custoAtual,rateios:pesos.map((p,i)=>({id:p.id,valorCentavos:partes[i]})),cenarios}
}
