import { useState } from "react";
import { ApprovalCard, type ApprovalCardQuestion, type ApprovalCardAnswers } from "@/components/agents/approval-card";
import { Button } from "@/components/ui/button";

export const ROTULOS_CHECKLIST = {
  previousQuestion: "Pergunta anterior", nextQuestion: "Próxima pergunta",
  questionProgress: "Pergunta {current} de {total}", inputRequired: "Aguardando resposta",
  submitting: "Salvando", answered: "Etapa revisada", submit: "Finalizar etapa",
  customPlaceholder: "Observação ou motivo (opcional)",
};

export function ChecklistPerguntas({ questions, answers, onAnswersChange, readonly, aoSalvar }: {
  questions: ApprovalCardQuestion[];
  answers: ApprovalCardAnswers;
  onAnswersChange: (answers: ApprovalCardAnswers) => void;
  readonly: boolean;
  aoSalvar: () => Promise<boolean>;
}) {
  const [step, setStep] = useState(() => Math.max(0, questions.findIndex(q => !answers[q.id]?.selected.length)));
  const [status, setStatus] = useState<"pending" | "submitting" | "answered">("pending");
  if (!questions.length) return null;
  return <div className="min-w-0 space-y-2">
    <ApprovalCard
      questions={questions}
      answers={answers}
      onAnswersChange={readonly ? undefined : onAnswersChange}
      step={step}
      onStepChange={setStep}
      status={status}
      labels={ROTULOS_CHECKLIST}
      submitLabel={readonly ? "Finalizar revisão" : "Salvar etapa"}
      onSubmit={async () => {
        if (readonly) { setStatus("answered"); return; }
        setStatus("submitting");
        try { setStatus(await aoSalvar() ? "answered" : "pending"); }
        catch { setStatus("pending"); }
      }}
      result="Etapa revisada. As pendências permanecem registradas."
      className="max-w-full"
    />
    {status === "answered" && <Button type="button" variant="outline" size="sm" onClick={() => { setStep(0); setStatus("pending"); }}>Revisar respostas</Button>}
  </div>;
}
