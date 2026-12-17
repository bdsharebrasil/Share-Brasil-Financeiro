import PreparacaoVoo, { type TransportePreparacao } from '@/components/preparacao/PreparacaoVoo'
import { colaboradorRequest, carregarArquivoColaborador } from '@/lib/colaborador-api'
import { supabase } from '@/lib/supabase'

const api: TransportePreparacao = {
  json: (path, body) => colaboradorRequest(path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
  arquivo: (path) => carregarArquivoColaborador(path),
  enviar: (path, form) => colaboradorRequest(path, { method: 'POST', body: form }),
  identidade: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
}

export default function ChecklistPreVoo({
  item,
  aoConcluir,
  aoAtualizarProgresso,
  abaInicial,
  abaUnica,
}: {
  item: any
  aoConcluir?: () => void | Promise<void>
  aoAtualizarProgresso?: (n: number) => void
  abaInicial?: string
  abaUnica?: boolean
}) {
  return (
    <PreparacaoVoo
      vooId={item.id}
      api={api}
      aoSalvar={aoConcluir}
      aoProgresso={aoAtualizarProgresso}
      abaInicial={abaInicial}
      abaUnica={abaUnica}
    />
  )
}
