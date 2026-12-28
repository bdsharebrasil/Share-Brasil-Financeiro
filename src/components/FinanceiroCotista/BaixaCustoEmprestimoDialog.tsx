import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { darBaixaLancamento, formatarCentavos } from "@/lib/financeiro-share-api";
import { userFacingMessage } from "@/lib/errors";

export function BaixaCustoEmprestimoDialog({item,onFechar,onConcluido}:{item:{id:string;descricao:string;valorCentavos:number;participanteNome?:string|null};onFechar:()=>void;onConcluido:()=>Promise<void>}) {
 const [data,setData]=useState("");
 const [confirmado,setConfirmado]=useState(false);
 const [salvando,setSalvando]=useState(false);
 const [erro,setErro]=useState<string|null>(null);
 const salvar=async()=>{
  if(!data||!confirmado||salvando)return;
  setSalvando(true);setErro(null);
  try {
   await darBaixaLancamento(item.id,{dataPagamento:data,valorPagoRealCentavos:item.valorCentavos});
   await onConcluido();onFechar();
  }catch(e){setErro(userFacingMessage(e,"Não foi possível registrar a baixa."));}
  finally{setSalvando(false);}
 };
 return <Dialog open onOpenChange={open=>{if(!open&&!salvando)onFechar();}}>
  <DialogContent className="financeiro-cotista-tipografia"><DialogHeader><DialogTitle>Dar baixa · Voo de empréstimo</DialogTitle></DialogHeader>
  <p className="text-sm">{item.descricao}</p>
  <div className="rounded-lg border border-border p-3"><span className="text-xs text-muted-foreground">Pagamento direto pelo tomador</span><p className="font-semibold">{item.participanteNome||"Tomador vinculado"} · {formatarCentavos(item.valorCentavos)}</p></div>
  <label className="space-y-1 text-sm">Data efetiva do pagamento<Input type="date" value={data} onChange={e=>setData(e.target.value)} /></label>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/> Confirmei o pagamento integral pelo tomador. Não movimentar caixa Share ou holding.</label>
  {erro&&<p className="text-sm text-destructive">{erro}</p>}
  <DialogFooter><Button variant="outline" disabled={salvando} onClick={onFechar}>Cancelar</Button><Button disabled={salvando||!data||!confirmado} onClick={()=>void salvar()}>Confirmar baixa</Button></DialogFooter></DialogContent>
 </Dialog>;
}
