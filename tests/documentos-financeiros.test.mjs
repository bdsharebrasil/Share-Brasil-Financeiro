import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { anexosFinanceiros, arquivoShareHospedadoPublicamente, chaveAnexoLegadoEmRota, pdfLegadoSharePublico, rotaAnexoLegadoAtual, rotaArquivoAbastecimento, rotaProxyDocumentoPublico, tipificarBlobDocumento } from '../src/lib/documentos-financeiros.ts';

test('reúne relatório, boleto, comprovante e anexos JSON, eliminando duplicatas', () => {
  const anexos = anexosFinanceiros({
    documentoUrl: '/api/financeiro/relatorios-despesa-viagem/rel-1/pdf',
    url_doc: '/api/financeiro/relatorios-despesa-viagem/rel-1/pdf',
    boletoUrl: 'https://anexos.test/boleto.pdf',
    comprovantePagamentoUrl: '/api/financeiro/contas-apagar/cp-1/comprovante/arquivo',
    anexos_json: JSON.stringify([{ nome: 'Hotel', url: 'https://anexos.test/hotel.jpg' }, { nome: 'Cópia', url: 'https://anexos.test/boleto.pdf' }]),
  });
  assert.equal(anexos.length, 4);
  assert.deepEqual(anexos.map(a => a.nome), ['Documento principal', 'Boleto', 'Comprovante de pagamento', 'Hotel']);
});

test('JSON inválido e protocolos impróprios não impedem a expansão', () => {
  assert.deepEqual(anexosFinanceiros({ anexos_json: '{', url_doc: 'javascript:alert(1)' }), []);
});

test('normaliza URLs documentais de abastecimento para a lista financeira', () => {
  const anexos = anexosFinanceiros({
    numero_nf: 'NF-123',
    nota_url: '/api/financeiro/abastecimentos/nota/123',
    numero_comanda: 'CMD-456',
    comanda_url: 'https://files.test/comanda.pdf',
    boleto_url: 'https://files.test/boleto.pdf',
  });

  assert.deepEqual(anexos.map(({ nome, numero }) => [nome, numero]), [
    ['Nota fiscal', 'NF-123'],
    ['Comanda', 'CMD-456'],
    ['Boleto', null],
  ]);
});

test('aceita chaves R2 conhecidas e restringe comprovantes a rotas financeiras suportadas', () => {
  const chaveDespesa = 'financeiro/reembolsos/conta-1/comprovante/550e8400-e29b-41d4-a716-446655440000.pdf';
  const chaveRecebimento = 'financeiro/contas-areceber/conta-2/comprovante/550e8400-e29b-41d4-a716-446655440001.png';
  const chaveNotaLegada = 'nota_fiscal_saida/2f095eb9-08ef-4530-b3a2-9b1fdf0127c5/a6ed7104-7583-48e5-96ec-972cdfb8c504-anexo';
  assert.deepEqual(rotaProxyDocumentoPublico(chaveDespesa), { key: chaveDespesa });
  assert.deepEqual(rotaProxyDocumentoPublico(`https://arquivos.test/${chaveRecebimento}`), { key: chaveRecebimento });
  assert.deepEqual(rotaProxyDocumentoPublico(`https://share-brasil.com/${chaveNotaLegada}`), { key: chaveNotaLegada });
  const chaveEnvio = 'nf-boletos-clients/51ddd4ec-b0d1-4416-89da-021d376740e3/1793995506904-8b5fbb10_1_-DEMONS_606917-7-TAR_DECEA_OUT.jpg';
  assert.deepEqual(rotaProxyDocumentoPublico(`https://share-brasil.com/${chaveEnvio}`), { key: chaveEnvio });
  assert.equal(rotaProxyDocumentoPublico('financeiro/contas-apagar/conta-1/comprovante/documento.pdf'), null);
  assert.equal(rotaProxyDocumentoPublico('/api/financeiro/contas-apagar/conta-1/comprovante/arquivo'), null);
  assert.equal(anexosFinanceiros({ anexos_json: JSON.stringify([{ nome: 'Comprovante', url: chaveDespesa }]) }).length, 1);
});

