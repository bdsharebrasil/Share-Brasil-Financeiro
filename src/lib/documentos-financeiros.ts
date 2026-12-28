export type AnexoFinanceiro = { nome: string; url: string; numero?: string | null };

export function arquivoShareHospedadoPublicamente(valor: string): { url: string; tipo: string } | null {
  try {
    const url = new URL(valor);
    const hostShare = url.hostname === 'share-brasil.com' || url.hostname.endsWith('.share-brasil.com');
    if (url.protocol !== 'https:' || !hostShare || !url.pathname.startsWith('/nf-boletos-clients/')) return null;

    const caminho = url.pathname.toLowerCase();
    const tipo = caminho.endsWith('.pdf') ? 'application/pdf'
      : caminho.endsWith('.png') ? 'image/png'
      : caminho.endsWith('.jpg') || caminho.endsWith('.jpeg') ? 'image/jpeg'
      : caminho.endsWith('.webp') ? 'image/webp'
      : '';
    return tipo ? { url: url.href, tipo } : null;
  } catch {
    return null;
  }
}

export function pdfLegadoSharePublico(valor: string): string | null {
  try {
    const url = new URL(valor);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      !/^(?:www\.)?share-brasil\.com$/i.test(url.hostname) ||
      !/^\/nf-[^/]+\.pdf$/i.test(url.pathname)
    ) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function rotaProxyDocumentoPublico(valor: string): { key: string } | null {
  try {
    const url = new URL(valor, 'https://documentos.share-brasil.invalid');
    if (url.pathname.startsWith('/api/')) return null;
    const pathname = decodeURIComponent(url.pathname);
    const marcadores = ['/share/', '/financeiro/', '/nota_fiscal_saida/', '/recibo_saida/', '/lancamento/', '/nf-boletos-clients/'];
    const inicio = marcadores.map((marcador) => pathname.indexOf(marcador)).filter((indice) => indice >= 0).sort((a, b) => a - b)[0];
    if (inicio === undefined) return null;
    const key = pathname.slice(inicio + 1);
    const chaveShare = /^(?:share\/)?(?:lancamento|recibo_saida|nota_fiscal_saida)\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/i.test(key);
    const chaveComprovante = /^financeiro\/(?:reembolsos|contas-areceber)\/[^/]+\/comprovante\/[a-f0-9-]+\.(?:pdf|jpg|png|webp)$/i.test(key);
    const chaveAnexoEnvio = /^(?:share\/)?nf-boletos-clients\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/i.test(key);
    return chaveShare || chaveComprovante || chaveAnexoEnvio ? { key } : null;
  } catch {
    return null;
  }
}

export function rotaAnexoLegadoAtual(key: string): { id: string; key: string } | null {
  const match = /^(?:share\/)?(?:lancamento|recibo_saida|nota_fiscal_saida)\/([A-Za-z0-9_-]+)\/([A-Za-z0-9._-]+)$/i.exec(key);
  if (!match) return null;
  const idArquivo = /^([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})(?:-|$)/i.exec(match[2])?.[1];
  return { id: idArquivo || match[1], key };
}

export function rotaArquivoAbastecimento(valor: string): { id: string; tipo: 'comanda' | 'nota' | 'boleto' } | null {
  const origem = valor.trim();
  let caminho = origem;
  if (/^https?:\/\//i.test(origem)) {
    try {
      const url = new URL(origem);
      if (url.protocol !== 'https:' || !(url.hostname === 'share-brasil.com' || url.hostname.endsWith('.share-brasil.com'))) return null;
      caminho = url.pathname;
    } catch {
      return null;
    }
  }

  const partes = caminho.split(/[?#]/, 1)[0].replace(/^\/+/, '').split('/');
  if (partes.length !== 4 || partes[0] !== 'abastecimentos') return null;
  let [id, pasta, nome] = partes.slice(1);
  try {
    id = decodeURIComponent(id);
    pasta = decodeURIComponent(pasta);
    nome = decodeURIComponent(nome);
  } catch {
    return null;
  }
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  if (!uuid.test(id) || !uuid.test(pasta) || nome.includes('/')) return null;

  const nomeNormalizado = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tipo = /(^|[^a-z0-9])comanda([^a-z0-9]|$)/.test(nomeNormalizado)
    ? 'comanda'
    : /(^|[^a-z0-9])(?:nfse|nfe|nota|nf)([^a-z0-9]|$)/.test(nomeNormalizado)
      ? 'nota'
      : /(^|[^a-z0-9])boleto([^a-z0-9]|$)/.test(nomeNormalizado)
        ? 'boleto'
        : null;
  return tipo ? { id, tipo } : null;
}

export function chaveAnexoLegadoEmRota(valor: string): string | null {
  const chaveValida = /^(?:share\/)?(?:lancamento|recibo_saida|nota_fiscal_saida)\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/i;
  try {
    const url = new URL(valor, 'https://documentos.share-brasil.invalid');
    if (!/^\/api\/financeiro\/notas-saida\/anexos\/legacy\/arquivo$/i.test(url.pathname)) return null;

    const chave = url.searchParams.get('key')?.replace(/^\/+/, '') ?? '';
    if (chaveValida.test(chave)) return chave;

    const rotaAninhada = new URL(`/${chave}`, url.origin);
    if (!/^\/api\/financeiro\/notas-saida\/anexos\/legacy\/arquivo$/i.test(rotaAninhada.pathname)) return null;
    const chaveAninhada = rotaAninhada.searchParams.get('key')?.replace(/^\/+/, '') ?? '';
    return chaveValida.test(chaveAninhada) ? chaveAninhada : null;
  } catch {
    return null;
  }
}

export const TIPOS_IMAGEM_ANEXO_VISUALIZAVEIS = [
  'image/jpeg', 'image/png', 'image/apng', 'image/gif', 'image/webp',
  'image/avif', 'image/bmp', 'image/svg+xml', 'image/x-icon',
] as const;

export function tipoAnexoLancamentoPermitido(arquivo: Pick<File, 'type'>) {
  const tipo = arquivo.type.toLowerCase().split(';')[0].trim();
  return tipo === 'application/pdf' || TIPOS_IMAGEM_ANEXO_VISUALIZAVEIS.includes(tipo as typeof TIPOS_IMAGEM_ANEXO_VISUALIZAVEIS[number]);
}

const CAMPOS: Array<[string, string, string?]> = [
  ['url_demonstrativo', 'Demonstrativo', 'numero_demonstrativo'], ['url_nf', 'Nota fiscal', 'numero_nf'],
  ['nota_url', 'Nota fiscal', 'numero_nf'], ['comanda_url', 'Comanda', 'numero_comanda'],
  ['boleto_url', 'Boleto', 'numero_boleto'],
  ['url_recibo', 'Recibo', 'numero_recibo'], ['url_boleto', 'Boleto', 'numero_boleto'],
  ['relatorio_pdf_url', 'Relatório de despesas de viagem'], ['documentoUrl', 'Documento principal'],
  ['url_doc', 'Documento', 'numero_doc'], ['boletoUrl', 'Boleto'], ['nfUrl', 'Nota fiscal'],
  ['comprovante_url', 'Comprovante'], ['comprovantePagamentoUrl', 'Comprovante de pagamento'],
  ['comprovanteRecebimentoUrl', 'Comprovante de recebimento'],
];

export function anexosFinanceiros(campos: object): AnexoFinanceiro[] {
  const raw = campos as Record<string, unknown>;
  let extras = raw.anexos ?? raw.anexos_json;
  if (typeof extras === 'string') { try { extras = JSON.parse(extras); } catch { extras = []; } }
  const candidatos = [
    ...CAMPOS.map(([campo, nome, numero]) => ({ nome, url: raw[campo], numero: numero ? raw[numero] : null })),
    ...(Array.isArray(extras) ? extras : []),
  ];
  const vistas = new Set<string>();
  return candidatos.flatMap(anexo => {
    if (!anexo || typeof anexo.url !== 'string' || !anexo.url.trim()) return [];
    const url = anexo.url.trim();
    if (vistas.has(url) || (!/^(https?:\/\/|\/api\/)/i.test(url) && !rotaProxyDocumentoPublico(url))) return [];
    vistas.add(url);
    return [{ nome: String(anexo.nome || 'Anexo'), url, numero: anexo.numero == null ? null : String(anexo.numero) }];
  });
}

/** Não confia na extensão: uma página HTML retornada pelo SPA não é um PDF. */
export async function tipificarBlobDocumento(blob: Blob, _urlOrigem = ''): Promise<Blob> {
  const declarado = blob.type.split(';')[0].trim().toLowerCase();
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const ascii = (inicio: number, fim: number) => String.fromCharCode(...b.slice(inicio, fim));
  let tipo = '';
  if (ascii(0, 5) === '%PDF-') tipo = 'application/pdf';
  else if (b[0] === 0xff && b[1] === 0xd8) tipo = 'image/jpeg';
  else if (ascii(1, 4) === 'PNG') tipo = declarado === 'image/apng' ? 'image/apng' : 'image/png';
  else if (ascii(0, 3) === 'GIF') tipo = 'image/gif';
  else if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') tipo = 'image/webp';
  else if (ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) tipo = 'image/avif';
  else if (ascii(0, 2) === 'BM') tipo = 'image/bmp';
  else if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) tipo = 'image/x-icon';
  else if (declarado === 'image/svg+xml') {
    const textoSvg = (await blob.slice(0, 1024).text()).replace(/^\uFEFF/, '').trimStart();
    if (/^<svg(?:\s|>)/i.test(textoSvg) || /^<\?xml[\s\S]*?<svg(?:\s|>)/i.test(textoSvg)) tipo = 'image/svg+xml';
  }
  if (!tipo) throw new Error('O endereço não retornou um PDF ou imagem válido. Verifique o anexo vinculado.');
  return tipo === declarado ? blob : new Blob([blob], { type: tipo });
}
