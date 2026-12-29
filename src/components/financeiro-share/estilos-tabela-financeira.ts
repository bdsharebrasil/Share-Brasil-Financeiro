export const ESTILOS_FINANCEIRO = `
.erp-financeiro {
  --erp-bg: var(--app-canvas);
  --erp-panel: var(--app-surface);
  --erp-head: var(--app-soft);
  --erp-row-odd: var(--app-surface);
  --erp-row-even: var(--app-surface);
  --erp-row-hover: var(--app-soft);
  --erp-border: var(--app-line);
  --erp-border-strong: var(--app-line);
  --erp-text: var(--app-text);
  --erp-muted: var(--app-muted);
  --erp-blue: var(--app-info);
  --erp-total: var(--app-success);
  --erp-accent: var(--app-info);
  --erp-accent-bg: var(--app-info-soft);
  --erp-accent-border: var(--app-line);
  --erp-success: var(--app-success);
  --erp-success-bg: var(--app-success-soft);
  --erp-success-border: var(--app-success-line);
  --erp-danger: var(--app-danger);
  --erp-danger-bg: var(--app-danger-soft);
  --erp-danger-border: var(--app-danger-line);
  --erp-warning: var(--app-warning);
  --erp-warning-bg: var(--app-warning-soft);
  --erp-warning-border: var(--app-warning-line);
  --erp-neutral: var(--app-muted);
  --erp-neutral-bg: var(--app-surface);
  --erp-neutral-border: var(--app-line);
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 14px 16px 88px;
  color: var(--erp-text);
  background: var(--erp-bg);
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 12.5px;
  line-height: 1.35;
  border: 1px solid var(--erp-border);
  border-radius: 10px;
  -webkit-font-smoothing: antialiased;
  box-shadow: var(--app-elevation);
}
.erp-financeiro.erp-saida { --erp-total: var(--app-danger); }
.erp-financeiro *, .erp-financeiro *::before, .erp-financeiro *::after { box-sizing: border-box; }
.erp-financeiro button, .erp-financeiro input, .erp-financeiro select { font: inherit; }
.erp-financeiro button { cursor: pointer; }
.erp-financeiro button:disabled { opacity: .42; cursor: not-allowed; }
.erp-financeiro button:focus-visible, .erp-financeiro a:focus-visible, .erp-financeiro input:focus-visible,
.erp-financeiro select:focus-visible, .erp-financeiro [tabindex]:focus-visible { outline: 2px solid var(--app-focus); outline-offset: 2px; }
.erp-financeiro .erp-tela { margin: 0; padding: 0; }
.erp-financeiro.erp-todos { margin: -12px -9px; padding-top: 25px; padding-right: 32px; border-color: rgba(39, 53, 69, 0); }
.erp-financeiro.erp-todos .erp-cabecalho { padding-top: 11px; }
.erp-financeiro.erp-todos .erp-toolbar-esquerda { padding-top: 4px; padding-bottom: 4px; }

/* Abas */
.erp-financeiro .erp-abas { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 0 12px; padding: 4px; border: 1px solid var(--erp-border); border-radius: 7px; background: var(--erp-head); }

/* Cabeçalho: Botão Novo à esquerda e Resumo à direita */
.erp-financeiro .erp-cabecalho {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--erp-border);
}
.erp-financeiro .erp-cabecalho-esquerda {
  display: flex;
  align-items: center;
  gap: 8px;
}
.erp-financeiro.erp-todos .erp-cabecalho-esquerda {
  justify-content: center;
  margin-left: 11px;
  margin-right: 11px;
  padding-left: 8px;
  padding-right: 8px;
}
.erp-financeiro .erp-cabecalho-direita {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: 5.9px;
  margin-right: -7px;
}
.erp-financeiro .erp-resumo-grupo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.erp-financeiro .erp-resumo {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 5px 12px;
  border: 1px solid var(--erp-border);
  border-radius: 6px;
  background: var(--erp-panel);
  white-space: nowrap;
}
.erp-financeiro .erp-resumo > span { color: var(--erp-muted); font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.erp-financeiro .erp-resumo strong { color: var(--erp-total); font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
.erp-financeiro .erp-resumo-entrada { border-color: var(--erp-success-border); background: var(--app-success-soft); }
.erp-financeiro .erp-resumo-entrada strong { color: var(--erp-success); }
.erp-financeiro .erp-resumo-saida { border-color: rgba(214, 22, 46, 1); background: var(--app-danger-soft); }
.erp-financeiro .erp-resumo-saida strong { color: var(--erp-danger); }
.erp-financeiro .erp-resumo-botao { cursor: pointer; font: inherit; color: inherit; transition: filter .15s, box-shadow .15s; }
.erp-financeiro .erp-resumo-botao:hover { filter: brightness(1.06); }
.erp-financeiro .erp-resumo-botao[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--erp-total); }
.erp-financeiro .erp-resumo-receber { border-color: rgba(252, 191, 44, 1); background: var(--app-warning-soft); }
.erp-financeiro .erp-resumo-receber strong { color: var(--app-warning); }
.erp-financeiro .erp-resumo-saida-borda { border-color: var(--erp-danger-border); }
.erp-financeiro .erp-resumo-saida-borda strong { color: var(--erp-danger); }
.erp-financeiro .erp-resumo-saldo { border-color: var(--app-info-line); background: var(--app-info-soft); }
.erp-financeiro .erp-resumo-saldo strong { color: var(--app-info); }

/* Toolbar principal: Busca + Período + Filtros à esquerda | Zoom + Colunas + Imprimir à direita */
.erp-financeiro .erp-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 10px;
  padding: 0;
  background: transparent;
  border: 0;
}
.erp-financeiro .erp-toolbar-esquerda {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.erp-financeiro .erp-toolbar-direita {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* Busca inline na toolbar */
.erp-financeiro .erp-busca-inline {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 210px;
  margin: 0;
  padding: 0;
}
.erp-financeiro .erp-busca-inline > svg {
  position: absolute;
  left: 10px;
  color: var(--erp-muted);
  pointer-events: none;
}
.erp-financeiro .erp-busca-inline input {
  width: 100%;
  height: 32px;
  padding: 0 26px 0 30px;
  color: var(--erp-text);
  background: var(--erp-panel);
  border: 1px solid var(--erp-border-strong);
  border-radius: 5px;
  font-size: 12px;
  transition: border-color .15s, background .15s;
}
.erp-financeiro .erp-busca-inline input::placeholder { color: var(--erp-muted); }
.erp-financeiro .erp-busca-inline input:focus { border-color: var(--erp-blue); background: var(--erp-panel); outline: none; }
.erp-financeiro .erp-busca-limpar {
  position: absolute;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  color: var(--erp-muted);
  background: transparent;
}
.erp-financeiro .erp-busca-limpar:hover { color: var(--erp-text); background: var(--erp-row-hover); }

/* Botões compactos padronizados */
.erp-financeiro .erp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  color: var(--erp-text);
  background: var(--erp-panel);
  border: 1px solid var(--erp-border-strong);
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  transition: background .15s, border-color .15s;
}
.erp-financeiro .erp-btn:hover:not(:disabled) {
  background: var(--erp-row-hover);
  border-color: var(--app-line);
}
.erp-financeiro .erp-btn > svg { flex-shrink: 0; }
.erp-financeiro .erp-btn-primario {
  padding: 0 14px;
  background: var(--app-action);
  border-color: var(--app-action);
  color: var(--app-action-text);
  font-weight: 600;
}
.erp-financeiro .erp-btn-novo {
  margin: 0;
  gap: 6px;
  padding: 0 16px;
  background: var(--app-action);
  border-color: var(--app-action);
  color: var(--app-action-text);
  position: relative;
  overflow: hidden;
  isolation: isolate;
}
.erp-financeiro .erp-btn-novo > svg, .erp-financeiro .erp-btn-novo-texto { position: relative; z-index: 1; }
.erp-financeiro .erp-btn-novo-brilho { position: absolute; inset: -1px; z-index: 0; pointer-events: none; }
.erp-financeiro .erp-btn-primario:hover:not(:disabled) {
  background: var(--app-action-hover);
  border-color: var(--app-action-hover);
}
.erp-financeiro .erp-btn-sutis {
  background: transparent;
  border-color: var(--erp-border);
  color: var(--erp-muted);
  padding: 0 10px;
}
.erp-financeiro .erp-btn-sutis:hover:not(:disabled) {
  color: var(--erp-text);
  background: var(--erp-panel);
}
.erp-financeiro .erp-btn-perigo {
  color: var(--erp-danger);
  border-color: var(--erp-danger-border);
  background: var(--erp-danger-bg);
}
.erp-financeiro .erp-btn-ativo {
  border-color: var(--erp-blue);
  background: var(--erp-accent-bg);
  color: var(--erp-blue);
}
.erp-financeiro .erp-btn-icone { width: 30px; padding: 0; }
.erp-financeiro .erp-contador {
  background: var(--erp-blue);
  border-radius: 9px;
  padding: 0 5px;
  color: var(--app-action-text);
  font-size: 10px;
  font-weight: 700;
}

/* Dropdown de Colunas */
.erp-financeiro .erp-colunas-ancora { position: relative; display: inline-flex; }
.erp-financeiro .erp-colunas-lista {
  position: absolute;
  top: calc(100% + 5px);
  right: 0;
  z-index: 45;
  display: flex;
  flex-direction: column;
  width: 215px;
  max-height: 310px;
  overflow-y: auto;
  padding: 2px 0;
  border: 1px solid var(--erp-border-strong);
  border-radius: 6px;
  background: var(--erp-panel);
  box-shadow: var(--app-elevation-popover);
}
.erp-financeiro .erp-colunas-lista button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 32px;
  padding: 6px 12px;
  border: 0;
  border-bottom: 1px solid var(--erp-border);
  background: transparent;
  color: var(--erp-text);
  font-size: 12px;
  text-align: left;
  transition: background .12s;
}
.erp-financeiro .erp-colunas-lista button:last-child { border-bottom: 0; }
.erp-financeiro .erp-colunas-lista button:hover:not(:disabled) {
  background: var(--erp-accent-bg);
}
.erp-financeiro .erp-colunas-lista button[aria-selected="false"] {
  color: var(--erp-muted);
}
.erp-financeiro .erp-coluna-rotulo {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.erp-financeiro .erp-coluna-olho {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--app-info);
}
.erp-financeiro .erp-colunas-lista button[aria-selected="false"] .erp-coluna-olho {
  color: var(--app-muted);
}

/* Seletor de Período */
.erp-financeiro .erp-periodo { position: relative; display: inline-flex; align-items: center; gap: 6px; }
.erp-financeiro .erp-btn-periodo { padding: 0 11px; gap: 6px; }
.erp-financeiro .erp-navegacao-mes { display: inline-flex; align-items: center; gap: 4px; }
.erp-financeiro .erp-rotulo-periodo { display: block; min-width: 104px; text-align: center; white-space: nowrap; font-size: 12px; font-weight: 600; color: var(--erp-text); }
.erp-financeiro .erp-seletor-mes { position: absolute; z-index: 40; top: calc(100% + 8px); left: 0; width: 276px; padding: 12px; border: 1px solid var(--erp-border-strong); border-radius: 7px; background: var(--erp-panel); box-shadow: var(--app-elevation-popover); }
.erp-financeiro .erp-seletor-cabecalho { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.erp-financeiro .erp-meses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.erp-financeiro .erp-meses button { height: 32px; color: var(--erp-muted); border: 1px solid var(--erp-border); border-radius: 4px; background: var(--erp-row-odd); text-transform: capitalize; font-size: 12px; }
.erp-financeiro .erp-meses button:hover { background: var(--erp-row-hover); color: var(--erp-text); }
.erp-financeiro .erp-meses button[aria-pressed="true"] { color: var(--erp-blue); border-color: var(--erp-blue); background: var(--erp-accent-bg); font-weight: 600; }
.erp-financeiro .erp-seletor-rodape { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
.erp-financeiro .erp-seletor-rodape > span { color: var(--erp-muted); font-size: 11px; }
.erp-financeiro .erp-seletor-rodape .erp-btn { height: 28px; padding: 0 9px; font-size: 11px; }

/* Barra de seleção múltipla e filtros extras */
.erp-financeiro .erp-barra-selecao { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 8px; padding: 6px 10px; border: 1px solid var(--erp-accent-border); border-radius: 6px; background: var(--erp-accent-bg); }
.erp-financeiro .erp-barra-selecao > span { margin-right: auto; color: var(--erp-text); font-size: 12px; font-weight: 600; }
.erp-financeiro .erp-filtros { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; margin: 0 0 10px; background: var(--erp-panel); border: 1px solid var(--erp-border); border-radius: 6px; }
.erp-financeiro .erp-filtros label { min-width: 185px; }
.erp-financeiro .erp-filtros select { width: 100%; height: 32px; background: var(--erp-head); color: var(--erp-text); border: 1px solid var(--erp-border-strong); border-radius: 5px; padding: 0 10px; font-size: 12px; }
.erp-financeiro select option { color: var(--erp-text); background: var(--erp-panel); }
.erp-financeiro .erp-erro { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 8px 0; padding: 9px 12px; border: 1px solid var(--erp-danger-border); border-radius: 6px; color: var(--erp-danger); background: var(--erp-danger-bg); }

/* Tabela compacta */
.erp-financeiro .erp-tabela-container {
  overflow-x: auto;
  border: 1px solid var(--erp-border);
  border-radius: 7px;
  background: var(--erp-row-odd);
  scrollbar-color: var(--erp-border-strong) transparent;
  cursor: grab;
}
.erp-financeiro .erp-tabela-container.erp-arrastando,
.erp-financeiro .erp-tabela-container.erp-arrastando * { cursor: grabbing !important; user-select: none; }
.erp-financeiro .erp-tabela {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
  text-align: left;
  color: var(--erp-text);
}
.erp-financeiro .erp-tabela thead { background: var(--erp-section-head); color: var(--erp-section-text); }
.erp-financeiro .erp-tabela th {
  position: relative;
  height: 36px;
  padding: 0 10px;
  border-bottom: 1px solid var(--erp-border-strong);
  border-right: 1px solid var(--app-line);
  font-weight: 600;
  vertical-align: middle;
}
.erp-financeiro .erp-tabela th.erp-th-acoes { padding: 0 8px; text-align: center; }
.erp-financeiro .erp-tabela-container { max-height: 85dvh; min-height: 60dvh; }
/* Mesmo cabeçalho do Caixa Share em entradas, saídas e holding. */
.erp-financeiro .erp-tabela thead > tr > th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: var(--erp-section-head);
  color: var(--erp-section-text);
}
html:not(.dark) .erp-financeiro .erp-tabela thead > tr > th {
  background: var(--erp-section-head);
  color: var(--erp-section-text);
  border-color: var(--erp-stroke);
}
.erp-financeiro .erp-tabela thead .erp-ordenar,
.erp-financeiro .erp-tabela thead .erp-ordenar > svg,
.erp-financeiro .erp-tabela thead .erp-status-filtro-trigger {
  color: var(--erp-section-text);
}
.erp-financeiro .erp-tabela thead .erp-status-filtro-trigger:hover,
.erp-financeiro .erp-tabela thead .erp-status-filtro-trigger.erp-status-filtro-ativo {
  background: var(--erp-accent-bg);
  color: var(--erp-blue);
}
.erp-financeiro .erp-tabela th:last-child,
.erp-financeiro .erp-tabela td:last-child { border-right: 0; }

.erp-financeiro .erp-ordenar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  width: 100%;
  height: 36px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--erp-text);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: .01em;
  text-align: left;
}
.erp-financeiro .erp-ordenar > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.erp-financeiro .erp-ordenar > svg { color: var(--erp-muted); flex-shrink: 0; }
.erp-financeiro .erp-status-th-conteudo { display: flex; align-items: center; gap: 4px; }
.erp-financeiro .erp-status-th-conteudo .erp-ordenar { flex: 1; min-width: 0; }
.erp-financeiro .erp-status-filtro-anchor { position: relative; z-index: 20; flex: 0 0 auto; }
.erp-financeiro .erp-status-filtro-trigger { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 3px; background: transparent; color: var(--erp-muted); }
.erp-financeiro .erp-status-filtro-trigger:hover, .erp-financeiro .erp-status-filtro-trigger.erp-status-filtro-ativo { background: var(--erp-accent-bg); color: var(--erp-blue); }
.erp-financeiro .erp-status-filtro-menu { position: absolute; top: calc(100% + 5px); left: 0; z-index: 50; width: 185px; max-height: 240px; overflow-y: auto; padding: 4px; border: 1px solid var(--erp-border-strong); border-radius: 6px; background: var(--erp-panel); box-shadow: var(--app-elevation-popover); }
.erp-financeiro .erp-status-filtro-menu button { display: block; width: 100%; min-height: 27px; padding: 4px 8px; border: 0; border-radius: 4px; background: transparent; color: var(--erp-muted); font-size: 11px; text-align: left; }
.erp-financeiro .erp-status-filtro-menu button:hover, .erp-financeiro .erp-status-filtro-menu button[aria-pressed="true"] { background: var(--erp-accent-bg); color: var(--erp-blue); }

.erp-financeiro .erp-redimensionar { position: absolute; right: -3px; top: 0; bottom: 0; z-index: 1; width: 6px; cursor: col-resize; touch-action: none; }
.erp-financeiro .erp-redimensionar:hover { background: var(--app-selected-line); }

/* Células compactas de 1 linha */
.erp-financeiro .erp-tabela td {
  height: 36px;
  padding: 5px 10px;
  border-bottom: 1px solid var(--erp-border);
  border-right: 1px solid var(--erp-border);
  vertical-align: middle;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
}
.erp-financeiro .erp-linha {
  height: 36px;
  cursor: pointer;
  background: var(--erp-row-odd);
  transition: background .12s ease;
}
.erp-financeiro .erp-linha:nth-child(even) { background: var(--erp-row-even); }
.erp-financeiro .erp-linha:hover { background: var(--erp-row-hover); }
.erp-financeiro .erp-linha.erp-linha-selecionada { background: var(--erp-accent-bg); }
.erp-financeiro .erp-linha.erp-linha-aberta { background: var(--erp-row-hover); }
.erp-financeiro .erp-linha.erp-linha-aberta > td { background: var(--erp-row-hover); }

.erp-financeiro .erp-descricao {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  color: var(--erp-text);
}
.erp-financeiro .erp-td-data {
  color: var(--erp-muted);
  font-variant-numeric: tabular-nums;
}
.erp-financeiro .erp-tabela .erp-documento {
  color: var(--erp-muted);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
}
.erp-financeiro .erp-aeronave {
  font-weight: 600;
  color: var(--erp-text);
}

/* Coluna de ações / checkbox alinhada */
.erp-financeiro .erp-tabela td.erp-td-acoes {
  padding: 0 6px;
  overflow: visible;
}
.erp-financeiro .erp-celula-selecao {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}
.erp-financeiro .erp-expandir {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 24px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  color: var(--erp-muted);
  background: transparent;
}
.erp-financeiro .erp-expandir:hover { color: var(--erp-text); }
.erp-financeiro .erp-expandir svg { transition: transform .15s; }
.erp-financeiro .erp-expandir[aria-expanded="true"] svg { transform: rotate(90deg); }

.erp-financeiro .erp-checkbox { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px; flex-shrink: 0; cursor: pointer; }
.erp-financeiro .erp-checkbox input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
.erp-financeiro .erp-checkbox > span { display: flex; align-items: center; justify-content: center; width: 15px; height: 15px; border: 1px solid var(--erp-border-strong); border-radius: 3px; color: transparent; background: var(--erp-panel); }
.erp-financeiro .erp-checkbox input:checked + span, .erp-financeiro .erp-checkbox input:indeterminate + span { color: var(--app-action-text); border-color: var(--erp-blue); background: var(--erp-blue); }
.erp-financeiro .erp-checkbox-traco { width: 8px; height: 2px; background: currentColor; }

.erp-financeiro .erp-botao-menu { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 24px; padding: 0; border: 0; border-radius: 4px; color: var(--erp-muted); background: transparent; }
.erp-financeiro .erp-botao-menu:hover { color: var(--erp-text); background: var(--erp-row-hover); }

/* Badges de status compactos */
.erp-financeiro .erp-status {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  max-width: 100%;
  height: 21px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 0 7px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.erp-financeiro .erp-status-sucesso { color: var(--erp-success); background: var(--erp-success-bg); border-color: var(--erp-success-border); }
.erp-financeiro .erp-status-entrada { color: hsl(144 62% 32%); background: hsl(144 80% 43% / .14); border-color: hsl(144 80% 43% / .38); }
.dark .erp-financeiro .erp-status-entrada { color: hsl(144 80% 50%); }
.erp-financeiro .erp-status-pendente { color: var(--erp-warning); background: var(--erp-warning-bg); border-color: var(--erp-warning-border); }
.erp-financeiro .erp-status-atrasado { color: var(--erp-danger); background: var(--erp-danger-bg); border-color: var(--erp-danger-border); }
.erp-financeiro .erp-status-aguardando { color: var(--erp-accent); background: var(--erp-accent-bg); border-color: var(--erp-accent-border); }
.erp-financeiro .erp-status-cancelado { color: var(--erp-neutral); background: var(--erp-neutral-bg); border-color: var(--erp-neutral-border); }

.erp-financeiro .erp-valor {
  text-align: right;
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--erp-text);
}

/* Linha expandida (Detalhes e Anexos) */
.erp-financeiro .erp-linha-detalhes > td { padding: 0 !important; white-space: normal; background: var(--erp-head); height: auto; }
.erp-financeiro .erp-detalhes {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(320px, 1.4fr);
  gap: 12px;
  padding: 12px 14px;
  border-top: 1px solid var(--erp-border);
}
.erp-financeiro .erp-detalhes-campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 10px 14px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--erp-border);
  border-radius: 7px;
  background: var(--erp-panel);
}
.erp-financeiro .erp-detalhes-campos > div { min-width: 0; }
.erp-financeiro .erp-detalhes-obs-wrap { grid-column: 1 / -1; }
.erp-financeiro .erp-detalhes dt { margin-bottom: 2px; color: var(--erp-muted); font-size: 10.5px; text-transform: uppercase; letter-spacing: .03em; }
.erp-financeiro .erp-detalhes dd { margin: 0; color: var(--erp-text); font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
.erp-financeiro .erp-observacoes { white-space: pre-wrap; }
.erp-financeiro .erp-anexos {
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--erp-border);
  border-radius: 7px;
  background: var(--erp-panel);
}
.erp-financeiro .erp-anexos-cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; color: var(--erp-text); font-size: 12px; }
.erp-financeiro .erp-anexos-cabecalho span { color: var(--erp-muted); font-size: 11px; }
.erp-financeiro .erp-anexos-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
.erp-financeiro .erp-anexo-card { min-width: 0; overflow: hidden; border: 1px solid var(--erp-border-strong); border-radius: 6px; background: var(--erp-head); transition: border-color .15s; }
.erp-financeiro .erp-anexo-card:hover { border-color: var(--erp-blue); }
.erp-financeiro .erp-anexo-link, .erp-financeiro .erp-anexo-indisponivel { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; height: 42px; padding: 4px 10px; border: 0; background: transparent; color: var(--erp-blue); font: inherit; text-align: left; text-decoration: none; }
.erp-financeiro .erp-anexo-link svg, .erp-financeiro .erp-anexo-indisponivel svg { flex: 0 0 auto; }
.erp-financeiro .erp-anexo-indisponivel { color: var(--erp-muted); cursor: default; }
.erp-financeiro .erp-anexo-nome { min-width: 0; overflow: hidden; color: var(--erp-text); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.erp-financeiro .erp-th-arrastada { opacity: .45; }
.erp-financeiro .erp-ordenar[draggable="true"] { cursor: grab; }
.erp-financeiro .erp-anexo-tentar { display: inline-flex; padding: 0; border: 0; color: var(--erp-blue); background: transparent; }
.erp-financeiro .erp-anexos-vazio { margin: 0; padding: 6px 0; color: var(--erp-muted); font-size: 11.5px; }

/* Rodapé da tabela */
.erp-financeiro .erp-tabela tfoot { background: var(--erp-head); }
.erp-financeiro .erp-tabela tfoot td {
  height: 32px;
  padding: 4px 10px;
  border-bottom: 0;
  border-top: 1px solid var(--erp-border-strong);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .03em;
  color: var(--erp-muted);
}
.erp-financeiro .erp-tabela tfoot .erp-total-rodape {
  color: var(--erp-total);
  text-align: right;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.erp-financeiro .erp-tabela .erp-estado { text-align: center; padding: 36px 16px; color: var(--erp-muted); height: auto; }
.erp-financeiro .erp-estado > svg { display: inline-block; vertical-align: middle; margin-right: 8px; }

/* Rodapé inferior com paginação completa */
.erp-financeiro .erp-rodape {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  padding: 2px 4px;
  color: var(--erp-muted);
  font-size: 11.5px;
}
.erp-financeiro .erp-rodape-info, .erp-financeiro .erp-paginacao { display: flex; align-items: center; gap: 8px; }
.erp-financeiro .erp-paginacao-controles { display: inline-flex; align-items: center; gap: 2px; }
.erp-financeiro .erp-pagina-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--erp-text);
}
.erp-financeiro .erp-pagina-btn:hover:not(:disabled) { background: var(--erp-row-hover); }
.erp-financeiro .erp-por-pagina {
  position: relative;
  display: inline-flex;
  align-items: center;
  margin-left: 2px;
}
.erp-financeiro .erp-por-pagina select {
  appearance: none;
  height: 26px;
  border: 1px solid var(--erp-border);
  border-radius: 4px;
  padding: 0 20px 0 8px;
  background: var(--erp-panel);
  color: var(--erp-text);
  font-size: 11.5px;
  cursor: pointer;
}
.erp-financeiro .erp-por-pagina > svg {
  position: absolute;
  right: 6px;
  color: var(--erp-muted);
  pointer-events: none;
}
.erp-financeiro .erp-barra { color: var(--app-line); }
.erp-financeiro .erp-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
.erp-financeiro .erp-relatorio-impressao { display: none; }
.erp-financeiro .erp-girando { animation: erp-girar 1s linear infinite; }
@keyframes erp-girar { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .erp-financeiro *, .erp-financeiro *::before, .erp-financeiro *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition: none !important; }
}
@media (max-width: 1100px) {
  .erp-financeiro .erp-detalhes { grid-template-columns: minmax(0, 1fr); }
  .erp-financeiro .erp-toolbar-direita { margin-left: 0; }
}
@media (max-width: 640px) {
  .erp-financeiro { padding: 10px 10px 88px; }
  .erp-financeiro .erp-cabecalho-esquerda,
  .erp-financeiro .erp-cabecalho-direita,
  .erp-financeiro .erp-toolbar-esquerda,
  .erp-financeiro .erp-toolbar-direita { width: 100%; }
  .erp-financeiro .erp-cabecalho-direita,
  .erp-financeiro .erp-toolbar-direita { justify-content: flex-start; margin-left: 0; }
  .erp-financeiro .erp-busca-inline { width: 100%; }
  .erp-financeiro .erp-detalhes-campos { grid-template-columns: minmax(0, 1fr); }
}
@media print {
  body:has(.erp-financeiro) * { visibility: hidden !important; }
  .erp-financeiro .erp-tela { display: none !important; }
  .erp-financeiro .erp-relatorio-impressao, .erp-financeiro .erp-relatorio-impressao * { visibility: visible !important; }
  .erp-financeiro .erp-relatorio-impressao { display: block !important; position: absolute; inset: 0 auto auto 0; width: 100%; color: #000; background: #fff; font: 11px Arial, sans-serif; }
  .erp-financeiro .erp-relatorio-impressao h1 { margin: 0 0 12px; font-size: 18px; }
  .erp-financeiro .erp-relatorio-impressao p { margin: 4px 0; }
  .erp-financeiro .erp-relatorio-impressao table { width: 100%; margin-top: 14px; border-collapse: collapse; }
  .erp-financeiro .erp-relatorio-impressao th, .erp-financeiro .erp-relatorio-impressao td { padding: 5px 6px; border-bottom: 1px solid #ccc; text-align: left; }
  .erp-financeiro .erp-relatorio-impressao .erp-direita { text-align: right; white-space: nowrap; }
  .erp-financeiro .erp-relatorio-impressao tfoot { font-weight: 700; }
  .erp-financeiro .erp-relatorio-impressao tr { break-inside: avoid; }
  @page { size: A4 landscape; margin: 12mm; }
}
`;
