import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ApprovalCardQuestion, ApprovalCardAnswers } from "@/components/agents/approval-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ClickBurst } from "@/components/motion/click-burst";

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

function BotaoSetaCircular() {
  return (
    <div className="relative mr-1 h-8 w-8 shrink-0 overflow-hidden rounded-full bg-black dark:bg-white">
      <div className="absolute left-[-0.05em] top-[0.55em] grid h-full w-full place-content-center transition-all duration-200 group-hover:-translate-y-5 group-hover:translate-x-4">
        <svg
          width="15"
          height="15"
          viewBox="0 0 15 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 fill-white dark:fill-black"
        >
          <path
            d="M3.64645 11.3536C3.45118 11.1583 3.45118 10.8417 3.64645 10.6465L10.2929 4L6 4C5.72386 4 5.5 3.77614 5.5 3.5C5.5 3.22386 5.72386 3 6 3L11.5 3C11.6326 3 11.7598 3.05268 11.8536 3.14645C11.9473 3.24022 12 3.36739 12 3.5L12 9.00001C12 9.27615 11.7761 9.50001 11.5 9.50001C11.2239 9.50001 11 9.27615 11 9.00001V4.70711L4.35355 11.3536C4.15829 11.5488 3.84171 11.5488 3.64645 11.3536Z"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </svg>
        <svg
          width="15"
          height="15"
          viewBox="0 0 15 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="mb-1 h-4 w-4 -translate-x-4 fill-white dark:fill-black"
        >
          <path
            d="M3.64645 11.3536C3.45118 11.1583 3.45118 10.8417 3.64645 10.6465L10.2929 4L6 4C5.72386 4 5.5 3.77614 5.5 3.5C5.5 3.22386 5.72386 3 6 3L11.5 3C11.6326 3 11.7598 3.05268 11.8536 3.14645C11.9473 3.24022 12 3.36739 12 3.5L12 9.00001C12 9.27615 11.7761 9.50001 11.5 9.50001C11.2239 9.50001 11 9.27615 11 9.00001V4.70711L4.35355 11.3536C4.15829 11.5488 3.84171 11.5488 3.64645 11.3536Z"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </svg>
      </div>
    </div>
  );
}

export function ChecklistPerguntas({
  questions,
  answers,
  onAnswersChange,
  readonly,
  aoSalvar,
  etapaNome = "etapa",
}: {
  questions: ApprovalCardQuestion[];
  answers: ApprovalCardAnswers;
  onAnswersChange: (answers: ApprovalCardAnswers) => void;
  readonly: boolean;
  aoSalvar: () => Promise<boolean>;
  etapaNome?: string;
}) {
  const [aberta, setAberta] = useState<string | undefined>(() =>
    questions.find((q) => !(answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length)))?.id,
  );
  const [salvando, setSalvando] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const [erro, setErro] = useState(false);
  const salvandoRef = useRef(false);

  if (!questions.length) return null;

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
    <section className="min-w-0 space-y-3" data-checklist-grid>
      <div className="grid min-w-0 grid-cols-1 items-start gap-3 md:grid-cols-2">
        {questions.map((question) => {
          const answer = answers[question.id] || { selected: [] };
          const selected = answer.selected?.[0];
          const isAberta = aberta === question.id;

          // Cores por status:
          // - Amarelo: para fazer (sem seleção)
          // - Laranja: iniciou mas não concluiu (EM_ANDAMENTO / PENDENTE)
          // - Azul: salvou/finalizou mas tem pendência ou N/A (NAO_APLICAVEL ou observação)
          // - Verde: concluído (CONCLUIDO)
          const estadoCor =
            selected === "CONCLUIDO" || (!question.options?.length && question.canContinue)
              ? "verde"
              : selected === "NAO_APLICAVEL" || (selected && answer.custom?.trim())
                ? "azul"
                : selected === "EM_ANDAMENTO" || selected === "PENDENTE"
                  ? "laranja"
                  : "amarelo";

          const cardBorder = {
            verde: "border-[rgba(24,173,64,0.7)] bg-emerald-500/[0.03]",
            azul: "border-blue-500/40 bg-blue-500/[0.03]",
            laranja: "border-orange-500/45 bg-orange-500/[0.03]",
            amarelo: "border-amber-400/50 bg-amber-400/[0.03]",
          }[estadoCor];

          const badgeStyle = {
            verde: "border border-[rgba(51,138,44,1)] bg-emerald-500/15 text-[rgba(17,163,121,1)] dark:text-emerald-300",
            azul: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
            laranja: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
            amarelo: "bg-amber-400/20 text-amber-800 dark:text-amber-300",
          }[estadoCor];

          return (
            <Accordion
              key={question.id}
              type="single"
              collapsible
              value={isAberta ? question.id : ""}
              onValueChange={(value) => setAberta(value || undefined)}
              className={cn(
                "min-w-0 rounded-2xl border bg-card px-3.5 shadow-sm transition-all duration-200 sm:px-4",
                isAberta ? "border-primary/50 ring-2 ring-primary/15" : cardBorder,
              )}
            >
              <AccordionItem value={question.id} className="border-0">
                <AccordionTrigger className="gap-2.5 py-3.5 text-sm font-semibold no-underline hover:no-underline">
                  <span className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                    {estadoCor === "verde" ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                    ) : estadoCor === "azul" ? (
                      <CheckCircle2 className="size-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden />
                    ) : estadoCor === "laranja" ? (
                      <Clock className="size-4 shrink-0 text-orange-500" aria-hidden />
                    ) : (
                      <Circle className="size-4 shrink-0 text-amber-500" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 break-words leading-snug">{question.title}</span>
                  </span>
                  {selected && (
                    <span className={cn("max-w-[42%] shrink-0 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold", badgeStyle)}>
                      {question.options?.find((o) => o.value === selected)?.label || selected}
                    </span>
                  )}
                </AccordionTrigger>
                <AccordionContent className="pb-4 pt-1">
                  <AnimatePresence initial={false}>
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 26 }}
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
                      <ClickBurst enabled={!readonly && !salvando && Boolean(question.canContinue ?? Boolean(selected))} className="w-full">
                        <button
                          type="button"
                          disabled={readonly || !(question.canContinue ?? Boolean(selected)) || Boolean(salvando)}
                          onClick={() => void salvarPergunta(question)}
                          className="group flex h-11 w-full items-center justify-between rounded-full border border-border bg-background px-3 text-sm font-semibold text-foreground shadow-sm transition-all hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="pl-2">{salvando === question.id ? "Salvando…" : `Concluir ${etapaNome}`}</span>
                          <BotaoSetaCircular />
                        </button>
                      </ClickBurst>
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
