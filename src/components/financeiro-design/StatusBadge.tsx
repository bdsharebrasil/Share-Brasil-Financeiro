import { AnimatedBadge, type AnimatedBadgeStatus } from "@/components/motion/animated-badge";

const statuses: Record<string, { label: string; status: AnimatedBadgeStatus }> = {
  EM_ABERTO: { label: "Em aberto", status: "warning" },
  PENDENTE: { label: "Pendente", status: "warning" },
  PAGO: { label: "Pago", status: "success" },
  RECEBIDO: { label: "Recebido", status: "success" },
  EM_ATRASO: { label: "Em atraso", status: "danger" },
  ATRASADO: { label: "Atrasado", status: "danger" },
  CANCELADO: { label: "Cancelado", status: "neutral" },
  AGUARDANDO_REEMBOLSO: { label: "Aguardando reembolso", status: "info" },
  REEMBOLSADO: { label: "Reembolsado", status: "success" },
};

export function StatusBadge({ status }: { status: string }) {
  const config = statuses[status] ?? { label: status, status: "neutral" as const };
  return <AnimatedBadge status={config.status} size="sm">{config.label}</AnimatedBadge>;
}
