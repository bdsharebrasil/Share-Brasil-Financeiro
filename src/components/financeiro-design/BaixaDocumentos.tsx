import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { carregarDocumentoFinanceiro } from '@/lib/financeiro-share-api';
import { arquivoShareHospedadoPublicamente } from '@/lib/documentos-financeiros';
import { userFacingMessage } from '@/lib/errors';
import { rotuloFinanceiro } from '@/lib/rotulos-financeiros';
import './baixa-dialog.css';
import { AirplaneLoader as Loader2 } from '@/components/ui/airplane-loader';

type Documento = { url: string; nome: string; numero?: string | null; responsaveis?: string[] };
const titulo = (doc: Documento) => [rotuloFinanceiro(doc.nome), doc.numero].filter(Boolean).join(' · ');

/** A baixa mostra apenas ícones; o arquivo protegido é carregado ao abrir. */
export function BaixaDocumentos({
  documentos,
  disabled = false,
  compact = false,
}: {
  documentos: Documento[];
  disabled?: boolean;
  compact?: boolean;
}) {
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
    const hospedadoPublicamente = arquivoShareHospedadoPublicamente(selecionado.url);
    if (hospedadoPublicamente) {
      setArquivo(hospedadoPublicamente);
      return () => controller.abort();
    }

    carregarDocumentoFinanceiro(selecionado.url, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setArquivo({ url: objectUrl, tipo: blob.type });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setErro(userFacingMessage(error, 'Não foi possível abrir o anexo.'));
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selecionado, tentativa]);

  if (!documentos.length) return null;
  return (
    <>
      <section className="min-w-0 space-y-2" aria-label="Anexos do lançamento">
        <h3 className="baixa-rotulo text-[10px] font-semibold uppercase tracking-[.12em] text-white/60">
          Anexos do lançamento ({documentos.length})
        </h3>
        <ul className={`grid min-w-0 gap-2 ${compact ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
          {documentos.map((doc) => (
            <li key={doc.url} className="min-w-0">
              <button
                type="button"
                className="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition hover:border-white/25 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={disabled}
                onClick={() => {
                  setArquivo(null);
                  setErro('');
                  setSelecionado(doc);
                }}
                title={`Abrir ${titulo(doc)}`}
              >
                <FileText size={15} className="shrink-0 text-white/70" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-xs font-semibold text-white/95">{titulo(doc)}</strong>
                  {Boolean(doc.responsaveis?.length) && (
                    <small className="mt-0.5 block truncate text-[10px] text-white/55">
                      {doc.responsaveis!.join(', ')}
                    </small>
                  )}
                </span>
                <ExternalLink size={13} className="shrink-0 text-white/50" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Dialog open={Boolean(selecionado)} onOpenChange={(open) => { if (!open) setSelecionado(null); }}>
        <DialogContent className="despesas-theme flex max-h-[90dvh] w-[calc(100vw-1rem)] max-w-3xl flex-col gap-3 overflow-hidden border-border bg-card p-4 text-foreground">
          <DialogHeader className="min-w-0 pr-7 text-left">
            <DialogTitle className="break-words text-sm font-semibold">
              {selecionado ? titulo(selecionado) : 'Anexo'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selecionado?.responsaveis?.join(', ') || 'Documento do lançamento'}
            </DialogDescription>
          </DialogHeader>
          {erro ? (
            <div role="alert" className="space-y-3 text-sm">
              <p>{erro}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setTentativa((value) => value + 1)}>
                Tentar novamente
              </Button>
            </div>
          ) : !arquivo ? (
            <p role="status" className="flex items-center gap-2 py-8 text-sm">
              <Loader2 size={16} className="animate-spin" />
              Carregando documento…
            </p>
          ) : (
            <>
              <div className="min-h-0 overflow-auto rounded-md border border-border bg-muted/30">
                {arquivo.tipo.startsWith('image/') ? (
                  <img
                    src={arquivo.url}
                    alt={selecionado ? titulo(selecionado) : 'Anexo'}
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-[65dvh] max-w-full object-contain"
                  />
                ) : arquivo.tipo === 'application/pdf' ? (
                  <iframe src={arquivo.url} title="Documento em PDF" referrerPolicy="no-referrer" className="h-[65dvh] w-full" />
                ) : (
                  <p className="p-4 text-sm">Abra o arquivo em outra aba para visualizar.</p>
                )}
              </div>
              <a
                href={arquivo.url}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                className="inline-flex items-center gap-1.5 self-end text-xs font-semibold text-primary"
              >
                <ExternalLink size={14} />
                Abrir em nova aba
              </a>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}