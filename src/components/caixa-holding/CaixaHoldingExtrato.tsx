import { useState } from "react";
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
      <div className={cn("hidden border-y border-border bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground lg:px-4", COLUNAS)}>
        <span>{ROTULO_DATA[modoData]}</span><span>Descrição</span><span>Categoria</span><span>Situação</span><span className="text-right">Valor</span><span className="text-right">Ações</span>
      </div>
      <ul aria-label="Movimentações da holding" className="divide-y divide-border">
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
