"use client";

import type { ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CardFolderProps {
  /** Conteúdo visual do cartão. */
  card: ReactNode;
  /** Se os valores sensíveis do cartão estão revelados. */
  detailsVisible: boolean;
  onDetailsVisibleChange: (visible: boolean) => void;
  className?: string;
}

export function CardFolder({
  card,
  detailsVisible,
  onDetailsVisibleChange,
  className,
}: CardFolderProps) {
  return (
    <div className={cn("group flex w-[280px] max-w-full flex-col gap-2", className)}>
      <div className="relative aspect-[1.586] w-full">
        <span
          aria-hidden="true"
          className="absolute inset-x-4 top-2 bottom-0 rounded-[1rem] border border-[var(--app-line)] bg-[var(--app-soft)] transition-transform duration-300 ease-out group-hover:-translate-y-1"
        />
        <div className="absolute inset-0 overflow-hidden rounded-[1rem] shadow-[0_10px_24px_-14px_rgb(0_0_0/0.45)] transition-transform duration-300 ease-out group-hover:-translate-y-2">
          {card}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onDetailsVisibleChange(!detailsVisible)}
        aria-pressed={detailsVisible}
        className="inline-flex items-center gap-1.5 self-start text-xs text-[var(--app-muted)] transition-colors hover:text-[var(--app-text)]"
      >
        {detailsVisible ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
        {detailsVisible ? "Ocultar valores" : "Mostrar valores"}
      </button>
    </div>
  );
}
