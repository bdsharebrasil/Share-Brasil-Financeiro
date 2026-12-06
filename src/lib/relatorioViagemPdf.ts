import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import { anexosComDespesa } from "@/lib/relatorio-viagem-anexos";

/* ============================================================================
- TIPOS
- ========================================================================== */

export type DespesaPdf = {
  data?: string | null;
  categoria?: string | null;
  descricao?: string | null;
  valor?: number | string | null;
  pago_por?: string | null;
};

export type AnexoPdf = {
  nome_arquivo: string;
  tipo_arquivo?: string | null;
  indice_despesa?: number | string | null;
  arquivo: Blob;
};

export type RelatorioPdf = {
  numero_relatorio?: string | null;
  numero_voo?: string | null;
  cliente_nome?: string | null;
  aeronave_matricula?: string | null;
  rota?: string | null;
  data_inicio?: string | null;
  data_fim?: string | null;
  nome_tripulante?: string | null;
  nome_tripulante_2?: string | null;
  observacoes?: string | null;
  despesas?: DespesaPdf[] | null;
  total_valor?: number | string | null;
  anexos?: AnexoPdf[] | null;
};

/**
- Despesa já ordenada, com:
- - indiceOriginal: posição no array recebido (é a que `indice_despesa` do anexo referencia)
- - numero: posição exibida na tabela (1, 2, 3...), usada também nos comprovantes
 */
type ItemDespesa = {
  despesa: DespesaPdf;
  indiceOriginal: number;
  numero: number;
};

type CaixaDestino = {
  x: number;
  y: number;
  largura: number;
  altura: number;
};

/* ============================================================================
- CONSTANTES
- ========================================================================== */

const LARGURA_CANVAS_COMPROVANTE = 794;
const ALTURA_CANVAS_COMPROVANTE = 1123;

/**
- Densidade de pixels dos comprovantes.
- 2 => ~192 DPI no A4, suficiente para leitura e impressão e reduz o tamanho final.
 */
const ESCALA_COMPROVANTE = 2;

/** Escala do html2canvas para a página principal do relatório. */
const ESCALA_RELATORIO = 2;

const AREA_COMPROVANTE = {
  x: 38,
  y: 245,
  largura: 718,
  altura: 760,
};

const LARGURA_MAXIMA_CONTEUDO = 680;
const ALTURA_MAXIMA_CONTEUDO = 720;

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;

/* ============================================================================
- HELPERS
- ========================================================================== */

function numero(value: unknown): number {
  const resultado = Number(value);
  return Number.isFinite(resultado) ? resultado : 0;
}

function dinheiro(value: unknown): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(numero(value));
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char] ?? char,
  );
}

function dataBr(value?: string | null): string {
  if (!value) return "—";

  const partes = value.slice(0, 10).split("-");
  if (partes.length !== 3) return value;

  const [ano, mes, dia] = partes;
  if (!ano || !mes || !dia) return value;

  return `${dia}/${mes}/${ano}`;
}

/**
- Mantém as despesas na ordem preenchida no formulário e devolve cada uma com
- o índice original e o número de exibição. O índice original é o vínculo
- persistido em `indice_despesa` para localizar o comprovante correspondente.
 */
function prepararItens(despesas: DespesaPdf[]): ItemDespesa[] {
  return despesas.map((despesa, indiceOriginal) => ({
    despesa,
    indiceOriginal,
    numero: indiceOriginal + 1,
  }));
}

function calcularDias(inicio?: string | null, fim?: string | null): number {
  if (!inicio || !fim) return 1;

  const inicioMs = Date.parse(`${inicio}T00:00:00Z`);
  const fimMs = Date.parse(`${fim}T00:00:00Z`);

  if (
    !Number.isFinite(inicioMs) ||
    !Number.isFinite(fimMs) ||
    fimMs < inicioMs
  ) {
    return 1;
  }

  return Math.floor((fimMs - inicioMs) / 86_400_000) + 1;
}

function normalizarPagador(value?: string | null): string {
  const normalizado = String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");

  switch (normalizado) {
    case "tripulante_1":
    case "tripulante1":
      return "Tripulante 1";

    case "tripulante_2":
    case "tripulante2":
      return "Tripulante 2";

    case "cliente":
    case "client":
      return "Cliente";

    case "share":
    case "sharebrasil":
    case "share_brasil":
      return "Share Brasil";

    default:
      return value ? String(value).replace(/_/g, " ") : "—";
  }
}

function categoriaNormalizada(value?: string | null): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/* ----------------------------------------------------------------------------
- Helpers de texto e desenho para canvas
- -------------------------------------------------------------------------- */

function truncarTexto(
  context: CanvasRenderingContext2D,
  texto: string,
  larguraMax: number,
): string {
  if (context.measureText(texto).width <= larguraMax) {
    return texto;
  }

  let cortado = texto;

  while (
    cortado.length > 1 &&
    context.measureText(`${cortado}…`).width > larguraMax
  ) {
    cortado = cortado.slice(0, -1);
  }

  return `${cortado}…`;
}

