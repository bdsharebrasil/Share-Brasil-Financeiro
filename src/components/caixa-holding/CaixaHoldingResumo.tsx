import { useMemo, useState } from "react";
import { ArrowDownLeft, Building2, Landmark, Layers, Wallet } from "lucide-react";
import { formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DockFinanceiroMac, type ItemDockFinanceiro } from "@/components/ui/DockFinanceiroMac";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { correspondeAoDock, resumirCaixaHolding, type FiltroCaixaHolding, type LinhaCaixaHolding } from "./movimentos";

const CARTOES = [
  { id: "saldoBanco", filtro: "banco", titulo: "Saldo bancário", detalhe: "Entradas menos saídas efetivadas", Icon: Landmark },
  { id: "entradas", filtro: "banco-entradas", titulo: "Entradas bancárias", detalhe: "Aportes e demais créditos na conta da holding", Icon: ArrowDownLeft },
  { id: "despesasBanco", filtro: "despesas", titulo: "Despesas bancárias", detalhe: "Pagas pela conta da holding", Icon: Wallet },
  { id: "pagamentosSocios", filtro: "socios", titulo: "Pago por cotistas", detalhe: "Pagamentos diretos dos sócios", Icon: Building2 },
] as const;
const LINHAS_VAZIAS: LinhaCaixaHolding[] = [];

type CartaoResumo = (typeof CARTOES)[number];

function valorDoMovimento(cartao: CartaoResumo, linha: LinhaCaixaHolding) {
  if (cartao.filtro === "socios") return linha.valorDiretoCentavos;
  return cartao.filtro === "banco" && !linha.entrada
    ? -linha.valorBancoCentavos
    : linha.valorBancoCentavos;
}

function dataDoMovimento(linha: LinhaCaixaHolding) {
  const data = linha.movimento.data_pagamento || linha.movimento.data_emissao || linha.movimento.data_vencimento;
  return data ? formatarData(data) : "—";
}

export function CaixaHoldingDock({ filtro, aoFiltrar }: { filtro: FiltroCaixaHolding; aoFiltrar: (filtro: FiltroCaixaHolding) => void }) {
  const filtroBancoAtivo = filtro === "banco" || filtro === "banco-entradas" || filtro === "despesas";
  const itens: ItemDockFinanceiro[] = [
    { id: "todos", rotulo: "Lançamentos Mês", icone: <Layers size={20} />, ativo: filtro === "todos", aoClicar: () => aoFiltrar("todos") },
    { id: "banco", rotulo: "Banco", icone: <Wallet size={20} />, ativo: filtroBancoAtivo, aoClicar: () => aoFiltrar("banco") },
    { id: "pendentes", rotulo: "Despesas em Aberto", icone: <Building2 size={20} />, ativo: filtro === "pendentes", aoClicar: () => aoFiltrar("pendentes") },
  ];
  return <DockFinanceiroMac itens={itens} ariaLabel="Dock do Caixa Holding" />;
}

