import type { TrainingProcess } from "@/types/treinamento";

export const operationalOverview: TrainingProcess = {
  id: "visao-geral",
  eyebrow: "Visão macro",
  title: "Como a operação da Share Brasil se conecta",
  description: "Uma solicitação do cliente atravessa coordenação, tripulação e áreas financeiras até chegar aos cotistas.",
  nodes: [
    {
      id: "cliente", title: "Cliente", department: "Cliente", summary: "Solicita voos e despesas", type: "activity", icon: "customer",
      position: { x: 40, y: 180 },
      details: { objective: "Iniciar uma solicitação operacional.", responsible: "Cliente", instructions: ["Informar a necessidade do voo e os dados solicitados."], information: ["Destino", "Datas", "Passageiros"], rules: ["A solicitação deve ser registrada antes da operação."], after: "A Coordenação analisa o pedido." },
    },
    {
      id: "coordenacao", title: "Coordenação", department: "Coordenação", summary: "Análise, preparação e acompanhamento", type: "activity", icon: "approval",
      position: { x: 300, y: 180 },
      details: { objective: "Transformar a solicitação em uma operação segura.", responsible: "Coordenação", instructions: ["Analisar", "Agendar", "Preparar", "Acompanhar", "Encerrar"], information: ["Dados da solicitação", "Pendências operacionais"], rules: ["Jornada e operação são encerramentos distintos."], after: "A operação é transferida para a tripulação quando iniciada." },
    },
    {
      id: "tripulacao", title: "Tripulantes", department: "Tripulantes", summary: "Execução e registros da viagem", type: "shared", icon: "people",
      position: { x: 560, y: 50 },
      details: { objective: "Executar o voo e registrar despesas da viagem.", responsible: "Tripulantes", instructions: ["Executar a operação.", "Atualizar horários compartilhados.", "Iniciar e conferir relatório de despesas."], information: ["Horários", "Comprovantes", "Valores"], rules: ["A aprovação final impede ajustes pelo fluxo normal."], after: "Os registros seguem para o Financeiro." },
    },
    {
      id: "financeiro", title: "Financeiro", department: "Financeiro", summary: "Completa, confere e encaminha", type: "activity", icon: "finance",
      position: { x: 560, y: 180 },
      details: { objective: "Garantir que despesas estejam completas e vinculadas.", responsible: "Financeiro", instructions: ["Receber registros existentes.", "Completar dados.", "Conferir documentos.", "Encaminhar ao cliente."], information: ["Nota fiscal", "Boleto", "Comprovantes"], rules: ["Não criar registros duplicados.", "Não enviar com informações incompletas."], after: "Despesas são triadas e encaminhadas." },
    },
    {
      id: "master", title: "Financeiro Master", department: "Financeiro Master", summary: "Pagamentos, baixas e correções", type: "completion", icon: "payment",
      position: { x: 560, y: 310 },
      details: { objective: "Efetuar pagamentos com maior autorização.", responsible: "Financeiro Master", instructions: ["Receber obrigações.", "Efetuar o pagamento.", "Realizar a baixa.", "Anexar comprovantes quando aplicável."], information: ["Dados bancários", "Comprovante", "Data do pagamento"], rules: ["Somente o Master corrige despesas já pagas."], after: "O histórico financeiro é atualizado." },
    },
    {
      id: "cotistas", title: "Cotistas", department: "Cotistas", summary: "Sócios e Holding no mesmo nível", type: "activity", icon: "holding",
      position: { x: 820, y: 310 },
      details: { objective: "Identificar cotistas, sócios e a Holding de forma correta.", responsible: "Financeiro Master", instructions: ["Registrar o cotista responsável.", "Usar o fluxo da Holding quando a despesa estiver vinculada à conta conjunta."], information: ["Cotista", "Sócio", "Holding", "Conta conjunta", "Valor", "Demonstrativo"], rules: ["Cotistas, sócios e Holding são participantes no mesmo nível de participação.", "A Holding possui fluxo financeiro próprio administrado por conta conjunta."], after: "A despesa segue para o fluxo correspondente ao tipo de cotista." },
    },
  ],
  edges: [
    { id: "e-cliente-coord", source: "cliente", target: "coordenacao", label: "Solicitação" },
    { id: "e-coord-trip", source: "coordenacao", target: "tripulacao", label: "Operação" },
    { id: "e-trip-fin", source: "tripulacao", target: "financeiro", label: "Despesas" },
    { id: "e-fin-master", source: "financeiro", target: "master", label: "Obrigação" },
    { id: "e-coord-fin", source: "coordenacao", target: "financeiro", label: "Abastecimento" },
    { id: "e-master-cotistas", source: "master", target: "cotistas", label: "Cotistas", kind: "success" },
  ],
};

