import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ApprovalCardQuestion, ApprovalCardAnswers } from "@/components/agents/approval-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const ROTULOS_CHECKLIST = {
  previousQuestion: "Pergunta anterior", nextQuestion: "Próxima pergunta",
  questionProgress: "Pergunta {current} de {total}", inputRequired: "Aguardando resposta",
  submitting: "Salvando", answered: "Etapa revisada", submit: "Salvar etapa",
  customPlaceholder: "Observação ou motivo (opcional)",
};

export function ChecklistPerguntas({ questions, answers, onAnswersChange, readonly, aoSalvar }: {
  questions: ApprovalCardQuestion[];
  answers: ApprovalCardAnswers;
  onAnswersChange: (answers: ApprovalCardAnswers) => void;
  readonly: boolean;
  aoSalvar: () => Promise<boolean>;
}) {
  const [aberta, setAberta] = useState<string | undefined>();
  const [salvando, setSalvando] = useState<string | null>(null);
  if (!questions.length) return null;

  const salvarPergunta = async (question: ApprovalCardQuestion) => {
    if (readonly || !answers[question.id]?.selected?.length) return;
    setSalvando(question.id);
    try {
      if (await aoSalvar()) setAberta(undefined);
    } finally {
      setSalvando(null);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2" data-checklist-grid>
      {questions.map((question) => {
        const answer = answers[question.id] || { selected: [] };
        const selected = answer.selected?.[0];
        return (
          <Accordion key={question.id} type="single" collapsible value={aberta === question.id ? question.id : ""} onValueChange={(value) => setAberta(value || undefined)} className="rounded-xl border border-border bg-card px-3 shadow-sm">
            <AccordionItem value={question.id} className="border-0">
              <AccordionTrigger className="gap-2 py-3 text-xs font-semibold no-underline hover:no-underline">
                <span className="min-w-0 flex-1 text-left">{question.title}</span>
                {selected && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">{question.options?.find((o) => o.value === selected)?.label || selected}</span>}
              </AccordionTrigger>
              <AccordionContent>
                <AnimatePresence initial={false}>
                  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-2">
                    {question.description && <p className="text-[11px] text-muted-foreground">{question.description}</p>}
                    {question.content}
                    {question.options?.map((option) => (
                      <button key={option.value} type="button" disabled={readonly || option.disabled} onClick={() => onAnswersChange({ ...answers, [question.id]: { ...answer, selected: [option.value] } })} className={cn("flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors", selected === option.value ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-secondary", (readonly || option.disabled) && "cursor-not-allowed opacity-60")}>
                        <span className={cn("grid h-4 w-4 place-items-center rounded-full border", selected === option.value && "border-primary bg-primary")}>{selected === option.value && <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />}</span>
                        <span>{option.label}</span>
                      </button>
                    ))}
                    {question.allowCustom && <textarea value={answer.custom || ""} disabled={readonly} onChange={(event) => onAnswersChange({ ...answers, [question.id]: { ...answer, custom: event.target.value } })} placeholder={question.customPlaceholder || ROTULOS_CHECKLIST.customPlaceholder} className="min-h-16 w-full rounded-lg border border-border bg-background p-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
                    <Button type="button" size="sm" className="h-8 w-full text-xs" disabled={readonly || !selected || salvando === question.id} onClick={() => void salvarPergunta(question)}>{salvando === question.id ? "Salvando…" : "Salvar"}</Button>
                  </motion.div>
                </AnimatePresence>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        );
      })}
    </div>
  );
}
