import assert from 'node:assert/strict';
import { test } from 'node:test';
import { montarPatchAgendamento, podeEditarAgendamento } from '../src/components/agendamento/agendamentoEdicao.ts';

const voo = {
  id: 'voo-1', status: 'decolado', aeronave_id: 'aeronave-1', origem: 'SBGR', destino: 'SBRJ',
  data_agendada: '2026-12-10', data_fim: '2026-12-10', horario_previsto_agendamento: '2026-12-10T11:00:00.000Z',
  numero_passageiros: 2, passageiros: ['Ana', 'Bia'], piloto_id: 'piloto-1', copiloto_id: 'copiloto-1', observacoes: 'Janela da manhã',
};
const dadosOriginais = {
  aeronave_id: 'aeronave-1', origem: 'SBGR', destino: 'SBRJ', data_agendada: '2026-12-10', data_fim: '2026-12-10',
  horario_previsto_agendamento: '11:00', numero_passageiros: 2, passageiros: ['Ana', 'Bia'],
  piloto_id: 'piloto-1', copiloto_id: 'copiloto-1', observacoes: 'Janela da manhã',
};

test('somente modo de leitura bloqueia edição, inclusive em uma perna de voo ativa', () => {
  assert.equal(podeEditarAgendamento(false), true);
  assert.equal(podeEditarAgendamento(true), false);
  assert.equal(voo.status, 'decolado');
  assert.deepEqual(montarPatchAgendamento(voo, dadosOriginais), {});
});

test('PATCH contém somente alterações efetivas e normaliza os valores enviados', () => {
  const dadosAlterados = {
    ...dadosOriginais,
    origem: ' sbcf ',
    destino: 'sbcY',
    data_agendada: '2026-12-11T00:00:00Z',
    data_fim: '2026-12-12',
    horario_previsto_agendamento: '12:30',
    numero_passageiros: 3,
    passageiros: ['  Caio  ', '', 'Duda'],
    observacoes: '  Portão B  ',
  };

  assert.deepEqual(montarPatchAgendamento(voo, dadosAlterados), {
    origem: 'SBCF',
    destino: 'SBCY',
    data_agendada: '2026-12-11',
    data_fim: '2026-12-12',
    horario_previsto_agendamento: '2026-12-11T12:30:00.000Z',
    numero_passageiros: 3,
    passageiros: ['Caio', 'Duda'],
    observacoes: '  Portão B  ',
  });
});

test('não envia data final anterior à saída; normaliza a janela para a própria saída', () => {
  const dados = { ...dadosOriginais, data_agendada: '2026-12-11', data_fim: '2026-12-09' };
  assert.deepEqual(montarPatchAgendamento(voo, dados), { data_agendada: '2026-12-11', data_fim: '2026-12-11' });
});
