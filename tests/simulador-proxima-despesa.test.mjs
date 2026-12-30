import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

test('empate no acerto recomenda quem deve mais, não a ordem alfabética', () => {
  const base = {
    ...balanco(),
    saldos: [saldo('a', 20000), saldo('b', -5000), saldo('c', -15000)],
    matrizBruta: { a: { b: 5000, c: 15000 } },
  }
  const { cenarios } = simularProximaDespesa(base, 3000, ['a', 'b', 'c'].map(id => ({ id, peso: 1 })))
  assert.equal(cenarios[0].totalAcertoCentavos, cenarios[1].totalAcertoCentavos)
  assert.equal(cenarios[0].pagadorId, 'c')
})

test('a tela do balanço tem um botão que abre o simulador', async () => {
  const ler = (nome) => readFile(new URL(`../src/components/FinanceiroCotista/${nome}.tsx`, import.meta.url), 'utf8')
  const [painel, fechamento] = await Promise.all([ler('PainelBalancoCotista'), ler('FechamentoBalancoReferencia')])
  assert.match(painel, /onClick=\{aoIrParaSimulador\}[\s\S]*?Simulador de despesa/)
  assert.match(fechamento, /aoIrParaSimulador=\{\(\) => setAba\("acerto"\)\}/)
  assert.match(fechamento, /aba === "acerto" \|\| aba === "lancamentos"/)
  assert.match(fechamento, /abaInicial="simulador"/)
})
