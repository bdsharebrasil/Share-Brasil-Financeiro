import { ChangeEvent, useRef, useState } from "react";
import { Eye, Trash2, Upload } from "lucide-react";
import { CATEGORIAS } from "@/components/agenda/AnexosIntegrados";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  carregarDocumentoCliente,
  enviarDocumentoCliente,
  excluirDocumentoCliente,
  type ClienteShare,
} from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";

const TAMANHO_MAXIMO = 10 * 1024 * 1024;
const FORMATOS_ACEITOS = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx";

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
  const [enviando, setEnviando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null);
  const inputArquivo = useRef<HTMLInputElement>(null);

  async function enviar(event: ChangeEvent<HTMLInputElement>) {
    const arquivo = event.target.files?.[0];
    event.target.value = "";
    if (!arquivo) return;
    if (arquivo.size > TAMANHO_MAXIMO) {
      aoErro("O arquivo deve ter no máximo 10 MB.");
      return;
    }

    setEnviando(true);
    try {
      await enviarDocumentoCliente(clienteId, arquivo, categoria);
      aoSucesso("Documento adicionado à pasta do cotista.");
      aoAtualizar();
    } catch (e) {
      aoErro(userFacingMessage(e, "Não foi possível enviar o documento."));
    } finally {
      setEnviando(false);
    }
  }

  async function abrir(id: string) {
    try {
      const blob = await carregarDocumentoCliente(clienteId, id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      aoErro(userFacingMessage(e, "Não foi possível abrir o documento."));
    }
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

  return (
    <section className="grid gap-5" aria-label="Pasta de documentos do cotista">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-background/60 p-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="m-0 max-w-2xl text-xs leading-5 text-muted-foreground">
          Adicione cartão CNPJ, comprovante de endereço e outros documentos do cotista.
          Os arquivos ficam disponíveis para consulta nesta pasta.
        </p>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
          <div className="grid gap-1 text-xs font-bold text-muted-foreground">
            <span>Tipo de documento</span>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger aria-label="Tipo de documento" className="h-10 min-w-52 text-sm font-normal">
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
          <Button
            type="button"
            onClick={() => inputArquivo.current?.click()}
            disabled={enviando}
            className="h-10 gap-2 text-xs"
          >
            <Upload size={14} /> {enviando ? "Enviando..." : "Adicionar documento"}
          </Button>
          <input
            ref={inputArquivo}
            className="sr-only"
            type="file"
            accept={FORMATOS_ACEITOS}
            onChange={enviar}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <strong className="text-sm text-foreground">Arquivos adicionados</strong>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold text-primary">
            {documentos.length} {documentos.length === 1 ? "arquivo" : "arquivos"}
          </span>
        </div>

        {documentos.length === 0 ? (
          <div className="grid place-items-center px-4 py-10 text-center">
            <strong className="text-sm text-foreground">Nenhum documento adicionado</strong>
            <p className="mb-0 mt-1 text-xs text-muted-foreground">
              Escolha o tipo e use “Adicionar documento” para começar.
            </p>
          </div>
        ) : (
          <ul className="m-0 divide-y divide-border p-0">
            {documentos.map((doc) => {
              const ehImagem = String(doc.tipo_arquivo ?? "").startsWith("image/");
              const rotuloCategoria =
                CATEGORIAS.find((item) => item.value === doc.categoria)?.label ?? "Geral";
              return (
                <li
                  key={doc.id}
                  className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-extrabold text-primary"
                  >
                    {ehImagem ? "IMG" : "DOC"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-foreground">
                      {doc.nome_arquivo}
                    </strong>
                    <small className="mt-1 block text-[11px] text-muted-foreground">
                      {rotuloCategoria} · {formatarTamanho(doc.tamanho_arquivo)}
                    </small>
                  </span>

                  {confirmarExclusao === doc.id ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-bold text-destructive">Excluir arquivo?</span>
                      <Button type="button" variant="outline" className="h-8 text-xs" onClick={() => setConfirmarExclusao(null)}>
                        Não
                      </Button>
                      <Button type="button" variant="destructive" className="h-8 text-xs" onClick={() => void excluir(doc.id)}>
                        Sim, excluir
                      </Button>
                    </span>
                  ) : (
                    <span className="flex gap-2">
                      <Button type="button" variant="outline" className="h-8 gap-2 text-xs" onClick={() => void abrir(doc.id)}>
                        <Eye size={14} /> Abrir / visualizar
                      </Button>
                      <Button type="button" variant="outline" className="h-8 gap-2 text-xs text-destructive" onClick={() => setConfirmarExclusao(doc.id)}>
                        <Trash2 size={14} /> Excluir
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="m-0 text-[11px] text-muted-foreground">
        Formatos aceitos: PDF, imagens, Word e Excel. Tamanho máximo de 10 MB por arquivo.
      </p>
    </section>
  );
}
