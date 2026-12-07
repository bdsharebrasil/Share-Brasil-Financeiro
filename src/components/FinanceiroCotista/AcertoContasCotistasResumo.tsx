import { useMemo, useState } from "react";
import { ArrowRight, Calculator, ChevronDown, CircleCheck, AlertTriangle } from "lucide-react";
import { money } from "@/lib/balanco-aeronave";
import { simularProximaDespesa } from "@/lib/balanco-cotistas";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/motion-card";
import {
  calcularAcertoContasCotistas,
  type FontesAcertoCotistas,
  type ResultadoAcertoCotistas,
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
const competenciaAviso = (valor: string) => {
  const [ano, mes] = valor.split("-");
  return /^\d{4}-\d{2}/.test(valor) ? `${mes}/${ano}` : `Competência inválida (${valor || "sem data"})`;
};

function Transferencias({ itens, nomes }: { itens: Transferencia[]; nomes: Map<string, string> }) {
  return (
    <ul className="acx-transfers">
      {itens.map((item) => (
        <li key={item.deId + ":" + item.paraId}>
          <div><small>Quem paga</small><strong>{nomes.get(item.deId) ?? item.deId}</strong></div>
          <ArrowRight size={17} aria-hidden="true" />
          <div><small>Quem recebe</small><strong>{nomes.get(item.paraId) ?? item.paraId}</strong></div>
          <b>{money(item.valorCentavos)}</b>
        </li>
      ))}
    </ul>
  );
}

export function AcertoContasCotistasResumo({ fontes, erroFonte, mesesSelecionados, resultado }: Props) {
  const calculo = useMemo(
    () => resultado ?? calcularAcertoContasCotistas(fontes, mesesSelecionados),
    [fontes, mesesSelecionados, resultado],
  );
  const [valorSimulado, setValorSimulado] = useState("");
  const [pesosSimulados, setPesosSimulados] = useState<Record<string, string>>({});
  const [cenarioSelecionado, setCenarioSelecionado] = useState<string | null>(null);

  if (!calculo.balanco) {
    return <div className="acx acx-state" role="status">{erroFonte || calculo.erro || "Não foi possível calcular o acerto de contas."}</div>;
  }

  const balanco = calculo.balanco;
  const participantes = balanco.saldos
    .filter((participante) => participante.dominio === "CLIENTES")
    .sort((a, z) => a.nome.localeCompare(z.nome, "pt-BR"));
  const nomes = new Map(participantes.map((participante) => [participante.id, participante.nome]));
  const compensacoes = [...balanco.compensacoes].sort((a, z) => z.valorCentavos - a.valorCentavos);
  const totalAcerto = compensacoes.reduce((soma, item) => soma + item.valorCentavos, 0);
  const dataInicio = balanco.inicio.split("-").reverse().join("/");
  const dataFim = calculo.fim?.split("-").reverse().join("/") ?? "";
  const pesos = participantes.map((item) => ({ id: item.id, peso: parsePeso(pesosSimulados[item.id] ?? "") }));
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
  const cenario = simulacao.dados?.cenarios.find((item) => item.pagadorId === cenarioSelecionado) ?? melhor;
  const igualarRateio = () => {
    const base = Math.floor(10000 / participantes.length);
    const resto = 10000 - base * participantes.length;
    setPesosSimulados(Object.fromEntries(participantes.map((item, index) => [item.id, percentual(base + (index < resto ? 1 : 0))])));
    setCenarioSelecionado(null);
  };
  const totalDevido = participantes.reduce((soma, item) => soma + item.devidoCentavos, 0);
  const totalPago = participantes.reduce((soma, item) => soma + item.pagoCentavos, 0);

  return (
    <section className="acx" aria-label="Acerto entre cotistas">
      {balanco.avisos.length > 0 && <details className="acx-warnings">
        <summary><span className="acx-warning-heading"><AlertTriangle size={16} aria-hidden="true" /><span>Pendências de conciliação · {balanco.avisos.length} {balanco.avisos.length === 1 ? "aviso" : "avisos"}</span></span><span className="acx-warning-toggle">Ver detalhes <ChevronDown size={15} aria-hidden="true" /></span></summary>
        <ul className="acx-warning-list">{balanco.avisosDetalhados.map((aviso) => (
          <li key={aviso.mensagem}>
            <details className="acx-warning-item">
              <summary><span>{aviso.mensagem}</span><ChevronDown size={15} aria-hidden="true" /></summary>
              {aviso.despesas.length ? (
                <ul className="acx-warning-expenses">
                  {aviso.despesas.map((despesa) => (
                    <li key={despesa.chave}>
                      <strong>{despesa.descricao || "Despesa sem descrição"}</strong>
                      <span>{despesa.categoria || "Sem categoria"} · {competenciaAviso(despesa.competencia)}</span>
                      <span>Rateios listados: {money(despesa.rateios.reduce((soma, r) => soma + r.valorCentavos, 0))}{despesa.rateios.every(r => r.historicoCentavos !== null) && <> · Baixas confirmadas até o corte: {money(despesa.rateios.reduce((soma, r) => soma + (r.historicoCentavos ?? 0), 0))}</>}</span>
                      <ul>
                        {despesa.rateios.map((rateio) => (
                          <li key={rateio.id}><strong>{rateio.participante}</strong> · rateio de {money(rateio.valorCentavos)}{rateio.historicoCentavos !== null && <span className="acx-warning-payment">Baixas até o corte: {money(rateio.historicoCentavos)}{rateio.pagamentos.length > 0 && <> · {rateio.pagamentos.map(p => `${p.pagador}: ${money(p.valorCentavos)}`).join(" · ")}</>}<br />Valor pago registrado (atual): {money(rateio.pagoRegistradoCentavos)}</span>}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="acx-warning-unlinked">O aviso não pôde ser associado a um rateio específico. Confira os lançamentos e rateios do período.</p>
              )}
            </details>
          </li>
        ))}</ul>
      </details>}
      <div className="acx-grid">
        <Card className="acx-panel" size="compact" aria-label="Transferências atuais">
          <CardHeader className="acx-card-header">
            <CardTitle as="h2">Quem deve a quem</CardTitle>
            <CardDescription>{dataInicio} a {dataFim} · meses selecionados</CardDescription>
            <CardAction><span className="acx-count">{compensacoes.length} {compensacoes.length === 1 ? "transferência" : "transferências"}</span></CardAction>
          </CardHeader>
          <CardContent className="acx-card-content">
            <div className="acx-total"><span>{balanco.avisos.length ? "Total preliminar de transferências" : "Total de transferências sugeridas"}</span><strong>{money(totalAcerto)}</strong></div>
            {balanco.avisos.length > 0 && <p className="acx-hint">Não use este valor para efetuar transferências antes de conciliar as pendências.</p>}
            {compensacoes.length ? <Transferencias itens={compensacoes} nomes={nomes} /> : (
              <div className="acx-empty"><CircleCheck size={20} aria-hidden="true" /><div><strong>Nenhuma transferência identificada</strong><p>Não há cobertura pessoal de outro cotista a compensar nesta apuração. Isso não confirma a quitação de todas as despesas.</p></div></div>
            )}
            <details className="acx-details">
              <summary>Composição dos saldos <ChevronDown size={15} aria-hidden="true" /></summary>
              <p>Diferença entre pagamentos pessoais e custo atribuído. Não equivale necessariamente a uma dívida entre cotistas.</p>
              <div className="acx-summary-line"><span>Custo atribuído <b>{money(totalDevido)}</b></span><span>Pagamento pessoal <b>{money(totalPago)}</b></span></div>
              <div className="acx-table-scroll">
                <table className="acx-table"><thead><tr><th>Cotista</th><th>Custo</th><th>Pagou</th><th>Diferença</th></tr></thead>
                <tbody>{participantes.map((item) => <tr key={item.id}><th scope="row">{item.nome}</th><td>{money(item.devidoCentavos)}</td><td>{money(item.pagoCentavos)}</td><td>{money(item.saldoCentavos)}</td></tr>)}</tbody></table>
              </div>
              {!participantes.length && <p>Nenhum cotista cliente incluído na apuração.</p>}
            </details>
          </CardContent>
        </Card>
        <Card className="acx-panel acx-sim" size="compact" aria-label="Simulador de próxima despesa">
          <CardHeader className="acx-card-header">
            <CardTitle as="h2"><Calculator size={17} aria-hidden="true" /> Simular próxima despesa</CardTitle>
            <CardDescription>Prévia sem gravar lançamentos ou pagamentos.</CardDescription>
          </CardHeader>
          <CardContent className="acx-card-content">
          <label className="acx-field">Valor da despesa (R$)<input inputMode="decimal" value={valorSimulado} onChange={(e) => { setValorSimulado(e.target.value); setCenarioSelecionado(null); }} placeholder="0,00" /></label>
          <div className="acx-rateio-head"><strong>Rateio previsto</strong><button type="button" className="acx-link" disabled={participantes.length < 2} onClick={igualarRateio}>Dividir igualmente</button></div>
          <div className="acx-weights">
            {participantes.map((item) => <label key={item.id}><span>{item.nome}</span><span className="acx-percent-input"><input aria-label={"Percentual de " + item.nome} inputMode="decimal" value={pesosSimulados[item.id] ?? ""} onChange={(e) => { setPesosSimulados((atual) => ({ ...atual, [item.id]: e.target.value })); setCenarioSelecionado(null); }} placeholder="0" /><span aria-hidden="true">%</span></span></label>)}
          </div>
          <div className="acx-rateio-total"><span>Total do rateio</span><b>{Number.isFinite(somaPesos) ? percentual(somaPesos) + "%" : "—"} / 100%</b></div>
          <div className="acx-progress" aria-hidden="true"><i style={{ width: (Number.isFinite(somaPesos) ? Math.max(0, Math.min(100, somaPesos / 100)) : 0) + "%" }} /></div>
          {participantes.length < 2 ? <p className="acx-hint">A simulação precisa de pelo menos dois cotistas.</p> :
            balanco.avisos.length ? <p className="acx-hint" role="status">Concilie os avisos antes de simular.</p> :
            valorSimulado && !valorCentavos ? <p className="acx-hint" role="status">Informe um valor positivo, por exemplo 1500,50.</p> :
            !rateioValido ? <p className="acx-hint" role="status">Informe o rateio real da próxima despesa, somando 100%.</p> :
            !valorCentavos ? <p className="acx-hint">Informe o valor para comparar os pagadores.</p> : null}
          {simulacao.erro && <p className="acx-hint" role="status">{simulacao.erro}</p>}
          {simulacao.dados && melhor && cenario && (
            <div className="acx-result" aria-live="polite">
              <div className="acx-recommend"><small>Menor acerto projetado</small><strong>{melhor.nome}</strong><span>Se pagar integralmente: {money(melhor.totalAcertoCentavos)} em transferências.</span></div>
              <label className="acx-field">Comparar se outro cotista pagar
                <select value={cenario.pagadorId} onChange={(e) => setCenarioSelecionado(e.target.value)}>
                  {simulacao.dados.cenarios.map((item) => <option key={item.pagadorId} value={item.pagadorId}>{item.nome}</option>)}
                </select>
              </label>
              <div className="acx-projected"><div><small>Acerto projetado</small><strong>{money(cenario.totalAcertoCentavos)}</strong></div><div><small>{cenario.reducaoCentavos >= 0 ? "Redução" : "Aumento"}</small><strong>{money(Math.abs(cenario.reducaoCentavos))}</strong></div></div>
              <details className="acx-details"><summary>Transferências após a despesa <ChevronDown size={15} aria-hidden="true" /></summary>
                {cenario.compensacoes.length ? <Transferencias itens={cenario.compensacoes} nomes={nomes} /> : <p>Nenhuma transferência entre cotistas neste cenário.</p>}
              </details>
            </div>
          )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
