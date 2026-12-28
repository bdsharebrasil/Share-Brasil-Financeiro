import type { PermissionRow, TrainingProcess } from "@/types/treinamento";

export const fuelFlow: TrainingProcess = {
  id: "abastecimento",
  eyebrow: "Financeiro",
  title: "Fluxo financeiro — abastecimento",
  description: "Abastecimentos cadastrados no checklist seguem como pendências e são atualizados no registro existente.",
  nodes: [
    { id: "registered", title: "Abastecimento registrado", department: "Coordenação", summary: "Cadastro feito no checklist pré-voo", type: "activity", icon: "fuel", position: { x: 40, y: 90 }, details: { objective: "Criar a referência do abastecimento.", responsible: "Coordenação", instructions: ["Registrar o abastecimento durante o checklist."], information: ["Operação", "Voo", "Dados do abastecimento"], rules: ["O abastecimento precisa estar efetivamente cadastrado no sistema."], after: "Ele aparece como pendência para o Financeiro." } },
    { id: "pending", title: "Pendência financeira", department: "Financeiro", summary: "Registro disponível para tratamento", type: "activity", icon: "receipt", position: { x: 260, y: 90 }, details: { objective: "Localizar o registro já existente.", responsible: "Financeiro", instructions: ["Buscar o abastecimento pela operação e pelo voo."], information: ["Voo de origem", "Registro salvo"], rules: ["Não criar um novo registro.", "Não perder o vínculo com o voo."], after: "Os dados necessários são completados." } },
    { id: "receive", title: "Receber registro", department: "Financeiro", summary: "Consulta o abastecimento existente", type: "activity", icon: "finance", position: { x: 480, y: 90 }, details: { objective: "Abrir o registro correto no sistema.", responsible: "Financeiro", instructions: ["Selecionar o abastecimento pendente."], information: ["Dados existentes", "Operação vinculada"], rules: ["A origem precisa permanecer identificada."], after: "A nota fiscal e os documentos podem ser preenchidos." } },
    { id: "complete", title: "Completar documentos", department: "Financeiro", summary: "Nota fiscal, boleto e comprovantes", type: "activity", icon: "checklist", position: { x: 700, y: 90 }, details: { objective: "Completar todas as informações financeiras.", responsible: "Financeiro", instructions: ["Preencher a nota fiscal.", "Adicionar boleto e documentos correspondentes.", "Conferir valores e vínculo."], information: ["Nota fiscal", "Boleto", "Documentos"], rules: ["O envio não pode ocorrer com informações incompletas."], after: "O abastecimento existente é atualizado." } },
    { id: "update", title: "Atualizar abastecimento", department: "Financeiro", summary: "Salvar no mesmo registro", type: "completion", icon: "approval", position: { x: 920, y: 90 }, details: { objective: "Atualizar o abastecimento já registrado.", responsible: "Financeiro", instructions: ["Salvar os dados no registro original."], information: ["Todos os documentos", "Dados da despesa"], rules: ["Não duplicar registros."], after: "A despesa é encaminhada ao cliente." } },
    { id: "customer", title: "Encaminhar ao cliente", department: "Cliente", summary: "Despesa disponível para cobrança", type: "completion", icon: "customer", position: { x: 1140, y: 90 }, highlight: "success", details: { objective: "Enviar a despesa ao cliente.", responsible: "Financeiro", instructions: ["Encaminhar o abastecimento vinculado ao voo."], information: ["Identificação do cliente", "Voo", "Documentos"], rules: ["Somente abastecimentos cadastrados podem ser enviados."], after: "A despesa entra na triagem financeira." } },
  ],
  edges: [
    { id: "fuel-1", source: "registered", target: "pending" },
    { id: "fuel-2", source: "pending", target: "receive" },
    { id: "fuel-3", source: "receive", target: "complete" },
    { id: "fuel-4", source: "complete", target: "update" },
    { id: "fuel-5", source: "update", target: "customer", kind: "success" },
  ],
};

