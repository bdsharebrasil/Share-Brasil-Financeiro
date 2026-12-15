import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { carregarDocumentoFinanceiro } from "@/lib/financeiro-share-api";
import { carregarArquivoColaborador } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

export type ArquivoPerfil = { url: string; nome: string; pessoal?: boolean; direto?: boolean };

export default function VisualizadorArquivoPerfil({ arquivo, onClose }: { arquivo: ArquivoPerfil | null; onClose: () => void }) {
  const [recurso, setRecurso] = useState<{ url: string; mime: string; origem: string } | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    setRecurso(null);
    setErro("");
    if (!arquivo) return;
    if (arquivo.direto) {
      setRecurso({ url: arquivo.url, mime: "", origem: arquivo.url });
      return;
    }
    let ativo = true;
    let objectUrl: string | undefined;
    const controller = new AbortController();
    const carregar = arquivo.pessoal ? carregarArquivoColaborador(arquivo.url) : carregarDocumentoFinanceiro(arquivo.url, controller.signal);
    void carregar.then(async blob => {
      if (!ativo) return;
      const mime = blob.type.split(";")[0].toLowerCase();
      if (!["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(mime)) throw new Error("Formato não suportado para visualização.");
      objectUrl = URL.createObjectURL(blob);
      setRecurso({ url: objectUrl, mime, origem: arquivo.url });
    }).catch(error => { if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar o arquivo.")); });
    return () => { ativo = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [arquivo, tentativa]);
  const atual = recurso?.origem === arquivo?.url ? recurso : null;
  return <Dialog open={Boolean(arquivo)} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[94dvh] w-[calc(100vw-1rem)] max-w-4xl flex-col gap-3 overflow-hidden bg-card text-foreground">
      <DialogHeader className="pr-7 text-left">
        <DialogTitle className="break-words">{arquivo?.nome || "Documento"}</DialogTitle>
        <DialogDescription>Visualização do arquivo dentro do sistema.</DialogDescription>
      </DialogHeader>
      {erro ? <div role="alert" className="space-y-3 p-4 text-sm"><p>{erro}</p><Button variant="outline" onClick={() => setTentativa(n => n + 1)}>Tentar novamente</Button></div>
        : !atual ? <p role="status" className="p-8 text-center text-sm text-muted-foreground">Carregando documento...</p>
        : <>
          <div className="min-h-0 overflow-auto rounded-lg border border-border bg-muted/30">
            {atual.mime.startsWith("image/") ? <img src={atual.url} alt={arquivo?.nome || "Documento"} className="mx-auto max-h-[68dvh] max-w-full object-contain" />
              : <iframe title={arquivo?.nome || "PDF"} src={atual.url} className="h-[68dvh] w-full" />}
          </div>
          <a className="inline-flex items-center gap-2 self-end text-sm font-semibold text-primary" href={atual.url} download={arquivo?.nome}><Download size={15} />Baixar arquivo</a>
        </>}
    </DialogContent>
  </Dialog>;
}
