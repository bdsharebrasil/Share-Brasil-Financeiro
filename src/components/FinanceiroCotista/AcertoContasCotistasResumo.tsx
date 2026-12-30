import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { money } from "@/lib/balanco-aeronave";
import { simularProximaDespesa } from "@/lib/balanco-cotistas";
import {
  calcularAcertoAcumuladoCotistas,
  calcularAcertoContasCotistas,
  type FontesAcertoCotistas,
  type ResultadoAcertoCotistas,
} from "@/lib/acerto-contas-cotistas";
import { cn } from "@/lib/utils";
import { CartaoWidget, GradeWidgetsCotista, LinhaWidget } from "./WidgetsCotista";
import { ContasPagoPor } from "./ContasPagoPor";

type Props = {
  fontes: FontesAcertoCotistas;
  erroFonte?: string | null;
  mesesSelecionados: string[];
  resultado?: ResultadoAcertoCotistas;
  aeronaveId?: string;
};

type Simulacao = ReturnType<typeof simularProximaDespesa>;

const FIELD_CLS =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring/40";

function parseValor(valor: string) {
  if (!/^\d+(,\d{1,2})?$/.test(valor.trim())) return 0;
  const centavos = Math.round(Number(valor.replace(",", ".")) * 100);
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : 0;
}

function parsePeso(valor: string) {
  return /^\d+([,.]\d{1,2})?$/.test(valor.trim())
    ? Math.round(Number(valor.replace(",", ".")) * 100)
    : NaN;
}

