import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'

export type Step1Data = {
  aeronave?: string
  icao?: string
  horaPartida?: string
  horaChegada?: string
}

export function Step1InformacoesGerais({ data, onChange }: { data: Step1Data; onChange: (data: Step1Data) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium text-foreground mb-1">Aeronave</label>
        <Input
          placeholder="Nome da aeronave"
          value={data.aeronave || ''}
          onChange={(e) => onChange({ ...data, aeronave: e.target.value })}
        />
      </div>
      
      <div>
        <label className="text-sm font-medium text-foreground mb-1">ICAO Destino</label>
        <Input
          placeholder="Ex: SBFL"
          value={data.icao || ''}
          onChange={(e) => onChange({ ...data, icao: e.target.value })}
        />
      </div>
      
      <div>
        <label className="text-sm font-medium text-foreground mb-1">Horário Partida</label>
        <Input
          type="time"
          placeholder="HH:MM"
          value={data.horaPartida || ''}
          onChange={(e) => onChange({ ...data, horaPartida: e.target.value })}
        />
      </div>
      
      <div>
        <label className="text-sm font-medium text-foreground mb-1">Horário Chegada</label>
        <Input
          type="time"
          placeholder="HH:MM"
          value={data.horaChegada || ''}
          onChange={(e) => onChange({ ...data, horaChegada: e.target.value })}
        />
      </div>
      
      <div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Adicionar aeronave"
          title="Adicionar aeronave"
          onClick={() => {}}
          className="h-8 w-8 rounded-md bg-secondary p-0"
        >
          <Plus size={18} className="text-foreground" />
        </Button>
      </div>
    </div>
  )
}
