export type NormalizedReceiptPdfData = {
  receipt_number?: string;
  payer_name?: string;
  payer_document?: string;
  payer_address?: string;
  payer_city?: string;
  payer_state?: string;
  service_description?: string;
  receipt_type?: string;
  issue_date?: string;
  max_payment_date?: string;
  nome_categoria?: string;
  valor?: number;
  observacoes?: string;
};

export async function normalizeReceiptForPdf(data: NormalizedReceiptPdfData): Promise<NormalizedReceiptPdfData> {
  return data;
}
