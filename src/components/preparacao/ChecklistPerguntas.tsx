import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ApprovalCard, type ApprovalCardQuestion, type ApprovalCardAnswers } from "@/components/agents/approval-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/motion/button";
import { Check, ClipboardCheck } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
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
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const [passo, setPasso] = useState(() => Math.max(0, questions.findIndex(q => !(answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length)))));
  const [concluido, setConcluido] = useState(false);
  const [erro, setErro] = useState(false);
  const salvandoRef = useRef(false);
  if (!questions.length) return null;
  const atual = Math.min(passo, questions.length - 1);
  const respondidas = questions.filter(q => answers[q.id]?.selected?.length || (q.canContinue && !q.options?.length)).length;
  const avancar = async (destino: number, finalizar = false) => {
    if (salvandoRef.current) return;
    if (readonly) { setPasso(destino); return; }
    salvandoRef.current = true;
    setSalvando(questions[atual].id);
    setErro(false);
    try {
      if (await aoSalvar()) {
        setPasso(destino);
        setConcluido(finalizar);
      } else setErro(true);
    } catch { setErro(true); }
    finally { salvandoRef.current = false; setSalvando(null); }
  };

  if (mobile) return (
    <section className="min-w-0 space-y-4" data-checklist-mobile>
      <div className="rounded-2xl bg-card p-4">
        <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold text-foreground">
          <span>Perguntas respondidas</span><span className="tabular-nums text-primary">{respondidas}/{questions.length}</span>
        </div>
        <div role="progressbar" aria-label="Respostas registradas" aria-valuenow={respondidas} aria-valuemin={0} aria-valuemax={questions.length} className="h-2 overflow-hidden rounded-full bg-muted">
          <motion.div initial={false} animate={{ width: `${respondidas / questions.length * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} className="h-full rounded-full bg-primary" />
        </div>
      </div>
      {concluido ? <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-2xl bg-card p-5 text-center">
        <ClipboardCheck className="mx-auto size-9 text-primary" aria-hidden />
        <h4 className="text-lg font-bold text-foreground">Respostas salvas</h4>
        <p className="text-sm text-muted-foreground">Confira as pendências antes de iniciar o voo.</p>
        <Button variant="outline" size="lg" className="w-full rounded-xl" onClick={() => { setConcluido(false); setPasso(0); }}>Revisar perguntas</Button>
      </motion.div> : <ApprovalCard
        className="rounded-2xl border border-border bg-card shadow-sm [&_button]:min-h-11 [&_button]:min-w-11 [&_h3]:text-lg [&_h3]:font-semibold [&_[role=radio]]:min-h-12"
        questions={questions.map(q => ({ ...q, autoAdvance: false }))}
        answers={answers} step={atual} status={salvando ? "submitting" : "pending"}
        labels={{ ...ROTULOS_CHECKLIST, dismiss: "Fechar", stepCount: "{current}/{total}" }}
        onAnswersChange={readonly || salvando ? undefined : onAnswersChange}
        onStepChange={destino => { if (destino < atual) { setPasso(destino); setErro(false); } else void avancar(destino); }}
        onSubmit={() => { if (readonly) setConcluido(true); else void avancar(atual, true); }}
        submitLabel={readonly ? "Revisado" : "Salvar etapa"}
      />}
      {erro && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">Não foi possível salvar. Confira a conexão e tente novamente.</p>}
    </section>
  );

  const salvarPergunta = async (question: ApprovalCardQuestion) => {
    if (readonly || salvandoRef.current || !(question.canContinue ?? Boolean(answers[question.id]?.selected?.length))) return;
    salvandoRef.current = true;
    setErro(false);
    setSalvando(question.id);
    try {
      if (await aoSalvar()) setAberta(undefined); else setErro(true);
    } catch { setErro(true); } finally {
      salvandoRef.current = false;
      setSalvando(null);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2" data-checklist-grid>
      {questions.map((question) => {
        const answer = answers[question.id] || { selected: [] };
        const selected = answer.selected?.[0];
        return (
          <Accordion key={question.id} type="single" collapsible value={aberta === question.id ? question.id : ""} onValueChange={(value) => setAberta(value || undefined)} className="rounded-2xl bg-card px-4 shadow-sm ring-1 ring-border/50">
            <AccordionItem value={question.id} className="border-0">
              <AccordionTrigger className="gap-3 py-4 text-sm font-semibold no-underline hover:no-underline">
                <span className="min-w-0 flex-1 text-left">{question.title}</span>
                {selected && <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{question.options?.find((o) => o.value === selected)?.label || selected}</span>}
              </AccordionTrigger>
              <AccordionContent>
                <AnimatePresence initial={false}>
                  <motion.div initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }} className="space-y-3">
                    {question.description && <p className="text-xs text-muted-foreground">{question.description}</p>}
                    {question.content}
                    {question.options?.map((option) => (
                      <button key={option.value} type="button" disabled={readonly || Boolean(salvando) || option.disabled} onClick={() => onAnswersChange({ ...answers, [question.id]: { ...answer, selected: [option.value] } })} className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors", selected === option.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-secondary", (readonly || option.disabled) && "cursor-not-allowed opacity-60")}>
                        <span className={cn("grid h-4 w-4 place-items-center rounded-full border", selected === option.value && "border-primary-foreground bg-primary")}>{selected === option.value && <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />}</span>
                        <span>{option.label}</span>
                      </button>
                    ))}
                    {question.allowCustom && <textarea value={answer.custom || ""} disabled={readonly || Boolean(salvando)} onChange={(event) => onAnswersChange({ ...answers, [question.id]: { ...answer, custom: event.target.value } })} placeholder={question.customPlaceholder || ROTULOS_CHECKLIST.customPlaceholder} className="min-h-20 w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
                    <Button type="button" size="sm" className="h-11 w-full rounded-xl text-sm font-semibold" disabled={readonly || !(question.canContinue ?? Boolean(selected)) || Boolean(salvando)} onClick={() => void salvarPergunta(question)}>{salvando === question.id ? "Salvando…" : <><Check size={16} /> Salvar resposta</>}</Button>
                  </motion.div>
                </AnimatePresence>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        );
      })}
      {erro && <p role="alert" className="col-span-full text-sm text-destructive">Não foi possível salvar. Tente novamente.</p>}
    </div>
  );
}
