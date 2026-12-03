import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type BlurVignetteProps = {
  children: ReactNode;
  radius?: string;
  inset?: string;
  transitionLength?: string;
  blur?: string;
  classname?: string;
};

function bandMask(direction: "to right" | "to bottom", inset: string, transitionLength: string) {
  const fadeEnd = `calc(${inset} + ${transitionLength})`;
  const fadeStart = `calc(100% - ${fadeEnd})`;
  const solidStart = `calc(100% - ${inset})`;
  return `linear-gradient(${direction}, #000 0, #000 ${inset}, transparent ${fadeEnd}, transparent ${fadeStart}, #000 ${solidStart}, #000 100%)`;
}

export function BlurVignette({ children, radius = "24px", inset = "10px", transitionLength = "100px", blur = "15px", classname }: BlurVignetteProps) {
  const layer = (mask: string): CSSProperties => ({
    borderRadius: radius,
    backdropFilter: `blur(${blur})`,
    WebkitBackdropFilter: `blur(${blur})`,
    maskImage: mask,
    WebkitMaskImage: mask,
  });

  return (
    <div className={cn("relative overflow-hidden", classname)} style={{ borderRadius: radius }}>
      {children}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={layer(bandMask("to right", inset, transitionLength))} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={layer(bandMask("to bottom", inset, transitionLength))} />
    </div>
  );
}

type BlurVignetteArticleProps = {
  children: ReactNode;
  radius?: string;
  blur?: string;
  classname?: string;
};

export function BlurVignetteArticle({ children, radius = "15px", blur = "15px", classname }: BlurVignetteArticleProps) {
  return (
    <div className={cn("relative overflow-hidden", classname)} style={{ borderRadius: radius }}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-black/20"
        style={{ backdropFilter: `blur(${blur})`, WebkitBackdropFilter: `blur(${blur})` }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}
