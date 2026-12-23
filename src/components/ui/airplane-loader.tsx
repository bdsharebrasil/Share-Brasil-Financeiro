import { useReducedMotion } from "motion/react";
import { useEffect, useState, type ComponentPropsWithoutRef } from "react";
import airplaneAnimation from "@/assets/animations/airplane-loading.json";
import { LazyLottieLight } from "@/components/ui/lazy-lottie-light";
import { cn } from "@/lib/utils";

const ANIMATION_DELAY_MS = 250;

type AirplaneLoaderProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  size?: number | string;
  label?: string;
};

export function AirplaneLoader({
  className,
  label,
  size,
  style,
  "aria-label": ariaLabel,
  role,
  ...props
}: AirplaneLoaderProps) {
  const reduceMotion = useReducedMotion();
  const [animationReady, setAnimationReady] = useState(false);
  const accessibleLabel = label ?? ariaLabel;
  const loaderClassName = cn("airplane-loader inline-flex size-6 shrink-0", className);
  const loaderStyle = { width: size, height: size, ...style, animation: "none" };
  const accessibility = {
    role: role ?? (accessibleLabel ? "status" : undefined),
    "aria-label": accessibleLabel,
    "aria-hidden": accessibleLabel ? undefined : true,
  };
  const fallback = (
    <span {...props} {...accessibility} className={loaderClassName} style={loaderStyle} />
  );

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setTimeout(() => setAnimationReady(true), ANIMATION_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  if (!animationReady || reduceMotion) return fallback;

  return (
    <LazyLottieLight
      {...props}
      key="playing"
      src={airplaneAnimation}
      loop
      autoplay
      rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
      {...accessibility}
      className={loaderClassName}
      style={loaderStyle}
      fallback={fallback}
    />
  );
}
