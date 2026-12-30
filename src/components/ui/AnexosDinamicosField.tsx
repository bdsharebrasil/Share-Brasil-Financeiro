import { FileUpload, rotulosUploadPtBr } from "@/components/motion/file-upload";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertCircle, Check, FileText, Image as ImageIcon, Loader2, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { DeleteButton } from "@/components/motion/delete-button";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { cn } from "@/lib/utils";
import { userFacingMessage } from "@/lib/errors";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";

export type AnexoTipoId =
  | "comprovante"
  | "recibo"
  | "nf"
  | "boleto"
  | "demonstrativo"
  | "outro"
  | "comanda";

export interface AnexoLinha {
  id: string;
  tipo: AnexoTipoId;
  numero: string;
  url: string | null;
  file: File | null;
  storage_key?: string;
  cotista_id?: string;
  uploading?: boolean;
  uploadError?: string;
}

const TIPOS: { id: AnexoTipoId; label: string }[] = [
  { id: "comprovante", label: "COMPROVANTE" },
  { id: "recibo", label: "RECIBO" },
  { id: "nf", label: "NOTA FISCAL" },
  { id: "boleto", label: "BOLETO" },
  { id: "comanda", label: "COMANDA" },
  { id: "demonstrativo", label: "DEMONSTRATIVO" },
  { id: "outro", label: "OUTRO DOCUMENTO" },
];

export function anexoTipoLabel(id: AnexoTipoId) {
  return TIPOS.find((t) => t.id === id)?.label || id;
}

interface Props {
  anexos: AnexoLinha[];
  onChange: (next: AnexoLinha[]) => void;
  cotistas?: Array<{ id: string; label: string }>;
  uploadFile: (file: File, id: string) => Promise<string | { url: string; key: string }>;
  className?: string;
  onView?: (url: string, name?: string, type?: "pdf" | "image") => void;
  loadPreview?: (url: string, signal?: AbortSignal) => Promise<Blob>;
  allowedTypes?: AnexoTipoId[];
  maxAttachments?: number;
  heading?: string;
  accept?: string;
  maxSizeMb?: number;
  filaAnimada?: boolean;
  multipleFiles?: boolean;
  showMetadata?: boolean;
  clearAfterUpload?: boolean;
  compact?: boolean;
  hideEmptyState?: boolean;
  onBatchComplete?: (successCount: number, failureCount: number) => void;
}

