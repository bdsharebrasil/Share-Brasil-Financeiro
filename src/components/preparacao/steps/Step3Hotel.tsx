import { useState, useCallback } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Mail, Loader2, CheckCircle, AlertCircle, Clock } from 'lucide-react'

export type QuartoTipo = 'SINGLE' | 'DUPLO' | 'DUPLO_INDIVIDUAL' | 'TRIPLO' | 'OUTRO'

export type HotelData = {
  hotelId?: string
  hotelNome?: string
  hotelEmail?: string
  hotelCidade?: string
  hotelIcao?: string
  quartoTipo?: QuartoTipo
  quartoOutro?: string
  quantidadeHospedes?: number
  checkin?: string
  checkout?: string
  hospedes?: string
  telefoneHospede?: string
  emailHospede?: string
  cafeEstado?: 'INCLUIDO' | 'A_PARTE' | 'NAO_OFERECE' | 'A_CONFIRMAR'
  cafeValor?: string
  valorAcordado?: string
  observacao?: string
  // Status do fluxo de reserva
  reservaStatus?: 'IDLE' | 'ENVIANDO' | 'AGUARDANDO' | 'CONFIRMADA' | 'ERRO'
  reservaId?: string
  requisicaoId?: string
}

const QUARTO_OPCOES: { value: QuartoTipo; label: string }[] = [
  { value: 'SINGLE', label: 'Single / Individual' },
  { value: 'DUPLO', label: 'Casal / Duplo' },
  { value: 'DUPLO_INDIVIDUAL', label: 'Casal / Individual' },
  { value: 'TRIPLO', label: 'Triplo' },
  { value: 'OUTRO', label: 'Outro' },
]

const CAFE_OPCOES = [
  { value: 'INCLUIDO', label: 'Incluído na diária' },
  { value: 'A_PARTE', label: 'Pago à parte' },
  { value: 'NAO_OFERECE', label: 'Não oferece' },
  { value: 'A_CONFIRMAR', label: 'A confirmar' },
]

function gerarTemplateEmail(hotel: HotelData, vooNumero?: string): { assunto: string; corpo: string } {
  const hospedes = hotel.hospedes?.split('\n').filter(Boolean).join('\n') || 'Não informado'
  const assunto = `Solicitação de reserva — ${hotel.hotelNome || 'Hotel'} — Voo ${vooNumero || ''}`
  
  const corpo = `
Solicitação de reserva Share Brasil

Hotel: ${hotel.hotelNome || 'Não informado'}
Voo: ${vooNumero || 'Não informado'}
Escala: ${hotel.hotelCidade || hotel.hotelIcao || 'Não informada'}
Check-in: ${hotel.checkin || 'Não informado'}
Check-out: ${hotel.checkout || 'Não informado'}
Tipo de quarto: ${hotel.quartoTipo ? QUARTO_OPCOES.find(o => o.value === hotel.quartoTipo)?.label || hotel.quartoTipo : 'Não informado'}
${hotel.quartoOutro ? `Outro tipo: ${hotel.quartoOutro}` : ''}
Quartos: ${hotel.quantidadeHospedes || 1}
Hóspedes: ${hotel.quantidadeHospedes || 1}
Telefone do hóspede: ${hotel.telefoneHospede || 'Não informado'}
Café da manhã: ${hotel.cafeEstado ? CAFE_OPCOES.find(o => o.value === hotel.cafeEstado)?.label || hotel.cafeEstado : 'A confirmar'}${hotel.cafeValor ? ` - R$ ${hotel.cafeValor}` : ''}
Valor acordado: ${hotel.valorAcordado || 'Não informado'}
Observações: ${hotel.observacao || 'Nenhuma'}

Hóspedes:
${hospedes}

--
Share Brasil
`.trim()

  return { assunto, corpo }
}

function abrirEmailComTemplate(destinatario: string, assunto: string, corpo: string) {
  const mailto = `mailto:${encodeURIComponent(destinatario)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`
  window.open(mailto, '_blank')
}

