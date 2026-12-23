import { useMemo, useState } from "react";
import { ArrowUpDown, AlertTriangle } from "lucide-react";
import { money } from "@/lib/balanco-aeronave";
import { simularProximaDespesa } from "@/lib/balanco-cotistas";
import {
  calcularAcertoContasCotistas,
  calcularAcertoAcumuladoCotistas,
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

export function AcertoContasCotistasResumo({ fontes, erroFonte, mesesSelecionados, resultado }: Props) {
  const calculo = useMemo(
    () => resultado ?? calcularAcertoContasCotistas(fontes, mesesSelecionados),
    [fontes, mesesSelecionados, resultado],
  );
  const acumulado = useMemo(() => calcularAcertoAcumuladoCotistas(fontes, calculo.fim), [fontes, calculo.fim]);
  const [valorSimulado, setValorSimulado] = useState("12000");
  const [categoriaSimulada, setCategoriaSimulada] = useState("Combustível");
  const [pesosSimulados, setPesosSimulados] = useState<Record<string, string>>({});
  const [par, setPar] = useState<[string, string] | null>(null);
  const [pagador, setPagador] = useState("");
  const [cotistaIntegral, setCotistaIntegral] = useState("");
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
  const matrizAcerto = participantes.map((devedor) => ({
    devedor,
    valores: participantes.map((credor) => {
      if (devedor.id === credor.id) return 0;
      return balanco.compensacoes
        .filter((item) => item.deId === devedor.id && item.paraId === credor.id)
        .reduce((total, item) => total + item.valorCentavos, 0);
    }),
  }));
  const meses = [...new Set(mesesSelecionados)].sort();
  const rotuloPeriodo = meses.map(competenciaAviso).join(", ");
  const dataFim = calculo.fim ? dataBr(calculo.fim) : "";
  const usaAcumulado = baseSimulacao === "acumulado" && Boolean(acumulado.balanco);
  const pesosIguais = participantes.map((item, index) => ({
    id: item.id,
    valor: percentual(Math.floor(10000 / participantes.length) + (index < 10000 % participantes.length ? 1 : 0)),
  }));
  const pesoAtual = (id: string) => cotistaIntegral
    ? (id === cotistaIntegral ? "100" : "0")
    : pesosSimulados[id] ?? pesosIguais.find(p => p.id === id)?.valor ?? "";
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

  const transferencias = [...balanco.compensacoes].sort((a, z) => z.valorCentavos - a.valorCentavos);
  const maior = transferencias[0];
  const escolhido = par && par.every((id) => nomes.has(id)) ? par : null;
  const [de, para] = escolhido ?? [maior?.deId ?? participantes[0]?.id ?? "", maior?.paraId ?? participantes[1]?.id ?? ""];
  const entre = (a: string, z: string) => balanco.compensacoes.find((c) => c.deId === a && c.paraId === z)?.valorCentavos ?? 0;
  const direto = entre(de, para);
  const inverso = entre(para, de);
  const escolher = (lado: 0 | 1, id: string) => {
    const novo: [string, string] = [de, para];
    if (novo[1 - lado] === id) novo[1 - lado] = novo[lado];
    novo[lado] = id;
    setPar(novo);
  };
  const cenario = simulacao.dados?.cenarios.find((c) => c.pagadorId === pagador) ?? melhor;
  const slot = (lado: 0 | 1, rotulo: string, id: string) => (
    <label className="acx-slot">
      <span>{rotulo}</span>
      <select value={id} onChange={(e) => escolher(lado, e.target.value)}>
        {participantes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
    </label>
  );
  return (
    <section className="acx" aria-label="Acerto entre cotistas">
      <div className="acx-toolbar">
        <div className="acx-seg" role="group" aria-label="Base do acerto">
          <button type="button" aria-pressed={!usaAcumulado} onClick={() => setBaseSimulacao("periodo")}>{meses.length === 1 ? "Acerto do mês" : "Acerto dos meses"}: {rotuloPeriodo}</button>
          <button type="button" aria-pressed={usaAcumulado} disabled={!acumulado.balanco} onClick={() => setBaseSimulacao("acumulado")}>Acerto acumulado até {dataFim}</button>
        </div>
        {balanco.avisos.length > 0 && <span className="acx-badge">Valores provisórios</span>}
      </div>

      <div className="acx-people">
        {balanco.saldos.filter((p) => p.dominio === "CLIENTES").map((p) => (
          <article className="acx-card" key={p.id}>
            <h3>{p.nome}</h3>
            <dl>
              <div><dt>Rateio lançado</dt><dd>{money(p.devidoCentavos)}</dd></div>
              <div><dt>Valor pago</dt><dd>{money(p.pagoCentavos)}</dd></div>
              <div data-sinal={Math.sign(p.saldoCentavos)}>
                <dt>Total</dt>
                <dd>{money(Math.abs(p.saldoCentavos))} {p.saldoCentavos < 0 ? "devendo" : p.saldoCentavos > 0 ? "pagou a mais" : "sem diferença"}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <div className="acx-grid">
        <article className="acx-card acx-card-devedores">
          <h2>Quem deve a quem</h2>
          {participantes.length < 2 ? <p className="acx-hint">São necessários dois cotistas.</p> : <>
            <p className="acx-hint">Matriz do acerto: linhas são quem paga e colunas são quem recebe.</p>
            <div className="acx-matrix-wrap" role="region" aria-label="Matriz de acerto entre cotistas" tabIndex={0}>
              <table className="acx-matrix">
                <thead>
                  <tr>
                    <th scope="col">Paga ↓ / Recebe →</th>
                    {participantes.map((participante) => <th scope="col" key={participante.id}>{participante.nome}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {matrizAcerto.map(({ devedor, valores }) => (
                    <tr key={devedor.id}>
                      <th scope="row">{devedor.nome}</th>
                      {valores.map((valor, index) => (
                        <td key={participantes[index].id} data-destaque={valor > 0 ? "sim" : undefined}>
                          {valor > 0 ? money(valor) : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="acx-swap">
              {slot(0, "Quem paga", de)}
              <button type="button" className="acx-flip" aria-label="Inverter cotistas" onClick={() => setPar([para, de])}><ArrowUpDown size={16} /></button>
              {slot(1, "Quem recebe", para)}
            </div>
            <output className="acx-total">{money(direto)}</output>
            {!direto && inverso > 0 && <button type="button" className="acx-link" onClick={() => setPar([para, de])}>{nomes.get(para)} é quem paga {money(inverso)}. Inverter</button>}
          </>}
          <ul className="acx-list">
            {transferencias.map((item) => (
              <li key={item.deId + item.paraId}>
                <button type="button" aria-pressed={item.deId === de && item.paraId === para} onClick={() => setPar([item.deId, item.paraId])}>
                  <span>{nomes.get(item.deId)} → {nomes.get(item.paraId)}</span><b>{money(item.valorCentavos)}</b>
                </button>
              </li>
            ))}
            {!transferencias.length && <li className="acx-hint">Nenhuma transferência identificada</li>}
          </ul>
        </article>

        <article className="acx-card acx-card-simulador">
          <div className="acx-simulador-head">
            <h2>Simular próxima despesa</h2>
            <p className="acx-hint">Descubra para quem direcionar o pagamento para equilibrar quem deve mais. Prévia sem gravar lançamentos ou pagamentos.</p>
          </div>
          {melhor && (
            <div className="acx-recomendacao">
              <strong>DIRECIONAMENTO RECOMENDADO</strong>
              <div><b>{melhor.nome}</b><span>Saldo: {money(Math.abs(melhor.saldos.find((item) => item.id === melhor.pagadorId)?.saldoCentavos ?? 0))}</span></div>
              <p>É quem gera o menor acerto projetado no fechamento atual. A prévia não grava lançamento nem pagamento.</p>
            </div>
          )}
          <div className="acx-simulador-fields">
            <label className="acx-field">Valor da próxima despesa (R$)<input inputMode="decimal" value={valorSimulado} onChange={(e) => setValorSimulado(e.target.value)} placeholder="0,00" /></label>
            <label className="acx-field">Categoria<select value={categoriaSimulada} onChange={(e) => setCategoriaSimulada(e.target.value)}><option>Combustível</option><option>Manutenção / OAS</option><option>Hangaragem</option><option>Tripulação / Diárias</option><option>Tarifas INFRAERO / DECEA</option><option>Seguro</option></select></label>
            <label className="acx-field">Regra de rateio<select value={cotistaIntegral ? "individual" : "pesos"} onChange={(e) => { if (e.target.value === "individual") setCotistaIntegral(participantes[0]?.id ?? ""); else setCotistaIntegral(""); }}><option value="pesos">Participação personalizada</option><option value="individual">100% para um cotista</option></select></label>
            <label className="acx-field">Quem paga (simular)<select value={pagador || melhor?.pagadorId || ""} onChange={(e) => setPagador(e.target.value)}>{melhor && <option value={melhor.pagadorId}>Recomendado ({melhor.nome})</option>}{participantes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          </div>
          <label className="acx-field">Atribuir 100% para um cotista específico (opcional)<select value={cotistaIntegral} onChange={(e) => setCotistaIntegral(e.target.value)}><option value="">Usar regra de rateio acima ({categoriaSimulada})</option>{participantes.map((p) => <option key={p.id} value={p.id}>Somente {p.nome} (100%)</option>)}</select></label>
          <div className="acx-row"><span>Divisão: <b>{Number.isFinite(somaPesos) ? percentual(somaPesos) : "—"}%</b></span><button type="button" className="acx-link" onClick={() => { setPesosSimulados({}); setCotistaIntegral(""); }}>Dividir igualmente</button></div>
          {participantes.map((p) => (
            <label key={p.id} className="acx-weight"><span>{p.nome}</span><input aria-label={"Percentual de " + p.nome} inputMode="decimal" value={pesoAtual(p.id)} onChange={(e) => setPesosSimulados((v) => ({ ...v, [p.id]: e.target.value }))} /></label>
          ))}
          {!rateioValido && <p className="acx-hint" role="status">A divisão precisa somar 100%.</p>}
          {valorSimulado && !valorCentavos && <p className="acx-hint" role="status">Use o formato 1500,50.</p>}
          {simulacao.erro && <p className="acx-hint" role="alert">{simulacao.erro}</p>}
          {simulacao.dados && cenario && (
            <div className="acx-result" aria-live="polite">
              <h3>Balanço Final</h3>
              <div className="acx-chips" role="group" aria-label="Quem paga a despesa">
                {simulacao.dados.cenarios.map((c) => (
                  <button key={c.pagadorId} type="button" aria-pressed={c.pagadorId === cenario.pagadorId} onClick={() => setPagador(c.pagadorId)}>
                    {c.nome}{c.totalAcertoCentavos === melhor?.totalAcertoCentavos ? " ★" : ""}
                  </button>
                ))}
              </div>
              <ul className="acx-list">
                {cenario.compensacoes.map((c) => <li key={c.deId + c.paraId} className="acx-row"><span>{nomes.get(c.deId)} → {nomes.get(c.paraId)}</span><b>{money(c.valorCentavos)}</b></li>)}
                {!cenario.compensacoes.length && <li className="acx-hint">Ninguém fica devendo.</li>}
              </ul>
              <dl>{cenario.saldos.map((p) => <div key={p.id}><dt>{p.nome}</dt><dd>{money(Math.abs(p.saldoCentavos))} {p.saldoCentavos > 0 ? "a mais" : p.saldoCentavos < 0 ? "a menos" : ""}</dd></div>)}</dl>
            </div>
          )}
        </article>
      </div>

      {avisos.size > 0 && (
        <section className="acx-card acx-warnings">
          <h3><AlertTriangle size={16} aria-hidden="true" /> Pendências ({avisos.size})</h3>
          {[...avisos.values()].map((aviso) => (
            <div key={aviso.mensagem}>
              <h4>{aviso.mensagem}</h4>
              <ul>{aviso.despesas.map((despesa) => (
                <li key={despesa.chave}>
                  <b>{despesa.descricao || "Despesa sem descrição"}</b> ({despesa.categoria || "Sem categoria"}, {competenciaAviso(despesa.competencia)})
                  <ul>{despesa.rateios.map((rateio) => <li key={rateio.id}>{rateio.participante}: parte de {money(rateio.valorCentavos)}, pago {money(rateio.pagoRegistradoCentavos)}{rateio.pagamentos.map((g) => `; ${g.pagador} ${money(g.valorCentavos)}`).join("")}</li>)}</ul>
                </li>
              ))}</ul>
            </div>
          ))}
        </section>
      )}
    </section>
  );
}
