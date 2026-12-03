import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { filtrarAgenda, proximoAgenda } from '../src/components/agendamento/agendaOperacionalModel.ts';
import { hojeBrasilia, operacaoNaData } from '../src/lib/agendamentos-hoje.ts';

function agendamento(status, data_agendada = '2026-11-19', data_fim = data_agendada) {
  return { status, data_agendada, data_fim };
}

test('data do painel é a data civil de Brasília e não a UTC', () => {
  assert.equal(hojeBrasilia(new Date('2026-11-20T01:30:00Z')), '2026-11-19');
  assert.equal(hojeBrasilia(new Date('2026-11-20T04:00:00Z')), '2026-11-20');
});

test('voos de hoje exibem aprovados, operando e encerrados do dia, não pendentes ou históricos de outros dias', () => {
  for (const status of ['aprovada', 'acionado', 'decolado', 'em_rota', 'em_voo', 'em_solo', 'encerrada', 'concluida']) {
    assert.equal(operacaoNaData(agendamento(status), '2026-11-19'), true, status);
  }
  for (const status of ['pendente', 'cancelada', 'reprovada']) {
    assert.equal(operacaoNaData(agendamento(status), '2026-11-19'), false, status);
  }
  assert.equal(operacaoNaData(agendamento('aprovada', '2026-11-18'), '2026-11-19'), false);
  assert.equal(operacaoNaData(agendamento('encerrada', '2026-11-20'), '2026-11-19'), false);
  assert.equal(operacaoNaData(agendamento('em_solo', '2026-11-18', '2026-11-20'), '2026-11-19'), true, 'voo de vários dias ainda em andamento');
});

test('o filtro Hoje usa a data da operação e a aprovação fica restrita a pendentes', async () => {
  const itens = [
    { id: 'confirmado', ...agendamento('aprovada') },
    { id: 'operando', ...agendamento('em_solo', '2026-11-18', '2026-11-20') },
    { id: 'pendente', ...agendamento('pendente') },
    { id: 'outro-dia', ...agendamento('aprovada', '2026-11-20') },
  ];
  assert.deepEqual(filtrarAgenda(itens, 'dia', '2026-11-19').map(item => item.id).sort(), ['confirmado', 'operando']);
  const detalhes = await readFile(new URL('../src/components/agendamento/AgendamentoDetalhes.tsx', import.meta.url), 'utf8');
  assert.match(detalhes, /const podeConfirmar = statusPendente && !selecionada\.numero_voo/);
});

test('próximo voo mostra o trecho do mesmo dia que ainda está sem horário', () => {
  const raiz = { id: 'raiz', aeronave_id: 'aeronave', ...agendamento('aprovada'), horario_previsto_agendamento: '09:00' };
  const outro = { ...raiz, id: 'outro', horario_previsto_agendamento: null };
  const trecho = { ...outro, id: 'trecho', solicitacao_origem_id: 'raiz' };
  assert.equal(proximoAgenda(raiz, [raiz, outro, trecho])?.id, 'trecho');
  assert.equal(proximoAgenda(raiz, [raiz, outro]), null);
});
