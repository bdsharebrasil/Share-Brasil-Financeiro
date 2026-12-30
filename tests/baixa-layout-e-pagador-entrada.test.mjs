import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const ler=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('cartão de baixa usa duas etapas no padrão do multi-step-form e mantém o diálogo rolável em telas menores',async()=>{
	 const [css,cartao]=await Promise.all(['src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-design/BaixaStepperCard.tsx'].map(ler));
	 assert.match(css,/overflow-y: auto/);
	 assert.match(css,/max-height: min\(94dvh, 62rem\)/);
	 assert.match(cartao,/aria-current=\{ativo \? "step" : undefined\}/);
	 assert.doesNotMatch(cartao,/<Stepper/);
	 assert.match(cartao,/title: entradaCaixaShare \? "Recebimento" : "Despesa"/);
	 assert.match(cartao,/\{ id: 2, title: "Pagamento"/);
	 assert.doesNotMatch(cartao,/title: "Rateio"/);
	 assert.match(cartao,/\(etapa === 1 \|\| cardDividido\) &&/);
	 assert.match(cartao,/\(etapa === 2 \|\| cardDividido\) &&/);
	 assert.doesNotMatch(cartao,/etapa === 3/);
	 assert.doesNotMatch(cartao,/rotateY|versoRef|frenteRef/);
});
test('baixa do cotista renderiza somente o stepper e persiste os dados no próprio envio',async()=>{
 const [dialog,card]=await Promise.all(['src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx','src/components/financeiro-design/BaixaStepperCard.tsx'].map(ler));
 assert.equal((dialog.match(/<BaixaStepperCard/g)||[]).length,1);
 assert.doesNotMatch(dialog,/<DialogHeader|<DialogFooter|<BaixaDocumentos|baixa-secao|baixa-tipo-rateio|Reembolso do cliente à Share/);
 assert.match(dialog,/onSalvar=\{salvarBaixa\}/);
	 assert.match(dialog,/editarLancamento\(lancamentoId,\s*\{/);
	 assert.match(dialog,/salvarAnexosCotista\(lancamentoId,/);
	 assert.match(dialog,/confirmarBaixasCotistas\(lancamentoId,\s*pagamentosDiretos,\s*tabela\)/);
	 assert.match(dialog,/id: `novo-\$\{cotista\.id\}`/);
	 assert.match(dialog,/permitirRemoverCotistaRateio=\{contexto\.natureza === "PAGAMENTO_DIRETO"\}/);
		 assert.match(dialog,/percentual: Number\(rateio\.percentual\)/);
		 assert.doesNotMatch(card,/percentuaisAposEdicao\(atuais, id, pct\)/);
		 assert.match(card,/Dividir igualmente/);
		 assert.match(card,/dividirRateioIgualmente/);
		 assert.match(card,/ativarPagamentoUnico/);
		 assert.match(card,/percentuaisAposRemocao/);
		 assert.match(card,/label="Aeronave"[\s\S]*?value=\{aeronaveMatricula \|\| "Não informada"\}/);
	 assert.match(card,/BaixaDocumentos[\s\S]*?documentos=\{anexos\.filter\(/);
	 assert.match(card,/Pago por/);
	 assert.match(card,/Campo label="Data do pagamento"/);
	 assert.match(card,/Comprovante do cotista pagante/);
	 assert.match(card,/linhasBaixaAgora/);
		 assert.match(card,/percentual: 0,\s*valorCentavos: 0/);
	 assert.match(card,/setTipoRateio\("VOO_EMPRESTIMO"\)/);
	});
test('stepper de baixa usa cadastro do rateio, destino, matrícula e seleção de pagador',async()=>{
 const [dialog,card]=await Promise.all([
  'src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
 ].map(ler));
	 assert.match(dialog,/contaAeronaveMatricula\?\.matricula_registro\?\.trim\(\)[\s\S]*?contaAeronaveMatricula\?\.aeronaveMatricula\?\.trim\(\)/);
	 assert.match(card,/opcoesRateio\.map/);
	 assert.match(card,/const rotuloDestino = destinoEhColaborador \? "Colaborador" : "Cliente"/);
	 assert.match(card,/label="Aeronave"[\s\S]*?value=\{aeronaveMatricula \|\| "Não informada"\}/);
	 assert.match(card,/tipoPagador: "COTISTA" as const,[\s\S]*?pagoPorId: cotista\?\.id/);
	 assert.match(dialog,/id: "SHARE", nome: "Share Brasil", tipo: "SHARE"/);
	 assert.match(card,/pagadoresDisponiveisFiltrados\.map\(\([\w$]+\) =>/);
 assert.doesNotMatch(card,/<Campo label="Banco">/);
	 assert.match(card,/onClick=\{\(event\) => \{\s*event\.stopPropagation\(\);/);
});
test('baixa de conta usa somente o stepper e mantém conciliação, conta e agendamento nele',async()=>{
 const [dialog,card]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
 ].map(ler));
 assert.equal((dialog.match(/<BaixaStepperCard/g)||[]).length,1);
	 assert.doesNotMatch(dialog,/<DialogHeader|<DialogFooter|<fieldset|<AnexosDinamicos|baixa-secao|Conciliação do valor|Dados do \{acao\}/);
	 assert.match(dialog,/exigirContaBancaria/);
	 assert.match(dialog,/onSalvar=\{confirmar\}/);
	 assert.match(card,/Campo label="Valor"[\s\S]*?moeda\(valorEfetivoBaixaCentavos\)/);
	 assert.match(card,/diferencaCentavos !== 0 && !motivoDivergencia\.trim\(\)/);
	 assert.match(card,/motivoDivergenciaBaixa:/);
	 assert.match(card,/(exigirDadosBancarios \|\| entradaCaixaShare)[\s\S]*?entradaCaixaShare \? "Banco de recebimento da Share Brasil" : "Conta bancária"/);
 assert.match(card,/onAgendarPagamento &&/);
});
test('agendamento de pagamento só aparece quando o fluxo fornece um callback',async()=>{
	 const dialog=await ler('src/components/financeiro-share/ModalContaAPagar.tsx');
	 assert.match(dialog,/onAgendarPagamento=\{!ehEntrada && onAgendarPagamento \? agendarPagamento : undefined\}/);
});
test('baixas Share e cotista mantêm os campos monetários responsivos',async()=>{
 const [css,receber,pagar,card]=await Promise.all([
 'src/components/financeiro-design/baixa-dialog.css','src/components/financeiro-share/ModalContaAReceber.tsx','src/components/financeiro-share/ModalContaAPagar.tsx','src/components/financeiro-design/BaixaStepperCard.tsx'].map(ler));
 assert.match(css,/max-width: 46rem/);
 assert.match(css,/\.baixa-moeda\s*\{[\s\S]*?display: flex/);
 assert.match(css,/\.baixa-moeda > input[^{]+\{[\s\S]*?flex: 1 1 0;[\s\S]*?min-width: 0;[\s\S]*?width: 0/);
	 assert.match(css,/@media \(max-width: 640px\)[\s\S]*?\.baixa-campos \{[\s\S]*?grid-template-columns: minmax\(0,\s*1fr\)/);
	 assert.match(receber,/className="baixa-moeda"/);
	 assert.match(card,/Valor total \(R\$\)/);
	 assert.match(card,/exigirCotistaCadastrado \? "Valor rateado \(R\$\)" : "Valor individual \(R\$\)"/);
	 assert.match(card,/Campo label="Valor pago \(R\$\)"/);
	 assert.match(card,/bruto\.valor_pago_real_centavos/);
		 assert.match(card,/observacoes: exigirCotistaCadastrado \? undefined/);
		 assert.doesNotMatch(card,/Registrado por|registradoPor|registradosPor/);
		 assert.doesNotMatch(pagar,/Registrado por|registradoPor|registradosPor|registrado_por/);
		 assert.doesNotMatch(card,/onClick=\{aoClicarCard\}/);
	 assert.match(pagar,/valorPagoRealCentavos/);
	 assert.match(pagar,/!\s*ehEntrada\s*\?\s*\[\{\s*id:\s*"SHARE"/);
 assert.doesNotMatch(receber,/baixa-valor-com-prefixo/);
 assert.doesNotMatch(card,/baixa-valor-com-prefixo/);
 assert.match(pagar,/exigirContaBancaria/);
});
test('entrada de reembolso no caixa Share destaca o cartão no stepper',async()=>{
 const [modal,card,receber]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
  'src/components/financeiro-share/ModalContaAReceber.tsx',
 ].map(ler));
 assert.match(modal,/const ehEntradaReembolso = ehEntrada && \([\s\S]*?entradaReembolsoShare[\s\S]*?ehEntradaReembolsoShareRegra\(itemBaixa\)/);
 assert.match(modal,/destaqueReembolso=\{ehEntradaReembolso\}/);
 assert.match(modal,/buscarCotistasAeronave\(conta\.aeronaveId\)/);
 assert.match(modal,/cotistasDisponiveis=\{ehEntradaReembolso \? cotistasDisponiveis : \[\]\}/);
 assert.match(modal,/ehEntradaReembolso \? "Entrada de reembolso Share" : "Entrada Caixa Share"/);
 assert.match(receber,/entradaReembolsoShare \? "Entrada de reembolso Share" : "Entrada"/);
 assert.match(card,/destaqueReembolso\s*\?\s*"#4ade80"/);
 assert.match(card,/multiple/);
 assert.match(card,/Adicionar arquivos/);
	 assert.match(card,/aria-current=\{ativo \? "step" : undefined\}/);
	 assert.match(card,/aria-label=\{entradaCaixaShare \? "Cartão de recebimento do Caixa Share" : "Cartão de baixa de pagamento"\}/);
});
test('Registrado por não é coletado no modal nem apresentado no cartão',async()=>{
 const [modal,card,api]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
  'src/lib/financeiro-share-api.ts',
 ].map(ler));
 assert.doesNotMatch(modal,/registradoPor|registradosPor|registrado_por|Registrado por/);
 assert.doesNotMatch(card,/registradoPor|registradosPor|registrado_por|Registrado por/);
 const serializador = api.split('export function darBaixaFinanceiroShare(')[1].split('\n}')[0];
 assert.doesNotMatch(serializador,/registradoPor|registrado_por/);
});
test('entrada sem reembolso usa rótulos de recebimento e mostra o progresso',async()=>{
 const [modal,card,receber]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
  'src/components/financeiro-share/ModalContaAReceber.tsx',
 ].map(ler));
 assert.match(modal,/entradaCaixaShare=\{ehEntrada\}/);
 assert.match(modal,/Entrada Caixa Share/);
	 assert.match(card,/title: entradaCaixaShare \? "Recebimento" : "Despesa"/);
 assert.match(card,/\{ id: 2, title: "Pagamento"/);
 assert.match(receber,/aria-label="Progresso do recebimento"/);
 assert.match(receber,/aria-valuenow=\{Number\(percentualRecebido\.toFixed\(1\)\)\}/);
});
test('entrada Share com cotista obrigatório integra as props do modal ao pagador global e ao cotista D1',async()=>{
 const [modal,card]=await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
 ].map(ler));
 assert.match(modal,/entradaCaixaShare=\{ehEntrada\}/);
 assert.match(modal,/exigirCotistaCadastrado=\{ehEntradaReembolso\}/);
 assert.match(modal,/pagamentoPorRateio=\{ehEntradaReembolso\}/);
 assert.match(modal,/cotistasDisponiveis=\{ehEntradaReembolso \? cotistasDisponiveis : \[\]\}/);
 assert.match(card,/const pagadorUnicoNaEntrada = entradaCaixaShare && exigirCotistaCadastrado && !pagamentoPorRateio/);
 assert.match(card,/const cotistaInicialId = exigirCotistaCadastrado \? conta\.cotistaId \|\| null : null/);
 assert.match(card,/const pagadorConta = pagadorUnicoNaEntrada && r\.saldoPendente !== false && conta\.cotistaId/);
 assert.match(card,/pagoPorId: cotistaInicialId/);
 assert.match(card,/const comprovantePorLinha = !pagadorUnicoNaEntrada/);
 assert.match(card,/pagamentoPorRateio && participaDaBaixa\(r\)/);
});
test('telas de baixa usam o classificador central e permitem reembolsos no financeiro cotista',async()=>{
 const [arquivo,gestor,unificado,regra]=await Promise.all([
  'src/components/FinanceiroCotista/FechamentoBalancoReferencia.tsx',
  'src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx',
  'src/components/financeiro-share/LancamentosUnificados.tsx',
  'src/lib/regras-baixa.ts',
 ].map(ler));
 assert.match(arquivo,/podeDarBaixaRegra\(item, "FINANCEIRO_COTISTA"\)/);
 assert.match(arquivo,/const podeEditar = podeEditarLancamento\(origem\)/);
 assert.match(gestor,/podeDarBaixaRegra\(item, "FINANCEIRO_COTISTA"\)/);
 assert.match(unificado,/podeDarBaixaRegra\(itemBaixaDaLinha\(linha\), "CAIXA_SHARE"\)/);
 assert.match(regra,/natureza === "RECEBIMENTO_SHARE"[\s\S]*?ehReembolso\(item\)/);
 assert.match(regra,/natureza === "DESPESA_SHARE"/);
 assert.match(regra,/temContaAReceber/);
 assert.match(regra,/contexto === "FINANCEIRO_COTISTA"\) return variante === "PAGAMENTO_DIRETO_COTISTA"/);
 const [modal, card] = await Promise.all([
  'src/components/financeiro-share/ModalContaAPagar.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
 ].map(ler));
 assert.match(modal,/fluxo: ehEntrada \? "ENTRADA" : "SAIDA"/);
 assert.match(modal,/ehEntradaReembolso \? "Entrada de reembolso Share" : "Entrada Caixa Share"/);
 assert.match(unificado,/entradaReembolsoShare=\{ehEntradaReembolsoShare\(contaBaixa\)\}/);
 assert.match(card,/rotuloBaixa \?\?/);
 assert.match(gestor,/Baixa pelo caixa Share|baixaShare|reembolsavel/);
 assert.match(gestor,/DropdownMenuItem disabled=\{item\.id\.startsWith\('emprestimo:'\)\} onSelect=\{\(\) => abrirAcao\("editar", item\)\}/);
 const [dialog, api] = await Promise.all(['src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx','src/lib/financeiro-share-api.ts'].map(ler));
 assert.doesNotMatch(dialog,/podeOferecerShare/);
 assert.match(api,/baixaShare: flagFinanceira\(item\.baixaShare \?\? item\.baixa_share\)/);
});
test('pagamento único permite um cotista pagar 100% da despesa rateada em uma vez',async()=>{
 const [dialog,card]=await Promise.all([
  'src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx',
  'src/components/financeiro-design/BaixaStepperCard.tsx',
 ].map(ler));
	 assert.match(card,/pagamentoUnicoAtivo/);
 assert.match(card,/alterarPagadorUnico/);
 assert.match(card,/pagamentoUnico: pagamentoPorRateio \? pagamentoUnicoAtivo : undefined/);
 assert.match(dialog,/dados\.pagamentoUnico/);
 assert.match(dialog,/linhasEfetivas/);
 assert.match(dialog,/pagamentoUnico && pagadorUnicoId && pagamentosDiretos\.length > 1/);
 assert.match(dialog,/atual\.valor_centavos \+= pagamento\.valor_centavos/);
 assert.match(dialog,/atual\.rateios = \[\.\.\.atual\.rateios, \.\.\.pagamento\.rateios\]/);
});
test('baixa reaproveita a programação do envio sem bloquear ajustes',async()=>{
 const [dialog,api,envio]=await Promise.all([
  'src/components/FinanceiroCotista/DarBaixaCotistaDialog.tsx',
  'src/lib/baixa-conciliada-api.ts',
  'src/pages/EnviarPagamento.tsx',
 ].map(ler));
 assert.match(api,/programacao_pagamento\?: ProgramacaoPagamentoBaixa \| null/);
 assert.match(dialog,/contexto\.programacao_pagamento/);
 assert.match(dialog,/pagadorProgramadoId/);
 assert.match(dialog,/deveAplicarProgramacao/);
 assert.match(dialog,/\(deveAplicarProgramacao \? pagadorProgramadoId : null\)/);
 assert.match(envio,/cotistaPagadorProgramadoCliente/);
 assert.match(envio,/cotista_pagador_id:/);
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
