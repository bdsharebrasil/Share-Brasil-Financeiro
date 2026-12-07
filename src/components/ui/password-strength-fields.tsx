import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, Info, X } from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardPortal, HoverCardTrigger } from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPasswordStrength, STRENGTH_TEXTS, type StrengthScore } from "@/lib/password-strength";
import { cn } from "@/lib/utils";

const STRENGTH_COLORS = {
  0: { border: "border-white/10", text: "text-white/40" },
  1: { border: "border-red-500", text: "text-red-400" },
  2: { border: "border-orange-500", text: "text-orange-400" },
  3: { border: "border-amber-500", text: "text-amber-400" },
  4: { border: "border-green-400", text: "text-green-400" },
  5: { border: "border-emerald-500", text: "text-emerald-400" },
} satisfies Record<StrengthScore, { border: string; text: string }>;

const fieldClass =
  "lg-field rounded-2xl bg-white/5 px-4 text-white placeholder:text-white/20 transition-colors focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50";

type PasswordStrengthFieldsProps = {
  password: string;
  confirmPassword: string;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  disabled?: boolean;
};

export function PasswordStrengthFields({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
  disabled = false,
}: PasswordStrengthFieldsProps) {
  const [isVisible, setIsVisible] = useState(false);
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const strengthColors = STRENGTH_COLORS[strength.score];
  const isMatch = confirmPassword === "" ? null : password !== "" && confirmPassword === password;
  const fieldType = isVisible ? "text" : "password";

  return (
    <>
      <div className="lg-group">
        <div className="flex items-center justify-between">
          <Label htmlFor="new-password" className="ml-1 text-sm font-medium text-[#cbd5e1]">
            Nova senha
          </Label>
          <HoverCard openDelay={200}>
            <HoverCardTrigger asChild>
              <button
                type="button"
                aria-label="Requisitos da senha"
                className="mr-1 inline-flex items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#38d7ff]/50"
              >
                <Info className={cn("h-4 w-4 transition-all", strengthColors.text)} />
              </button>
            </HoverCardTrigger>
            <HoverCardPortal>
              <HoverCardContent className="w-64 border-white/10 bg-[#061223] text-white">
                <p className={cn("mb-2 text-sm font-semibold", strengthColors.text)}>
                  {STRENGTH_TEXTS[strength.score]}
                </p>
                <ul className="space-y-1.5" aria-label="Requisitos da senha">
                  {strength.requirements.map((req) => (
                    <li key={req.text} className="flex items-center gap-2">
                      {req.met ? (
                        <Check size={16} className="text-emerald-500" />
                      ) : (
                        <X size={16} className="text-white/40" />
                      )}
                      <span className={cn("text-xs", req.met ? "text-emerald-400" : "text-[#94a3b8]")}>
                        {req.text}
                        <span className="sr-only">{req.met ? " - requisito atendido" : " - requisito não atendido"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </HoverCardContent>
            </HoverCardPortal>
          </HoverCard>
        </div>
        <div className="group relative">
          <Input
            id="new-password"
            type={fieldType}
            autoComplete="new-password"
            maxLength={128}
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            placeholder="Digite sua nova senha"
            disabled={disabled}
            aria-invalid={password !== "" && strength.score < 5}
            className={cn(fieldClass, "pr-12", strengthColors.border)}
          />
          <button
            type="button"
            onClick={() => setIsVisible((visible) => !visible)}
            disabled={disabled}
            aria-label={isVisible ? "Ocultar senha" : "Mostrar senha"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-white/30 transition-colors hover:text-white/80 focus-visible:text-[#38d7ff] focus-visible:outline-none"
          >
            {isVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div className="lg-group">
        <Label htmlFor="confirm-new-password" className="ml-1 text-sm font-medium text-[#cbd5e1]">
          Confirmar nova senha
        </Label>
        <Input
          id="confirm-new-password"
          type={fieldType}
          autoComplete="new-password"
          maxLength={128}
          value={confirmPassword}
          onChange={(event) => onConfirmPasswordChange(event.target.value)}
          placeholder="Digite a senha novamente"
          disabled={disabled}
          aria-invalid={isMatch === false}
          className={cn(
            fieldClass,
            confirmPassword === "" ? "border-white/10" : isMatch ? "border-green-400" : "border-red-500",
          )}
        />
        {isMatch === false && (
          <p className="ml-1 text-sm leading-relaxed text-red-300" role="alert">
            As senhas não coincidem
          </p>
        )}
      </div>
    </>
  );
}
