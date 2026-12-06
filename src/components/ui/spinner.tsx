import { cn } from "@/lib/utils";
import { AirplaneLoader } from "@/components/ui/airplane-loader";

interface InlineLottieSpinnerProps {
  size?: "sm" | "md";
  className?: string;
}

export function InlineLottieSpinner({
  size = "sm",
  className,
}: InlineLottieSpinnerProps) {
  const sizeClasses = {
    sm: "size-4",
    md: "size-6",
  };

  return (
    <AirplaneLoader className={cn(sizeClasses[size], className)} />
  );
}
