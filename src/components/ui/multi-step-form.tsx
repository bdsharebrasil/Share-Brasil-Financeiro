/**
 * PrequelUI Animate — MIT — https://prequeluianimate.terravidhal.me
 */

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

function useHydratedReducedMotion() {
  const reduce = useReducedMotion() ?? false;
  const mounted = React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted ? reduce : false;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export type MultiStepOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

const MAX_OPCOES_EM_CARTOES = 4;

type FieldBase = {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
};

export type MultiStepField =
  | (FieldBase & {
      type: "text" | "email" | "textarea";
      placeholder?: string;
      autoComplete?: string;
    })
  | (FieldBase & {
      type: "select";
      placeholder?: string;
      options: MultiStepOption[];
    })
  | (FieldBase & {
      type: "choice";
      options: MultiStepOption[];
    });

export type MultiStepStep = {
  id: string;
  title: string;
  description?: string;
  /** Conteúdo livre exibido antes dos campos da etapa. */
  content?: React.ReactNode;
  /** Quando false, o botão de avançar fica desabilitado nesta etapa. */
  canAdvance?: boolean;
  /** Marca a etapa como respondida na barra de progresso; sem valor, usa as etapas já percorridas. */
  answered?: boolean;
  fields: MultiStepField[];
};

export type MultiStepFormProps = Omit<
  React.ComponentProps<"form">,
  "onSubmit" | "defaultValue"
> & {
  /** Ordered steps. */
  steps: MultiStepStep[];
  /** Card heading above the progress indicator. */
  title?: string;
  /** Optional sentence under the heading. */
  description?: string;
  /** Label of the primary action on intermediate steps. */
  nextLabel?: string;
  /** Label of the secondary action. */
  backLabel?: string;
  /** Label of the primary action on the last step. */
  submitLabel?: string;
  /** Label of the action that returns from the success panel to the first step. */
  restartLabel?: string;
  /** Heading shown after a successful submit. */
  successTitle?: string;
  /** Sentence shown after a successful submit. */
  successDescription?: string;
  /** Message shown when `onBeforeNext` reports a failure. */
  saveErrorMessage?: string;
  /** Initial field values keyed by field id, used when `values` is not provided. */
  defaultValues?: Record<string, string>;
  /** Controlled field values keyed by field id. */
  values?: Record<string, string>;
  /** Called with the next values whenever a field changes. */
  onValuesChange?: (values: Record<string, string>) => void;
  /** Index of the step shown on mount. */
  initialStep?: number;
  /** Disables field editing while keeping navigation and validation-free browsing. */
  readOnly?: boolean;
  /** Runs before leaving a step; returning false keeps the visitor on it. */
  onBeforeNext?: (
    step: MultiStepStep,
    values: Record<string, string>,
  ) => boolean | Promise<boolean>;
  /** Called with the collected values when the last step is submitted. */
  onComplete?: (values: Record<string, string>) => void;
  /** Called when the visitor moves between steps. */
  onStepChange?: (index: number, step: MultiStepStep) => void;
  /** Replace the default success panel. */
  renderSuccess?: (values: Record<string, string>) => React.ReactNode;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fieldShell =
  "w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30";

const labelClass = "flex items-center gap-1 text-sm font-medium text-foreground";

function RequiredMark() {
  return (
    <span className="text-rose-500 dark:text-rose-400" aria-hidden="true">
      *
    </span>
  );
}

/**
 * A multi-step form with a progress bar and step markers, directional slide
 * transitions, per-step validation with inline errors, native selects and radio
 * cards, an animated success panel and a restart action. Enter submits the current
 * step, invalid fields receive focus, and completed steps can be revisited.
 *
 * @requires react, motion/react, lucide-react
 */
export function MultiStepForm({
  steps,
  title,
  description,
  nextLabel = "Continuar",
  backLabel = "Voltar",
  submitLabel = "Enviar",
  restartLabel = "Recomeçar",
  successTitle = "Tudo certo",
  successDescription = "Suas respostas foram salvas.",
  saveErrorMessage = "Não foi possível salvar. Confira a conexão e tente novamente.",
  defaultValues,
  values: valuesProp,
  onValuesChange,
  initialStep = 0,
  readOnly = false,
  onBeforeNext,
  onComplete,
  onStepChange,
  renderSuccess,
  className,
  ...props
}: MultiStepFormProps) {
  const reduce = useHydratedReducedMotion();
  const prefix = React.useId().replace(/[^a-zA-Z0-9-]/g, "");
  const controlled = valuesProp !== undefined;
  const [internalValues, setInternalValues] = React.useState<Record<string, string>>(
    () => defaultValues ?? {},
  );
  const values = controlled ? valuesProp : internalValues;
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [index, setIndex] = React.useState(() =>
    Math.max(0, Math.min(initialStep, steps.length - 1)),
  );
  const [direction, setDirection] = React.useState(1);
  const [done, setDone] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveFailed, setSaveFailed] = React.useState(false);
  const fieldRefs = React.useRef<Record<string, HTMLElement | null>>({});
  const successRef = React.useRef<HTMLDivElement>(null);
  const navigated = React.useRef(false);
  const atual = Math.min(index, Math.max(steps.length - 1, 0));
  const step = steps[atual];
  const isLast = atual === steps.length - 1;
  const bloqueado = !readOnly && step?.canAdvance === false;

  const focusFirstField = (target: MultiStepStep | undefined) => {
    const firstField = target?.fields[0];
    if (!firstField) return;
    const id = firstField.id;
    window.requestAnimationFrame(() => {
      fieldRefs.current[id]?.focus({ preventScroll: true });
    });
  };

  React.useEffect(() => {
    if (!done) return;
    successRef.current?.focus({ preventScroll: true });
  }, [done]);

  if (steps.length === 0) return null;

  const commitValues = (next: Record<string, string>) => {
    if (!controlled) setInternalValues(next);
    onValuesChange?.(next);
  };

  const validate = (current: MultiStepStep) => {
    const nextErrors: Record<string, string> = {};
    for (const field of current.fields) {
      const value = (values[field.id] ?? "").trim();
      if (field.required && value.length === 0) {
        nextErrors[field.id] = "Este campo é obrigatório.";
        continue;
      }
      if (field.type === "email" && value.length > 0 && !EMAIL_PATTERN.test(value)) {
        nextErrors[field.id] = "Informe um e-mail válido.";
      }
    }
    return nextErrors;
  };

  const focusFirstError = (nextErrors: Record<string, string>) => {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const node = fieldRefs.current[firstKey];
    node?.focus({ preventScroll: true });
  };

  const goTo = (nextIndex: number) => {
    const clamp = Math.max(0, Math.min(steps.length - 1, nextIndex));
    if (clamp === atual) return;
    navigated.current = true;
    setDirection(clamp > atual ? 1 : -1);
    setErrors({});
    setSaveFailed(false);
    setIndex(clamp);
    const nextStep = steps[clamp];
    if (nextStep) onStepChange?.(clamp, nextStep);
  };

  const submit = () => {
    onComplete?.(values);
    setDone(true);
  };

  const advance = async () => {
    const current = steps[atual];
    if (!current || saving) return;
    if (!readOnly) {
      const nextErrors = validate(current);
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        focusFirstError(nextErrors);
        return;
      }
      if (onBeforeNext) {
        setSaving(true);
        setSaveFailed(false);
        let saved = false;
        try {
          saved = await onBeforeNext(current, values);
        } catch {
          saved = false;
        }
        setSaving(false);
        if (!saved) {
          setSaveFailed(true);
          return;
        }
      }
    }
    if (isLast) {
      submit();
      return;
    }
    goTo(atual + 1);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void advance();
  };

  const update = (id: string, value: string) => {
    commitValues({ ...values, [id]: value });
    setErrors((previous) => {
      if (!previous[id]) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  };

  const reset = () => {
    if (!controlled) setInternalValues(defaultValues ?? {});
    setErrors({});
    setSaveFailed(false);
    setIndex(0);
    setDirection(1);
    setDone(false);
    navigated.current = true;
    focusFirstField(steps[0]);
  };

  const progress = ((atual + 1) / steps.length) * 100;

  if (done) {
    return (
      <div
        ref={successRef}
        data-slot="multi-step-form"
        data-state="complete"
        role="status"
        aria-live="polite"
        aria-label={successTitle}
        tabIndex={-1}
        className={cn(
          "flex w-full max-w-xl flex-col gap-6 rounded-2xl border bg-card p-6 text-card-foreground shadow-sm outline-none sm:p-8",
          className,
        )}
      >
        {renderSuccess ? (
          renderSuccess(values)
        ) : (
          <>
            <div className="flex flex-col items-center gap-4 text-center">
              <motion.span
                initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 320, damping: 18 }
                }
                className="flex size-14 items-center justify-center rounded-full bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-400"
              >
                <Check className="size-7" aria-hidden="true" />
              </motion.span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-xl font-semibold tracking-[-0.02em]">
                  {successTitle}
                </h3>
                <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                  {successDescription}
                </p>
              </div>
            </div>

            <dl className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-4 text-sm">
              {steps.flatMap((currentStep) =>
                currentStep.fields.map((field) => {
                  const value = values[field.id];
                  const rendered =
                    field.type === "select" || field.type === "choice"
                      ? (field.options.find((option) => option.value === value)
                          ?.label ?? value)
                      : value;
                  if (!rendered) return null;
                  return (
                    <div
                      key={field.id}
                      className="flex items-start justify-between gap-4"
                    >
                      <dt className="text-muted-foreground">
                        {field.type === "choice" ? currentStep.title : field.label}
                      </dt>
                      <dd className="text-right font-medium">{rendered}</dd>
                    </div>
                  );
                }),
              )}
            </dl>
          </>
        )}

        <button
          type="button"
          onClick={reset}
          className="mx-auto inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {restartLabel}
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      data-slot="multi-step-form"
      data-state="editing"
      className={cn(
        "flex w-full max-w-xl flex-col gap-6 rounded-2xl border bg-card p-6 text-card-foreground shadow-sm sm:p-8",
        className,
      )}
      {...props}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          {title ? (
            <h3 className="text-lg font-semibold tracking-[-0.02em]">{title}</h3>
          ) : null}
          {description ? (
            <p className="text-sm leading-5 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-muted-foreground">
              Etapa {atual + 1} de {steps.length}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {Math.round(progress)}%
            </span>
          </div>
          <span
            role="progressbar"
            aria-label="Progresso do formulário"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={atual + 1}
            aria-valuetext={`Etapa ${atual + 1} de ${steps.length}`}
            className="block h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <motion.span
              className="block h-full rounded-full bg-primary"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 210, damping: 28 }
              }
            />
          </span>

          <ol className="flex items-center gap-2">
            {steps.map((currentStep, currentIndex) => {
              const explicit = currentStep.answered !== undefined;
              const answered = currentStep.answered ?? currentIndex < atual;
              const active = currentIndex === atual;
              return (
                <li key={currentStep.id} className="flex min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => goTo(currentIndex)}
                    disabled={saving}
                    aria-current={active ? "step" : undefined}
                    aria-label={`Etapa ${currentIndex + 1}: ${currentStep.title}`}
                    className={cn(
                      "group flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                      active ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums transition-colors",
                        explicit
                          ? answered
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-orange-500 bg-orange-500 text-white"
                          : answered && !active
                            ? "border-primary bg-primary text-primary-foreground"
                            : active
                              ? "border-primary text-primary"
                              : "border-border text-muted-foreground",
                        explicit && active && "ring-2 ring-ring ring-offset-1 ring-offset-card",
                      )}
                    >
                      {!explicit && answered && !active ? (
                        <Check className="size-3" aria-hidden="true" />
                      ) : (
                        currentIndex + 1
                      )}
                    </span>
                    <span className="hidden truncate sm:block">
                      {currentStep.title}
                    </span>
                  </button>
                  {currentIndex < steps.length - 1 ? (
                    <span
                      className={cn(
                        "my-auto h-px w-3 shrink-0 sm:w-5",
                        answered ? (explicit ? "bg-emerald-500/50" : "bg-primary/50") : "bg-border",
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Etapa {atual + 1} de {steps.length}: {step?.title}
      </p>

      <AnimatePresence
        mode="wait"
        custom={direction}
        initial={false}
        onExitComplete={() => {
          if (navigated.current) focusFirstField(step);
        }}
      >
        {step ? (
          <motion.div
            key={step.id}
            custom={direction}
            initial={
              reduce ? false : { opacity: 0, x: direction > 0 ? 36 : -36 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, x: direction > 0 ? -36 : 36 }
            }
            transition={{ duration: reduce ? 0 : 0.26, ease: EASE }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1">
              <h4 className="text-base font-semibold tracking-[-0.01em]">
                {step.title}
              </h4>
              {step.description ? (
                <p className="text-sm leading-5 text-muted-foreground">
                  {step.description}
                </p>
              ) : null}
            </div>

            {step.content ? <div className="min-w-0">{step.content}</div> : null}

            <fieldset
              disabled={readOnly}
              className="flex min-w-0 flex-col gap-4 border-0 p-0"
            >
              {step.fields.map((field) => {
                const value = values[field.id] ?? "";
                const error = errors[field.id];
                const describedBy = [
                  field.helper ? `${prefix}-${field.id}-help` : null,
                  error ? `${prefix}-${field.id}-error` : null,
                ]
                  .filter(Boolean)
                  .join(" ");

                if (field.type === "choice" && field.options.length <= MAX_OPCOES_EM_CARTOES) {
                  return (
                    <fieldset
                      key={field.id}
                      className="flex flex-col gap-2"
                      aria-describedby={describedBy || undefined}
                    >
                      <legend className={labelClass}>
                        {field.label}
                        {field.required ? <RequiredMark /> : null}
                      </legend>
                      <div className="flex flex-col gap-2">
                        {field.options.map((option, optionIndex) => {
                          const optionId = `${prefix}-${field.id}-${option.value}`;
                          const selected = value === option.value;
                          return (
                            <label
                              key={option.value}
                              htmlFor={optionId}
                              className={cn(
                                "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all",
                                "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-card",
                                selected
                                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                  : "border-border bg-background text-foreground hover:bg-secondary/70",
                                option.disabled && "cursor-not-allowed opacity-60",
                              )}
                            >
                              <input
                                ref={(node) => {
                                  if (optionIndex === 0) {
                                    fieldRefs.current[field.id] = node;
                                  }
                                }}
                                id={optionId}
                                name={field.id}
                                type="radio"
                                value={option.value}
                                checked={selected}
                                disabled={option.disabled}
                                onChange={() => update(field.id, option.value)}
                                className="sr-only"
                              />
                              <span
                                className={cn(
                                  "grid size-4 shrink-0 place-items-center rounded-full border",
                                  selected
                                    ? "border-primary-foreground bg-primary"
                                    : "border-muted-foreground/50",
                                )}
                                aria-hidden="true"
                              >
                                {selected ? (
                                  <span className="size-1.5 rounded-full bg-primary-foreground" />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1 break-words">
                                {option.label}
                              </span>
                              {option.description ? (
                                <span className="text-xs leading-5 text-muted-foreground">
                                  {option.description}
                                </span>
                              ) : null}
                            </label>
                          );
                        })}
                      </div>
                      {field.helper ? (
                        <p
                          id={`${prefix}-${field.id}-help`}
                          className="text-xs text-muted-foreground"
                        >
                          {field.helper}
                        </p>
                      ) : null}
                      {error ? (
                        <p
                          id={`${prefix}-${field.id}-error`}
                          role="alert"
                          className="text-xs font-medium text-rose-600 dark:text-rose-400"
                        >
                          {error}
                        </p>
                      ) : null}
                    </fieldset>
                  );
                }

                return (
                  <div key={field.id} className="flex flex-col gap-1.5">
                    <label htmlFor={`${prefix}-${field.id}`} className={labelClass}>
                      {field.label}
                      {field.required ? <RequiredMark /> : null}
                    </label>

                    {field.type === "select" || field.type === "choice" ? (
                      <select
                        ref={(node) => {
                          fieldRefs.current[field.id] = node;
                        }}
                        id={`${prefix}-${field.id}`}
                        name={field.id}
                        value={value}
                        required={field.required}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy || undefined}
                        onChange={(event) =>
                          update(field.id, event.target.value)
                        }
                        className={cn(
                          fieldShell,
                          "cursor-pointer appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9",
                          error ? "border-rose-500/60" : "border-border",
                        )}
                        style={{
                          backgroundImage:
                            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
                        }}
                      >
                        <option value="" disabled>
                          {field.type === "select" && field.placeholder
                            ? field.placeholder
                            : field.type === "select"
                              ? "Selecione uma opção"
                              : "Selecione uma resposta"}
                        </option>
                        {field.options.map((option) => (
                          <option
                            key={option.value}
                            value={option.value}
                            disabled={option.disabled}
                          >
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "textarea" ? (
                      <textarea
                        ref={(node) => {
                          fieldRefs.current[field.id] = node;
                        }}
                        id={`${prefix}-${field.id}`}
                        name={field.id}
                        value={value}
                        required={field.required}
                        rows={3}
                        placeholder={field.placeholder}
                        autoComplete={field.autoComplete}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy || undefined}
                        onChange={(event) =>
                          update(field.id, event.target.value)
                        }
                        className={cn(
                          fieldShell,
                          "min-h-20 resize-y",
                          error ? "border-rose-500/60" : "border-border",
                        )}
                      />
                    ) : (
                      <input
                        ref={(node) => {
                          fieldRefs.current[field.id] = node;
                        }}
                        id={`${prefix}-${field.id}`}
                        name={field.id}
                        type={field.type}
                        value={value}
                        required={field.required}
                        placeholder={field.placeholder}
                        autoComplete={field.autoComplete}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy || undefined}
                        onChange={(event) =>
                          update(field.id, event.target.value)
                        }
                        className={cn(
                          fieldShell,
                          error ? "border-rose-500/60" : "border-border",
                        )}
                      />
                    )}

                    {field.helper ? (
                      <p
                        id={`${prefix}-${field.id}-help`}
                        className="text-xs text-muted-foreground"
                      >
                        {field.helper}
                      </p>
                    ) : null}
                    {error ? (
                      <p
                        id={`${prefix}-${field.id}-error`}
                        role="alert"
                        className="text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        {error}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </fieldset>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {saveFailed ? (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {saveErrorMessage}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <button
          type="button"
          onClick={() => goTo(atual - 1)}
          disabled={atual === 0 || saving}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {backLabel}
        </button>

        {readOnly && isLast ? null : (
          <button
            type="submit"
            disabled={saving || bloqueado}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50"
          >
            {saving ? "Salvando…" : isLast ? submitLabel : nextLabel}
            {isLast ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <ArrowRight className="size-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </form>
  );
}

export default MultiStepForm;
