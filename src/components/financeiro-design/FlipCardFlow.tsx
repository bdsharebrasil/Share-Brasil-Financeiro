import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, RotateCw, X } from "lucide-react";

interface FlipCardFlowProps {
  kicker: string;
  title: string;
  backTitle: string;
  frontActionLabel: string;
  front: ReactNode;
  back: ReactNode;
  onClose: () => void;
  disabled?: boolean;
  closeDisabled?: boolean;
  ariaLabel: string;
  appearance?: "default" | "baixa";
}

const FLIP_FLOW_CSS = `
.fcf-root{--fcf-ease:cubic-bezier(.22,1,.36,1)}
.fcf-scene{perspective:1600px;-webkit-perspective:1600px}
.fcf-stage{display:grid;width:100%;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;transition:transform 620ms var(--fcf-ease)}
.fcf-stage[data-side="verso"]{transform:rotateY(180deg)}
.fcf-face{position:relative;grid-area:1/1;min-width:0;max-height:min(88dvh,56rem);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding:1rem;border:1px solid var(--fin-border);border-radius:28px;background:radial-gradient(circle at 0% 0%,var(--fin-accent-soft),transparent 42%),linear-gradient(158deg,var(--fin-surface),var(--fin-canvas));color:var(--fin-text);box-shadow:0 28px 56px -18px rgba(0,0,0,.42),inset 0 1px 0 color-mix(in srgb,var(--fin-text) 15%,transparent),inset 0 -1px 0 color-mix(in srgb,var(--fin-text) 5%,transparent);backface-visibility:hidden;-webkit-backface-visibility:hidden}
.fcf-face[data-face="verso"]{transform:rotateY(180deg) translateZ(1px)}
.fcf-root .fcf-face .baixa-resumo{display:block}
.fcf-icon-button{display:inline-flex;height:36px;width:36px;flex:0 0 auto;align-items:center;justify-content:center;border:1px solid color-mix(in srgb,var(--fin-border) 72%,var(--fin-text));border-radius:999px;background:color-mix(in srgb,var(--fin-surface) 72%,transparent);color:var(--fin-text);transition:background-color .2s ease,border-color .2s ease,transform .2s ease}
.fcf-icon-button:hover:not(:disabled){background:var(--fin-hover);transform:translateY(-1px)}
.fcf-icon-button:disabled{cursor:not-allowed;opacity:.55}
.fcf-action{display:flex;min-height:48px;width:100%;align-items:center;justify-content:center;gap:.6rem;border:1px solid color-mix(in srgb,var(--fin-primary) 75%,white);border-radius:999px;background:linear-gradient(180deg,color-mix(in srgb,var(--fin-primary) 88%,white),var(--fin-primary));padding:.65rem 1rem;color:var(--app-action-text);font-size:.875rem;font-weight:700;box-shadow:0 10px 24px rgba(0,0,0,.22),inset 0 1px 0 rgba(255,255,255,.32);transition:filter .2s ease,transform .2s ease}
.fcf-action:hover:not(:disabled){filter:brightness(1.06);transform:translateY(-1px)}
.fcf-action:disabled{cursor:not-allowed;opacity:.6}
.fcf-root :is(button,input,select,textarea):focus-visible{outline:2px solid var(--fin-accent);outline-offset:2px}
.fcf-root[data-appearance="baixa"]{max-width:520px}
.fcf-root[data-appearance="baixa"] .fcf-face{border:1px solid rgba(255,255,255,.22);background:linear-gradient(158deg,rgba(54,56,62,.88) 0%,rgba(24,25,29,.93) 56%,rgba(12,13,16,.97) 100%);color:#fff;backdrop-filter:blur(24px) saturate(1.45);-webkit-backdrop-filter:blur(24px) saturate(1.45);box-shadow:0 28px 56px -18px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(255,255,255,.08)}
.fcf-root[data-appearance="baixa"] .fcf-face .text-foreground:not(input):not(textarea):not(select):not(button){color:rgba(255,255,255,.94)}
.fcf-root[data-appearance="baixa"] .fcf-face .text-muted-foreground:not(input):not(textarea):not(select):not(button){color:rgba(255,255,255,.62)}
.fcf-root[data-appearance="baixa"] .fcf-face :is(h2,h3,h4,h5){color:#fff}
.fcf-root[data-appearance="baixa"] .fcf-face .baixa-resumo{display:grid;gap:12px;padding:14px;border:1px solid rgba(255,255,255,.14);border-radius:16px;background:rgba(0,0,0,.22);color:#fff}
.fcf-root[data-appearance="baixa"] .baixa-resumo-topo{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:12px}
.fcf-root[data-appearance="baixa"] .baixa-resumo-topo h3{margin:0;color:#fff;font-size:13px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}
.fcf-root[data-appearance="baixa"] .baixa-resumo-topo p{margin:4px 0 0;color:rgba(255,255,255,.62);font-size:11px;line-height:1.4;overflow-wrap:anywhere}
.fcf-root[data-appearance="baixa"] .baixa-resumo-valor{display:grid;gap:2px;text-align:right;white-space:nowrap}
.fcf-root[data-appearance="baixa"] .baixa-resumo-valor span{color:rgba(255,255,255,.62);font-size:10px;line-height:1.3}
.fcf-root[data-appearance="baixa"] .baixa-resumo-valor strong{color:#fff;font-size:20px;font-variant-numeric:tabular-nums;line-height:1.25}
.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0;padding:0}
.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos>div{display:flex;min-width:0;align-items:flex-start;gap:7px;border-top:1px solid rgba(255,255,255,.12);padding-top:9px}
.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos svg{flex:0 0 auto;color:rgba(255,255,255,.62)}
.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos dt{color:rgba(255,255,255,.62);font-size:10px;line-height:1.3}
.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos dd{margin:3px 0 0;color:#fff;font-size:11px;font-weight:600;line-height:1.35;overflow-wrap:anywhere}
.fcf-root[data-appearance="baixa"] .baixa-totais{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:0}
.fcf-root[data-appearance="baixa"] .baixa-totais>div{min-width:0;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(255,255,255,.05);padding:9px 10px}
.fcf-root[data-appearance="baixa"] .baixa-totais dt{color:rgba(255,255,255,.62);font-size:10px;line-height:1.35}
.fcf-root[data-appearance="baixa"] .baixa-totais dd{margin:4px 0 0;color:#fff;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.35}
.fcf-root[data-appearance="baixa"] .fcf-face .fcf-icon-button{border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:rgba(255,255,255,.85)}
.fcf-root[data-appearance="baixa"] .fcf-face .fcf-icon-button:hover:not(:disabled){background:rgba(255,255,255,.2)}
.fcf-root[data-appearance="baixa"] .fcf-face .fcf-action{border-color:rgba(255,255,255,.85);background:linear-gradient(180deg,#fff 0%,#e4e4e7 56%,#d4d4d8 100%);color:#0b0b0c;text-shadow:0 1px 0 rgba(255,255,255,.45)}
@media(max-width:480px){.fcf-root[data-appearance="baixa"] .baixa-resumo-topo{grid-template-columns:minmax(0,1fr)}.fcf-root[data-appearance="baixa"] .baixa-resumo-valor{text-align:left}.fcf-root[data-appearance="baixa"] .baixa-resumo-fatos{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.fcf-stage,.fcf-icon-button,.fcf-action{transition-duration:.01ms!important}}
`;

