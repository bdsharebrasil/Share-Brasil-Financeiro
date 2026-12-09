import { useEffect, useRef, useState } from "react";
import { Building2, CalendarDays, FileText, Wallet, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";
import { buscarOpcoesCaixaHolding, criarMovimentoHolding } from "@/lib/financeiro-share-api";
import { userFacingMessage } from "@/lib/errors";
import { parseReaisToCentavos } from "@/lib/money";

type Props = { aberto: boolean; aoFechar: () => void; aoSalvar: () => Promise<void> };
type Holding = { id: string; nome: string; conta_bancaria?: string | null };
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const FLUXOS = ["SAIDA", "ENTRADA", "APORTE", "ESTORNO", "REEMBOLSO"] as const;
type FluxoHolding = (typeof FLUXOS)[number];
const LABEL_CLASS = "text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground";
const INPUT_CLASS = "h-10 rounded-xl border-input bg-background text-xs font-semibold tracking-wide text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/20";
const SELECT_CLASS = "h-10 rounded-xl border-input bg-background text-xs font-semibold tracking-wide text-foreground focus:ring-primary/20";

function SecaoFormulario({ titulo, icone: Icon, children }: { titulo: string; icone: LucideIcon; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={13} />
        </span>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">{titulo}</h3>
      </div>
      {children}
    </section>
  );
}

export function NovoMovimentoHoldingDialog({ aberto, aoFechar, aoSalvar }: Props) {
  const chaveCriacao = useRef<string | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [holdingId, setHoldingId] = useState("");
  const [data, setData] = useState(hoje);
  const [vencimento, setVencimento] = useState(hoje);
  const [descricao, setDescricao] = useState("");
  const [fluxo, setFluxo] = useState<FluxoHolding>("SAIDA");
  const [valor, setValor] = useState("");
  const [categoria, setCategoria] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    setErro(null);
    setCarregando(true);
    void buscarOpcoesCaixaHolding().then(opcoes => {
      if (!ativo) return;
      setHoldings(opcoes.holdings);
      setHoldingId(atual => opcoes.holdings.some(h => h.id === atual) ? atual : opcoes.holdings[0]?.id ?? "");
    }).catch(cause => {
      if (ativo) setErro(userFacingMessage(cause, "Não foi possível carregar as holdings."));
    }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [aberto]);

  async function salvar() {
    if (salvando) return;
    const valorCentavos = parseReaisToCentavos(valor);
    if (!holdingId) return setErro("Selecione a holding.");
    if (!descricao.trim()) return setErro("Informe a descrição do movimento.");
    if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) return setErro("Informe um valor maior que zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErro("Informe uma data válida.");
    setSalvando(true);
    setErro(null);
    try {
      chaveCriacao.current ??= crypto.randomUUID();
      await criarMovimentoHolding({
        idempotency_key: chaveCriacao.current,
        holding_id: holdingId,
        data_emissao: data,
        data_vencimento: vencimento || data,
        descricao: descricao.trim(),
        fluxo,
        valor_centavos: valorCentavos,
        categoria_nome: categoria.trim() || null,
        fornecedor_nome: fornecedor.trim() || null,
        observacoes: observacoes.trim() || null,
      });
      toast.success("Movimento da holding criado.");
      chaveCriacao.current = null;
      await aoSalvar();
      aoFechar();
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível criar o movimento da holding."));
    } finally {
      setSalvando(false);
    }
  }

  const opcoesHolding = holdings.map(holding => ({ id: holding.id, label: holding.nome }));

  return (
    <Dialog open={aberto} onOpenChange={valorAberto => { if (!valorAberto && !salvando) aoFechar(); }}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[992px] overflow-y-auto rounded-[24px] border-border bg-background px-0 py-0 text-foreground shadow-2xl">
        <DialogHeader className="border-b border-border/60 px-5 pb-5 pt-5 text-left sm:px-6">
          <DialogTitle className="text-xl font-bold uppercase tracking-[-0.02em]">
            Novo lançamento da Holding
          </DialogTitle>
          <DialogDescription className="text-[11px] font-medium uppercase tracking-wide">
            Registre entradas e saídas na holding selecionada.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 bg-muted/30 px-4 py-4 sm:px-6">
          <SecaoFormulario titulo="Holding e classificação" icone={Building2}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="novo-holding-id" className={LABEL_CLASS}>HOLDING *</Label>
                <SearchableCombobox
                  id="novo-holding-id"
                  items={opcoesHolding}
                  value={holdingId}
                  onChange={setHoldingId}
                  placeholder={carregando ? "Carregando holdings..." : "Selecione a holding"}
                  searchPlaceholder="Buscar holding..."
                  emptyMessage="Nenhuma holding encontrada."
                  disabled={carregando || salvando}
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-fluxo" className={LABEL_CLASS}>TIPO DE MOVIMENTO *</Label>
                <Select value={fluxo} onValueChange={(value) => {
                  const fluxoValido = FLUXOS.find((opcao) => opcao === value);
                  if (fluxoValido) setFluxo(fluxoValido);
                }} disabled={salvando}>
                  <SelectTrigger id="novo-holding-fluxo" className={SELECT_CLASS}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FLUXOS.map(tipo => (
                      <SelectItem key={tipo} value={tipo}>
                        {tipo === "SAIDA" ? "Saída" : tipo === "ENTRADA" ? "Entrada" : tipo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-valor" className={LABEL_CLASS}>VALOR (R$) *</Label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-xs font-bold text-muted-foreground">R$</span>
                  <Input
                    id="novo-holding-valor"
                    className={`${INPUT_CLASS} pl-9 font-mono text-base font-bold tabular-nums`}
                    inputMode="decimal"
                    value={valor}
                    onChange={e => setValor(e.target.value)}
                    placeholder="0,00"
                    disabled={salvando}
                  />
                </div>
              </div>
            </div>
          </SecaoFormulario>

          <SecaoFormulario titulo="Datas do lançamento" icone={CalendarDays}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DataLancamentoField
                id="novo-holding-data"
                label="DATA DE EMISSÃO"
                value={data}
                onChange={setData}
                required
                disabled={salvando}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />
              <DataLancamentoField
                id="novo-holding-vencimento"
                label="VENCIMENTO"
                value={vencimento}
                onChange={setVencimento}
                disabled={salvando}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />
            </div>
          </SecaoFormulario>

          <SecaoFormulario titulo="Detalhes do lançamento" icone={FileText}>
            <div className="space-y-1.5">
              <Label htmlFor="novo-holding-descricao" className={LABEL_CLASS}>DESCRIÇÃO *</Label>
              <Input
                id="novo-holding-descricao"
                className={INPUT_CLASS}
                value={descricao}
                onChange={e => setDescricao(e.target.value)}
                placeholder="Informe a descrição do lançamento"
                disabled={salvando}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-categoria" className={LABEL_CLASS}>CATEGORIA</Label>
                <Input id="novo-holding-categoria" className={INPUT_CLASS} value={categoria} onChange={e => setCategoria(e.target.value)} disabled={salvando} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-fornecedor" className={LABEL_CLASS}>FORNECEDOR</Label>
                <Input id="novo-holding-fornecedor" className={INPUT_CLASS} value={fornecedor} onChange={e => setFornecedor(e.target.value)} disabled={salvando} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-holding-observacoes" className={LABEL_CLASS}>OBSERVAÇÕES</Label>
              <Textarea
                id="novo-holding-observacoes"
                className="min-h-24 rounded-xl border-input bg-background text-xs"
                value={observacoes}
                onChange={e => setObservacoes(e.target.value)}
                disabled={salvando}
              />
            </div>
          </SecaoFormulario>

          {erro && <p role="alert" className="text-sm font-medium text-destructive">{erro}</p>}
        </div>

        <DialogFooter className="border-t border-border/60 px-5 py-4 sm:px-6">
          <Button variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button>
          <Button disabled={salvando || carregando || holdings.length === 0} onClick={() => void salvar()}>
            {salvando ? "Salvando..." : <><Wallet size={15} className="mr-2" />Criar lançamento</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