function nomeArquivoAnexo(anexo: AnexoLinha, arquivoAtual: File | null) {
  if (arquivoAtual?.name) return arquivoAtual.name;
  const caminho = anexo.url?.split(/[?#]/, 1)[0];
  const nome = caminho?.split("/").pop();
  return nome || `${anexoTipoLabel(anexo.tipo)}${anexo.numero ? ` ${anexo.numero}` : ""}`;
}

function tipoArquivoAnexo(nome: string, arquivo: File | null): "pdf" | "image" | undefined {
  if (arquivo?.type === "application/pdf" || /\.pdf$/i.test(nome)) return "pdf";
  if (arquivo?.type.startsWith("image/") || /\.(avif|gif|jpe?g|png|webp)$/i.test(nome)) return "image";
  return undefined;
}

function tamanhoArquivo(bytes: number) {
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function AnexoMiniatura({
  anexo,
  onView,
  loadPreview,
}: {
  anexo: AnexoLinha;
  onView?: Props["onView"];
  loadPreview?: Props["loadPreview"];
}) {
  const arquivoAtual = anexo.url && (anexo.uploading || anexo.uploadError) ? null : anexo.file;
  const nome = nomeArquivoAnexo(anexo, arquivoAtual);
  const tipo = tipoArquivoAnexo(nome, arquivoAtual);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewIndisponivel, setPreviewIndisponivel] = useState(false);

  useEffect(() => {
    setPreviewUrl(null);
    setPreviewIndisponivel(false);
    if (tipo !== "image") return;

    const controller = new AbortController();
    let objetoUrl: string | null = null;
    const mostrarPreview = (blob: Blob) => {
      if (controller.signal.aborted) return;
      objetoUrl = URL.createObjectURL(blob);
      setPreviewUrl(objetoUrl);
    };

    if (arquivoAtual) {
      mostrarPreview(arquivoAtual);
    } else if (anexo.url && loadPreview) {
      void loadPreview(anexo.url, controller.signal)
        .then(mostrarPreview)
        .catch(() => {
          if (!controller.signal.aborted) setPreviewIndisponivel(true);
        });
    }

    return () => {
      controller.abort();
      if (objetoUrl) URL.revokeObjectURL(objetoUrl);
    };
  }, [anexo.url, arquivoAtual, loadPreview, tipo]);

  const abrirAnexo = () => {
    if (!anexo.url) return;
    if (onView) onView(anexo.url, nome, tipo);
    else window.open(anexo.url, "_blank", "noopener,noreferrer");
  };

  const metadados = arquivoAtual
    ? `${nome.split(".").pop()?.toUpperCase() || "ARQUIVO"} · ${tamanhoArquivo(arquivoAtual.size)}`
    : `${nome.split(".").pop()?.toUpperCase() || "DOCUMENTO"} · ANEXO VINCULADO`;

  return (
    <button
      type="button"
      disabled={!anexo.url || Boolean(anexo.uploading)}
      onClick={abrirAnexo}
      title={previewIndisponivel ? `${nome} · prévia indisponível; clique para abrir` : nome}
      aria-label={`Abrir ${nome}`}
      className="flex min-w-0 max-w-full flex-1 items-center gap-2 rounded-lg border border-border/70 bg-background/50 px-2 py-1.5 text-left transition-colors hover:bg-muted/40 disabled:cursor-default disabled:opacity-80"
    >
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border/60 bg-muted/40">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="size-full object-cover" />
        ) : tipo === "image" ? (
          <ImageIcon className="size-4 text-muted-foreground" />
        ) : (
          <FileText className="size-4 text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-foreground">{nome}</span>
        <span className="block truncate text-[10px] text-muted-foreground">
          {previewIndisponivel ? "Prévia indisponível · clique para abrir" : metadados}
        </span>
      </span>
    </button>
  );
}

function BotaoUploadCompacto({
  accept,
  uploading,
  uploadError,
  hasExisting,
  onUpload,
  onRetry,
  onDiscard,
}: {
  accept: string;
  uploading: boolean;
  uploadError?: string;
  hasExisting: boolean;
  onUpload: (file: File) => Promise<boolean>;
  onRetry?: () => Promise<boolean>;
  onDiscard?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [resultado, setResultado] = useState<"done" | "error" | null>(null);
  const falhou = Boolean(uploadError) || resultado === "error";
  const concluido = resultado === "done" && !falhou;

  useEffect(() => {
    if (!concluido) return;
    const timer = window.setTimeout(() => setResultado(null), 1800);
    return () => window.clearTimeout(timer);
  }, [concluido]);

  const executarUpload = async (acao: () => Promise<boolean>) => {
    setResultado(null);
    setResultado((await acao()) ? "done" : "error");
  };

  const selecionarArquivo = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const arquivo = input.files?.[0];
    input.value = "";
    if (arquivo) void executarUpload(() => onUpload(arquivo));
  };

  return (
    <div className="flex shrink-0 flex-col items-start gap-1">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={uploading}
        onChange={selecionarArquivo}
        className="sr-only"
        tabIndex={-1}
        aria-label={hasExisting ? "Substituir anexo" : "Enviar anexo"}
      />
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          aria-busy={uploading || undefined}
          onClick={() => {
            if (falhou && onRetry) void executarUpload(onRetry);
            else inputRef.current?.click();
          }}
          className="relative h-9 shrink-0 gap-2 overflow-hidden rounded-lg px-3 text-xs"
        >
          {uploading && <span aria-hidden="true" className="pointer-events-none absolute inset-0 animate-pulse bg-primary/10" />}
          <span className="relative inline-flex items-center gap-2">
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : falhou ? (
              <AlertCircle className="size-3.5 text-destructive" />
            ) : concluido ? (
              <Check className="size-3.5 text-emerald-700 dark:text-emerald-500" />
            ) : (
              <UploadCloud className="size-3.5" />
            )}
            {uploading ? "Enviando…" : falhou ? "Tentar novamente" : concluido ? "Enviado" : hasExisting ? "Substituir" : "Enviar arquivo"}
          </span>
        </Button>
        {falhou && onDiscard && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setResultado(null);
              onDiscard();
            }}
            className="size-8 shrink-0 text-muted-foreground"
            aria-label="Descartar arquivo selecionado"
            title="Descartar arquivo selecionado"
          >
            <X className="size-3.5" />
          </Button>
        )}
      </div>
      {uploadError && <p role="alert" className="max-w-52 text-[10px] text-destructive">{uploadError}</p>}
    </div>
  );
}

