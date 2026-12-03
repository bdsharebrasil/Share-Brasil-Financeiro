import { ArrowRight, Check, Clock, Plane, Timer, Wrench, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { BlurVignetteArticle } from "@/components/ui/blur-vignette";
import type { DiarioAeronaveResumo } from "@/lib/colaborador-api";
import { formatHoras } from "@/utils/format";

export default function DiarioAeronaveCard({ aeronave, ano, onOpen }: { aeronave: DiarioAeronaveResumo; ano: number; onOpen: () => void }) {
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const atual = Math.max(Number(aeronave.celula_atual_ttotal || 0), Number(aeronave.horas_ano || 0));
  const revisao = Number(aeronave.celula_prox_revisao_ttotal || 0);
  const restante = revisao > 0 ? Number(aeronave.celula_disponivel_ttotal ?? (revisao - atual)) : null;
  const urgente = restante !== null && restante <= 10;
  const esgotado = restante !== null && restante < 0;
  const statusAtivo = (aeronave.status || "").toLowerCase().startsWith("ativ");
  const foto = aeronave.url_imagem && !fotoFalhou ? aeronave.url_imagem : null;
  const modelo = [aeronave.fabricante, aeronave.modelo].filter(Boolean).join(" ") || "Modelo não informado";

  return (
    <button type="button" onClick={onOpen} className="dark group flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-left shadow-[var(--app-elevation-card)] transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[var(--app-elevation-lift)] focus-visible:outline-primary">
      <div className="relative h-56 overflow-hidden bg-gradient-to-br from-primary/25 via-secondary to-card">
        {foto ? (
          <img src={foto} alt="" loading="lazy" onError={() => setFotoFalhou(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <Plane aria-hidden="true" className="absolute inset-0 m-auto h-16 w-16 text-primary/30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/50 to-transparent" />
        <span className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur ${statusAtivo ? "bg-[var(--app-success-soft)] text-[var(--app-success)]" : "bg-background/70 text-muted-foreground"}`}>
          {statusAtivo && <Check size={12} aria-hidden="true" />}
          {aeronave.status || "Inativa"}
        </span>
        <div className="absolute inset-0 flex flex-col justify-end">
          <BlurVignetteArticle classname="mx-2 mb-2 border border-white/15 text-foreground">
            <div className="px-3 py-2">
              <h3 className="truncate text-xl font-extrabold tracking-tight">{aeronave.matricula_registro}</h3>
              <p className="truncate text-[10px] font-semibold uppercase tracking-[.08em] text-muted-foreground">{modelo}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Indicador icone={Clock} rotulo="Célula atual" valor={formatHoras(atual)} />
                <Indicador icone={Wrench} rotulo="Próxima revisão" valor={revisao > 0 ? formatHoras(revisao) : "—"} alerta={urgente} />
                <Indicador icone={Timer} rotulo="Disponível no mês" valor={restante === null ? "—" : `${restante < 0 ? "-" : ""}${formatHoras(Math.abs(restante))}`} alerta={urgente} critico={esgotado} className="col-span-2" />
              </div>
            </div>
          </BlurVignetteArticle>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-4 pb-3 pt-3">
        <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
          <span><b className="text-sm tabular-nums text-foreground [font-family:var(--app-font)]">{formatHoras(aeronave.horas_ano)}</b> horas voadas em {ano}</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform group-hover:translate-x-0.5">
            <ArrowRight size={15} aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
}

function Indicador({ icone: Icone, rotulo, valor, alerta = false, critico = false, className = "" }: { icone: LucideIcon; rotulo: string; valor: string; alerta?: boolean; critico?: boolean; className?: string }) {
  const cor = critico ? "text-[var(--app-danger)]" : alerta ? "text-[var(--app-warning)]" : "text-foreground";
  return (
    <div className={`rounded-lg border border-border/60 bg-secondary/60 px-3 py-2.5 ${className}`}>
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">
        <Icone size={12} aria-hidden="true" />
        {rotulo}
      </p>
      <p className={`mt-1 text-sm font-bold tabular-nums [font-family:var(--app-font)] ${cor}`}>{valor}</p>
    </div>
  );
}