export const travelExpenseFlow: TrainingProcess = {
  id: "despesas-viagem",
  eyebrow: "Financeiro",
  title: "Despesas de viagem dos tripulantes",
  description: "Relatório, conferência, aprovação final, pagamento e atualização do histórico.",
  nodes: [
    { id: "start", title: "Tripulante inicia relatório", department: "Tripulantes", summary: "Despesas registradas pelo tripulante", type: "activity", icon: "receipt", position: { x: 40, y: 100 }, details: { objective: "Iniciar o relatório de despesas de viagem.", responsible: "Tripulante", instructions: ["Adicionar despesas.", "Anexar comprovantes.", "Informar valores, datas e descrições."], information: ["Valores", "Datas", "Descrições", "Comprovantes"], rules: ["Os dados devem representar os registros reais."], after: "O relatório segue para o Financeiro." } },
    { id: "finance-check", title: "Financeiro confere", department: "Financeiro", summary: "Finalização antes da aprovação", type: "activity", icon: "finance", position: { x: 260, y: 100 }, details: { objective: "Conferir e finalizar o preenchimento.", responsible: "Financeiro", instructions: ["Validar dados.", "Completar o preenchimento.", "Encaminhar ao Tripulante para aprovação."], information: ["Relatório completo", "Comprovantes"], rules: ["A aprovação é feita pelo próprio Tripulante."], after: "O Tripulante recebe o relatório para revisão." } },
    { id: "crew-approval", title: "Tripulante confere a despesa", department: "Tripulantes", summary: "Revisão criteriosa antes da aprovação", type: "approval", icon: "approval", position: { x: 480, y: 100 }, highlight: "warning", details: { objective: "Conferir cuidadosamente todos os dados da despesa.", responsible: "Tripulante", instructions: ["Conferir valores.", "Conferir datas.", "Conferir descrições.", "Conferir comprovantes.", "Solicitar correção se encontrar divergência.", "Confirmar somente quando tudo estiver correto."], information: ["Relatório completo", "Comprovantes"], rules: ["Após a confirmação final, não é possível solicitar ajuste pelo fluxo normal."], after: "A confirmação segue para decisão: solicitar correção ou aprovar." } },
    { id: "review-result", title: "Está tudo correto?", department: "Tripulantes", summary: "Decisão após conferência da despesa", type: "decision", icon: "branch", position: { x: 700, y: 100 }, details: { objective: "Definir se a despesa pode ser aprovada.", responsible: "Tripulante", instructions: ["Se houver divergência, encaminhar para correção.", "Se todos os dados estiverem corretos, confirmar a aprovação."], information: ["Valores", "Datas", "Descrições", "Comprovantes"], rules: ["A solicitação de correção precisa acontecer antes da aprovação final."], after: "A despesa volta ao Financeiro para correção ou segue aprovada ao cliente." } },
    { id: "correction", title: "Corrigir relatório", department: "Financeiro", summary: "Ajustar divergências apontadas", type: "activity", icon: "checklist", position: { x: 920, y: 250 }, details: { objective: "Corrigir as informações indicadas pelo Tripulante.", responsible: "Financeiro", instructions: ["Revisar a divergência informada.", "Corrigir o relatório.", "Encaminhar novamente para conferência do Tripulante."], information: ["Divergência", "Relatório", "Comprovantes"], rules: ["O Tripulante precisa aprovar somente após conferir a versão corrigida."], after: "O relatório retorna à conferência do Tripulante." } },
    { id: "customer", title: "Financeiro envia ao cliente", department: "Financeiro", summary: "Despesa aprovada encaminhada", type: "activity", icon: "customer", position: { x: 920, y: 50 }, details: { objective: "Encaminhar a despesa aprovada ao cliente.", responsible: "Financeiro", instructions: ["Enviar o relatório aprovado para cobrança."], information: ["Cliente", "Relatório aprovado"], rules: ["A aprovação do Tripulante deve estar finalizada."], after: "O Financeiro Master recebe a conta a pagar do reembolso." } },
    { id: "payable", title: "Contas a pagar do reembolso", department: "Financeiro Master", summary: "Recebimento da obrigação do Tripulante", type: "activity", icon: "receipt", position: { x: 1140, y: 50 }, details: { objective: "Receber a conta a pagar referente ao reembolso do Tripulante.", responsible: "Financeiro Master", instructions: ["Receber a obrigação.", "Programar o pagamento."], information: ["Valor", "Beneficiário", "Dados bancários"], rules: ["A obrigação segue após o processamento da despesa."], after: "O Master efetua o pagamento e realiza a baixa." } },
    { id: "payment", title: "Pagamento e baixa", department: "Financeiro Master", summary: "Pagar o reembolso e registrar a baixa", type: "completion", icon: "payment", position: { x: 1360, y: 50 }, details: { objective: "Pagar o reembolso do Tripulante e concluir a baixa.", responsible: "Financeiro Master", instructions: ["Efetuar o pagamento.", "Realizar a baixa da obrigação."], information: ["Comprovante", "Data", "Valor"], rules: ["Somente o Financeiro Master realiza o pagamento e a baixa do reembolso."], after: "O histórico financeiro do Tripulante é atualizado." } },
    { id: "history", title: "Atualizar histórico financeiro", department: "Financeiro Master", summary: "Movimentação do Tripulante registrada", type: "completion", icon: "history", position: { x: 1580, y: 50 }, highlight: "success", details: { objective: "Atualizar o histórico financeiro do Tripulante.", responsible: "Financeiro Master", instructions: ["Registrar a movimentação correspondente ao pagamento e à baixa."], information: ["Pagamento", "Baixa", "Data"], rules: ["Preservar o vínculo da despesa ao atualizar o histórico."], after: "O processo fica concluído no histórico financeiro." } },
  ],
  edges: [
    { id: "travel-1", source: "start", target: "finance-check" },
    { id: "travel-2", source: "finance-check", target: "crew-approval" },
    { id: "travel-3", source: "crew-approval", target: "review-result" },
    { id: "travel-3a", source: "review-result", target: "customer", label: "Tudo correto", kind: "success" },
    { id: "travel-3b", source: "review-result", target: "correction", label: "Pedir correção", kind: "warning" },
    { id: "travel-3c", source: "correction", target: "crew-approval", label: "Revisar novamente" },
    { id: "travel-4", source: "customer", target: "payable" },
    { id: "travel-5", source: "payable", target: "payment" },
    { id: "travel-6", source: "payment", target: "history", kind: "success" },
  ],
};

