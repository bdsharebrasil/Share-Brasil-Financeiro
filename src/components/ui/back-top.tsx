import { ArrowUp } from "lucide-react";
import {
  AnimatePresence,
  type MotionValue,
  motion,
  type Transition,
  useAnimate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { type RefObject, useEffect, useState } from "react";
import { Tooltip } from "@/components/motion/tooltip";
import { EASE_IN, EASE_OUT, SPRING_PRESS } from "@/lib/ease";
import { PresenceGate } from "@/lib/presence-gate";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  sm: { button: "size-8", icon: "size-3.5" },
  md: { button: "size-10", icon: "size-4" },
  lg: { button: "size-12", icon: "size-5" },
} as const;

const RISE = 14;
const POP_SPRING = { type: "spring", stiffness: 420, damping: 15, mass: 0.7 } as const;
const FADE = { duration: 0.18, ease: EASE_OUT } as const;
const EXIT = { duration: 0.15, ease: EASE_OUT } as const;
const LAUNCH = { duration: 0.16, ease: EASE_IN } as const;
const LAUNCH_HEIGHT = -22;
const REFILL_FROM = 14;
const REFILL = { type: "spring", stiffness: 520, damping: 14, mass: 0.6 } as const;
const HOP: Transition = { duration: 0.36, ease: EASE_OUT, times: [0, 0.4, 1] };
const DONE_AT = 0.995;
const RADIUS = 19;

export interface BackTopProps {
  size?: keyof typeof SIZE_CLASSES;
  /** Distância rolada, em px, a partir da qual o botão aparece. */
  threshold?: number;
  /** Posiciona o botão no canto inferior direito do ancestral posicionado mais próximo. */
  absolute?: boolean;
  /** Distância, em px, da borda inferior e direita quando `absolute` está ativo. */
  offset?: number;
  /** Contêiner rolável observado. Padrão: a janela. */
  target?: RefObject<HTMLElement | null>;
  className?: string;
}

export function BackTop({
  size = "md",
  threshold = 300,
  absolute = false,
  offset = 16,
  target,
  className,
}: BackTopProps) {
  const { scrollY, scrollYProgress } = useScroll(target ? { container: target } : undefined);
  const [visible, setVisible] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => setVisible(y > threshold));
  useEffect(() => {
    const y = target ? (target.current?.scrollTop ?? 0) : window.scrollY;
    setVisible(y > threshold);
  }, [target, threshold]);

  return (
    <AnimatePresence initial={false}>
      {visible ? (
        <PresenceGate key="back-top">
          {({ gate }) => (
            <BackTopButton
              size={size}
              absolute={absolute}
              offset={offset}
              target={target}
              progress={scrollYProgress}
              gate={gate}
              className={className}
            />
          )}
        </PresenceGate>
      ) : null}
    </AnimatePresence>
  );
}

interface BackTopButtonProps {
  size: keyof typeof SIZE_CLASSES;
  absolute: boolean;
  offset: number;
  target?: RefObject<HTMLElement | null>;
  progress: MotionValue<number>;
  gate: { inert: boolean; style: { pointerEvents: "auto" | "none" } };
  className?: string;
}

function BackTopButton({ size, absolute, offset, target, progress, gate, className }: BackTopButtonProps) {
  const reduce = Boolean(useReducedMotion());
  const [arrow, animate] = useAnimate<HTMLSpanElement>();

  const [done, setDone] = useState(() => progress.get() >= DONE_AT);
  useMotionValueEvent(progress, "change", (value) => setDone(value >= DONE_AT));
  useEffect(() => {
    if (!done || reduce || !arrow.current) return;
    animate(arrow.current, { y: [0, -4, 0] }, HOP);
  }, [done, reduce, animate, arrow]);

  const launch = async () => {
    const el = arrow.current;
    if (!el) return;
    await animate(el, { y: LAUNCH_HEIGHT, opacity: 0 }, LAUNCH);
    await animate(el, { y: REFILL_FROM }, { duration: 0 });
    animate(el, { opacity: 1 }, FADE);
    await animate(el, { y: 0 }, REFILL);
  };

  const onClick = () => {
    if (!reduce) void launch();
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
    if (target) target.current?.scrollTo({ top: 0, behavior });
    else window.scrollTo({ top: 0, behavior });
  };

  return (
    <Tooltip content="Voltar ao topo" side="left">
      <motion.button
        type="button"
        aria-label="Voltar ao topo"
        initial={{ opacity: 0, y: reduce ? 0 : RISE }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduce ? 0 : RISE, transition: EXIT }}
        whileTap={reduce ? undefined : { scale: 0.92 }}
        transition={{ y: POP_SPRING, opacity: FADE, scale: SPRING_PRESS }}
        inert={gate.inert}
        style={{
          pointerEvents: gate.style.pointerEvents,
          ...(absolute ? { bottom: offset, right: offset } : undefined),
        }}
        onClick={onClick}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground shadow-md transition-colors duration-200 hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50",
          absolute && "absolute z-30",
          SIZE_CLASSES[size].button,
          className,
        )}
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="absolute inset-0 -rotate-90 size-full"
        >
          <circle cx="20" cy="20" r={RADIUS} strokeWidth={2} className="stroke-border" />
          <motion.circle
            cx="20"
            cy="20"
            r={RADIUS}
            strokeWidth={2}
            strokeLinecap="round"
            className="stroke-primary"
            style={{ pathLength: progress }}
          />
        </svg>
        <span className="absolute inset-[3px] flex items-center justify-center overflow-hidden rounded-full">
          <span ref={arrow} className={cn("relative inline-flex transition-colors duration-200", done && "text-primary")}>
            <ArrowUp className={SIZE_CLASSES[size].icon} strokeWidth={2.25} aria-hidden="true" />
          </span>
        </span>
      </motion.button>
    </Tooltip>
  );
}
