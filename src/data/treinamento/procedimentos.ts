export interface InternalProcedure {
  id: string;
  title: string;
  summary: string;
  points: string[];
  kind: "rule" | "warning" | "process";
}

export const internalProcedures: InternalProcedure[] = [
  {
    id: "journey-operation",
    title: "Encerrar jornada não é encerrar operação",
    summary: "Os dois comandos representam momentos diferentes da atividade.",
    points: ["Encerrar jornada encerra o dia de trabalho operacional.", "Encerrar operação encerra definitivamente a solicitação de voo.", "Sempre verificar o tipo de encerramento antes de confirmar."],
    kind: "warning",
  },
  {
    id: "fuel-record",
    title: "Abastecimentos cadastrados",
    summary: "A origem do abastecimento precisa permanecer vinculada ao voo.",
    points: ["Buscar o registro já existente.", "Não criar registros duplicados.", "Não enviar com dados incompletos.", "Preservar o vínculo com a operação e o voo."],
    kind: "rule",
  },
  {
    id: "crew-approval",
    title: "Aprovação final do relatório de viagem",
    summary: "A confirmação do Tripulante encerra a etapa de ajustes do fluxo normal.",
    points: ["Conferir valores, datas, descrições e comprovantes.", "Solicitar correção antes da confirmação.", "Após confirmar, não solicitar ajustes pelo fluxo normal."],
    kind: "warning",
  },
  {
    id: "expense-triage",
    title: "Triagem das despesas",
    summary: "Toda despesa do cliente deve ser classificada.",
    points: ["Pagamento direto: não envolve reembolso.", "Reembolso: gera obrigação para reembolso à Share Brasil.", "Financeiro e Operações são responsáveis pela classificação."],
    kind: "process",
  },
  {
    id: "holding-proof",
    title: "Conta conjunta da Holding",
    summary: "A Holding possui um fluxo financeiro próprio administrado pela conta conjunta.",
    points: ["A baixa não depende de envio por e-mail.", "Anexar o comprovante antes de concluir.", "O sistema envia automaticamente aos cotistas da Holding.", "Cotistas, sócios e Holding pertencem ao mesmo contexto de participação financeira."],
    kind: "rule",
  },
];
