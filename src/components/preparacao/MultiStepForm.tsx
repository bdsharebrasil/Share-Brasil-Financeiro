import { useState } from 'react'
import { Step1InformacoesGerais } from './steps/Step1InformacoesGerais'
import { Step2Servicos } from './steps/Step2Servicos'
import { Step3Hotel } from './steps/Step3Hotel'
import { Step4Confirmacao } from './steps/Step4Confirmacao'

// Componentes simples - usando props diretas
function Step1({ data, setData }: any) {
  return <Step1InformacoesGerais data={data} setData={setData} />
}
function Step2({ data, setData }: any) {
  return <Step2Servicos data={data} onChange={setData} />
}
function Step3({ data, setData }: any) {
  return <Step3Hotel data={data} onChange={setData} />
}
function Step4({ resumo, onFinalizar }: any) {
  return <Step4Confirmacao resumo={resumo} onFinalizar={onFinalizar} />
}

export function MultiStepForm({ onStepComplete, onFinish }: any) {
  const [currentStep, setCurrentStep] = useState('1')
  const [stepData, setStepData] = useState({})
  const [allData, setAllData] = useState({})

  const nextStep = (step: string) => {
    setCurrentStep(step)
    onStepComplete(Number(step), allData)
  }

  const prevStep = (step: string) => {
    setCurrentStep(step)
  }

  const handleSubmit = () => {
    setAllData({ ...allData, ...stepData })
    onFinish(allData)
  }

  const stepComponents: Record<string, React.FC<any>> = {
    '1': Step1,
    '2': Step2,
    '3': Step3,
    '4': Step4,
  }

  const CurrentStepComponent = stepComponents[currentStep]

  return (
    <div className="space-y-6">
      <div className="flex justify-between text-xs font-medium text-muted-foreground mb-4">
        <span>1</span>
        <span className="relative flex-1 bg-muted/30 rounded-hl px-2">
          <span className="absolute left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs rounded-full h-2.5 w-2.5">1</span>
        </span>
        <span>2</span>
        <span className="relative flex-1 bg-muted/30 rounded-hl px-2">
          <span className="absolute left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs rounded-full h-2.5 w-2.5">2</span>
        </span>
        <span>3</span>
        <span className="relative flex-1 bg-muted/30 rounded-hl px-2">
          <span className="absolute left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs rounded-full h-2.5 w-2.5">3</span>
        </span>
        <span>4</span>
      </div>

      <CurrentStepComponent data={stepData} setData={setStepData as any} />

      <div className="flex justify-between mt-6">
        {currentStep !== '1' && (
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-secondary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={() => prevStep('1')}
          >
            Anterior
          </button>
        )}

        {currentStep === '4' ? (
          <button type="button" onClick={handleSubmit} className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Finalizar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => nextStep(String(Number(currentStep) + 1))}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Próximo
          </button>
        )}
      </div>
    </div>
  )
}
