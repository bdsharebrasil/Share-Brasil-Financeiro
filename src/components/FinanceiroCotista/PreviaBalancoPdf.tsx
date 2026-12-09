import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export type ArquivoBalancoPdf = { blob: Blob; nome: string };

/** Renderiza o próprio PDF exportado, inclusive em navegadores móveis sem leitor embutido. */
export function PreviaBalancoPdf({ arquivo, aoVoltar }: { arquivo: ArquivoBalancoPdf; aoVoltar: () => void }) {
  const [url, setUrl] = useState("");
  const [documento, setDocumento] = useState<PDFDocumentProxy | null>(null);
  const [pagina, setPagina] = useState(1);
  const [imagem, setImagem] = useState<{ pagina: number; src: string } | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const local = URL.createObjectURL(arquivo.blob);
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [arquivo]);

  useEffect(() => {
    let ativo = true;
    let tarefa: PDFDocumentLoadingTask | undefined;
    setDocumento(null);
    setPagina(1);
    setImagem(null);
    setErro("");
    void (async () => {
      try {
        const [pdfjs, worker, buffer] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
          arquivo.blob.arrayBuffer(),
        ]);
        if (!ativo) return;
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        tarefa = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false });
        const doc = await tarefa.promise;
        if (ativo) setDocumento(doc);
      } catch {
        if (ativo) setErro("Não foi possível exibir a prévia. Abra o PDF em outra aba para conferi-lo.");
      }
    })();
    return () => {
      ativo = false;
      void tarefa?.destroy().catch(() => undefined);
    };
  }, [arquivo]);

  useEffect(() => {
    if (!documento) return;
    let ativo = true;
    let render: RenderTask | undefined;
    setImagem(null);
    setErro("");
    void (async () => {
      try {
        const page = await documento.getPage(pagina);
        if (!ativo) return;
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(1600 / original.width, 1600 / original.height) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const canvasContext = canvas.getContext("2d");
        if (!canvasContext) throw new Error("canvas_indisponivel");
        render = page.render({ canvas, canvasContext, viewport, background: "rgb(255,255,255)" });
        await render.promise;
        if (ativo) setImagem({ pagina, src: canvas.toDataURL("image/png") });
      } catch {
        if (ativo) setErro("Não foi possível exibir esta página. Abra o PDF em outra aba para conferi-la.");
      }
    })();
    return () => {
      ativo = false;
      render?.cancel();
    };
  }, [documento, pagina]);

  const total = documento?.numPages ?? 0;

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="Página anterior" disabled={pagina <= 1 || !total} onClick={() => setPagina((p) => Math.max(1, p - 1))}><ChevronLeft size={16} /></Button>
          <span className="text-xs font-semibold tabular-nums" aria-live="polite">Página {pagina} de {total || "…"}</span>
          <Button type="button" variant="outline" size="icon" aria-label="Próxima página" disabled={!total || pagina >= total} onClick={() => setPagina((p) => Math.min(total, p + 1))}><ChevronRight size={16} /></Button>
        </div>
        {url && <Button asChild variant="ghost" size="sm"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} className="mr-2" /> Abrir PDF</a></Button>}
      </div>
      <div className="flex min-h-[180px] max-h-[64dvh] items-start justify-center overflow-auto rounded-lg border border-border bg-muted p-2 sm:p-4">
        {erro ? <p role="alert" className="self-center p-4 text-center text-sm">{erro}</p> : imagem?.pagina === pagina ? (
          <img src={imagem.src} alt={`Prévia do balanço, página ${pagina}`} className="h-auto w-full max-w-[1100px] rounded-sm bg-white shadow-sm" />
        ) : <p role="status" className="self-center p-4 text-sm text-muted-foreground">Carregando página…</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={aoVoltar}>Alterar seleção</Button>
        {url && <Button asChild><a href={url} download={arquivo.nome}><FileDown size={15} className="mr-2" /> Exportar PDF</a></Button>}
      </div>
    </div>
  );
}
