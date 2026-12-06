/* ============================================================================
 * NOVO LAYOUT DO PDF - RELATÓRIO DE DESPESA DE VIAGEM
 *
 * Substitua no seu arquivo APENAS estas duas funções:
 *   1) montarHtmlRelatorio(...)       -> página principal
 *   2) criarCanvasComprovante(...)    -> cabeçalho das páginas de comprovante
 *
 * Nada mais muda: tipos, constantes, helpers e gerarPdfRelatorioViagem
 * continuam exatamente como estão. As coordenadas do comprovante
 * (AREA_COMPROVANTE) foram mantidas, então imagens e PDFs anexados
 * continuam centralizados no mesmo lugar.
 *
 * Direção visual: documento de papel, não tela de sistema.
 *  - sem cards, sem gradientes, sem sombras, sem pílulas/badges
 *  - hierarquia por tipografia (título em serifa, dados em sans) e linhas finas
 *  - uma única cor de marca (verde profundo) e um único bloco de destaque:
 *    o total das despesas
 * ========================================================================== */

/* ============================================================================
 * 1) PÁGINA PRINCIPAL
 * ========================================================================== */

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
          <td class="c-num">${numeroItem}</td>
          <td class="c-data">${escapeHtml(dataBr(despesa.data))}</td>
          <td class="c-cat">${escapeHtml(despesa.categoria || "Outros")}</td>
          <td class="c-desc">${escapeHtml(despesa.descricao || "Sem descrição")}</td>
          <td class="c-pago">${escapeHtml(normalizarPagador(despesa.pago_por))}</td>
          <td class="c-valor">${escapeHtml(dinheiro(despesa.valor))}</td>
        </tr>
      `,
    )
    .join("");

  // Mostra só o que teve valor; evita linhas "R$ 0,00" poluindo o resumo.
  const linhasResumo = (totais: Record<string, number>) => {
    const linhas = Object.entries(totais)
      .filter(([, valor]) => valor > 0)
      .map(
        ([nome, valor]) => `
          <div class="resumo-linha">
            <span>${escapeHtml(nome)}</span>
            <strong>${escapeHtml(dinheiro(valor))}</strong>
          </div>
        `,
      )
      .join("");

    return linhas || `<div class="resumo-linha"><span>Sem lançamentos</span><strong>—</strong></div>`;
  };

  const observacoes = report.observacoes?.trim();

  const tripulacao = [report.nome_tripulante, report.nome_tripulante_2]
    .map((nome) => nome?.trim())
    .filter(Boolean)
    .join(", ");

  const periodo = `${dataBr(report.data_inicio)} a ${dataBr(report.data_fim)}`;
  const periodoDias = `${dias} ${dias === 1 ? "dia" : "dias"}`;

  node.style.cssText = [
    "position:fixed",
    "left:-10000px",
    "top:0",
    "width:794px",
    "background:#ffffff",
    "color:#14201b",
    "z-index:-1",
  ].join(";");

  node.innerHTML = `
    <style>
      * { box-sizing: border-box; }

      .pdf-page {
        width: 794px;
        background: #ffffff;
        color: #14201b;
        padding: 44px 52px 36px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-variant-numeric: tabular-nums;
        line-height: 1.4;
      }

      /* ---------- Cabeçalho ---------- */
      .topo {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        padding-bottom: 18px;
        border-bottom: 2px solid #0f5a43;
      }

      .logo {
        height: 44px;
        width: auto;
        max-width: 170px;
        object-fit: contain;
        object-position: left center;
        display: block;
      }

      .topo-numero {
        text-align: right;
      }

      .topo-numero-rotulo {
        display: block;
        font-size: 10px;
        color: #6b7570;
        margin-bottom: 2px;
      }

      .topo-numero-valor {
        display: block;
        font-family: Georgia, "Times New Roman", serif;
        font-size: 19px;
        font-weight: 700;
        color: #14201b;
      }

      .titulo-bloco {
        margin: 30px 0 26px;
      }

      .titulo {
        margin: 0;
        font-family: Georgia, "Times New Roman", serif;
        font-size: 30px;
        line-height: 1.12;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: #14201b;
      }

      .subtitulo {
        margin-top: 8px;
        font-size: 12px;
        color: #5b6661;
      }

      /* ---------- Dados da viagem ---------- */
      .dados {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        column-gap: 28px;
        row-gap: 16px;
        margin-bottom: 30px;
      }

      .dado {
        min-width: 0;
        padding-top: 8px;
        border-top: 1px solid #dfe4e1;
      }

      .dado.span-2 { grid-column: span 2; }
      .dado.span-3 { grid-column: span 3; }

      .dado-rotulo {
        display: block;
        font-size: 10px;
        color: #6b7570;
        margin-bottom: 3px;
      }

      .dado-valor {
        display: block;
        font-size: 12.5px;
        font-weight: 600;
        color: #14201b;
        overflow-wrap: anywhere;
      }

      .dado-apoio {
        font-weight: 400;
        color: #6b7570;
      }

      /* ---------- Título de seção ---------- */
      .secao {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        margin: 0 0 8px;
      }

      .secao-titulo {
        margin: 0;
        font-family: Georgia, "Times New Roman", serif;
        font-size: 16px;
        font-weight: 700;
        color: #14201b;
      }

      .secao-apoio {
        font-size: 10.5px;
        color: #6b7570;
      }

      /* ---------- Tabela ---------- */
      table {
        width: 100%;
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 10.5px;
      }

      th {
        padding: 8px 6px;
        text-align: left;
        font-size: 10px;
        font-weight: 600;
        color: #5b6661;
        border-top: 1px solid #14201b;
        border-bottom: 1px solid #14201b;
      }

      td {
        padding: 9px 6px;
        vertical-align: top;
        border-bottom: 1px solid #e6eae8;
        overflow-wrap: anywhere;
        color: #14201b;
      }

      th:first-child, td:first-child { padding-left: 0; }
      th:last-child, td:last-child { padding-right: 0; }

      .c-num { color: #8a948f; text-align: left; }
      .c-data { color: #3d4944; white-space: nowrap; }
      .c-cat { font-weight: 600; }
      .c-desc { color: #14201b; }
      .c-pago { color: #3d4944; }
      .c-valor { text-align: right; white-space: nowrap; font-weight: 600; }

      tfoot td {
        padding-top: 11px;
        padding-bottom: 4px;
        border-bottom: none;
        font-size: 11.5px;
        font-weight: 700;
      }

      /* ---------- Resumos ---------- */
      .resumos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        column-gap: 36px;
        margin-top: 30px;
        page-break-inside: avoid;
      }

      .resumo-titulo {
        padding-bottom: 7px;
        margin-bottom: 2px;
        border-bottom: 1px solid #14201b;
        font-family: Georgia, "Times New Roman", serif;
        font-size: 13px;
        font-weight: 700;
        color: #14201b;
      }

      .resumo-linha {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
        padding: 7px 0;
        border-bottom: 1px solid #e6eae8;
        font-size: 11px;
        color: #3d4944;
      }

      .resumo-linha strong {
        color: #14201b;
        font-weight: 600;
        white-space: nowrap;
      }

      /* ---------- Total (único bloco de destaque) ---------- */
      .total {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 26px;
        padding: 18px 24px;
        border-radius: 4px;
        background: #0f3d2e;
        color: #ffffff;
        page-break-inside: avoid;
      }

      .total-rotulo {
        font-size: 12.5px;
        font-weight: 500;
        color: #cfe6dc;
      }

      .total-valor {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 26px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: #ffffff;
      }

      /* ---------- Observações ---------- */
      .observacoes {
        margin-top: 26px;
        page-break-inside: avoid;
      }

      .observacoes-texto {
        padding-left: 14px;
        border-left: 2px solid #0f5a43;
        font-size: 11px;
        line-height: 1.6;
        color: #2c3733;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      /* ---------- Rodapé ---------- */
      .rodape {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 30px;
        padding-top: 10px;
        border-top: 1px solid #dfe4e1;
        font-size: 9.5px;
        color: #6b7570;
      }
    </style>

    <div class="pdf-page">

      <div class="topo">
        <img class="logo" src="/logo.share.png" alt="Share Brasil" />
        <div class="topo-numero">
          <span class="topo-numero-rotulo">Relatório nº</span>
          <span class="topo-numero-valor">${escapeHtml(report.numero_relatorio || "N/A")}</span>
        </div>
      </div>

      <div class="titulo-bloco">
        <h1 class="titulo">Relatório de despesas de viagem</h1>
        <div class="subtitulo">Prestação de contas operacional</div>
      </div>

      <div class="dados">
        <div class="dado">
          <span class="dado-rotulo">Cliente</span>
          <span class="dado-valor">${escapeHtml(report.cliente_nome || "N/A")}</span>
        </div>

        <div class="dado">
          <span class="dado-rotulo">Aeronave</span>
          <span class="dado-valor">${escapeHtml(report.aeronave_matricula || "N/A")}</span>
        </div>

        <div class="dado">
          <span class="dado-rotulo">Voo</span>
          <span class="dado-valor">${escapeHtml(report.numero_voo || "Não informado")}</span>
        </div>

        <div class="dado span-2">
          <span class="dado-rotulo">Trecho</span>
          <span class="dado-valor">${escapeHtml(report.rota || "N/A")}</span>
        </div>

        <div class="dado">
          <span class="dado-rotulo">Período</span>
          <span class="dado-valor">${escapeHtml(periodo)} <span class="dado-apoio">(${escapeHtml(periodoDias)})</span></span>
        </div>

        <div class="dado span-3">
          <span class="dado-rotulo">Tripulação</span>
          <span class="dado-valor">${escapeHtml(tripulacao || "N/A")}</span>
        </div>
      </div>

      <div class="secao">
        <h2 class="secao-titulo">Relação das despesas</h2>
        <span class="secao-apoio">${itens.length} ${itens.length === 1 ? "lançamento" : "lançamentos"}</span>
      </div>

      <table>
        <colgroup>
          <col style="width:6%" />
          <col style="width:12%" />
          <col style="width:15%" />
          <col style="width:33%" />
          <col style="width:14%" />
          <col style="width:20%" />
        </colgroup>

        <thead>
          <tr>
            <th>Nº</th>
            <th>Data</th>
            <th>Categoria</th>
            <th>Descrição</th>
            <th>Pago por</th>
            <th style="text-align:right">Valor</th>
          </tr>
        </thead>

        <tbody>
          ${
            rows ||
            `<tr><td colspan="6" style="text-align:center;color:#6b7570;padding:16px">Nenhuma despesa lançada.</td></tr>`
          }
        </tbody>

        <tfoot>
          <tr>
            <td colspan="5">Total do período</td>
            <td class="c-valor">${escapeHtml(dinheiro(totalCalculado))}</td>
          </tr>
        </tfoot>
      </table>

      <div class="resumos">
        <div>
          <div class="resumo-titulo">Por categoria</div>
          ${linhasResumo(totaisCategoria)}
        </div>

        <div>
          <div class="resumo-titulo">Por pagador</div>
          ${linhasResumo(totaisPagador)}
        </div>
      </div>

      <div class="total">
        <span class="total-rotulo">Total das despesas</span>
        <span class="total-valor">${escapeHtml(dinheiro(total))}</span>
      </div>

      ${
        observacoes
          ? `
            <div class="observacoes">
              <div class="secao">
                <h2 class="secao-titulo">Observações</h2>
              </div>
              <div class="observacoes-texto">${escapeHtml(observacoes)}</div>
            </div>
          `
          : ""
      }

      <div class="rodape">
        <span>Share Brasil &nbsp;|&nbsp; Documento de conferência financeira</span>
        <span>Emitido em ${new Date().toLocaleDateString("pt-BR")}</span>
      </div>

    </div>
  `;

  return node;
}

/* ============================================================================
 * 2) COMPROVANTE - BASE (cabeçalho da página do anexo)
 * ========================================================================== */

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

  const TINTA = "#14201b";
  const APOIO = "#6b7570";
  const LINHA = "#dfe4e1";
  const MARCA = "#0f5a43";

  context.textBaseline = "alphabetic";

  /* --------------------------------------------------------------------------
   * Cabeçalho: título em serifa, linha de marca embaixo
   * ------------------------------------------------------------------------ */

  context.fillStyle = TINTA;
  context.font = "bold 24px Georgia, 'Times New Roman', serif";
  context.fillText(`Comprovante da despesa nº ${item.numero}`, 38, 62);

  context.fillStyle = APOIO;
  context.font = "11px Arial";
  context.fillText(
    truncarTexto(context, `Arquivo: ${anexo.nome_arquivo}`, 560),
    38,
    84,
  );

  if (paginaAtual !== undefined && totalPaginas !== undefined) {
    const textoPagina = `Página ${paginaAtual} de ${totalPaginas}`;
    context.font = "11px Arial";
    context.fillStyle = APOIO;
    const larguraTexto = context.measureText(textoPagina).width;
    context.fillText(textoPagina, 756 - larguraTexto, 84);
  }

  context.fillStyle = MARCA;
  context.fillRect(38, 98, 718, 2);

  /* --------------------------------------------------------------------------
   * Dados da despesa: duas linhas, separadas por linhas finas (sem card)
   * ------------------------------------------------------------------------ */

  const rotulo = (texto: string, x: number, y: number) => {
    context.fillStyle = APOIO;
    context.font = "10px Arial";
    context.fillText(texto, x, y);
  };

  const valorTexto = (
    texto: string,
    x: number,
    y: number,
    larguraMax: number,
    cor = TINTA,
  ) => {
    context.fillStyle = cor;
    context.font = "bold 12.5px Arial";
    context.fillText(truncarTexto(context, texto, larguraMax), x, y);
  };

  // Linha 1: Descrição | Categoria | Data
  context.fillStyle = LINHA;
  context.fillRect(38, 118, 718, 1);

  rotulo("Descrição", 38, 136);
  rotulo("Categoria", 330, 136);
  rotulo("Data", 555, 136);

  context.fillStyle = TINTA;
  context.font = "bold 12.5px Arial";

  const linhasDescricao = quebrarTexto(
    context,
    despesa.descricao || "Sem descrição",
    260,
    2,
  );

  linhasDescricao.forEach((linha, i) => {
    context.fillText(linha, 38, 154 + i * 15);
  });

  valorTexto(despesa.categoria || "Outros", 330, 154, 210);
  valorTexto(dataBr(despesa.data), 555, 154, 200);

  // Linha 2: Valor | Pago por
  context.fillStyle = LINHA;
  context.fillRect(38, 184, 718, 1);

  rotulo("Valor", 38, 202);
  rotulo("Pago por", 330, 202);

  context.fillStyle = MARCA;
  context.font = "bold 16px Georgia, 'Times New Roman', serif";
  context.fillText(dinheiro(despesa.valor), 38, 224);

  valorTexto(normalizarPagador(despesa.pago_por), 330, 222, 210);

  /* --------------------------------------------------------------------------
   * Área do comprovante: moldura fina, fundo neutro para destacar o anexo
   * ------------------------------------------------------------------------ */

  context.fillStyle = "#f6f8f7";
  desenharRetanguloArredondado(
    context,
    AREA_COMPROVANTE.x,
    AREA_COMPROVANTE.y,
    AREA_COMPROVANTE.largura,
    AREA_COMPROVANTE.altura,
    4,
  );
  context.fill();

  context.strokeStyle = LINHA;
  context.lineWidth = 1;
  context.stroke();

  return { canvas, context };
}