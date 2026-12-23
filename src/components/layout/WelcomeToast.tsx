import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import airplaneMode from "@/assets/animations/airplane-welcome.json";
import { LazyLottieLight } from "@/components/ui/lazy-lottie-light";

const FALLBACK_MS = 6000;
const REDUCED_MOTION_MS = 2500;

interface WelcomeToastProps {
  name: string;
  onClose?: () => void;
}

export default function WelcomeToast({ name, onClose }: WelcomeToastProps) {
  const [visible, setVisible] = useState(true);
  const reduceMotion = useReducedMotion();
  const closeRef = useRef(onClose);
  const displayName = name.trim().split(/\s+/)[0] || "você";

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(false), reduceMotion ? REDUCED_MOTION_MS : FALLBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [reduceMotion]);

  return (
    <AnimatePresence onExitComplete={() => closeRef.current?.()}>
      {visible && (
        <motion.div
          key="welcome"
          className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center p-4"
          initial={{ opacity: 0, y: reduceMotion ? 0 : 16, scale: reduceMotion ? 1 : 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : 10, scale: reduceMotion ? 1 : 0.98 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.25 }}
        >
          <aside
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="pointer-events-auto relative w-[360px] max-w-full overflow-hidden rounded-2xl border border-white/30 bg-white/10 p-5 text-foreground shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl backdrop-saturate-150 sm:w-[400px] sm:p-6 dark:border-white/15 dark:bg-white/5"
          >
          <button
            type="button"
            aria-label="Fechar boas-vindas"
            onClick={() => setVisible(false)}
            className="absolute right-2 top-2 z-10 flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X size={16} aria-hidden="true" />
          </button>
          <LazyLottieLight
            key={reduceMotion ? "still" : "playing"}
            src={airplaneMode}
            autoplay={!reduceMotion}
            loop={false}
            subscriptions={{ complete: () => setVisible(false) }}
            aria-hidden="true"
            rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
            className="mx-auto block aspect-[900/332] w-56 max-w-full"
            fallback={<span aria-hidden="true" className="mx-auto block aspect-[900/332] w-56 max-w-full" />}
          />
          <div className="mt-2 min-w-0 text-center">
            <p className="text-base font-medium text-muted-foreground">Bem-vindo de volta,</p>
            <p className="mt-1 break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {displayName}!
            </p>
          </div>
          </aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