export const expenseTriageFlow: TrainingProcess = {
  id: "triagem",
  eyebrow: "Financeiro",
  title: "Triagem das despesas de clientes",
  description: "Financeiro e Operações filtram todas as despesas antes do encaminhamento ao cliente.",
  nodes: [
    { id: "triage", title: "Triagem Financeiro + Operações", department: "Financeiro", summary: "Filtrar a despesa antes do envio ao cliente", type: "decision", icon: "branch", position: { x: 40, y: 130 }, details: { objective: "Identificar corretamente a natureza da despesa antes do encaminhamento.", responsible: "Financeiro e Operações", instructions: ["Analisar a despesa.", "Definir pagamento direto ou reembolso à Share Brasil."], information: ["Natureza", "Cliente", "Despesa"], rules: ["Toda despesa que chega para o cliente deve passar pelo filtro de Financeiro e Operações."], after: "A solicitação segue como envio direto ou despesa de reembolso." } },
    { id: "direct-request", title: "Pagamento direto", department: "Financeiro", summary: "Não é reembolso", type: "activity", icon: "payment", position: { x: 300, y: 20 }, details: { objective: "Encaminhar uma solicitação de pagamento direto.", responsible: "Financeiro", instructions: ["Identificar cliente e despesa.", "Criar o envio direto.", "Acompanhar o pagamento."], information: ["Cliente", "Despesa", "Status"], rules: ["Usar esta rota quando não houver reembolso."], after: "O pagamento é acompanhado pelo Financeiro." } },
    { id: "direct-track", title: "Acompanhar pagamento", department: "Financeiro", summary: "Status até a confirmação", type: "completion", icon: "checklist", position: { x: 560, y: 20 }, highlight: "success", details: { objective: "Acompanhar o resultado do envio direto.", responsible: "Financeiro", instructions: ["Confirmar o pagamento.", "Registrar o andamento."], information: ["Status", "Comprovante"], rules: ["Manter identificação do cliente e da despesa."], after: "A despesa fica atualizada." } },
    { id: "reimburse", title: "Despesa de reembolso", department: "Financeiro", summary: "Reembolso à Share Brasil", type: "activity", icon: "receipt", position: { x: 300, y: 250 }, details: { objective: "Gerar uma despesa de reembolso.", responsible: "Financeiro", instructions: ["Gerar a despesa de reembolso.", "Encaminhar para programação de pagamento."], information: ["Destinatário Share Brasil", "Valor", "Despesa"], rules: ["Usar esta rota quando houver reembolso à Share Brasil."], after: "O Financeiro Master recebe a obrigação." } },
    { id: "master-reimburse", title: "Financeiro Master paga", department: "Financeiro Master", summary: "Pagamento e baixa de entrada e saída", type: "completion", icon: "payment", position: { x: 560, y: 250 }, details: { objective: "Efetuar o pagamento do reembolso.", responsible: "Financeiro Master", instructions: ["Receber a obrigação.", "Efetuar o pagamento.", "Registrar baixa de entrada e saída."], information: ["Valor", "Comprovante", "Data"], rules: ["Despesas de reembolso são responsabilidade exclusiva do Master."], after: "A baixa correspondente é concluída." } },
  ],
  edges: [
    { id: "triage-1", source: "triage", target: "direct-request", label: "Pagamento direto", kind: "success" },
    { id: "triage-2", source: "direct-request", target: "direct-track" },
    { id: "triage-3", source: "triage", target: "reimburse", label: "Reembolso", kind: "warning" },
    { id: "triage-4", source: "reimburse", target: "master-reimburse" },
  ],
};

export const permissionRows: PermissionRow[] = [
  { action: "Dar baixa em despesa de cliente direto em aberto", financeiro: "allowed", master: "allowed", note: "Ambos podem atuar enquanto estiver em aberto no centro de custo." },
  { action: "Editar despesa de cliente direto em aberto", financeiro: "allowed", master: "allowed", note: "Não confundir edição com aprovação ou pagamento." },
  { action: "Dar baixa em despesa Share em aberto", financeiro: "denied", master: "allowed", note: "Responsabilidade exclusiva do Financeiro Master." },
  { action: "Editar despesa Share em aberto", financeiro: "denied", master: "allowed", note: "Responsabilidade exclusiva do Financeiro Master." },
  { action: "Dar baixa em despesa de reembolso", financeiro: "denied", master: "allowed", note: "Responsabilidade exclusiva do Financeiro Master." },
  { action: "Editar despesa de reembolso", financeiro: "denied", master: "allowed", note: "Responsabilidade exclusiva do Financeiro Master." },
  { action: "Corrigir despesas já pagas", financeiro: "denied", master: "allowed", note: "Somente o Financeiro Master pode corrigir uma despesa já paga." },
];