export function FlipCardFlow({
  kicker,
  title,
  backTitle,
  frontActionLabel,
  front,
  back,
  onClose,
  disabled = false,
  closeDisabled = false,
  ariaLabel,
  appearance = "default",
}: FlipCardFlowProps) {
  const [verso, setVerso] = useState(false);
  const frenteRef = useRef<HTMLElement | null>(null);
  const versoRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (frenteRef.current) frenteRef.current.inert = verso;
    if (versoRef.current) versoRef.current.inert = !verso;
  }, [verso]);

  return (
    <section className="fcf-root fcf-scene mx-auto w-full" aria-label={ariaLabel} data-appearance={appearance}>
      <style>{FLIP_FLOW_CSS}</style>
      <div className="fcf-stage" data-side={verso ? "verso" : "frente"}>
        <article
          ref={frenteRef}
          className="fcf-face"
          data-face="frente"
          aria-hidden={verso}
          style={{ transform: "rotateY(0deg) translateZ(1px)", pointerEvents: verso ? "none" : "auto" }}
        >
          <header className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">{kicker}</p>
              <h2 className="mt-1 text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">Confira o movimento antes de informar os dados da baixa.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                className="fcf-icon-button"
                onClick={() => setVerso(true)}
                disabled={disabled}
                aria-label="Virar cartão para os dados da baixa"
              >
                <RotateCw size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="fcf-icon-button"
                onClick={onClose}
                disabled={closeDisabled}
                aria-label="Fechar baixa"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
          </header>
          <div className="space-y-3">{front}</div>
          <button
            type="button"
            className="fcf-action mt-4"
            onClick={() => setVerso(true)}
            disabled={disabled}
          >
            <span>{frontActionLabel}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </article>

        <article
          ref={versoRef}
          className="fcf-face"
          data-face="verso"
          aria-hidden={!verso}
          style={{ pointerEvents: verso ? "auto" : "none" }}
        >
          <header className="mb-4 flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <button
                type="button"
                className="fcf-icon-button mt-0.5"
                onClick={() => setVerso(false)}
                disabled={disabled}
                aria-label="Voltar ao resumo"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">{kicker}</p>
                <h2 className="mt-1 text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{backTitle}</h2>
              </div>
            </div>
            <button
              type="button"
              className="fcf-icon-button"
              onClick={onClose}
              disabled={closeDisabled}
              aria-label="Fechar baixa"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </header>
          {back}
        </article>
      </div>
    </section>
  );
}
