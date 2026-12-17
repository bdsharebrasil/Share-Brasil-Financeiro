import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Info, MapPin, Clock } from 'lucide-react'

export type Step1Data = {
  [key: string]: any
  onChange: (data: Step1Data) => void
}

// Removido campos de aeronave - usuário já está no checklist da aeronave
// Este passo agora serve apenas como introdução/identificação visual

export function Step1InformacoesGerais({ data, onChange, vooIcao }: any) {
  // Se já tem ICAO do voo, preencher automaticamente
  const [icaoInput, setIcaoInput] = useState(vooIcao || '')

  return (
    <div className="space-y-4">
      {/* Mostrar ICAO do voo como referência, não editável */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-foreground mt-1 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">Voo Atual</p>
            <p className="text-xs text-muted-foreground mt-1">{vooIcao || 'SBFL - São Paulo - Guarulhos'}</p>
          </div>
        </div>
      </div>

      {/* Botão pular para hangaragem */}
      <Button
        type="button"
        onClick={() => onChange({ ...data, step: '2' })} // Pular direto para hangaragem
        className="w-full py-2.5 px-4 text-sm font-medium transition-colors hover:bg-secondary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Pular para Hangaragem e Serviços ✓
      </Button>
    </div>
  )
}
