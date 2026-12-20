import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { createServer } from 'vite';

async function modulo(path, substituir = {}) {
  let codigo = await readFile(new URL('../' + path, import.meta.url), 'utf8');
  let { outputText } = ts.transpileModule(codigo, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2021 } });
  for (const [de, para] of Object.entries(substituir)) outputText = outputText.replaceAll(de, para);
  return 'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64');
}
const format = await modulo('src/lib/format.ts');
const { codigoAerodromoValido, identificacaoFpl, aplicarSugestaoCruzeiro, ordenarPernas, pernaInicial, pernaDoAgendamento, formularioDaPerna, preencherCadastroIcao, atualizarOperadorItem18, montarRascunhoDct, localizarAgendamento, horarioFpl, lerRascunho, guardarRascunho } = await import(await modulo('src/lib/plano-voo.ts', {'"./format"': JSON.stringify(format)}));
const { distanciaNM, proaVerdadeira, arcoCirculoMaximo, interpretarCoordenadas } = await import(await modulo('src/lib/navegacao.ts'));
const { formatarObservacaoMeteo } = await import(await modulo('src/lib/meteo-mapa.ts'));


test('localiza por ID e normaliza o número sem escolher um agendamento ambíguo', () => {
  const voo = { id: 'a', numero_voo: 'EBL-0003/26' };
  assert.equal(localizarAgendamento([voo], 'ebl 0003 26'), voo);
  const outro = { ...voo, id: 'b' };
  assert.equal(localizarAgendamento([voo, outro], 'b'), outro);
  assert.throws(() => localizarAgendamento([voo, outro], voo.numero_voo), /mais de um/);
  assert.throws(() => localizarAgendamento([voo], 'EBL-99'), /não encontrado/);
});
test('item 7 usa matrícula ICAO da aeronave e não o número interno do agendamento', () => {
  assert.equal(identificacaoFpl('PT-ABC'), 'PTABC');
  assert.equal(identificacaoFpl('N123AB'), 'N123AB');
  assert.equal(identificacaoFpl(null), '');
  assert.equal(identificacaoFpl('WAT-0002/26'), '');
});
test('sugestão AIS substitui rota DCT padrão, preserva rota própria e vincula nível à rota correspondente', () => {
  assert.deepEqual(aplicarSugestaoCruzeiro('DCT', '', { rota: 'FIXO1 W10 FIXO2', nivel: 'F120' }), { rota: 'FIXO1 W10 FIXO2', nivel: 'F120' });
  assert.deepEqual(aplicarSugestaoCruzeiro('MINHA ROTA', '', { rota: 'FIXO1 W10 FIXO2', nivel: 'F120' }), { rota: 'MINHA ROTA', nivel: '' });
  assert.deepEqual(aplicarSugestaoCruzeiro('DCT', '', { rota: '', nivel: 'F120', rota_direta: true }), { rota: '', nivel: 'F120' });
  assert.deepEqual(aplicarSugestaoCruzeiro('DCT', 'F150', { rota: '', nivel: 'F120', rota_direta: false }), { rota: '', nivel: '' });
});
test('EOBT aceita HH:MM e converte ISO para UTC, incluindo a virada de data', () => {
  assert.deepEqual(horarioFpl('15:40', '2026-11-18'), { data: '2026-11-18', hora: '15:40' });
  assert.deepEqual(horarioFpl('2026-11-18T23:30:00-03:00', '2026-11-18'), { data: '2026-11-19', hora: '02:30' });
  assert.equal(horarioFpl('2026-11-18T13:20:00Z', '2026-11-18').hora, '13:20');
  assert.equal(horarioFpl('inválido', '').hora, '');
});
test('preserva formulário e aeródromo por usuário; ignora registro corrompido ou vencido', () => {
  const valores = new Map();
  const storage = { getItem: k => valores.get(k) ?? null, setItem: (k, v) => valores.set(k, v) };
  const dados = { formulario: { adep: 'SBGR', ades: 'SBRJ', alternado1: 'SBCF' }, aerodromoAtivo: 'SBCF', consultaAerodromo: 'SBCY' };
  assert.equal(guardarRascunho(storage, 'usuario-a', dados), true);
  assert.deepEqual(lerRascunho(storage, 'usuario-a'), dados);
  assert.equal(lerRascunho(storage, 'usuario-b'), null);
  assert.equal(lerRascunho({ getItem: () => '{quebrado' }, 'usuario-a'), null);
  assert.equal(lerRascunho({ getItem: () => JSON.stringify({ versao: 1, salvoEm: 0, dados }) }, 'usuario-a'), null);
  assert.equal(guardarRascunho({ setItem: () => { throw Error('Quota'); } }, 'usuario-a', dados), false);
});
test('régua mede também pontos no mesmo meridiano e mantém os extremos do traçado', () => {
  const a = { lat: 0, lon: -50 }, b = { lat: 1, lon: -50 };
  assert.ok(distanciaNM(a, b) > 59 && distanciaNM(a, b) < 61);
  assert.equal(proaVerdadeira(a, b), 0);
  const arco = arcoCirculoMaximo(a, b);
  assert.ok(Math.abs(arco[0][0] + 50) < 1e-10 && Math.abs(arco[0][1]) < 1e-10);
  assert.ok(Math.abs(arco.at(-1)[1] - 1) < 1e-10);
  assert.equal(distanciaNM(a, a), 0);
  assert.deepEqual(interpretarCoordenadas('-23.4356, -46.4731'), { lat: -23.4356, lon: -46.4731 });
  const gms = interpretarCoordenadas(`23°26'12"S / 046°28'24"W`);
  assert.ok(gms.lat < 0 && gms.lon < 0);
  assert.ok(Math.abs(gms.lat + (23 + 26 / 60 + 12 / 3600)) < 1e-10);
  assert.equal(interpretarCoordenadas('91 00 S / 046 28 W'), null);
  assert.equal(interpretarCoordenadas('23 99 S / 046 28 W'), null);
});

