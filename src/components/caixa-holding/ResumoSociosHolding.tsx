import { useId, useMemo, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarCentavos, type RateioCaixaHolding } from "@/lib/financeiro-share-api";
import { resumirSociosHolding, type LinhaCaixaHolding, type ModoData } from "./movimentos";

type ModoResumo = "mes" | "ate-hoje" | "dias";
type Periodo = { descricao: string; noPeriodo: (data: string) => boolean; ate: string | null };

const OPCOES_MODO: Array<{ valor: ModoResumo; rotulo: string }> = [
  { valor: "mes", rotulo: "Mês" },
  { valor: "ate-hoje", rotulo: "Até hoje" },
  { valor: "dias", rotulo: "Dias escolhidos" },
];
const FORMATADOR_DIA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const FORMATADOR_MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

const formatarDia = (dia: string) => FORMATADOR_DIA.format(new Date(`${dia}T00:00:00Z`));
const ultimoDiaDoMes = (mes: string) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).toISOString().slice(0, 10);

function definirPeriodo(modo: ModoResumo, hoje: string, dias: string[], filtrarPorMes: boolean, mesesSelecionados: string[]): Periodo {
  if (modo === "ate-hoje") return { descricao: `Até ${formatarDia(hoje)}`, noPeriodo: (data) => data <= hoje, ate: hoje };
  if (modo === "dias") {
    return {
      descricao: dias.length ? `${dias.length} dia(s) escolhido(s)` : "Nenhum dia escolhido",
      noPeriodo: (data) => dias.includes(data),
      ate: dias.length ? dias[dias.length - 1] : null,
    };
  }
  if (!filtrarPorMes) return { descricao: "Todas as datas", noPeriodo: () => true, ate: null };
  const meses = [...mesesSelecionados].sort();
  return {
    descricao: meses.map((mes) => FORMATADOR_MES.format(new Date(`${mes}-01T00:00:00Z`))).join(", ") || "Nenhum mês selecionado",
    noPeriodo: (data) => mesesSelecionados.includes(data.slice(0, 7)),
    ate: meses.length ? ultimoDiaDoMes(meses[meses.length - 1]) : null,
  };
}

type Props = {
  linhas: LinhaCaixaHolding[];
  rateiosPorMovimento: Map<string, RateioCaixaHolding[]>;
  carregando: boolean;
  modoData: ModoData;
  hoje: string;
  filtrarPorMes: boolean;
  mesesSelecionados: string[];
};

const classeSaldo = (centavos: number) => centavos < 0 ? "text-destructive" : "";

