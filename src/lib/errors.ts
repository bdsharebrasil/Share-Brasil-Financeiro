export class UserFacingError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
    readonly technicalDetails?: string,
    readonly responseData?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "UserFacingError";
  }
}

function messageForStatus(status: number): string {
  if (status === 400 || status === 422) {
    return "Confira os dados informados e tente novamente.";
  }
  if (status === 401) return "Sua sessão expirou. Entre novamente.";
  if (status === 403) return "Você não tem permissão para realizar esta ação.";
  if (status === 404) return "O item solicitado não foi encontrado.";
  if (status === 409) {
    return "Não foi possível concluir porque os dados foram atualizados. Atualize e tente novamente.";
  }
  if (status === 413) return "O arquivo é muito grande. Escolha um arquivo menor.";
  if (status === 429) return "Muitas solicitações. Aguarde um momento e tente novamente.";
  if (status >= 500) {
    return "Não foi possível concluir a operação agora. Tente novamente em instantes.";
  }
  return "Não foi possível concluir a operação. Tente novamente.";
}

export function httpError(
  status: number,
  details: unknown,
  context: string,
  friendlyMessage?: string,
): UserFacingError {
  console.error(`${context} failed with status ${status}: ${JSON.stringify(details)}`);
  const body =
    typeof details === "object" && details !== null
      ? (details as Record<string, unknown>)
      : null;
  const rawDetails = [body?.error, body?.message, body?.detail]
    .filter((value): value is string => typeof value === "string")
    .join(" | ");
  const codeCandidate =
    [body?.code, body?.codigo, body?.error_code, body?.error, body?.message]
      .find((value): value is string => typeof value === "string")
      ?.match(/^[a-z][a-z0-9_]*(?=$|[\s:|])/)?.[0];
  // Mensagens de elegibilidade conhecidas são texto de negócio, não detalhes técnicos arbitrários.
  const mensagensCredenciais: Record<string,string> = {
    relatorio_voo_ja_finalizado: "O relatório deste voo já foi finalizado ou enviado. Não é possível incluir uma nova despesa automaticamente.",
    categoria_share_obrigatoria: "A categoria RELATORIO DE VIAGEM não está disponível no Caixa Share.",
    adiantamento_share_voo_incompativel: "O voo selecionado não é compatível com o cotista ou não está disponível.",
    adiantamento_share_voo_exige_cotista_do_voo_e_valor_integral: "Informe o valor integral da despesa para o cotista do voo.",
    reserva_duplicada_cotista: "Já existe uma reserva para este cotista e aeronave no período. Abra a operação existente para adicionar novas pernas.",
    cma_vencido_ou_nao_cadastrado: "O CMA do comandante está vencido ou não foi cadastrado. Atualize o cadastro ou selecione outro comandante.",
    habilitacao_mlte_necessaria: "O comandante precisa possuir habilitação MLTE com validade cadastrada.",
    habilitacao_mlte_vencida: "A habilitação MLTE do comandante está fora do prazo de tolerância. Atualize o cadastro ou selecione outro comandante.",
  };
  const mensagensOperacionais: Record<string, string> = {
    banco_em_importacao: "O banco de dados está ocupado processando uma importação. Aguarde alguns segundos e tente criar o lançamento novamente.",
    jornada_impossivel: "A jornada excede 24 horas entre apresentação e corte. Se um trecho é de outro dia, use \"Abrir nova jornada neste trecho\"; senão, corrija os horários.",
    nova_jornada_antes_do_corte: "Nesta data, o trecho começa antes do fim do trecho anterior. Escolha outra data.",
    diario_ja_assinado: "Este trecho já foi assinado no Diário de Bordo e não pode ser alterado por aqui.",
    diario_mes_fechado: "O mês deste trecho está fechado no Diário de Bordo.",
    diario_outra_competencia: "A nova data cai em outro mês do Diário de Bordo. Revise o lançamento no Diário antes de mudar a data.",
  };
  const mensagensFinanceiras: Record<string, string> = {
    recibo_nao_pode_cancelar_baixa_realizada: "Este recibo não pode ser cancelado porque já existe pagamento ou recebimento baixado para ele.",
    abastecimento_em_outro_recibo: "O abastecimento deste recibo já está vinculado a outro recibo ativo. Cancele o outro recibo antes de reativar este.",
    abastecimento_ja_vinculado: "Este abastecimento já está vinculado a um recibo ou lançamento ativo.",
    cotista_aeronave_incompativel: "O cotista selecionado não pertence à aeronave da despesa.",
    cobranca_rateio_invalido: "Os percentuais do rateio entre cotistas precisam somar 100%, sem repetir cotista.",
    cobranca_holding_indisponivel: "A cobrança de sócio de holding ainda não está disponível no recibo de colaborador.",
    schema_cobranca_colaborador_ausente: "O banco de dados ainda não foi atualizado para cobrar o cotista por este recibo.",
    despesa_origem_ja_enviada: "Esta despesa já foi enviada para este cotista. O envio foi bloqueado para evitar duplicidade; selecione outra despesa ou confira o envio existente.",
    categoria_share_vinculada_nao_encontrada: "A categoria Cliente selecionada não está vinculada a uma categoria do Caixa Share. Peça ao financeiro para configurar esse vínculo e tente novamente.",
    categoria_cliente_nao_encontrada: "A categoria Cliente selecionada não foi encontrada. Atualize as categorias e tente novamente.",
    categoria_share_nao_encontrada: "A categoria Share selecionada não foi encontrada. Atualize as categorias e tente novamente.",
    categoria_share_invalida: "A categoria Share está incompleta ou inválida. Peça ao financeiro para revisar o cadastro.",
  };
  const credencial = status === 409 && codeCandidate ? mensagensCredenciais[codeCandidate] : undefined;
  const mensagemCredencial = credencial ? (typeof body?.detail === "string" && body.detail.trim() ? body.detail : credencial) : undefined;
  const mensagemOperacional = codeCandidate ? mensagensOperacionais[codeCandidate] : undefined;
  const mensagemFinanceira = codeCandidate ? mensagensFinanceiras[codeCandidate] : undefined;
  return new UserFacingError(
    friendlyMessage ?? mensagemCredencial ?? mensagemOperacional ?? mensagemFinanceira ?? messageForStatus(status),
    status,
    codeCandidate,
    rawDetails || undefined,
    body ?? undefined,
  );
}

export async function httpErrorFromResponse(
  response: Response,
  context: string,
  friendlyMessage?: string,
): Promise<UserFacingError> {
  let details: unknown = null;
  try {
    const text = await response.text();
    if (text) {
      try {
        details = JSON.parse(text);
      } catch {
        details = text;
      }
    }
  } catch (error) {
    console.error(`${context} response read failed`, error);
  }
  return httpError(response.status, details, context, friendlyMessage);
}

export function connectionError(details: unknown, context: string): UserFacingError {
  console.error(`${context} connection failed`, details);
  return new UserFacingError(
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
  );
}

export function userFacingMessage(error: unknown, fallback: string): string {
  if (error instanceof UserFacingError) return error.message;
  console.error("Operation failed", error);
  return fallback;
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof UserFacingError ? error.code : undefined;
}

export function errorTechnicalDetails(error: unknown): string | undefined {
  if (error instanceof UserFacingError) return error.technicalDetails;
  return error instanceof Error ? error.message : undefined;
}
