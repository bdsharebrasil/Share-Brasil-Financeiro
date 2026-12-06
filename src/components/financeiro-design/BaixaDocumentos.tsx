import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { carregarDocumentoFinanceiro } from '@/lib/financeiro-share-api';
import { userFacingMessage } from '@/lib/errors';
import { rotuloFinanceiro } from '@/lib/rotulos-financeiros';
import './baixa-dialog.css';
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type Documento = { url: string; nome: string; numero?: string | null; responsaveis?: string[] };
const titulo = (doc: Documento) => [rotuloFinanceiro(doc.nome), doc.numero].filter(Boolean).join(' · ');

/** A baixa mostra apenas ícones; o arquivo protegido é carregado ao abrir. */
export function BaixaDocumentos({ documentos, disabled = false }: { documentos: Documento[]; disabled?: boolean }) {
  const [selecionado, setSelecionado] = useState<Documento | null>(null);
  const [arquivo, setArquivo] = useState<{ url: string; tipo: string } | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!selecionado) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setArquivo(null);
    setErro('');
    carregarDocumentoFinanceiro(selecionado.url, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setArquivo({ url: objectUrl, tipo: blob.type });
    }).catch(error => {
      if (!controller.signal.aborted) setErro(userFacingMessage(error, 'Não foi possível abrir o anexo.'));
    });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [selecionado, tentativa]);

  if (!documentos.length) return null;
  return <>
    <section className="min-w-0 space-y-1.5" aria-label="Anexos do lançamento">
      <h3 className="baixa-rotulo">Anexos do lançamento ({documentos.length})</h3>
      <ul className="baixa-documentos">{documentos.map(doc => <li key={doc.url} className="min-w-0">
        <button type="button" className="baixa-documento" disabled={disabled} onClick={() => { setArquivo(null); setErro(''); setSelecionado(doc); }} title={`Abrir ${titulo(doc)}`}>
          <FileText size={15} aria-hidden="true" /><span><strong>{titulo(doc)}</strong>{Boolean(doc.responsaveis?.length) && <small>{doc.responsaveis!.join(', ')}</small>}</span><ExternalLink size={13} aria-hidden="true" />
        </button>
      </li>)}</ul>
    </section>
    <Dialog open={Boolean(selecionado)} onOpenChange={open => { if (!open) setSelecionado(null); }}>
      <DialogContent className="despesas-theme flex max-h-[90dvh] w-[calc(100vw-1rem)] max-w-3xl flex-col gap-3 overflow-hidden border-border bg-card p-4 text-foreground">
        <DialogHeader className="min-w-0 pr-7 text-left">
          <DialogTitle className="break-words text-sm font-semibold">{selecionado ? titulo(selecionado) : 'Anexo'}</DialogTitle>
          <DialogDescription className="text-xs">{selecionado?.responsaveis?.join(', ') || 'Documento do lançamento'}</DialogDescription>
        </DialogHeader>
        {erro ? <div role="alert" className="space-y-3 text-sm"><p>{erro}</p><Button type="button" variant="outline" size="sm" onClick={() => setTentativa(value => value + 1)}>Tentar novamente</Button></div>
          : !arquivo ? <p role="status" className="flex items-center gap-2 py-8 text-sm"><Loader2 size={16} className="animate-spin" />Carregando documento…</p>
          : <>
            <div className="min-h-0 overflow-auto rounded-md border border-border bg-muted/30">
              {arquivo.tipo.startsWith('image/') ? <img src={arquivo.url} alt={selecionado ? titulo(selecionado) : 'Anexo'} className="mx-auto max-h-[65dvh] max-w-full object-contain" />
                : arquivo.tipo === 'application/pdf' ? <iframe src={arquivo.url} title="Documento em PDF" className="h-[65dvh] w-full" /> : <p className="p-4 text-sm">Abra o arquivo em outra aba para visualizar.</p>}
            </div>
            <a href={arquivo.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 self-end text-xs font-semibold text-primary"><ExternalLink size={14} />Abrir em nova aba</a>
          </>}
      </DialogContent>
    </Dialog>
  </>;
}