export function Step3Hotel({ 
  data, 
  onChange, 
  vooNumero,
  onReservaEnviada 
}: { 
  data: HotelData
  onChange: (data: HotelData) => void
  vooNumero?: string
  onReservaEnviada?: (reservaId: string) => void
}) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [statusReserva, setStatusReserva] = useState<HotelData['reservaStatus']>(data.reservaStatus || 'IDLE')
  const [reservaId, setReservaId] = useState<string | null>(data.reservaId || null)
  const [destinatarioEditavel, setDestinatarioEditavel] = useState(data.hotelEmail || '')

  const handleChange = useCallback((campo: keyof HotelData, valor: any) => {
    onChange({ ...data, [campo]: valor })
  }, [data, onChange])

  const handleInputChange = useCallback((campo: keyof HotelData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    handleChange(campo, e.target.value)
  }, [handleChange])

  const validarFormulario = (): string | null => {
    if (!data.hotelId) return 'Selecione um hotel'
    if (!data.checkin) return 'Informe o check-in'
    if (!data.checkout) return 'Informe o check-out'
    if (data.checkout <= data.checkin) return 'Check-out deve ser após check-in'
    if (!data.quartoTipo) return 'Selecione o tipo de quarto'
    if (data.quartoTipo === 'OUTRO' && !data.quartoOutro) return 'Informe o tipo de quarto'
    if (!data.quantidadeHospedes || data.quantidadeHospedes < 1) return 'Informe a quantidade de hóspedes (mín. 1)'
    if (!data.hospedes?.trim()) return 'Informe os nomes dos hóspedes'
    if (!data.telefoneHospede?.trim()) return 'Informe o telefone do hóspede'
    if (!destinatarioEditavel?.trim()) return 'Informe o e-mail do hotel'
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(destinatarioEditavel)) return 'E-mail do hotel inválido'
    return null
  }

  const handleEnviarSolicitacao = async () => {
    const erroValidacao = validarFormulario()
    if (erroValidacao) {
      setErro(erroValidacao)
      return
    }

    setEnviando(true)
    setErro(null)
    setStatusReserva('ENVIANDO')

    try {
      // Chama backend /reservar-hotel
      // O backend já envia o email via Resend
      const response = await fetch(`/api/preparacao/reservar-hotel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requisicaoId: data.requisicaoId || `req_${Date.now()}`,
          escalaId: data.hotelIcao, // será mapeado no backend
          servicoId: 'hotel_servico', // será mapeado no backend
          versao: 1,
        }),
      })

      const resultado = await response.json()

      if (!response.ok) {
        throw new Error(resultado.error || 'Erro ao enviar solicitação')
      }

      setReservaId(resultado.id)
      setStatusReserva('AGUARDANDO')
      onChange({ ...data, reservaStatus: 'AGUARDANDO', reservaId: resultado.id, requisicaoId: data.requisicaoId })

      // Abre mailto como fallback/confirmação visual
      const { assunto, corpo } = gerarTemplateEmail(data, vooNumero)
      abrirEmailComTemplate(destinatarioEditavel, assunto, corpo)

      onReservaEnviada?.(resultado.id)

    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro desconhecido')
      setStatusReserva('ERRO')
      onChange({ ...data, reservaStatus: 'ERRO' })
    } finally {
      setEnviando(false)
    }
  }

  const handleConfirmarResposta = () => {
    // Hotel respondeu confirmando - atualiza status
    setStatusReserva('CONFIRMADA')
    onChange({ ...data, reservaStatus: 'CONFIRMADA' })
  }

  const getStatusIcon = () => {
    switch (statusReserva) {
      case 'ENVIANDO': return <Loader2 className="w-4 h-4 animate-spin" />
      case 'AGUARDANDO': return <Clock className="w-4 h-4" />
      case 'CONFIRMADA': return <CheckCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-500" />
      case 'ERRO': return <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-500" />
      default: return <Mail className="w-4 h-4" />
    }
  }

  const getStatusLabel = () => {
    switch (statusReserva) {
      case 'ENVIANDO': return 'Enviando...'
      case 'AGUARDANDO': return 'Solicitação enviada — aguardando confirmação do hotel'
      case 'CONFIRMADA': return 'Reserva confirmada ✓'
      case 'ERRO': return `Erro: ${erro || 'Desconhecido'}`
      default: return 'Pronto para enviar'
    }
  }

  const getStatusColor = () => {
    switch (statusReserva) {
      case 'ENVIANDO': return 'text-blue-700 dark:text-blue-500 bg-blue-50 border-blue-200'
      case 'AGUARDANDO': return 'text-amber-600 bg-amber-50 border-amber-200'
      case 'CONFIRMADA': return 'text-emerald-600 bg-emerald-50 border-emerald-200'
      case 'ERRO': return 'text-red-600 bg-red-50 border-red-200'
      default: return 'text-muted-foreground bg-muted/30 border-border'
    }
  }

  return (
    <div className="space-y-4">
      {/* Hotel Selection */}
      <div className="rounded-xl border border-border bg-card p-4">
        <h5 className="text-sm font-bold text-foreground mb-3">Hotel</h5>
        
        <Select value={data.hotelId || ''} onValueChange={(v) => handleChange('hotelId', v)} disabled={enviando}>
          <SelectTrigger className="mb-3">
            <SelectValue placeholder="Buscar hotel por nome, cidade ou ICAO" />
          </SelectTrigger>
          <SelectContent>
            {/* Hotels seriam carregados via API - placeholder */}
            <SelectItem value="">Nenhum hotel selecionado</SelectItem>
          </SelectContent>
        </Select>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Hotel (nome)</label>
            <Input value={data.hotelNome || ''} onChange={handleInputChange('hotelNome')} disabled={enviando} />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Cidade / ICAO</label>
            <Input value={data.hotelCidade || data.hotelIcao || ''} onChange={handleInputChange('hotelCidade')} disabled={enviando} />
          </div>
        </div>

        <div className="mt-3">
          <label className="text-xs font-semibold text-muted-foreground">E-mail do hotel (editável)</label>
          <Input
            type="email"
            value={destinatarioEditavel}
            onChange={(e) => setDestinatarioEditavel(e.target.value)}
            placeholder="reservas@hotel.com"
            disabled={enviando}
          />
        </div>
      </div>

      {/* Quarto & Hóspedes */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <h5 className="text-sm font-bold text-foreground mb-3">Quarto</h5>
          
          <Select value={data.quartoTipo || ''} onValueChange={(v) => handleChange('quartoTipo', v)} disabled={enviando}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione o tipo" />
            </SelectTrigger>
            <SelectContent>
              {QUARTO_OPCOES.map((opcao) => (
                <SelectItem key={opcao.value} value={opcao.value}>{opcao.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {data.quartoTipo === 'OUTRO' && (
            <Input
              className="mt-2"
              value={data.quartoOutro || ''}
              onChange={handleInputChange('quartoOutro')}
              placeholder="Descreva o tipo de quarto"
              disabled={enviando}
            />
          )}

          <div className="mt-3">
            <label className="text-xs font-semibold text-muted-foreground">Quantidade de hóspedes</label>
            <Input
              type="number"
              min="1"
              value={data.quantidadeHospedes || 1}
              onChange={(e) => handleChange('quantidadeHospedes', Number(e.target.value))}
              disabled={enviando}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h5 className="text-sm font-bold text-foreground mb-3">Datas</h5>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Check-in</label>
              <Input
                type="date"
                value={data.checkin || ''}
                onChange={handleInputChange('checkin')}
                disabled={enviando}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Check-out</label>
              <Input
                type="date"
                value={data.checkout || ''}
                onChange={handleInputChange('checkout')}
                disabled={enviando}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hóspedes */}
      <div className="rounded-xl border border-border bg-card p-4">
        <h5 className="text-sm font-bold text-foreground mb-3">Hóspedes</h5>
        
        <div className="space-y-2">
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Nomes dos hóspedes (um por linha)</label>
            <textarea
              className="ec-input min-h-[80px]"
              value={data.hospedes || ''}
              onChange={handleInputChange('hospedes')}
              placeholder="João Silva&#10;Maria Santos"
              disabled={enviando}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Telefone</label>
              <Input
                type="tel"
                value={data.telefoneHospede || ''}
                onChange={handleInputChange('telefoneHospede')}
                placeholder="(11) 99999-9999"
                disabled={enviando}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
              <Input
                type="email"
                value={data.emailHospede || ''}
                onChange={handleInputChange('emailHospede')}
                placeholder="hospede@email.com"
                disabled={enviando}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Café da manhã & Valor */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <h5 className="text-sm font-bold text-foreground mb-3">Café da manhã</h5>
          
          <Select value={data.cafeEstado || ''} onValueChange={(v) => handleChange('cafeEstado', v)} disabled={enviando}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {CAFE_OPCOES.map((opcao) => (
                <SelectItem key={opcao.value} value={opcao.value}>{opcao.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            className="mt-2"
            type="text"
            value={data.cafeValor || ''}
            onChange={handleInputChange('cafeValor')}
            placeholder="Valor (ex: 45,00)"
            disabled={enviando}
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h5 className="text-sm font-bold text-foreground mb-3">Valor acordado</h5>
          <Input
            value={data.valorAcordado || ''}
            onChange={handleInputChange('valorAcordado')}
            placeholder="R$ 0,00"
            disabled={enviando}
          />
        </div>
      </div>

      {/* Observações */}
      <div className="rounded-xl border border-border bg-card p-4">
        <h5 className="text-sm font-bold text-foreground mb-3">Observações</h5>
        <textarea
          className="ec-input min-h-[60px]"
          value={data.observacao || ''}
          onChange={handleInputChange('observacao')}
          placeholder="Observações para o hotel..."
          disabled={enviando}
        />
      </div>

      {/* Status & Ação de Envio */}
      <div className={cn(
        'rounded-xl border p-4 transition-colors',
        getStatusColor(),
        statusReserva === 'IDLE' ? 'border-border bg-muted/30' : ''
      )}>
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">{getStatusIcon()}</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">{getStatusLabel()}</p>
            {reservaId && (
              <p className="text-xs font-mono text-muted-foreground mt-1">Reserva ID: {reservaId}</p>
            )}
          </div>
          
          {statusReserva === 'IDLE' && (
            <Button
              onClick={handleEnviarSolicitacao}
              disabled={enviando}
              className="flex-shrink-0"
            >
              <Mail className="w-4 h-4 mr-2" />
              {enviando ? 'Enviando...' : 'Enviar solicitação de reserva'}
            </Button>
          )}
          
          {statusReserva === 'AGUARDANDO' && (
            <Button
              variant="outline"
              onClick={handleConfirmarResposta}
              className="flex-shrink-0 border-emerald-300 text-emerald-600 hover:bg-emerald-50"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Hotel confirmou
            </Button>
          )}
          
          {statusReserva === 'ERRO' && (
            <Button
              variant="outline"
              onClick={handleEnviarSolicitacao}
              className="flex-shrink-0 border-red-300 text-red-600 hover:bg-red-50"
            >
              Tentar novamente
            </Button>
          )}
        </div>
      </div>

      {erro && statusReserva !== 'ERRO' && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 text-sm" role="alert">
          {erro}
        </div>
      )}
    </div>
  )
}