export default function AnexosDinamicosField({
  anexos,
  onChange,
  cotistas = [],
  uploadFile,
  className,
  onView,
  loadPreview,
  allowedTypes,
  maxAttachments = Number.POSITIVE_INFINITY,
  heading = "Documentos e anexos",
  accept,
  maxSizeMb = 10,
  filaAnimada = false,
  multipleFiles = false,
  showMetadata = true,
  clearAfterUpload = false,
  compact = false,
  hideEmptyState = false,
  onBatchComplete,
}: Props) {
  const anexosRef = useRef(anexos);
  const tiposDisponiveis = allowedTypes
    ? TIPOS.filter((tipo) => allowedTypes.includes(tipo.id))
    : TIPOS;
  const tipoPadrao = tiposDisponiveis[0]?.id ?? "outro";

  useEffect(() => {
    anexosRef.current = anexos;
  }, [anexos]);

  const updateLinha = useCallback(
    (id: string, patch: Partial<AnexoLinha>) => {
      const next = anexosRef.current.map((a) => (a.id === id ? { ...a, ...patch } : a));
      anexosRef.current = next;
      onChange(next);
    },
    [onChange],
  );

  const removeLinha = (id: string) => {
    const next = anexosRef.current.filter((a) => a.id !== id);
    anexosRef.current = next;
    onChange(next);
  };

  const addLinha = () => {
    const tiposJaUsados = new Set(anexosRef.current.map((anexo) => anexo.tipo));
    const tipo =
      tiposDisponiveis.find((item) => !tiposJaUsados.has(item.id))?.id ?? tipoPadrao;
    const next = [
      ...anexosRef.current,
      { id: crypto.randomUUID(), tipo, numero: "", url: null, file: null, uploading: false },
    ];
    anexosRef.current = next;
    onChange(next);
  };

  const handleFile = async (id: string, file: File | null): Promise<boolean> => {
    if (!file) {
      updateLinha(id, { file: null, url: null, storage_key: undefined, uploadError: undefined });
      return false;
    }
    if (anexosRef.current.find((a) => a.id === id)?.uploading) return false;
    updateLinha(id, { file, uploading: true, uploadError: undefined });
    try {
      if (!file.size || file.size > maxSizeMb * 1024 * 1024) {
        throw new Error(`Selecione um arquivo de até ${maxSizeMb} MB.`);
      }
      const uploaded = await uploadFile(file, id);
      const url = typeof uploaded === "string" ? uploaded : uploaded.url;
      const storageKey = typeof uploaded === "string" ? undefined : uploaded.key;
      updateLinha(id, { url, storage_key: storageKey, uploading: false });
      return true;
    } catch (error) {
      const mensagem = userFacingMessage(error, "Não foi possível enviar o anexo.");
      if (!filaAnimada) toast.error(mensagem);
      updateLinha(id, {
        uploading: false,
        file: filaAnimada ? file : null,
        uploadError: filaAnimada ? mensagem : undefined,
      });
      return false;
    }
  };

  const addLinhas = async (files: File[]) => {
    const slots = Math.max(0, maxAttachments - anexosRef.current.length);
    const selecionados = files.slice(0, slots);
    if (!selecionados.length) return;
    const novasLinhas = selecionados.map(() => ({
      id: crypto.randomUUID(),
      tipo: tipoPadrao,
      numero: "",
      url: null,
      file: null,
      uploading: false,
    }));
    const next = [...anexosRef.current, ...novasLinhas];
    anexosRef.current = next;
    onChange(next);
    const resultados = await Promise.all(
      novasLinhas.map((linha, index) => handleFile(linha.id, selecionados[index])),
    );
    const sucessos = resultados.filter(Boolean).length;
    const falhas = resultados.length - sucessos;
    if (clearAfterUpload) {
      const idsComSucesso = new Set<string>(
        novasLinhas.filter((_, index) => resultados[index]).map((linha) => linha.id),
      );
      const restantes = anexosRef.current.filter((linha) => !idsComSucesso.has(linha.id));
      anexosRef.current = restantes;
      onChange(restantes);
    }
    onBatchComplete?.(sucessos, falhas);
  };

  return (
    <div className={cn("w-full min-w-0 space-y-2", className)}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground">
            {heading}
          </span>
        </div>
        {!multipleFiles && anexos.length < maxAttachments && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addLinha}
            className="h-8 shrink-0 gap-1.5 rounded-lg px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar arquivo
          </Button>
        )}
      </div>

      {multipleFiles && (
        <FileUpload
          value={[]}
          multiple
          maxFiles={Math.max(0, maxAttachments - anexos.length)}
          accept={accept ?? ".pdf,.jpg,.jpeg,.png,.webp"}
          disabled={anexos.length >= maxAttachments}
          title="Adicionar vários arquivos"
          description="Selecione ou arraste vários documentos"
          browseLabel="Escolher arquivos"
          labels={rotulosUploadPtBr}
          className="space-y-1.5"
          classNames={{
            dropzone: cn("rounded-xl", compact && "min-h-0 px-3.5 py-2.5"),
          }}
          onFilesAdded={(_, files) => {
            void addLinhas(files);
          }}
        />
      )}

      {!anexos.length && !hideEmptyState && (
        <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
          Nenhum arquivo adicionado.
        </div>
      )}

      <div className="w-full min-w-0 space-y-2">
        {anexos.map((a) => (
          <div
            key={a.id}
            className="w-full min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card/50 p-3 shadow-sm sm:p-3"
          >
            <div
              className={cn(
                "grid w-full min-w-0 grid-cols-1 items-stretch gap-3",
                showMetadata &&
                  (filaAnimada
                    ? cotistas.length > 0
                      ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                      : "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                    : cotistas.length > 0
                      ? "sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)_auto]"
                      : "sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto]"),
              )}
            >
              {showMetadata && (
                <div className="min-w-0 w-full">
                  <SearchableCombobox
                    items={tiposDisponiveis}
                    value={a.tipo}
                    onChange={(id) =>
                      updateLinha(a.id, { tipo: (id as AnexoTipoId) || tipoPadrao })
                    }
                    placeholder="Tipo..."
                    searchPlaceholder="Buscar tipo..."
                    className="h-10 w-full text-sm lg:h-9"
                  />
                </div>
              )}
              {showMetadata && cotistas.length > 0 && (
                <div className="w-full min-w-0">
                  <SearchableCombobox
                    items={[{ id: "__todos__", label: "Todos os cotistas da aeronave" }, ...cotistas]}
                    value={a.cotista_id || "__todos__"}
                    onChange={(id) =>
                      updateLinha(a.id, {
                        cotista_id: id && id !== "__todos__" ? id : undefined,
                      })
                    }
                    placeholder="Todos os cotistas..."
                    searchPlaceholder="Buscar cotista..."
                    className="h-10 w-full text-sm lg:h-9"
                  />
                </div>
              )}
              {showMetadata && (
                <input
                  value={a.numero}
                  onChange={(e) => updateLinha(a.id, { numero: e.target.value })}
                  placeholder="Nº do documento (opcional)"
                  className="h-10 w-full min-w-0 rounded-lg border border-border bg-background/50 px-3 text-sm outline-none focus:border-primary/60 lg:h-9"
                />
              )}
              {filaAnimada && (
                <div className="flex items-center justify-end">
                  <DeleteButton
                    disabled={a.uploading}
                    onDelete={() => removeLinha(a.id)}
                    labels={{
                      delete: "Excluir anexo",
                      confirm: "Confirmar exclusão",
                      cancel: "Cancelar",
                      deleting: "Excluindo",
                      deleted: "Excluído",
                    }}
                    className="shrink-0"
                  />
                </div>
              )}
              <div className={cn("w-full min-w-0", filaAnimada && "sm:col-span-full")}>
                {filaAnimada ? (
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <AnexoMiniatura anexo={a} onView={onView} loadPreview={loadPreview} />
                    <BotaoUploadCompacto
                      accept={accept ?? ".pdf,.jpg,.jpeg,.png,.webp"}
                      uploading={Boolean(a.uploading)}
                      uploadError={a.uploadError}
                      hasExisting={Boolean(a.url)}
                      onUpload={(arquivo) => handleFile(a.id, arquivo)}
                      onRetry={() => (a.file ? handleFile(a.id, a.file) : Promise.resolve(false))}
                      onDiscard={a.uploadError ? () => updateLinha(a.id, { file: null, uploadError: undefined }) : undefined}
                    />
                  </div>
                ) : (
                  <AnexosDinamicos
                    file={a.file}
                    onFileChange={(file) => void handleFile(a.id, file)}
                    uploading={Boolean(a.uploading)}
                    existingUrl={a.url}
                    onView={onView}
                    label="Arquivo"
                    compact
                    className="w-full min-w-0"
                    accept={accept}
                    maxSizeMb={maxSizeMb}
                  />
                )}
              </div>
              {!filaAnimada && (
                <div className="flex min-w-0 items-end justify-end sm:pb-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={a.uploading}
                    onClick={() => removeLinha(a.id)}
                    className="h-8 w-8 shrink-0 text-rose-700 dark:text-rose-500"
                    title="Remover linha"
                    aria-label="Remover anexo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
