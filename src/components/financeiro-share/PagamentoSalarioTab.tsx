import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { lerCompetenciaFolha, guardarCompetenciaFolha, escolherCompetenciaFolha, type CompetenciaFolha } from '@/lib/folha-competencia'
import { useEffect, useMemo, useState } from 'react'
import { Calendar, ChevronDown, Eye, FileText, Pencil, Receipt, Save, Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buscarGestaoColaboradores, type ColaboradorGestao } from '@/lib/colaborador-api'
import { buscarOpcoesFinanceiroShare, type ContaBancaria } from '@/lib/financeiro-share-api'
import { formatCentavos, parseReaisToCentavos } from '@/lib/money'
import { type HoleriteLido } from '@/lib/holerite-parser'
import { campoDoHolerite, preencherLiquidoHolerite, chaveRegistroFolha, dadosHoleriteSalvos, valorFolhaValido, type CampoFolha } from '@/lib/holerite-pagamento'
import { HoleriteImportado } from './HoleriteImportado'
import {
  buscarPagamentosFolha,
  carregarAnexoPagamentoFolha,
  excluirPagamentosFolhaColaborador,
  enviarAnexoPagamentoFolha,
  registrarPagamentoFolha,
  lerHoleriteArquivo,
  type ItemPagamentoPayload,
  type PagamentoFolha,
  type RotuloPagamento,
} from '@/lib/pagamentoSalarioApi'
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type Campo = CampoFolha
type Linha = {
  userId: string
  pagamentoId?: string
  versaoPagamento?: string | null
  correcaoOriginal?: Linha
  motivoCorrecao?: string
  campoSelecionado?: Campo
  nome: string
  valores: Record<Campo, string>
  contaId: string
  dataPagamento: string
  dataPrevista: string
  observacoes: string
  holeriteUrl: string | null
  comprovantes: Array<{ id?: string; rotulo: RotuloPagamento; url: string }>
  rotuloComprovante: RotuloPagamento
  status: PagamentoFolha['status'] | null
  registrado: boolean
  dirty: boolean
  loading: boolean
  jaPago: boolean
  holeriteDados: HoleriteLido | null
  campoHolerite: Campo | null
}

const MAPA_CAMPOS: Record<Campo, { rotulo: RotuloPagamento; tipo: ItemPagamentoPayload['tipo_pagamento']; label: string }> = {
  salario: { rotulo: 'SALARIO', tipo: 'SALARIO', label: 'Salário' },
  ferias: { rotulo: 'FERIAS', tipo: 'FERIAS', label: 'Férias' },
  decimo1: { rotulo: '13_P1', tipo: 'DECIMO_TERCEIRO', label: '13º — P1' },
  decimo2: { rotulo: '13_P2', tipo: 'DECIMO_TERCEIRO', label: '13º — P2' },
  beneficio: { rotulo: 'BENEFICIO', tipo: 'OUTRO', label: 'Benefício' },
  horasVoo: { rotulo: 'HORAS_VOO', tipo: 'OUTRO', label: 'Horas de voo' },
  extra: { rotulo: 'EXTRA', tipo: 'OUTRO', label: 'Extra' },
  rescisao: { rotulo: 'RESCISAO', tipo: 'RESCISAO', label: 'Rescisão' },
  adiantamento: { rotulo: 'ADIANTAMENTO', tipo: 'ADIANTAMENTO', label: 'Adiantamento' },
}
const CAMPOS = Object.keys(MAPA_CAMPOS) as Campo[]
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const valoresVazios = (): Record<Campo, string> => ({ salario: '', ferias: '', decimo1: '', decimo2: '', beneficio: '', horasVoo: '', extra: '', rescisao: '', adiantamento: '' })
const centavosParaTexto = (valor: number) => (valor / 100).toFixed(2)

