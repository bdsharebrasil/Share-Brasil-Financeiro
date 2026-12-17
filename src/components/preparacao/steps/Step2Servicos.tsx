import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Plus, X } from 'lucide-react'

export type ServicoTipo = 'HANGAR' | 'GPU' | 'AR_CONDICIONADO' | 'TRANSF'

export type ServicoItem = {
  estado?: string
}

export type Step2Data = {
  servicos?: Record<ServicoTipo, ServicoItem>
  hangarAberto?: boolean
}

// Default values for when nothing is set
const servicosPadrao: Record<ServicoTipo, ServicoItem> = {
  HANGAR: { estado: '' },
  GPU: { estado: '' },
  AR_CONDICIONADO: { estado: '' },
  TRANSF: { estado: '' },
}

export function Step2Servicos({ data, onChange }: { data: Step2Data; onChange: (data: Step2Data) => void }) {
  // Usa data.servicos se existir, senão usa vazio
  const servicos = data?.servicos || {}

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-4">
        <h5 className="text-sm font-bold text-foreground mb-3">Hangaragem</h5>
        
        <div className="grid grid-cols-2 gap-2 mb-3">
          {['HANGAR', 'GPU', 'AR_CONDICIONADO', 'TRANSF'].map((tipo) => {
            const s = servicos[tipo] || { estado: '' }
            return (
              <div key={tipo} className="rounded-xl border border-border bg-card p-3 flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">
                  {tipo === 'HANGAR' ? 'Hangar' :
                    tipo === 'GPU' ? 'GPU' :
                    tipo === 'AR_CONDICIONADO' ? 'Ar-condicionado' : 'Transfer'}
                </span>
                <select
                  value={s.estado || ''}
                  onChange={(e) =>
                    onChange({ ...data, servicos: { ...servicos, [tipo]: { estado: e.target.value } } })
                  }
                  className="ec-input rounded w-24 p-1.5 text-sm"
                >
                  <option value="">Seletor</option>
                  <option value="CONCLUIDO">Concluído</option>
                </select>
              </div>
            )
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Cadastrar novo hangar"
          title="Cadastrar novo hangar"
          onClick={() => onChange({ ...data, hangarAberto: true })}
          className="h-8 w-8 rounded-md bg-secondary p-0 mt-2"
        >
          <Plus size={18} className="text-foreground" />
        </Button>
      </div>
    </div>
  )
}
