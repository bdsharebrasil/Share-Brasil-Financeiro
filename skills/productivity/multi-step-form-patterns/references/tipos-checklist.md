# Tipos TypeScript para Dados do Checklist

## Tipos de Serviço
```tsx
export type ServicoTipo = 'HANGAR' | 'GPU' | 'AR_CONDICIONADO' | 'TRANSF'

export type ServicoItem = {
  estado?: 'CONCLUIDO' | 'NAO_APLICAVEL' | undefined
  cadastro_id?: string
  origem?: string
  icao?: string
  telefone?: string
  email?: string
  endereco?: string
}
```

## Estado do Checklist por step
```tsx
export type Step1Data = {
  aeronave?: string
  icao?: string
  cadastro_id?: string
}

export type Step2Data = {
  servicos?: Record<ServicoTipo, ServicoItem>
  hangarAberto?: boolean
  selected_tipo?: string
}

export type Step3Data = {
  quartoTipo?: 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'OUTRO'
  quantidadeHospedes?: number
  cidade?: string
  enderecoHotel?: string
}

export type Step4Data = {
  resumo: any
  onFinalizar: () => void
}
```

## Data flow entre steps
```tsx
export type ChecklistAllData = {
  step1: Step1Data
  step2: Step2Data
  step3: Step3Data
  step4: Step4Data
  onStepComplete: (step: number, data: ChecklistAllData) => void
  onFinish: (data: ChecklistAllData) => void
}
```
