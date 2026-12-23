import { chaveNumeroVoo } from "./format";
import type { SolicitacaoVooInterna } from "./colaborador-api";
import type { ContextoVoo, DadosIcaoAeronave, FormularioIcao, PernaPlanoVoo, RespostaRotas } from "./tipos";

export function codigoAerodromoValido(valor: string): boolean {
  return /^[A-Z0-9]{4}$/i.test(valor.trim());
}

/** Item 7 usa a matrícula/callsign ICAO, não o número interno do agendamento. */
export function identificacaoFpl(matricula: string | null | undefined): string {
  const codigo = String(matricula ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{2,7}$/.test(codigo) ? codigo : "";
}

export function aplicarSugestaoCruzeiro(rotaAtual: string, nivelAtual: string, sugestao: { rota: string; nivel: string; rota_direta?: boolean }) {
  const rotaNormalizada = rotaAtual.trim().toUpperCase();
  const podeSubstituirRota = !rotaNormalizada || rotaNormalizada === "DCT";
  const rota = podeSubstituirRota ? (sugestao.rota || (rotaNormalizada === "DCT" || sugestao.rota_direta ? "" : rotaAtual)) : rotaAtual;
  const nivelCompatível = Boolean(sugestao.rota && rota === sugestao.rota)
    || (podeSubstituirRota && !sugestao.rota && sugestao.rota_direta === true);
  const nivel = nivelCompatível ? (nivelAtual || sugestao.nivel) : (podeSubstituirRota ? "" : nivelAtual);
  return { rota, nivel };
}

export function ordenarPernas(pernas: PernaPlanoVoo[]): PernaPlanoVoo[] {
  return [...new Map(pernas.map(perna => [perna.id, perna])).values()]
    .sort((a, b) => a.data.localeCompare(b.data) || a.numero_jornada - b.numero_jornada || a.numero - b.numero || a.id.localeCompare(b.id));
}

export function pernaPodePlanejar(perna: PernaPlanoVoo): boolean {
  return codigoAerodromoValido(perna.origem) && codigoAerodromoValido(perna.destino)
    && perna.origem.trim().toUpperCase() !== perna.destino.trim().toUpperCase()
    && !["cancelada", "cancelado"].includes(perna.status?.toLowerCase());
}

export function pernaInicial(pernas: PernaPlanoVoo[]): PernaPlanoVoo | undefined {
  const validas = ordenarPernas(pernas).filter(pernaPodePlanejar);
  return validas.find(p => !p.horario_corte && (p.horario_ac || p.horario_dep) && !["cortado", "encerrada", "encerrado"].includes(p.status?.toLowerCase()))
    ?? validas.find(p => !p.horario_corte && !p.horario_pouso && !["cortado", "pousado", "encerrada", "encerrado"].includes(p.status?.toLowerCase()))
    ?? validas[0];
}

/** Ao abrir pela agenda, não substitui o trecho escolhido por outra perna da operação. */
export function pernaDoAgendamento(pernas: PernaPlanoVoo[], voo: Pick<SolicitacaoVooInterna,"origem"|"destino"|"data_agendada"|"perna_atual_id">) {
  const correspondentes = ordenarPernas(pernas).filter(p => pernaPodePlanejar(p) && p.origem.trim().toUpperCase() === voo.origem.trim().toUpperCase() && p.destino.trim().toUpperCase() === voo.destino.trim().toUpperCase() && p.data.slice(0,10) === voo.data_agendada.slice(0,10));
  return correspondentes.find(p => p.id === voo.perna_atual_id) ?? (correspondentes.length === 1 ? correspondentes[0] : undefined);
}

export function formularioDaPerna(base: FormularioIcao, perna: PernaPlanoVoo, horarioInicial?: string | null, tripulantes = 0): FormularioIcao {
  const horario = horarioFpl(perna.horario_dep || perna.horario_ac || perna.horario_programado || horarioInicial, perna.data.slice(0, 10));
  return { ...base, adep: perna.origem.trim().toUpperCase(), ades: perna.destino.trim().toUpperCase(), dataVoo: horario.data, eobt: horario.hora,
    pessoasABordo: pessoasNoPlano(perna.numero_passageiros, tripulantes), rota: "", nivel: "", alternado1: "", alternado2: "", eet: "" };
}

export function pessoasNoPlano(passageiros: number | null | undefined, tripulantes: number): string {
  return passageiros == null || tripulantes === 0 ? "" : String(passageiros + tripulantes);
}

export function atualizarOperadorItem18(texto: string, operador: string): string {
  const nome = operador.trim().replace(/\s+/g, " ").toUpperCase();
  const marcadorItem19 = /-E\//i.exec(texto);
  let textoItem18 = texto;
  if (marcadorItem19?.index !== undefined) {
    const inicioItem18 = marcadorItem19.index;
    const sufixo = texto.slice(inicioItem18);
    const proximoIndicador = /\s+(?=(?:RMK|REG|TYP|PBN|NAV|DAT|SUR|DEP|DEST|DOF|SEL|CODE|DLE|OPR|ORGN|PER|ALTN|RALT|TALT|RIF|STS|COM|EET|TAS|IFP)\/)/i.exec(sufixo);
    textoItem18 = `${texto.slice(0, inicioItem18).trim()}${proximoIndicador ? ` ${sufixo.slice(proximoIndicador.index).trim()}` : ""}`.trim();
  }
  const campos = [...textoItem18.matchAll(/(^|\s)([A-Z]{3,4})\//gi)];
  const prefixo = campos.length ? textoItem18.slice(0, campos[0]!.index).trim() : textoItem18.trim();
  const restantes = campos
    .map((campo, indice) => {
      const inicio = campo.index! + campo[1].length + campo[2].length + 1;
      const fim = campos[indice + 1]?.index ?? textoItem18.length;
      return { codigo: campo[2].toUpperCase(), valor: textoItem18.slice(inicio, fim).trim() };
    })
    .filter(campo => campo.codigo !== "OPR" && campo.valor)
    .map(campo => `${campo.codigo}/${campo.valor}`);
  if (nome) restantes.push(`OPR/${nome}`);
  return [prefixo, ...restantes].filter(Boolean).join(" ");
}

export function preencherCadastroIcao(form: FormularioIcao, dados: DadosIcaoAeronave): FormularioIcao {
  const [navegacao, vigilanciaCombinada] = (dados.equipamentos_icao ?? "").toUpperCase().replace(/\s/g, "").split("/");
  const vigilancia = (dados.vigilancia_icao ?? "").toUpperCase().replace(/\s/g, "") || vigilanciaCombinada;
  const minutos = Number(dados.autonomia_padrao_minutos);
  const autonomia = Number.isInteger(minutos) && minutos > 0 && minutos < 6000
    ? `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}` : "";
  const equipamento = form.equipamento || (navegacao && vigilancia ? `${navegacao}/${vigilancia}` : "");
  const pbn = (dados.pbn_icao ?? "").trim().toUpperCase().replace(/^PBN\/\s*/, "").replace(/\s/g, "");
  const outrasComPbn = equipamento.split("/")[0].includes("R") && pbn && !/\bPBN\//i.test(form.outrasInformacoes)
    ? `${form.outrasInformacoes.trim()} PBN/${pbn}`.trim() : form.outrasInformacoes;
  const outras = dados.operador?.trim()
    ? atualizarOperadorItem18(outrasComPbn, dados.operador)
    : outrasComPbn;
  const esteira = dados.esteira_turbulencia?.trim().toUpperCase();
  return {
    ...form,
    tipoAeronave: form.tipoAeronave || (dados.designador_icao ?? "").trim().toUpperCase(),
    esteira: form.esteira || (esteira === "L" || esteira === "M" || esteira === "H" || esteira === "J" ? esteira : ""),
    equipamento,
    outrasInformacoes: outras,
    autonomia: form.autonomia || autonomia,
    corAeronave: form.corAeronave || (dados.cor_marcas ?? "").trim().toUpperCase(),
    radioEmergencia: form.radioEmergencia || (dados.radio_emergencia_icao ?? "").trim().toUpperCase(),
    sobrevivencia: form.sobrevivencia || (dados.equipamento_sobrevivencia_icao ?? "").trim().toUpperCase(),
    coletes: form.coletes || (dados.coletes_salva_vidas_icao ?? "").trim().toUpperCase(),
    botes: form.botes || (dados.botes_icao ?? "").trim().toUpperCase(),
  };
}

/** Monta a parte em rota do item 15 com os fixos informados pela tripulação. */
export function montarRascunhoDct(texto: string, adep: string, ades: string): string | null {
  const pontos = texto.toUpperCase().split(/[\s,]+/).filter(ponto => ponto && ponto !== "DCT");
  if (pontos.length > 25 || new Set(pontos).size !== pontos.length ||
    pontos.some(ponto => !/^[A-Z0-9]{2,5}$/.test(ponto) || ponto === adep || ponto === ades || ponto === "IFR" || ponto === "VFR")) return null;
  return pontos.length ? `DCT ${pontos.join(" DCT ")} DCT` : "DCT";
}

export function vinculosDoAgendamento(voo: SolicitacaoVooInterna): Pick<ContextoVoo, "cliente" | "cotista"> {
  return {
    cliente: voo.cliente_id ? { id: voo.cliente_id, nome: voo.cliente_razao_social, codigo_cliente: voo.codigo_cliente } : null,
    cotista: voo.socio_id ? { id: voo.socio_id, nome: voo.socio_nome || null, codigo_cliente: voo.codigo_cliente } : null,
  };
}

export function localizarAgendamento(voos: SolicitacaoVooInterna[], valor: string) {
  const porId = voos.find(voo => voo.id === valor);
  if (porId) return porId;
  const chave = chaveNumeroVoo(valor);
  const encontrados = voos.filter(voo => voo.numero_voo && chaveNumeroVoo(voo.numero_voo) === chave);
  if (!encontrados.length) throw new Error("Voo não encontrado. Confira o número ou selecione um voo da lista.");
  if (encontrados.length > 1) throw new Error("Há mais de um agendamento com esse número. Selecione o voo pela data e pelo cliente na lista.");
  return encontrados[0]!;
}

/** Horários ISO com fuso são convertidos para UTC; HH:MM já representa o horário do FPL. */
export function horarioFpl(valor: string | null | undefined, data: string) {
  if (!valor) return { data, hora: "" };
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor)) {
    const instante = new Date(valor);
    if (!Number.isNaN(instante.getTime())) return { data: instante.toISOString().slice(0, 10), hora: instante.toISOString().slice(11, 16) };
  }
  const hora = /(?:^|[T ])([0-2]\d:[0-5]\d)/.exec(valor)?.[1] ?? "";
  return { data, hora: hora.slice(0, 2) < "24" ? hora : "" };
}

export type RascunhoPlano = {
  pernas: PernaPlanoVoo[];
  pernaSelecionadaId: string;
  formulariosPorPerna: Record<string, FormularioIcao>;
  formulario: FormularioIcao;
  contexto: ContextoVoo | null;
  coordenadas: Record<string, { lat: number; lon: number; nome: string }>;
  rotaAisweb: RespostaRotas | null;
  minutosReserva: number;
  minutosTaxi: number;
  ventoKt: number;
  combustivelABordo: string;
  consultaAerodromo: string;
  aerodromoAtivo: string;
};

const chaveRascunho = (usuario: string) => `share:plano-voo:v1:${usuario}`;
export function lerRascunho(storage: Pick<Storage, "getItem">, usuario: string): Partial<RascunhoPlano> | null {
  try {
    const registro = JSON.parse(storage.getItem(chaveRascunho(usuario)) ?? "null");
    if (!registro || registro.versao !== 1 || Date.now() - registro.salvoEm > 7 * 86400_000) return null;
    const dados = registro.dados;
    if (!dados || typeof dados.formulario?.adep !== "string" || typeof dados.formulario?.ades !== "string") return null;
    return dados;
  } catch { return null; }
}
export function guardarRascunho(storage: Pick<Storage, "setItem">, usuario: string, dados: RascunhoPlano) {
  try { storage.setItem(chaveRascunho(usuario), JSON.stringify({ versao: 1, salvoEm: Date.now(), dados })); return true; }
  catch { return false; }
}