test('exibe anexos públicos Share sem fetch cross-origin e encaminha chaves legadas pela rota atual', () => {
  const url = 'https://share-brasil.com/nf-boletos-clients/51ddd4ec-b0d1-4416-89da-021d376740e3/1793995506904-8b5fbb10_1_-DEMONS_606917-7-TAR_DECEA_OUT.jpg';
  assert.deepEqual(arquivoShareHospedadoPublicamente(url), { url, tipo: 'image/jpeg' });
  assert.equal(arquivoShareHospedadoPublicamente('https://evil.test/nf-boletos-clients/user/file.jpg'), null);
  assert.deepEqual(
    rotaAnexoLegadoAtual('nota_fiscal_saida/e74f41a9-ea26-492f-9e21-c11f1e46425b/5d10ac1e-1c6c-44de-b7d1-6d699b6f34e1-anexo'),
    { id: '5d10ac1e-1c6c-44de-b7d1-6d699b6f34e1', key: 'nota_fiscal_saida/e74f41a9-ea26-492f-9e21-c11f1e46425b/5d10ac1e-1c6c-44de-b7d1-6d699b6f34e1-anexo' },
  );
});

test('resolve chaves de comanda e nota de abastecimento para a rota autenticada de download', () => {
  const abastecimentoId = '107f8b56-cbc9-4919-a0c6-de48a3a06e20';
  const pastaId = 'f76f8c7d-56b1-45cd-9d84-3a133dfbd588';
  assert.deepEqual(
    rotaArquivoAbastecimento(`abastecimentos/${abastecimentoId}/${pastaId}/1798407956516-33d3bd13-1_-_COMANDA_30066_-_COMB_SIAQ_01.09_-_PT-OPC_-_EST_NCIA_BAHIA.jpeg`),
    { id: abastecimentoId, tipo: 'comanda' },
  );
  assert.deepEqual(
    rotaArquivoAbastecimento(`/abastecimentos/${abastecimentoId}/${pastaId}/1798407965396-af9ce9dc-1.1_-_NFSE_31012_-_COMB_SIAQ_01.09_-_PT-OPC_-_EST_NCIA_BAHIA.pdf`),
    { id: abastecimentoId, tipo: 'nota' },
  );
  assert.equal(rotaArquivoAbastecimento(`abastecimentos/${abastecimentoId}/${pastaId}/arquivo.pdf`), null);
  assert.equal(rotaArquivoAbastecimento(`abastecimentos/invalido/${pastaId}/COMANDA.pdf`), null);
});

test('recupera a chave R2 de URLs legadas aninhadas sem aceitar outros caminhos', () => {
  const chave = 'nota_fiscal_saida/e74f41a9-ea26-492f-9e21-c11f1e46425b/5d10ac1e-1c6c-44de-b7d1-6d699b6f34e1-anexo';
  const rota = '/api/financeiro/notas-saida/anexos/legacy/arquivo';
  assert.equal(chaveAnexoLegadoEmRota(`${rota}?key=${chave}`), chave);
  assert.equal(chaveAnexoLegadoEmRota(`${rota}?key=api/financeiro/notas-saida/anexos/legacy/arquivo?key=${chave}`), chave);
  assert.equal(chaveAnexoLegadoEmRota(`${rota}?key=api/financeiro/notas-saida/anexos/legacy/arquivo?key=https://evil.test/file`), null);
  assert.equal(chaveAnexoLegadoEmRota(`/api/financeiro/contas-apagar/conta-1/comprovante/arquivo?key=${chave}`), null);
});

