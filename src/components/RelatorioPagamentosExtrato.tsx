import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { buscarPagamentosExtratoBancario, type RelatorioPagamentosExtrato as Relatorio } from "@/lib/colaborador-api";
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

function rotuloTipoPagamento(tipo: string) {
  return rotulosTipoPagamento[tipo] ?? tipo.toLowerCase().replace(/_/g, " ");
}

function formatarData(value: string | null) {
  if (!value) return "Não informado";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

function formatarMoeda(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function classeCartao(ativo: boolean) {
  return `rounded-lg border p-3 text-left transition-colors ${ativo ? "border-primary bg-primary/10" : "border-border/70 bg-secondary/25 hover:bg-secondary/60"}`;
}

export default function RelatorioPagamentosExtrato() {
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    buscarPagamentosExtratoBancario()
      .then((resposta) => { if (ativo) setRelatorio(resposta); })
      .catch((error) => { if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar o relatório de pagamentos.")); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  if (carregando) return <div className="p-8 text-center text-xs text-muted-foreground">Carregando relatório de pagamentos...</div>;
  if (erro || !relatorio) return <div className="p-8 text-center text-xs text-destructive">{erro ?? "Relatório indisponível."}</div>;

  const pagamentos = tipoSelecionado
    ? relatorio.pagamentos.filter((pagamento) => pagamento.tipo_pagamento === tipoSelecionado)
    : relatorio.pagamentos;

  return (
    <div>
      <div className="grid gap-2 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" aria-pressed={tipoSelecionado === null} onClick={() => setTipoSelecionado(null)} className={classeCartao(tipoSelecionado === null)}>
          <p className="text-[11px] text-muted-foreground">Todos os pagamentos</p>
          <p className="mt-1 font-mono text-sm font-bold text-primary">{formatarMoeda(relatorio.resumo.total)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{relatorio.resumo.quantidade} {relatorio.resumo.quantidade === 1 ? "pagamento" : "pagamentos"}</p>
        </button>
        {relatorio.resumo.por_tipo.map((item) => (
          <button key={item.tipo_pagamento} type="button" aria-pressed={tipoSelecionado === item.tipo_pagamento} onClick={() => setTipoSelecionado(item.tipo_pagamento)} className={classeCartao(tipoSelecionado === item.tipo_pagamento)}>
            <p className="text-[11px] text-muted-foreground">{rotuloTipoPagamento(item.tipo_pagamento)}</p>
            <p className="mt-1 font-mono text-sm font-bold">{formatarMoeda(item.total_centavos / 100)}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{item.quantidade} {item.quantidade === 1 ? "pagamento" : "pagamentos"}</p>
          </button>
        ))}
      </div>

      {pagamentos.length === 0
        ? <div className="p-8 text-center text-xs text-muted-foreground">{tipoSelecionado ? "Nenhum pagamento deste tipo." : "Nenhum pagamento registrado."}</div>
        : <div className="divide-y divide-border/70">
            {pagamentos.map((pagamento) => (
              <div key={pagamento.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><CheckCircle2 size={17} /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{pagamento.colaborador_nome}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{rotuloTipoPagamento(pagamento.tipo_pagamento)}{pagamento.descricao ? ` · ${pagamento.descricao}` : ""}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Pagamento: {formatarData(pagamento.data_pagamento)}{pagamento.banco_pagamento_nome ? ` · ${pagamento.banco_pagamento_nome}` : ""}</p>
                </div>
                <strong className="font-mono text-sm">{formatarMoeda(pagamento.valor)}</strong>
              </div>
            ))}
          </div>}
    </div>
  );
}
