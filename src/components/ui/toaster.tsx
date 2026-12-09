import { useEffect, useMemo, useRef, useState, isValidElement, type ReactNode, type MouseEventHandler } from "react";
import { toast as sonnerToast, useSonner, type Action } from "sonner";
import { useToast } from "@/hooks/use-toast";
import { AnimatedToastStack, type AnimatedToast, type ToastStatus } from "@/components/motion/animated-toast-stack";

type Source = {
  id: string;
  raw: object;
  toast: AnimatedToast;
  dismiss: (automatic: boolean) => void;
};

function content(value: ReactNode | (() => ReactNode)) {
  return typeof value === "function" ? value() : value;
}

function actionContent(action: ReactNode | Action, dismiss: () => void): ReactNode {
  if (action && typeof action === "object" && "onClick" in action && "label" in action) {
    return <button type="button" className="rounded-md border border-border px-3 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring"
      onClick={(event) => { action.onClick(event); if (!event.defaultPrevented) dismiss(); }}>
      {action.label}
    </button>;
  }
  return action as ReactNode;
}

function legacyAction(action: ReactNode, dismiss: () => void): ReactNode {
  if (!isValidElement<{ children?: ReactNode; altText?: string; onClick?: MouseEventHandler<HTMLButtonElement>; disabled?: boolean }>(action)) return action;
  return <button type="button" title={action.props.altText} disabled={action.props.disabled}
    className="rounded-md border border-border px-3 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring"
    onClick={(event) => { action.props.onClick?.(event); if (!event.defaultPrevented) dismiss(); }}>
    {action.props.children}
  </button>;
}

export function Toaster() {
  const legacy = useToast();
  const { toasts: legacyToasts, dismiss: dismissLegacy } = legacy;
  const sonner = useSonner();
  const [paused, setPaused] = useState(false);
  const clocks = useRef(new Map<string, {
    raw: object;
    remaining: number;
    createdAt: number;
  }>());
  const sources = useMemo<Source[]>(() => [
    ...legacyToasts.filter((item) => item.open !== false).map((item) => ({
      id: `legacy-${item.id}`,
      raw: item,
      toast: {
        id: `legacy-${item.id}`,
        title: item.title || "Aviso",
        description: <>{item.description}{item.action && <div className="mt-2">{legacyAction(item.action, () => dismissLegacy(item.id))}</div>}</>,
        status: item.variant === "destructive" ? "error" as const : "info" as const,
        duration: item.duration,
      },
      dismiss: () => dismissLegacy(item.id),
    })),
    ...sonner.toasts.map((item) => {
      const dismiss = (automatic: boolean) => {
        sonnerToast.dismiss(item.id);
        if (automatic) item.onAutoClose?.(item);
        else item.onDismiss?.(item);
      };
      const status: ToastStatus = item.type === "warning" ? "info"
        : ["success", "error", "info", "loading"].includes(item.type || "") ? item.type as ToastStatus : "neutral";
      return {
        id: `sonner-${item.id}`,
        raw: item,
        toast: {
          id: `sonner-${item.id}`,
          title: content(item.title) || "Aviso",
          description: <>
            {item.jsx || content(item.description)}
            {(item.action || item.cancel) && <div className="mt-2 flex gap-2">
              {actionContent(item.action, () => dismiss(false))}
              {actionContent(item.cancel, () => dismiss(false))}
            </div>}
          </>,
          icon: item.icon,
          status,
          duration: item.duration,
        },
        dismiss,
      };
    }),
  ], [legacyToasts, dismissLegacy, sonner.toasts]);

  useEffect(() => {
    const clocksRef = clocks.current;
    const active = new Set(sources.map((source) => source.id));
    for (const id of clocksRef.keys()) {
      if (!active.has(id)) clocksRef.delete(id);
    }
    const now = Date.now();
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    for (const source of sources) {
      let clock = clocksRef.get(source.id);
      if (!clock || clock.raw !== source.raw) {
        const requested = source.toast.duration;
        clock = {
          raw: source.raw,
          remaining: requested && Number.isFinite(requested) && requested > 0 ? Math.min(requested, 8000) : 4200,
          createdAt: now,
        };
        clocksRef.set(source.id, clock);
      }
      if (!paused) timers.push(setTimeout(() => source.dismiss(true), clock.remaining));
    }
    return () => {
      timers.forEach(clearTimeout);
      if (!paused) {
        const elapsed = Date.now() - now;
        clocksRef.forEach((clock) => { clock.remaining = Math.max(0, clock.remaining - elapsed); });
      }
    };
  }, [sources, paused]);

  return <AnimatedToastStack
    toasts={sources.map((source) => ({ ...source.toast, createdAt: clocks.current.get(source.id)?.createdAt })).slice(-5)}
    placement="fixed"
    position="bottom-right"
    className="z-[200]"
    maxVisible={4}
    onDismiss={(id) => sources.find((source) => source.id === id)?.dismiss(false)}
    onPause={() => setPaused(true)}
    onResume={() => setPaused(false)}
    labels={{ dismiss: "Fechar aviso", region: "Notificações", more: "Mais {count}" }}
  />;
}
