import * as React from 'react';
import { AnimatedBadge, type AnimatedBadgeProps, type AnimatedBadgeStatus } from '@/components/motion/animated-badge';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const badgeVariants = cva(
  //
  // Whitespace-nowrap: Badges should never wrap.
  'whitespace-nowrap inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2' +
    ' hover-elevate ',
  {
    variants: {
      variant: {
        default:
          //  shadow-xs instead of shadow, no hover because we use hover-elevate
          'border-transparent bg-primary text-primary-foreground shadow-xs',
        secondary:
          //  no hover because we use hover-elevate
          'border-transparent bg-secondary text-secondary-foreground',
        destructive:
          //  shadow-xs instead of shadow, no hover because we use hover-elevate
          'border-transparent bg-destructive text-destructive-foreground shadow-xs',
        //  shadow-xs" - use badge outline variable
        outline: 'text-foreground border [border-color:var(--badge-outline)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps extends AnimatedBadgeProps, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, status, size = "sm", children, ...props }: BadgeProps) {
  const label = typeof children === "string" ? children.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() : "";
  let resolved: AnimatedBadgeStatus = variant === "destructive" ? "danger" : variant === "default" ? "info" : "neutral";
  if (/^(pago|paga|recebido|recebida|aprovado|aprovada|concluido|concluida|ativo|ativa|confirmado|confirmada|encerrado|encerrada)$/.test(label)) resolved = "success";
  if (/^(pendente|aberto|aberta|atencao|aguardando|solicitada)$/.test(label)) resolved = "warning";
  if (/^(erro|falha|vencido|vencida|reprovado|reprovada|cancelado|cancelada|bloqueado|bloqueada)$/.test(label)) resolved = "danger";
  if (/^(carregando|salvando|processando|sincronizando)$/.test(label)) resolved = "loading";
  return <AnimatedBadge {...props} className={className} size={size} status={status ?? resolved}>{children}</AnimatedBadge>;
}

export { Badge, badgeVariants };
