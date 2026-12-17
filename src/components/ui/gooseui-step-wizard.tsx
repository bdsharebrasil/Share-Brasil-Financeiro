import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StepWizardStepProps = {
  title: string;
  description?: string;
  headingAs?: "h2" | "h3" | "h4";
  answered?: boolean;
  canContinue?: boolean;
  children?: React.ReactNode;
};

type StepWizardProps = {
  children: React.ReactNode;
  transition?: "slide" | "fade" | "none";
  backLabel?: string;
  nextLabel?: string;
  finishLabel?: string;
  onComplete?: () => void;
};

export function StepWizardStep({
  title,
  description,
  headingAs = "h2",
  children,
}: StepWizardStepProps) {
  const Heading = headingAs;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading className="text-base font-semibold tracking-[-0.01em]">{title}</Heading>
        {description && <p className="text-sm leading-5 text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function StepWizard({
  children,
  transition = "slide",
  backLabel = "Voltar",
  nextLabel = "Continuar",
  finishLabel = "Concluir",
  onComplete,
}: StepWizardProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const steps = React.Children.toArray(children).filter(
    (child): child is React.ReactElement<StepWizardStepProps> =>
      React.isValidElement<StepWizardStepProps>(child),
  );
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(steps.length - 1, 0)));
  }, [steps.length]);

  if (steps.length === 0) return null;

  const step = steps[index];
  const last = index === steps.length - 1;
  const progress = ((index + 1) / steps.length) * 100;
  const canContinue = step.props.canContinue !== false;
  const animate = !reduceMotion && transition !== "none";
  const initialX = transition === "slide" ? 24 : 0;

  return (
    <div className="flex w-full flex-col gap-5" data-slot="step-wizard">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-medium text-muted-foreground">
            Etapa {index + 1} de {steps.length}
          </span>
          <span className="tabular-nums text-muted-foreground">{Math.round(progress)}%</span>
        </div>
        <span
          role="progressbar"
          aria-label="Progresso do checklist"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          aria-valuetext={`Etapa ${index + 1} de ${steps.length}`}
          className="block h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <motion.span
            className="block h-full rounded-full bg-primary"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 210, damping: 28 }}
          />
        </span>

        <ol aria-label="Etapas do checklist" className="flex items-center gap-1.5">
          {steps.map((current, currentIndex) => {
            const answered = Boolean(current.props.answered);
            const active = currentIndex === index;

            return (
              <li key={current.key ?? currentIndex} className="flex min-w-0 flex-1 items-center">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  aria-label={`Etapa ${currentIndex + 1}: ${current.props.title}`}
                  onClick={() => setIndex(currentIndex)}
                  className={cn(
                    "group flex min-w-0 items-center gap-1.5 rounded-lg px-1 py-1 text-left text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums",
                      answered
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-orange-500 bg-orange-500 text-white",
                      active && "ring-2 ring-ring ring-offset-1 ring-offset-card",
                    )}
                  >
                    {currentIndex + 1}
                  </span>
                  <span className="hidden truncate sm:block">{current.props.title}</span>
                </button>
                {currentIndex < steps.length - 1 && (
                  <span
                    className={cn(
                      "my-auto h-px min-w-1 flex-1",
                      answered ? "bg-emerald-500/50" : "bg-border",
                    )}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <p className="sr-only" aria-live="polite">
        Etapa {index + 1} de {steps.length}: {step.props.title}
      </p>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={index}
          initial={animate ? { opacity: 0, x: initialX } : false}
          animate={{ opacity: 1, x: 0 }}
          exit={animate ? { opacity: 0, x: -initialX } : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
          className="min-w-0"
        >
          {step}
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={index === 0}
          onClick={() => setIndex((current) => Math.max(current - 1, 0))}
        >
          <ArrowLeft aria-hidden="true" />
          {backLabel}
        </Button>
        <Button
          type={last && !onComplete ? "submit" : "button"}
          disabled={!canContinue}
          onClick={() => {
            if (last) onComplete?.();
            else setIndex((current) => Math.min(current + 1, steps.length - 1));
          }}
        >
          {last ? finishLabel : nextLabel}
          {!last && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
    </div>
  );
}

export type { StepWizardProps, StepWizardStepProps };
