const PASSWORD_REQUIREMENTS = [
  { regex: /.{8,}/, text: "Pelo menos 8 caracteres" },
  { regex: /[0-9]/, text: "Pelo menos 1 número" },
  { regex: /[a-z]/, text: "Pelo menos 1 letra minúscula" },
  { regex: /[A-Z]/, text: "Pelo menos 1 letra maiúscula" },
  { regex: /[!-/:-@[-`{-~]/, text: "Pelo menos 1 caractere especial" },
];

export type StrengthScore = 0 | 1 | 2 | 3 | 4 | 5;

export const STRENGTH_TEXTS = {
  0: "Digite uma senha",
  1: "Senha fraca",
  2: "Senha média",
  3: "Senha forte",
  4: "Senha muito forte",
  5: "Senha segura",
} satisfies Record<StrengthScore, string>;

export function getPasswordStrength(password: string) {
  const requirements = PASSWORD_REQUIREMENTS.map((req) => ({
    met: req.regex.test(password),
    text: req.text,
  }));
  return {
    score: requirements.filter((req) => req.met).length as StrengthScore,
    requirements,
  };
}