test('prévia do financeiro evita fetch para imagens públicas e não usa mais a rota legacy indisponível', async () => {
  const [unificado, api] = await Promise.all([
    readFile(new URL('../src/components/financeiro-share/LancamentosUnificados.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/lib/financeiro-share-api.ts', import.meta.url), 'utf8'),
  ]);
  assert.match(unificado, /const arquivoPublico = arquivoShareHospedadoPublicamente\(anexo\.href\);[\s\S]*?if \(arquivoPublico\) \{[\s\S]*?return \(\) => controller\.abort\(\);[\s\S]*?carregarDocumentoFinanceiro\(anexo\.href/);
  assert.match(api, /rotaAnexoLegadoAtual\(chavePublica\)/);
  assert.match(api, /envios-pagamento\/anexos\/arquivo/);
  assert.match(api, /rotaArquivoAbastecimento\(valor\)/);
  assert.match(api, /api\/interno\/abastecimentos\/\$\{encodeURIComponent\(anexoAbastecimento\.id\)\}\/arquivo\/\$\{anexoAbastecimento\.tipo\}/);
  assert.doesNotMatch(api, /notas-saida\/anexos\/legacy\/arquivo/);
});

test('reconhece somente PDFs legados públicos na raiz do domínio Share Brasil', () => {
  assert.equal(pdfLegadoSharePublico('https://share-brasil.com/nf-MDL-CARVALIMA.pdf'), 'https://share-brasil.com/nf-MDL-CARVALIMA.pdf');
  assert.equal(pdfLegadoSharePublico('https://www.share-brasil.com/nf-MDL-CARVALIMA.PDF'), 'https://www.share-brasil.com/nf-MDL-CARVALIMA.PDF');
  assert.equal(pdfLegadoSharePublico('https://share-brasil.com/api/documento.pdf'), null);
  assert.equal(pdfLegadoSharePublico('https://arquivos.test/nf-MDL-CARVALIMA.pdf'), null);
});

test('visualização e download de nota usam o carregador autenticado de documentos financeiros', async () => {
  const componente = await readFile(new URL('../src/components/financeiro-share/NFSaidaTab.tsx', import.meta.url), 'utf8');
  assert.equal((componente.match(/carregarDocumentoFinanceiro\(url/g) ?? []).length, 2);
  assert.doesNotMatch(componente, /fetch\(alvo|fetch\(resolveArquivoUrl/);
});

test('identifica PDF servido como binário e rejeita HTML mesmo com extensão ou tipo PDF', async () => {
  const pdf = await tipificarBlobDocumento(new Blob(['%PDF-1.7 exemplo'], { type: 'application/octet-stream' }));
  assert.equal(pdf.type, 'application/pdf');
  for (const tipo of ['text/html', 'application/pdf']) {
    await assert.rejects(tipificarBlobDocumento(new Blob(['<!DOCTYPE html><html>Dashboard</html>'], { type: tipo }), 'https://site.test/relatorio.pdf'), /não retornou um PDF/);
  }
});

test('identifica imagens aceitas pelo formulário, incluindo APNG, BMP, ICO e SVG', async () => {
  const casos = [
    [new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg', 'image/jpeg'],
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'image/apng', 'image/apng'],
    [new Uint8Array([0x42, 0x4d, 0, 0]), 'image/bmp', 'image/bmp'],
    [new Uint8Array([0, 0, 1, 0]), 'image/x-icon', 'image/x-icon'],
    [new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/svg+xml', 'image/svg+xml'],
  ];
  for (const [conteudo, declarado, esperado] of casos) {
    const blob = await tipificarBlobDocumento(new Blob([conteudo], { type: declarado }));
    assert.equal(blob.type, esperado);
  }
});

test('visualizador do cotista usa fetch autenticado ou a navegação direta restrita para PDF legado', async () => {
  const componente = await readFile(new URL('../src/components/FinanceiroCotista/LancamentosDespesaCotista.tsx', import.meta.url), 'utf8');
  assert.match(componente, /carregarDocumentoFinanceiro\(origem, controller\.signal\)/);
  assert.match(componente, /URL\.createObjectURL\(blob\)/);
  assert.match(componente, /URL\.revokeObjectURL\(objectUrl\)/);
  assert.match(componente, /controller\.abort\(\)/);
  assert.match(componente, /pdfLegadoSharePublico\(documentoAberto\.url\)/);
  assert.match(componente, /tipo: "application\/pdf", direto: true/);
  assert.match(componente, /<iframe[^>]*src=\{arquivoAtual\.url\}/);
  assert.doesNotMatch(componente, /(?:src|href)=\{documentoAberto\.url\}/);
  assert.match(componente, /Tentar novamente/);
});
