import type {
  AeronavePastaMovimentacoesFinanceiras,
  PastaMovimentacoesFinanceiras,
  VooPastaMovimentacoesFinanceiras,
} from "./colaborador-api";

export type CategoriaPastaFinanceira = "cliente" | "holding" | "socio_hold";

function textoNormalizado(valor: unknown) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

export function classificarPastaFinanceira(pasta: PastaMovimentacoesFinanceiras): CategoriaPastaFinanceira {
  const marcadores = [
    pasta.tipo,
    pasta.tipo_pasta,
    pasta.tipo_cotista,
    pasta.tipo_caixa,
    pasta.origem_tipo,
    pasta.id,
    pasta.holding_id ? "holding" : "",
    pasta.socio_hold_id ? "socio hold" : "",
    ...pasta.aeronaves.flatMap((aeronave) =>
      aeronave.voos.flatMap((voo) => voo.despesas.map((despesa) => despesa.tipo_caixa)),
    ),
  ].map(textoNormalizado).join(" ");

  const socio = marcadores.includes("socio");
  const holding = marcadores.includes("holding") || marcadores.includes("socio hold") || marcadores.includes("hold");
  if (pasta.socio_id || (socio && holding)) return "socio_hold";
  return holding ? "holding" : "cliente";
}

function chaveVoo(voo: VooPastaMovimentacoesFinanceiras) {
  return voo.id || `${textoNormalizado(voo.numero_voo)}:${textoNormalizado(voo.periodo)}`;
}

function mesclarVoos(
  atuais: VooPastaMovimentacoesFinanceiras[],
  novos: VooPastaMovimentacoesFinanceiras[],
) {
  const porId = new Map<string, VooPastaMovimentacoesFinanceiras>();
  for (const voo of [...atuais, ...novos]) {
    const chave = chaveVoo(voo);
    const atual = porId.get(chave);
    if (!atual) {
      porId.set(chave, { ...voo, despesas: [...voo.despesas] });
      continue;
    }

    const despesas = new Map<string, (typeof voo.despesas)[number]>();
    for (const despesa of [...atual.despesas, ...voo.despesas]) {
      const origem = textoNormalizado(despesa.origem ?? despesa.origem_tipo);
      despesas.set(`${origem}:${despesa.id}`, despesa);
    }
    const despesasUnicas = [...despesas.values()];
    porId.set(chave, {
      ...atual,
      ...voo,
      despesas: despesasUnicas,
      quantidade: despesasUnicas.length || Math.max(atual.quantidade, voo.quantidade),
    });
  }
  return [...porId.values()];
}

function chaveAeronave(aeronave: AeronavePastaMovimentacoesFinanceiras) {
  return aeronave.aeronave_id
    ? `id:${aeronave.aeronave_id}`
    : `nome:${textoNormalizado(aeronave.aeronave)}`;
}

function mesclarAeronaves(
  atuais: AeronavePastaMovimentacoesFinanceiras[],
  novas: AeronavePastaMovimentacoesFinanceiras[],
) {
  const porId = new Map<string, AeronavePastaMovimentacoesFinanceiras>();
  for (const aeronave of [...atuais, ...novas]) {
    const chave = chaveAeronave(aeronave);
    const atual = porId.get(chave);
    const voos = mesclarVoos(atual?.voos ?? [], aeronave.voos);
    porId.set(chave, {
      ...(atual ?? aeronave),
      ...aeronave,
      voos,
      quantidade: voos.reduce((total, voo) => total + voo.quantidade, 0),
    });
  }
  return [...porId.values()];
}

export function deduplicarPastasMovimentacoes(pastas: PastaMovimentacoesFinanceiras[]) {
  const grupos = new Map<string, PastaMovimentacoesFinanceiras>();
  const nomesNormalizados = new Set(
    pastas.map((pasta) => textoNormalizado(pasta.nome).replace(/\s+/g, " ")),
  );
  const nomesExibicao = new Map<string, string>();

  for (const pasta of pastas) {
    const nomeNormalizado = textoNormalizado(pasta.nome).replace(/\s+/g, " ");
    if (!nomesExibicao.has(nomeNormalizado)) {
      nomesExibicao.set(nomeNormalizado, pasta.nome.trim());
    }
  }

  for (const pasta of pastas) {
    const categoria = classificarPastaFinanceira(pasta);
    const nomeNormalizado = textoNormalizado(pasta.nome).replace(/\s+/g, " ");
    const nomePrincipal = nomeNormalizado.split(",", 1)[0].trim();
    const nomeChave = nomesNormalizados.has(nomePrincipal) ? nomePrincipal : nomeNormalizado;
    const chave = `${categoria}:${nomeChave || textoNormalizado(pasta.id)}`;
    const atual = grupos.get(chave);
    const aeronaves = mesclarAeronaves(atual?.aeronaves ?? [], pasta.aeronaves);
    const quantidade = aeronaves.reduce((total, aeronave) => total + aeronave.quantidade, 0);

    grupos.set(chave, {
      ...(atual ?? pasta),
      ...pasta,
      id: chave,
      nome: nomesExibicao.get(nomeChave) ?? pasta.nome,
      aeronaves,
      quantidade,
    });
  }

  return [...grupos.values()].sort((a, b) => {
    const ordemCategoria = classificarPastaFinanceira(a).localeCompare(classificarPastaFinanceira(b));
    return ordemCategoria || a.nome.localeCompare(b.nome, "pt-BR");
  });
}
