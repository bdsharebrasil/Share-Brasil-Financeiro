import { useEffect, useState } from "react";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
type EstadoInstalacao = { podeInstalar: boolean; jaInstalado: boolean };

const ouvintes = new Set<(estado: EstadoInstalacao) => void>();
let eventoInstalacao: EventoInstalacao | null = null;
let instalado = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));

function publicar() {
  const estado = { podeInstalar: Boolean(eventoInstalacao) && !instalado, jaInstalado: instalado };
  ouvintes.forEach((ouvinte) => ouvinte(estado));
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    eventoInstalacao = evento as EventoInstalacao;
    publicar();
  });
  window.addEventListener("appinstalled", () => {
    instalado = true;
    eventoInstalacao = null;
    publicar();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener?.("change", (evento) => {
    if (evento.matches) instalado = true;
    publicar();
  });
}

export function useInstallPrompt() {
  const [estado, setEstado] = useState<EstadoInstalacao>(() => ({
    podeInstalar: Boolean(eventoInstalacao) && !instalado,
    jaInstalado: instalado,
  }));

  useEffect(() => {
    ouvintes.add(setEstado);
    publicar();
    return () => { ouvintes.delete(setEstado); };
  }, []);

  async function instalar() {
    if (!eventoInstalacao || instalado) return;
    const evento = eventoInstalacao;
    eventoInstalacao = null;
    publicar();
    await evento.prompt();
    const escolha = await evento.userChoice;
    if (escolha.outcome === "accepted") {
      instalado = true;
      publicar();
    }
  }

  return { ...estado, instalar };
}
