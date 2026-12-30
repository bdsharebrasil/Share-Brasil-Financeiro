import assert from 'node:assert/strict';
import test from 'node:test';
import { conflitosDoTripulante, montarBlocos } from '../src/lib/escala-tempo.ts';

const tripulacao = [{ id: 'PIC1', nome_completo: 'Piloto Teste' }];
const voo = {
  id: 'operacao-1',
  data_agendada: '2026-12-03',
  data_fim: '2026-12-07',
  numero_voo: 'V-100',
  origem: 'SBBR',
  destino: 'SBGR',
  piloto_id: 'PIC1',
  piloto_nome: 'Piloto Teste',
  copiloto_id: null,
  copiloto_nome: null,
  horario_previsto_agendamento: '12:00',
  horario_corte: '2026-12-03T13:00:00Z',
  piloto_liberado_em: '2026-12-03T13:45:00Z',
  status: 'em_solo',
};

test('escala multidiária libera a tripulação 45 minutos após o COR real, não no fim planejado da operação', () => {
  const blocos = montarBlocos([voo], [], tripulacao);
  assert.equal(blocos.length, 1);
  assert.equal(blocos[0].fim, Date.parse('2026-12-03T13:45:00Z'));
  assert.equal(conflitosDoTripulante(blocos, 'PIC1', Date.parse('2026-12-03T13:44:00Z'), Date.parse('2026-12-03T17:00:00Z')).length, 1);
  assert.equal(conflitosDoTripulante(blocos, 'PIC1', Date.parse('2026-12-03T13:45:00Z'), Date.parse('2026-12-03T17:00:00Z')).length, 0);
});

test('escala não libera ao receber COR antes do encerramento da jornada', () => {
  const { piloto_liberado_em: _liberadoEm, ...jornadaAberta } = voo;
  const blocos = montarBlocos([jornadaAberta], [], tripulacao);
  assert.equal(blocos.length, 1);
  assert.equal(blocos[0].fim, Date.parse('2026-12-08T00:00:00Z'));
});
