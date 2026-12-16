import { useCallback, useEffect, useState } from 'react'
import type { FormularioIcao } from '@/lib/tipos'
import { buscarStatusCredenciaisPln, conectarAoPln, enviarAoPln, validarNoPln, type ResultadoEnvioPln, type ResultadoValidacaoPln, type StatusCredencialPln } from '@/lib/pln-api'

type ValidacaoGuardada = { resultado: ResultadoValidacaoPln; snapshot: string; awareDcerta: boolean }
export function usePln() {
  const [credenciais, setCredenciais] = useState<StatusCredencialPln | null>(null)
  const [carregandoCredenciais, setCarregandoCredenciais] = useState(true)
  const [conectando, setConectando] = useState(false)
  const [conectado, setConectado] = useState(false)
  const [validando, setValidando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [validacao, setValidacao] = useState<ValidacaoGuardada | null>(null)
  const [resultado, setResultado] = useState<ResultadoEnvioPln | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const atualizarCredenciais = useCallback(async () => {
    setCarregandoCredenciais(true)
    try { setCredenciais(await buscarStatusCredenciaisPln()) }
    catch (e) { setCredenciais(null); setErro(e instanceof Error ? e.message : 'Não foi possível consultar o estado SIGMA/PLN.') }
    finally { setCarregandoCredenciais(false) }
  }, [])
  useEffect(() => { void atualizarCredenciais() }, [atualizarCredenciais])

  const conectar = useCallback(async () => {
    setConectando(true)
    setErro(null)
    try {
      const resposta = await conectarAoPln()
      if (!resposta.conectado) throw new Error('O Worker não confirmou a conexão com o SIGMA.')
      setConectado(true)
      return true
    } catch (e) {
      setConectado(false)
      setErro(e instanceof Error ? e.message : 'Falha ao conectar ao SIGMA/PLN.')
      return false
    } finally { setConectando(false) }
  }, [])

  const validar = useCallback(async (formulario: FormularioIcao, awareDcerta: boolean) => {
    setValidando(true); setErro(null); setValidacao(null); setResultado(null)
    try {
      const resposta = await validarNoPln(formulario, awareDcerta)
      setValidacao({ resultado: resposta, snapshot: JSON.stringify(formulario), awareDcerta })
      return resposta
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao validar no PLN.')
      return null
    } finally { setValidando(false) }
  }, [])

  const validacaoVigente = useCallback((formulario: FormularioIcao, awareDcerta: boolean) => {
    if (!validacao || validacao.snapshot !== JSON.stringify(formulario) || validacao.awareDcerta !== awareDcerta) return false
    return ['SUCCESS', 'WARNING'].includes(validacao.resultado.status) && validacao.resultado.submitButtonEnabled === true && Boolean(validacao.resultado.payloadHash)
  }, [validacao])

  const enviar = useCallback(async (formulario: FormularioIcao, awareDcerta: boolean) => {
    if (!validacaoVigente(formulario, awareDcerta) || !validacao?.resultado.payloadHash) {
      setErro('Valide novamente o mesmo formulário antes de enviar.')
      return null
    }
    setEnviando(true); setErro(null)
    try {
      const resposta = await enviarAoPln(formulario, validacao.resultado.payloadHash, awareDcerta)
      setResultado(resposta)
      return resposta
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao enviar ao PLN.')
      return null
    } finally { setEnviando(false) }
  }, [validacao, validacaoVigente])

  return { credenciais, carregandoCredenciais, atualizarCredenciais, conectando, conectado, conectar, validando, enviando, resultado, validacao: validacao?.resultado ?? null, erro, limparErro: () => setErro(null), validar, enviar, validacaoVigente }
}
