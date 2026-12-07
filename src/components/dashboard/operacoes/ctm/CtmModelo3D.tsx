import { createElement, useEffect, useRef, useState } from "react";
import { Pause, RotateCcw, RotateCw } from "lucide-react";

type ModelViewerElement = HTMLElement & {
  resetTurntableRotation?: () => void;
};

type Props = {
  src: string;
  alt: string;
  onFalha: () => void;
};

export default function CtmModelo3D({ src, alt, onFalha }: Props) {
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const [elementoPronto, setElementoPronto] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [giroAutomatico, setGiroAutomatico] = useState(() =>
    typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    let ativo = true;
    void import("@google/model-viewer")
      .then(() => {
        if (ativo) setElementoPronto(true);
      })
      .catch(() => {
        if (ativo) {
          setCarregando(false);
          setErro(true);
        }
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    setCarregando(true);
    setErro(false);
  }, [src]);

  useEffect(() => {
    if (!elementoPronto) return;
    const elemento = viewerRef.current;
    if (!elemento) return;

    const aoCarregar = () => setCarregando(false);
    const aoFalhar = () => {
      setCarregando(false);
      setErro(true);
    };

    elemento.addEventListener("load", aoCarregar);
    elemento.addEventListener("error", aoFalhar);
    return () => {
      elemento.removeEventListener("load", aoCarregar);
      elemento.removeEventListener("error", aoFalhar);
    };
  }, [elementoPronto, src]);

  useEffect(() => {
    if (erro) onFalha();
  }, [erro, onFalha]);

  useEffect(() => {
    const elemento = viewerRef.current;
    if (!elemento) return;
    if (giroAutomatico) elemento.setAttribute("auto-rotate", "");
    else elemento.removeAttribute("auto-rotate");
  }, [elementoPronto, giroAutomatico]);

  if (erro) {
    return (
      <div className="relative z-10 grid min-h-[250px] w-full place-items-center px-4 text-center text-sm text-muted-foreground sm:min-h-[300px]">
        O modelo 3D não pôde ser carregado. Exibindo a imagem cadastrada, se disponível.
      </div>
    );
  }

  return (
    <div className="relative z-10 w-full self-stretch">
      {elementoPronto && createElement("model-viewer", {
        ref: viewerRef,
        src,
        alt,
        "camera-controls": true,
        "auto-rotate": giroAutomatico,
        "auto-rotate-delay": "1200",
        "rotation-per-second": "16deg",
        "interaction-prompt": "auto",
        "shadow-intensity": "0.8",
        "exposure": "1.05",
        "environment-image": "neutral",
        "camera-orbit": "0deg 72deg 75%",
        "field-of-view": "28deg",
        "touch-action": "pan-y",
        className: "h-[250px] w-full bg-transparent sm:h-[300px]",
      })}

      {carregando && (
        <div role="status" className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-xs font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/85 px-3 py-2 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/80">
            <span aria-hidden className="size-3 animate-spin rounded-full border-2 border-sky-500/30 border-t-sky-600" />
            Carregando modelo 3D…
          </span>
        </div>
      )}

      <div className="absolute right-2 top-2 z-20 flex items-center gap-1.5">
        <button
          type="button"
          aria-label={giroAutomatico ? "Pausar rotação automática" : "Ativar rotação automática"}
          aria-pressed={giroAutomatico}
          title={giroAutomatico ? "Pausar rotação automática" : "Ativar rotação automática"}
          onClick={() => setGiroAutomatico((valor) => !valor)}
          className="grid size-8 place-items-center rounded-lg border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {giroAutomatico ? <Pause size={14} /> : <RotateCw size={14} />}
        </button>
        <button
          type="button"
          aria-label="Centralizar modelo 3D"
          title="Centralizar modelo 3D"
          onClick={() => viewerRef.current?.resetTurntableRotation?.()}
          className="grid size-8 place-items-center rounded-lg border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw size={14} />
        </button>
      </div>

      <p className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/70 bg-white/75 px-2.5 py-1 text-center text-[10px] text-slate-500 shadow-sm backdrop-blur dark:border-slate-700/70 dark:bg-slate-900/70 dark:text-slate-300">
        Arraste para girar · role ou use pinça para aproximar
      </p>
    </div>
  );
}
