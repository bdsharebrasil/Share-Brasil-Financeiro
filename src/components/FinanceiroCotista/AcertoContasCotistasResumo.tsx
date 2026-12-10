import { useMemo, useState } from "react";
import { ArrowRight, Calculator, CircleCheck, AlertTriangle } from "lucide-react";
import { money } from "@/lib/balanco-aeronave";
import { simularProximaDespesa } from "@/lib/balanco-cotistas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/motion-card";
import {
  calcularAcertoContasCotistas,
  calcularAcertoAcumuladoCotistas,
  type FontesAcertoCotistas,
  type ResultadoAcertoCotistas,
  type BalancoAcertoCotistas,
} from "@/lib/acerto-contas-cotistas";
import "./acerto-cotistas.css";

type Props = {
  fontes: FontesAcertoCotistas;
  erroFonte?: string | null;
  mesesSelecionados: string[];
  resultado?: ResultadoAcertoCotistas;
};
type Simulacao = ReturnType<typeof simularProximaDespesa>;
type Transferencia = { deId: string; paraId: string; valorCentavos: number };

function parseValor(valor: string) {
  if (!/^\d+(,\d{1,2})?$/.test(valor.trim())) return 0;
  const centavos = Math.round(Number(valor.replace(",", ".")) * 100);
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : 0;
}
function parsePeso(valor: string) {
  return /^\d+([,.]\d{1,2})?$/.test(valor.trim()) ? Math.round(Number(valor.replace(",", ".")) * 100) : NaN;
}
const percentual = (valor: number) => (valor / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const dataBr = (valor: string) => valor.split("-").reverse().join("/");
const competenciaAviso = (valor: string) => {
  const [ano, mes] = valor.split("-");
  return /^\d{4}-\d{2}/.test(valor) ? `${mes}/${ano}` : `Mês inválido (${valor || "sem data"})`;
};

function Transferencias({ itens, nomes }: { itens: Transferencia[]; nomes: Map<string, string> }) {
  if (!itens.length) return <div className="acx-empty"><CircleCheck size={20} aria-hidden="true" /><div><strong>Nenhuma transferência identificada</strong><p>Não há acerto entre cotistas pelos pagamentos identificados. Ainda podem existir despesas em aberto.</p></div></div>;
  return (
    <ul className="acx-transfers">
      {[...itens].sort((a, z) => z.valorCentavos - a.valorCentavos).map((item) => (
        <li key={item.deId + ":" + item.paraId}>
          <div><small>Quem paga</small><strong>{nomes.get(item.deId) ?? item.deId}</strong></div>
          <ArrowRight size={17} aria-hidden="true" />
          <div><small>Quem recebe</small><strong>{nomes.get(item.paraId) ?? item.paraId}</strong></div>
          <div className="acx-transfer-value"><small>Valor a pagar</small><b>{money(item.valorCentavos)}</b></div>
        </li>
      ))}
    </ul>
  );
}

function ResumoIndividual({ saldos }: { saldos: BalancoAcertoCotistas["saldos"] }) {
  const clientes = saldos.filter(item => item.dominio === "CLIENTES");
  return <div className="acx-table-scroll">
    <table className="acx-table"><thead><tr><th>Cotista</th><th>Parte da despesa</th><th>Pagou com recursos próprios</th><th>Diferença</th></tr></thead>
    <tbody>{clientes.map(item => <tr key={item.id}><th scope="row">{item.nome}</th><td>{money(item.devidoCentavos)}</td><td>{money(item.pagoCentavos)}</td><td><span>{money(Math.abs(item.saldoCentavos))}</span><small className="acx-balance-label">{item.saldoCentavos > 0 ? "Pagou a mais" : item.saldoCentavos < 0 ? "Pagou a menos" : "Sem diferença"}</small></td></tr>)}</tbody></table>
    {!clientes.length && <p>Nenhum cotista incluído.</p>}
  </div>;
}

export function AcertoContasCotistasResumo({ fontes, erroFonte, mesesSelecionados, resultado }: Props) {
  const calculo = useMemo(
    () => resultado ?? calcularAcertoContasCotistas(fontes, mesesSelecionados),
    [fontes, mesesSelecionados, resultado],
  );
  const acumulado = useMemo(() => calcularAcertoAcumuladoCotistas(fontes, calculo.fim), [fontes, calculo.fim]);
  const [valorSimulado, setValorSimulado] = useState("");
  const [pesosSimulados, setPesosSimulados] = useState<Record<string, string>>({});
  const [baseSimulacao, setBaseSimulacao] = useState<"periodo" | "acumulado">("periodo");

  if (!calculo.balanco) {
    return <div className="acx acx-state" role="status">{erroFonte || calculo.erro || "Não foi possível calcular o acerto de contas."}</div>;
  }

  const balancoPeriodo = calculo.balanco;
  const balanco = baseSimulacao === "acumulado" && acumulado.balanco ? acumulado.balanco : balancoPeriodo;
  const participantes = balanco.saldos
    .filter((participante) => participante.dominio === "CLIENTES")
    .sort((a, z) => a.nome.localeCompare(z.nome, "pt-BR"));
  const nomes = new Map(participantes.map((participante) => [participante.id, participante.nome]));
  const meses = [...new Set(mesesSelecionados)].sort();
  const tituloPeriodo = meses.length === 1 ? "Acerto do mês" : "Acerto dos meses selecionados";
  const rotuloPeriodo = meses.map(competenciaAviso).join(", ");
  const dataFim = calculo.fim ? dataBr(calculo.fim) : "";
  const rotuloAcumulado = "Acumulado até " + dataFim;
  const usaAcumulado = baseSimulacao === "acumulado" && Boolean(acumulado.balanco);
  const baseLabel = usaAcumulado ? rotuloAcumulado : rotuloPeriodo;
  const pesosIguais = participantes.map((item, index) => ({
    id: item.id,
    valor: percentual(Math.floor(10000 / participantes.length) + (index < 10000 % participantes.length ? 1 : 0)),
  }));
  const pesoAtual = (id: string) => pesosSimulados[id] ?? pesosIguais.find(p => p.id === id)?.valor ?? "";
  const pesos = participantes.map(item => ({ id: item.id, peso: parsePeso(pesoAtual(item.id)) }));
  const somaPesos = pesos.reduce((soma, item) => soma + item.peso, 0);
  const valorCentavos = parseValor(valorSimulado);
  const rateioValido = pesos.every((item) => Number.isFinite(item.peso) && item.peso >= 0) && somaPesos === 10000;
  const simulacao: { dados: Simulacao | null; erro: string | null } = (() => {
    if (!valorCentavos || participantes.length < 2 || !rateioValido) return { dados: null, erro: null };
    try {
      return { dados: simularProximaDespesa(balanco, valorCentavos, pesos), erro: null };
    } catch (error) {
      return { dados: null, erro: error instanceof Error ? error.message : "Não foi possível simular esta despesa." };
    }
  })();
  const melhor = simulacao.dados?.cenarios[0];
  const avisos = new Map((acumulado.balanco?.avisosDetalhados ?? []).map(aviso => [aviso.mensagem, aviso]));
  for (const aviso of balancoPeriodo.avisosDetalhados) if (!avisos.has(aviso.mensagem)) avisos.set(aviso.mensagem, aviso);

  return (
    <section className="acx" aria-label="Acerto entre cotistas">
      <div className="acx-grid">
        <Card className="acx-panel" size="compact" aria-label="Transferências atuais">
          <CardHeader className="acx-card-header">
            <CardTitle as="h2">Quem deve a quem</CardTitle>
            <CardDescription>Valores entre cotistas, conforme os pagamentos registrados. Acertos feitos fora do sistema precisam ser conferidos.</CardDescription>
          </CardHeader>
          <CardContent className="acx-card-content">
            <section className="acx-period-block" aria-label={tituloPeriodo}>
              <h3>{tituloPeriodo}</h3><p className="acx-hint">{rotuloPeriodo} · pagamentos considerados até {dataFim}</p>
              {balancoPeriodo.avisos.length > 0 && <p className="acx-preliminary">Valores provisórios — confira as pendências abaixo antes de pagar.</p>}
              <Transferencias itens={balancoPeriodo.compensacoes} nomes={nomes} />
              <div className="acx-details">
                <h4>Quanto cada cotista gastou e pagou</h4>
                <p>A diferença compara a parte de cada um com o que pagou do próprio bolso. Não é, por si só, uma dívida com outro cotista.</p>
                <ResumoIndividual saldos={balancoPeriodo.saldos} />
              </div>
            </section>
            <section className="acx-period-block acx-accumulated" aria-label="Acerto acumulado">
              <h3>Acerto acumulado</h3><p className="acx-hint">Todos os meses registrados até {dataFim}, inclusive os anteriores ao período selecionado.</p>
              {acumulado.balanco ? <>
                {acumulado.balanco.avisos.length > 0 && <p className="acx-preliminary">Valores provisórios — confira as pendências abaixo antes de pagar.</p>}
                <Transferencias itens={acumulado.balanco.compensacoes} nomes={nomes} />
                <div className="acx-details"><h4>Quanto cada cotista gastou e pagou no acumulado</h4><ResumoIndividual saldos={acumulado.balanco.saldos} /></div>
              </> : <p className="acx-hint" role="status">{acumulado.erro}</p>}
            </section>
          </CardContent>
        </Card>
        <Card className="acx-panel acx-sim" size="compact" aria-label="Simulador de próxima despesa">
          <CardHeader className="acx-card-header">
            <CardTitle as="h2"><Calculator size={17} aria-hidden="true" /> Simular próxima despesa</CardTitle>
            <CardDescription>Prévia sem gravar lançamentos ou pagamentos. Veja como fica a conta se cada cotista pagar a despesa inteira.</CardDescription>
          </CardHeader>
          <CardContent className="acx-card-content">
          <fieldset className="acx-base-choice">
            <legend>Qual acerto você quer simular?</legend>
            <label><input type="radio" name="acx-base" checked={!usaAcumulado} onChange={() => setBaseSimulacao("periodo")} /> {tituloPeriodo}</label>
            <label><input type="radio" name="acx-base" checked={usaAcumulado} disabled={!acumulado.balanco} onChange={() => setBaseSimulacao("acumulado")} /> Acerto acumulado</label>
          </fieldset>
          <p className="acx-hint">Base da simulação: {baseLabel}</p>
          {balanco.avisos.length > 0 && <p className="acx-preliminary" role="status">Existem pendências. A simulação continua com os valores disponíveis, mas o resultado pode mudar após a correção.</p>}
          <label className="acx-field">Valor da despesa (R$)<input inputMode="decimal" value={valorSimulado} onChange={e => setValorSimulado(e.target.value)} placeholder="0,00" /></label>
          <div className="acx-rateio-head"><strong>Parte da despesa de cada cotista</strong><button type="button" className="acx-link" disabled={participantes.length < 2} onClick={() => setPesosSimulados({})}>Dividir igualmente</button></div>
          <div className="acx-weights">
            {participantes.map(item => <label key={item.id}><span>{item.nome}{simulacao.dados && <small className="acx-balance-label">{money(simulacao.dados.rateios.find(r => r.id === item.id)?.valorCentavos ?? 0)} da nova despesa</small>}</span><span className="acx-percent-input"><input aria-label={"Percentual de " + item.nome} inputMode="decimal" value={pesoAtual(item.id)} onChange={e => setPesosSimulados(atual => ({ ...atual, [item.id]: e.target.value }))} placeholder="0" /><span aria-hidden="true">%</span></span></label>)}
          </div>
          <div className="acx-rateio-total"><span>Total da divisão</span><b>{Number.isFinite(somaPesos) ? percentual(somaPesos) + "%" : "—"} / 100%</b></div>
          <div className="acx-progress" aria-hidden="true"><i style={{ width: (Number.isFinite(somaPesos) ? Math.max(0, Math.min(100, somaPesos / 100)) : 0) + "%" }} /></div>
          {participantes.length < 2 ? <p className="acx-hint">A simulação precisa de pelo menos dois cotistas.</p> :
            valorSimulado && !valorCentavos ? <p className="acx-hint" role="status">Informe um valor positivo, por exemplo 1500,50.</p> :
            !rateioValido ? <p className="acx-hint" role="status">A soma das partes deve ser 100%.</p> :
            !valorCentavos ? <p className="acx-hint">Informe o valor para ver o balanço final de cada possibilidade.</p> : null}
          {simulacao.erro && <p className="acx-hint" role="status">{simulacao.erro}</p>}
          {simulacao.dados && melhor && (
            <div className="acx-result" aria-live="polite">
              <h3>Balanço Final</h3>
              <p className="acx-hint">Resultado para {baseLabel}, incluindo a nova despesa de {money(valorCentavos)}. Nenhuma transferência será realizada automaticamente.</p>
              <div className="acx-recommend"><small>Quem pode pagar para facilitar o acerto</small><strong>{simulacao.dados.cenarios.filter(c => c.totalAcertoCentavos === melhor.totalAcertoCentavos).map(c => c.nome).join(" ou ")}</strong><span>Essa opção deixa menos dinheiro a acertar entre os cotistas.</span></div>
              {simulacao.dados.cenarios.map(cenario => (
                <section className="acx-scenario" key={cenario.pagadorId}>
                  <h4>Se {cenario.nome} pagar a despesa inteira</h4>
                  <p className="acx-hint">Pagamento simulado: {money(valorCentavos)}</p>
                  <Transferencias itens={cenario.compensacoes} nomes={nomes} />
                  <ResumoIndividual saldos={cenario.saldos} />
                </section>
              ))}
            </div>
          )}
          </CardContent>
        </Card>
      </div>
      {avisos.size > 0 && <section className="acx-warnings" aria-label="Pendências para conferir">
        <h3 className="acx-warning-heading"><AlertTriangle size={16} aria-hidden="true" /> Pendências para conferir ({avisos.size})</h3>
        <p className="acx-hint acx-warning-intro">Os valores acima são provisórios. Confira os registros abaixo antes de fazer pagamentos entre cotistas.</p>
        <ul className="acx-warning-list">{[...avisos.values()].map(aviso => (
          <li key={aviso.mensagem} className="acx-warning-item">
            <h4>{aviso.mensagem}</h4>
            {aviso.despesas.length ? <ul className="acx-warning-expenses">{aviso.despesas.map(despesa => (
              <li key={despesa.chave}>
                <strong>{despesa.descricao || "Despesa sem descrição"}</strong>
                <span>{despesa.categoria || "Sem categoria"} · {competenciaAviso(despesa.competencia)}</span>
                <span>Partes da despesa: {money(despesa.rateios.reduce((soma, r) => soma + r.valorCentavos, 0))} · Pagamento registrado: {money(despesa.rateios.reduce((soma, r) => soma + r.pagoRegistradoCentavos, 0))}</span>
                <ul>{despesa.rateios.map(rateio => <li key={rateio.id}><strong>{rateio.participante}</strong> · parte de {money(rateio.valorCentavos)}<span className="acx-warning-payment">Valor pago registrado: {money(rateio.pagoRegistradoCentavos)}{rateio.pagamentos.length > 0 && <> · {rateio.pagamentos.map(p => p.pagador + ": " + money(p.valorCentavos)).join(" · ")}</>}</span></li>)}</ul>
              </li>
            ))}</ul> : <p className="acx-warning-unlinked">Confira os lançamentos e a divisão de despesas do período.</p>}
          </li>
        ))}</ul>
      </section>}
    </section>
  );
}
