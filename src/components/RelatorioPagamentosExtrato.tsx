import { useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { buscarPagamentosExtratoBancario, type PagamentoExtratoBancario } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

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

function rotuloTipoPagamento(tipo: string) {
  return rotulosTipoPagamento[tipo] ?? tipo.toLowerCase().replace(/_/g, " ");
}

function formatarData(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

function formatarCentavos(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

function textoQuantidade(total: number) {
  return `${total} ${total === 1 ? "pagamento" : "pagamentos"}`;
}

function classeCartao(ativo: boolean) {
  return `dashboard-card min-w-0 rounded-xl border p-3.5 text-left shadow-sm transition-colors ${ativo ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-border bg-card hover:bg-secondary/60"}`;
}

function classeChip(ativo: boolean) {
  return `rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${ativo ? "border-primary bg-primary/10 text-primary" : "border-border/70 text-muted-foreground hover:bg-secondary/60"}`;
}

export default function RelatorioPagamentosExtrato({ colaboradorId }: { colaboradorId: string }) {
  const [pagamentos, setPagamentos] = useState<PagamentoExtratoBancario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ano, setAno] = useState<string | null>(null);
  const [mes, setMes] = useState<string | null>(null);
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);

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

  const anos = useMemo(() => [...new Set(pagamentosComPeriodo.map((item) => item.ano))], [pagamentosComPeriodo]);
  const anoAtivo = ano && anos.includes(ano) ? ano : (anos[0] ?? "");
  const mesesDoAno = useMemo(
    () => [...new Set(pagamentosComPeriodo.filter((item) => item.ano === anoAtivo).map((item) => item.mes))].sort(),
    [pagamentosComPeriodo, anoAtivo],
  );
  const mesAtivo = mes && mesesDoAno.includes(mes) ? mes : null;

  const periodo = useMemo(
    () => pagamentosComPeriodo.filter((item) => item.ano === anoAtivo && (mesAtivo === null || item.mes === mesAtivo)),
    [pagamentosComPeriodo, anoAtivo, mesAtivo],
  );

  const resumo = useMemo(() => {
    const porTipo = new Map<string, { quantidade: number; centavos: number }>();
    periodo.forEach(({ pagamento }) => {
      const atual = porTipo.get(pagamento.tipo_pagamento) ?? { quantidade: 0, centavos: 0 };
      porTipo.set(pagamento.tipo_pagamento, { quantidade: atual.quantidade + 1, centavos: atual.centavos + pagamento.valor_centavos });
    });
    return {
      quantidade: periodo.length,
      centavos: periodo.reduce((total, item) => total + item.pagamento.valor_centavos, 0),
      porTipo: [...porTipo.entries()]
        .map(([tipo, valores]) => ({ tipo, ...valores }))
        .sort((a, b) => b.centavos - a.centavos),
    };
  }, [periodo]);

  const visiveis = useMemo(
    () => periodo.filter((item) => !tipoSelecionado || item.pagamento.tipo_pagamento === tipoSelecionado),
    [periodo, tipoSelecionado],
  );

  const gruposPorMes = useMemo(() => {
    const grupos = new Map<string, PagamentoNoPeriodo[]>();
    visiveis.forEach((item) => grupos.set(item.mes, [...(grupos.get(item.mes) ?? []), item]));
    return [...grupos.entries()];
  }, [visiveis]);

  if (carregando) return <div className="p-8 text-center text-xs text-muted-foreground">Carregando extrato de pagamentos...</div>;
  if (erro) return <div className="p-8 text-center text-xs text-destructive">{erro}</div>;
  if (anos.length === 0) return <div className="p-8 text-center text-xs text-muted-foreground">Nenhum pagamento registrado.</div>;

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ano">
          {anos.map((item) => (
            <button key={item} type="button" aria-pressed={item === anoAtivo} onClick={() => { setAno(item); setMes(null); setTipoSelecionado(null); }} className={classeChip(item === anoAtivo)}>
              {item}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mês">
          <button type="button" aria-pressed={mesAtivo === null} onClick={() => { setMes(null); setTipoSelecionado(null); }} className={classeChip(mesAtivo === null)}>
            Todos os meses
          </button>
          {mesesDoAno.map((item) => (
            <button key={item} type="button" aria-pressed={item === mesAtivo} onClick={() => { setMes(item); setTipoSelecionado(null); }} className={classeChip(item === mesAtivo)}>
              {nomesMeses[Number(item) - 1]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" aria-pressed={tipoSelecionado === null} onClick={() => setTipoSelecionado(null)} className={classeCartao(tipoSelecionado === null)}>
          <p className="text-[11px] font-bold uppercase tracking-[.08em] text-muted-foreground">Todos os pagamentos</p>
          <p className="mt-2 font-mono text-lg font-semibold tracking-[-.04em] text-primary">{formatarCentavos(resumo.centavos)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{textoQuantidade(resumo.quantidade)}</p>
        </button>
        {resumo.porTipo.map((item) => (
          <button key={item.tipo} type="button" aria-pressed={tipoSelecionado === item.tipo} onClick={() => setTipoSelecionado(item.tipo)} className={classeCartao(tipoSelecionado === item.tipo)}>
            <p className="text-[11px] font-bold uppercase tracking-[.08em] text-muted-foreground">{rotuloTipoPagamento(item.tipo)}</p>
            <p className="mt-2 font-mono text-lg font-semibold tracking-[-.04em]">{formatarCentavos(item.centavos)}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{textoQuantidade(item.quantidade)}</p>
          </button>
        ))}
      </div>

      {visiveis.length === 0
        ? <div className="p-8 text-center text-xs text-muted-foreground">Nenhum pagamento deste tipo neste período.</div>
        : gruposPorMes.map(([mesGrupo, itens]) => (
            <section key={mesGrupo}>
              <div className="flex items-center justify-between gap-3 bg-secondary/30 px-4 py-2">
                <p className="text-[11px] font-bold">{nomesMeses[Number(mesGrupo) - 1]} de {anoAtivo}</p>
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
                    <strong className="font-mono text-sm">{formatarCentavos(pagamento.valor_centavos)}</strong>
                  </div>
                ))}
              </div>
            </section>
          ))}
    </div>
  );
}
