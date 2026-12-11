import type { Tema } from "@/types/navegacao";

const PREFIXO = "share-brasil-theme-v3:";
export function lerTemaUsuario(usuarioId: string): Tema {
  try {
    const valor = localStorage.getItem(PREFIXO + usuarioId);
    return valor === "light" || valor === "dark" ? valor : "dark";
  } catch { return "dark"; }
}
export function salvarTemaUsuario(usuarioId: string, tema: Tema): void {
  try { localStorage.setItem(PREFIXO + usuarioId, tema); } catch { /* armazenamento indisponível */ }
}
export function aplicarTema(tema: Tema): void {
  document.documentElement.classList.toggle("dark", tema === "dark");
}
