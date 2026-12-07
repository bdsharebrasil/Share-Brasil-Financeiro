import { useEffect, useState } from "react";
import { Box, Image, Plane, Rotate3D, ShieldCheck } from "lucide-react";
import type { CtmRegistro } from "@/lib/colaborador-api";
import CtmModelo3D from "./CtmModelo3D";

type Props = { aeronave: CtmRegistro | null | undefined };

export default function CtmVisualAeronaveComponentes({ aeronave }: Props) {
  const glbUrl = String(aeronave?.modelo_visual_glb_url ?? "").trim();
  const fotoUrl = String(aeronave?.modelo_imagem_lateral_url || aeronave?.url_imagem || "").trim();
  const [modo, setModo] = useState<"3d" | "foto">(glbUrl ? "3d" : "foto");
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const [modeloFalhou, setModeloFalhou] = useState(false);
  const matricula = String(aeronave?.matricula_registro || "Aeronave selecionada");
  const modelo = [aeronave?.fabricante, aeronave?.modelo].filter(Boolean).join(" ") || "Modelo não informado";

  useEffect(() => {
    setModo(glbUrl ? "3d" : "foto");
    setFotoFalhou(false);
    setModeloFalhou(false);
  }, [aeronave?.id, glbUrl]);

  const temFoto = Boolean(fotoUrl) && !fotoFalhou;

  return (
    <section aria-label={`Referência visual de ${matricula}`} className="relative isolate overflow-hidden rounded-[26px] border border-slate-200/80 bg-card shadow-[0_8px_30px_-22px_rgba(15,23,42,.38)] dark:border-border/70">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="grid lg:grid-cols-[minmax(0,1.12fr)_minmax(280px,.88fr)]">
        <div className="relative min-h-[300px] overflow-hidden bg-[radial-gradient(ellipse_at_52%_42%,rgba(14,116,144,.45),rgba(8,31,52,.96)_62%,rgba(7,17,31,1))] p-4 sm:min-h-[360px] sm:p-6">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(148,210,230,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(148,210,230,.16)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/55 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.15em] text-cyan-100 backdrop-blur">
              <Plane size={13} /> Referência do modelo
            </span>
            {glbUrl && temFoto && !modeloFalhou && (
              <div className="flex rounded-xl border border-white/15 bg-slate-950/50 p-1 backdrop-blur" role="group" aria-label="Modo de visualização">
                <button type="button" onClick={() => setModo("3d")} aria-pressed={modo === "3d"} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:text-white aria-pressed:bg-cyan-300/15 aria-pressed:text-cyan-100"><Rotate3D size={13} /> 3D</button>
                <button type="button" onClick={() => setModo("foto")} aria-pressed={modo === "foto"} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:text-white aria-pressed:bg-cyan-300/15 aria-pressed:text-cyan-100"><Image size={13} /> Foto</button>
              </div>
            )}
          </div>
          <div className="relative z-10 mt-3 flex min-h-[240px] items-center justify-center sm:min-h-[280px]">
            {modo === "3d" && glbUrl && !modeloFalhou ? (
              <CtmModelo3D src={glbUrl} alt={`${modelo}, matrícula ${matricula}`} onFalha={() => { setModeloFalhou(true); setModo("foto"); }} />
            ) : temFoto ? (
              <img src={fotoUrl} alt={`Referência visual de ${modelo}`} loading="lazy" onError={() => setFotoFalhou(true)} className="max-h-[290px] w-full object-contain drop-shadow-[0_24px_35px_rgba(0,0,0,.38)]" />
            ) : (
              <div className="flex max-w-sm flex-col items-center gap-3 px-5 text-center text-cyan-50/75">
                <span className="grid size-14 place-items-center rounded-2xl border border-cyan-100/15 bg-cyan-100/10"><Box size={25} strokeWidth={1.5} /></span>
                <p className="text-sm font-semibold text-white">Nenhuma referência visual cadastrada</p>
                <p className="text-xs leading-relaxed text-slate-300">Quando houver imagem ou modelo para este tipo, a visualização aparecerá aqui.</p>
              </div>
            )}
          </div>
          <p className="relative z-10 mt-2 text-center text-[10px] text-slate-300/80">Arraste para girar · use pinça ou roda para aproximar</p>
        </div>

        <div className="flex flex-col justify-center p-5 sm:p-7">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-cyan-200/70 bg-cyan-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-cyan-900 dark:border-cyan-900 dark:bg-cyan-950/50 dark:text-cyan-200">
            <ShieldCheck size={13} /> Apoio à consulta
          </span>
          <h2 className="mt-4 text-2xl font-extrabold tracking-[-.04em] text-slate-950 dark:text-white">{matricula}</h2>
          <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">{modelo}</p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">Use esta vista para contextualizar visualmente a aeronave enquanto consulta o inventário e o histórico dos componentes abaixo.</p>
          <div className="mt-5 rounded-2xl border border-amber-200/80 bg-amber-50/75 p-3.5 dark:border-amber-900/70 dark:bg-amber-950/25">
            <p className="text-xs font-bold text-amber-950 dark:text-amber-200">Referência visual, não técnica</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/70">A imagem/modelo é compartilhado por tipo de aeronave e não identifica posições, P/N, S/N, configuração instalada nem substitui o IPC, AMM ou documentação aprovada.</p>
          </div>
          <div className="mt-5 flex items-center gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground"><Box size={15} className="text-cyan-700 dark:text-cyan-300" /> Os dados reais e rastreáveis dos componentes continuam nas tabelas técnicas abaixo.</div>
        </div>
      </div>
    </section>
  );
}
