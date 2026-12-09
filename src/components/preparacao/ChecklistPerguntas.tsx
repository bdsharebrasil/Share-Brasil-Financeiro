import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ApprovalCardQuestion, ApprovalCardAnswers } from "@/components/agents/approval-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/motion/button";
import { Check, CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export const ROTULOS_CHECKLIST = {
  previousQuestion: "Pergunta anterior",
  nextQuestion: "Próxima pergunta",
  questionProgress: "Pergunta {current} de {total}",
  inputRequired: "Aguardando resposta",
  submitting: "Salvando",
  answered: "Etapa revisada",
  submit: "Salvar etapa",
  customPlaceholder: "Observação ou motivo (opcional)",
};

export function ChecklistPerguntas({
  questions,
  answers,
  onAnswersChange,
  readonly,
  aoSalvar,
}: {
  questions: ApprovalCardQuestion[];
  answers: ApprovalCardAnswers;
  onAnswersChange: (answers: ApprovalCardAnswers) => void;
  readonly: boolean;
  aoSalvar: () => Promise<boolean>;
}) {
  const [aberta, setAberta] = useState<string | undefined>(() =>
    questions.find((q) => !(answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length)))?.id,
  );
  const [salvando, setSalvando] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const [erro, setErro] = useState(false);
  const salvandoRef = useRef(false);

  if (!questions.length) return null;

  const respondidas = questions.filter(
    (q) => answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length),
  ).length;
  const percentual = Math.round((respondidas / questions.length) * 100);

  const salvarPergunta = async (question: ApprovalCardQuestion) => {
    if (
      readonly ||
      salvandoRef.current ||
      !(question.canContinue ?? Boolean(answers[question.id]?.selected?.length))
    ) {
      return;
    }
    salvandoRef.current = true;
    setErro(false);
    setSalvando(question.id);
    try {
      if (await aoSalvar()) {
        const atualIdx = questions.findIndex((q) => q.id === question.id);
        const proximaPendente = questions.find(
          (q, idx) => idx > atualIdx && !(answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length)),
        );
        setAberta(proximaPendente?.id);
      } else {
        setErro(true);
      }
    } catch {
      setErro(true);
    } finally {
      salvandoRef.current = false;
      setSalvando(null);
    }
  };

  return (
    <section className="min-w-0 space-y-4" data-checklist-grid>
      <div className="rounded-2xl border border-border/70 bg-card/90 p-3.5 shadow-sm sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-foreground sm:text-sm">
          <span>Progresso do checklist</span>
          <span className="inline-flex items-center gap-1.5 tabular-nums text-primary">
            <span>
              {respondidas}/{questions.length}
            </span>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold">
              {percentual}%
            </span>
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Respostas registradas"
          aria-valuenow={respondidas}
          aria-valuemin={0}
          aria-valuemax={questions.length}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <motion.div
            initial={false}
            animate={{ width: `${percentual}%` }}
            transition={{ duration: reduce ? 0 : 0.25 }}
            className="h-full rounded-full bg-primary"
          />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
        {questions.map((question) => {
          const answer = answers[question.id] || { selected: [] };
          const selected = answer.selected?.[0];
          const concluida = Boolean(selected || (question.canContinue && !question.options?.length));
          const isAberta = aberta === question.id;

          return (
            <Accordion
              key={question.id}
              type="single"
              collapsible
              value={isAberta ? question.id : ""}
              onValueChange={(value) => setAberta(value || undefined)}
              className={cn(
                "min-w-0 rounded-2xl border bg-card px-3.5 shadow-sm transition-colors sm:px-4",
                isAberta
                  ? "border-primary/40 ring-1 ring-primary/15"
                  : concluida
                    ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                    : "border-border/70 hover:border-border",
              )}
            >
              <AccordionItem value={question.id} className="border-0">
                <AccordionTrigger className="gap-2.5 py-3.5 text-sm font-semibold no-underline hover:no-underline">
                  <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                    {concluida ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                    ) : (
                      <Circle className="size-4 shrink-0 text-amber-500/80" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 break-words leading-snug">{question.title}</span>
                  </span>
                  {selected && (
                    <span className="max-w-[42%] shrink-0 truncate rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                      {question.options?.find((o) => o.value === selected)?.label || selected}
                    </span>
                  )}
                </AccordionTrigger>
                <AccordionContent className="pb-4 pt-1">
                  <AnimatePresence initial={false}>
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      className="min-w-0 space-y-3"
                    >
                      {question.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">{question.description}</p>
                      )}
                      {question.content && <div className="min-w-0 w-full">{question.content}</div>}
                      {question.options && question.options.length > 0 && (
                        <div className="flex flex-col gap-2">
                          {question.options.map((option) => {
                            const ativo = selected === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                disabled={readonly || Boolean(salvando) || option.disabled}
                                onClick={() =>
                                  onAnswersChange({
                                    ...answers,
                                    [question.id]: { ...answer, selected: [option.value] },
                                  })
                                }
                                className={cn(
                                  "flex min-h-11 w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all",
                                  ativo
                                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                    : "border-border bg-background text-foreground hover:bg-secondary/70",
                                  (readonly || option.disabled) && "cursor-not-allowed opacity-60",
                                )}
                              >
                                <span
                                  className={cn(
                                    "grid size-4 shrink-0 place-items-center rounded-full border",
                                    ativo ? "border-primary-foreground bg-primary" : "border-muted-foreground/50",
                                  )}
                                >
                                  {ativo && <span className="size-1.5 rounded-full bg-primary-foreground" />}
                                </span>
                                <span className="min-w-0 flex-1 break-words">{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {question.allowCustom && (
                        <textarea
                          value={answer.custom || ""}
                          disabled={readonly || Boolean(salvando)}
                          onChange={(event) =>
                            onAnswersChange({
                              ...answers,
                              [question.id]: { ...answer, custom: event.target.value },
                            })
                          }
                          placeholder={question.customPlaceholder || ROTULOS_CHECKLIST.customPlaceholder}
                          className="min-h-20 w-full rounded-xl border border-border bg-background p-3 text-sm outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      )}
                      <Button
                        type="button"
                        size="sm"
                        className="h-11 w-full rounded-xl text-sm font-semibold"
                        disabled={readonly || !(question.canContinue ?? Boolean(selected)) || Boolean(salvando)}
                        onClick={() => void salvarPergunta(question)}
                      >
                        {salvando === question.id ? (
                          "Salvando…"
                        ) : (
                          <>
                            <Check size={16} /> Salvar resposta
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </AnimatePresence>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          );
        })}
      </div>

      {erro && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
          Não foi possível salvar. Confira a conexão e tente novamente.
        </p>
      )}
    </section>
  );
}