function montarLinha(colaborador: ColaboradorGestao, pagamentos: PagamentoFolha[], campoSelecionado?: Campo): Linha {
  const itens = pagamentos.filter((pagamento) => pagamento.user_id === colaborador.id && pagamento.status !== 'CANCELADO' && (!campoSelecionado || pagamento.rotulo === MAPA_CAMPOS[campoSelecionado].rotulo))
  const valores = valoresVazios()
  for (const pagamento of itens) {
    const campo = CAMPOS.find((key) => MAPA_CAMPOS[key].rotulo === pagamento.rotulo)
    if (campo) valores[campo] = centavosParaTexto(Number(pagamento.valor_centavos))
  }
  const referencia = itens[0]
  const dados = dadosHoleriteSalvos(itens.find(item=>item.holerite_dados_json)?.holerite_dados_json)
  const comprovantes: Linha['comprovantes'] = []
  const urlsVistas = new Set<string>()
  for (const item of itens) {
    let anexos: Array<{ id?: string; url?: string }> = []
    try {
      const parsed = item.comprovantes_json ? JSON.parse(item.comprovantes_json) : []
      if (Array.isArray(parsed)) anexos = parsed
    } catch { /* coleção ausente ou inválida */ }
    for (const anexo of anexos) {
      if (typeof anexo.url !== 'string' || urlsVistas.has(anexo.url)) continue
      urlsVistas.add(anexo.url)
      const rotulo = item.rotulo && CAMPOS.some(campo => MAPA_CAMPOS[campo].rotulo === item.rotulo)
        ? item.rotulo as RotuloPagamento : 'EXTRA'
      comprovantes.push({ ...(typeof anexo.id === 'string' ? { id: anexo.id } : {}), rotulo, url: anexo.url })
    }
  }
  for (const item of itens) {
    if (!item.comprovante_url || urlsVistas.has(item.comprovante_url)) continue
    urlsVistas.add(item.comprovante_url)
    const rotulo = item.rotulo && CAMPOS.some(campo => MAPA_CAMPOS[campo].rotulo === item.rotulo)
      ? item.rotulo as RotuloPagamento : 'EXTRA'
    comprovantes.push({ rotulo, url: item.comprovante_url })
  }
  return {
    userId: colaborador.id,
    pagamentoId: referencia?.id,
    versaoPagamento: referencia?.idempotency_key ?? null,
    correcaoOriginal: undefined,
    motivoCorrecao: '',
    campoSelecionado,
    nome: colaborador.nome_exibicao || colaborador.nome_completo,
    valores,
    contaId: referencia?.conta_pagamento_id || '',
    dataPagamento: referencia?.data_pagamento || referencia?.data_prevista || '',
    dataPrevista: referencia?.data_prevista || '',
    observacoes: referencia?.observacoes || '',
    holeriteUrl: itens.find((item) => item.holerite_url)?.holerite_url ?? null,
    comprovantes,
    rotuloComprovante: campoSelecionado ? MAPA_CAMPOS[campoSelecionado].rotulo : 'SALARIO',
    status: itens.some((item) => item.status === 'PAGO') ? 'PAGO' : referencia?.status ?? null,
    registrado: itens.length > 0,
    dirty: false,
    loading: false,
    jaPago: itens.length > 0 && itens.every(item=>item.status === 'PAGO'),
    holeriteDados: dados,
    campoHolerite: dados ? CAMPOS.find(campo=>MAPA_CAMPOS[campo].rotulo === dados.rotuloPagamento) || campoDoHolerite(dados) : null,
  }
}

function totalCentavos(linha: Linha) {
  return CAMPOS.reduce((total, campo) => total + parseReaisToCentavos(linha.valores[campo]), 0)
}

