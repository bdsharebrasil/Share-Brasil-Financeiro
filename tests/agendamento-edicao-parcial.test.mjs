import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = await readFile(new URL('../src/components/agendamento/AgendamentoDetalhes.tsx', import.meta.url), 'utf8');

test('formulário permite edição fora do modo somente leitura, sem bloqueio por status do voo', () => {
  assert.match(source, /const podeEditar = !somenteLeitura/);
  assert.doesNotMatch(source, /edicaoEstruturalPermitida\(selecionada\.status\)/);
  assert.doesNotMatch(source, /disabled=\{!estrutural/);
});

test('formulário só inclui no PATCH os valores diferentes dos dados atuais', () => {
  assert.match(source, /const payload: AtualizacaoAgendamento = \{\}/);
  for (const campo of ['aeronave_id', 'origem', 'destino', 'data_agendada', 'data_fim', 'numero_passageiros', 'piloto_id', 'copiloto_id', 'observacoes']) {
    assert.match(source, new RegExp(`if \\([^\\n]*\\) payload\\.${campo} =`));
  }
  assert.doesNotMatch(source, /passageiros:\s*\[/);
});
