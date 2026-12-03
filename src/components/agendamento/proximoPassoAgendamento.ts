type HorariosPerna = {
  horario_ac?: string | null;
  horario_dep?: string | null;
  horario_pouso?: string | null;
  horario_corte?: string | null;
};

type EstadoOperacional = {
  status: string;
  encerrado: boolean;
  planejada: boolean;
  podeHorarios: boolean;
  mostraChecklist: boolean;
  checklistIniciado: boolean;
  podeFinalizar: boolean;
  temPlanejamento?: boolean;
  pernaAnteriorEmCurso: boolean;
  ultimaPerna?: HorariosPerna;
};

export function proximoPassoAgendamento(estado: EstadoOperacional) {
  if (estado.encerrado) return { acao: "dados", rotulo: "Ver detalhes do voo", etapa: "Histórico" } as const;
  if (estado.status === "pendente") return { acao: "dados", rotulo: "Analisar solicitação", etapa: "Aguardando aprovação" } as const;

  if (estado.podeHorarios && estado.planejada) {
    if (estado.pernaAnteriorEmCurso) return { acao: "horarios", rotulo: "Ver jornada anterior", etapa: "Aguardando pouso e corte da perna anterior" } as const;
    return { acao: "horarios", rotulo: "Registrar acionamento", etapa: "Preparação concluída" } as const;
  }
  if (estado.podeFinalizar) {
    return estado.temPlanejamento
      ? { acao: "planejamento", rotulo: "Ver próximos agendamentos", etapa: "Jornada encerrada" } as const
      : { acao: "finalizar", rotulo: "Encerrar operação", etapa: "Jornada encerrada" } as const;
  }

  if (estado.podeHorarios) {
    const perna = estado.ultimaPerna;
    if (!perna?.horario_ac && !perna?.horario_dep) return { acao: "horarios", rotulo: "Registrar acionamento", etapa: "Preparação concluída" } as const;
    if (!perna.horario_dep) return { acao: "horarios", rotulo: "Registrar decolagem", etapa: "Aeronave acionada" } as const;
    if (!perna.horario_pouso) return { acao: "horarios", rotulo: "Registrar pouso", etapa: "Em voo" } as const;
    if (!perna.horario_corte) return { acao: "horarios", rotulo: "Registrar corte", etapa: "Aeronave pousada" } as const;
    return { acao: "horarios", rotulo: "Abrir encerramento da jornada", etapa: "Pouso e corte registrados" } as const;
  }
  if (estado.mostraChecklist) return {
    acao: "checklist",
    rotulo: estado.checklistIniciado ? "Continuar checklist" : "Iniciar checklist",
    etapa: "Voo confirmado",
  } as const;
  return { acao: "dados", rotulo: "Ver detalhes do voo", etapa: "Solicitação" } as const;
}
