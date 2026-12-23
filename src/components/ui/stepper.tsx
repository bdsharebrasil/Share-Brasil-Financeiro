import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepperStep = {
  id: number | string;
  title: string;
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
  description?: string;
};

type StepperProps = {
  value: number;
  onValueChange: (value: number) => void;
  steps: StepperStep[];
  className?: string;
  /** Etapas alcançáveis por clique (respeita o progresso atual). */
  onStepClick?: (index: number) => void;
};

/**
 * Stepper programático no formato do exemplo (value + onValueChange + steps).
 * Etapas concluídas ganham check; a atual fica destacada. Clicar numa etapa
 * já concluída (ou na atual) volta para ela quando `onStepClick` é informado.
 */
export function Stepper({ value, onValueChange, steps, className, onStepClick }: StepperProps) {
  const atual = Math.min(Math.max(value, 1), steps.length);
  return (
    <ol className={cn("flex w-full items-start", className)} aria-label="Progresso">
      {steps.map((step, index) => {
        const numero = index + 1;
        const concluido = numero < atual;
        const ativo = numero === atual;
        const Icon = step.icon;
        const clicavel = Boolean(onStepClick || onValueChange) && concluido;
        return (
          <React.Fragment key={step.id}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  "mx-1 mt-4 h-px min-w-3 flex-1 transition-colors duration-300",
                  concluido || ativo ? "bg-primary" : "bg-border",
                )}
              />
            )}
            <li className="flex shrink-0 flex-col items-center">
              {clicavel ? (
                <button
                  type="button"
                  onClick={() => (onStepClick ? onStepClick(numero) : onValueChange(numero))}
                  aria-label={`Voltar para ${step.title}`}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                    "border-primary/60 bg-primary/10 text-primary hover:bg-primary/20",
                  )}
                >
                  <Check size={14} aria-hidden="true" />
                </button>
              ) : (
                <span
                  aria-current={ativo ? "step" : undefined}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border text-xs font-bold transition-colors duration-300",
                    concluido && "border-primary bg-primary text-primary-foreground",
                    ativo && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20",
                    !concluido && !ativo && "border-border bg-muted/50 text-muted-foreground",
                  )}
                >
                  {concluido ? <Check size={14} aria-hidden="true" /> : Icon ? <Icon size={14} aria-hidden="true" /> : numero}
                </span>
              )}
              <span
                className={cn(
                  "mt-1.5 max-w-24 text-center text-[10px] font-semibold leading-tight",
                  ativo ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.title}
              </span>
              {step.description ? (
                <span className="max-w-24 text-center text-[9px] leading-tight text-muted-foreground">{step.description}</span>
              ) : null}
            </li>
          </React.Fragment>
        );
      })}
      <span className="sr-only">Etapa {atual} de {steps.length}: {steps[atual - 1]?.title}</span>
    </ol>
  );
}
