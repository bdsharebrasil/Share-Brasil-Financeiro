import { useCallback, useRef } from "react";

/**
 * Localiza o viewport de rolagem do layout (Radix ScrollArea) que contém o
 * elemento anexado ao `anchor`. Passe `viewport` como `target` do BackTop.
 */
export function useScrollViewport() {
  const viewport = useRef<HTMLElement | null>(null);
  const anchor = useCallback((element: HTMLElement | null) => {
    viewport.current = element?.closest<HTMLElement>("[data-radix-scroll-area-viewport]") ?? null;
  }, []);
  return { anchor, viewport };
}