export const flightOperationFlow: TrainingProcess = {
  id: "fluxo-operacional",
  eyebrow: "Operações",
  title: "Fluxo operacional de voos",
  description: "Da solicitação ao encerramento, com responsabilidades distintas ao longo da operação.",
  nodes: [
    { id: "request", title: "Solicitação do cliente", department: "Cliente", summary: "Pedido recebido para análise", type: "activity", icon: "request", position: { x: 40, y: 80 }, details: { objective: "Registrar a solicitação do cliente.", responsible: "Cliente", instructions: ["Enviar os dados necessários para análise."], information: ["Destino", "Período", "Passageiros", "Observações"], rules: ["O pedido precisa ser registrado no sistema."], after: "A Coordenação recebe e analisa a solicitação." } },
    { id: "analysis", title: "Análise e aprovação", department: "Coordenação", summary: "Aprovar e gerar número do voo", type: "approval", icon: "approval", position: { x: 260, y: 80 }, details: { objective: "Analisar e aprovar a solicitação.", responsible: "Coordenação", instructions: ["Analisar os dados recebidos.", "Concluir a aprovação.", "Confirmar o número de voo gerado."], information: ["Dados do cliente", "Viabilidade", "Disponibilidade"], rules: ["O número do voo é gerado após a solicitação ser aprovada."], after: "A Coordenação adiciona o voo ao agendamento." } },
    { id: "schedule", title: "Agendar o voo", department: "Coordenação", summary: "Adicionar o voo aprovado ao agendamento", type: "activity", icon: "calendar", position: { x: 480, y: 80 }, details: { objective: "Planejar o voo aprovado na agenda operacional.", responsible: "Coordenação", instructions: ["Adicionar o voo ao agendamento.", "Associar data, horário, aeronave e tripulação."], information: ["Número do voo", "Data", "Horário", "Aeronave", "Tripulação"], rules: ["O voo é agendado após a aprovação da solicitação."], after: "A Coordenação inicia a preparação do voo." } },
    { id: "prepare", title: "Preparação do voo", department: "Coordenação", summary: "Plano, abastecimento, reservas e briefing", type: "activity", icon: "checklist", position: { x: 700, y: 80 }, details: { objective: "Preparar a operação antes da partida.", responsible: "Coordenação", instructions: ["Organizar o abastecimento.", "Preparar o plano de voo.", "Reservar hotel e hangar, quando necessário.", "Realizar briefing completo.", "Conferir pendências e checklist pré-voo."], information: ["Plano de voo", "Reservas", "Briefing", "Checklist", "Abastecimento"], rules: ["Conferir as pendências operacionais antes de iniciar o voo."], after: "Com a preparação concluída, o voo pode sair." } },
    { id: "start", title: "Voo saiu", department: "Coordenação", summary: "Início da execução da operação", type: "activity", icon: "plane", position: { x: 920, y: 80 }, details: { objective: "Iniciar a execução do voo agendado.", responsible: "Coordenação e Tripulante", instructions: ["Confirmar a saída do voo.", "Acompanhar a operação em andamento."], information: ["Número do voo", "Horários reais", "Trechos"], rules: ["Os horários da operação precisam ser atualizados durante a execução."], after: "Coordenação e Tripulante registram os horários da operação." } },
    { id: "times", title: "Atualizar horários", department: "Coordenação e Tripulante", summary: "Registro compartilhado dos horários reais", type: "shared", icon: "checklist", position: { x: 1140, y: 80 }, details: { objective: "Manter os horários reais da operação atualizados.", responsible: "Coordenação e Tripulante", instructions: ["Registrar e atualizar os horários do voo conforme a operação acontece."], information: ["Horários reais", "Trechos da operação"], rules: ["Tanto a Coordenação como o Tripulante podem atualizar os horários."], after: "No fim do dia, a Coordenação encerra a jornada e define a continuidade do voo." } },
    { id: "journey", title: "Encerrar jornada", department: "Coordenação", summary: "Encerrar o dia e verificar se há voo de volta", type: "decision", icon: "end", position: { x: 1360, y: 80 }, highlight: "warning", details: { objective: "Encerrar o dia de trabalho operacional.", responsible: "Coordenação", instructions: ["Encerrar a jornada do dia.", "Verificar se existe voo de volta ou se é um bate e volta."], information: ["Horários", "Próximo trecho", "Status da operação"], rules: ["ENCERRAR JORNADA significa encerrar o dia, não a solicitação de voo."], after: "Se houver voo de volta, a Coordenação agenda a próxima perna; no bate e volta, encerra também a operação." } },
    { id: "next-leg", title: "Agendar voo de volta", department: "Coordenação", summary: "Próxima perna; operação continua aberta", type: "activity", icon: "branch", position: { x: 1580, y: 0 }, details: { objective: "Planejar o voo de volta sem encerrar a solicitação.", responsible: "Coordenação", instructions: ["Adicionar o voo de volta ao agendamento.", "Manter a operação aberta."], information: ["Origem", "Destino", "Horários", "Tripulação"], rules: ["Encerrar a jornada não encerra a operação quando existe nova perna."], after: "A operação continua para a próxima etapa do voo." } },
    { id: "closed", title: "Encerrar operação", department: "Coordenação", summary: "Bate e volta: jornada e solicitação encerradas", type: "completion", icon: "end", position: { x: 1580, y: 170 }, highlight: "success", details: { objective: "Encerrar definitivamente a solicitação no voo bate e volta.", responsible: "Coordenação", instructions: ["Encerrar a jornada do dia.", "Encerrar a operação."], information: ["Horários finais", "Checklist", "Pendências"], rules: ["ENCERRAR OPERAÇÃO encerra a solicitação de voo; não é sinônimo de encerrar jornada."], after: "A solicitação fica encerrada." } },
  ],
  edges: [
    { id: "op-1", source: "request", target: "analysis" },
    { id: "op-2", source: "analysis", target: "schedule", label: "Aprovado" },
    { id: "op-3", source: "schedule", target: "prepare" },
    { id: "op-4", source: "prepare", target: "start" },
    { id: "op-5", source: "start", target: "times" },
    { id: "op-5a", source: "times", target: "journey" },
    { id: "op-6", source: "journey", target: "next-leg", label: "Existe retorno", kind: "warning" },
    { id: "op-7", source: "journey", target: "closed", label: "Bate e volta", kind: "success" },
  ],
};
