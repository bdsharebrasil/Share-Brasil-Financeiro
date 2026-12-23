import type { VooEmOperacao, PontoRastreio } from './colaborador-api';

export function vooComSinalNoAr(voo: VooEmOperacao): boolean {
  // Aeronave da frota sem agendamento também é exibida ao vivo no mapa (como marcador de última posição).
  if (voo.sem_agendamento) {
    return Boolean(voo.rastreio && !voo.rastreio.no_solo && voo.rastreio.visto_ha_s !== null && voo.rastreio.visto_ha_s >= 0 && voo.rastreio.visto_ha_s <= 120);
  }
  return voo.status !== 'encerrada' && voo.rastreio_status === 'ao_vivo' && Boolean(voo.rastreio && !voo.rastreio.no_solo);
}

export function horarioRastreio(valor: string | null | undefined): string {
  if (!valor) return '—';
  const texto = valor.trim().replace(' ', 'T');
  const normalizado = /^\d{1,2}:\d{2}/.test(texto) ? `1970-01-01T${texto.length === 5 ? `${texto}:00` : texto}Z` : /(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto) ? texto : `${texto}Z`;
  const data = new Date(normalizado);
  return Number.isNaN(data.getTime()) ? '—' : `${data.toLocaleTimeString('pt-BR', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false })} UTC`;
}

/** Evita unir pernas ou lacunas longas; 4 min tolera o cache de fallback ADS-B de 3 min e jitter do cron. */
const INTERVALO_MAXIMO_TRILHA_MS = 240_000
export function segmentosTrilha(pontos: PontoRastreio[]) {
  return pontos.slice(1).flatMap((ponto, i) => {
    const anterior = pontos[i];
    if (anterior.trilha_id && ponto.trilha_id && anterior.trilha_id !== ponto.trilha_id) return [];
    const intervalo = Date.parse(ponto.registrado_em || '') - Date.parse(anterior.registrado_em || '');
    if (Number.isFinite(intervalo) && (intervalo > INTERVALO_MAXIMO_TRILHA_MS || intervalo < 0)) return [];
    if (![anterior.lat, anterior.lon, ponto.lat, ponto.lon].every(Number.isFinite)) return [];
    return [{ anterior, ponto }];
  });
}

/** Preserva os pontos gravados quando a resposta ao vivo vem com histórico parcial. */
export function combinarTrilhas(salva: PontoRastreio[] = [], aoVivo: PontoRastreio[] = []): PontoRastreio[] {
  const pontos = new Map<string, PontoRastreio>();
  for (const ponto of [...salva, ...aoVivo]) {
    pontos.set(JSON.stringify([ponto.trilha_id, ponto.registrado_em, ponto.lat, ponto.lon]), ponto);
  }
  return [...pontos.values()].sort((a, b) => (Date.parse(a.registrado_em ?? '') || 0) - (Date.parse(b.registrado_em ?? '') || 0));
}
