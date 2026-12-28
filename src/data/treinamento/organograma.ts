export interface OrganizationNode {
  id: string;
  name: string;
  role: string;
  children?: OrganizationNode[];
  highlight?: boolean;
}

export const organizationChart: OrganizationNode = {
  id: "share-brasil",
  name: "Share Brasil",
  role: "Estrutura empresarial",
  highlight: true,
  children: [
    { id: "cotistas", name: "Cotistas", role: "Participação financeira" },
    { id: "socio", name: "Sócios", role: "Participação direta" },
    { id: "holding", name: "Holding", role: "Participação financeira por conta conjunta" },
    { id: "coordenacao", name: "Coordenação", role: "Operações e agendamento", children: [
      { id: "tripulantes", name: "Tripulantes", role: "Execução da operação" },
    ] },
    { id: "financeiro-master", name: "Financeiro Master", role: "Pagamentos e autorizações", children: [
      { id: "financeiro", name: "Financeiro", role: "Rotinas, conferência e triagem" },
    ] },
  ],
};
