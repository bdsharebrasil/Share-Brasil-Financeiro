import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const ler=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('cartão de baixa acompanha a face ativa e mantém o diálogo rolável em telas menores',async()=>{
 const [css,cartao]=await Promise.all(['src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-design/FlipCardBaixa.tsx'].map(ler));
 assert.match(css,/overflow-y: auto/);
 assert.match(css,/max-height: min\(94dvh, 62rem\)/);
 assert.match(cartao,/const ativaH = verso \? versoH : frenteH/);
 assert.match(cartao,/const desejada = Math\.max\(MIN_ALTURA_CARD, ativaH\)/);
 assert.doesNotMatch(cartao,/minHeight: "100%"/);
});
test('baixa do cotista renderiza somente o flip e persiste os dados no próprio envio',async()=>{
 const [dialog,card]=await Promise.all(['src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx','src/components/financeiro-design/FlipCardBaixa.tsx'].map(ler));
 assert.equal((dialog.match(/<FlipCardBaixa/g)||[]).length,1);
 assert.doesNotMatch(dialog,/<DialogHeader|<DialogFooter|<BaixaDocumentos|baixa-secao|baixa-tipo-rateio|Reembolso do cliente à Share/);
 assert.match(dialog,/onSalvar=\{salvarBaixa\}/);
 assert.match(dialog,/editarLancamento\(lancamentoId,\s*\{/);
 assert.match(dialog,/salvarAnexosCotista\(lancamentoId,/);
 assert.match(dialog,/confirmarBaixasCotistas\(lancamentoId,\s*pagamentosDiretos,\s*tabela\)/);
 assert.match(dialog,/id: `novo-\$\{cotista\.id\}`/);
 assert.match(card,/Matrícula \/ Registro da aeronave/);
 assert.match(card,/BaixaDocumentos documentos=\{anexos/);
 assert.match(card,/Pago por/);
 assert.match(card,/Data de pagamento/);
 assert.match(card,/Comprovante deste pagamento/);
 assert.match(card,/Dar baixa nesta parte agora/);
 assert.match(card,/percentual: 0, valorCentavos: 0/);
 assert.match(card,/setTipoRateio\("100% Individual"\)/);
});
test('baixas Share e cotista mantêm os campos monetários responsivos',async()=>{
 const [css,receber,pagar,card]=await Promise.all([
 'src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-share/ModalContaAReceber.tsx','src/components/financeiro-share/ModalContaAPagar.tsx','src/components/financeiro-design/FlipCardBaixa.tsx'].map(ler));
 assert.match(css,/max-width: 46rem/);
 assert.match(css,/\.baixa-moeda\s*\{[\s\S]*?display: flex/);
 assert.match(css,/\.baixa-moeda > input[^{]+\{[\s\S]*?flex: 1 1 0;[\s\S]*?min-width: 0;[\s\S]*?width: 0/);
 assert.match(css,/@media \(max-width: 640px\)[\s\S]*?\.baixa-campos \{[\s\S]*?grid-template-columns: minmax\(0,\s*1fr\)/);
 assert.match(receber,/className="baixa-moeda"/);
 assert.match(card,/Valor total da despesa \(R\$\)/);
 assert.match(card,/Valor individual \(R\$\)/);
 assert.doesNotMatch(receber,/baixa-valor-com-prefixo/);
 assert.doesNotMatch(card,/baixa-valor-com-prefixo/);
 assert.match(pagar,/className="baixa-campos"/);
});
test('entrada avulsa escolhe cliente ou sócio pelo nome, sem salvar identificador financeiro',async()=>{
 const [dialog,api]=await Promise.all(['src/components/financeiro-share/NovoLancamentoShareDialog.tsx','src/lib/financeiro-share-api.ts'].map(ler));
 assert.match(dialog,/SearchableCombobox id="nl-pagador"/);
 assert.match(dialog,/buscarPagadoresEntradaShare\(\)/);
 assert.match(dialog,/setFornecedorId\(""\);\s*setFornecedor\(cadastrado\?\.nome/);
 assert.match(dialog,/allowFreeText clearable wrapSelectedLabel wrapItemLabels/);
 const avulsa=api.split('export async function criarEntradaAvulsa(')[1].split('\n}')[0];
 assert.match(dialog,/criarEntradaAvulsa\(\{\s*idempotency_key: chaveEntrada\.current,[\s\S]*?fornecedor_nome: payload\.fornecedor_nome/);
 assert.match(avulsa,/body:\s*JSON\.stringify\(payload\)/);
 assert.doesNotMatch(avulsa,/cotista_id:|socio_id:|cliente_id:|rateios:/);
});
