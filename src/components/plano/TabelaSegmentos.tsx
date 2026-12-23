import { formatarNumero, formatarProa, minutosParaHoraMinuto } from "@/lib/format";
import type { Segmento } from "@/lib/tipos";

export function TabelaSegmentos({ segmentos, gsKt, consumoHora }: { segmentos: Segmento[]; gsKt: number; consumoHora: number }) {
  // O primeiro segmento é o próprio ponto de partida (distância zero).
  const trechos = segmentos.filter((s) => s.seq > 1);
  if (!trechos.length) {
    return <p className="p-4 text-center text-xs text-muted-foreground">Informe ADEP e ADES válidos para calcular a navegação.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] text-xs">
        <thead>
          <tr className="bg-muted/40 text-right text-[10px] uppercase tracking-wider text-muted-foreground">
            <th className="px-4 py-2.5 text-left">Etapa</th>
            <th className="px-3 py-2.5">Rumo (T)</th>
            <th className="px-3 py-2.5">Distância</th>
            <th className="px-3 py-2.5">GS</th>
            <th className="px-3 py-2.5">ETE</th>
            <th className="px-4 py-2.5">Comb. est.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-right font-mono tabular-nums">
          {trechos.map((s) => (
            <tr key={s.seq}>
              <td className="px-4 py-2.5 text-left font-semibold text-foreground">{s.de} → {s.para}</td>
              <td className="px-3 py-2.5">{formatarProa(s.proaVerdadeira)}</td>
              <td className="px-3 py-2.5">{formatarNumero(s.distanciaNM)} NM</td>
              <td className="px-3 py-2.5">{gsKt > 1 ? `${gsKt} kt` : "—"}</td>
              <td className="px-3 py-2.5">{gsKt > 1 ? minutosParaHoraMinuto(s.minutos) : "—"}</td>
              <td className="px-4 py-2.5">{consumoHora && gsKt > 1 ? `${Math.round(((s.minutos ?? 0) / 60) * consumoHora)} L` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