function quebrarTexto(
  context: CanvasRenderingContext2D,
  texto: string,
  larguraMax: number,
  maxLinhas: number,
): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";

  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;

    if (context.measureText(tentativa).width <= larguraMax) {
      atual = tentativa;
    } else {
      if (atual) linhas.push(atual);
      atual = palavra;
    }
  }

  if (atual) linhas.push(atual);
  if (linhas.length === 0) linhas.push("");

  if (linhas.length > maxLinhas) {
    const visiveis = linhas.slice(0, maxLinhas - 1);
    const resto = linhas.slice(maxLinhas - 1).join(" ");
    visiveis.push(truncarTexto(context, resto, larguraMax));
    return visiveis;
  }

  return linhas.map((linha) => truncarTexto(context, linha, larguraMax));
}

function desenharRetanguloArredondado(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number,
): void {
  const r = Math.min(raio, largura / 2, altura / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + largura, y, x + largura, y + altura, r);
  context.arcTo(x + largura, y + altura, x, y + altura, r);
  context.arcTo(x, y + altura, x, y, r);
  context.arcTo(x, y, x + largura, y, r);
  context.closePath();
}

/* ----------------------------------------------------------------------------
- Helpers de qualidade de imagem
- -------------------------------------------------------------------------- */

function liberarCanvas(canvas: HTMLCanvasElement): void {
  // Libera a memória do bitmap imediatamente (importante em celular/iPad).
  canvas.width = 0;
  canvas.height = 0;
}

/**
- Calcula a posição e o tamanho (em pixels reais do canvas) de um conteúdo
- centralizado na área do comprovante. Valores inteiros evitam serrilhado
- por posicionamento em subpixel.
 */
function caixaCentralizada(
  larguraCss: number,
  alturaCss: number,
): CaixaDestino {
  const largura = Math.max(1, Math.round(larguraCss * ESCALA_COMPROVANTE));
  const altura = Math.max(1, Math.round(alturaCss * ESCALA_COMPROVANTE));

  const x = Math.round(
    (AREA_COMPROVANTE.x + (AREA_COMPROVANTE.largura - larguraCss) / 2) *
      ESCALA_COMPROVANTE,
  );

  const y = Math.round(
    (AREA_COMPROVANTE.y + (AREA_COMPROVANTE.altura - alturaCss) / 2) *
      ESCALA_COMPROVANTE,
  );

  return { x, y, largura, altura };
}

/**
- Reduz uma imagem em etapas de 50% (muito mais nítido do que reduzir
- de uma vez só) até o tamanho final.
 */
function redimensionarComQualidade(
  origem: HTMLImageElement,
  larguraDestino: number,
  alturaDestino: number,
): HTMLCanvasElement {
  let fonte: CanvasImageSource = origem;
  let larguraAtual = origem.naturalWidth || origem.width;
  let alturaAtual = origem.naturalHeight || origem.height;

  const intermediarios: HTMLCanvasElement[] = [];

  while (larguraAtual / 2 >= larguraDestino) {
    const proximo = document.createElement("canvas");
    proximo.width = Math.max(1, Math.floor(larguraAtual / 2));
    proximo.height = Math.max(1, Math.floor(alturaAtual / 2));

    const ctx = proximo.getContext("2d");
    if (!ctx) break;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(fonte, 0, 0, proximo.width, proximo.height);

    fonte = proximo;
    larguraAtual = proximo.width;
    alturaAtual = proximo.height;
    intermediarios.push(proximo);
  }

  const final = document.createElement("canvas");
  final.width = larguraDestino;
  final.height = alturaDestino;

  const ctxFinal = final.getContext("2d");

  if (!ctxFinal) {
    throw new Error("Não foi possível preparar a imagem do comprovante.");
  }

  ctxFinal.imageSmoothingEnabled = true;
  ctxFinal.imageSmoothingQuality = "high";
  ctxFinal.drawImage(fonte, 0, 0, larguraDestino, alturaDestino);

  for (const intermediario of intermediarios) {
    liberarCanvas(intermediario);
  }

  return final;
}

/* ============================================================================
- TOTAIS
- ========================================================================== */

function calcularTotaisCategoria(
  despesas: DespesaPdf[],
): Record<string, number> {
  const totais: Record<string, number> = {
    "Combustível": 0,
    Hospedagem: 0,
    Alimentação: 0,
    Transporte: 0,
    Outros: 0,
  };

  for (const despesa of despesas) {
    const categoria = categoriaNormalizada(despesa.categoria);
    const valor = numero(despesa.valor);

    if (categoria.includes("combust")) {
      totais["Combustível"] += valor;
    } else if (categoria.includes("hosped")) {
      totais["Hospedagem"] += valor;
    } else if (categoria.includes("aliment")) {
      totais["Alimentação"] += valor;
    } else if (categoria.includes("transport")) {
      totais["Transporte"] += valor;
    } else {
      totais["Outros"] += valor;
    }
  }

  return totais;
}

