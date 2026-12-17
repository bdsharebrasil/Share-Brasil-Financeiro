import { useState, useEffect, useRef } from 'react'
import { MultiStepForm } from './MultiStepForm'
import { ChecklistPerguntas } from './ChecklistPerguntas'
import { EnviarEmailClienteDialog } from '@/components/dashboard/financeiro/EnviarEmailClienteDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

export type TransportePreparacao = {
  json: (path: string, body?: unknown) => Promise<any>
  arquivo: (path: string) => Promise<Blob>
  enviar: (path: string, form: FormData) => Promise<any>
  identidade: () => Promise<string | null>
}

export function PreparacaoVoo({ root, rootPath, vooId, onFinalizar }: {
  root: string
  rootPath: string
  vooId: string
  onFinalizar: () => void
}) {
  const [emailReserva, setEmailReserva] = useState<any>(null)
  const emailReservaRef = useRef<any>(null)

  useEffect(() => {
    emailReservaRef.current = emailReserva
  }, [emailReserva])

  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="text-sm font-semibold text-foreground">Checklist de Preparação de Voo</h2>
      
      <MultiStepForm
        onStepComplete={(step, data) => {
          // Handle step completion - can store data or validate
          console.log(`Step ${step} completed`, data)
        }}
        onFinish={(data) => {
          // Finalizar checklist e chamar onFinalizar
          console.log('Checklist finalizado', data)
          onFinalizar()
        }}
      />
      
      {/* Botão de finalizar antigo (agora opcional) */}
      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => setEmailReserva?.(null)}
          disabled={true}
          className="hidden"
        >
          Fechar
        </Button>
      </div>
    </section>
  )
}
