import { AlertTriangle, CheckCircle2 } from "lucide-react";

export function Aviso({ children, erro = false, sucesso = false }: { children: React.ReactNode; erro?: boolean; sucesso?: boolean }) {
  return <div role={erro ? "alert" : "status"} className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${erro ? "border-destructive/35 bg-destructive/10 text-destructive" : sucesso ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300" : "border-primary/30 bg-primary/10 text-primary"}`}>
    {sucesso ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}{children}
  </div>;
}