function calcularTotaisPagador(
  despesas: DespesaPdf[],
): Record<string, number> {
  const totais: Record<string, number> = {
    "Tripulante 1": 0,
    "Tripulante 2": 0,
    Cliente: 0,
    "Share Brasil": 0,
  };

  for (const despesa of despesas) {
    const pagador = normalizarPagador(despesa.pago_por);
    const valor = numero(despesa.valor);

    if (totais[pagador] !== undefined) {
      totais[pagador] += valor;
    }
  }

  return totais;
}

/* ============================================================================
- PÁGINA PRINCIPAL
- ========================================================================== */

function montarHtmlRelatorio(
  report: RelatorioPdf,
  itens: ItemDespesa[],
): HTMLDivElement {
  const node = document.createElement("div");
  const despesas = itens.map((item) => item.despesa);

  const totalCalculado = despesas.reduce(
    (total, despesa) => total + numero(despesa.valor),
    0,
  );

  const total = numero(report.total_valor) || totalCalculado;
  const dias = calcularDias(report.data_inicio, report.data_fim);
  const totaisCategoria = calcularTotaisCategoria(despesas);
  const totaisPagador = calcularTotaisPagador(despesas);

  const rows = itens
    .map(
      ({ despesa, numero: numeroItem }) => `
        <tr>
          <td class="num">
            <span class="row-index">#${numeroItem}</span>
          </td>
          <td>
            <span class="cat-tag">${escapeHtml(despesa.categoria || "Outros")}</span>
          </td>
          <td class="data-cell">${escapeHtml(dataBr(despesa.data))}</td>
          <td class="desc-cell">${escapeHtml(despesa.descricao || "Sem descrição")}</td>
          <td class="valor">${escapeHtml(dinheiro(despesa.valor))}</td>
          <td class="pagador-cell">${escapeHtml(normalizarPagador(despesa.pago_por))}</td>
        </tr>
      `,
    )
    .join("");

  const linhasResumo = (totais: Record<string, number>) =>
    Object.entries(totais)
      .map(
        ([nome, valor]) => `
          <div class="summary-row">
            <span>${escapeHtml(nome)}</span>
            <strong>${escapeHtml(dinheiro(valor))}</strong>
          </div>
        `,
      )
      .join("");

  const categoriaCards = linhasResumo(totaisCategoria);
  const pagadorCards = linhasResumo(totaisPagador);

  const observacoes = report.observacoes?.trim();
  const temTripulante2 = Boolean(report.nome_tripulante_2?.trim());

  node.style.cssText = [
    "position:fixed",
    "left:-10000px",
    "top:0",
    "width:794px",
    "background:#ffffff",
    "color:#0f172a",
    "z-index:-1",
  ].join(";");

  node.innerHTML = `
    <style>
      * { box-sizing: border-box; }

      .pdf-page {
        width: 794px;
        background: #ffffff;
        color: #0f172a;
        padding: 32px 36px 30px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-variant-numeric: tabular-nums;
      }

      /* CABEÇALHO ELEVADO */
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 16px 20px;
        margin-bottom: 18px;
        border-radius: 14px;
        background: linear-gradient(180deg, #f8fafc 0%, #eef2f8 100%);
        border: 1px solid #cbd5e1;
        border-bottom: 3px solid #047857;
        box-shadow:
          0 3px 10px rgba(15, 23, 42, 0.06),
          inset 0 1px 0 rgba(255, 255, 255, 0.95);
      }

      .header-left {
        display: flex;
        align-items: center;
        gap: 16px;
        min-width: 0;
      }

      .logo {
        width: 96px;
        height: 58px;
        object-fit: contain;
        object-position: left center;
        flex-shrink: 0;
      }

      .header-divider {
        width: 1px;
        height: 40px;
        background: #cbd5e1;
        flex-shrink: 0;
      }

      .title-group {
        min-width: 0;
      }

      .kicker {
        font-size: 9px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #047857;
        margin-bottom: 3px;
      }

      .title {
        margin: 0;
        color: #0f172a;
        font-size: 20px;
        line-height: 1.15;
        font-weight: 800;
        letter-spacing: -0.01em;
      }

      .number-badge {
        flex-shrink: 0;
        padding: 8px 14px;
        border-radius: 10px;
        background: linear-gradient(180deg, #ffffff 0%, #e6ecf5 100%);
        border: 1px solid #bfcbdc;
        box-shadow:
          0 2px 5px rgba(15, 23, 42, 0.07),
          inset 0 1px 0 rgba(255, 255, 255, 0.95);
        text-align: right;
      }

      .number-badge-label {
        display: block;
        font-size: 8.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #475569;
        margin-bottom: 2px;
      }

      .number-badge-value {
        display: block;
        color: #0f172a;
        font-size: 13px;
        font-weight: 800;
      }

      /* CARDS DE INFORMAÇÕES DA VIAGEM (ESTILO RELEVO DA REFERÊNCIA) */
      .info {
        margin-bottom: 20px;
      }

      .info-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 9px 11px;
      }

      .info-card {
        min-width: 0;
        padding: 9px 12px;
        border-radius: 10px;
        background: linear-gradient(180deg, #f6f8fc 0%, #ebeef5 100%);
        border: 1px solid #cbd5e1;
        box-shadow:
          0 2px 5px rgba(15, 23, 42, 0.05),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      .info-card.span-2 {
        grid-column: span 2;
      }

      .info-card.span-3 {
        grid-column: span 3;
      }

      .info-label {
        display: block;
        color: #475569;
        font-size: 9px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 3px;
      }

      .info-value {
        display: block;
        color: #0f172a;
        font-size: 11.5px;
        font-weight: 700;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }

      /* TÍTULO DE SEÇÃO */
      .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin: 18px 0 9px;
      }

      .section-title {
        margin: 0;
        color: #0f172a;
        font-size: 13.5px;
        line-height: 1.2;
        font-weight: 800;
        letter-spacing: -0.01em;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .section-title::before {
        content: "";
        display: inline-block;
        width: 4px;
        height: 14px;
        border-radius: 3px;
        background: #047857;
      }

      .section-pill {
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 700;
        color: #1e293b;
        background: #e2e8f0;
        border: 1px solid #cbd5e1;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
      }

      /* TABELA ARREDONDADA COM SOMBRA E RELEVO */
      .table-wrapper {
        border-radius: 12px;
        overflow: hidden;
        border: 1px solid #bfcbdc;
        background: #ffffff;
        box-shadow:
          0 3px 10px rgba(15, 23, 42, 0.06),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      table {
        width: 100%;
        max-width: 100%;
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 10px;
      }

      th, td {
        overflow-wrap: anywhere;
        word-break: break-word;
        padding: 7.5px 8px;
        vertical-align: middle;
        border-bottom: 1px solid #dbe3ee;
        border-right: 1px solid #e2e8f0;
      }

      th:last-child,
      td:last-child {
        border-right: none;
      }

      thead tr {
        background: linear-gradient(180deg, #e7edf6 0%, #dce4f0 100%);
      }

      th {
        color: #1e293b;
        font-size: 9px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        text-align: left;
        border-bottom: 1px solid #bfcbdc;
      }

      tbody tr:nth-child(even) {
        background: #f8fafd;
      }

      tbody tr:last-child td {
        border-bottom: none;
      }

      tfoot tr {
        background: linear-gradient(180deg, #e7edf6 0%, #dce4f0 100%);
      }

      tfoot td {
        border-top: 1px solid #bfcbdc;
        border-bottom: none;
        padding: 8.5px 8px;
        font-size: 10.5px;
        font-weight: 800;
        color: #0f172a;
      }

      .num {
        text-align: center;
      }

      .row-index {
        display: inline-block;
        padding: 2px 6px;
        border-radius: 6px;
        background: #eef2f8;
        border: 1px solid #cbd5e1;
        color: #1e293b;
        font-size: 9.5px;
        font-weight: 800;
      }

      .cat-tag {
        font-weight: 700;
        color: #1e293b;
      }

      .data-cell {
        color: #334155;
        font-weight: 600;
      }

      .desc-cell {
        color: #0f172a;
      }

      .pagador-cell {
        color: #334155;
        font-weight: 600;
      }

      .valor {
        text-align: right;
        white-space: nowrap;
        font-weight: 700;
        color: #0f172a;
      }

      /* CARDS DE RESUMO */
      .summary {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        margin-top: 18px;
        page-break-inside: avoid;
      }

      .summary-card {
        border-radius: 12px;
        overflow: hidden;
        border: 1px solid #bfcbdc;
        background: linear-gradient(180deg, #f8fafd 0%, #eff3f9 100%);
        box-shadow:
          0 3px 8px rgba(15, 23, 42, 0.05),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      .summary-card-title {
        padding: 8px 13px;
        background: linear-gradient(180deg, #e7edf6 0%, #dce4f0 100%);
        border-bottom: 1px solid #bfcbdc;
        color: #0f172a;
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .summary-card-body {
        padding: 10px 13px;
      }

      .summary-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 4.5px 0;
        border-bottom: 1px dashed #cbd5e1;
        color: #334155;
        font-size: 10.5px;
        font-weight: 600;
      }

      .summary-row:last-child {
        border-bottom: none;
        padding-bottom: 1px;
      }

      .summary-row span {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .summary-row strong {
        color: #0f172a;
        font-weight: 800;
        white-space: nowrap;
      }

      /* CARD TOTAL GERAL (DESTAQUE ESMERALDA ESCURO COM RELEVO) */
      .grand-total {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 14px;
        padding: 12px 18px;
        border-radius: 12px;
        background: linear-gradient(180deg, #ecfdf5 0%, #d9f5e6 100%);
        border: 1px solid #6ee7b7;
        box-shadow:
          0 3px 10px rgba(4, 120, 87, 0.08),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
        page-break-inside: avoid;
      }

      .grand-total-label {
        color: #064e3b;
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .grand-total-value {
        color: #065f46;
        font-size: 16px;
        font-weight: 800;
      }

      /* OBSERVAÇÕES */
      .observacoes {
        margin-top: 16px;
        page-break-inside: avoid;
      }

      .observacoes-box {
        overflow-wrap: anywhere;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        border-left: 4px solid #047857;
        background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
        box-shadow:
          0 2px 6px rgba(15, 23, 42, 0.04),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
        padding: 10px 14px;
        color: #1e293b;
        font-size: 10.5px;
        line-height: 1.55;
        white-space: pre-wrap;
      }

      /* RODAPÉ */
      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 20px;
        padding-top: 10px;
        border-top: 1px solid #cbd5e1;
        color: #475569;
        font-size: 9px;
        font-weight: 600;
      }
    </style>

    <div class="pdf-page">

      <div class="header">
        <div class="header-left">
          <img class="logo" src="/logo.share.png" alt="Share Brasil" />
          <div class="header-divider"></div>
          <div class="title-group">
            <div class="kicker">Prestação de Contas Operacional</div>
            <div class="title">Relatório de Despesa de Viagem</div>
          </div>
        </div>

        <div class="number-badge">
          <span class="number-badge-label">Relatório Nº</span>
          <span class="number-badge-value">${escapeHtml(report.numero_relatorio || "N/A")}</span>
        </div>
      </div>

      <div class="info">
        <div class="info-grid">

          <div class="info-card">
            <span class="info-label">Cliente</span>
            <span class="info-value">${escapeHtml(report.cliente_nome || "N/A")}</span>
          </div>

          <div class="info-card">
            <span class="info-label">Aeronave</span>
            <span class="info-value">${escapeHtml(report.aeronave_matricula || "N/A")}</span>
          </div>

          <div class="info-card">
            <span class="info-label">Voo</span>
            <span class="info-value">${escapeHtml(report.numero_voo || "Não informado")}</span>
          </div>

          <div class="info-card">
            <span class="info-label">Período</span>
            <span class="info-value">${escapeHtml(
              `${dataBr(report.data_inicio)} a ${dataBr(report.data_fim)} (${dias} ${
                dias === 1 ? "dia" : "dias"
              })`,
            )}</span>
          </div>

          <div class="info-card">
            <span class="info-label">Tripulante 1</span>
            <span class="info-value">${escapeHtml(report.nome_tripulante || "N/A")}</span>
          </div>

          ${
            temTripulante2
              ? `
            <div class="info-card">
              <span class="info-label">Tripulante 2</span>
              <span class="info-value">${escapeHtml(report.nome_tripulante_2!.trim())}</span>
            </div>
          `
              : ""
          }

          <div class="info-card ${temTripulante2 ? "span-3" : ""}">
            <span class="info-label">Trecho</span>
            <span class="info-value">${escapeHtml(report.rota || "N/A")}</span>
          </div>

        </div>
      </div>

      <div class="section-header">
        <div class="section-title">Relação das Despesas</div>
        <div class="section-pill">${itens.length} ${itens.length === 1 ? "lançamento" : "lançamentos"}</div>
      </div>

      <div class="table-wrapper">
        <table>
          <colgroup>
            <col style="width:7%" />
            <col style="width:16%" />
            <col style="width:11%" />
            <col style="width:34%" />
            <col style="width:16%" />
            <col style="width:16%" />
          </colgroup>

          <thead>
            <tr>
              <th style="text-align:center">Nº</th>
              <th>Categoria</th>
              <th>Data</th>
              <th>Descrição</th>
              <th style="text-align:right">Valor</th>
              <th>Pago por</th>
            </tr>
          </thead>

          <tbody>
            ${
              rows ||
              `<tr><td colspan="6" style="text-align:center;color:#475569;padding:14px">Nenhuma despesa lançada.</td></tr>`
            }
          </tbody>

          <tfoot>
            <tr>
              <td colspan="4">Total do período</td>
              <td class="valor">${escapeHtml(dinheiro(totalCalculado))}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="summary">
        <div class="summary-card">
          <div class="summary-card-title">Total por categoria</div>
          <div class="summary-card-body">
            ${categoriaCards}
          </div>
        </div>

        <div class="summary-card">
          <div class="summary-card-title">Total por pagador</div>
          <div class="summary-card-body">
            ${pagadorCards}
          </div>
        </div>
      </div>

      <div class="grand-total">
        <span class="grand-total-label">Total das despesas</span>
        <span class="grand-total-value">${escapeHtml(dinheiro(total))}</span>
      </div>

      ${
        observacoes
          ? `
            <div class="observacoes">
              <div class="section-header" style="margin-top:0">
                <div class="section-title">Observações</div>
              </div>
              <div class="observacoes-box">${escapeHtml(observacoes)}</div>
            </div>
          `
          : ""
      }

      <div class="footer">
        <span>Share Brasil · Documento de Conferência Financeira</span>
        <span>Gerado em ${new Date().toLocaleDateString("pt-BR")}</span>
      </div>

    </div>
  `;

  return node;
}

