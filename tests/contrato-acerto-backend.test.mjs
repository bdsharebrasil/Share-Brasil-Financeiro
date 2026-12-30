import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tsImport } from 'tsx/esm/api'
import { lerAcertoCotistas } from '../src/lib/acerto-contas-cotistas.ts'
import { simularProximaDespesa } from '../src/lib/balanco-cotistas.ts'

// Executa o cálculo real do backend (a CI o baixa em BACKEND_SOURCE_DIR) e confere os
// campos que a tela lê. Só é pulado quando essa cópia do backend não tem o cálculo.
const raiz = process.env.BACKEND_SOURCE_DIR
const arquivo = raiz && resolve(raiz, 'src/financeiro/acertoCotistas.ts')

test('tela consome o acerto calculado pelo backend real', { skip: !arquivo || !existsSync(arquivo) ? 'backend com acertoCotistas indisponível' : false }, async () => {
  const { calcularAcertoCotistas } = await tsImport(pathToFileURL(arquivo).href, import.meta.url)
  const rateio = (id, participanteId) => ({
    id, participanteId, dominio: 'CLIENTES', origemChave: 'L:1', competencia: '2026-11-10', categoria: 'Hangar', descricao: 'Hangar', tipo: 'FIXO',
    devido: 50000, pagoReal: id === 'r-a' ? 50000 : 0, pagadorId: id === 'r-a' ? 'a' : null, direto: true,
    dataPagamento: id === 'r-a' ? '2026-12-15' : null, status: 'EM_ABERTO', responsavelId: null,
  })
  const parcela = (id, valor, data) => ({ id, rateioId: 'r-a', pagadorId: 'a', valor, data, status: 'CONFIRMADO', tipoPagador: 'COTISTA' })
  const recebido = JSON.parse(JSON.stringify(calcularAcertoCotistas({
    participantes: [{ id: 'a', nome: 'A', dominio: 'CLIENTES' }, { id: 'b', nome: 'B', dominio: 'CLIENTES' }],
    rateios: [rateio('r-a', 'a'), rateio('r-b', 'b')], ajustes: [],
    pagamentos: [parcela('p1', 30000, '2026-11-20'), parcela('p2', 20000, '2026-12-15')],
  }, ['2026-11'])))
  const { balanco, acumulado, erro } = lerAcertoCotistas(recebido, ['2026-11'])
  assert.equal(erro, null)
  for (const base of [balanco, acumulado]) {
    const a = base.saldos.find((s) => s.id === 'a')
    // Só a parcela de novembro conta no fechamento de novembro.
    assert.deepEqual([a.devidoCentavos, a.pagoCentavos, a.emAbertoCentavos, a.saldoCentavos], [50000, 30000, 0, -20000])
    assert.deepEqual(base.despesas[0].rateios.map((r) => r.id), ['r-a', 'r-b'])
    assert.equal(base.despesas[0].pendenteCentavos, 70000)
    assert.deepEqual(base.linhas, [{ id: 'r-a', responsavelId: null }, { id: 'r-b', responsavelId: null }])
    assert.ok(Array.isArray(base.avisosDetalhados))
    assert.equal(simularProximaDespesa(base, 10000, [{ id: 'a', peso: 50 }, { id: 'b', peso: 50 }]).cenarios.length, 2)
  }
})
