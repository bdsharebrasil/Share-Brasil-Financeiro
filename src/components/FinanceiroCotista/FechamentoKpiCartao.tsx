import { useState } from "react";
import { CardFolder } from "@/components/motion/card-folder";
import { DigitSwap } from "@/components/motion/digit-swap";

export interface KpiCartaoItem {
  rotulo: string;
  valor: string;
}

interface FechamentoKpiCartaoProps {
  titulo: string;
  principal: KpiCartaoItem;
  secundarios: KpiCartaoItem[];
}

const mascarar = (valor: string) => valor.replace(/\d/g, "•");

export function FechamentoKpiCartao({ titulo, principal, secundarios }: FechamentoKpiCartaoProps) {
  const [detalhesVisiveis, setDetalhesVisiveis] = useState(true);
  const animationKey = detalhesVisiveis ? "revelado" : "mascarado";
  const valorExibido = (valor: string) => (detalhesVisiveis ? valor : mascarar(valor));

  return (
    <section className="fb-kpi-cartao" aria-label="Indicadores do balanço">
      <CardFolder
        detailsVisible={detalhesVisiveis}
        onDetailsVisibleChange={setDetalhesVisiveis}
        card={
          <span className="my-[-24px] flex h-full w-full flex-col justify-between bg-[linear-gradient(135deg,var(--app-action)_0%,var(--app-action-hover)_100%)] px-[15.6px] py-[39.6px] text-[color:var(--app-action-text)]">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] opacity-70">
              {titulo}
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] opacity-60">
                {principal.rotulo}
              </span>
              <DigitSwap
                value={valorExibido(principal.valor)}
                animationKey={animationKey}
                direction={detalhesVisiveis ? "up" : "down"}
                className="font-mono text-base tracking-[0.04em]"
              />
            </span>
            <span className="flex items-end gap-5">
              {secundarios.map((item) => (
                <span key={item.rotulo} className="flex flex-col gap-1">
                  <span className="text-[10px] font-medium uppercase tracking-[0.16em] opacity-60">
                    {item.rotulo}
                  </span>
                  <DigitSwap
                    value={valorExibido(item.valor)}
                    animationKey={animationKey}
                    direction={detalhesVisiveis ? "up" : "down"}
                    className="font-mono text-xs font-medium"
                  />
                </span>
              ))}
            </span>
          </span>
        }
      />
    </section>
  );
}