/* ============================================================================
- COMPROVANTE - BASE
- ========================================================================== */

function criarCanvasComprovante(
  item: ItemDespesa,
  anexo: AnexoPdf,
  paginaAtual?: number,
  totalPaginas?: number,
): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Não foi possível preparar o comprovante.");
  }

  canvas.width = LARGURA_CANVAS_COMPROVANTE * ESCALA_COMPROVANTE;
  canvas.height = ALTURA_CANVAS_COMPROVANTE * ESCALA_COMPROVANTE;

  context.scale(ESCALA_COMPROVANTE, ESCALA_COMPROVANTE);

  context.fillStyle = "#ffffff";
  context.fillRect(
    0,
    0,
    LARGURA_CANVAS_COMPROVANTE,
    ALTURA_CANVAS_COMPROVANTE,
  );

  const despesa = item.despesa;

  /* --------------------------------------------------------------------------
- CABEÇALHO DO COMPROVANTE (ESTILO CARD ELEVADO)
- ------------------------------------------------------------------------ */

  context.save();
  context.shadowColor = "rgba(15, 23, 42, 0.06)";
  context.shadowBlur = 8;
  context.shadowOffsetY = 2;

  const gradHeader = context.createLinearGradient(0, 24, 0, 108);
  gradHeader.addColorStop(0, "#f8fafc");
  gradHeader.addColorStop(1, "#eaeff6");
  context.fillStyle = gradHeader;
  desenharRetanguloArredondado(context, 38, 24, 718, 84, 12);
  context.fill();
  context.restore();

  context.strokeStyle = "#cbd5e1";
  context.lineWidth = 1;
  desenharRetanguloArredondado(context, 38, 24, 718, 84, 12);
  context.stroke();

  // Filete superior em verde-esmeralda escuro
  context.fillStyle = "#047857";
  desenharRetanguloArredondado(context, 54, 41, 4, 18, 2);
  context.fill();

  context.textBaseline = "alphabetic";

  context.fillStyle = "#0f172a";
  context.font = "bold 19px Arial";
  context.fillText("Comprovante Anexado", 66, 56);

  // Badge "Item #X"
  const badgeTexto = `ITEM #${item.numero}`;
  context.font = "bold 10px Arial";
  const badgeLargura = context.measureText(badgeTexto).width + 18;

  context.fillStyle = "#dfe7f2";
  desenharRetanguloArredondado(context, 286, 40, badgeLargura, 20, 6);
  context.fill();
  context.strokeStyle = "#bfcbdc";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#0f172a";
  context.fillText(badgeTexto, 295, 53);

  // Arquivo
  context.fillStyle = "#475569";
  context.font = "11px Arial";
  context.fillText(
    truncarTexto(context, `Arquivo: ${anexo.nome_arquivo}`, 520),
    66,
    84,
  );

  // Paginação à direita (quando PDF multipágina)
  if (paginaAtual !== undefined && totalPaginas !== undefined) {
    const textoPagina = `Página ${paginaAtual} de ${totalPaginas}`;
    context.font = "bold 10.5px Arial";
    const larguraTexto = context.measureText(textoPagina).width;
    context.fillStyle = "#1e293b";
    context.fillText(textoPagina, 738 - larguraTexto, 55);
  }

  /* --------------------------------------------------------------------------
- CARD DE METADADOS DA DESPESA
- ------------------------------------------------------------------------ */

  context.save();
  context.shadowColor = "rgba(15, 23, 42, 0.05)";
  context.shadowBlur = 6;
  context.shadowOffsetY = 2;

  const gradMeta = context.createLinearGradient(0, 120, 0, 230);
  gradMeta.addColorStop(0, "#f6f8fc");
  gradMeta.addColorStop(1, "#ebeef5");
  context.fillStyle = gradMeta;
  desenharRetanguloArredondado(context, 38, 120, 718, 110, 12);
  context.fill();
  context.restore();

  context.strokeStyle = "#cbd5e1";
  context.lineWidth = 1;
  desenharRetanguloArredondado(context, 38, 120, 718, 110, 12);
  context.stroke();

  // Divisória horizontal interna sutil
  context.strokeStyle = "#d8e0ec";
  context.beginPath();
  context.moveTo(54, 178);
  context.lineTo(740, 178);
  context.stroke();

  const corRotulo = "#475569";
  const corTexto = "#0f172a";

  const rotulo = (texto: string, x: number, y: number) => {
    context.fillStyle = corRotulo;
    context.font = "bold 9.5px Arial";
    context.fillText(texto.toUpperCase(), x, y);
  };

  const valorTexto = (
    texto: string,
    x: number,
    y: number,
    larguraMax: number,
    cor = corTexto,
  ) => {
    context.fillStyle = cor;
    context.font = "bold 11.5px Arial";
    context.fillText(truncarTexto(context, texto, larguraMax), x, y);
  };

  // Linha 1: Descrição (até 2 linhas) | Categoria | Data
  rotulo("Descrição", 54, 138);
  rotulo("Categoria", 330, 138);
  rotulo("Data", 555, 138);

  context.fillStyle = corTexto;
  context.font = "bold 11.5px Arial";

  const linhasDescricao = quebrarTexto(
    context,
    despesa.descricao || "Sem descrição",
    255,
    2,
  );

  linhasDescricao.forEach((linha, i) => {
    context.fillText(linha, 54, 155 + i * 14);
  });

  valorTexto(despesa.categoria || "Outros", 330, 155, 210);
  valorTexto(dataBr(despesa.data), 555, 155, 180);

  // Linha 2: Valor | Pago por
  rotulo("Valor", 54, 196);
  rotulo("Pago por", 330, 196);

  valorTexto(dinheiro(despesa.valor), 54, 214, 255, "#065f46");
  valorTexto(normalizarPagador(despesa.pago_por), 330, 214, 210);

  /* --------------------------------------------------------------------------
- ÁREA DO COMPROVANTE
- ------------------------------------------------------------------------ */

  context.fillStyle = "#fafbfd";
  desenharRetanguloArredondado(
    context,
    AREA_COMPROVANTE.x,
    AREA_COMPROVANTE.y,
    AREA_COMPROVANTE.largura,
    AREA_COMPROVANTE.altura,
    12,
  );
  context.fill();

  context.strokeStyle = "#bfcbdc";
  context.lineWidth = 1;
  context.stroke();

  return { canvas, context };
}