export function ResumoSociosHolding({ linhas, rateiosPorMovimento, carregando, modoData, hoje, filtrarPorMes, mesesSelecionados }: Props) {
  const [modo, setModo] = useState<ModoResumo>("mes");
  const [dias, setDias] = useState<string[]>([]);
  const [expandido, setExpandido] = useState(true);
  const conteudoId = useId();

  const periodo = useMemo(
    () => definirPeriodo(modo, hoje, dias, filtrarPorMes, mesesSelecionados),
    [modo, hoje, dias, filtrarPorMes, mesesSelecionados],
  );
  const resumo = useMemo(
    () => resumirSociosHolding(linhas, rateiosPorMovimento, modoData, periodo.noPeriodo, periodo.ate),
    [linhas, rateiosPorMovimento, modoData, periodo],
  );
  const totais = resumo.reduce((total, socio) => ({
    aportesPeriodo: total.aportesPeriodo + socio.aportesPeriodo,
    saidasPeriodo: total.saidasPeriodo + socio.saidasPeriodo,
    aportesAcumulado: total.aportesAcumulado + socio.aportesAcumulado,
    saidasAcumulado: total.saidasAcumulado + socio.saidasAcumulado,
  }), { aportesPeriodo: 0, saidasPeriodo: 0, aportesAcumulado: 0, saidasAcumulado: 0 });

  function adicionarDia(valor: string) {
    if (!valor) return;
    setDias((atuais) => atuais.includes(valor) ? atuais : [...atuais, valor].sort());
  }

  function removerDia(valor: string) {
    setDias((atuais) => atuais.filter((dia) => dia !== valor));
  }

  let conteudo;
  if (carregando) conteudo = <p role="status" className="text-sm text-muted-foreground">Carregando a divisão das saídas entre os sócios…</p>;
  else if (modo === "dias" && !dias.length) conteudo = <p className="text-sm text-muted-foreground">Escolha ao menos um dia.</p>;
  else if (!resumo.length) conteudo = <p className="text-sm text-muted-foreground">Nenhum aporte ou saída da holding neste período.</p>;
  else conteudo = (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {resumo.map((socio) => {
        const saldoPeriodo = socio.aportesPeriodo - socio.saidasPeriodo;
        const saldoFinal = socio.aportesAcumulado - socio.saidasAcumulado;
        return (
          <article key={socio.chave} className="rounded-lg border border-border bg-background p-3">
            <h3 className="text-sm font-semibold">{socio.nome || "Sem sócio"}</h3>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div><dt className="text-muted-foreground">Aportes</dt><dd className="mt-1 font-medium tabular-nums">{formatarCentavos(socio.aportesPeriodo)}</dd></div>
              <div><dt className="text-muted-foreground">Saídas</dt><dd className="mt-1 font-medium tabular-nums">{formatarCentavos(socio.saidasPeriodo)}</dd></div>
              <div><dt className="text-muted-foreground">Saldo do período</dt><dd className={`mt-1 font-medium tabular-nums ${classeSaldo(saldoPeriodo)}`}>{formatarCentavos(saldoPeriodo)}</dd></div>
              <div><dt className="text-muted-foreground">Saldo final</dt><dd className={`mt-1 font-medium tabular-nums ${classeSaldo(saldoFinal)}`}>{formatarCentavos(saldoFinal)}</dd></div>
            </dl>
          </article>
        );
      })}
      <article className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3 sm:col-span-2 xl:col-span-1">
        <h3 className="text-sm font-semibold">Total</h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div><dt className="text-muted-foreground">Aportes</dt><dd className="mt-1 font-medium tabular-nums">{formatarCentavos(totais.aportesPeriodo)}</dd></div>
          <div><dt className="text-muted-foreground">Saídas</dt><dd className="mt-1 font-medium tabular-nums">{formatarCentavos(totais.saidasPeriodo)}</dd></div>
          <div><dt className="text-muted-foreground">Saldo do período</dt><dd className={`mt-1 font-medium tabular-nums ${classeSaldo(totais.aportesPeriodo - totais.saidasPeriodo)}`}>{formatarCentavos(totais.aportesPeriodo - totais.saidasPeriodo)}</dd></div>
          <div><dt className="text-muted-foreground">Saldo final</dt><dd className={`mt-1 font-medium tabular-nums ${classeSaldo(totais.aportesAcumulado - totais.saidasAcumulado)}`}>{formatarCentavos(totais.aportesAcumulado - totais.saidasAcumulado)}</dd></div>
        </dl>
      </article>
    </div>
  );

  return (
    <section aria-label="Resumo por sócio" className="space-y-3 border-t border-border p-3 sm:px-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Resumo por sócio</h2>
          <p className="text-xs text-muted-foreground">{periodo.descricao}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={expandido}
          aria-controls={conteudoId}
          aria-label={expandido ? "Recolher resumo por sócio" : "Expandir resumo por sócio"}
          onClick={() => setExpandido((atual) => !atual)}
        >
          {expandido ? "Recolher" : "Expandir"}
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={`transition-transform ${expandido ? "rotate-180" : ""}`}
          />
        </Button>
      </div>
      {expandido && (
        <div id={conteudoId} className="space-y-3">
          <div role="group" aria-label="Período do resumo por sócio" className="flex flex-wrap gap-1">
            {OPCOES_MODO.map((opcao) => (
              <Button key={opcao.valor} type="button" size="sm" variant={modo === opcao.valor ? "default" : "outline"}
                aria-pressed={modo === opcao.valor} onClick={() => setModo(opcao.valor)}>
                {opcao.rotulo}
              </Button>
            ))}
          </div>
          {modo === "dias" && (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label="Adicionar dia ao resumo" value="" onChange={(evento) => adicionarDia(evento.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs" />
              {dias.map((dia) => (
                <span key={dia} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs">
                  {formatarDia(dia)}
                  <button type="button" aria-label={`Remover ${formatarDia(dia)}`} onClick={() => removerDia(dia)}>
                    <X size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {conteudo}
        </div>
      )}
    </section>
  );
}
