import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ler = (arquivo) => readFile(arquivo, 'utf8');

test('tabela de lançamentos do Financeiro Cotista tem checkbox por linha e selecionar todos', async () => {
  const componente = await ler('src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx');
  assert.match(componente, /const \[selecionados, setSelecionados\] = useState<Set<string>>\(\(\) => new Set\(\)\)/);
  assert.match(componente, /\{!somenteLeitura && <th scope="col" className="fc-col-selecionar">/);
  assert.match(componente, /ref=\{caixaSelecionarTodas\}/);
  assert.match(componente, /aria-label=\{`Selecionar \$\{item\.descricao \|\| "lançamento"\}`\}/);
  assert.match(componente, /onClick=\{\(evento\) => evento\.stopPropagation\(\)\}/);
  assert.match(componente, /indeterminate = algunsSelecionados/);
});

test('barra de seleção permite excluir vários lançamentos com confirmação sobre o Caixa Share', async () => {
  const componente = await ler('src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx');
  assert.match(componente, /className="fc-selecao-lote"/);
  assert.match(componente, /<Trash2 size=\{14\} aria-hidden="true" \/> Excluir selecionados/);
  assert.match(componente, /Excluir definitivamente/);
  assert.match(componente, /Se o lançamento for reembolso, a saída e a entrada correspondentes no Caixa Share também serão excluídas\./);
  assert.match(componente, /await excluirLancamentosEmLote\(\[\.\.\.selecionados\]\)/);
  assert.match(componente, /await aoAtualizar\(\);\s*avisarAtualizacaoFinanceiro\(\);/);
});

test('API envia os ids para a rota de exclusão em lote', async () => {
  const api = await ler('src/lib/financeiro-share-api.ts');
  assert.match(api, /financeiroRequest<ResultadoExclusaoLancamentos>\("\/api\/financeiro\/lancamentos\/exclusao-em-lote", \{\s*method: "POST",\s*body: JSON\.stringify\(\{ ids \}\)/);
});