/* ============================================================================
- COMPROVANTE - IMAGEM
- ========================================================================== */

async function gerarPaginaImagem(
  anexo: AnexoPdf,
  item: ItemDespesa,
): Promise<HTMLCanvasElement> {
  const { canvas, context } = criarCanvasComprovante(item, anexo);

  const url = URL.createObjectURL(anexo.arquivo);

  try {
    const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
      const elemento = new Image();

      elemento.onload = () => resolve(elemento);
      elemento.onerror = () =>
        reject(new Error("Não foi possível carregar a imagem do comprovante."));

      elemento.src = url;
    });

    const larguraOriginal = imagem.naturalWidth || imagem.width;
    const alturaOriginal = imagem.naturalHeight || imagem.height;

    if (larguraOriginal <= 0 || alturaOriginal <= 0) {
      throw new Error("O comprovante possui dimensões inválidas.");
    }

    // Em px de layout; imagens pequenas não são ampliadas além do tamanho natural.
    const escala = Math.min(
      LARGURA_MAXIMA_CONTEUDO / larguraOriginal,
      ALTURA_MAXIMA_CONTEUDO / alturaOriginal,
      1,
    );

    const caixa = caixaCentralizada(
      larguraOriginal * escala,
      alturaOriginal * escala,
    );

    // Redução em etapas, direto para o tamanho final em pixels reais.
    const pronta = redimensionarComQualidade(
      imagem,
      caixa.largura,
      caixa.altura,
    );

    // Desenha em pixels reais (sem escala do contexto) => cópia 1:1.
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(pronta, caixa.x, caixa.y);

    liberarCanvas(pronta);

    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ============================================================================
