import Lottie from "lottie-react";
import { cn } from "@/lib/utils";
import { airplaneLoaderAnimation } from "@/components/ui/airplane-loader-animation";

export function AirplaneLoader({ className, label = "Carregando" }: { className?: string; label?: string }) {
  return (
    <div role="status" aria-label={label} className={cn("pointer-events-none inline-block h-24 w-40 shrink-0", className)}>
      <Lottie animationData={airplaneLoaderAnimation} loop autoplay className="h-full w-full" />
    </div>
  );
}
