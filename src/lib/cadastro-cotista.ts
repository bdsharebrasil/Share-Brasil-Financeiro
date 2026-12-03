// src/lib/cadastro-cotista.ts
// Helpers usados pela página Gerenciar cotistas (antes ficavam dentro do arquivo de Contatos).

export function textoMaiusculo(value: unknown) {
  return String(value ?? "").toLocaleUpperCase("pt-BR");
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
