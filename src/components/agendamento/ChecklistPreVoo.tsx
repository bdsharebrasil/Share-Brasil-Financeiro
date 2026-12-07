import PesoBalanceamentoFicha from './PesoBalanceamentoFicha';
import PreparacaoVoo, { type TransportePreparacao } from '@/components/preparacao/PreparacaoVoo';
import { colaboradorRequest, carregarArquivoColaborador, type SolicitacaoVooInterna } from '@/lib/colaborador-api';
import { supabase } from '@/lib/supabase';
const transporte: TransportePreparacao = {
  json: (path,body)=>colaboradorRequest(path,body===undefined?undefined:{method:'POST',body:JSON.stringify(body)}),
  arquivo:carregarArquivoColaborador,
  enviar:(path,body)=>colaboradorRequest(path,{method:'POST',body}),
  identidade:async()=>{const {data}=await supabase.auth.getSession();return data.session?.user?.id||null;},
};
export default function ChecklistPreVoo({item,aoConcluir,aoAtualizarProgresso,aoEditarAgendamento}:{item:SolicitacaoVooInterna;aoEditarAgendamento?:()=>void;aoConcluir?:()=>void|Promise<void>;aoAtualizarProgresso?:(n:number)=>void}){
  const quantidade = item.numero_passageiros;
  const quantidadePendente = typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 0 || quantidade > 50;
  return <>
    {quantidadePendente && <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      <span>Informe a quantidade de passageiros para preencher a ficha de peso e balanceamento.</span>
      {aoEditarAgendamento && <button type="button" onClick={aoEditarAgendamento} className="font-semibold text-primary underline">Abrir dados do agendamento</button>}
    </div>}
    <PreparacaoVoo vooId={item.id} api={transporte} painelAeronave={<PesoBalanceamentoFicha item={item} />} aoSalvar={aoConcluir} aoProgresso={aoAtualizarProgresso}/>
  </>;
}
