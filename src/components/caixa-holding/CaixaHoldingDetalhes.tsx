import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import VisualizadorArquivoPerfil, { type ArquivoPerfil } from "@/components/VisualizadorArquivoPerfil";
import { buscarRateiosMovimentoHolding, formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { rotaProxyDocumentoPublico } from "@/lib/documentos-financeiros";
import { contaDoMovimento, type LinhaCaixaHolding } from "./movimentos";

export function CaixaHoldingDetalhes({ linha }: { linha: LinhaCaixaHolding }) {
  const { movimento } = linha;
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);
  const rateios = useQuery({
    queryKey: ["caixa-holding", "rateios", movimento.id],
    queryFn: () => buscarRateiosMovimentoHolding(movimento.id),
    enabled: !linha.legado,
  });
  const campos = [
    ["Origem do pagamento", contaDoMovimento(linha)],
    ["Emissão", formatarData(movimento.data_emissao)],
    ["Vencimento", formatarData(movimento.data_vencimento)],
    [linha.entrada ? "Recebimento" : "Pagamento", formatarData(movimento.data_pagamento)],
    [movimento.receita_share_lancamento_id ? "Conta recebedora" : "Conta bancária", linha.pagoDireto && !movimento.receita_share_lancamento_id ? "Conta do sócio" : movimento.conta_bancaria_nome || "—"],
    ["Fornecedor", movimento.fornecedor_nome || "—"],
    ["Aeronave", movimento.aeronave || "—"],
    ...(linha.valorBancoCentavos && linha.valorDiretoCentavos ? [
      ["Pago pela holding", formatarCentavos(linha.valorBancoCentavos)],
      ["Pago pelos sócios", formatarCentavos(linha.valorDiretoCentavos)],
    ] : []),
  ];
  const documentos = [
    ...(movimento.documentos ?? []).map(d => [[d.tipo, d.numero].filter(Boolean).join(" "), d.url]),
    ["Comprovante", movimento.comprovante_url],
    ["Documento", movimento.url_doc],
    ["Nota fiscal", movimento.url_nf],
    ["Recibo", movimento.url_recibo],
    ["Boleto", movimento.url_boleto],
    ["Demonstrativo", movimento.url_demonstrativo],
  ];

  return (
    <div className="space-y-3 bg-muted/40 p-3 sm:p-4">
      <dl className="grid grid-cols-2 gap-2 text-xs lg:grid-cols-3">
        {campos.map(([rotulo, valor]) => (
          <div className="min-w-0" key={rotulo}><dt className="text-muted-foreground">{rotulo}</dt><dd className="break-words font-medium">{valor}</dd></div>
        ))}
      </dl>
      {documentos.some(([, url]) => url) && (
        <div className="flex flex-wrap gap-2">
          {documentos.map(([rotulo, url]) => {
            const arquivoUrl = typeof url === "string" ? url : "";
            const nomeArquivo = typeof rotulo === "string" ? rotulo : "";
            if (!arquivoUrl || !nomeArquivo) return null;
            return (
              <button
                key={nomeArquivo}
                type="button"
                onClick={() => setArquivoAberto({
                  url: arquivoUrl,
                  nome: nomeArquivo,
                  pessoal: false,
                  direto: /^https:\/\//i.test(arquivoUrl) && !rotaProxyDocumentoPublico(arquivoUrl),
                })}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent"
              >
                <FileText size={14} aria-hidden="true" />{nomeArquivo}
              </button>
            );
          })}
        </div>
      )}
      {!linha.legado && (
        <section aria-label="Rateio entre sócios" className="space-y-2">
          <h3 className="text-xs font-semibold">Rateio entre sócios</h3>
          {rateios.isPending && <p className="text-xs text-muted-foreground">Carregando rateio…</p>}
          {rateios.isError && <button type="button" className="text-xs text-destructive underline" onClick={() => void rateios.refetch()}>Não foi possível carregar o rateio. Tentar novamente</button>}
          {rateios.data?.length === 0 && <p className="text-xs text-muted-foreground">Sem rateio.</p>}
          {rateios.data?.map((rateio) => (
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs" key={rateio.id}>
              <span className="font-medium">{rateio.socio_nome || "Sócio"}</span>
              <span className="tabular-nums">{formatarCentavos(rateio.valor_rateado_centavos)}</span>
              <span className="text-muted-foreground">Pago {formatarCentavos(rateio.valor_pago_real_centavos ?? 0)}{Number(rateio.pago_diretamente) === 1 ? " · Direto" : ""}</span>
            </div>
          ))}
        </section>
      )}
      <VisualizadorArquivoPerfil arquivo={arquivoAberto} onClose={() => setArquivoAberto(null)} />
    </div>
  );
}
