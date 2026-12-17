import { useState } from 'react'
import { Button } from '@/components/ui/button'

export type Step4Data = {
  resumo: any
  onFinalizar: () => void
}

export function Step4Confirmacao({ resumo, onFinalizar }: Step4Data) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Resumo do Checklist</h3>
      
      <div className="bg-muted/30 rounded-lg p-4 mb-4">
        <p className="text-xs font-medium text-muted-foreground">Informações Gerais</p>
        <p className="text-sm">{resumo?.aeronave || 'Não informado'}</p>
        <p className="text-sm">{resumo?.icao || 'Não informado'}</p>
      </div>
      
      <div className="bg-muted/30 rounded-lg p-4 mb-4">
        <p className="text-xs font-medium text-muted-foreground">Serviços</p>
        <p className="text-sm">
          {resumo?.hangaragem !== undefined ? 'Hangaragem: ' + (resumo?.hangaragem === 'CONCLUIDO' ? 'Concluído' : resumo?.hangaragem || 'Pendente') : 'Não informado'}
        </p>
        <p className="text-sm">
          {resumo?.gpu !== undefined ? 'GPU: ' + (resumo?.gpu === 'CONCLUIDO' ? 'Concluído' : resumo?.gpu || 'Pendente') : 'Não informado'}
        </p>
        <p className="text-sm">
          {resumo?.ar_condicionado !== undefined ? 'Ar-condicionado: ' + (resumo?.ar_condicionado === 'CONCLUIDO' ? 'Concluído' : resumo?.ar_condicionado || 'Pendente') : 'Não informado'}
        </p>
      </div>
      
      <div className="bg-muted/30 rounded-lg p-4 mb-4">
        <p className="text-xs font-medium text-muted-foreground">Hotel</p>
        <p className="text-sm">
          {resumo?.quartoTipo || 'Não selecionado'} - {resumo?.quantidadeHospedes || 0} hóspedes
        </p>
      </div>
      
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={onFinalizar}
          className="flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Finalizar Checklist
        </Button>
      </div>
    </div>
  )
}
