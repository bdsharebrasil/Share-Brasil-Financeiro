import { Download } from "lucide-react";
import { useUploadEmAndamento } from "@/lib/upload-progress";

export function DownloadStatus({ ativo, rotulo }: { ativo: boolean; rotulo: string }) {
  const enviandoArquivo = useUploadEmAndamento();
  return (
    <>
      <Download size={15} aria-hidden />
      <span aria-live="polite">{ativo && !enviandoArquivo ? "Baixando…" : rotulo}</span>
    </>
  );
}
