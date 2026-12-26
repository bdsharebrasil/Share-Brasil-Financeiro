import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import AnexosDinamicosField, { type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { Label } from "@/components/ui/label";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { tipoAnexoLancamentoPermitido } from "@/lib/documentos-financeiros";
import type { ContaBancaria } from "@/lib/financeiro-share-api";
import type { CotistaAeronave } from "@/lib/colaborador-api";
import { opcoesFormaPagamento } from "@/data/opcoes";
import { ACEITOS_DOCUMENTOS_FINANCEIROS, LIMITE_DOCUMENTO_FINANCEIRO, TIPOS_DOCUMENTAIS_HOLDING } from "./lancamento-cotista-utils";
import type { OpcaoEdicao } from "./LancamentosDespesaCotista";

export function CamposHoldingCotista({
  aporte,
  categorias,
  categoriaId,
  onCategoriaChange,
  fornecedores,
  fornecedorId,
  onFornecedorChange,
  tipoMovimento,
  onTipoMovimentoChange,
}: {
  aporte: boolean;
  categorias: OpcaoEdicao[];
  categoriaId: string;
  onCategoriaChange: (id: string) => void;
  fornecedores: OpcaoEdicao[];
  fornecedorId: string;
  onFornecedorChange: (id: string) => void;
  tipoMovimento: "APORTE" | "DESPESA";
  onTipoMovimentoChange: (tipo: "APORTE" | "DESPESA") => void;
}) {
  return (
    <>
      {aporte ? (
        <div className="min-w-0 space-y-2">
          <Label>Categoria do aporte</Label>
          <div className="flex h-12 items-center rounded-xl border border-border bg-muted/20 px-3 text-sm font-semibold">
            ENTRADA BANCARIA · APORTE CLIENTE
          </div>
        </div>
      ) : (
        <div className="min-w-0 space-y-2">
          <Label htmlFor="lancamento-categoria">
            Categoria <span className="text-primary">*</span>
          </Label>
          <SearchableCombobox
            id="lancamento-categoria"
            items={categorias.map((categoria) => ({ id: categoria.id, label: categoria.label }))}
            value={categoriaId}
            onChange={onCategoriaChange}
            placeholder="Selecione a categoria"
            searchPlaceholder="Buscar categoria..."
            className="h-12 rounded-xl"
            popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
          />
        </div>
      )}
      <div className="min-w-0 space-y-2">
        <Label htmlFor="lancamento-fornecedor">Fornecedor</Label>
        <SearchableCombobox
          id="lancamento-fornecedor"
          items={fornecedores}
          value={fornecedorId}
          onChange={onFornecedorChange}
          placeholder="Selecione um fornecedor (opcional)"
          searchPlaceholder="Buscar fornecedor..."
          clearable
          className="h-12 rounded-xl"
          popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
        />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor="lancamento-fluxo">Tipo de movimentação</Label>
        <Select value={tipoMovimento} onValueChange={(value) => onTipoMovimentoChange(value as "APORTE" | "DESPESA")}>
          <SelectTrigger id="lancamento-fluxo" className="h-12 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="despesas-theme despesa-dialog financeiro-cotista-tipografia">
            <SelectItem value="DESPESA">Saída · despesa da Holding</SelectItem>
            <SelectItem value="APORTE">Entrada · aporte dos sócios</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

export function DocumentosHoldingCotista({
  anexos,
  onAnexosChange,
  comprovante,
  onComprovanteChange,
}: {
  anexos: AnexoLinha[];
  onAnexosChange: (anexos: AnexoLinha[]) => void;
  comprovante: File | null;
  onComprovanteChange: (arquivo: File | null) => void;
}) {
  return (
    <section className="min-w-0 space-y-4 border-t border-border pt-5" aria-label="Documento e comprovante do movimento da Holding">
      <div>
        <h3 className="text-base font-semibold">Documento e comprovante</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Arquivos do próprio movimento do caixa Holding; não exigem vínculo com cliente ou cotista.
        </p>
      </div>
      <div className="grid min-w-0 gap-4">
        <AnexosDinamicosField
          anexos={anexos}
          onChange={onAnexosChange}
          allowedTypes={TIPOS_DOCUMENTAIS_HOLDING}
          maxAttachments={TIPOS_DOCUMENTAIS_HOLDING.length}
          heading="Documento e identificação"
          accept={ACEITOS_DOCUMENTOS_FINANCEIROS}
          maxSizeMb={20}
          uploadFile={async (file, id) => {
            if (!tipoAnexoLancamentoPermitido(file) || file.size > LIMITE_DOCUMENTO_FINANCEIRO) {
              throw new Error("Selecione um PDF ou imagem compatível de até 20 MB.");
            }
            const uploaded = await enviarAnexoDocumentoSaida(file, file.name, {
              origem: "lancamento",
              documentoId: id,
            });
            return uploaded.url;
          }}
        />
        <AnexosDinamicos
          file={comprovante}
          onFileChange={(file) => {
            if (file && (!tipoAnexoLancamentoPermitido(file) || file.size > LIMITE_DOCUMENTO_FINANCEIRO)) {
              toast.error("Selecione um PDF ou imagem compatível de até 20 MB.");
              return;
            }
            onComprovanteChange(file);
          }}
          accept={ACEITOS_DOCUMENTOS_FINANCEIROS}
          maxSizeMb={20}
          label="Comprovante do pagamento/recebimento"
          description="PDF ou imagem · até 20 MB"
        />
      </div>
    </section>
  );
}

export function ResponsavelHoldingCotista({
  holdings,
  holdingId,
  onHoldingChange,
  ehDespesa,
  pagoDiretamente,
  onPagoDiretamenteChange,
  socios,
  socioAporteId,
  onSocioAporteChange,
  contasBancarias,
  contaBancariaId,
  onContaBancariaChange,
  formaPagamento,
  onFormaPagamentoChange,
  socioAporteNome,
}: {
  holdings: Array<{ id: string; nome: string }>;
  holdingId: string;
  onHoldingChange: (id: string) => void;
  ehDespesa: boolean;
  pagoDiretamente: boolean;
  onPagoDiretamenteChange: (pago: boolean) => void;
  socios: CotistaAeronave[];
  socioAporteId: string;
  onSocioAporteChange: (id: string) => void;
  contasBancarias: ContaBancaria[];
  contaBancariaId: string;
  onContaBancariaChange: (id: string) => void;
  formaPagamento: string;
  onFormaPagamentoChange: (forma: string) => void;
  socioAporteNome?: string;
}) {
  return (
    <section className="min-w-0 space-y-4 border-t border-border pt-5">
      <h3 className="text-base font-semibold">Responsável pelo pagamento</h3>
      <div className="space-y-2">
        <Label htmlFor="lancamento-holding">Holding</Label>
        <SearchableCombobox
          id="lancamento-holding"
          items={holdings.map((holding) => ({ id: holding.id, label: holding.nome }))}
          value={holdingId}
          onChange={onHoldingChange}
          placeholder="Selecione a Holding"
          searchPlaceholder="Buscar Holding..."
          className="h-12 rounded-xl"
          popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
        />
      </div>
      {ehDespesa && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4">
          <div className="min-w-0">
            <Label htmlFor="lancamento-direto" className="text-sm leading-relaxed">
              Pago diretamente pelo sócio?
            </Label>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Ative quando a despesa foi paga fora da conta da Holding.
            </p>
          </div>
          <Switch
            id="lancamento-direto"
            checked={pagoDiretamente}
            onCheckedChange={onPagoDiretamenteChange}
            className="mt-1 shrink-0"
          />
        </div>
      )}
      {!ehDespesa && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="lancamento-socio-aporte">Sócio que depositou</Label>
            <SearchableCombobox
              id="lancamento-socio-aporte"
              items={socios.map((cotista) => ({ id: cotista.id, label: cotista.nome }))}
              value={socioAporteId}
              onChange={onSocioAporteChange}
              placeholder="Selecione o sócio"
              searchPlaceholder="Buscar sócio..."
              className="h-12 rounded-xl"
              popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lancamento-conta-aporte">Conta bancária</Label>
            <SearchableCombobox
              id="lancamento-conta-aporte"
              items={contasBancarias.map((conta) => ({
                id: conta.id,
                label: [conta.banco, conta.nome, conta.numero_conta].filter(Boolean).join(" · "),
              }))}
              value={contaBancariaId}
              onChange={onContaBancariaChange}
              placeholder="Selecione a conta"
              searchPlaceholder="Buscar conta..."
              className="h-12 rounded-xl"
              popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="lancamento-forma-pagamento-aporte">Forma de pagamento</Label>
            <SearchableCombobox
              id="lancamento-forma-pagamento-aporte"
              items={opcoesFormaPagamento}
              value={formaPagamento}
              onChange={onFormaPagamentoChange}
              placeholder="Selecione a forma de pagamento"
              searchPlaceholder="Buscar forma..."
              className="h-12 rounded-xl"
              popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
            />
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary/[.04] p-3 text-sm sm:col-span-2">
            O aporte será registrado como entrada de 100% para{" "}
            <strong>{socioAporteNome || "o sócio selecionado"}</strong>.
          </div>
        </div>
      )}
    </section>
  );
}
