import { useSyncExternalStore } from "react";

let pendentes = 0;
const ouvintes = new Set<() => void>();

function notificar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

function iniciar() {
  pendentes += 1;
  notificar();
}

function concluir() {
  pendentes = Math.max(0, pendentes - 1);
  notificar();
}

function contemArquivo(body: BodyInit | null | undefined) {
  if (!body) return false;
  if (typeof Blob !== "undefined" && body instanceof Blob) return body.size > 0;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    for (const valor of body.values()) {
      if (typeof valor !== "string" && valor.size > 0) return true;
    }
  }
  return false;
}

let instalado = false;

export function instalarMonitorUpload() {
  if (instalado || typeof window === "undefined") return;
  instalado = true;
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = (entrada, init) => {
    if (!contemArquivo(init?.body)) return fetchOriginal(entrada, init);
    iniciar();
    return fetchOriginal(entrada, init).finally(concluir);
  };
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function useUploadEmAndamento() {
  return useSyncExternalStore(assinar, () => pendentes > 0, () => false);
}
