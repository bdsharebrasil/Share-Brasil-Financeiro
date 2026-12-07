import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  Image,
  Svg,
  Path,
  Rect,
  Circle,
  Line,
  Defs,
  LinearGradient,
  Stop,
  G,
  StyleSheet,
  pdf,
} from '@react-pdf/renderer';
import {
  calcularProposta,
  dataBR,
  moeda,
  validadeProposta,
  type EdicaoContrato,
} from './modelo';
import {
  recursosPropostaPadrao,
  registrarFontesProposta,
  type RecursosProposta,
} from './recursos-proposta';

const cor = {
  azul: '#132B3B',
  azulProfundo: '#0B1924',
  azulPlaca: '#0E212F',
  dourado: '#A98D62',
  champanhe: '#C6A875',
  champanheClaro: '#DFC9A0',
  marfim: '#F7F4EE',
  texto: '#233542',
  secundario: '#63717A',
  creme: '#F5F2EC',
  linha: '#DDDCD5',
  linhaEscura: '#243F50',
  branco: '#FFFFFF',
};

const s = StyleSheet.create({
  page: {
    paddingTop: 99,
    paddingBottom: 65,
    paddingHorizontal: 49,
    fontFamily: 'PropostaSans',
    fontSize: 9.5,
    color: cor.texto,
    lineHeight: 1.55,
  },
  header: {
    position: 'absolute',
    top: 24,
    left: 49,
    right: 49,
    height: 53,
    borderBottomWidth: 0.6,
    borderBottomColor: cor.linha,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  logo: { width: 95, height: 38, objectFit: 'contain', padding: 2 },
  headerRight: { maxWidth: 300, textAlign: 'right', paddingTop: 5 },
  headerBrand: { fontSize: 7, color: cor.secundario },
  headerSection: {
    fontSize: 7,
    fontWeight: 600,
    color: cor.dourado,
    marginTop: 4,
  },
  footer: {
    position: 'absolute',
    top: 799,
    left: 49,
    right: 49,
    height: 25,
    borderTopWidth: 0.55,
    borderTopColor: cor.linha,
    paddingTop: 7,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: cor.secundario,
    fontSize: 6.8,
    lineHeight: 1.2,
  },
  footerBrand: { fontWeight: 600, letterSpacing: 0.8 },
  footerMiddle: { maxWidth: 285, textAlign: 'center' },
  eyebrow: {
    fontSize: 7.7,
    color: cor.dourado,
    fontWeight: 600,
    letterSpacing: 1.5,
    marginBottom: 13,
  },
  title: {
    fontFamily: 'PropostaSerif',
    fontSize: 28,
    lineHeight: 1.3,
    color: cor.azul,
    marginBottom: 20,
  },
  paragraph: { fontSize: 9.5, lineHeight: 1.6, marginBottom: 9 },
  opening: {
    fontSize: 10.4,
    fontWeight: 600,
    color: cor.azul,
    marginBottom: 17,
    lineHeight: 1.5,
  },
  identification: {
    padding: 13,
    backgroundColor: cor.creme,
    marginBottom: 20,
    borderRadius: 3,
  },
  row: { flexDirection: 'row', gap: 18 },
  column: { flex: 1 },
  label: {
    fontSize: 7,
    color: cor.secundario,
    letterSpacing: 0.55,
    marginBottom: 4,
  },
  value: { fontSize: 10, color: cor.azul, fontWeight: 600 },
  small: { fontSize: 8, color: cor.secundario, lineHeight: 1.5, marginTop: 4 },

  /* =========================================================
     CAPA EXECUTIVA AA++
  ========================================================= */
  cover: {
    width: 595.28,
    height: 841.89,
    backgroundColor: cor.azulProfundo,
    padding: 0,
    fontFamily: 'PropostaSans',
    color: cor.marfim,
  },
  // Compensa as margens transparentes do PNG oficial sem alterar a imagem.
  coverLogo: {
    position: 'absolute',
    left: 42,
    top: 38,
    width: 182,
    height: 67,
    objectFit: 'contain',
  },
  coverHeaderRight: {
    position: 'absolute',
    right: 54,
    top: 50,
    maxWidth: 230,
    textAlign: 'right',
  },
  coverHeaderTag: {
    fontSize: 6.6,
    fontWeight: 600,
    color: cor.champanhe,
    letterSpacing: 1.9,
  },
  coverNumber: {
    fontSize: 8,
    color: '#D2DEE5',
    letterSpacing: 1.2,
    marginTop: 5,
  },
  coverTopDivider: {
    position: 'absolute',
    top: 122,
    left: 54,
    right: 54,
    borderBottomWidth: 0.5,
    borderBottomColor: cor.linhaEscura,
  },
  coverTopAccent: {
    position: 'absolute',
    top: 121.2,
    left: 54,
    width: 56,
    borderBottomWidth: 1.6,
    borderBottomColor: cor.champanhe,
  },
  coverContent: {
    position: 'absolute',
    top: 166,
    left: 54,
    right: 54,
  },
  coverEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  coverDiamond: {
    width: 4.5,
    height: 4.5,
    backgroundColor: cor.champanhe,
    marginRight: 10,
  },
  coverEyebrow: {
    fontSize: 7.8,
    color: cor.champanheClaro,
    fontWeight: 600,
    letterSpacing: 2.3,
  },
  coverTitleSpine: {
    borderLeftWidth: 2,
    borderLeftColor: cor.champanhe,
    paddingLeft: 18,
    marginBottom: 32,
  },
  coverTitle: {
    fontFamily: 'PropostaSerif',
    color: cor.marfim,
    maxLines: 4,
    textOverflow: 'ellipsis',
    lineHeight: 1.22,
  },
  coverSubtitle: {
    fontSize: 9.6,
    color: '#9EB3C0',
    lineHeight: 1.55,
    marginTop: 12,
    maxWidth: 390,
  },
  coverAircraftPlate: {
    backgroundColor: cor.azulPlaca,
    borderWidth: 0.6,
    borderColor: '#274456',
    borderLeftWidth: 2.5,
    borderLeftColor: cor.champanhe,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginBottom: 24,
  },
  coverAircraftLabel: {
    fontSize: 6.6,
    fontWeight: 600,
    color: cor.champanhe,
    letterSpacing: 2.1,
    marginBottom: 5,
  },
  coverAircraft: {
    maxLines: 3,
    textOverflow: 'ellipsis',
    fontSize: 15.5,
    fontWeight: 600,
    color: cor.marfim,
    letterSpacing: 1.3,
    lineHeight: 1.4,
  },
  coverScopeBlock: {
    paddingLeft: 2,
  },
  coverScopeLabel: {
    fontSize: 6.6,
    fontWeight: 600,
    color: '#88A0AE',
    letterSpacing: 1.9,
    marginBottom: 7,
  },
  coverScope: {
    maxLines: 3,
    textOverflow: 'ellipsis',
    fontSize: 8.8,
    color: '#CFDCE3',
    lineHeight: 1.65,
    maxWidth: 455,
  },
  coverDossier: {
    position: 'absolute',
    left: 54,
    right: 54,
    bottom: 84,
    backgroundColor: cor.azulPlaca,
    borderTopWidth: 0.9,
    borderTopColor: cor.champanhe,
    borderBottomWidth: 0.6,
    borderBottomColor: '#274456',
    borderLeftWidth: 0.6,
    borderLeftColor: '#274456',
    borderRightWidth: 0.6,
    borderRightColor: '#274456',
    paddingVertical: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
  },
  coverDossierClientCol: {
    flex: 1.45,
    paddingRight: 16,
    borderRightWidth: 0.6,
    borderRightColor: '#274456',
    justifyContent: 'center',
  },
  coverDossierMetaCol: {
    flex: 1,
    paddingLeft: 16,
    justifyContent: 'space-between',
  },
  coverClientLabel: {
    fontSize: 6.6,
    fontWeight: 600,
    color: cor.champanhe,
    letterSpacing: 1.8,
    marginBottom: 6,
  },
  coverClientValue: {
    fontFamily: 'PropostaSerif',
    maxLines: 2,
    textOverflow: 'ellipsis',
    fontSize: 13.5,
    color: cor.marfim,
    lineHeight: 1.32,
  },
  coverClientDoc: {
    fontSize: 7.8,
    color: '#8FA5B2',
    marginTop: 4,
    letterSpacing: 0.4,
  },
  coverMetaLabel: {
    fontSize: 6.3,
    fontWeight: 600,
    color: '#88A0AE',
    letterSpacing: 1.6,
    marginBottom: 2,
  },
  coverMetaValue: {
    fontSize: 8.5,
    fontWeight: 600,
    color: cor.marfim,
  },
  coverMetaValidity: {
    fontSize: 8.2,
    color: cor.champanheClaro,
  },
  coverFooter: {
    position: 'absolute',
    top: 781,
    left: 54,
    right: 54,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverFooterBrand: {
    fontSize: 6.6,
    fontWeight: 600,
    letterSpacing: 1.4,
    color: '#88A0AE',
  },
  coverFooterMiddle: {
    fontSize: 6.5,
    letterSpacing: 1.6,
    color: cor.champanhe,
  },
  coverFooterPage: {
    fontSize: 6.6,
    letterSpacing: 1,
    color: '#88A0AE',
  },

  /* =========================================================
     PÁGINAS INTERNAS
  ========================================================= */
  service: { marginBottom: 14 },
  serviceHeader: {
    borderBottomWidth: 0.6,
    borderBottomColor: cor.linha,
    paddingBottom: 6,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  serviceIndex: { fontSize: 8, color: cor.dourado, width: 15 },
  serviceTitle: {
    fontWeight: 600,
    fontSize: 10.3,
    color: cor.azul,
    flex: 1,
    lineHeight: 1.45,
  },
  serviceAmount: {
    fontSize: 9,
    fontWeight: 600,
    color: cor.azul,
    maxWidth: 130,
    textAlign: 'right',
  },
  serviceIncluded: { fontSize: 8, color: cor.secundario },
  bullet: { flexDirection: 'row', gap: 9, marginBottom: 3 },
  bulletDot: { fontSize: 9, color: cor.dourado, width: 6 },
  bulletText: { fontSize: 9.2, lineHeight: 1.5, flex: 1 },
  bulletCompacto: { flexDirection: 'row', gap: 9, marginBottom: 1.5 },
  bulletTextCompacto: { fontSize: 9, lineHeight: 1.4, flex: 1 },
  sectionLabel: {
    fontWeight: 600,
    fontSize: 8,
    color: cor.dourado,
    letterSpacing: 0.9,
    marginTop: 0,
    marginBottom: 7,
  },
  conditions: {
    backgroundColor: cor.creme,
    borderRadius: 3,
    padding: 14,
    marginTop: 10,
    marginBottom: 10,
  },
  price: {
    fontFamily: 'PropostaSerif',
    fontSize: 27,
    lineHeight: 1.25,
    color: cor.azul,
    marginTop: 3,
    marginBottom: 7,
  },
  priceUnit: {
    fontSize: 9.4,
    lineHeight: 1.5,
    color: cor.azul,
    marginBottom: 9,
  },
  total: { fontSize: 10, fontWeight: 600, color: cor.azul, marginBottom: 10 },
  closing: {
    fontFamily: 'PropostaSerif',
    fontSize: 12,
    lineHeight: 1.6,
    color: cor.azul,
    marginTop: 10,
    marginBottom: 8,
  },
  issuer: {
    marginTop: 8,
    borderTopWidth: 0.6,
    borderTopColor: cor.linha,
    paddingTop: 5,
  },
});

function Cabecalho({
  section,
  recursos,
}: {
  section: string;
  recursos: RecursosProposta;
}) {
  return (
    <View style={s.header} fixed>
      <Image src={recursos.logo} style={s.logo} />
      <View style={s.headerRight}>
        <Text style={s.headerBrand}>GERENCIAMENTO DE AERONAVES</Text>
        <Text style={s.headerSection}>
          {section.toLocaleUpperCase('pt-BR')}
        </Text>
      </View>
    </View>
  );
}

function Rodape({ edicao: e }: { edicao: EdicaoContrato }) {
  return (
    <>
      <View style={s.footer} fixed>
        <Text style={s.footerBrand}>SHARE BRASIL</Text>
        <Text style={s.footerMiddle}>{e.numero || 'PROPOSTA COMERCIAL'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <Text
        fixed
        style={{
          position: 'absolute',
          top: 806,
          left: 506,
          right: 49,
          fontFamily: 'PropostaSans',
          fontSize: 6.8,
          color: cor.secundario,
          lineHeight: 1.5,
          textAlign: 'right',
        }}
        render={({ pageNumber, totalPages }) =>
          `${String(pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`
        }
      />
    </>
  );
}

function Paragrafos({ texto }: { texto: string }) {
  return (
    <>
      {texto
        .split(/\n\s*\n/)
        .filter((t) => t.trim())
        .map((t, i) => (
          <Text key={i} style={s.paragraph} orphans={2} widows={2}>
            {t}
          </Text>
        ))}
    </>
  );
}

function Lista({
  itens,
  compacta = false,
}: {
  itens: string[];
  compacta?: boolean;
}) {
  const validos = itens.filter((t) => t.trim());
  const quantidadeFinal = Math.min(3, validos.length);
  const agruparFinal = validos.slice(-quantidadeFinal).join(' ').length < 600;
  const inicioFinal = agruparFinal
    ? validos.length - quantidadeFinal
    : validos.length;
  const item = (t: string, i: number) => (
    <View key={i} style={compacta ? s.bulletCompacto : s.bullet}>
      <Text style={s.bulletDot}>•</Text>
      <Text
        style={compacta ? s.bulletTextCompacto : s.bulletText}
        orphans={2}
        widows={2}
      >
        {t}
      </Text>
    </View>
  );
  return (
    <>
      {validos.slice(0, inicioFinal).map(item)}
      {agruparFinal && (
        <View wrap={false}>{validos.slice(inicioFinal).map(item)}</View>
      )}
    </>
  );
}

function ArteCapaPremium() {
  // Altura igual à da página faz o react-pdf quebrar a capa e gerar página vazia.
  return (
    <Svg
      width={595.28}
      height={841}
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <Defs>
        {/* Fundo em degradê profundo Midnight Navy */}
        <LinearGradient id="bgMidnight" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#09151E" />
          <Stop offset="48%" stopColor="#132B3B" />
          <Stop offset="100%" stopColor="#0B1924" />
        </LinearGradient>

        {/* Brilho radial sutil no quadrante superior direito */}
        <LinearGradient id="goldSheen" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#C6A875" stopOpacity="0.32" />
          <Stop offset="100%" stopColor="#C6A875" stopOpacity="0.03" />
        </LinearGradient>
      </Defs>

      {/* Base */}
      <Rect x="0" y="0" width="595.28" height="841.89" fill="url(#bgMidnight)" />

      {/* Geometria aeronáutica / astrolábio de navegação no lado direito */}
      <G>
        <Circle
          cx="520"
          cy="265"
          r="270"
          fill="none"
          stroke="#1D3A4D"
          strokeWidth="0.7"
        />
        <Circle
          cx="520"
          cy="265"
          r="212"
          fill="none"
          stroke="url(#goldSheen)"
          strokeWidth="0.75"
        />
        <Circle
          cx="520"
          cy="265"
          r="154"
          fill="none"
          stroke="#1B3749"
          strokeWidth="0.6"
          strokeDasharray="3 5"
        />
        <Circle
          cx="520"
          cy="265"
          r="96"
          fill="none"
          stroke="#214256"
          strokeWidth="0.6"
        />

        {/* Rotas parabólicas de grande círculo */}
        {Array.from({ length: 7 }, (_, i) => (
          <Path
            key={i}
            d={`M ${345 + i * 22} 24 C ${510 + i * 11} 165 ${335 + i * 15} 325 596 ${405 + i * 20}`}
            fill="none"
            stroke={i === 2 ? '#C6A875' : '#234458'}
            strokeOpacity={i === 2 ? 0.28 : 0.65}
            strokeWidth={i === 2 ? 0.85 : 0.6}
          />
        ))}

        {/* Meridianos e pontos de navegação */}
        <Line
          x1="520"
          y1="24"
          x2="520"
          y2="540"
          stroke="#1D3A4D"
          strokeWidth="0.55"
        />
        <Line
          x1="260"
          y1="265"
          x2="571"
          y2="265"
          stroke="#1D3A4D"
          strokeWidth="0.55"
        />
        <Circle cx="445" cy="192" r="2.2" fill="#C6A875" fillOpacity="0.6" />
        <Circle
          cx="445"
          cy="192"
          r="6"
          fill="none"
          stroke="#C6A875"
          strokeOpacity="0.28"
          strokeWidth="0.6"
        />
        <Circle cx="486" cy="318" r="1.8" fill="#C6A875" fillOpacity="0.45" />
      </G>

      {/* Moldura arquitetônica Passe-Partout externa (Ouro Champanhe) */}
      <Rect
        x="24"
        y="24"
        width="547.28"
        height="793.89"
        fill="none"
        stroke="#C6A875"
        strokeOpacity="0.38"
        strokeWidth="0.75"
      />

      {/* Moldura interna ultrafina */}
      <Rect
        x="29"
        y="29"
        width="537.28"
        height="783.89"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.08"
        strokeWidth="0.5"
      />

      {/* Cantoneiras de precisão */}
      <Line x1="24" y1="36" x2="36" y2="36" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />
      <Line x1="36" y1="24" x2="36" y2="36" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />

      <Line x1="559.28" y1="36" x2="571.28" y2="36" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />
      <Line x1="559.28" y1="24" x2="559.28" y2="36" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />

      <Line x1="24" y1="805.89" x2="36" y2="805.89" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />
      <Line x1="36" y1="805.89" x2="36" y2="817.89" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />

      <Line x1="559.28" y1="805.89" x2="571.28" y2="805.89" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />
      <Line x1="559.28" y1="805.89" x2="559.28" y2="817.89" stroke="#C6A875" strokeOpacity="0.6" strokeWidth="0.8" />
    </Svg>
  );
}

export function PropostaGerenciamentoPdf({
  edicao: e,
  recursos = recursosPropostaPadrao(),
}: {
  edicao: EdicaoContrato;
  recursos?: RecursosProposta;
}) {
  registrarFontesProposta(recursos);
  const p = e.proposta,
    total = calcularProposta(p),
    grupos = p.servicos.filter((g) => g.incluido);
  const titulo =
    e.titulo === 'Proposta de gerenciamento de aeronave'
      ? 'Gerenciamento\nde aeronaves'
      : e.titulo;
  const tamanhoTitulo = titulo.length > 110 ? 25 : titulo.length > 65 ? 31 : 39;
  const paragrafos = p.apresentacao.split(/\n\s*\n/).filter((t) => t.trim());
  const encerramentoCurto =
    [
      p.encerramento,
      e.contratada.nome,
      e.contratada.documento,
      e.contratada.endereco,
      e.contratada.email,
      e.contratada.telefone,
      e.contratada.representante_nome,
      e.contratada.representante_cargo,
    ]
      .filter(Boolean)
      .join(' ').length < 800;
  const abertura = paragrafos[0]?.length < 130 ? paragrafos.shift() : null;
  const validadeFormatada = validadeProposta(p);

  return (
    <Document
      title={e.titulo}
      author={e.contratada.nome || 'Share Brasil'}
      subject={`Proposta de gerenciamento - ${p.aeronave_descricao}`}
      language="pt-BR"
    >
      {/* CAPA EXECUTIVA */}
      <Page size="A4" style={s.cover}>
        <ArteCapaPremium />

        {/* Masthead */}
        <Image src={recursos.logoCapa} style={s.coverLogo} />
        <View style={s.coverHeaderRight}>
          <Text style={s.coverHeaderTag}>EXECUTIVE AVIATION</Text>
          <Text style={s.coverNumber}>
            {e.numero ? e.numero.toUpperCase() : 'PROPOSTA EXECUTIVA'}
          </Text>
        </View>

        <View style={s.coverTopDivider} />
        <View style={s.coverTopAccent} />

        {/* Bloco Principal */}
        <View style={s.coverContent}>
          <View style={s.coverEyebrowRow}>
            <View style={s.coverDiamond} />
            <Text style={s.coverEyebrow}>PROPOSTA COMERCIAL SOB MEDIDA</Text>
          </View>

          <View style={s.coverTitleSpine}>
            <Text style={[s.coverTitle, { fontSize: tamanhoTitulo }]}>
              {titulo}
            </Text>
            <Text style={s.coverSubtitle}>
              Gestão patrimonial, operação técnica e governança financeira de
              alta precisão para proprietários e cotistas.
            </Text>
          </View>

          {/* Placa de destaque da aeronave */}
          <View style={s.coverAircraftPlate}>
            <Text style={s.coverAircraftLabel}>AERONAVE DESIGNADA</Text>
            <Text
              style={[
                s.coverAircraft,
                ...(p.aeronave_descricao.length > 90
                  ? [{ fontSize: 12, letterSpacing: 0.6 }]
                  : []),
              ]}
            >
              {p.aeronave_descricao || 'Aeronave a definir'}
            </Text>
          </View>

          {/* Escopo integrado */}
          {grupos.length > 0 && (
            <View style={s.coverScopeBlock}>
              <Text style={s.coverScopeLabel}>ESCOPO DO PROGRAMA</Text>
              <Text style={s.coverScope}>
                {grupos.map((g) => g.titulo).join('   ◆   ')}
              </Text>
            </View>
          )}
        </View>

        {/* Dossiê do Cliente (Rodapé estruturado) */}
        <View style={s.coverDossier}>
          <View style={s.coverDossierClientCol}>
            <Text style={s.coverClientLabel}>PREPARADA EXCLUSIVAMENTE PARA</Text>
            <Text
              style={[
                s.coverClientValue,
                ...(e.contratante.nome.length > 42 ? [{ fontSize: 11.5 }] : []),
              ]}
            >
              {e.contratante.nome || 'Cliente a definir'}
            </Text>
            {Boolean(e.contratante.documento) && (
              <Text style={s.coverClientDoc}>{e.contratante.documento}</Text>
            )}
          </View>

          <View style={s.coverDossierMetaCol}>
            <View>
              <Text style={s.coverMetaLabel}>PRAÇA & EMISSÃO</Text>
              <Text style={s.coverMetaValue}>
                {p.cidade ? `${p.cidade} • ` : ''}
                {dataBR(p.emissao)}
              </Text>
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={s.coverMetaLabel}>VALIDADE</Text>
              <Text style={s.coverMetaValidity}>
                {validadeFormatada
                  ? `Até ${dataBR(validadeFormatada)}`
                  : `${p.validade_dias} dias`}
              </Text>
            </View>
          </View>
        </View>

        {/* Rodapé da Capa */}
        <View style={s.coverFooter} fixed>
          <Text style={s.coverFooterBrand}>SHARE BRASIL</Text>
          <Text style={s.coverFooterMiddle}>CONFIDENCIAL • USO EXCLUSIVO</Text>
          <Text
            style={s.coverFooterPage}
            render={({ pageNumber, totalPages }) =>
              `${String(pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`
            }
          />
        </View>
      </Page>

      {/* PÁGINA 02 - APRESENTAÇÃO */}
      <Page size="A4" style={s.page}>
        <Cabecalho section="Apresentação" recursos={recursos} />
        <Rodape edicao={e} />
        <Text style={s.eyebrow}>01 / NOSSA VISÃO</Text>
        <Text style={s.title}>Inovação que conecta.</Text>
        <View style={s.identification} wrap={false}>
          <View style={s.row}>
            <View style={s.column}>
              <Text style={s.label}>CONTRATANTE</Text>
              <Text style={s.value}>
                {e.contratante.nome || 'Cliente a definir'}
              </Text>
              {e.contratante.documento && (
                <Text style={s.small}>{e.contratante.documento}</Text>
              )}
            </View>
            <View style={s.column}>
              <Text style={s.label}>AERONAVE</Text>
              <Text style={s.value}>
                {p.aeronave_descricao || 'Aeronave a definir'}
              </Text>
            </View>
          </View>
          {e.titulo !== 'Proposta de gerenciamento de aeronave' && (
            <Text style={s.small}>{e.titulo}</Text>
          )}
          <Text style={s.small}>
            Emissão: {dataBR(p.emissao)} • Válida até{' '}
            {dataBR(validadeProposta(p))}
          </Text>
        </View>
        {abertura && <Text style={s.opening}>{abertura}</Text>}
        <Paragrafos texto={paragrafos.join('\n\n')} />
      </Page>

      {/* PÁGINA 03 - ESCOPO */}
      <Page size="A4" style={s.page}>
        <Cabecalho section="Escopo e serviços" recursos={recursos} />
        <Rodape edicao={e} />
        <Text style={s.eyebrow}>02 / ESCOPO DO GERENCIAMENTO</Text>
        <Text style={s.title}>Precisão em cada detalhe.</Text>
        {grupos.map((g, i) => (
          <React.Fragment key={g.id}>
            <View style={s.serviceHeader} minPresenceAhead={55}>
              <Text style={s.serviceIndex}>
                {String(i + 1).padStart(2, '0')}
              </Text>
              <Text style={s.serviceTitle}>{g.titulo}</Text>
              {p.modo_cobranca === 'SERVICOS' ? (
                <Text style={s.serviceAmount}>
                  {moeda(g.valor_centavos)} / mês
                </Text>
              ) : (
                <Text style={s.serviceIncluded}>Incluído no pacote</Text>
              )}
            </View>
            <Lista itens={g.itens} compacta />
            {i < grupos.length - 1 && <View style={{ height: 8 }} />}
          </React.Fragment>
        ))}
      </Page>

      {/* PÁGINA 04 - CONDIÇÕES */}
      <Page size="A4" style={s.page}>
        <Cabecalho section="Atendimento e condições" recursos={recursos} />
        <Rodape edicao={e} />
        <Text style={s.eyebrow}>03 / GESTÃO INTEGRADA</Text>
        <Text style={s.title}>Mais tempo para voar.</Text>
        {p.descricao_servicos.trim() && (
          <>
            <Text style={s.sectionLabel}>DESCRIÇÃO DOS SERVIÇOS</Text>
            <Paragrafos texto={p.descricao_servicos} />
          </>
        )}
        {p.areas.some((t) => t.trim()) && (
          <>
            <Text style={s.sectionLabel}>ÁREAS DE ATUAÇÃO</Text>
            <Lista itens={p.areas} />
          </>
        )}
        <View style={s.conditions}>
          <Text style={s.sectionLabel}>CONDIÇÕES DA PROPOSTA</Text>
          <View wrap={false}>
            <Text style={s.price}>{moeda(total.unitario)}</Text>
            <Text style={s.priceUnit}>
              Por mês •{' '}
              {p.unidade === 'POR_COTISTA' ? 'Por cotista' : 'Por aeronave'}
              {p.unidade === 'POR_COTISTA'
                ? ` • ${total.quantidade} cotista(s)`
                : ''}
            </Text>
            {total.quantidade > 1 && (
              <Text style={s.total}>Total mensal: {moeda(total.total)}</Text>
            )}
          </View>
          {e.forma_pagamento && (
            <Text style={s.paragraph}>
              Forma de pagamento: {e.forma_pagamento}
            </Text>
          )}
          <Paragrafos texto={p.condicoes} />
          <Text style={s.small}>
            Validade: {p.validade_dias} dias a partir da emissão (
            {dataBR(validadeProposta(p))}).
          </Text>
          {e.data_inicio && (
            <Text style={s.small}>
              Início previsto: {dataBR(e.data_inicio)}
              {e.data_fim ? ` • Término previsto: ${dataBR(e.data_fim)}` : ''}
            </Text>
          )}
          {!e.data_inicio && e.data_fim && (
            <Text style={s.small}>Término previsto: {dataBR(e.data_fim)}</Text>
          )}
          {e.foro && <Text style={s.small}>Foro: {e.foro}</Text>}
        </View>
        <View wrap={!encerramentoCurto}>
          <Text style={s.small}>
            {p.cidade}
            {p.cidade ? ', ' : ''}
            {dataBR(p.emissao)}.
          </Text>
          {p.encerramento.trim() && (
            <Text style={s.closing}>{p.encerramento}</Text>
          )}
          <View style={s.issuer} wrap={false}>
            <Text style={s.value}>{e.contratada.nome}</Text>
            <View style={s.row}>
              <View style={s.column}>
                {[e.contratada.documento, e.contratada.endereco]
                  .filter(Boolean)
                  .map((t, i) => (
                    <Text key={i} style={s.small}>
                      {t}
                    </Text>
                  ))}
              </View>
              <View style={s.column}>
                {[e.contratada.email, e.contratada.telefone]
                  .filter(Boolean)
                  .map((t, i) => (
                    <Text key={i} style={s.small}>
                      {t}
                    </Text>
                  ))}
              </View>
            </View>
            {e.contratada.representante_nome && (
              <Text style={s.small}>
                Representante: {e.contratada.representante_nome}
                {e.contratada.representante_cargo
                  ? ` • ${e.contratada.representante_cargo}`
                  : ''}
              </Text>
            )}
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function gerarPropostaPdf(edicao: EdicaoContrato) {
  return pdf(<PropostaGerenciamentoPdf edicao={edicao} />).toBlob();
}
