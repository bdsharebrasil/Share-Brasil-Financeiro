import type { AnexoLinha, AnexoTipoId } from "@/components/ui/AnexosDinamicosField";

export const ACEITOS_DOCUMENTOS_FINANCEIROS = "application/pdf,image/jpeg,image/png,image/apng,image/gif,image/webp,image/avif,image/bmp,image/svg+xml,image/x-icon,.pdf,.jpg,.jpeg,.png,.apng,.gif,.webp,.avif,.bmp,.svg,.ico";
export const LIMITE_DOCUMENTO_FINANCEIRO = 20 * 1024 * 1024;
export const TIPOS_DOCUMENTAIS_HOLDING: AnexoTipoId[] = ["recibo", "nf", "boleto", "demonstrativo", "outro"];
export const CAMPOS_DOCUMENTAIS_HOLDING: Record<AnexoTipoId, { numero: string; url: string }> = {
  comprovante: { numero: "numero_doc", url: "url_doc" },
  recibo: { numero: "numero_recibo", url: "url_recibo" },
  nf: { numero: "numero_nf", url: "url_nf" },
  boleto: { numero: "numero_boleto", url: "url_boleto" },
  demonstrativo: { numero: "numero_demonstrativo", url: "url_demonstrativo" },
  comanda: { numero: "numero_doc", url: "url_doc" },
  outro: { numero: "numero_doc", url: "url_doc" },
};

export function camposDosDocumentosHolding(anexos: AnexoLinha[]) {
  const campos: Record<string, unknown> = {};
  for (const anexo of anexos) {
    if (!anexo.file || !anexo.url) continue;
    const destino = CAMPOS_DOCUMENTAIS_HOLDING[anexo.tipo] ?? CAMPOS_DOCUMENTAIS_HOLDING.outro;
    campos[destino.numero] = anexo.numero.trim() || null;
    campos[destino.url] = anexo.url;
  }
  return campos;
}

export function hoje() {
  const data = new Date();
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}