export function PagamentoSalarioTab() {
  const dataAtual = new Date()
  const [competenciaPreferida] = useState(() => { try { return lerCompetenciaFolha(window.sessionStorage) } catch { return null } })
  const [competenciasSalvas, setCompetenciasSalvas] = useState<CompetenciaFolha[]>([])
  const [colaboradores, setColaboradores] = useState<ColaboradorGestao[]>([])
  const [contas, setContas] = useState<ContaBancaria[]>([])
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [campoSelecionado, setCampoSelecionado] = useState<Campo>('salario')
  const [mes, setMes] = useState(String(competenciaPreferida?.mes || dataAtual.getMonth() + 1).padStart(2, '0'))
  const [ano, setAno] = useState(String(competenciaPreferida?.ano || dataAtual.getFullYear()))
  const [carregandoBase, setCarregandoBase] = useState(true)
  const [carregando, setCarregando] = useState(false)
  const [erroBase, setErroBase] = useState('')
  const [podeMarcarPago, setPodeMarcarPago] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ url: string; pdf: boolean; tipo: 'holerite' | 'comprovante' } | null>(null)
  const anos = [...new Set([...Array.from({ length: 7 }, (_, index) => String(dataAtual.getFullYear() - 3 + index)), ano])].sort()
  const alterarCompetencia = (campo: 'ano' | 'mes', valor: string) => {
    if (linhas.some(l=>l.loading || l.dirty)) return toast.info('Salve ou descarte as alterações antes de trocar a competência.')
    if (campo === 'ano') setAno(valor); else setMes(valor)
    setLinhas([]); setExpandido(null)
  }

  useEffect(() => {
    let ativo = true
    void Promise.all([buscarGestaoColaboradores(), buscarOpcoesFinanceiroShare()])
      .then(([pessoas, opcoes]) => {
        if (!ativo) return
        setColaboradores(pessoas.filter((pessoa) => String(pessoa.status ?? 'ativo').toLowerCase() === 'ativo'))
        setContas((opcoes.contas_bancarias ?? []).filter((conta) =>
          (!conta.tipo_caixa || conta.tipo_caixa.toUpperCase() === 'SHARE') && conta.ativo !== 0 && conta.ativo !== false,
        ))
      })
      .catch((cause: unknown) => {
        if (ativo) setErroBase(userFacingMessage(cause, 'Não foi possível carregar os dados do Financeiro Share.'))
      })
      .finally(() => { if (ativo) setCarregandoBase(false) })
    return () => { ativo = false }
  }, [])

  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url) }, [preview])

  useEffect(() => {
    try { guardarCompetenciaFolha(window.sessionStorage, { ano: Number(ano), mes: Number(mes) }) } catch { /* armazenamento indisponível */ }
  }, [ano, mes])

  useEffect(() => {
    if (carregandoBase || erroBase) return
    let ativo = true
    setCarregando(true)
    void (async () => {
      const agora = new Date()
      const inicial = competenciaPreferida || { ano: agora.getFullYear(), mes: agora.getMonth() + 1 }
      let folha = await buscarPagamentosFolha(inicial.ano, inicial.mes)
      const destino = escolherCompetenciaFolha(competenciaPreferida, inicial, folha.competencias || [])
      if (destino.ano !== inicial.ano || destino.mes !== inicial.mes) folha = await buscarPagamentosFolha(destino.ano, destino.mes)
      if (!ativo) return
      setAno(String(destino.ano)); setMes(String(destino.mes).padStart(2, '0'))
      setCompetenciasSalvas(folha.competencias || [])
      setPodeMarcarPago(folha.pode_marcar_pago === true)
      setLinhas(colaboradores.map(pessoa => montarLinha(pessoa, folha.pagamentos, campoSelecionado)).sort((a,b) => Number(b.registrado) - Number(a.registrado) || a.nome.localeCompare(b.nome, 'pt-BR')))
    })().catch(cause => { if (ativo) toast.error(userFacingMessage(cause, 'Não foi possível carregar a folha.')) })
      .finally(() => { if (ativo) setCarregando(false) })
    return () => { ativo = false }
  }, [carregandoBase, erroBase, colaboradores, competenciaPreferida])

  useEffect(() => {
    if (!linhas.some(l => l.dirty)) return
    const avisar = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [linhas])

  const patch = (userId: string, mudanca: Partial<Linha>) => {
    setLinhas((atuais) => atuais.map((linha) => linha.userId === userId ? { ...linha, ...mudanca } : linha))
  }
  const patchValor = (userId: string, campo: Campo, valor: string) => {
    setLinhas((atuais) => atuais.map((linha) => linha.userId === userId
      ? { ...linha, valores: { ...linha.valores, [campo]: valor }, dirty: true }
      : linha))
  }

  const carregarPeriodo = async (campo = campoSelecionado, descartar = false) => {
    if (!descartar && linhas.some(l => l.dirty)) return toast.info('Salve as alterações antes de recarregar a competência.')
    if (!ano || !mes) return toast.error('Selecione mês e ano.')
    setCarregando(true)
    try {
      const { pagamentos, pode_marcar_pago, competencias } = await buscarPagamentosFolha(Number(ano), Number(mes))
      setCompetenciasSalvas(competencias || [])
      setPodeMarcarPago(pode_marcar_pago === true)
      const novasLinhas = colaboradores.map((colaborador) => montarLinha(colaborador, pagamentos, campo))
      novasLinhas.sort((a, b) => Number(b.registrado) - Number(a.registrado) || a.nome.localeCompare(b.nome, 'pt-BR'))
      setCampoSelecionado(campo)
      setLinhas(novasLinhas)
      setExpandido(null)
    } catch (cause) {
      toast.error(userFacingMessage(cause, "Não foi possível carregar os pagamentos."))
    } finally {
      setCarregando(false)
    }
  }

  const salvar = async (userId: string, silencioso = false, importacao?: { linha: Linha; ano: number; mes: number }): Promise<boolean> => {
    const linha = importacao?.linha || linhas.find((item) => item.userId === userId)
    const anoRegistro = importacao?.ano ?? Number(ano), mesRegistro = importacao?.mes ?? Number(mes)
    const corrigindoPago = Boolean(linha?.correcaoOriginal)
    const registrarPago = corrigindoPago || (!importacao && linha?.jaPago)
    if (!linha || (linha.status === 'PAGO' && (!corrigindoPago || !podeMarcarPago))) return false
    if (corrigindoPago && (!linha.pagamentoId || !linha.campoSelecionado || !linha.motivoCorrecao?.trim())) {
      toast.error('Informe o motivo da correção antes de salvar.')
      return false
    }
    if (registrarPago && (!linha.dataPagamento || !linha.contaId)) {
      toast.error('Informe a data efetiva e a conta Share para registrar como pago.'); return false
    }
    if (linha.holeriteDados && !linha.campoHolerite) {
      toast.error('Selecione em qual campo aplicar o líquido do holerite.'); return false
    }
    const campos = linha.campoSelecionado ? [linha.campoSelecionado] : CAMPOS
    const itens = campos.map((campo) => ({
      rotulo: MAPA_CAMPOS[campo].rotulo,
      tipo_pagamento: MAPA_CAMPOS[campo].tipo,
      valor_centavos: parseReaisToCentavos(linha.valores[campo]),
      preenchido: linha.valores[campo].trim() !== '',
    }))
    if (CAMPOS.some(campo=>linha.valores[campo].trim() !== '' && !valorFolhaValido(linha.valores[campo])) || itens.some((item) => item.preenchido && item.valor_centavos < 0)) {
      toast.error('Informe valores válidos, iguais ou maiores que zero.')
      return false
    }
    const itensPayload: ItemPagamentoPayload[] = itens
      .filter((item) => item.preenchido && item.valor_centavos >= 0)
      .map(({ preenchido: _preenchido, ...item }) => item)
    if (!itensPayload.length) {
      toast.error(`Informe ao menos um valor para ${linha.nome}. Para remover a competência inteira, use Excluir.`)
      return false
    }
    if (linha.comprovantes.some(comprovante => !itensPayload.some(item => item.rotulo === comprovante.rotulo))) {
      toast.error('Cada comprovante precisa estar associado a um pagamento com valor informado. Confira a categoria do comprovante.')
      return false
    }

    patch(userId, { loading: true })
    try {
      const chave = await chaveRegistroFolha(userId, String(anoRegistro), String(mesRegistro), { itens: itensPayload, data: linha.dataPagamento, prevista:linha.dataPrevista, conta: linha.contaId, status: registrarPago, holerite: linha.holeriteDados, anexo: linha.holeriteUrl, comprovantes: linha.comprovantes, observacoes: linha.observacoes, ...(corrigindoPago ? { versao: linha.versaoPagamento, motivo: linha.motivoCorrecao?.trim() } : {}) })
      const resposta = await registrarPagamentoFolha({
        user_id: userId,
        ano: anoRegistro,
        mes: mesRegistro,
        data_pagamento: linha.dataPagamento || null,
        data_prevista: linha.dataPrevista || (!linha.jaPago ? linha.dataPagamento : null),
        conta_pagamento_id: linha.contaId || null,
        observacoes: linha.observacoes.trim() || null,
        comprovante_url: linha.comprovantes[0]?.url ?? null,
        comprovantes: linha.comprovantes.map(({ rotulo, url }) => ({ rotulo, url })),
        holerite_url: linha.holeriteUrl,
        itens: itensPayload,
        idempotency_key: chave,
        status_pagamento: registrarPago ? 'PAGO' : 'PENDENTE',
        holerite_dados: linha.holeriteDados,
        ...(corrigindoPago ? { pagamento_id: linha.pagamentoId, versao_pagamento: linha.versaoPagamento ?? null, motivo_correcao: linha.motivoCorrecao?.trim() } : {}),
      }, linha.campoSelecionado ? MAPA_CAMPOS[linha.campoSelecionado].rotulo : undefined, corrigindoPago)
      const colaborador = colaboradores.find((pessoa) => pessoa.id === userId)
      if (colaborador) patch(userId, { ...montarLinha(colaborador, resposta.pagamentos, linha.campoSelecionado), ...(importacao && linha.jaPago ? { jaPago: true, dirty: true, dataPagamento: linha.dataPagamento } : {}) })
      setCompetenciasSalvas(atuais => [{ ano: anoRegistro, mes: mesRegistro, total: 1, holerites: linha.holeriteUrl ? 1 : 0 }, ...atuais.filter(c => c.ano !== anoRegistro || c.mes !== mesRegistro)])
      if (!silencioso) toast.success(corrigindoPago ? 'Pagamento corrigido. O Caixa Share foi atualizado.' : `Pagamentos de ${linha.nome} registrados.`)
      return true
    } catch (cause) {
      patch(userId, { loading: false })
      toast.error(userFacingMessage(cause, `Não foi possível salvar os pagamentos de ${linha.nome}.`))
      return false
    }
  }

  const salvarAlteracoes = async () => {
    const alteradas = linhas.filter((linha) => linha.dirty)
    if (!alteradas.length) return toast.info('Nenhuma alteração pendente.')
    let salvas = 0
    for (const linha of alteradas) if (await salvar(linha.userId, true)) salvas += 1
    if (salvas === alteradas.length) toast.success(`${salvas} colaborador(es) salvo(s).`)
    else if (salvas) toast.warning(`${salvas} de ${alteradas.length} colaborador(es) salvo(s); verifique os itens com erro.`)
  }

  const excluir = async (linha: Linha) => {
    if (!window.confirm(`Excluir os pagamentos de ${linha.nome} em ${mes}/${ano}?`)) return
    patch(linha.userId, { loading: true })
    try {
      await excluirPagamentosFolhaColaborador(linha.userId, Number(ano), Number(mes), linha.campoSelecionado ? MAPA_CAMPOS[linha.campoSelecionado].rotulo : undefined)
      const colaborador = colaboradores.find((pessoa) => pessoa.id === linha.userId)
      if (colaborador) patch(linha.userId, montarLinha(colaborador, [], linha.campoSelecionado))
      setExpandido(null)
      toast.success(`Pagamentos de ${linha.nome} excluídos.`)
    } catch (cause) {
      patch(linha.userId, { loading: false })
      toast.error(userFacingMessage(cause, "Não foi possível excluir os pagamentos."))
    }
  }

  const enviarAnexo = async (linha: Linha, arquivo: File, tipo: 'holerite' | 'comprovante', leituraAutomatica = true) => {
    if (linha.status === 'PAGO' && (!linha.correcaoOriginal || !podeMarcarPago || (tipo === 'holerite' && !leituraAutomatica))) return toast.error('Abra a edição do pagamento. A substituição de holerite pago exige leitura automática.')
    if (!(arquivo.type === 'application/pdf' || ['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type))) {
      return toast.error('Formato não permitido. Envie PDF, JPEG, PNG ou WEBP.')
    }
    if (arquivo.size > 10 * 1024 * 1024) return toast.error('O arquivo deve ter até 10 MB.')
    if (tipo === 'holerite' && leituraAutomatica && arquivo.type !== 'application/pdf' && arquivo.size > 5 * 1024 * 1024) return toast.error('Para leitura automática, envie imagens de até 5 MB ou um PDF de até 10 MB.')
    patch(linha.userId, { loading: true })
    const aviso = tipo === 'holerite' && leituraAutomatica ? toast.loading('Lendo o holerite e conferindo os dados…') : undefined
    try {
      let anoDestino = Number(ano), mesDestino = Number(mes)
      let linhaDestino = linha
      let leitura: HoleriteLido | null = null
      let novasLinhas: Linha[] | null = null
      if (tipo === 'holerite' && leituraAutomatica) {
        const resposta = await lerHoleriteArquivo(arquivo, linha.userId)
        leitura = resposta.leitura
        if (linha.campoSelecionado) {
          const identificado = campoDoHolerite(leitura)
          const decimoSemParcela = leitura.tipoPagamento === 'DECIMO_TERCEIRO' && !identificado && ['decimo1','decimo2'].includes(linha.campoSelecionado)
          if (identificado !== linha.campoSelecionado && !decimoSemParcela) throw new Error('O tipo do holerite não corresponde ao pagamento selecionado. Escolha o tipo correto antes de importar.')
        }
        anoDestino = leitura.ano
        mesDestino = leitura.mes
        if (anoDestino !== Number(ano) || mesDestino !== Number(mes)) {
          if (linha.correcaoOriginal) throw new Error('O novo holerite precisa pertencer à mesma competência do pagamento.')
          if (linhas.some(item=>item.dirty)) throw new Error('Salve as alterações da competência atual antes de importar um holerite de outro mês.')
          const destino = await buscarPagamentosFolha(anoDestino, mesDestino)
          novasLinhas = colaboradores.map(pessoa=>montarLinha(pessoa,destino.pagamentos,linha.campoSelecionado))
          linhaDestino = novasLinhas.find(item=>item.userId===linha.userId) || linha
        }
        if (linhaDestino.status === 'PAGO' && !linhaDestino.correcaoOriginal) throw new Error('Abra a edição do pagamento já quitado antes de substituir o holerite.')
      }
      const { url } = await enviarAnexoPagamentoFolha(arquivo, tipo, linha.userId, anoDestino, mesDestino, linha.campoSelecionado ? MAPA_CAMPOS[linha.campoSelecionado].rotulo : undefined, Boolean(linha.correcaoOriginal))
      const campo = leitura ? linha.campoSelecionado || campoDoHolerite(leitura) : null
      const atualizada: Linha = {
        ...linhaDestino,
        ...(tipo === 'holerite'
          ? { holeriteUrl: url }
          : { comprovantes: [...linhaDestino.comprovantes, { rotulo: linhaDestino.rotuloComprovante, url }] }),
        ...(leitura ? { holeriteDados: {...leitura,rotuloPagamento:campo ? MAPA_CAMPOS[campo].rotulo : null, ...(campo === 'decimo1' ? { parcelaDecimoTerceiro: 'PRIMEIRA' as const } : campo === 'decimo2' ? { parcelaDecimoTerceiro: 'SEGUNDA' as const } : {})}, campoHolerite: campo,
          valores: preencherLiquidoHolerite(linhaDestino.valores, leitura, campo),
        } : tipo === 'holerite' ? {holeriteDados:null,campoHolerite:null} : {}), dirty: true, loading: false,
      }
      if (novasLinhas) {
        setAno(String(anoDestino)); setMes(String(mesDestino).padStart(2,'0'))
        setLinhas(novasLinhas.map(item=>item.userId===linha.userId ? atualizada : item))
      } else patch(linha.userId, atualizada)
      setExpandido(linha.userId)
      if (linha.correcaoOriginal) {
        toast.info('Anexo preparado. Confira os dados e salve a correção.')
        return
      }
      const salvo = await salvar(linha.userId, true, { linha: atualizada, ano: anoDestino, mes: mesDestino })
      if (salvo) toast.success(leitura ? 'Holerite salvo como pendente. A baixa pode ser feita após a conferência.' : 'Anexo vinculado ao registro pendente.')
      else toast.info('O anexo foi enviado, mas o registro ainda precisa ser salvo. Confira os campos e clique em Salvar.')

    } catch (cause) {
      patch(linha.userId, { loading: false })
      toast.error(userFacingMessage(cause, "Não foi possível processar o anexo. Tente novamente ou anexe sem leitura."))
    } finally {
      if (aviso !== undefined) toast.dismiss(aviso)
    }
  }

  const abrirPreview = async (url: string, tipo: 'holerite' | 'comprovante') => {
    try {
      const arquivo = await carregarAnexoPagamentoFolha(url)
      setPreview({ url: URL.createObjectURL(arquivo), pdf: arquivo.type === 'application/pdf', tipo })
    } catch (cause) {
      toast.error(userFacingMessage(cause, "Não foi possível abrir o arquivo."))
    }
  }

  const comPagamento = useMemo(() => linhas.filter((linha) => linha.registrado).length, [linhas])

  return <Card className="border-border/80">
    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
      <div>
        <CardTitle className="text-base">Pagamentos da folha</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">Anexe o holerite para preencher os dados, rubricas e líquido automaticamente. Registre como pendente ou já pago.</p>
      </div>
      {linhas.some(l=>l.dirty) && <Button variant="ghost" onClick={()=>void carregarPeriodo(campoSelecionado, true)} disabled={carregando || linhas.some(l=>l.loading)} className="text-xs">Descartar alterações</Button>}
      {linhas.length > 0 && <Button onClick={salvarAlteracoes} disabled={carregando || linhas.some(l=>l.loading) || !linhas.some((linha) => linha.dirty)} className="gap-2">
        <Save size={15} /> Salvar alterações
      </Button>}
    </CardHeader>
    <CardContent className="space-y-4">
      {erroBase && <TransientNotice status="error"><p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Falha ao carregar colaboradores ou contas: {erroBase}</p></TransientNotice>}
      <div className="flex flex-col items-end gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row">
        <div className="w-full space-y-1.5 sm:flex-1">
          <Label htmlFor="pagamentos-folha-mes">Mês de competência</Label>
          <Select value={mes} onValueChange={valor=>alterarCompetencia('mes',valor)} disabled={carregando || linhas.some(l=>l.loading)}>
            <SelectTrigger id="pagamentos-folha-mes"><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>{MESES.map((nome, index) => <SelectItem key={nome} value={String(index + 1).padStart(2, '0')}>{nome}{competenciasSalvas.some(c => c.ano === Number(ano) && c.mes === index + 1 && Number(c.holerites) > 0) ? ' · Holerites salvos' : ''}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="w-full space-y-1.5 sm:flex-1">
          <Label htmlFor="pagamentos-folha-ano">Ano</Label>
          <Select value={ano} onValueChange={valor=>alterarCompetencia('ano',valor)} disabled={carregando || linhas.some(l=>l.loading)}>
            <SelectTrigger id="pagamentos-folha-ano"><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>{anos.map((valor) => <SelectItem key={valor} value={valor}>{valor}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="w-full space-y-1.5 sm:flex-1">
          <Label>Tipo de pagamento / holerite</Label>
          <Select value={campoSelecionado} disabled={carregandoBase || carregando || linhas.some(l=>l.loading || l.dirty)} onValueChange={valor=>void carregarPeriodo(valor as Campo)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CAMPOS.map(campo=><SelectItem key={campo} value={campo}>{MAPA_CAMPOS[campo].label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button onClick={() => void carregarPeriodo()} disabled={carregandoBase || carregando || linhas.some(l=>l.loading) || !colaboradores.length} className="w-full gap-2 sm:w-auto">
          {carregandoBase || carregando ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}
          Carregar competência
        </Button>
      </div>
      {carregandoBase && <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 size={16} className="animate-spin" /> Carregando colaboradores e contas...</div>}
      {!carregandoBase && linhas.length > 0 && <>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/5 px-4 py-3 text-sm">
          <span className="font-semibold">{MESES[Number(mes) - 1]} / {ano} · {MAPA_CAMPOS[campoSelecionado].label}</span>
          <span className="text-muted-foreground">{comPagamento} de {linhas.length} colaboradores com pagamentos · totais exibidos em BRL</span>
        </div>
        <div className="space-y-2">
          {linhas.map((linha) => {
            const aberto = expandido === linha.userId
            const pago = linha.status === 'PAGO'
            const corrigindo = pago && Boolean(linha.correcaoOriginal) && podeMarcarPago
            const bloqueado = pago && !corrigindo
            const anexos = [
              { tipo: 'holerite' as const, url: linha.holeriteUrl, Icon: FileText, label: 'Holerite' },
            ]
            return <section key={linha.userId} className={`overflow-hidden rounded-xl border ${linha.dirty ? 'border-amber-500/50' : linha.registrado ? 'border-emerald-500/30' : 'border-border'}`}>
              <button type="button" onClick={() => setExpandido(aberto ? null : linha.userId)} aria-expanded={aberto} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30">
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{linha.nome}</strong>
                  <span className="text-xs text-muted-foreground">{linha.registrado ? formatCentavos(totalCentavos(linha)) : 'Sem pagamentos registrados'}</span>
                </span>
                {linha.registrado && <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${pago ? 'bg-[var(--app-info-soft)] text-[var(--app-info)]' : 'bg-[var(--app-warning-soft)] text-[var(--app-warning)]'}`}>{linha.status || 'PENDENTE'}</span>}
                <ChevronDown size={17} className={`shrink-0 transition-transform ${aberto ? 'rotate-180' : ''}`} />
              </button>
              {aberto && <div className="space-y-4 border-t border-border bg-card p-4">
                {pago && <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{corrigindo ? 'Corrigir pagamento quitado' : 'Pagamento quitado'}</span>
                    {podeMarcarPago && linha.pagamentoId && linha.campoSelecionado && !corrigindo && <Button type="button" variant="outline" size="sm" disabled={linhas.some(l=>l.loading)} onClick={()=>patch(linha.userId,{correcaoOriginal:linha,motivoCorrecao:''})}><Pencil size={14} className="mr-2"/>Editar pagamento</Button>}
                    {corrigindo && <Button type="button" variant="ghost" size="sm" disabled={linha.loading} onClick={()=>patch(linha.userId,{...linha.correcaoOriginal!,correcaoOriginal:undefined,motivoCorrecao:''})}>Cancelar edição</Button>}
                  </div>
                  {corrigindo && <><p className="text-xs text-muted-foreground">O status continuará PAGO. Corrija os dados do pagamento efetivo; o holerite original permanece intacto se não for substituído.</p><div className="space-y-1"><Label htmlFor={`motivo-${linha.userId}`}>Motivo da correção *</Label><Input id={`motivo-${linha.userId}`} maxLength={1000} value={linha.motivoCorrecao || ''} disabled={linha.loading} onChange={e=>patch(linha.userId,{motivoCorrecao:e.target.value,dirty:true})} placeholder="Ex.: data ou valor registrado incorretamente"/></div></>}
                </div>}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3">
                  <div><Label htmlFor={`${linha.userId}-pago`} className="text-xs font-semibold">Situação do pagamento</Label><p className="mt-1 text-xs text-muted-foreground">Anexar o holerite mantém o pagamento pendente até você informar que já foi pago.</p></div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold"><input id={`${linha.userId}-pago`} type="checkbox" checked={linha.jaPago} disabled={!podeMarcarPago || pago || linhas.some(l=>l.loading)} onChange={event=>patch(linha.userId,{jaPago:event.target.checked,dirty:true})}/> Já pago</label>
                </div>
                {linha.holeriteDados && <>
                  <HoleriteImportado dados={linha.holeriteDados} />
                  {!linha.campoSelecionado && <div className="space-y-1.5"><Label className="text-xs">Aplicar o líquido em</Label><Select value={linha.campoHolerite || '__selecionar__'} disabled={bloqueado || linhas.some(l=>l.loading)} onValueChange={value=>{
                    if (value==='__selecionar__') return
                    const campo=value as Campo
                    patch(linha.userId,{campoHolerite:campo,holeriteDados:{...linha.holeriteDados!,rotuloPagamento:MAPA_CAMPOS[campo].rotulo},dirty:true,valores:{...linha.valores,...(linha.campoHolerite ? {[linha.campoHolerite]:''} : {}),[campo]:centavosParaTexto(linha.holeriteDados!.totalLiquidoCentavos)}})
                  }}><SelectTrigger><SelectValue placeholder="Selecione o destino do líquido"/></SelectTrigger><SelectContent><SelectItem value="__selecionar__">Selecione o destino</SelectItem>{CAMPOS.map(campo=><SelectItem key={campo} value={campo}>{MAPA_CAMPOS[campo].label}</SelectItem>)}</SelectContent></Select></div>}
                </>}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(linha.campoSelecionado ? [linha.campoSelecionado] : CAMPOS).map((campo) => <div key={campo} className="space-y-1.5">
                    <Label htmlFor={`${linha.userId}-${campo}`} className="text-xs">{MAPA_CAMPOS[campo].label} (R$)</Label>
                    <Input id={`${linha.userId}-${campo}`} type="text" inputMode="decimal" autoComplete="off" placeholder="0,00" value={linha.valores[campo]} disabled={bloqueado || linhas.some(l=>l.loading)} onChange={(event) => patchValor(linha.userId, campo, event.target.value)} />
                  </div>)}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Conta de pagamento</Label>
                    <Select value={linha.contaId || '__sem_conta__'} disabled={bloqueado || linhas.some(l=>l.loading)} onValueChange={(value) => patch(linha.userId, { contaId: value === '__sem_conta__' ? '' : value, dirty: true })}>
                      <SelectTrigger><SelectValue placeholder="Selecione uma conta" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__sem_conta__">Sem conta selecionada</SelectItem>
                        {contas.map((conta) => <SelectItem key={conta.id} value={conta.id}>{conta.banco}{conta.numero_conta ? ` · ${conta.numero_conta}` : ''}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${linha.userId}-data`} className="text-xs">{linha.jaPago ? 'Data efetiva do pagamento' : 'Data prevista para pagamento'}</Label>
                    <Input id={`${linha.userId}-data`} type="date" value={linha.dataPagamento} disabled={bloqueado || linhas.some(l=>l.loading)} onChange={(event) => patch(linha.userId, { dataPagamento: event.target.value, ...(!linha.jaPago ? {dataPrevista:event.target.value} : {}), dirty: true })} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                    <Label htmlFor={`${linha.userId}-observacoes`} className="text-xs">Observações</Label>
                    <Input id={`${linha.userId}-observacoes`} value={linha.observacoes} disabled={bloqueado || linhas.some(l=>l.loading)} placeholder="Observações do pagamento" onChange={(event) => patch(linha.userId, { observacoes: event.target.value, dirty: true })} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {anexos.map(({ tipo, url, Icon, label }) => <div key={tipo} className="rounded-lg border border-dashed border-border p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-xs font-medium"><Icon size={15} /> {label}{url ? ' anexado' : ''}</span>
                      <label className="cursor-pointer">
                        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={bloqueado || linhas.some(l=>l.loading)} className="sr-only" onChange={(event) => {
                          const arquivo = event.currentTarget.files?.[0]
                          if (arquivo) void enviarAnexo(linha, arquivo, tipo)
                          event.currentTarget.value = ''
                        }} />
                        <span className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted"><Upload size={13} /> {tipo === 'holerite' ? 'Ler holerite' : 'Enviar'}</span>
                      </label>
                    </div>
                    {tipo === 'holerite' && !pago && !bloqueado && <label className="mt-2 block cursor-pointer text-[11px] text-muted-foreground underline underline-offset-2">
                      <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={carregando || linhas.some(l=>l.loading)} className="sr-only" onChange={event=>{const arquivo=event.currentTarget.files?.[0]; if(arquivo) void enviarAnexo(linha,arquivo,'holerite',false);event.currentTarget.value=''}} />
                      Anexar sem leitura, para preenchimento manual
                    </label>}
                    {url && <Button type="button" variant="ghost" size="sm" className="mt-1 h-7 px-1 text-xs" onClick={() => void abrirPreview(url, tipo)}><Eye size={13} className="mr-1" /> Visualizar (autenticado)</Button>}
                  </div>)}
                  <div className="rounded-lg border border-dashed border-border p-3">
                    <div className="flex items-center gap-2 text-xs font-medium"><Receipt size={15} /> Comprovantes dos pagamentos ({linha.comprovantes.length})</div>
                    <p className="mt-1 text-[11px] text-muted-foreground">Anexe comprovantes separados do holerite, vinculados a cada pagamento.</p>
                    <div className="mt-3 flex flex-wrap items-end gap-2">
                      <div className="min-w-[170px] flex-1 space-y-1">
                        <Label className="text-[11px]">Pagamento relacionado</Label>
                        <Select value={linha.rotuloComprovante} disabled={bloqueado || linhas.some(l=>l.loading)} onValueChange={value=>patch(linha.userId,{rotuloComprovante:value as RotuloPagamento})}>
                          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>{(linha.campoSelecionado ? [linha.campoSelecionado] : CAMPOS).map(campo=><SelectItem key={campo} value={MAPA_CAMPOS[campo].rotulo}>{MAPA_CAMPOS[campo].label}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <label className="cursor-pointer">
                        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={bloqueado || linhas.some(l=>l.loading)} className="sr-only" onChange={event=>{const arquivo=event.currentTarget.files?.[0];if(arquivo)void enviarAnexo(linha,arquivo,'comprovante');event.currentTarget.value=''}} />
                        <span className="inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-xs hover:bg-muted"><Upload size={13} /> Adicionar comprovante</span>
                      </label>
                    </div>
                    {linha.comprovantes.length > 0 && <ul className="mt-3 space-y-2">
                      {linha.comprovantes.map((comprovante,index)=>{
                        const campo = CAMPOS.find(item=>MAPA_CAMPOS[item].rotulo===comprovante.rotulo)
                        const rotulo = campo ? MAPA_CAMPOS[campo].label : 'Comprovante'
                        return <li key={comprovante.id || `${comprovante.url}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 px-2.5 py-2 text-xs">
                          <span className="min-w-0 flex-1 truncate">{rotulo} · Comprovante {index+1}</span>
                          <span className="flex items-center gap-1">
                            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={()=>void abrirPreview(comprovante.url,'comprovante')}><Eye size={13} className="mr-1"/> Visualizar</Button>
                            <Button type="button" variant="ghost" size="sm" disabled={bloqueado || linhas.some(l=>l.loading)} className="h-7 w-7 p-0" aria-label={`Remover comprovante ${rotulo}`} onClick={()=>patch(linha.userId,{comprovantes:linha.comprovantes.filter((_,i)=>i!==index),dirty:true})}><X size={14}/></Button>
                          </span>
                        </li>
                      })}
                    </ul>}
                  </div>
                </div>
                {bloqueado && !podeMarcarPago && <p className="text-xs text-muted-foreground">Somente usuários autorizados a registrar pagamentos podem corrigir este registro.</p>}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="text-sm font-semibold">Total: {formatCentavos(totalCentavos(linha))}</span>
                  <div className="flex gap-2">
                    {linha.registrado && <Button type="button" variant="destructive" disabled={linhas.some(l=>l.loading) || pago} onClick={() => void excluir(linha)} className="gap-2"><Trash2 size={14} /> Excluir pagamento</Button>}
                    <Button type="button" disabled={linhas.some(l=>l.loading) || bloqueado || !linha.dirty || (corrigindo && !linha.motivoCorrecao?.trim())} onClick={() => void salvar(linha.userId)} className="gap-2">
                      {linha.loading ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      {corrigindo ? 'Salvar correção' : linha.jaPago ? 'Registrar como pago' : 'Salvar pendente'}
                    </Button>
                  </div>
                </div>
              </div>}
            </section>
          })}
        </div>
      </>}
      {!carregandoBase && !carregando && !erroBase && colaboradores.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum colaborador ativo encontrado.</p>}
      {!carregandoBase && !carregando && linhas.length === 0 && colaboradores.length > 0 && <p className="py-5 text-center text-xs text-muted-foreground">Selecione uma competência e carregue os colaboradores para registrar pagamentos.</p>}
    </CardContent>
    <Dialog open={Boolean(preview)} onOpenChange={(aberto) => { if (!aberto) setPreview(null) }}>
      <DialogContent className="max-h-[90vh] max-w-4xl">
        <DialogHeader><DialogTitle>{preview?.tipo === 'holerite' ? 'Holerite' : 'Comprovante de pagamento'}</DialogTitle></DialogHeader>
        {preview && (preview.pdf
          ? <iframe src={preview.url} title="Prévia de anexo" className="h-[70vh] w-full rounded-lg border" />
          : <div className="max-h-[70vh] overflow-auto"><img src={preview.url} alt="Prévia de anexo" className="mx-auto h-auto max-w-full rounded-lg" /></div>)}
      </DialogContent>
    </Dialog>
  </Card>
}
