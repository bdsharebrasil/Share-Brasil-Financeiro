import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'

export type ServicoTipo = 'HANGAR' | 'GPU' | 'AR_CONDICIONADO' | 'TRANSF'

export type ServicoItem = {
  estado?: string
}

export type Step2Data = {
  hangar?: 'CONCLUIDO' | 'NAO_APLICAVEL' | ''
  servicos?: Record<ServicoTipo, ServicoItem>
}

export function Step2Servicos({ data, onChange }: { data: Step2Data; onChange: (data: Step2Data) => void }) {
  const [hangar, setHangar] = useState(data.hangar || '')
  const [servicos, setServicos] = useState<Record<ServicoTipo, ServicoItem>>({})

  useEffect(() => {
    if (data.hangar !== undefined) setHangar(data.hangar)
    if (data.servicos) setServicos(data.servicos)
  }, [data.hangar, data.servicos])

  const handleChange = (novoData: Step2Data) => {
    onChange(novoData)
    setHangar(novoData.hangar !== undefined ? novoData.hangar : hangar)
    setServicos(novoData.servicos !== undefined ? novoData.servicos : servicos)
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-4">
        <h5 className="text-sm font-bold text-foreground mb-3">Hangaragem</h5>
        
        <div className="grid grid-cols-2 gap-2 mb-3">
          {['CONCLUIDO', 'NAO_APLICAVEL'].map((status) => {
            return (
              <div
                key={status}
                className={cn(
                  'rounded-xl border border-card bg-card p-3 flex items-center gap-2 cursor-pointer select-none',
                  hangar === status ? 'border-primary bg-primary/5' : 'border-transparent'
                )}
                onClick={() => handleChange({ ...data, hangar: status })}
                style={{ cursor: 'pointer' }}
              >
                <span className="text-sm font-medium text-foreground">
                  {status === 'CONCLUIDO' ? 'Concluído' : 'Não Aplicável'}
                </span>
                <input
                  type="radio"
                  name="hangar_status"
                  value={status}
                  checked={hangar === status}
                  onChange={(e) => handleChange({ ...data, hangar: status })}
                  style={{ display: 'none' }}
                />
              </div>
            )
          })}
        </div>

        {/* Serviços adicionais - apenas selector, sem escrita */}
        <div className="mt-3 rounded-xl border border-border bg-card p-4">
          <h5 className="text-sm font-bold text-foreground mb-2">Serviços Adicionais</h5>
          
          <Select
            value={Object.keys(servicos).find(k => servicos[k]?.estado) || ''}
            onValueChange={(v) => {
              if (v) {
                handleChange({ ...data, servicos: { ...servicos, [v]: servicos[v] } })
              }
            }}
            className="w-full mb-2 rounded border border-border p-2 text-sm"
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="HANGAR">Hangar</SelectItem>
              <SelectItem value="GPU">GPU</SelectItem>
              <SelectItem value="AR_CONDICIONADO">Ar-condicionado</SelectItem>
              <SelectItem value="TRANSF">Transfer</SelectItem>
            </SelectContent>
          </Select>

          {Object.keys(servicos).length > 0 && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              {['HANGAR', 'GPU', 'AR_CONDICIONADO', 'TRANSF'].map((tipo) => {
                const s = servicos[tipo]
                if (!s) return null
                return (
                  <div key={tipo} className="rounded-xl border border-border bg-card p-3 flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {tipo === 'HANGAR' ? 'Hangar' :
                        tipo === 'GPU' ? 'GPU' :
                        tipo === 'AR_CONDICIONADO' ? 'Ar-condicionado' : 'Transfer'}
                    </span>
                    <select
                      value={s.estado || ''}
                      onChange={(e) => handleChange({ ...data, servicos: { ...servicos, [tipo]: { estado: e.target.value } } })}
                      className="ec-input rounded w-24 p-1.5 text-sm"
                    >
                      <option value="">Seletor</option>
                      <option value="CONCLUIDO">Concluído</option>
                      <option value="NAO_APLICAVEL">Não Aplicável</option>
                    </select>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
