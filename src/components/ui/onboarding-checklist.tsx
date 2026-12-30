import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Eye, EyeOff, ListChecks, RotateCcw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MultiStepField, MultiStepStep } from "./multi-step-form";

export type OnboardingChecklistProps = {
  steps: MultiStepStep[];
  title?: string;
  description?: string;
  values: Record<string, string>;
  onValuesChange: (values: Record<string, string>) => void;
  onComplete: () => void;
  onBeforeNext?: () => boolean | Promise<boolean>;
  readOnly?: boolean;
  initialStep?: number;
};

export function OnboardingChecklist({
  steps,
  title = "Checklist de preparação",
  description = "Conclua cada item antes de finalizar a etapa.",
  values,
  onValuesChange,
  onComplete,
  onBeforeNext,
  readOnly = false,
  initialStep = 0,
}: OnboardingChecklistProps) {
  const reduce = useReducedMotion() ?? false;
  const [expanded, setExpanded] = React.useState<string | null>(
    steps[Math.max(0, Math.min(initialStep, steps.length - 1))]?.id ?? null,
  );
  const [hiddenDone, setHiddenDone] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const doneCount = steps.filter((step) => step.answered).length;
  const percent = steps.length ? Math.round((doneCount / steps.length) * 100) : 100;
  const visibleSteps = hiddenDone ? steps.filter((step) => !step.answered) : steps;

  const setField = (fieldId: string, value: string) => {
    if (readOnly) return;
    onValuesChange({ ...values, [fieldId]: value });
  };

  const complete = async () => {
    if (readOnly || saving) return;
    setSaving(true);
    try {
      if (onBeforeNext) {
        const saved = await onBeforeNext();
        if (!saved) return;
      }
      onComplete();
    } finally {
      setSaving(false);
    }
  };

  if (!steps.length) return null;

  return (
    <div className="flex w-full flex-col gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
              <ListChecks className="size-4" />
            </span>
            <h3 className="text-base font-bold">{title}</h3>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
        <div className="relative grid size-14 shrink-0 place-items-center">
          <svg viewBox="0 0 48 48" className="size-14 -rotate-90" aria-hidden="true">
            <circle cx="24" cy="24" r="20" fill="none" strokeWidth="4" className="stroke-muted" />
            <motion.circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              className={percent === 100 ? "stroke-emerald-500" : "stroke-primary"}
              strokeDasharray={125.664}
              animate={{ strokeDashoffset: 125.664 * (1 - percent / 100) }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 110, damping: 22 }}
            />
          </svg>
          <span className="absolute text-[11px] font-bold tabular-nums">{percent}%</span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-end justify-between gap-3">
          <p className="text-xs font-semibold">{doneCount} de {steps.length} concluídos</p>
          <p className="text-[11px] text-muted-foreground">{percent === 100 ? "Tudo concluído" : `${steps.length - doneCount} restante(s)`}</p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <motion.div
            className={cn("h-full rounded-full", percent === 100 ? "bg-emerald-500" : "bg-primary")}
            animate={{ width: `${percent}%` }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 130, damping: 22 }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={hiddenDone}
          onClick={() => setHiddenDone((value) => !value)}
          className="inline-flex items-center gap-2 rounded-md px-1 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <span className={cn("relative inline-flex h-4 w-7 items-center rounded-full transition-colors", hiddenDone ? "bg-primary" : "bg-muted-foreground/30")}>
            <motion.span layout transition={{ duration: reduce ? 0 : 0.18 }} className={cn("absolute size-3 rounded-full bg-white", hiddenDone ? "left-3.5" : "left-0.5")} />
          </span>
          {hiddenDone ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {hiddenDone ? "Concluídos ocultos" : "Ocultar concluídos"}
        </button>
        <button type="button" onClick={() => setExpanded(steps[0]?.id ?? null)} className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          <RotateCcw className="size-3.5" /> Revisar
        </button>
      </div>

      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {visibleSteps.map((step) => (
            <motion.li
              layout
              key={step.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className={cn(
                "group flex flex-col gap-2 rounded-lg border px-3 py-2.5",
                step.answered ? "border-transparent bg-muted/50" : "border-border bg-background hover:bg-muted/30",
              )}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={step.answered}
                  aria-label={step.answered ? `Revisar ${step.title}` : `Responder ${step.title}`}
                  onClick={() => setExpanded((current) => current === step.id ? null : step.id)}
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                    step.answered ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/40 bg-background",
                  )}
                >
                  {step.answered && <Check className="size-3.5" strokeWidth={3} />}
                </button>
                <button type="button" aria-expanded={expanded === step.id} onClick={() => setExpanded((current) => current === step.id ? null : step.id)} className="flex min-w-0 flex-1 items-start justify-between gap-3 text-left">
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-medium", step.answered ? "text-muted-foreground line-through" : "text-foreground")}>{step.title}</span>
                    {step.description && <span className="mt-0.5 block text-[11px] text-muted-foreground">{step.description}</span>}
                  </span>
                  <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform", expanded === step.id && "rotate-180")} />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {expanded === step.id && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="ml-8 space-y-3 border-t border-border/60 pt-3">
                      {step.content}
                      {step.fields.map((field) => (
                        <OnboardingField key={field.id} field={field} value={values[field.id] ?? ""} readOnly={readOnly} onChange={(value) => setField(field.id, value)} />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {visibleSteps.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <Check className="size-5 text-emerald-700 dark:text-emerald-500" />
          <p className="text-sm font-medium">Todos os itens foram concluídos</p>
          <p className="text-xs text-muted-foreground">Desative o filtro para revisar as respostas.</p>
        </div>
      )}

      {percent === 100 && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
            <Sparkles className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Etapa concluída</p>
            <p className="text-xs leading-5 text-emerald-700/80 dark:text-emerald-300/80">Todos os itens desta etapa foram respondidos.</p>
          </div>
        </div>
      )}

      {!readOnly && (
        <button type="button" disabled={saving || doneCount !== steps.length} onClick={() => void complete()} className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Salvando..." : "Concluir etapa"}
        </button>
      )}
    </div>
  );
}

function OnboardingField({
  field,
  value,
  readOnly,
  onChange,
}: {
  field: MultiStepField;
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  const shell = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/30";

  if (field.type === "choice") {
    return (
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-semibold text-foreground">{field.label}{field.required && <span className="text-destructive"> *</span>}</legend>
        {field.options.map((option) => (
          <label key={option.value} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-xs", value === option.value ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground", option.disabled || readOnly ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
            <input type="radio" name={field.id} value={option.value} checked={value === option.value} disabled={option.disabled || readOnly} onChange={() => onChange(option.value)} />
            <span>
              <span className="block font-medium">{option.label}</span>
              {option.description && <span className="mt-0.5 block text-[10px]">{option.description}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    );
  }

  if (field.type === "select") {
    return (
      <label className="block text-xs font-medium text-foreground">
        {field.label}{field.required && <span className="text-destructive"> *</span>}
        <select value={value} disabled={readOnly} onChange={(event) => onChange(event.target.value)} className={cn(shell, "mt-1.5")}>
          <option value="">{field.placeholder || "Selecione"}</option>
          {field.options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
        </select>
      </label>
    );
  }

  return (
    <label className="block text-xs font-medium text-foreground">
      {field.label}{field.required && <span className="text-destructive"> *</span>}
      {field.type === "textarea" ? (
        <textarea value={value} disabled={readOnly} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} className={cn(shell, "mt-1.5 min-h-20 resize-y")} />
      ) : (
        <input type={field.type} value={value} disabled={readOnly} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} className={cn(shell, "mt-1.5")} />
      )}
    </label>
  );
}
