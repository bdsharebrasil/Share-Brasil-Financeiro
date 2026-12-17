import { useRef, useEffect, useState } from 'react'
import { PreparacaoVoo } from '@/components/preparacao/PreparacaoVoo'

type PreparacaoVooProps = {
  vooId: string
  root: string
  rootPath: string
  onFinalizar: () => void
  abaInicial?: string
  abaUnica?: boolean
  api?: any
  aoSalvar?: () => void | Promise<void>
  aoProgresso?: (n: number) => void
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
  const defaultRootPath = '/preparacao'
  const props: PreparacaoVooProps = {
    vooId: item.id,
    root: '/preparacao',
    rootPath: defaultRootPath,
    onFinalizar: aoConcluir || (() => {}),
    abaInicial,
    abaUnica,
    api: undefined,
    aoSalvar: aoConcluir,
    aoProgresso: aoAtualizarProgresso,
  }

  return <PreparacaoVoo {...props} />
}
