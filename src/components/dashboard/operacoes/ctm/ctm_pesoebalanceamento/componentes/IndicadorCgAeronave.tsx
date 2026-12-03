type FaseCg = {
  fase: string;
  rotulo: string;
  cg: number;
  peso?: number;
  dentroEnvelope?: boolean | null;
  dentroPeso?: boolean | null;
};

type Props = {
  fases: FaseCg[];
  limiteDianteiro: number | null;
  limiteTraseiro: number | null;
  validacaoDisponivel: boolean;
};

const fmt = (valor: number, casas = 2) =>
  valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

/** Diagrama esquemático, orientado por estações CG registradas; não representa uma planta certificada. */
export function IndicadorCgAeronave({ fases, limiteDianteiro, limiteTraseiro, validacaoDisponivel }: Props) {
  const limitesValidos = limiteDianteiro != null && limiteTraseiro != null &&
    Number.isFinite(limiteDianteiro) && Number.isFinite(limiteTraseiro) && limiteTraseiro > limiteDianteiro;

  return (
    <section className="min-w-0 rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h3 className="font-semibold">Posição longitudinal do centro de gravidade</h3>
        <p className="mt-1 text-xs text-muted-foreground">Diagrama esquemático baseado nas estações registradas nesta ficha; nariz à esquerda.</p>
      </div>
      {!limitesValidos ? (
        <p className="mt-3 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
          Não avaliável: a ficha não contém uma faixa válida de CG dianteiro e traseiro para posicionar o marcador.
        </p>
      ) : fases.length === 0 ? (
        <p className="mt-3 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
          CG indisponível: esta ficha não contém resultados calculados por fase.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {fases.map((fase) => {
            const fraction = (fase.cg - limiteDianteiro!) / (limiteTraseiro! - limiteDianteiro!);
            const x = fraction < 0 ? 110 : fraction > 1 ? 590 : 140 + fraction * 420;
            const dentroFaixa = fraction >= 0 && fraction <= 1;
            const avaliado = validacaoDisponivel && fase.dentroEnvelope != null && fase.dentroPeso != null;
            const aprovado = avaliado && fase.dentroEnvelope === true && fase.dentroPeso === true;
            const status = !avaliado
              ? dentroFaixa ? "Posição na faixa cadastrada · validação não disponível" : fraction < 0 ? "À frente do limite dianteiro · não validado" : "Atrás do limite traseiro · não validado"
              : aprovado ? "Dentro dos limites registrados" : "Fora de pelo menos um limite registrado";
            const cor = !avaliado ? "#64748b" : aprovado ? "#15803d" : "#b91c1c";
            const tendencia = fraction < 0.5 ? "Mais à frente que o meio da faixa" : fraction > 0.5 ? "Mais atrás que o meio da faixa" : "No meio da faixa";
            return (
              <div key={fase.fase} className="rounded-xl border border-border/60 bg-background/30 p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <strong className="text-sm">{fase.rotulo}</strong>
                  <span className="text-xs text-muted-foreground">CG {fmt(fase.cg)}{fase.peso != null ? ` · ${fmt(fase.peso, 1)} kg` : ""}</span>
                </div>
                <svg role="img" aria-label={`${fase.rotulo}: CG ${fmt(fase.cg)}. ${status}. ${tendencia}.`} viewBox="0 0 700 150" className="mt-2 w-full">
                  <defs>
                    <linearGradient id={`faixa-${fase.fase}`} x1="0" x2="1">
                      <stop offset="0%" stopColor="#0ea5e9" stopOpacity=".18" />
                      <stop offset="100%" stopColor="#0ea5e9" stopOpacity=".06" />
                    </linearGradient>
                  </defs>
                  {/* Silhueta superior esquemática: nariz à esquerda, empenagem à direita. */}
                  <path d="M72 75 L112 65 L238 61 L290 20 L321 21 L304 62 L467 66 L548 50 L565 54 L551 70 L601 75 L551 80 L565 96 L548 100 L467 84 L304 88 L321 129 L290 130 L238 89 L112 85 Z" fill="currentColor" opacity=".13" stroke="currentColor" strokeWidth="2" />
                  <path d="M140 75 H560" stroke="currentColor" strokeOpacity=".22" strokeWidth="2" strokeDasharray="5 5" />
                  <rect x="140" y="68" width="420" height="14" rx="7" fill={`url(#faixa-${fase.fase})`} stroke="#0284c7" strokeOpacity=".7" />
                  <line x1="140" x2="140" y1="57" y2="94" stroke="#0284c7" strokeWidth="2" />
                  <line x1="560" x2="560" y1="57" y2="94" stroke="#0284c7" strokeWidth="2" />
                  <line x1={x} x2={x} y1="35" y2="112" stroke={cor} strokeWidth="3" strokeDasharray="5 4" />
                  <circle cx={x} cy="75" r="9" fill={cor} stroke="white" strokeWidth="3" />
                  <text x="140" y="119" textAnchor="middle" fill="currentColor" fontSize="11">Dianteiro {fmt(limiteDianteiro!)}</text>
                  <text x="560" y="119" textAnchor="middle" fill="currentColor" fontSize="11">Traseiro {fmt(limiteTraseiro!)}</text>
                  <text x="82" y="141" fill="currentColor" opacity=".7" fontSize="10">NARIZ / FRENTE</text>
                  <text x="592" y="141" textAnchor="end" fill="currentColor" opacity=".7" fontSize="10">CAUDA / ATRÁS</text>
                </svg>
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-semibold" style={{ color: cor }}>{status}</span>
                  <span className="text-muted-foreground">{tendencia}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-[10px] text-muted-foreground">Ilustração apenas informativa: não substitui o gráfico de envelope, os cálculos ou a documentação aprovada da aeronave.</p>
    </section>
  );
}
