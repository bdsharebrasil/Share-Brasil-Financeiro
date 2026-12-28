export type TrainingDepartment =
  | "Cliente"
  | "Coordenação"
  | "Coordenação e Tripulante"
  | "Tripulantes"
  | "Financeiro"
  | "Financeiro Master"
  | "Holding"
  | "Sócios"
  | "Cotistas"
  | "Sistema";

export type TrainingNodeType =
  | "activity"
  | "decision"
  | "approval"
  | "shared"
  | "completion";

export type TrainingNodeIcon =
  | "request"
  | "approval"
  | "calendar"
  | "checklist"
  | "plane"
  | "fuel"
  | "receipt"
  | "payment"
  | "mail"
  | "customer"
  | "finance"
  | "holding"
  | "people"
  | "end"
  | "branch"
  | "history"
  | "send";

export interface TrainingNodeDetails {
  objective: string;
  responsible: string;
  instructions: string[];
  information: string[];
  rules: string[];
  after: string;
  alerts?: string[];
}

export interface TrainingNode {
  id: string;
  title: string;
  department: TrainingDepartment;
  summary: string;
  type: TrainingNodeType;
  icon: TrainingNodeIcon;
  details: TrainingNodeDetails;
  position: { x: number; y: number };
  highlight?: "danger" | "warning" | "success";
}

export interface TrainingEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  kind?: "default" | "success" | "warning" | "danger";
}

export interface TrainingProcess {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  nodes: TrainingNode[];
  edges: TrainingEdge[];
}

export interface PermissionRow {
  action: string;
  financeiro: "allowed" | "denied";
  master: "allowed" | "denied";
  note: string;
}