export function CaixaHoldingResumo({
  totais,
  aoFiltrar,
  somenteLeitura = false,
  linhas = LINHAS_VAZIAS,
}: {
  totais: ReturnType<typeof resumirCaixaHolding> | null;
  aoFiltrar?: (filtro: FiltroCaixaHolding) => void;
  somenteLeitura?: boolean;
  linhas?: LinhaCaixaHolding[];
}) {
  const [cartaoAbertoId, setCartaoAbertoId] = useState<CartaoResumo["id"] | null>(null);
  const [buscaExtrato, setBuscaExtrato] = useState("");
  const cartaoAberto = CARTOES.find((cartao) => cartao.id === cartaoAbertoId) ?? null;
  const movimentosDoCartao = useMemo(() => {
    if (!cartaoAberto) return [];
    const termo = buscaExtrato.trim().toLocaleLowerCase("pt-BR");
    return linhas
      .filter((linha) => correspondeAoDock(linha, cartaoAberto.filtro))
      .filter((linha) => !termo || [
        linha.movimento.descricao,
        linha.movimento.fornecedor_nome,
        linha.movimento.holding_nome,
        linha.movimento.socio_nome,
        linha.movimento.categoria_nome,
      ].some((valor) => valor?.toLocaleLowerCase("pt-BR").includes(termo)))
      .sort((a, b) => {
        const dataA = a.movimento.data_pagamento || a.movimento.data_emissao || "";
        const dataB = b.movimento.data_pagamento || b.movimento.data_emissao || "";
        return dataB.localeCompare(dataA);
      });
  }, [buscaExtrato, cartaoAberto, linhas]);
  const totalExibido = cartaoAberto
    ? movimentosDoCartao.reduce((total, linha) => total + valorDoMovimento(cartaoAberto, linha), 0)
    : 0;

  return (
    <section aria-label="Resumo da holding" className="grid w-full min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
      {CARTOES.map(({ id, filtro, titulo, detalhe, Icon }) => (
        <Card
          key={id}
          className={cn(
            "relative min-w-0 overflow-hidden",
            somenteLeitura && "transition-shadow hover:shadow-md",
            id === "saldoBanco" && "border-blue-300 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40",
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-3 pb-1">
            <CardTitle className="truncate text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              {titulo}
            </CardTitle>
            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent className="p-3 pt-1">
            <div className={cn(
              "truncate text-lg font-bold tracking-tight tabular-nums sm:text-xl",
              id === "saldoBanco" && totais && totais.saldoBanco < 0
                ? "text-blue-600 dark:text-blue-300"
                : id === "entradas"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : id === "despesasBanco"
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-foreground",
            )}>
              {totais ? formatarCentavos(totais[id]) : "—"}
            </div>
            <p className="mt-1 truncate text-[10px] text-muted-foreground" title={detalhe}>{detalhe}</p>
          </CardContent>
          {somenteLeitura ? (
            <button
              type="button"
              onClick={() => {
                setBuscaExtrato("");
                setCartaoAbertoId(id);
              }}
              disabled={!totais}
              aria-haspopup="dialog"
              aria-label={`Abrir extrato: ${titulo}`}
              className="absolute inset-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-default"
            />
          ) : aoFiltrar && (
            <button
              type="button"
              onClick={() => aoFiltrar(filtro)}
              disabled={!totais}
              aria-label={`Filtrar: ${titulo}`}
              className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-default"
            />
          )}
        </Card>
      ))}
      <Dialog
        open={cartaoAberto !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setCartaoAbertoId(null);
        }}
      >
        <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-5xl flex-col gap-3 overflow-hidden sm:w-[calc(100%-2rem)]">
          <DialogHeader className="shrink-0 pr-8">
            <DialogTitle>{cartaoAberto?.titulo ?? "Extrato da holding"}</DialogTitle>
            <DialogDescription>
              Movimentos que compõem o valor deste indicador. O saldo bancário apresenta entradas e saídas efetivadas.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="search"
            value={buscaExtrato}
            onChange={(evento) => setBuscaExtrato(evento.target.value)}
            placeholder="Buscar movimento, fornecedor, sócio ou categoria"
            aria-label="Buscar movimentos do extrato"
            className="shrink-0"
          />
          <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="sticky top-0 bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Movimento</th>
                  <th className="px-3 py-2.5 font-semibold">Sócio / fornecedor</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Data</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {movimentosDoCartao.map((linha) => {
                  const valor = cartaoAberto ? valorDoMovimento(cartaoAberto, linha) : 0;
                  return (
                    <tr key={linha.movimento.id} className="hover:bg-muted/40">
                      <td className="max-w-[280px] px-3 py-2.5">
                        <p className="truncate font-medium" title={linha.movimento.descricao || undefined}>
                          {linha.movimento.descricao || "Movimento sem descrição"}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                          {linha.movimento.categoria_nome || "Sem categoria"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        {linha.movimento.socio_nome || linha.movimento.fornecedor_nome || "—"}
                      </td>
                      <td className="px-3 py-2.5">{linha.situacao}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{dataDoMovimento(linha)}</td>
                      <td className={cn(
                        "whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold",
                        valor < 0 || cartaoAberto?.filtro === "despesas"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400",
                      )}>
                        {cartaoAberto?.filtro === "banco" && valor > 0 ? "+" : ""}
                        {formatarCentavos(valor)}
                      </td>
                    </tr>
                  );
                })}
                {!movimentosDoCartao.length && (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                      {buscaExtrato ? "Nenhum movimento corresponde à busca." : "Não há movimentos neste indicador."}
                    </td>
                  </tr>
                )}
              </tbody>
              {cartaoAberto && (
                <tfoot className="sticky bottom-0 bg-muted font-semibold">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5">Total exibido</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono">
                      {formatarCentavos(totalExibido)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="shrink-0 text-[11px] text-muted-foreground">
            {movimentosDoCartao.length} movimento(s) no histórico.
          </p>
        </DialogContent>
      </Dialog>
    </section>
  );
}