test('camadas METAR AISWEB mostram somente valores observados no relatório', () => {
  const metar = 'METAR SBGR 161200Z 27005G12KT 9999 SCT020 BKN080 20/15 Q1013 +RA';
  const observacao = {
    metar,
    temperature_c: 20,
    wind: { direction_deg: 270, speed_kt: 5, gust_kt: 12, variable: false },
    qnh_hpa: 1013,
  };
  assert.equal(formatarObservacaoMeteo('temperatura', observacao), 'T 20 °C');
  assert.equal(formatarObservacaoMeteo('vento', observacao), 'V 270° 5 kt G12');
  assert.equal(formatarObservacaoMeteo('pressao', observacao), 'QNH 1013 hPa');
  assert.equal(formatarObservacaoMeteo('nuvens', observacao), 'Nuvens SCT020 BKN080');
  assert.equal(formatarObservacaoMeteo('visibilidade', observacao), 'Vis 9999');
  assert.equal(formatarObservacaoMeteo('chuva', observacao), 'METAR +RA');
  assert.equal(formatarObservacaoMeteo('nuvens', { metar: 'METAR SBRJ 161200Z 00000KT 9999 CAVOK 22/18 Q1012' }), 'Nuvens CAVOK');
  assert.equal(formatarObservacaoMeteo('vento', { metar, wind: { variable: true, speed_kt: 4 } }), 'V VRB 4 kt');
  assert.equal(formatarObservacaoMeteo('pressao', { metar }), null);
});

test('bases e cartas de alta e baixa selecionam as fontes correspondentes', async (t) => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  t.after(() => server.close());
  const { provedorContingencia } = await server.ssrLoadModule('/src/components/plano/provedor.ts');
  const fontes = modo => provedorContingencia.estilo(modo).sources;
  assert.match(fontes('padrao').base.tiles[0], /openstreetmap/);
  assert.match(fontes('terreno').base.tiles[0], /opentopomap/);
  assert.match(fontes('satelite').imagem.tiles[0], /World_Imagery/);
  assert.match(fontes('aeronautico').carta.tiles[0], /enrc\/alta/);
  assert.match(fontes('baixa').carta.tiles[0], /enrc\/baixa/);
});

