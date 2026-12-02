import { formatarCentavos, formatarData } from "@/lib/financeiro-share-api";
import { dataDoMovimento, datasDoMovimento, ROTULO_DATA, type LinhaCaixaHolding, type ModoData } from "./movimentos";

export async function exportarExtratoHolding(linhas: LinhaCaixaHolding[], modoData: ModoData, periodo: string) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ orientation: "landscape" });
  pdf.setFontSize(16);
  pdf.text("Caixa Holding | Extrato", 14, 17);
  pdf.setFontSize(10);
  pdf.text(periodo, 14, 24);
  autoTable(pdf, {
    startY: 30,
    head: [[ROTULO_DATA[modoData], "Descrição", "Holding", "Categoria", "Situação", "Entrada", "Saída"]],
    body: linhas.map((linha) => {
      const { movimento } = linha;
      const valor = formatarCentavos(movimento.valor_centavos);
      return [
        datasDoMovimento(linha, modoData).map(formatarData).join(" · ") || formatarData(dataDoMovimento(linha, modoData)),
        movimento.descricao,
        movimento.holding_nome || "—",
        movimento.categoria_nome || "—",
        linha.situacao,
        linha.entrada ? valor : "—",
        linha.entrada ? "—" : valor,
      ];
    }),
  });
  pdf.save("extrato-caixa-holding.pdf");
}
