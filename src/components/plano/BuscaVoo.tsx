import { TituloPlano } from "./Secao";
import { TransientNotice } from "@/components/ui/transient-notice";
import { Plane, Search } from "lucide-react";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { chaveNumeroVoo, formatarData } from "@/lib/format";
import type { SugestaoVoo } from "@/lib/tipos";

interface Props {
  carregando: boolean;
  erro: string | null;
  resumo: string | null;
  sugestoes: SugestaoVoo[];
  selecionado?: string;
  aoRecarregar?: () => void;
  aoBuscar: (idOuNumero: string) => void;
}

export function BuscaVoo({ carregando, erro, resumo, sugestoes, selecionado, aoBuscar, aoRecarregar }: Props) {
  const vooSelecionado = sugestoes.find(voo => voo.id === selecionado);
  const hoje = new Date().toISOString().slice(0, 10);
  const proximos = sugestoes
    .filter(voo => (voo.data_agendada?.slice(0, 10) ?? "") >= hoje && !/cancel/i.test(voo.status ?? ""))
    .sort((a, b) => a.data_agendada!.localeCompare(b.data_agendada!))
    .slice(0, 5);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <header className="plano-faixa-cabecalho mb-3"><TituloPlano titulo="Importar dados de um voo da Coordenação" icone={Search} /></header>
      {proximos.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {proximos.map(voo => (
            <button key={voo.id} type="button" disabled={carregando} aria-pressed={voo.id === selecionado} onClick={() => aoBuscar(voo.id)}
              className={`inline-flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs transition-colors disabled:opacity-50 ${voo.id === selecionado ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-background text-foreground hover:border-primary/45"}`}>
              <strong>{voo.numero_voo}</strong>
              <span>{voo.origem} → {voo.destino}</span>
              <span className="text-[10px] text-muted-foreground">{[formatarData(voo.data_agendada), voo.matricula_registro].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
        </div>
      )}
      <label htmlFor="numero-voo" className="sr-only">Número do voo</label>
      <SearchableCombobox
        id="numero-voo"
        icon={<Plane size={16} />}
        value={selecionado ?? ""}
        selectedLabel={vooSelecionado ? [vooSelecionado.numero_voo, vooSelecionado.cliente, resumo].filter(Boolean).join(" · ") : undefined}
        items={sugestoes.map(voo => ({
          id: voo.id,
          label: [voo.numero_voo, voo.cliente, `${voo.origem} → ${voo.destino}`, formatarData(voo.data_agendada), voo.matricula_registro].filter(Boolean).join(" · "),
        }))}
        onChange={id => aoBuscar(id)}
        placeholder={carregando ? "Carregando voos…" : "Selecione um voo"}
        searchPlaceholder="Buscar número, cliente, data ou matrícula…"
        filterItem={(item, busca) => chaveNumeroVoo(item.label).includes(chaveNumeroVoo(busca))}
        emptyMessage="Nenhum voo encontrado. Confira o número informado."
        disabled={carregando}
        wrapItemLabels
        wrapSelectedLabel
        className="h-auto min-h-11 py-2 text-left"
      />
      {erro && <TransientNotice status="error"><p role="alert" className="mt-3 text-sm text-destructive">{erro}</p></TransientNotice>}
      {erro && !sugestoes.length && aoRecarregar && <button type="button" disabled={carregando} onClick={aoRecarregar} className="mt-2 text-sm font-semibold text-primary">Tentar carregar voos</button>}
      {resumo && !erro && <p className="mt-3 text-sm text-primary">Voo selecionado · {resumo}</p>}
    </div>
  );
}