const percentual = (valor: number) =>
  (valor / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

const dataBr = (valor: string) => valor.split("-").reverse().join("/");

const competenciaAviso = (valor: string) => {
  const [ano, mes] = valor.split("-");
  return /^\d{4}-\d{2}/.test(valor)
    ? `${mes}/${ano}`
    : `Mês inválido (${valor || "sem data"})`;
};

export function AcertoContasCotistasResumo({
  aeronaveId,
  fontes: fontesOriginais,
  erroFonte,
  mesesSelecionados,
  resultado,
}: Props) {
  // "Pago por" alterado nesta tela, aplicado sem esperar recarregar o painel.
  const [marcados, setMarcados] = useState<Record<string, string | null>>({});
  const alterado = Object.keys(marcados).length > 0;
  const fontes = useMemo(
    () => !alterado || !fontesOriginais ? fontesOriginais : {
      ...fontesOriginais,
      rateios: fontesOriginais.rateios.map((r) => r.id in marcados ? { ...r, responsavelId: marcados[r.id] } : r),
    },
    [fontesOriginais, marcados, alterado],
  );
  const calculo = useMemo(
    () => (!alterado && resultado) || calcularAcertoContasCotistas(fontes, mesesSelecionados),
    [fontes, mesesSelecionados, resultado, alterado],
  );
  const acumulado = useMemo(
    () => calcularAcertoAcumuladoCotistas(fontes, calculo.fim),
    [fontes, calculo.fim],
  );

  const [valorSimulado, setValorSimulado] = useState("12000");
  const [categoriaSimulada, setCategoriaSimulada] = useState("Combustível");
  const [pesosSimulados, setPesosSimulados] = useState<Record<string, string>>({});
  const [par, setPar] = useState<[string, string] | null>(null);
  const [pagador, setPagador] = useState("");
  const [cotistaIntegral, setCotistaIntegral] = useState("");
  const [baseSimulacao, setBaseSimulacao] = useState<"periodo" | "acumulado">("acumulado");
  const [subAbaAcerto, setSubAbaAcerto] = useState<"acerto" | "simulador">("acerto");

  if (!calculo.balanco) {
    return (
      <div
        className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground"
        role="status"
      >
        {erroFonte || calculo.erro || "Não foi possível calcular o acerto de contas."}
      </div>
    );
  }

  const balancoPeriodo = calculo.balanco;
  const balanco =
    baseSimulacao === "acumulado" && acumulado.balanco
      ? acumulado.balanco
      : balancoPeriodo;

  const participantes = balanco.saldos
    .filter((participante) => participante.dominio === "CLIENTES")
    .sort((a, z) => a.nome.localeCompare(z.nome, "pt-BR"));

  const nomes = new Map(participantes.map((p) => [p.id, p.nome]));

  const matrizAcerto = participantes.map((devedor) => ({
    devedor,
    valores: participantes.map((credor) =>
      balanco.compensacoes
        .filter((item) => item.deId === devedor.id && item.paraId === credor.id)
        .reduce((total, item) => total + item.valorCentavos, 0),
    ),
  }));

  const meses = [...new Set(mesesSelecionados)].sort();
  const rotuloPeriodo = meses.map(competenciaAviso).join(", ");
  const dataFim = calculo.fim ? dataBr(calculo.fim) : "";
  const usaAcumulado = baseSimulacao === "acumulado" && Boolean(acumulado.balanco);

  const pesosIguais = participantes.map((item, index) => ({
    id: item.id,
    valor: percentual(
      Math.floor(10000 / participantes.length) +
        (index < 10000 % participantes.length ? 1 : 0),
    ),
  }));

  const pesoAtual = (id: string) =>
    cotistaIntegral
      ? id === cotistaIntegral
        ? "100"
        : "0"
      : pesosSimulados[id] ?? pesosIguais.find((p) => p.id === id)?.valor ?? "";

  const pesos = participantes.map((item) => ({
    id: item.id,
    peso: parsePeso(pesoAtual(item.id)),
  }));
  const somaPesos = pesos.reduce((soma, item) => soma + item.peso, 0);
  const valorCentavos = parseValor(valorSimulado);
  const rateioValido =
    pesos.every((item) => Number.isFinite(item.peso) && item.peso >= 0) &&
    somaPesos === 10000;

  const simulacao: { dados: Simulacao | null; erro: string | null } = (() => {
    if (!valorCentavos || participantes.length < 2 || !rateioValido) {
      return { dados: null, erro: null };
    }
    try {
      return {
        dados: simularProximaDespesa(balanco, valorCentavos, pesos),
        erro: null,
      };
    } catch (error) {
      return {
        dados: null,
        erro:
          error instanceof Error
            ? error.message
            : "Não foi possível simular esta despesa.",
      };
    }
  })();

  const melhor = simulacao.dados?.cenarios[0];
  const avisos = new Map(
    (acumulado.balanco?.avisosDetalhados ?? []).map((aviso) => [
      aviso.mensagem,
      aviso,
    ]),
  );
  for (const aviso of balancoPeriodo.avisosDetalhados) {
    if (!avisos.has(aviso.mensagem)) avisos.set(aviso.mensagem, aviso);
  }

  const transferencias = [...balanco.compensacoes].sort(
    (a, z) => z.valorCentavos - a.valorCentavos,
  );
  const maior = transferencias[0];
  const escolhido = par && par.every((id) => nomes.has(id)) ? par : null;
  const [de, para] = escolhido ?? [
    maior?.deId ?? participantes[0]?.id ?? "",
    maior?.paraId ?? participantes[1]?.id ?? "",
  ];
  const entre = (a: string, z: string) =>
    balanco.compensacoes.find((c) => c.deId === a && c.paraId === z)
      ?.valorCentavos ?? 0;
  const direto = entre(de, para);
  const inverso = entre(para, de);

  const escolher = (lado: 0 | 1, id: string) => {
    const novo: [string, string] = [de, para];
    if (novo[1 - lado] === id) novo[1 - lado] = novo[lado];
    novo[lado] = id;
    setPar(novo);
  };

  const cenario =
    simulacao.dados?.cenarios.find((c) => c.pagadorId === pagador) ?? melhor;

  const slot = (lado: 0 | 1, rotulo: string, id: string) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
      <span className="font-medium text-muted-foreground">{rotulo}</span>
      <select
        className={FIELD_CLS}
        value={id}
        onChange={(e) => escolher(lado, e.target.value)}
      >
        {participantes.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="space-y-4" aria-label="Acerto entre cotistas">
      <h2 className="sr-only">Balanço Final</h2>
      {/* Barra de base do acerto */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div
          className="inline-flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Base do acerto"
        >
          <button
            type="button"
            aria-pressed={!usaAcumulado}
            onClick={() => setBaseSimulacao("periodo")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              !usaAcumulado
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {meses.length === 1 ? "Acerto do mês" : "Acerto dos meses"}:{" "}
            {rotuloPeriodo}
          </button>
          <button
            type="button"
            aria-pressed={usaAcumulado}
            disabled={!acumulado.balanco}
            onClick={() => setBaseSimulacao("acumulado")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50",
              usaAcumulado
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            Acerto acumulado até {dataFim}
          </button>
        </div>

        {balanco.avisos.length > 0 && (
          <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            Valores provisórios
          </span>
        )}
      </div>

      <div className="flex w-fit max-w-full flex-wrap rounded-xl border border-border bg-muted/40 p-1" role="tablist" aria-label="Abas do acerto entre cotistas">
        <button
          type="button"
          role="tab"
          aria-selected={subAbaAcerto === "acerto"}
          onClick={() => setSubAbaAcerto("acerto")}
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            subAbaAcerto === "acerto" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          Acerto entre cotistas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subAbaAcerto === "simulador"}
          onClick={() => setSubAbaAcerto("simulador")}
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            subAbaAcerto === "simulador" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          Simulador de próxima despesa
        </button>
      </div>

      {subAbaAcerto === "acerto" && (
        <>
      <GradeWidgetsCotista
        compact
        rowHeight={participantes.some((p) => p.emAbertoCentavos > 0) ? 176 : 156}
        maxColumns={Math.min(4, participantes.length || 1)}
        widgets={participantes.map((p) => {
          const isCredor = p.saldoCentavos > 0;
          const isDevedor = p.saldoCentavos < 0;
          return {
            id: p.id,
            size: "sm",
            label: p.nome,
            conteudo: (
              <CartaoWidget
                titulo={p.nome}
                meta={
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      isCredor
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : isDevedor
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {isCredor ? "Pagou a mais" : isDevedor ? "Devendo" : "Sem diferença"}
                  </span>
                }
              >
                <p
                  className={cn(
                    "font-mono text-2xl font-bold tabular-nums",
                    isCredor
                      ? "text-emerald-700 dark:text-emerald-400"
                      : isDevedor
                        ? "text-destructive"
                        : "text-muted-foreground",
                  )}
                >
                  <span className="sr-only">Total: </span>
                  {money(Math.abs(p.saldoCentavos))}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${p.devidoCentavos > 0 ? Math.min(100, Math.max(0, (p.pagoCentavos / p.devidoCentavos) * 100)) : 0}%` }}
                  />
                </div>
                <dl className="mt-auto grid gap-1.5">
                  <LinhaWidget rotulo="Rateio lançado" valor={money(p.devidoCentavos)} />
                  <LinhaWidget rotulo="Valor pago" valor={money(p.pagoCentavos)} />
                  {p.emAbertoCentavos > 0 && (
                    <LinhaWidget rotulo="Em aberto na conta dele" valor={money(p.emAbertoCentavos)} />
                  )}
                </dl>
              </CartaoWidget>
            ),
          };
        })}
      />

      {aeronaveId && (
        <ContasPagoPor
          aeronaveId={aeronaveId}
          balanco={balanco}
          onSalvo={(ids, responsavel) =>
            setMarcados((atual) => ({ ...atual, ...Object.fromEntries(ids.map((id) => [id, responsavel])) }))
          }
        />
      )}
        </>
      )}

      {/* Conteúdo das abas do acerto */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {subAbaAcerto === "acerto" && (
        <article className="flex h-full flex-col gap-4 overflow-hidden rounded-xl border border-border bg-card p-5 xl:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground">Quem deve a quem</h2>
            <p className="text-[11px] text-muted-foreground">
              Matriz do acerto: linhas são quem paga e colunas são quem recebe.
            </p>
          </div>

          {participantes.length < 2 ? (
            <p className="text-xs text-muted-foreground">
              São necessários dois cotistas.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs" aria-label="Matriz de acerto entre cotistas">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Quem paga ↓ / Quem recebe →</th>
                      {participantes.map((p) => (
                        <th key={p.id} className="whitespace-nowrap px-3 py-2 text-right font-medium">
                          {p.nome}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono tabular-nums">
                    {matrizAcerto.map(({ devedor, valores }) => (
                      <tr key={devedor.id} className="hover:bg-muted/20">
                        <th
                          scope="row"
                          className="whitespace-nowrap px-3 py-2 text-left font-sans text-[11px] font-semibold uppercase text-foreground"
                        >
                          {devedor.nome}
                        </th>
                        {valores.map((valor, index) => (
                          <td
                            key={participantes[index].id}
                            className={cn(
                              "whitespace-nowrap px-3 py-2 text-right text-[11px]",
                              valor > 0
                                ? "font-semibold text-emerald-700 dark:text-emerald-400"
                                : valor < 0
                                  ? "font-semibold text-red-600 dark:text-red-400"
                                  : "text-muted-foreground",
                            )}
                          >
                            {valor > 0 ? money(valor) : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  {slot(0, "Quem paga", de)}
                  <button
                    type="button"
                    aria-label="Inverter cotistas"
                    onClick={() => setPar([para, de])}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg border border-border bg-background text-foreground hover:bg-muted sm:self-end"
                  >
                    <ArrowUpDown className="h-4 w-4" />
                  </button>
                  {slot(1, "Quem recebe", para)}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <output className="font-mono text-lg font-bold tabular-nums text-foreground">
                    {money(direto)}
                  </output>
                  {!direto && inverso > 0 && (
                    <button
                      type="button"
                      onClick={() => setPar([para, de])}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {nomes.get(para)} é quem paga {money(inverso)}. Inverter
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="mt-auto space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Transferências sugeridas
            </div>
            {transferencias.length ? (
              <ul className="space-y-1.5">
                {transferencias.map((item) => {
                  const ativo = item.deId === de && item.paraId === para;
                  return (
                    <li key={item.deId + item.paraId}>
                      <button
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setPar([item.deId, item.paraId])}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors",
                          ativo
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border bg-background text-foreground hover:bg-muted/60",
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          {nomes.get(item.deId)}
                          <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
                          {nomes.get(item.paraId)}
                        </span>
                        <b className="font-mono tabular-nums">
                          {money(item.valorCentavos)}
                        </b>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhuma transferência identificada
              </p>
            )}
          </div>
        </article>
        )}

        {subAbaAcerto === "simulador" && (
        <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-5 xl:col-span-12">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Simular próxima despesa
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Descubra para quem direcionar o pagamento para equilibrar quem deve
              mais. Prévia sem gravar lançamentos ou pagamentos.
            </p>
          </div>

          {melhor && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
              <strong className="block text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                DIRECIONAMENTO RECOMENDADO
              </strong>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <b className="text-base font-bold text-foreground">
                  {melhor.nome}
                </b>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                  Saldo:{" "}
                  {money(
                    Math.abs(
                      melhor.saldos.find((item) => item.id === melhor.pagadorId)
                        ?.saldoCentavos ?? 0,
                    ),
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                É quem gera o menor acerto projetado no fechamento atual. A prévia
                não grava lançamento nem pagamento.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
              Valor da próxima despesa (R$)
              <input
                inputMode="decimal"
                value={valorSimulado}
                onChange={(e) => setValorSimulado(e.target.value)}
                placeholder="0,00"
                className={cn(FIELD_CLS, "font-mono")}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
              Categoria
              <select
                value={categoriaSimulada}
                onChange={(e) => setCategoriaSimulada(e.target.value)}
                className={FIELD_CLS}
              >
                <option>Combustível</option>
                <option>Manutenção / OAS</option>
                <option>Hangaragem</option>
                <option>Tripulação / Diárias</option>
                <option>Tarifas INFRAERO / DECEA</option>
                <option>Seguro</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
              Regra de rateio
              <select
                value={cotistaIntegral ? "individual" : "pesos"}
                onChange={(e) => {
                  if (e.target.value === "individual") {
                    setCotistaIntegral(participantes[0]?.id ?? "");
                  } else {
                    setCotistaIntegral("");
                  }
                }}
                className={FIELD_CLS}
              >
                <option value="pesos">Participação personalizada</option>
                <option value="individual">100% para um cotista</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
              Quem paga (simular)
              <select
                value={pagador || melhor?.pagadorId || ""}
                onChange={(e) => setPagador(e.target.value)}
                className={FIELD_CLS}
              >
                {melhor && (
                  <option value={melhor.pagadorId}>
                    Recomendado ({melhor.nome})
                  </option>
                )}
                {participantes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-foreground">
            Atribuir 100% para um cotista específico (opcional)
            <select
              value={cotistaIntegral}
              onChange={(e) => setCotistaIntegral(e.target.value)}
              className={FIELD_CLS}
            >
              <option value="">
                Usar regra de rateio acima ({categoriaSimulada})
              </option>
              {participantes.map((p) => (
                <option key={p.id} value={p.id}>
                  Somente {p.nome} (100%)
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Divisão:{" "}
              <b className="font-mono text-foreground">
                {Number.isFinite(somaPesos) ? percentual(somaPesos) : "—"}%
              </b>
            </span>
            <button
              type="button"
              onClick={() => {
                setPesosSimulados({});
                setCotistaIntegral("");
              }}
              className="font-medium text-primary hover:underline"
            >
              Dividir igualmente
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {participantes.map((p) => (
              <label
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-foreground">
                  {p.nome}
                </span>
                <input
                  aria-label={`Percentual de ${p.nome}`}
                  inputMode="decimal"
                  value={pesoAtual(p.id)}
                  onChange={(e) =>
                    setPesosSimulados((v) => ({ ...v, [p.id]: e.target.value }))
                  }
                  className="w-20 rounded-md border border-input bg-background px-2 py-1 text-right font-mono tabular-nums text-foreground"
                />
              </label>
            ))}
          </div>

          {!rateioValido && (
            <p className="text-xs text-muted-foreground" role="status">
              A divisão precisa somar 100%.
            </p>
          )}
          {valorSimulado && !valorCentavos && (
            <p className="text-xs text-muted-foreground" role="status">
              Use o formato 1500,50.
            </p>
          )}
          {simulacao.erro && (
            <p className="text-xs text-destructive" role="alert">
              {simulacao.erro}
            </p>
          )}

          {simulacao.dados && cenario && (
            <div
              className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5"
              aria-live="polite"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Balanço final projetado
              </h3>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Quem paga a despesa"
              >
                {simulacao.dados.cenarios.map((c) => (
                  <button
                    key={c.pagadorId}
                    type="button"
                    aria-pressed={c.pagadorId === cenario.pagadorId}
                    onClick={() => setPagador(c.pagadorId)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      c.pagadorId === cenario.pagadorId
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {c.nome}
                    {c.totalAcertoCentavos === melhor?.totalAcertoCentavos
                      ? " ★"
                      : ""}
                  </button>
                ))}
              </div>

              <ul className="space-y-1 text-xs">
                {cenario.compensacoes.map((c) => (
                  <li
                    key={c.deId + c.paraId}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>
                      {nomes.get(c.deId)} → {nomes.get(c.paraId)}
                    </span>
                    <b className="font-mono tabular-nums">
                      {money(c.valorCentavos)}
                    </b>
                  </li>
                ))}
                {!cenario.compensacoes.length && (
                  <li className="text-muted-foreground">
                    Ninguém fica devendo.
                  </li>
                )}
              </ul>

              <dl className="grid grid-cols-1 gap-2 border-t border-border pt-2.5 sm:grid-cols-2">
                {cenario.saldos.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <dt className="truncate text-muted-foreground">{p.nome}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-foreground">
                      {money(Math.abs(p.saldoCentavos))}{" "}
                      {p.saldoCentavos > 0
                        ? "a mais"
                        : p.saldoCentavos < 0
                          ? "a menos"
                          : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </article>
        )}
      </div>

      {subAbaAcerto === "acerto" && avisos.size > 0 && (
        <section className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/5 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Pendências ({avisos.size})
          </h3>
          {[...avisos.values()].map((aviso) => (
            <div key={aviso.mensagem} className="space-y-1.5 text-xs">
              <h4 className="font-semibold text-foreground">{aviso.mensagem}</h4>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {aviso.despesas.map((despesa) => (
                  <li key={despesa.chave} className="space-y-1">
                    <b className="text-foreground">
                      {despesa.descricao || "Despesa sem descrição"}
                    </b>{" "}
                    ({despesa.categoria || "Sem categoria"},{" "}
                    {competenciaAviso(despesa.competencia)})
                    {despesa.rateios.length > 0 && (
                      <ul className="ml-4 list-disc space-y-0.5">
                        {despesa.rateios.map((rateio, index) => (
                          <li key={`${despesa.chave}-${rateio.id}-${index}`}>
                            {rateio.participante} — parte de {money(rateio.valorCentavos)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </section>
  );
}