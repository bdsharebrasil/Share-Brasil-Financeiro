import test from 'node:test'
import assert from 'node:assert/strict'
import { simularProximaDespesa } from '../src/lib/balanco-cotistas.ts'

const saldo = (id, saldoCentavos) => ({ id, nome: id.toUpperCase(), dominio: 'CLIENTES', devidoCentavos: 0, pagoCentavos: 0, emAbertoCentavos: 0, saldoCentavos })
const balanco = (avisos = []) => ({
  inicio: '2026-10-01', fim: '2026-10-31', linhas: [], despesas: [], avisosDetalhados: [], avisos,
  saldos: [saldo('a', 40000), saldo('b', -40000)],
  matrizBruta: { a: { b: 40000 } }, compensacoes: [{ deId: 'b', paraId: 'a', valorCentavos: 40000 }],
})
const pesos = [{ id: 'a', peso: 60 }, { id: 'b', peso: 40 }]

test('simulação parte do acerto recebido e recomenda quem reduz a diferença', () => {
  const original = balanco()
  const copia = structuredClone(original)
  const previa = simularProximaDespesa(original, 10000, pesos)
  assert.equal(previa.preliminar, false)
  assert.equal(previa.cenarios[0].pagadorId, 'b')
  assert.deepEqual(previa.cenarios[0].compensacoes, [{ deId: 'b', paraId: 'a', valorCentavos: 34000 }])
  assert.deepEqual(original, copia)
})

test('pendências deixam a simulação preliminar, sem bloquear', () => {
  const previa = simularProximaDespesa(balanco(['Conciliar']), 10000, pesos)
  assert.equal(previa.preliminar, true)
  assert.equal(previa.cenarios.length, 2)
})
