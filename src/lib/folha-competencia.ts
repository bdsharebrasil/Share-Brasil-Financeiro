export type CompetenciaFolha = { ano: number; mes: number; total?: number; holerites?: number }
const CHAVE = 'share:folha:competencia'
const valida = (c: CompetenciaFolha) => Number.isInteger(c?.ano) && c.ano >= 2000 && c.ano <= 9999 && Number.isInteger(c?.mes) && c.mes >= 1 && c.mes <= 12

export function lerCompetenciaFolha(storage: Pick<Storage, 'getItem'>): CompetenciaFolha | null {
  try { const c = JSON.parse(storage.getItem(CHAVE) || 'null'); return c && valida(c) ? { ano: c.ano, mes: c.mes } : null } catch { return null }
}
export function guardarCompetenciaFolha(storage: Pick<Storage, 'setItem'>, c: CompetenciaFolha) {
  try { if (valida(c)) storage.setItem(CHAVE, JSON.stringify({ ano: c.ano, mes: c.mes })) } catch { /* preferência opcional */ }
}
export function escolherCompetenciaFolha(preferencia: CompetenciaFolha | null, atual: CompetenciaFolha, disponiveis: CompetenciaFolha[]) {
  if (preferencia && valida(preferencia)) return preferencia
  const salvas = disponiveis.filter(c => valida(c) && Number(c.total) > 0)
  if (salvas.some(c => c.ano === atual.ano && c.mes === atual.mes)) return atual
  return [...salvas].sort((a,b) => b.ano - a.ano || b.mes - a.mes)[0] || atual
}
