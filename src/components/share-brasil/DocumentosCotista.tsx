import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Eye, FolderOpen, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { CATEGORIAS } from "@/components/agenda/AnexosIntegrados";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FolderCard } from "@/components/ui/folder-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import VisualizadorArquivoPerfil, {
  type ArquivoPerfil,
} from "@/components/VisualizadorArquivoPerfil";
import {
  enviarDocumentoCliente,
  excluirDocumentoCliente,
  type ClienteShare,
} from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

const FORMATOS_ACEITOS = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx";
const TAMANHO_MAX_MB = 10;

function formatarTamanho(bytes?: number | null) {
  if (!bytes) return "Tamanho não informado";
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function DocumentosCotista({
  clienteId,
  documentos,
  aoAtualizar,
  aoSucesso,
  aoErro,
}: {
  clienteId: string;
  documentos: ClienteShare[];
  aoAtualizar: () => void;
  aoSucesso: (mensagem: string) => void;
  aoErro: (mensagem: string) => void;
}) {
  const [categoria, setCategoria] = useState(CATEGORIAS[0].value);
  const [dialogoAberto, setDialogoAberto] = useState(false);
  const [pastaAberta, setPastaAberta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null);
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Agrupa apenas as categorias que já possuem documentos criados
  const pastas = [
    ...CATEGORIAS.map((cat) => ({
      value: cat.value,
      label: cat.label,
      itens: documentos.filter((doc) => doc.categoria === cat.value),
    })),
    {
      value: "geral",
      label: "Geral",
      itens: documentos.filter(
        (doc) => !CATEGORIAS.some((cat) => cat.value === doc.categoria),
      ),
    },
  ].filter((grupo) => grupo.itens.length > 0);

  const pastaAtiva = pastas.some((p) => p.value === pastaAberta) ? pastaAberta : null;
  const pastaSelecionada = pastas.find((p) => p.value === pastaAtiva) ?? null;

  async function processarArquivos(lista: FileList | File[]) {
    const arquivos = Array.from(lista);
    if (!arquivos.length || enviando) return;

    setEnviando(true);
    let sucessos = 0;
    let falhas = 0;

    await Promise.all(
      arquivos.map(async (arquivo) => {
        try {
          if (!arquivo.size || arquivo.size > TAMANHO_MAX_MB * 1024 * 1024) {
            throw new Error(`Tamanho máximo de ${TAMANHO_MAX_MB} MB.`);
          }
          await enviarDocumentoCliente(clienteId, arquivo, categoria);
          sucessos += 1;
        } catch {
          falhas += 1;
        }
      }),
    );

    setEnviando(false);
    if (inputRef.current) inputRef.current.value = "";

    if (sucessos) {
      setPastaAberta(categoria);
      if (!falhas) setDialogoAberto(false);
      aoSucesso(
        sucessos === 1
          ? "Documento adicionado à pasta do cotista."
          : `${sucessos} documentos adicionados à pasta do cotista.`,
      );
      aoAtualizar();
    }
    if (falhas) {
      aoErro(
        falhas === 1
          ? `Não foi possível enviar 1 arquivo (limite de ${TAMANHO_MAX_MB} MB).`
          : `Não foi possível enviar ${falhas} arquivos (limite de ${TAMANHO_MAX_MB} MB).`,
      );
    }
  }

  function aoSelecionarInput(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      void processarArquivos(e.target.files);
    }
  }

  function aoSoltar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files?.length) {
      void processarArquivos(e.dataTransfer.files);
    }
  }

  function abrir(doc: ClienteShare) {
    setArquivoAberto({
      url: `/api/sharebrasil/cotistas/documentos/${encodeURIComponent(doc.id)}/arquivo`,
      nome: String(doc.nome_arquivo || "Documento"),
      pessoal: true,
    });
  }

  async function excluir(id: string) {
    try {
      await excluirDocumentoCliente(clienteId, id);
      setConfirmarExclusao(null);
      aoSucesso("Documento excluído da pasta.");
      aoAtualizar();
    } catch (e) {
      aoErro(userFacingMessage(e, "Não foi possível excluir o documento."));
    }
  }

  function alternarPasta(valor: string) {
    setConfirmarExclusao(null);
    setPastaAberta((atual) => {
      const proximo = atual === valor ? null : valor;
      if (proximo && CATEGORIAS.some((c) => c.value === proximo)) {
        setCategoria(proximo);
      }
      return proximo;
    });
  }

  return (
    <section className="grid gap-4" aria-label="Pasta de documentos do cotista">
      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => setDialogoAberto(true)}
          disabled={enviando}
          className="h-10 gap-2 text-xs"
        >
          <Plus size={14} /> Adicionar documento
        </Button>
      </div>

      {/* Pastas ou estado vazio */}
      {pastas.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-border bg-card px-4 py-8 text-center">
          <strong className="text-sm text-foreground">Nenhum documento adicionado</strong>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Use “Adicionar documento” para enviar o primeiro arquivo.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-semibold text-muted-foreground">
              {pastaSelecionada
                ? "Clique na pasta novamente ou em fechar para recolher"
                : "Clique em uma pasta para visualizar os documentos"}
            </span>
            <span className="text-[11px] font-bold text-muted-foreground">
              {pastas.length} {pastas.length === 1 ? "pasta" : "pastas"} · {documentos.length}{" "}
              {documentos.length === 1 ? "arquivo" : "arquivos"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {pastas.map((pasta) => {
              const ultimoArquivo = String(pasta.itens[0]?.nome_arquivo || "Documentos anexados");
              const aberta = pastaAtiva === pasta.value;
              return (
                <FolderCard
                  key={pasta.value}
                  name={pasta.label}
                  description={aberta ? "Pasta aberta" : ultimoArquivo}
                  count={pasta.itens.length}
                  selected={aberta}
                  isOpen={aberta}
                  onClick={() => alternarPasta(pasta.value)}
                  className="min-h-[132px] p-3"
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Conteúdo apenas da pasta selecionada */}
      {pastaSelecionada && (
        <div className="overflow-hidden rounded-xl border border-primary/40 bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary/[0.04] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <FolderOpen size={16} className="text-primary" />
              <strong className="text-sm text-foreground">{pastaSelecionada.label}</strong>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
                {pastaSelecionada.itens.length}{" "}
                {pastaSelecionada.itens.length === 1 ? "arquivo" : "arquivos"}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPastaAberta(null);
                setConfirmarExclusao(null);
              }}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <X size={13} /> Fechar pasta
            </Button>
          </div>

          <ul className="m-0 divide-y divide-border p-0">
            {pastaSelecionada.itens.map((doc) => {
              return (
                <li
                  key={doc.id}
                  className="flex min-w-0 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-foreground">
                      {doc.nome_arquivo}
                    </strong>
                    <small className="mt-0.5 block text-[11px] text-muted-foreground">
                      {formatarTamanho(doc.tamanho_arquivo)}
                    </small>
                  </span>

                  {confirmarExclusao === doc.id ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-destructive">Excluir arquivo?</span>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => setConfirmarExclusao(null)}
                      >
                        Não
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="h-8 text-xs"
                        onClick={() => void excluir(doc.id)}
                      >
                        Sim, excluir
                      </Button>
                    </span>
                  ) : (
                    <span className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 gap-2 text-xs"
                        onClick={() => abrir(doc)}
                      >
                        <Eye size={14} /> Abrir / visualizar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 gap-2 text-xs text-destructive"
                        onClick={() => setConfirmarExclusao(doc.id)}
                      >
                        <Trash2 size={14} /> Excluir
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="m-0 text-[11px] text-muted-foreground">
        Formatos aceitos: PDF, imagens, Word e Excel. Tamanho máximo de 10 MB por arquivo.
      </p>

      <Dialog
        open={dialogoAberto}
        onOpenChange={(aberto) => {
          if (!enviando) setDialogoAberto(aberto);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Adicionar documento do cotista</DialogTitle>
            <DialogDescription>
              Selecione o tipo e envie um ou vários arquivos.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid min-w-0 gap-1.5">
              <span className="text-xs font-bold text-foreground">Tipo de documento</span>
              <Select
                value={categoria}
                onValueChange={setCategoria}
                disabled={enviando}
              >
                <SelectTrigger
                  aria-label="Tipo de documento"
                  className="h-10 w-full bg-card text-sm font-normal"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div
              role="button"
              tabIndex={0}
              aria-disabled={enviando}
              onClick={() => !enviando && inputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !enviando) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!enviando) setArrastando(true);
              }}
              onDragLeave={() => setArrastando(false)}
              onDrop={aoSoltar}
              className={`flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
                arrastando
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
              } ${enviando ? "pointer-events-none opacity-70" : ""}`}
            >
              {enviando ? (
                <Loader2 size={28} className="animate-spin text-primary" />
              ) : (
                <Upload size={28} className="text-primary" />
              )}
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {enviando ? "Enviando documentos..." : "Arraste os arquivos aqui"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ou clique para selecionar vários documentos
                </p>
              </div>
              <span className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground">
                Escolher arquivos
              </span>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={FORMATOS_ACEITOS}
                onChange={aoSelecionarInput}
                className="hidden"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={enviando}
              onClick={() => setDialogoAberto(false)}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VisualizadorArquivoPerfil
        arquivo={arquivoAberto}
        onClose={() => setArquivoAberto(null)}
      />
    </section>
  );
}