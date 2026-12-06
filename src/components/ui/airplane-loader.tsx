import { LottieSvg } from "lottie-react";
import { useReducedMotion } from "motion/react";
import type { ComponentPropsWithoutRef } from "react";
import airplaneAnimation from "@/assets/animations/airplane-loading.json";
import { cn } from "@/lib/utils";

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
  const accessibleLabel = label ?? ariaLabel;

  return (
    <LottieSvg
      {...props}
      as="span"
      key={reduceMotion ? "still" : "playing"}
      src={airplaneAnimation}
      loop={!reduceMotion}
      autoplay={!reduceMotion}
      rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
      role={role ?? (accessibleLabel ? "status" : undefined)}
      aria-label={accessibleLabel}
      aria-hidden={accessibleLabel ? undefined : true}
      className={cn("airplane-loader inline-flex size-6 shrink-0", className)}
      style={{ width: size, height: size, ...style, animation: "none" }}
    />
  );
}
