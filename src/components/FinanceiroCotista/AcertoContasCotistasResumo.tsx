import { useMemo, useState } from "react";
import { ArrowRight, Scale } from "lucide-react";
import { money } from "@/lib/balanco-aeronave";
import { simularProximaDespesa } from "@/lib/balanco-cotistas";
import {
  calcularAcertoContasCotistas,
  type FontesAcertoCotistas,
  type ResultadoAcertoCotistas,
} from "@/lib/acerto-contas-cotistas";

type Props = {
  fontes: FontesAcertoCotistas;
  erroFonte?: string | null;
  mesesSelecionados: string[];
  resultado?: ResultadoAcertoCotistas;
};

type Simulacao = ReturnType<typeof simularProximaDespesa>;

const parseValor = (valor: string) => /^\d+(,\d{1,2})?$/.test(valor.trim())
  ? Math.round(Number(valor.replace(",", ".")) * 100)
  : 0;

export function AcertoContasCotistasResumo({ fontes, erroFonte, mesesSelecionados, resultado }: Props) {
  const calculo = useMemo(
    () => resultado ?? calcularAcertoContasCotistas(fontes, mesesSelecionados),
    [fontes, mesesSelecionados, resultado],
  );
  const [valorSimulado, setValorSimulado] = useState("1000,00");
  const [pesosSimulados, setPesosSimulados] = useState<Record<string, string>>({});
  const [cenarioSelecionado, setCenarioSelecionado] = useState<string | null>(null);

  if (!calculo.balanco) {
    return <><style>{CSS}</style><div className="acc-state" role="status">{erroFonte || calculo.erro || "Não foi possível calcular o acerto de contas."}</div></>;
  }

  const participantes = calculo.balanco.saldos
    .filter((participante) => participante.dominio === "CLIENTES")
    .sort((a, z) => z.devidoCentavos - a.devidoCentavos || a.nome.localeCompare(z.nome, "pt-BR"));
  const nomes = new Map(participantes.map((participante) => [participante.id, participante.nome]));
  const compensacoes = calculo.balanco.compensacoes
    .map((compensacao) => ({
      ...compensacao,
      devedor: nomes.get(compensacao.deId) ?? compensacao.deId,
      credor: nomes.get(compensacao.paraId) ?? compensacao.paraId,
    }))
    .sort((a, z) => z.valorCentavos - a.valorCentavos);
  const totalDevido = participantes.reduce((total, participante) => total + participante.devidoCentavos, 0);
  const totalPago = participantes.reduce((total, participante) => total + participante.pagoCentavos, 0);
  const totalAReceber = participantes.reduce((total, participante) => total + Math.max(0, participante.saldoCentavos), 0);
  const totalAPagar = participantes.reduce((total, participante) => total + Math.max(0, -participante.saldoCentavos), 0);
  const maiorDevedor = [...participantes]
    .filter((participante) => participante.saldoCentavos < 0)
    .sort((a, z) => a.saldoCentavos - z.saldoCentavos || a.nome.localeCompare(z.nome, "pt-BR"))[0];
  const dataInicio = calculo.balanco.inicio.split("-").reverse().join("/");
  const dataFim = calculo.fim?.split("-").reverse().join("/") ?? "";
  const simulacao: { dados: Simulacao | null; erro: string | null } = (() => {
    const valorCentavos = parseValor(valorSimulado);
    if (!valorCentavos || participantes.length < 2) return { dados: null, erro: null };
    const pesos = participantes.map((participante) => ({
      id: participante.id,
      peso: Number((pesosSimulados[participante.id] ?? "").replace(",", ".")),
    }));
    const soma = pesos.reduce((total, item) => total + item.peso, 0);
    if (pesos.some((item) => !Number.isFinite(item.peso) || item.peso < 0) || Math.abs(soma - 100) > 0.000001) {
      return { dados: null, erro: "Informe o rateio real, com percentuais somando 100%." };
    }
    try {
      return { dados: simularProximaDespesa(calculo.balanco, valorCentavos, pesos), erro: null };
    } catch (error) {
      return { dados: null, erro: error instanceof Error ? error.message : "Não foi possível simular esta despesa." };
    }
  })();
  const cenario = simulacao.dados?.cenarios.find((item) => item.pagadorId === cenarioSelecionado)
    ?? simulacao.dados?.cenarios[0];

  return (
    <section className="acc">
      <style>{CSS}</style>
      <header className="acc-header">
        <div>
          <div className="acc-eyebrow"><Scale size={14} /> ACERTO ENTRE COTISTAS</div>
          <p>Período considerado: {dataInicio} a {dataFim}; inclui os meses acumulados selecionados.</p>
        </div>
        <span className="acc-badge">{compensacoes.length} {compensacoes.length === 1 ? "transferência sugerida" : "transferências sugeridas"}</span>
      </header>

      <div className="acc-metrics">
        <article><span>Total que deveria ser pago</span><strong>{money(totalDevido)}</strong></article>
        <article><span>Total pago pelos cotistas</span><strong>{money(totalPago)}</strong></article>
        <article><span>Total a pagar no acerto</span><strong className={totalAPagar ? "acc-debt" : "acc-credit"}>{money(totalAPagar)}</strong></article>
        <article><span>Total a receber no acerto</span><strong className={totalAReceber ? "acc-credit" : "acc-debt"}>{money(totalAReceber)}</strong></article>
      </div>

      <div className="acc-next-expense" role="note">
        <div>
          <small>PARA A PRÓXIMA DESPESA</small>
          <strong>{maiorDevedor ? maiorDevedor.nome : "Ninguém está devendo"}</strong>
        </div>
        <span>{maiorDevedor ? `É quem tem o maior débito acumulado: ${money(Math.abs(maiorDevedor.saldoCentavos))}.` : "O acerto está equilibrado entre os cotistas."}</span>
      </div>

      <section className="acc-simulator" aria-labelledby="acc-simulator-title">
        <div className="acc-simulator-header">
          <small>SIMULADOR · NÃO GRAVA NADA</small>
          <h3 id="acc-simulator-title">Quem deve pagar a próxima despesa?</h3>
          <p>O cálculo usa o período do balanço: {dataInicio} a {dataFim}. Ele é apenas uma prévia e não cria lançamento, rateio ou pagamento.</p>
        </div>
        <div className="acc-simulator-inputs">
          <label>Valor da despesa (R$)<input inputMode="decimal" value={valorSimulado} onChange={(event) => setValorSimulado(event.target.value)} placeholder="1000,00" /></label>
          {participantes.map((participante) => (
            <label key={participante.id}>{participante.nome} · rateio (%)<input inputMode="decimal" value={pesosSimulados[participante.id] ?? ""} onChange={(event) => setPesosSimulados((atual) => ({ ...atual, [participante.id]: event.target.value }))} placeholder="0" /></label>
          ))}
        </div>
        {participantes.length < 2 && <p className="acc-empty">A simulação precisa de pelo menos dois cotistas.</p>}
        {valorSimulado && !parseValor(valorSimulado) && <p className="acc-simulator-error" role="status">Informe um valor positivo, por exemplo 1500,50.</p>}
        {simulacao.erro && <p className="acc-simulator-error" role="status">{simulacao.erro}</p>}
        {simulacao.dados && cenario && (
          <>
            <div className="acc-simulator-best">
              <small>MELHOR OPÇÃO</small>
              <strong>Se {simulacao.dados.cenarios[0].nome} pagar</strong>
              <span>O acerto projetado fica em {money(simulacao.dados.cenarios[0].totalAcertoCentavos)}.</span>
            </div>
            <div className="acc-scenarios" aria-label="Cenários de pagamento da nova despesa">
              {simulacao.dados.cenarios.map((item) => (
                <button type="button" className={cenario.pagadorId === item.pagadorId ? "acc-scenario acc-scenario-selected" : "acc-scenario"} key={item.pagadorId} onClick={() => setCenarioSelecionado(item.pagadorId)}>
                  <span>Se {item.nome} pagar</span>
                  <strong>{money(item.totalAcertoCentavos)}</strong>
                  <small>{item.reducaoCentavos >= 0 ? `reduz ${money(item.reducaoCentavos)}` : `aumenta ${money(Math.abs(item.reducaoCentavos))}`}</small>
                </button>
              ))}
            </div>
            <div className="acc-transfer-section acc-scenario-result">
              <h3>Resultado se {cenario.nome} pagar</h3>
              {cenario.compensacoes.length ? cenario.compensacoes.map((transferencia) => (
                <div className="acc-transfer" key={`${transferencia.deId}:${transferencia.paraId}`}>
                  <div className="acc-party"><small>QUEM PAGA</small><strong>{nomes.get(transferencia.deId) ?? transferencia.deId}</strong></div>
                  <ArrowRight size={16} aria-hidden="true" />
                  <div className="acc-party"><small>QUEM RECEBE</small><strong>{nomes.get(transferencia.paraId) ?? transferencia.paraId}</strong></div>
                  <strong className="acc-amount">{money(transferencia.valorCentavos)}</strong>
                </div>
              )) : <p className="acc-empty">Nenhum acerto entre cotistas neste cenário.</p>}
            </div>
          </>
        )}
      </section>

      <div className="acc-people" aria-label="Resumo por cotista">
        {participantes.map((participante) => (
          <article className="acc-person" key={participante.id}>
            <div className="acc-person-header">
              <strong>{participante.nome}</strong>
              <span className={participante.saldoCentavos > 0 ? "acc-pill acc-credit" : participante.saldoCentavos < 0 ? "acc-pill acc-debt" : "acc-pill"}>{participante.saldoCentavos > 0 ? "Crédito" : participante.saldoCentavos < 0 ? "Débito" : "Equilibrado"}</span>
            </div>
            <dl className="acc-person-values">
              <div><dt>Deveria pagar</dt><dd>{money(participante.devidoCentavos)}</dd></div>
              <div><dt>Pagou</dt><dd>{money(participante.pagoCentavos)}</dd></div>
              <div><dt>{participante.saldoCentavos < 0 ? "Deve pagar" : participante.saldoCentavos > 0 ? "Tem a receber" : "Diferença"}</dt><dd className={participante.saldoCentavos > 0 ? "acc-credit" : participante.saldoCentavos < 0 ? "acc-debt" : ""}>{money(Math.abs(participante.saldoCentavos))}</dd></div>
            </dl>
          </article>
        ))}
        {!participantes.length && <p className="acc-empty">Não há cotistas clientes incluídos na apuração detalhada.</p>}
      </div>

      <div className="acc-transfer-section">
        <h3>Quem paga para quem</h3>
        {compensacoes.length ? <div className="acc-transfers">{compensacoes.map((compensacao) => <article className="acc-transfer" key={`${compensacao.deId}:${compensacao.paraId}`}><div className="acc-party"><small>QUEM PAGA</small><strong>{compensacao.devedor}</strong></div><ArrowRight size={16} aria-hidden="true" /><div className="acc-party"><small>QUEM RECEBE</small><strong>{compensacao.credor}</strong></div><strong className="acc-amount">{money(compensacao.valorCentavos)}</strong></article>)}</div> : <p className="acc-empty">Nenhum pagamento pessoal confirmado foi identificado cobrindo a parcela de outro cotista neste período.</p>}
      </div>

      {calculo.balanco.avisos.length > 0 && <div className="acc-warnings" role="note"><strong>Conferir dados antes de fechar</strong><ul>{calculo.balanco.avisos.map((aviso) => <li key={aviso}>{aviso}</li>)}</ul></div>}
      <details className="fb-more"><summary>Como ler este quadro</summary><p className="acc-footnote"><strong>Deve pagar</strong> significa que o cotista pagou menos do que sua parte. <strong>Tem a receber</strong> significa que pagou despesas de outro cotista. A simulação é apenas informativa e nunca grava uma despesa.</p></details>
    </section>
  );
}

