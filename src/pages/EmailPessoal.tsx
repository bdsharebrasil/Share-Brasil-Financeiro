import { SendButton } from "@/components/motion/send-button";
import { useEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Inbox, Mail, MailOpen, Pencil, RefreshCw, Reply, Search, Send, Star, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { buscarMinhaCaixaEmail, buscarMeuEmail, alterarMeuEmail, enviarMeuEmail, type CaixaEmailPessoal, type EmailPessoalMensagem, type PastaEmailPessoal } from "@/lib/colaborador-api";
import "@/components/email/email-pessoal.css";

const pastas = [
 {id:"inbox",nome:"Caixa de entrada",icone:Inbox},
 {id:"enviadas",nome:"Enviados",icone:Send},
 {id:"favoritas",nome:"Com estrela",icone:Star},
 {id:"arquivadas",nome:"Arquivados",icone:Archive},
 {id:"lixeira",nome:"Lixeira",icone:Trash2},
] as const;
const lista = (raw:string):string[] => {try { const v=JSON.parse(raw);return Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"):[];}catch{return[];}};
const enderecos=(v:string)=>[...new Set(v.split(/[;,\n]+/).map(s=>s.trim()).filter(Boolean))];
const valido=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const remetente=(v:string)=>v.match(/<([^<>]+)>$/)?.[1]||v;
const data=(v:string|null)=>{if(!v)return "";const d=new Date(v.includes("T")?v:v.replace(" ","T")+"Z");return Number.isNaN(d.getTime())?v:new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}).format(d)};
const mensagemErro=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;
type Rascunho={para:string;cc:string;bcc:string;assunto:string;texto:string;responder_id?:string};
const vazio=():Rascunho=>({para:"",cc:"",bcc:"",assunto:"",texto:""});

export default function EmailPessoal({aoVoltar}:{aoVoltar:()=>void}) {
 const [caixa,setCaixa]=useState<CaixaEmailPessoal|null>(null);
 const [externoPronto,setExternoPronto]=useState(false);
 const [carregandoCaixa,setCarregandoCaixa]=useState(true);
 const [erroCaixa,setErroCaixa]=useState("");
 const [pasta,setPasta]=useState<PastaEmailPessoal>("inbox");
 const [busca,setBusca]=useState("");
 const [buscaAplicada,setBuscaAplicada]=useState("");
 const [offset,setOffset]=useState(0);
 const [mensagens,setMensagens]=useState<EmailPessoalMensagem[]>([]);
 const [selecionada,setSelecionada]=useState<EmailPessoalMensagem|null>(null);
 const [naoLidas,setNaoLidas]=useState(0);
 const [temMais,setTemMais]=useState(false);
 const [carregando,setCarregando]=useState(false);
 const [erroLista,setErroLista]=useState("");
 const [revisao,setRevisao]=useState(0);
 const [compor,setCompor]=useState(false);
 const [rascunho,setRascunho]=useState<Rascunho>(vazio);
 const [mostrarCopias,setMostrarCopias]=useState(false);
 const [enviando,setEnviando]=useState(false);
 const [erroEnvio,setErroEnvio]=useState("");
 const envioRef=useRef(false);
 const acaoRef=useRef(new Set<string>());
 const atualizar=()=>setRevisao(v=>v+1);

 useEffect(()=>{
  let ativo=true;
  setCarregandoCaixa(true);setErroCaixa("");
  buscarMinhaCaixaEmail().then(r=>{if(ativo){setCaixa(r.caixa);setExternoPronto(r.externo_pronto);}}).catch(e=>{if(ativo)setErroCaixa(mensagemErro(e,"Não foi possível abrir sua caixa."));}).finally(()=>{if(ativo)setCarregandoCaixa(false)});
  return()=>{ativo=false};
 },[]);
 useEffect(()=>{
  const t=window.setTimeout(()=>{setBuscaAplicada(busca.trim());setOffset(0);setSelecionada(null);},300);
  return()=>window.clearTimeout(t);
 },[busca]);
 useEffect(()=>{
  if(!caixa)return;
  let ativo=true, pedido=0;
  const carregar=async(silencioso=false)=>{
   const atual=++pedido;
   if(!silencioso)setCarregando(true);
   try {
    const r=await buscarMeuEmail(pasta,buscaAplicada,offset);
    if(!ativo||atual!==pedido)return;
    setMensagens(r.mensagens);setTemMais(r.tem_mais);setNaoLidas(r.nao_lidas);setErroLista("");
    setSelecionada(atual=>atual?(r.mensagens.find(m=>m.id===atual.id)||atual):null);
   }catch(e){if(ativo&&atual===pedido&&!silencioso)setErroLista(mensagemErro(e,"Não foi possível atualizar as mensagens."));}
   finally{if(ativo&&atual===pedido)setCarregando(false);}
  };
  void carregar();
  const intervalo=window.setInterval(()=>{if(document.visibilityState==="visible")void carregar(true)},30000);
  return()=>{ativo=false;window.clearInterval(intervalo);};
 },[caixa,pasta,buscaAplicada,offset,revisao]);

 const mudarPasta=(p:PastaEmailPessoal)=>{setPasta(p);setOffset(0);setSelecionada(null);if(p!==pasta||offset!==0)setMensagens([]);else atualizar();};
 const alterar=async(m:EmailPessoalMensagem,estado:Partial<Record<"lida"|"favorita"|"arquivada"|"excluida",boolean>>,fechar=false)=>{
  if(acaoRef.current.has(m.id))return;
  acaoRef.current.add(m.id);
  try {
   await alterarMeuEmail(m.id,estado);
   const patch=Object.fromEntries(Object.entries(estado).map(([k,v])=>[k,v?1:0]));
   setMensagens(v=>v.map(a=>a.id===m.id?{...a,...patch}:a));
   setSelecionada(v=>v?.id===m.id?(fechar?null:{...v,...patch}):v);
   atualizar();
  }catch(e){toast.error(mensagemErro(e,"Não foi possível atualizar a mensagem."));}
  finally{acaoRef.current.delete(m.id);}
 };
 const abrir=(m:EmailPessoalMensagem)=>{setSelecionada(m);if(!m.lida)void alterar(m,{lida:true});};
 const abrirCompositor=(m?:EmailPessoalMensagem,modo?:"responder"|"encaminhar")=>{
  if(!caixa?.enviar)return;
  if(m&&modo){
   if((rascunho.para||rascunho.assunto||rascunho.texto)&&!window.confirm("Substituir o rascunho atual por esta mensagem?"))return;
   const prefixo=modo==="responder"?"Re:":"Enc:";
   const assunto=m.assunto||"(sem assunto)";
   const destino=modo==="responder"?(m.enviada_por_mim?lista(m.para_json).join(", "):remetente(m.remetente)):"";
   setRascunho({para:destino,cc:"",bcc:"",assunto:assunto.toLowerCase().startsWith(prefixo.toLowerCase())?assunto:prefixo+" "+assunto,
    texto:"\n\n---------- Mensagem original ----------\nDe: "+m.remetente+"\nData: "+data(m.enviado_em||m.criado_em)+"\nAssunto: "+assunto+"\n\n"+(m.texto||""),...(modo==="responder"?{responder_id:m.id}:{})});
  }else if(!rascunho.para&&!rascunho.assunto&&!rascunho.texto){setRascunho(vazio());}
  setErroEnvio("");setMostrarCopias(false);setCompor(true);
 };
 const enviar=async()=>{
  if(envioRef.current||!caixa?.enviar)return false;
  const para=enderecos(rascunho.para),cc=enderecos(rascunho.cc),bcc=enderecos(rascunho.bcc);
  if(!para.length||![...para,...cc,...bcc].every(valido)||!rascunho.assunto.trim()||!rascunho.texto.trim()){setErroEnvio("Informe destinatários válidos, assunto e mensagem.");return false;}
  envioRef.current=true;setEnviando(true);setErroEnvio("");
  try{
   await enviarMeuEmail({para,cc,bcc,assunto:rascunho.assunto.trim(),texto:rascunho.texto.trim(),responder_id:rascunho.responder_id});
   toast.success("E-mail enviado.");
   return true;
  }catch(e){setErroEnvio(mensagemErro(e,"Não foi possível enviar. Confira a configuração da caixa e tente novamente."));envioRef.current=false;setEnviando(false);return false;}
 };
 const campo=(k:keyof Rascunho,v:string)=>setRascunho(r=>({...r,[k]:v}));
 const nomePasta=pastas.find(p=>p.id===pasta)?.nome||"Caixa de entrada";
 const iconeAcao=(rotulo:string,Icone:typeof Mail,acao:()=>void,desabilitado=false)=><button type="button" title={rotulo} aria-label={rotulo} className="ep-icon" onClick={acao} disabled={desabilitado}><Icone size={17}/></button>;

 return <section className="ep-shell" aria-label="Meu e-mail">
  <header className="ep-header">
   <div className="ep-identidade"><button type="button" className="ep-icon" title="Voltar ao sistema" aria-label="Voltar ao sistema" onClick={aoVoltar}><ArrowLeft size={20}/></button><Mail size={23} className="ep-logo"/><div><h1>Meu e-mail</h1><p>{caixa?.endereco||"Caixa individual"}</p></div></div>
   <div className="ep-search"><Search size={19}/><input aria-label="Buscar nos meus e-mails" placeholder="Pesquisar e-mails" value={busca} onChange={e=>setBusca(e.target.value)}/>{busca&&iconeAcao("Limpar pesquisa",X,()=>setBusca(""))}</div>
   <div className="ep-status" title={externoPronto?"Envio e recebimento externo habilitados":"Envio externo ainda não configurado"}><span className={externoPronto?"ep-online":"ep-offline"}/>{externoPronto?"Conta ativa":"Envio externo pendente"}</div>
  </header>
  {carregandoCaixa?<div className="ep-empty">Carregando sua caixa de e-mail…</div>:erroCaixa?<div className="ep-empty" role="alert">{erroCaixa}</div>:!caixa?<div className="ep-empty"><Mail size={36}/><strong>Sua caixa individual ainda não está disponível.</strong><span>Consulte o administrador para habilitar seu endereço corporativo.</span></div>:<>
   <div className="ep-body">
    <aside className="ep-nav" aria-label="Pastas de e-mail">
     <button type="button" className="ep-compose" aria-label="Escrever nova mensagem" onClick={()=>abrirCompositor()} disabled={!caixa.enviar}><Pencil size={19}/><span>Escrever</span></button>
     <nav>{pastas.map(({id,nome,icone:Icone})=><button type="button" key={id} className={"ep-folder "+(pasta===id?"is-active":"")} aria-label={nome} aria-current={pasta===id?"page":undefined} onClick={()=>mudarPasta(id)}><Icone size={18}/><span>{nome}</span>{id==="inbox"&&naoLidas>0&&<b>{naoLidas}</b>}</button>)}</nav>
     <div className="ep-account"><span className="ep-avatar">{caixa.endereco[0].toUpperCase()}</span><div><strong>Minha conta</strong><p>{caixa.endereco}</p></div></div>
    </aside>
    <div className={"ep-content "+(selecionada?"ep-reading":"")}>
     <div className="ep-list">
      <div className="ep-toolbar"><div><h2>{buscaAplicada?"Resultados da busca":nomePasta}</h2><span>{naoLidas>0&&pasta==="inbox"?naoLidas+" não lidas":" "}</span></div><div className="ep-actions">{iconeAcao("Atualizar",RefreshCw,atualizar,carregando)}<span className="ep-range">{mensagens.length?offset+1+"–"+(offset+mensagens.length):"0"}</span>{iconeAcao("Página anterior",ChevronLeft,()=>{setSelecionada(null);setOffset(v=>Math.max(0,v-50));},offset===0||carregando)}{iconeAcao("Próxima página",ChevronRight,()=>{setSelecionada(null);setOffset(v=>v+50);},!temMais||carregando)}</div></div>
      {erroLista?<div className="ep-empty" role="alert"><p>{erroLista}</p><Button variant="outline" onClick={atualizar}>Tentar novamente</Button></div>:carregando&&!mensagens.length?<div className="ep-empty">Carregando mensagens…</div>:!mensagens.length?<div className="ep-empty"><Inbox size={34}/><strong>{buscaAplicada?"Nenhum e-mail encontrado":"Nenhuma mensagem nesta pasta"}</strong><span>{buscaAplicada?"Tente outro termo de pesquisa.":"As mensagens aparecerão aqui."}</span></div>:<div className="ep-rows">{mensagens.map(m=><div key={m.id} className={"ep-row "+(!m.lida?"is-unread ":"")+(selecionada?.id===m.id?"is-selected":"")}>
        <button type="button" className={"ep-icon "+(m.favorita?"ep-starred":"")} title={m.favorita?"Remover estrela":"Marcar com estrela"} aria-label={m.favorita?"Remover estrela":"Marcar com estrela"} aria-pressed={Boolean(m.favorita)} onClick={()=>void alterar(m,{favorita:!m.favorita})}><Star size={17} fill={m.favorita?"currentColor":"none"}/></button>
        <button type="button" className="ep-row-main" onClick={()=>abrir(m)}><span className="ep-sender">{m.enviada_por_mim?"Para: "+(lista(m.para_json).join(", ")||"destinatário"):m.remetente}</span><span className="ep-subject">{m.assunto||"(sem assunto)"}<small>{m.texto?.replace(/\s+/g," ").slice(0,110)}</small></span><time>{data(m.enviado_em||m.criado_em)}</time></button>
       </div>)}</div>}
     </div>
     {selecionada&&<article className="ep-detail"><div className="ep-toolbar"><div className="ep-actions">{iconeAcao("Voltar à lista",ArrowLeft,()=>setSelecionada(null))}{iconeAcao(selecionada.lida?"Marcar como não lida":"Marcar como lida",selecionada.lida?Mail:MailOpen,()=>void alterar(selecionada,{lida:!selecionada.lida}))}{iconeAcao(selecionada.arquivada?"Desarquivar":"Arquivar",selecionada.arquivada?Undo2:Archive,()=>void alterar(selecionada,{arquivada:!selecionada.arquivada},true),!caixa.arquivar)}{iconeAcao(selecionada.excluida?"Restaurar":"Mover para lixeira",selecionada.excluida?Undo2:Trash2,()=>void alterar(selecionada,{excluida:!selecionada.excluida},true),!caixa.excluir)}</div></div>
      <div className="ep-message"><h2>{selecionada.assunto||"(sem assunto)"}</h2><div className="ep-message-head"><span className="ep-avatar">{selecionada.remetente[0]?.toUpperCase()||"E"}</span><div><strong>{selecionada.remetente}</strong><p>Para: {lista(selecionada.para_json).join(", ")||caixa.endereco}</p>{lista(selecionada.cc_json).length>0&&<p>Cc: {lista(selecionada.cc_json).join(", ")}</p>}{lista(selecionada.bcc_json).length>0&&<p>Cco: {lista(selecionada.bcc_json).join(", ")}</p>}</div><time>{data(selecionada.enviado_em||selecionada.criado_em)}</time></div>
      {["FALHOU","REJEITADA","PROCESSANDO","ATRASADA"].includes(selecionada.status)&&<p role="status" className="ep-notice">Status do envio: {selecionada.status}</p>}
      <div className="ep-text">{selecionada.texto||"Mensagem sem conteúdo de texto."}</div>
      <div className="ep-actions"><Button variant="outline" disabled={!caixa.responder||!caixa.enviar} onClick={()=>abrirCompositor(selecionada,"responder")}><Reply size={16}/> Responder</Button><Button variant="outline" disabled={!caixa.encaminhar||!caixa.enviar} onClick={()=>abrirCompositor(selecionada,"encaminhar")}><ArrowRight size={16}/> Encaminhar</Button></div></div>
     </article>}
    </div>
   </div>
   <Dialog open={compor} onOpenChange={v=>{if(!enviando)setCompor(v)}}>
    <DialogContent className="ep-dialog max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
     <DialogHeader><DialogTitle>Nova mensagem</DialogTitle></DialogHeader>
     <div className="ep-compose-fields"><div className="ep-from"><span>De</span><strong>{caixa.endereco}</strong></div>
      {!externoPronto&&<p className="ep-notice">O envio interno está disponível. Para enviar a endereços externos, é necessário concluir a configuração do recebimento.</p>}
      <label>Para<Input placeholder="nome@exemplo.com" value={rascunho.para} onChange={e=>campo("para",e.target.value)} disabled={enviando}/></label>
      <button type="button" className="ep-cc" onClick={()=>setMostrarCopias(v=>!v)}>{mostrarCopias?"Ocultar Cc/Cco":"Adicionar Cc/Cco"}</button>
      {mostrarCopias&&<><label>Cc<Input value={rascunho.cc} onChange={e=>campo("cc",e.target.value)} disabled={enviando}/></label><label>Cco<Input value={rascunho.bcc} onChange={e=>campo("bcc",e.target.value)} disabled={enviando}/></label></>}
      <label>Assunto<Input value={rascunho.assunto} onChange={e=>campo("assunto",e.target.value)} disabled={enviando}/></label>
      <label>Mensagem<Textarea rows={10} value={rascunho.texto} onChange={e=>campo("texto",e.target.value)} disabled={enviando} placeholder="Escreva seu e-mail…"/></label>
      {erroEnvio&&<p role="alert" className="text-sm text-destructive">{erroEnvio}</p>}
     </div><DialogFooter><Button variant="ghost" disabled={enviando} onClick={()=>{setRascunho(vazio());setCompor(false)}}>Descartar</Button><SendButton disabled={enviando} onSend={enviar} onComplete={()=>{envioRef.current=false;setEnviando(false);setRascunho(vazio());setCompor(false);mudarPasta("enviadas");atualizar();}} labels={{send:"Enviar",sending:"Enviando",sent:"Enviado"}} /></DialogFooter>
    </DialogContent>
   </Dialog>
  </>}
 </section>;
}