const trecho = (id, numero, extra = {}) => ({ id, jornada_id: 'j1', numero_jornada: 1, data: '2026-11-18', numero, origem: 'SBGR', destino: 'SN9T', numero_passageiros: 3, status: 'programada', horario_ac: null, horario_dep: null, horario_pouso: null, horario_corte: null, ...extra });
test('designativos de aeródromo aceitam quatro letras ou números, sem pontuação', () => {
  for (const codigo of ['SN9T', ' sn9t ', 'SBGR', 'SS9A']) assert.equal(codigoAerodromoValido(codigo), true);
  for (const codigo of ['', 'SN9', 'SN9TT', 'SN-T', 'S N9T', 'SN/T']) assert.equal(codigoAerodromoValido(codigo), false);
});
test('ordena pernas de todas as jornadas, elimina ID repetido e preserva trechos iguais distintos', () => {
  const primeira = trecho('a', 1), retorno = trecho('b', 2), outraJornada = trecho('c', 1, { data: '2026-11-19', numero_jornada: 2 });
  assert.deepEqual(ordenarPernas([outraJornada, retorno, primeira, primeira]).map(p => p.id), ['a', 'b', 'c']);
});
test('carrega a perna em operação ou a próxima, sem escolher uma cancelada', () => {
  const finalizada = trecho('a', 1, { horario_corte: '2026-11-18T14:00Z', status: 'cortado' });
  const proxima = trecho('b', 2), futura = trecho('c', 3);
  assert.equal(pernaInicial([finalizada, proxima, futura]).id, 'b');
  assert.equal(pernaInicial([finalizada, proxima, trecho('c', 3, { horario_ac: '2026-11-18T17:00Z' })]).id, 'c');
  assert.equal(pernaInicial([trecho('a', 1, { status: 'cancelada' })]), undefined);
  assert.equal(pernaInicial([finalizada]).id, 'a');
});
test('campos da perna substituem os da solicitação, sem inventar horário nem reutilizar rota anterior', () => {
  const base = { adep: 'SBGR', ades: 'SBRJ', dataVoo: '2026-11-18', eobt: '12:00', pessoasABordo: '8', rota: 'ROTA ANTIGA', alternado1: 'SBCF', alternado2: 'SBSP', eet: '0100', equipamento: 'SDFG/LB1', piloto: 'Piloto', nivel: 'F250' };
  const nova = formularioDaPerna(base, trecho('b', 2, { origem: 'SN9T', destino: 'SBCY', numero_passageiros: 0, data: '2026-11-19' }), null, 2);
  assert.equal(nova.adep, 'SN9T'); assert.equal(nova.ades, 'SBCY'); assert.equal(nova.dataVoo, '2026-11-19');
  assert.equal(nova.eobt, ''); assert.equal(nova.pessoasABordo, '2'); assert.equal(nova.rota, ''); assert.equal(nova.nivel, ''); assert.equal(nova.alternado1, '');
  assert.equal(nova.equipamento, base.equipamento); assert.equal(nova.piloto, base.piloto);
  const comHorario = formularioDaPerna(base, trecho('b', 2, { horario_dep: '2026-11-18T23:30:00-03:00' }));
  assert.equal(comHorario.dataVoo, '2026-11-19'); assert.equal(comHorario.eobt, '02:30');
});

