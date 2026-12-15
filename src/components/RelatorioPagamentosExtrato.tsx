import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileCheck2 } from "lucide-react";
import { buscarPagamentosExtratoBancario, type PagamentoExtratoBancario } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";
import { DateRangePickerDropdown, type DateRange } from "@/components/motion/date-range-picker";
import VisualizadorArquivoPerfil, { type ArquivoPerfil } from "@/components/VisualizadorArquivoPerfil";

const rotulosTipoPagamento: Record<string, string> = {
  SALARIO: "Salário",
  FERIAS: "Férias",
  "13_P1": "13º salário — 1ª parcela",
  "13_P2": "13º salário — 2ª parcela",
  BENEFICIO: "Benefícios",
  HORAS_VOO: "Horas de voo",
  EXTRA: "Extras",
  RESCISAO: "Rescisão",
  ADIANTAMENTO: "Adiantamento",
  REEMBOLSO_DESPESA_VIAGEM: "Reembolso de despesa de viagem",
  FOLHA: "Folha de pagamento",
  OUTRO_PAGAMENTO_COLABORADOR: "Outros pagamentos",
};

const nomesMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

type PagamentoNoPeriodo = { pagamento: PagamentoExtratoBancario; data: string; ano: string; mes: string };

export function rotuloTipoPagamento(tipo: string) {
  return rotulosTipoPagamento[tipo] ?? tipo.toLowerCase().replace(/_/g, " ");
}

export function formatarData(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

export function formatarCentavos(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export default function RelatorioPagamentosExtrato({ colaboradorId }: { colaboradorId: string }) {
  const [pagamentos, setPagamentos] = useState<PagamentoExtratoBancario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [intervalo, setIntervalo] = useState<DateRange | null>(null);
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    buscarPagamentosExtratoBancario(colaboradorId)
      .then((resposta) => {
        if (ativo) setPagamentos(resposta.pagamentos.filter((pagamento) => pagamento.colaborador_id === colaboradorId));
      })
      .catch((error) => { if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar o extrato de pagamentos.")); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [colaboradorId]);

  const pagamentosComPeriodo = useMemo<PagamentoNoPeriodo[]>(() => pagamentos
    .flatMap((pagamento) => {
      if (!pagamento.data_pagamento) return [];
      const data = pagamento.data_pagamento.slice(0, 10);
      return [{ pagamento, data, ano: data.slice(0, 4), mes: data.slice(5, 7) }];
    })
    .sort((a, b) => b.data.localeCompare(a.data)), [pagamentos]);

  const periodo = useMemo(() => pagamentosComPeriodo.filter(({ data }) =>
    !intervalo?.to || (data >= intervalo.from && data <= intervalo.to)), [pagamentosComPeriodo, intervalo]);

  const gruposPorMes = useMemo(() => {
    const grupos = new Map<string, PagamentoNoPeriodo[]>();
    periodo.forEach((item) => grupos.set(item.ano + "-" + item.mes, [...(grupos.get(item.ano + "-" + item.mes) ?? []), item]));
    return [...grupos.entries()];
  }, [periodo]);

  if (carregando) return <div className="p-8 text-center text-xs text-muted-foreground">Carregando extrato de pagamentos...</div>;
  if (erro) return <div className="p-8 text-center text-xs text-destructive">{erro}</div>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div><h3 className="text-sm font-semibold">Período de pagamento</h3><p className="text-xs text-muted-foreground">{intervalo?.to ? "Intervalo selecionado" : "Todas as movimentações"}</p></div>
        <DateRangePickerDropdown
          locale="pt-BR" label="Período de pagamento" placeholder="Selecionar período"
          value={intervalo} closeOnSelect
          onValueChange={setIntervalo}
          triggerClassName="min-h-10 rounded-lg border-border bg-background text-foreground"
          labels={{ label: "Escolher período", placeholder: "Selecionar período", selectEnd: "Selecionar fim", startDate: "Data inicial", endDate: "Data final", selectDate: "Selecionar data", chooseMonth: "Escolher mês", chooseYear: "Escolher ano", previousMonth: "Mês anterior", nextMonth: "Próximo mês", previousYear: "Ano anterior", nextYear: "Próximo ano", previousYears: "Anos anteriores", nextYears: "Próximos anos", monthChoices: "Escolher mês de {year}", yearChoices: "Escolher ano de {start} a {end}", help: "Use as setas para navegar e Enter para selecionar.", daySelected: "{count} dia selecionado", daysSelected: "{count} dias selecionados", chooseStartDate: "Escolher data inicial", chooseEndDate: "Escolher data final", clear: "Limpar", clearLabel: "Limpar período", startSelected: "Início {date}. Escolha o fim.", rangeUnavailable: "Período indisponível.", rangeSelected: "Período de {from} a {to}.", cleared: "Período limpo.", presetSelected: "{name} selecionado." }}
        />
      </div>

      {periodo.length === 0
        ? <div className="p-8 text-center text-xs text-muted-foreground">Nenhum pagamento neste período.</div>
        : gruposPorMes.map(([mesGrupo, itens]) => (
            <section key={mesGrupo}>
              <div className="flex items-center justify-between gap-3 bg-secondary/30 px-4 py-2">
                <p className="text-[11px] font-bold">{nomesMeses[Number(mesGrupo.slice(5)) - 1]} de {mesGrupo.slice(0, 4)}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{formatarCentavos(itens.reduce((total, item) => total + item.pagamento.valor_centavos, 0))}</p>
              </div>
              <div className="divide-y divide-border/70">
                {itens.map(({ pagamento, data }) => (
                  <div key={pagamento.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><CheckCircle2 size={17} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{rotuloTipoPagamento(pagamento.tipo_pagamento)}</p>
                      {pagamento.descricao && <p className="mt-1 text-[11px] text-muted-foreground">{pagamento.descricao}</p>}
                      <p className="mt-1 text-[11px] text-muted-foreground">Pagamento: {formatarData(data)}{pagamento.banco_pagamento_nome ? ` · ${pagamento.banco_pagamento_nome}` : ""}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <strong className="font-mono text-sm">{formatarCentavos(pagamento.valor_centavos)}</strong>
                      {[...new Set([pagamento.comprovante_url, ...(pagamento.comprovantes ?? []).map(item => item.url)].filter((url): url is string => Boolean(url)))].map((url, index) =>
                        <button key={url} type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-primary hover:bg-secondary" onClick={() => setArquivoAberto({ url, nome: "Comprovante de pagamento " + (index + 1) })}><FileCheck2 size={15} />Comprovante{index ? " " + (index + 1) : ""}</button>
                      )}
                      {!pagamento.comprovante_url && !pagamento.comprovantes?.length && <span className="text-xs text-muted-foreground">Sem comprovante</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
      <VisualizadorArquivoPerfil arquivo={arquivoAberto} onClose={() => setArquivoAberto(null)} />
    </div>
  );
}
