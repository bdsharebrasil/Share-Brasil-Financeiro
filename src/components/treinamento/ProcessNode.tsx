import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  AlertTriangle, ArrowRightLeft, CalendarDays, CheckCircle2, ClipboardCheck,
  Fuel, Landmark, Mail, ReceiptText, Send, Split, UserRound, UsersRound,
  Plane, CircleDollarSign, Building2, History,
} from "lucide-react";
import type { TrainingNode, TrainingNodeIcon } from "@/types/treinamento";

const icons: Record<TrainingNodeIcon, typeof ReceiptText> = {
  request: UserRound,
  approval: CheckCircle2,
  calendar: CalendarDays,
  checklist: ClipboardCheck,
  plane: Plane,
  fuel: Fuel,
  receipt: ReceiptText,
  payment: CircleDollarSign,
  mail: Mail,
  customer: UserRound,
  finance: Landmark,
  holding: Building2,
  people: UsersRound,
  end: AlertTriangle,
  branch: Split,
  history: History,
  send: Send,
};

export type TrainingFlowNodeData = { node: TrainingNode; selected: boolean };

export function ProcessNode({ data, selected }: NodeProps<Node<TrainingFlowNodeData>>) {
  const training = data.node;
  const Icon = icons[training.icon] ?? ArrowRightLeft;
  const border =
    training.highlight === "danger" ? "border-[hsl(var(--destructive))]"
    : training.highlight === "warning" ? "border-[hsl(var(--warning))]"
    : training.highlight === "success" ? "border-[hsl(var(--chart-2))]"
    : selected ? "border-primary" : "border-border";

  return (
    <button
      type="button"
      className={`w-[210px] rounded-xl border ${border} bg-card px-3 py-3 text-left shadow-sm transition-all hover:border-primary hover:shadow-md ${selected ? "ring-2 ring-primary/20" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-primary" />
      <div className="flex items-start gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
          <Icon size={17} />
        </div>
        <div className="min-w-0">
          <p className="line-clamp-2 text-[12px] font-bold leading-4 text-card-foreground">{training.title}</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.08em] text-primary">{training.department}</p>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{training.summary}</p>
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-primary" />
    </button>
  );
}
