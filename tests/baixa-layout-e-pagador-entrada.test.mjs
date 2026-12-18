import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const ler=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('cartão de baixa acompanha a face ativa e mantém o diálogo rolável em telas menores',async()=>{
	 const [css,cartao]=await Promise.all(['src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-design/FlipCardBaixa.tsx'].map(ler));
	 assert.match(css,/overflow-y: auto/);
	 assert.match(css,/max-height: min\(94dvh, 62rem\)/);
	 assert.match(cartao,/const alvo = verso \? versoRef\.current : frenteRef\.current/);
	 assert.match(cartao,/const h = alvo\?\.scrollHeight \?\? 0/);
	 assert.match(cartao,/Math\.abs\(atual - h\) > 1 \? h : atual/);
	 assert.match(cartao,/new ResizeObserver\(\(\) => \{/);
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
	 assert.match(card,/label="Aeronave"[\s\S]*?value=\{aeronaveMatricula \|\| "Não informada"\}/);
	 assert.match(card,/BaixaDocumentos[\s\S]*?documentos=\{anexos\.filter\(/);
	 assert.match(card,/Pago por/);
	 assert.match(card,/Campo label="Data"/);
 assert.match(card,/Comprovante deste pagamento/);
 assert.match(card,/Dar baixa nesta parte agora/);
	 assert.match(card,/percentual: 0,\s*valorCentavos: 0/);
 assert.match(card,/setTipoRateio\("EXTRA"\)/);
});
test('flip de baixa usa cadastro do rateio, destino, matrícula e seleção de pagador',async()=>{
 const [dialog,card]=await Promise.all([
  'src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx',
  'src/components/financeiro-design/FlipCardBaixa.tsx',
 ].map(ler));
	 assert.match(dialog,/contaAeronaveMatricula\?\.matricula_registro\?\.trim\(\)[\s\S]*?contaAeronaveMatricula\?\.aeronaveMatricula\?\.trim\(\)/);
	 assert.match(card,/opcoesRateio\.map/);
	 assert.match(card,/const rotuloDestino = destinoEhColaborador \? "Colaborador" : "Cliente"/);
	 assert.match(card,/label="Aeronave"[\s\S]*?value=\{aeronaveMatricula \|\| "Não informada"\}/);
	 assert.match(card,/tipoPagador: "COTISTA",\s*pagoPorId: cotista\?\.id/);
	 assert.match(card,/pagadoresDisponiveisFiltrados\.map\(\(p\) =>/);
 assert.doesNotMatch(card,/<Campo label="Banco">/);
 assert.match(card,/onClick=\{\(e\) => e\.stopPropagation\(\)\}/);
});
test('baixa de conta usa somente o flip e mantém conciliação, conta e agendamento nele',async()=>{
 const [dialog,card]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/FlipCardBaixa.tsx',
 ].map(ler));
 assert.equal((dialog.match(/<FlipCardBaixa/g)||[]).length,1);
	 assert.doesNotMatch(dialog,/<DialogHeader|<DialogFooter|<fieldset|<AnexosDinamicos|baixa-secao|Conciliação do valor|Dados do \{acao\}/);
	 assert.match(dialog,/exigirContaBancaria/);
	 assert.match(dialog,/onSalvar=\{confirmar\}/);
	 assert.match(card,/Valor efetivo \(R\$\)/);
	 assert.match(card,/Motivo da divergência \(obrigatório\)/);
	 assert.match(card,/exigirDadosBancarios &&[\s\S]*?Campo label="Conta bancária"/);
 assert.match(card,/onAgendarPagamento &&/);
});
test('baixas Share e cotista mantêm os campos monetários responsivos',async()=>{
 const [css,receber,pagar,card]=await Promise.all([
 'src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-share/ModalContaAReceber.tsx','src/components/financeiro-share/ModalContaAPagar.tsx','src/components/financeiro-design/FlipCardBaixa.tsx'].map(ler));
 assert.match(css,/max-width: 46rem/);
 assert.match(css,/\.baixa-moeda\s*\{[\s\S]*?display: flex/);
 assert.match(css,/\.baixa-moeda > input[^{]+\{[\s\S]*?flex: 1 1 0;[\s\S]*?min-width: 0;[\s\S]*?width: 0/);
	 assert.match(css,/@media \(max-width: 640px\)[\s\S]*?\.baixa-campos \{[\s\S]*?grid-template-columns: minmax\(0,\s*1fr\)/);
	 assert.match(receber,/className="baixa-moeda"/);
	 assert.match(card,/Valor total \(R\$\)/);
 assert.match(card,/Valor individual \(R\$\)/);
 assert.doesNotMatch(receber,/baixa-valor-com-prefixo/);
 assert.doesNotMatch(card,/baixa-valor-com-prefixo/);
 assert.match(pagar,/exigirContaBancaria/);
});
test('baixas respeitam origem, tipo de caixa e grupo; edição do gestor não depende do status',async()=>{
 const [arquivo,gestor]=await Promise.all([
  'src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx',
  'src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx',
 ].map(ler));
 assert.match(arquivo,/const pagamentoDiretoAberto = \(item: LancamentoDoBalanco\) => \{[\s\S]*?tipo === "rateio_despesas" && caixa === "CLIENTE" && grupo === "CAIXA CLIENTE"[\s\S]*?tipo === "rateio_hold" && \["HOLD", "HOLDING"\]\.includes\(caixa\)[\s\S]*?item\.baixaDireta === true[\s\S]*?lancamentoEmAberto\(item\)/);
 assert.match(arquivo,/const podeDarBaixa = pagamentoDiretoAberto\(origem\)/);
 assert.match(arquivo,/const podeEditar = permiteEditarLancamentos && !origem\.id\.startsWith\('emprestimo:'\) && pagamentoDiretoAberto\(origem\)/);
 assert.match(gestor,/const podeDarBaixa = \(item: LancamentoEconomico\) =>[\s\S]*?normalizarStatus\(item\.tipo\) === "RATEIO_DESPESAS"[\s\S]*?normalizarStatus\(item\.caixa\) === "CLIENTE"[\s\S]*?grupoCategoria[\s\S]*?"CAIXA CLIENTE"[\s\S]*?Boolean\(item\.baixaDireta\)[\s\S]*?\["EM_ABERTO", "EM ABERTO", "EM_ATRASO", "ABERTO", "PENDENTE"\]/);
 assert.doesNotMatch(gestor,/Baixa pelo caixa Share/);
 assert.doesNotMatch(gestor,/item\.baixaShare/);
 assert.match(gestor,/DropdownMenuItem disabled=\{item\.id\.startsWith\('emprestimo:'\)\} onSelect=\{\(\) => abrirAcao\("editar", item\)\}/);
 const [dialog, api] = await Promise.all(['src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx','src/lib/financeiro-share-api.ts'].map(ler));
 assert.match(dialog,/const podeOferecerShare = false/);
 assert.match(api,/baixaShare: flagFinanceira\(item\.baixaShare \?\? item\.baixa_share\)/);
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