- COMPROVANTE - PDF
- ========================================================================== */

/**
- Renderiza cada página do PDF anexado já no tamanho final (em pixels reais)
- e entrega uma a uma ao callback, para não manter todas na memória.
 */
async function gerarPaginasPdf(
  anexo: AnexoPdf,
  item: ItemDespesa,
  aoGerarPagina: (canvas: HTMLCanvasElement) => void,
): Promise<void> {
  GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";

  const buffer = await anexo.arquivo.arrayBuffer();

  const documento = await getDocument({
    data: new Uint8Array(buffer),
  }).promise;

  try {
    for (
      let paginaNumero = 1;
      paginaNumero <= documento.numPages;
      paginaNumero += 1
    ) {
      const pagina = await documento.getPage(paginaNumero);

      // Tamanho natural da página (em pontos), já considerando rotação.
      const viewportBase = pagina.getViewport({ scale: 1 });

      // Como é vetorial, a página pode ser ajustada (inclusive ampliada)
      // para ocupar a área do comprovante.
      const escalaLayout = Math.min(
        LARGURA_MAXIMA_CONTEUDO / viewportBase.width,
        ALTURA_MAXIMA_CONTEUDO / viewportBase.height,
      );

      const caixa = caixaCentralizada(
        viewportBase.width * escalaLayout,
        viewportBase.height * escalaLayout,
      );

      // Renderiza exatamente no tamanho final, em pixels reais do canvas.
      const viewport = pagina.getViewport({
        scale: caixa.largura / viewportBase.width,
      });

      const origem = document.createElement("canvas");
      origem.width = Math.max(1, Math.round(viewport.width));
      origem.height = Math.max(1, Math.round(viewport.height));

      const origemContext = origem.getContext("2d");

      if (!origemContext) {
        throw new Error("Não foi possível preparar a página do PDF.");
      }

      origemContext.fillStyle = "#ffffff";
      origemContext.fillRect(0, 0, origem.width, origem.height);

      await pagina.render({
        canvas: origem,
        canvasContext: origemContext,
        viewport,
      }).promise;

      const { canvas, context } = criarCanvasComprovante(
        item,
        anexo,
        paginaNumero,
        documento.numPages,
      );

      // Recentraliza com a altura real do canvas renderizado (evita desvio de 1px).
      const x = caixa.x;
      const y = Math.round(
        AREA_COMPROVANTE.y * ESCALA_COMPROVANTE +
          (AREA_COMPROVANTE.altura * ESCALA_COMPROVANTE - origem.height) / 2,
      );

      // Cópia 1:1, sem reamostragem.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(origem, x, y);

      liberarCanvas(origem);
      pagina.cleanup();

      aoGerarPagina(canvas);
    }
  } finally {
    await documento.destroy();
  }
}