test('cadastro preenche os itens 10 e 19 e preserva os valores editados por voo', () => {
  const vazio = { tipoAeronave: '', esteira: '', equipamento: '', autonomia: '', corAeronave: '', outrasInformacoes: 'REG/PRABC',
    radioEmergencia: '', sobrevivencia: '', coletes: '', botes: '' };
  const cadastro = { equipamentos_icao: ' sd fgr ', vigilancia_icao: 'lb1', pbn_icao: 'b2 c2', autonomia_padrao_minutos: 250, cor_marcas: ' Branco e azul ', designador_icao: ' sr20 ', esteira_turbulencia: 'L',
    radio_emergencia_icao: ' vhf elt ', equipamento_sobrevivencia_icao: ' m j ', coletes_salva_vidas_icao: ' l ', botes_icao: '1 4 amarelo' };
  const preenchido = preencherCadastroIcao(vazio, cadastro);
  assert.deepEqual(preenchido, {
    tipoAeronave: 'SR20', esteira: 'L', radioEmergencia: 'VHF ELT', sobrevivencia: 'M J', coletes: 'L', botes: '1 4 AMARELO',
    equipamento: 'SDFGR/LB1', autonomia: '04:10', corAeronave: 'BRANCO E AZUL', outrasInformacoes: 'REG/PRABC PBN/B2C2',
  });
  const editado = { ...preenchido, equipamento: 'SDFG/S', autonomia: '03:50', corAeronave: 'BRANCA', radioEmergencia: 'ELT', botes: 'NIL' };
  assert.deepEqual(preencherCadastroIcao(editado, cadastro), editado);
  assert.deepEqual(preencherCadastroIcao(vazio, { equipamentos_icao: 'SDFG', autonomia_padrao_minutos: 0 }), vazio);
  assert.equal(preencherCadastroIcao(vazio, { equipamentos_icao: 'SDFG/S' }).equipamento, 'SDFG/S');
});

test('item 18 recebe operador do cadastro em OPR/ e substitui valor antigo sem duplicar', () => {
  const atualizado = atualizarOperadorItem18('REG/PRABC OPR/OPERADOR ANTIGO PBN/A1 RMK/TESTE', 'Share Brasil Aviação');
  assert.equal(atualizado, 'REG/PRABC PBN/A1 RMK/TESTE OPR/SHARE BRASIL AVIAÇÃO');
  assert.equal(atualizarOperadorItem18(atualizado, 'Share Brasil Aviação'), atualizado);
  const vazio = { outrasInformacoes: 'REG/PRABC', equipamento: '', tipoAeronave: '', esteira: '', autonomia: '', corAeronave: '', radioEmergencia: '', sobrevivencia: '', coletes: '', botes: '' };
  assert.equal(preencherCadastroIcao(vazio, { operador: 'Share Brasil Aviação' }).outrasInformacoes,
    'REG/PRABC OPR/SHARE BRASIL AVIAÇÃO');
});

test('monta rascunho DCT com ou sem fixos sem duplicar os aeródromos', () => {
  assert.equal(montarRascunhoDct('', 'SBGR', 'SBBR'), 'DCT');
  assert.equal(montarRascunhoDct('BOKAT, dct METIM', 'SBGR', 'SBBR'), 'DCT BOKAT DCT METIM DCT');
  for (const pontos of ['SBGR', 'IFR BOKAT', 'BOKAT BOKAT', 'BOKAT/TESTE']) {
    assert.equal(montarRascunhoDct(pontos, 'SBGR', 'SBBR'), null);
  }
});

test('abertura pela agenda mantém o trecho e data selecionados, sem trocar por outra perna', () => {
  const voo = { origem:"SBGR",destino:"SN9T",data_agendada:"2026-11-18" };
  const outra = trecho("outra",2,{origem:"SN9T",destino:"SBCY",horario_ac:"2026-11-18T15:00Z"});
  const certa = trecho("certa",1);
  assert.equal(pernaDoAgendamento([outra,certa],voo)?.id,"certa");
  assert.equal(pernaDoAgendamento([outra],voo),undefined);
  assert.equal(pernaDoAgendamento([certa,trecho("repetida",3)],voo),undefined);
  assert.equal(pernaDoAgendamento([certa,trecho("repetida",3)],{...voo,perna_atual_id:"repetida"})?.id,"repetida");
});
test('preload aguarda hidratação e usa ID exato', async () => {
  const pagina = await readFile(new URL('../src/pages/PlanoDeVoo.tsx',import.meta.url),'utf8');
  assert.match(pagina,/if \(pronto && agendamentoInicialId\) \{[\s\S]*?setAbaCompleto\("rotas"\);[\s\S]*?void buscarVoo\(agendamentoInicialId, true\);/);
});
