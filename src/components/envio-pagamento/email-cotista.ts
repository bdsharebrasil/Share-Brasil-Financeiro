type DocumentoCotista = { id: string; cotista_id?: string | null };

/** Anexos com cotista_id são exclusivos; apenas os sem titular são compartilhados. */
export function anexosDoCotista<T extends DocumentoCotista>(anexos: readonly T[], cotistaId: string): T[] {
  return anexos.filter((anexo) => !anexo.cotista_id || anexo.cotista_id === cotistaId);
}

/** A seleção de um documento compartilhado pertence ao e-mail de cada cotista. */
export function anexosSelecionadosDoCotista<T extends DocumentoCotista>(
  anexos: T[], cotistaId: string, selecaoInicial: string[], selecoes: Record<string, string[]>,
): T[] {
  const selecionados = new Set(selecoes[cotistaId] ?? selecaoInicial);
  return anexosDoCotista(anexos, cotistaId).filter((anexo) => selecionados.has(anexo.id));
}

/** Compartilhar um documento não muda os destinatários escolhidos no formulário. */
export function cotistasDoEnvio<T extends { id: string }>(cotistas: T[], idsSelecionados: readonly string[]): T[] {
  const ids = new Set(idsSelecionados);
  return cotistas.filter(cotista => ids.has(cotista.id));
}


export function selecionouTodosCotistas(cotistas: readonly { id: string }[], idsSelecionados: readonly string[]): boolean {
  const ids = new Set(idsSelecionados);
  return cotistas.length > 0 && ids.size === cotistas.length && cotistas.every(({ id }) => ids.has(id));
}

export function compartilharAnexos<T extends { cotista_id?: string | null }>(anexos: readonly T[]): T[] {
  return anexos.map(({ cotista_id: _cotistaId, ...anexo }) => anexo as T);
}
