import { Children, isValidElement, useEffect, useId, useRef, type ReactNode } from "react";
import { toast } from "sonner";

function messageText(node: ReactNode): string {
  return Children.toArray(node).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    return isValidElement<{ children?: ReactNode }>(child) ? messageText(child.props.children) : "";
  }).join(" ");
}

export function TransientNotice({ children, status = "info" }: {
  children: ReactNode;
  status?: "info" | "success" | "error";
}) {
  const id = useId();
  const latest = useRef(children);
  latest.current = children;
  const text = messageText(children);
  useEffect(() => {
    toast[status](text || "Aviso", { id, description: latest.current, duration: 6000 });
    return () => { toast.dismiss(id); };
  }, [id, text, status]);
  return null;
}
