import type { TrainingProcess } from "@/types/treinamento";

export const holdingFlow: TrainingProcess = {
  id: "holding",
  eyebrow: "Holding",
  title: "Fluxo financeiro da Holding",
  description: "Conta conjunta da Holding: solicitação direta, pagamento, comprovante na baixa e prestação automática aos cotistas.",
  nodes: [
    { id: "expense", title: "Criar despesa da Holding", department: "Holding", summary: "Despesa administrada pela conta conjunta", type: "activity", icon: "holding", position: { x: 40, y: 100 }, details: { objective: "Criar a despesa destinada à Holding.", responsible: "Área responsável", instructions: ["Identificar a Holding.", "Informar a despesa."], information: ["Holding", "Cotistas", "Conta conjunta", "Descrição", "Valor"], rules: ["A Holding possui fluxo financeiro próprio.", "A conta conjunta administra o pagamento da Holding."], after: "A solicitação segue por envio direto." } },
    { id: "direct", title: "Envio direto", department: "Financeiro Master", summary: "Sem envio por e-mail", type: "activity", icon: "send", position: { x: 260, y: 100 }, details: { objective: "Encaminhar a solicitação sem e-mail.", responsible: "Financeiro Master", instructions: ["Usar o fluxo de solicitação por envio direto."], information: ["Solicitação", "Despesa"], rules: ["Não existe necessidade de enviar a solicitação por e-mail."], after: "O Financeiro Master recebe a solicitação." } },
    { id: "receive", title: "Receber solicitação", department: "Financeiro Master", summary: "Pagamento autorizado", type: "activity", icon: "finance", position: { x: 480, y: 100 }, details: { objective: "Receber a solicitação de pagamento.", responsible: "Financeiro Master", instructions: ["Conferir os dados da solicitação."], information: ["Holding", "Sócio", "Valor"], rules: ["A solicitação é exclusiva da Holding."], after: "O pagamento é efetuado." } },
    { id: "pay", title: "Efetuar pagamento", department: "Financeiro Master", summary: "Pagar a despesa da Holding", type: "completion", icon: "payment", position: { x: 700, y: 100 }, details: { objective: "Efetuar o pagamento da despesa.", responsible: "Financeiro Master", instructions: ["Efetuar o pagamento.", "Avançar para a baixa."], information: ["Valor", "Data", "Forma de pagamento"], rules: ["Adicionar o comprovante no momento da baixa."], after: "A baixa dispara o e-mail automático." }, highlight: "warning" },
    { id: "proof", title: "Baixa com comprovante", department: "Financeiro Master", summary: "Anexar o comprovante durante a baixa", type: "approval", icon: "receipt", position: { x: 920, y: 100 }, highlight: "danger", details: { objective: "Registrar a baixa e anexar o comprovante.", responsible: "Financeiro Master", instructions: ["Realizar a baixa.", "Adicionar o comprovante."], information: ["Comprovante", "Data do pagamento", "Valor pago"], rules: ["A inclusão do comprovante é o evento que dispara o envio automático da prestação de contas."], after: "O sistema envia o e-mail aos sócios da Holding." } },
    { id: "email", title: "Prestação automática aos sócios", department: "Holding", summary: "E-mail enviado pela Holding ao sócio", type: "completion", icon: "mail", position: { x: 1140, y: 100 }, highlight: "success", details: { objective: "Entregar a prestação de contas aos sócios da Holding.", responsible: "Sistema", instructions: ["Confirmar os dados enviados."], information: ["Identificação da Holding", "Identificação do sócio", "Descrição da despesa", "Valor pago", "Data do pagamento", "Demonstrativo", "Comprovante"], rules: ["O e-mail depende da baixa com comprovante.", "Sócios pertencem à Holding."], after: "A movimentação fica registrada." } },
  ],
  edges: [
    { id: "holding-1", source: "expense", target: "direct" },
    { id: "holding-2", source: "direct", target: "receive" },
    { id: "holding-3", source: "receive", target: "pay" },
    { id: "holding-4", source: "pay", target: "proof", label: "Baixa", kind: "warning" },
    { id: "holding-5", source: "proof", target: "email", label: "Comprovante anexado", kind: "success" },
  ],
};
