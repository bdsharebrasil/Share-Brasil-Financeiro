// src/lib/cadastro-cotista.ts
// Helpers usados pela página Gerenciar cotistas (antes ficavam dentro do arquivo de Contatos).

const VALORES_STATUS_INATIVO = new Set(["inativo", "inactive", "desativado", "desativada", "disabled", "false", "0"]);

export function textoMaiusculo(value: unknown) {
  return String(value ?? "").toLocaleUpperCase("pt-BR");
}

export function normalizarStatusCotista(registro: { status?: unknown; ativo?: unknown }) {
  const status = String(registro.status ?? "").trim().toLocaleLowerCase("pt-BR");
  const ativo = registro.ativo;
  const desativado =
    VALORES_STATUS_INATIVO.has(status) ||
    ativo === false ||
    ativo === 0 ||
    (typeof ativo === "string" &&
      VALORES_STATUS_INATIVO.has(ativo.trim().toLocaleLowerCase("pt-BR")));
  return desativado ? "inativo" : "ativo";
}

export function emailsParaSalvar(value: unknown) {
  const values = Array.isArray(value)
    ? value
    : String(value || "").split(/[;,\s]+/);
  return [
    ...new Set(
      values.map((email) => String(email).trim().toLowerCase()).filter(Boolean),
    ),
  ];
}

export function emailsCadastrados(registro?: Record<string, any> | null) {
  if (!registro) return [];
  const adicionais = Array.isArray(registro.emails)
    ? registro.emails
    : (() => {
        try {
          const parsed = JSON.parse(String(registro.emails || "[]"));
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return String(registro.emails || "")
            .split(/[;,\s]+/)
            .filter(Boolean);
        }
      })();
  return [
    ...new Set(
      [registro.email_principal, ...adicionais]
        .map((email) => String(email || "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export const CAMPOS_CLIENTE = [
  "razao_social", "cnpj", "cnpjs", "razao_socials", "inscricao_estadual", "proprietario",
  "endereco", "cep", "cidade", "uf", "contato_financeiro", "telefone_financeiro",
  "telefone_cliente", "telefone_outro", "email_principal", "emails", "codigo_cliente", "observacoes",
] as const;

export const CAMPOS_HOLDING = [
  "nome", "conta_bancaria", "fluxo_financeiro", "cnpj", "cnpjs", "razao_socials",
  "inscricao_estadual", "proprietario", "endereco", "cep", "cidade", "uf", "emails", "codigo_cliente",
] as const;

export const CAMPOS_SOCIO = [
  "nome", "cpf", "email_principal", "emails", "endereco", "cep", "cidade", "uf",
  "contato_financeiro", "telefone_financeiro", "telefone", "observacoes",
] as const;

export function apenasCampos(dados: Record<string, any>, campos: readonly string[]) {
  return Object.fromEntries(
    campos.filter((campo) => campo in dados).map((campo) => [campo, dados[campo]]),
  );
}

/** Maiúsculas em todos os textos, exceto e-mails (que ficam em minúsculas). */
export function normalizarCadastro(dados: Record<string, any>) {
  return Object.fromEntries(
    Object.entries(dados).map(([chave, valor]) => [
      chave,
      typeof valor === "string" && !chave.startsWith("email")
        ? textoMaiusculo(valor)
        : valor,
    ]),
  );
}
