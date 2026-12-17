import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StepWizard, StepWizardStep } from "../src/components/ui/gooseui-step-wizard.tsx";
const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const ficha = ler("../src/components/agendamento/FichaAgendaOperacional.tsx");
const checklist = ler("../src/components/agendamento/ChecklistPreVoo.tsx");
const preparacao = ler("../src/components/preparacao/PreparacaoVoo.tsx");
const stepWizard = ler("../src/components/ui/gooseui-step-wizard.tsx");
const preparacaoCss = ler("../src/components/preparacao/preparacao.css");
test("StepWizard mostra a pergunta ativa e colore o número de uma etapa respondida", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      StepWizard,
      null,
      React.createElement(
        StepWizardStep,
        { title: "Fornecedor de abastecimento", answered: true },
        React.createElement("p", null, "Selecionar local de abastecimento"),
      ),
      React.createElement(StepWizardStep, { title: "Contato e preços" }),
    ),
  );
  assert.match(html, /Fornecedor de abastecimento/);
  assert.match(html, /Selecionar local de abastecimento/);
  assert.match(html, /border-emerald-500 bg-emerald-500 text-white/);
  assert.match(html, /Etapa 1 de 2/);
});
test("mobile abre diálogo, desktop mantém checklist inline e ordem das etapas", () => {
  assert.match(ficha, /<Dialog[\s\S]*checklistDialogOpen/);
  assert.match(ficha, /if \(mobile\) setChecklistDialogOpen\(true\)/);
  assert.match(ficha, /data-checklist-inline/);
  assert.match(ficha, /agenda-checklist-mobile/);
  assert.match(ficha, /<MotionButton/);
  assert.match(ficha, /1\. Coordenação e solo[\s\S]*2\. Aeronave[\s\S]*pendenciasChecklist > 0[\s\S]*3\. Pendências/);
  assert.doesNotMatch(ficha, /Abastecimento destino/);
  assert.match(preparacao, /role="tablist" aria-label="Etapas do checklist da aeronave"/);
  assert.match(preparacao, /role="tab"[\s\S]*aria-selected=\{ativa\}/);
  assert.doesNotMatch(preparacao, /Progresso dos checks|percentualCheck/);
  assert.match(preparacao, /const answered = respondida\(i\)/);
  assert.match(preparacao, /resposta !== 'PENDENTE'/);
  assert.match(preparacao, /from "@\/components\/ui\/gooseui-step-wizard"/);
  assert.match(preparacaoCss, /\.dark \.pv select[\s\S]*color-scheme: dark/);
  assert.match(preparacaoCss, /\.dark \.pv select option[\s\S]*background-color: hsl\(var\(--background\)\)/);
  assert.doesNotMatch(checklist, /PesoBalanceamentoFicha/);
});
test("origem e destino usam escala própria, sem sobrescrever o checklist da origem", () => {
  assert.match(preparacao, /i\.id === 'abastecimento'[\s\S]*?content: renderAbastecimento\(eOrigem\)/);
  assert.match(preparacao, /aba === 'combustivel'\) return 'coordenacao'/);
  assert.match(preparacao, /buscarAbastecimentoOpcoes\(\)/);
  assert.match(preparacao, /destinoSelecionado && combustivelDestinoServico/);
  assert.match(preparacao, /<StepWizard[\s\S]*transition="slide"/);
  assert.match(preparacao, /selecionar\(combustivelDestinoServico, id\)/);
  assert.match(preparacao, /listaCombustivel\.find\(\(fornecedor\) => String\(fornecedor\.id\) === id\)/);
  const inicioFornecedorDestino = preparacao.indexOf('aria-label="Fornecedor de abastecimento no destino"');
  const fimFornecedorDestino = preparacao.indexOf('{/* Card expansível inline: Reservas de Hotel (Destino) */}', inicioFornecedorDestino);
  const checklistFornecedorDestino = preparacao.slice(inicioFornecedorDestino, fimFornecedorDestino);
  assert.ok(inicioFornecedorDestino >= 0 && fimFornecedorDestino > inicioFornecedorDestino);
  assert.match(checklistFornecedorDestino, /fornecedoresCombustivel/);
  assert.match(checklistFornecedorDestino, /fornecedoresCombustivelOrdenados\.map/);
  assert.doesNotMatch(checklistFornecedorDestino, /\.filter\(\(fornecedor\)/);
  assert.doesNotMatch(checklistFornecedorDestino, /opcoes\.fornecedores/);
  assert.match(checklistFornecedorDestino, /fornecedores_combustivel/);
  assert.match(preparacao, /id: `\$\{eHotel\.id\}:COMBUSTIVEL`/);
  assert.match(preparacao, /function garantirServicoCombustivel[\s\S]*escala\.servicos\.push/);
  assert.match(preparacao, /Preço AVGAS[\s\S]*?preco_avgas/);
  assert.match(preparacao, /Preço JET A-1[\s\S]*?preco_jet/);
  assert.match(preparacao, /campo\('Observação', combustivelDestinoServico\.observacao/);
  assert.doesNotMatch(preparacao, /renderAbastecimento\(eAtual\)/);
  assert.match(preparacao, /destinoSelecionado && eHotel && hotelServico/);
  assert.match(preparacao, /destinoSelecionado && eHotel && hangarServico/);
  assert.match(preparacao, /title="Reserva de hotel"[\s\S]*id: 'dados-hotel'[\s\S]*id: 'confirmacao-hotel'/);
  assert.match(preparacao, /title="Hangar e apoio de solo"[\s\S]*id: 'cadastro-hangar'[\s\S]*id: 'servicos-solo'/);
  assert.match(preparacao, /if \(local\.id === eOrigem\?\.id\) d\.itens\.abastecimento/);
  assert.match(preparacao, /escala_id: local\.id/);
  assert.match(preparacao, /mostrarPendencias && pendencias > 0/);
  assert.match(stepWizard, /answered[\s\S]*border-emerald-500 bg-emerald-500 text-white/);
  assert.match(stepWizard, /currentIndex \+ 1/);
});
