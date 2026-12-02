import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buscarOpcoesLancamento, criarMovimentoHolding } from "@/lib/financeiro-share-api";
import { userFacingMessage } from "@/lib/errors";

type Props = { aberto: boolean; aoFechar: () => void; aoSalvar: () => Promise<void> };
type Holding = { id: string; nome: string; conta_bancaria?: string | null };
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const FLUXOS = ["SAIDA", "ENTRADA", "APORTE", "ESTORNO", "REEMBOLSO"];

export function NovoMovimentoHoldingDialog({ aberto, aoFechar, aoSalvar }: Props) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [holdingId, setHoldingId] = useState("");
  const [data, setData] = useState(hoje);
  const [vencimento, setVencimento] = useState(hoje);
  const [descricao, setDescricao] = useState("");
  const [fluxo, setFluxo] = useState("SAIDA");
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
    void buscarOpcoesLancamento().then(opcoes => {
      if (!ativo) return;
      setHoldings(opcoes.holdings);
      setHoldingId(atual => opcoes.holdings.some(h => h.id === atual) ? atual : opcoes.holdings[0]?.id ?? "");
    }).catch(cause => {
      if (ativo) setErro(userFacingMessage(cause, "Não foi possível carregar as holdings."));
    }).finally(() => { if (ativo) setCarregando(false); });
    setCarregando(true);
    return () => { ativo = false; };
  }, [aberto]);

  async function salvar() {
    const valorNumerico = Number(valor.replace(/\./g, "").replace(",", "."));
    if (!holdingId) return setErro("Selecione a holding.");
    if (!descricao.trim()) return setErro("Informe a descrição do movimento.");
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) return setErro("Informe um valor maior que zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErro("Informe uma data válida.");
    setSalvando(true);
    setErro(null);
    try {
      await criarMovimentoHolding({
        holding_id: holdingId,
        data_emissao: data,
        data_vencimento: vencimento || data,
        descricao: descricao.trim(),
        fluxo,
        valor_centavos: Math.round(valorNumerico * 100),
        categoria_nome: categoria.trim() || null,
        fornecedor_nome: fornecedor.trim() || null,
        observacoes: observacoes.trim() || null,
      });
      toast.success("Movimento da holding criado.");
      await aoSalvar();
      aoFechar();
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível criar o movimento da holding."));
    } finally {
      setSalvando(false);
    }
  }

  return <Dialog open={aberto} onOpenChange={valorAberto => { if (!valorAberto && !salvando) aoFechar(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>Novo lançamento da Holding</DialogTitle><DialogDescription>Crie uma entrada ou saída no caixa da holding selecionada.</DialogDescription></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2"><Label>Holding *</Label><Select value={holdingId} onValueChange={setHoldingId} disabled={carregando || salvando}><SelectTrigger><SelectValue placeholder={carregando ? "Carregando holdings…" : "Selecione a holding"} /></SelectTrigger><SelectContent>{holdings.map(holding => <SelectItem key={holding.id} value={holding.id}>{holding.nome}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-fluxo">Tipo de movimento *</Label><Select value={fluxo} onValueChange={setFluxo} disabled={salvando}><SelectTrigger id="novo-holding-fluxo"><SelectValue /></SelectTrigger><SelectContent>{FLUXOS.map(tipo => <SelectItem key={tipo} value={tipo}>{tipo === "SAIDA" ? "Saída" : tipo === "ENTRADA" ? "Entrada" : tipo}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-valor">Valor (R$) *</Label><Input id="novo-holding-valor" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" /></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-data">Data de emissão *</Label><Input id="novo-holding-data" type="date" value={data} onChange={e => setData(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-vencimento">Vencimento</Label><Input id="novo-holding-vencimento" type="date" value={vencimento} onChange={e => setVencimento(e.target.value)} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="novo-holding-descricao">Descrição *</Label><Input id="novo-holding-descricao" value={descricao} onChange={e => setDescricao(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-categoria">Categoria</Label><Input id="novo-holding-categoria" value={categoria} onChange={e => setCategoria(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="novo-holding-fornecedor">Fornecedor</Label><Input id="novo-holding-fornecedor" value={fornecedor} onChange={e => setFornecedor(e.target.value)} /></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="novo-holding-observacoes">Observações</Label><Input id="novo-holding-observacoes" value={observacoes} onChange={e => setObservacoes(e.target.value)} /></div>
      </div>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <DialogFooter><Button variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button><Button disabled={salvando || carregando || holdings.length === 0} onClick={() => void salvar()}>{salvando ? "Salvando…" : "Criar lançamento"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
