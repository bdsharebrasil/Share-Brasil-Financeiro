import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import uploadAnimation from "@/assets/animations/upload-loading.json";
import { LazyLottieLight } from "@/components/ui/lazy-lottie-light";
import { useUploadEmAndamento } from "@/lib/upload-progress";

const ATRASO_MS = 150;

export function UploadLoadingOverlay() {
  const enviando = useUploadEmAndamento();
  const reduceMotion = useReducedMotion();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    if (!enviando) {
      setVisivel(false);
      return;
    }
    const timer = window.setTimeout(() => setVisivel(true), ATRASO_MS);
    return () => window.clearTimeout(timer);
  }, [enviando]);

  if (!visivel) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Enviando arquivo"
      className="fixed inset-0 z-[2147483000] flex items-center justify-center bg-background/70 backdrop-blur-sm"
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-8 py-5 shadow-xl">
        <LazyLottieLight
          key={reduceMotion ? "still" : "playing"}
          src={uploadAnimation}
          loop={!reduceMotion}
          autoplay={!reduceMotion}
          rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
          aria-hidden
          className="inline-flex size-28"
          style={{ width: 112, height: 112, animation: "none" }}
          fallback={<span aria-hidden="true" className="inline-flex size-28 animate-pulse" />}
        />
        <p className="text-sm font-medium text-foreground">Enviando arquivo…</p>
      </div>
    </div>
  );
}
