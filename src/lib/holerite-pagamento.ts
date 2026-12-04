import type { HoleriteLido } from './holerite-parser'
export type CampoFolha = 'salario' | 'ferias' | 'decimo1' | 'decimo2' | 'beneficio' | 'horasVoo' | 'extra' | 'rescisao' | 'adiantamento'

export function valorFolhaValido(valor: string) {
  return /^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/.test(valor.trim())
}

/** A soma das rubricas não vira novos pagamentos: usa somente o líquido. */
export function campoDoHolerite(dados: HoleriteLido): CampoFolha | null {
  switch (dados.tipoPagamento) {
    case 'FERIAS': return 'ferias'
    case 'DECIMO_TERCEIRO': return dados.parcelaDecimoTerceiro === 'PRIMEIRA' ? 'decimo1' : dados.parcelaDecimoTerceiro === 'SEGUNDA' ? 'decimo2' : null
    case 'RESCISAO': return 'rescisao'
    case 'ADIANTAMENTO': return 'adiantamento'
    case 'OUTRO': return 'extra'
    default: return 'salario'
  }
}

export function preencherLiquidoHolerite(valores: Record<CampoFolha,string>, dados: HoleriteLido, campo: CampoFolha | null) {
  return { ...valores, ...(campo ? { [campo]: (dados.totalLiquidoCentavos / 100).toFixed(2) } : {}) }
}

export function dadosHoleriteSalvos(json?: string | null): HoleriteLido | null {
  if (!json) return null
  try {
    const dados = JSON.parse(json)
    return dados && typeof dados === 'object' && Number.isInteger(dados.ano) && Number.isInteger(dados.mes)
      && Number.isSafeInteger(dados.totalLiquidoCentavos) ? dados : null
  } catch { return null }
}

export async function chaveRegistroFolha(userId: string, ano: string, mes: string, dados: unknown) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(dados)))
  return `folha:${userId}:${ano}-${mes}:${Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join('')}`
}