const CSS = `
.acc{--acc-card:var(--fb-card,var(--bcp-card,var(--app-surface)));--acc-fg:var(--fb-text,var(--bcp-fg,var(--app-text)));--acc-muted:var(--fb-muted,var(--bcp-muted,var(--app-muted)));--acc-border:var(--fb-border,var(--bcp-border,var(--app-line)));--acc-soft:var(--fb-soft,var(--bcp-soft,var(--app-soft)));color:var(--acc-fg);font:inherit}.acc-state{border:1px solid var(--fb-border,var(--bcp-border,var(--app-line)));border-left:3px solid var(--app-warning);border-radius:8px;padding:12px;color:var(--fb-muted,var(--bcp-muted,var(--app-muted)));font-size:12px;line-height:1.55}.acc-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}.acc-eyebrow{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:700;letter-spacing:.05em}.acc-header p{margin:5px 0 0;color:var(--acc-muted);font-size:12px;line-height:1.5}.acc-badge,.acc-pill{display:inline-flex;align-items:center;border-radius:999px;background:var(--acc-soft);padding:3px 9px;color:var(--acc-muted);font-size:11px;white-space:nowrap}.acc-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:-8px 0 7px;padding:6px 0}.acc-metrics article,.acc-person{min-width:0;border:1px solid var(--acc-border);border-radius:8px;background:var(--acc-card);padding:12px}.acc-metrics span,.acc-person-values dt{display:block;color:var(--acc-muted);font-size:11px}.acc-metrics strong{display:block;margin-top:5px;font-size:17px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.acc-credit{color:var(--app-success)!important}.acc-debt{color:var(--app-danger)!important}.acc-next-expense{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:8px 0 16px;border:1px solid color-mix(in srgb,var(--app-danger) 35%,var(--acc-border));border-left:4px solid var(--app-danger);border-radius:8px;background:var(--acc-soft);padding:12px 14px}.acc-next-expense small,.acc-simulator-header>small,.acc-simulator-best small{display:block;color:var(--acc-muted);font-size:10px;font-weight:700;letter-spacing:.06em}.acc-next-expense strong{display:block;margin-top:3px;font-size:15px}.acc-next-expense span{color:var(--acc-muted);font-size:11px;text-align:right}.acc-simulator{margin:20px 0;border:1px solid var(--acc-border);border-radius:10px;background:var(--acc-card);padding:14px}.acc-simulator-header h3{margin:4px 0;font-size:15px}.acc-simulator-header p{margin:0;color:var(--acc-muted);font-size:11px;line-height:1.5}.acc-simulator-inputs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px}.acc-simulator-inputs label{display:grid;gap:4px;color:var(--acc-muted);font-size:10px}.acc-simulator-inputs input{width:100%;border:1px solid var(--acc-border);border-radius:6px;background:var(--acc-soft);color:var(--acc-fg);padding:8px;font:inherit}.acc-simulator-error{margin:10px 0 0;border-left:3px solid var(--app-warning);padding:7px 9px;color:var(--acc-muted);font-size:11px}.acc-simulator-best{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;margin-top:13px;border-left:3px solid var(--app-success);background:var(--acc-soft);padding:10px}.acc-simulator-best strong{font-size:13px}.acc-simulator-best span{color:var(--acc-muted);font-size:11px}.acc-scenarios{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px}.acc-scenario{display:grid;gap:4px;text-align:left;border:1px solid var(--acc-border);border-radius:7px;background:var(--acc-soft);color:var(--acc-fg);padding:10px;cursor:pointer}.acc-scenario-selected{border-color:var(--app-success);box-shadow:0 0 0 1px var(--app-success)}.acc-scenario span{font-size:11px}.acc-scenario strong{font-size:14px}.acc-scenario small{color:var(--acc-muted);font-size:10px}.acc-people{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px;margin:-4px 0;padding:0}.acc-person-header{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.acc-person-header>strong{font-size:13px;overflow-wrap:anywhere}.acc-person-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 0}.acc-person-values dd{margin:3px 0 0;font-size:12px;font-weight:650;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.acc-transfer-section{margin-top:18px}.acc-transfer-section h3{margin:0 0 9px;font-size:14px}.acc-transfers{display:grid;gap:8px}.acc-transfer{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto;align-items:center;gap:10px;border:1px solid var(--acc-border);border-radius:8px;background:var(--acc-card);padding:11px 12px}.acc-party{min-width:0}.acc-party small{display:block;margin-bottom:3px;color:var(--acc-muted);font-size:9px;letter-spacing:.05em}.acc-party strong{display:block;font-size:12px;overflow-wrap:anywhere}.acc-amount{font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}.acc-empty{margin:0;border:1px dashed var(--acc-border);border-radius:8px;padding:12px;color:var(--acc-muted);font-size:12px;line-height:1.55}.acc-warnings{margin-top:12px;border-left:3px solid var(--app-warning);border-radius:4px;background:var(--acc-soft);padding:10px 12px;font-size:11px}.acc-warnings ul{margin:5px 0 0;padding-left:18px}.acc-warnings li+li{margin-top:4px}.acc-footnote{margin:12px 0 0;color:var(--acc-muted);font-size:10px;line-height:1.55}@media(max-width:520px){.acc-next-expense{display:block}.acc-next-expense span{display:block;margin-top:7px;text-align:left}.acc-simulator-inputs{grid-template-columns:1fr 1fr}.acc-person-values{grid-template-columns:1fr 1fr}.acc-person-values>div:last-child{grid-column:1/-1}.acc-transfer{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}.acc-amount{grid-column:1/-1;justify-self:end}}
`;