/* ============================================================================
- ADICIONAR CANVAS AO PDF
- ========================================================================== */

function adicionarCanvasAoPdf(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  formato: "PNG" | "JPEG",
  qualidadeJpeg: number,
  tolerancia: number,
): void {
  const imagem =
    formato === "PNG"
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", qualidadeJpeg);

  const compressao = formato === "PNG" ? "FAST" : undefined;

  const proporcao = PAGE_WIDTH_MM / canvas.width;
  const altura = canvas.height * proporcao;

  /*
- Pequenos excessos (arredondamento de fontes/bordas do html2canvas)
- não devem gerar uma segunda página quase vazia.
   */
  if (altura <= PAGE_HEIGHT_MM + tolerancia) {
    pdf.addImage(
      imagem,
      formato,
      0,
      0,
      PAGE_WIDTH_MM,
      Math.min(altura, PAGE_HEIGHT_MM),
      undefined,
      compressao,
    );
    return;
  }

  /*
- Conteúdo maior que uma página A4: divide verticalmente.
   */
  let offset = 0;

  while (offset < altura - 1) {
    if (offset > 0) {
      pdf.addPage();
    }

    pdf.addImage(
      imagem,
      formato,
      0,
      -offset,
      PAGE_WIDTH_MM,
      altura,
      undefined,
      compressao,
    );

    offset += PAGE_HEIGHT_MM;
  }
}

