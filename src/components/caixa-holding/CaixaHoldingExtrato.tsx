import { Fragment, useState } from "react";
import { Check, ChevronDown, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { cn } from "@/lib/utils";
import { CaixaHoldingDetalhes } from "./CaixaHoldingDetalhes";
import { dataDoMovimento, ROTULO_DATA, type LinhaCaixaHolding, type ModoData } from "./movimentos";

const COLUNAS = "lg:grid lg:grid-cols-[7rem_minmax(10rem,2fr)_minmax(6rem,1fr)_6rem_7rem_7rem] lg:items-center lg:gap-3";

type Props = {
  linhas: LinhaCaixaHolding[];
  modoData: ModoData;
  marcados: string[];
  aoMarcar: (id: string, marcado: boolean) => void;
  aoEditar: (linha: LinhaCaixaHolding) => void;
  aoBaixar: (linha: LinhaCaixaHolding) => void;
};

export function CaixaHoldingExtrato({ linhas, modoData, marcados, aoMarcar, aoEditar, aoBaixar }: Props) {
  const [expandido, setExpandido] = useState<string | null>(null);
  return (
    <>
      <div role="region" aria-label="Tabela do extrato da holding; role para rolar horizontalmente" tabIndex={0} className="hidden max-w-full overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:block">
        <table aria-label="Movimentações da holding" className="w-full min-w-[1050px] table-fixed border-collapse text-left text-xs">
          <caption className="sr-only">Movimentações financeiras da holding</caption>
          <colgroup>
            <col style={{ width: "7.5rem" }} />
            <col style={{ width: "28%" }} />
            <col style={{ width: "15%" }} />
            <col style={{ width: "15%" }} />
            <col style={{ width: "8rem" }} />
            <col style={{ width: "7.5rem" }} />
            <col style={{ width: "8.5rem" }} />
            <col style={{ width: "8rem" }} />
          </colgroup>
          <thead className="sticky top-0 z-[1] border-b border-border bg-muted text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5">{ROTULO_DATA[modoData]}</th>
              <th scope="col" className="px-3 py-2.5">Descrição</th>
              <th scope="col" className="px-3 py-2.5">Categoria</th>
              <th scope="col" className="px-3 py-2.5">Holding / cotista</th>
              <th scope="col" className="px-3 py-2.5">Aeronave</th>
              <th scope="col" className="px-3 py-2.5">Situação</th>
              <th scope="col" className="px-3 py-2.5 text-right">Valor</th>
              <th scope="col" className="px-3 py-2.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {linhas.map((linha) => {
              const { movimento } = linha;
              const aberto = expandido === movimento.id;
              const podeBaixar = !linha.legado && !linha.cancelado && !linha.efetivado;
              const pagador = linha.pagoDireto ? movimento.socio_nome || "Conta do sócio" : movimento.holding_nome;
              return (
                <Fragment key={movimento.id}>
                  <tr className="border-b border-border/70 transition-colors odd:bg-background even:bg-muted/20 hover:bg-muted/50">
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-muted-foreground">{formatarData(dataDoMovimento(linha, modoData))}</td>
                    <td className="min-w-0 px-3 py-2.5">
                      <button type="button" aria-expanded={aberto} onClick={() => setExpandido(aberto ? null : movimento.id)}
                        className="flex min-w-0 items-center gap-1.5 text-left">
                        <ChevronDown className={cn("shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", aberto && "rotate-180")} size={14} aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground" title={movimento.descricao || undefined}>{movimento.descricao || "Movimento sem descrição"}</span>
                          {pagador && <span className="mt-0.5 block truncate text-[10px] font-normal text-muted-foreground">{pagador}</span>}
                        </span>
                      </button>
                    </td>
                    <td className="truncate px-3 py-2.5 text-muted-foreground" title={movimento.categoria_nome || undefined}>{movimento.categoria_nome || "—"}</td>
                    <td className="truncate px-3 py-2.5" title={movimento.holding_nome || movimento.socio_nome || undefined}>{movimento.holding_nome || movimento.socio_nome || "—"}</td>
                    <td className="truncate px-3 py-2.5 text-muted-foreground" title={movimento.aeronave || undefined}>{movimento.aeronave || "—"}</td>
                    <td className="px-3 py-2.5">
                      <span className={cn("inline-flex whitespace-nowrap rounded px-2 py-1 text-[10px] font-semibold",
                        linha.efetivado ? "bg-primary/10 text-primary" : linha.situacao === "Atrasado" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                        {linha.situacao}
                      </span>
                    </td>
                    <td className={cn("whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums", linha.entrada ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                      {linha.entrada ? "+" : "−"}{formatarCentavos(movimento.valor_centavos)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Editar movimento" title="Editar movimento" onClick={() => aoEditar(linha)}><Pencil size={14} aria-hidden="true" /></Button>
                        {podeBaixar && <>
                          <input type="checkbox" className="h-4 w-4 accent-primary" aria-label={`Selecionar ${movimento.descricao || "movimento"}`}
                            checked={marcados.includes(movimento.id)} onChange={(event) => aoMarcar(movimento.id, event.target.checked)} />
                          <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label={linha.entrada ? "Registrar recebimento" : "Dar baixa"} title={linha.entrada ? "Registrar recebimento" : "Dar baixa"} onClick={() => aoBaixar(linha)}>
                            <Check size={15} aria-hidden="true" />
                          </Button>
                        </>}
                      </div>
                    </td>
                  </tr>
                  {aberto && <tr className="bg-muted/30"><td colSpan={8} className="p-0"><CaixaHoldingDetalhes linha={linha} /></td></tr>}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul aria-label="Movimentações da holding" className="divide-y divide-border lg:hidden">
        {linhas.map((linha) => {
          const { movimento } = linha;
          const aberto = expandido === movimento.id;
          const podeBaixar = !linha.legado && !linha.cancelado && !linha.efetivado;
          const valor = (linha.entrada ? "+" : "−") + formatarCentavos(movimento.valor_centavos);
          const pagador = linha.pagoDireto ? movimento.socio_nome || "Conta do sócio" : movimento.holding_nome;
          return (
            <li key={movimento.id}>
              <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2.5 text-sm transition-colors hover:bg-muted/40 lg:px-4", COLUNAS)}>
                <span className="col-start-1 row-start-2 text-xs tabular-nums text-muted-foreground lg:col-auto lg:row-auto">{formatarData(dataDoMovimento(linha, modoData))}</span>
                <button type="button" aria-expanded={aberto} onClick={() => setExpandido(aberto ? null : movimento.id)}
                  className="col-start-1 row-start-1 flex min-w-0 items-start gap-1.5 rounded-md py-1 text-left lg:col-auto lg:row-auto">
                  <ChevronDown className={cn("mt-0.5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", aberto && "rotate-180")} size={16} aria-hidden="true" />
                  <span className="min-w-0 break-words font-medium">
                    {movimento.descricao || "Movimento sem descrição"}
                    {pagador && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{pagador}</span>}
                  </span>
                </button>
                <span className="col-start-1 row-start-3 break-words text-xs text-muted-foreground lg:col-auto lg:row-auto">{movimento.categoria_nome || "—"}</span>
                <span className="col-start-2 row-start-2 justify-self-end lg:col-auto lg:row-auto lg:justify-self-start">
                  <span className={cn("whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                    linha.efetivado ? "bg-primary/10 text-primary" : linha.situacao === "Atrasado" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                    {linha.situacao}
                  </span>
                </span>
                <strong className={cn("col-start-2 row-start-1 whitespace-nowrap text-right text-xs font-semibold tabular-nums lg:col-auto lg:row-auto", linha.entrada && "text-primary")}>{valor}</strong>
                <div className="col-start-2 row-start-3 flex items-center justify-end gap-1 lg:col-auto lg:row-auto">
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Editar movimento" title="Editar movimento" onClick={() => aoEditar(linha)}><Pencil size={15} aria-hidden="true" /></Button>
                  {podeBaixar && <>
                    <label className="inline-flex h-9 w-7 cursor-pointer items-center justify-center">
                      <input type="checkbox" className="h-4 w-4 accent-primary"
                        aria-label={`Selecionar ${movimento.descricao || "movimento"}`}
                        checked={marcados.includes(movimento.id)} onChange={(e) => aoMarcar(movimento.id, e.target.checked)} />
                    </label>
                    <Button type="button" variant="outline" size="icon" className="h-9 w-9" aria-label={linha.entrada ? "Registrar recebimento" : "Dar baixa"} title={linha.entrada ? "Registrar recebimento" : "Dar baixa"} onClick={() => aoBaixar(linha)}>
                      <Check size={16} aria-hidden="true" />
                    </Button>
                  </>}
                </div>
              </div>
              {aberto && <CaixaHoldingDetalhes linha={linha} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
