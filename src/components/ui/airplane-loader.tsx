import { cn } from "@/lib/utils";
import type { SVGProps } from "react";

type AirplaneLoaderProps = Omit<SVGProps<SVGSVGElement>, "size"> & {
  size?: number | string;
  label?: string;
};

const dotPositions = [
  [24, 5],
  [30.5, 6.7],
  [36, 11],
  [40, 17],
  [42, 24],
  [40, 31],
  [36, 37],
  [30.5, 41.3],
  [24, 43],
  [17.5, 41.3],
  [12, 37],
  [8, 31],
  [6, 24],
  [8, 17],
  [12, 11],
  [17.5, 6.7],
] as const;

export function AirplaneLoader({
  className,
  label,
  size = 24,
  "aria-label": ariaLabel,
  role,
  ...props
}: AirplaneLoaderProps) {
  const accessibleLabel = label ?? ariaLabel;

  return (
    <svg
      {...props}
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role={role ?? (accessibleLabel ? "status" : undefined)}
      aria-label={accessibleLabel}
      aria-hidden={accessibleLabel ? undefined : true}
      className={cn("airplane-loader animate-spin shrink-0", className)}
    >
      {dotPositions.map(([cx, cy], index) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={index % 4 === 0 ? 1.8 : 1.5}
          fill="currentColor"
          opacity={0.25 + (index / dotPositions.length) * 0.75}
        />
      ))}
      <path
        d="M24 1.5 28 17l8 5v3l-8-2v12l4 4v2l-8-2-8 2v-2l4-4V23l-8 2v-3l8-5z"
        fill="currentColor"
      />
    </svg>
  );
}
