import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { CotistaAeronave } from "@/lib/colaborador-api";

export function CamposClienteCotista({
  categorias,
  categoriaId,
  onCategoriaChange,
  fluxo,
  onFluxoChange,
}: {
  categorias: Array<{ id: string; nome: string }>;
  categoriaId: string;
  onCategoriaChange: (id: string) => void;
  fluxo: "SAIDA" | "ENTRADA";
  onFluxoChange: (fluxo: "SAIDA" | "ENTRADA") => void;
}) {
  return (
    <>
      <div className="min-w-0 space-y-2">
        <Label htmlFor="lancamento-categoria">
          Categoria <span className="text-primary">*</span>
        </Label>
        <SearchableCombobox
          id="lancamento-categoria"
          items={categorias.map((categoria) => ({ id: categoria.id, label: categoria.nome }))}
          value={categoriaId}
          onChange={onCategoriaChange}
          placeholder="Selecione a categoria"
          searchPlaceholder="Buscar categoria..."
          className="h-12 rounded-xl"
          popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
        />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor="lancamento-fluxo">Tipo de movimentação</Label>
        <Select value={fluxo} onValueChange={(value) => onFluxoChange(value as "SAIDA" | "ENTRADA")}>
          <SelectTrigger id="lancamento-fluxo" className="h-12 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="despesas-theme despesa-dialog financeiro-cotista-tipografia">
            <SelectItem value="SAIDA">Saída · despesa</SelectItem>
            <SelectItem value="ENTRADA">Entrada · aporte / reembolso</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

export function ResponsavelClienteCotista({
  cotistas,
  pagadorId,
  onPagadorChange,
  pagoDiretamente,
  onPagoDiretamenteChange,
}: {
  cotistas: CotistaAeronave[];
  pagadorId: string;
  onPagadorChange: (id: string) => void;
  pagoDiretamente: boolean;
  onPagoDiretamenteChange: (pago: boolean) => void;
}) {
  return (
    <section className="min-w-0 space-y-4 border-t border-border pt-5">
      <h3 className="text-base font-semibold">Responsável pelo pagamento</h3>
      <div className="space-y-2">
        <Label htmlFor="lancamento-pagador">Pagador / responsável</Label>
        <SearchableCombobox
          id="lancamento-pagador"
          items={cotistas.map((cotista) => ({ id: cotista.id, label: cotista.nome }))}
          value={pagadorId}
          onChange={onPagadorChange}
          placeholder="Selecione o cotista"
          searchPlaceholder="Buscar cotista..."
          className="h-12 rounded-xl"
          popoverClassName="despesas-theme despesa-dialog financeiro-cotista-tipografia"
        />
      </div>
      <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4">
        <div className="min-w-0">
          <Label htmlFor="lancamento-direto" className="text-sm leading-relaxed">
            Pago diretamente pelo cotista?
          </Label>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Ative quando o cotista pagou com recursos próprios, fora do caixa da Share.
          </p>
        </div>
        <Switch
          id="lancamento-direto"
          checked={pagoDiretamente}
          onCheckedChange={onPagoDiretamenteChange}
          className="mt-1 shrink-0"
        />
      </div>
    </section>
  );
}