/* ============================================================================
- PDF PRINCIPAL
- ========================================================================== */

export async function gerarPdfRelatorioViagem(
  report: RelatorioPdf,
): Promise<Blob> {
  const despesas = Array.isArray(report.despesas) ? report.despesas : [];
  const anexos = Array.isArray(report.anexos) ? report.anexos : [];

  /*
- Fonte única de verdade: a mesma lista, na ordem preenchida e numerada,
- alimenta a tabela do relatório E os comprovantes.
   */
  const itens = prepararItens(despesas);

  const itemPorIndiceOriginal = new Map<number, ItemDespesa>(
    itens.map((item) => [item.indiceOriginal, item]),
  );

  // Só inclui comprovantes com índice original válido; anexos legados sem vínculo são descartados.
  const anexosOrdenados = anexosComDespesa(anexos, despesas.length).map(
    ({ anexo, indiceOriginal }) => ({
      anexo,
      item: itemPorIndiceOriginal.get(indiceOriginal)!,
    }),
  );

  const node = montarHtmlRelatorio(report, itens);

  document.body.appendChild(node);

  try {
    // Aguarda o navegador montar o conteúdo.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    // Aguarda a logo carregar.
    const imagens = Array.from(node.querySelectorAll("img"));

    await Promise.all(
      imagens.map(async (imagem) => {
        if (imagem.complete) return;

        await new Promise<void>((resolve) => {
          imagem.addEventListener("load", () => resolve(), { once: true });
          imagem.addEventListener("error", () => resolve(), { once: true });
        });
      }),
    );

    const canvas = await html2canvas(node, {
      scale: ESCALA_RELATORIO,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      imageTimeout: 15000,
    });

    const pdf = new jsPDF({
      unit: "mm",
      format: "a4",
      orientation: "portrait",
      compress: true,
    });

    // JPEG de alta qualidade reduz PDFs com múltiplas páginas e anexos.
    adicionarCanvasAoPdf(pdf, canvas, "JPEG", 0.92, 4);
    liberarCanvas(canvas);

    // Cada comprovante começa obrigatoriamente em uma nova página.
    for (const { anexo, item } of anexosOrdenados) {
      const ehPdf =
        Boolean(anexo.tipo_arquivo?.toLowerCase().includes("pdf")) ||
        anexo.nome_arquivo.toLowerCase().endsWith(".pdf");

      if (ehPdf) {
        // Rasteriza páginas anexadas em JPEG de alta qualidade para limitar o PDF final.
        await gerarPaginasPdf(anexo, item, (pagina) => {
          pdf.addPage();
          adicionarCanvasAoPdf(pdf, pagina, "JPEG", 0.92, 0.5);
          liberarCanvas(pagina);
        });
      } else {
        // Fotos: JPEG de alta qualidade (PNG ficaria pesado demais).
        const pagina = await gerarPaginaImagem(anexo, item);

        pdf.addPage();
        adicionarCanvasAoPdf(pdf, pagina, "JPEG", 0.92, 0.5);
        liberarCanvas(pagina);
      }
    }

    return pdf.output("blob");
  } finally {
    node.remove();
  }
}