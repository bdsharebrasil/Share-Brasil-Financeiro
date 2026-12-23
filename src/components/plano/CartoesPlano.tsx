import { Fuel, Gauge, Plane, Wind } from "lucide-react";
import type { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import { minutosParaHoraMinuto } from "@/lib/format";
import { Campo, Dado, Secao } from "./Secao";
import { classeEntrada } from "./PlanoIcao";

type Plano = ReturnType<typeof usePlanoVoo>;

const litros = (valor: number) => `${Math.round(valor)} L`;

export function AeronavePlano({ plano }: { plano: Plano }) {
  const aeronave = plano.contexto?.aeronave;
  const cruzeiro = aeronave?.performance_velocidade_cruzeiro_kt ?? aeronave?.velocidade_cruzeiro;
  return (
    <Secao titulo="Aeronave do plano" icone={Plane}>
      {aeronave ? (
        <div className="space-y-3">
          <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground">
            {[aeronave.matricula_registro, [aeronave.fabricante, aeronave.modelo].filter(Boolean).join(" ")].filter(Boolean).join(" — ")}
          </p>
          <div className="grid grid-cols-3 gap-2 font-mono">
            <Dado rotulo="Cruzeiro" valor={cruzeiro ? `${cruzeiro} kt` : "—"} />
            <Dado rotulo="Consumo" valor={plano.consumoHora ? `${plano.consumoHora} L/h` : "—"} />
            <Dado rotulo="Categoria" valor={aeronave.performance_categoria || "—"} />
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Importe um voo da Coordenação para carregar a aeronave.</p>
      )}
    </Secao>
  );
}

export function ResumoRota({ plano, aoVerMapa }: { plano: Plano; aoVerMapa: () => void }) {
  return (
    <Secao
      titulo="Resumo da rota"
      icone={Fuel}
      acessorio={<button type="button" onClick={aoVerMapa} className="text-[11px] font-semibold text-primary hover:underline">Ver mapa →</button>}
    >
      <div className="grid grid-cols-2 gap-2 font-mono">
        <Dado rotulo="Distância" valor={`${plano.distanciaTotalNM.toFixed(1)} NM`} />
        <Dado rotulo="ETE estimado" valor={plano.minutosVoo > 0 ? minutosParaHoraMinuto(plano.minutosVoo) : "—"} />
      </div>
      <p className="mt-3 flex justify-between gap-2 text-[11px] text-muted-foreground">
        Combustível necessário
        <span className="font-mono font-semibold text-primary">
          {plano.consumoHora ? litros(plano.combustivel.total) : "—"}
          {plano.combustivelABordo && ` / ${plano.combustivelABordo} L`}
        </span>
      </p>
    </Secao>
  );
}

export function ParametrosNavegacao({ plano, aoConsultar }: { plano: Plano; aoConsultar: () => void }) {
  const vento = plano.ventoKt;
  return (
    <Secao titulo="Parâmetros de navegação" icone={Gauge}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          aoConsultar();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          {(["adep", "ades"] as const).map((campo) => (
            <Campo key={campo} rotulo={campo.toUpperCase()}>
              <input
                value={plano.formulario[campo]}
                onChange={(e) => plano.atualizar(campo, e.target.value.toUpperCase())}
                maxLength={4}
                className={`${classeEntrada} font-mono uppercase`}
              />
            </Campo>
          ))}
        </div>
        <button type="submit" disabled={plano.consultandoRota} className="h-10 w-full rounded-lg border border-primary/35 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/20 disabled:opacity-50">
          {plano.consultandoRota ? "Consultando…" : "Consultar rota AISWEB"}
        </button>
        <label className="block">
          <span className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-foreground/80">
            <span className="inline-flex items-center gap-1"><Wind size={14} aria-hidden="true" /> Vento médio</span>
            <span className="font-mono">
              {vento > 0 ? `${vento} kt (proa)` : vento < 0 ? `${-vento} kt (cauda)` : "0 kt (calmo)"}
            </span>
          </span>
          {/* ventoKt positivo é vento de proa; no controle, a direita é cauda. */}
          <input type="range" min={-40} max={40} step={2} value={0 - vento} onChange={(e) => plano.setVentoKt(0 - Number(e.target.value))} className="w-full accent-primary" />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <Campo rotulo="Táxi (min)">
            <input type="number" min={0} value={plano.minutosTaxi} onChange={(e) => plano.setMinutosTaxi(Math.max(0, Number(e.target.value)))} className={`${classeEntrada} font-mono`} />
          </Campo>
          <Campo rotulo="Reserva (min)">
            <input type="number" min={0} value={plano.minutosReserva} onChange={(e) => plano.setMinutosReserva(Math.max(0, Number(e.target.value)))} className={`${classeEntrada} font-mono`} />
          </Campo>
          <Campo rotulo="A bordo (L)">
            <input type="number" min={0} value={plano.combustivelABordo} onChange={(e) => plano.setCombustivelABordo(e.target.value)} className={`${classeEntrada} font-mono`} />
          </Campo>
        </div>
      </form>
    </Secao>
  );
}

export function CalculoCombustivel({ plano }: { plano: Plano }) {
  const { etapa, taxi, reserva, total, margemLitros } = plano.combustivel;
  const aBordo = Number(plano.combustivelABordo);
  const uso = aBordo > 0 ? Math.min(100, (total / aBordo) * 100) : 0;
  return (
    <Secao titulo="Cálculo de combustível" icone={Fuel}>
      {!plano.consumoHora ? (
        <p className="text-xs text-muted-foreground">Sem consumo cadastrado. Importe um voo com aeronave para calcular.</p>
      ) : (
        <div className="space-y-3 text-xs">
          <dl className="space-y-1.5">
            {[
              [`Rota (${minutosParaHoraMinuto(plano.minutosVoo)})`, etapa] as const,
              [`Táxi (${plano.minutosTaxi} min)`, taxi] as const,
              [`Reserva (${plano.minutosReserva} min)`, reserva] as const,
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{rotulo}</dt>
                <dd className="font-mono text-foreground">{litros(valor)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-2 border-t border-border pt-2 font-bold">
              <dt className="text-foreground">Total necessário</dt>
              <dd className="font-mono text-primary">{litros(total)}</dd>
            </div>
          </dl>
          {aBordo > 0 && margemLitros !== null && (
            <div className="space-y-1">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${margemLitros < 0 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${uso}%` }} />
              </div>
              <p className={`text-right font-mono font-semibold ${margemLitros < 0 ? "text-destructive" : "text-primary"}`}>
                Margem: {margemLitros >= 0 ? "+" : ""}{litros(margemLitros)}
              </p>
            </div>
          )}
        </div>
      )}
    </Secao>
  );
}
