import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-11 w-11",
} as const;

const ICON_CLASSES = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-5 w-5",
} as const;

export interface BackTopProps {
  size?: keyof typeof SIZE_CLASSES;
  /** Scroll position (px) after which the button appears */
  threshold?: number;
  /** Positions the button at the bottom-right of the nearest positioned ancestor */
  absolute?: boolean;
  /** Distance (px) from the bottom-right corner when `absolute` is set */
  offset?: number;
  className?: string;
}

export function BackTop({
  size = "md",
  threshold = 300,
  absolute = false,
  offset = 16,
  className,
}: BackTopProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const atualizar = () => setVisible(window.scrollY > threshold);
    atualizar();
    window.addEventListener("scroll", atualizar, { passive: true });
    return () => window.removeEventListener("scroll", atualizar);
  }, [threshold]);

  if (!visible) return null;

  const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <button
      type="button"
      aria-label="Voltar ao topo"
      title="Voltar ao topo"
      onClick={() => window.scrollTo({ top: 0, behavior: reduzirMovimento ? "auto" : "smooth" })}
      style={absolute ? { bottom: offset, right: offset } : undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        absolute && "absolute z-30",
        SIZE_CLASSES[size],
        className
      )}
    >
      <ArrowUp className={ICON_CLASSES[size]} aria-hidden="true" />
    </button>
  );
}
