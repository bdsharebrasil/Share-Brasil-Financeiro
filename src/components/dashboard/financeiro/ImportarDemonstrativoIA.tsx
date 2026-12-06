import { userFacingMessage } from "@/lib/errors";
import { useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Receipt, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import {
  gerarRecibosDemonstrativo,
  lerDemonstrativoRecibo,
  enviarAnexoRecibo,
  enviarPdfRecibo,
  enviarDemonstrativoRecibo,
  buscarDetalhesDiario,
  buscarNumerosVooAeronave,
  type CotistaRecibo,
  type DiarioLancamento,
  type NumeroVooOpcao,
  type OpcoesRecibos,
  type Recibo,
} from "@/lib/colaborador-api";
import { gerarReciboPdf } from "@/lib/reciboPdf";
import { demonstrativoPdfFile } from "@/lib/demonstrativoPdf";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type TipoDemonstrativo = "INFRAERO" | "DECEA";

type ItemDemonstrativo = {
  data: string;
  hora?: string | null;
  operacao?: string | null;
  origem?: string | null;
  destino?: string | null;
  matricula?: string | null;
  numero_voo?: string | null;
  solicitacao_id?: string | null;
  valor: number;
};

type DemonstrativoLido = {
  tipo: TipoDemonstrativo;
  tipo_detectado?: TipoDemonstrativo | null;
  numero_documento: string | null;
  competencia: string | null;
  data_faturamento: string | null;
  aeronave_matricula: string | null;
  cliente_nome: string | null;
  valor_total: number | null;
  itens: ItemDemonstrativo[];
  rateio_por_perna?: Array<ItemDemonstrativo & { responsavel: string }>;
  _meta?: { soma_itens?: number | null; precisa_revisao_manual?: boolean };
};

type LinhaRateio = ItemDemonstrativo & {
  cotistaId: string;
  nomeCotista: string;
  responsavelSugerido: string | null;
  naturezaEspecial?: "TRASLADO" | "VOO_TESTE";
  percentuaisCotistas?: Record<string, number>;
  confianca?: "alta" | "media" | "baixa";
  observacao?: string | null;
};

type DestinoRecibo = Pick<CotistaRecibo, "id" | "nome" | "cnpj" | "cpf" | "endereco" | "cidade" | "uf"> & { holding_id?: string };

type ReciboGerado = Pick<Recibo, "id" | "numero_recibo" | "nome_pagador" | "valor">;

type Props = {
  opcoes: OpcoesRecibos;
  dataVencimento: string;
  onCancel: () => void;
  onCreated: () => Promise<void> | void;
};

const normalizar = (valor: string | null | undefined) =>
  String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

const moeda = (valor: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor || 0);

const hoje = () => new Date().toISOString().slice(0, 10);

const arquivoParaBase64 = (arquivo: File) =>
  new Promise<{ imageBase64: string; mimeType: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const resultado = String(reader.result || "");
      const base64 = resultado.split(",")[1];
      if (!base64) {
        reject(new Error("Não foi possível preparar o arquivo para leitura."));
        return;
      }
      resolve({ imageBase64: base64, mimeType: arquivo.type || "application/octet-stream" });
    };
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo selecionado."));
    reader.readAsDataURL(arquivo);
  });

function cotistaPorNome(cotistas: CotistaRecibo[], nome: string | null | undefined) {
  const nomeNormalizado = normalizar(nome);
  if (!nomeNormalizado) return null;
  const exato = cotistas.find((cotista) => [cotista.nome, cotista.codigo_cliente].some((valor) => normalizar(valor) === nomeNormalizado));
  if (exato) return exato;
  const tokensNome = nomeNormalizado.split(/[^A-Z0-9]+/).filter((token) => token.length >= 3 && !["LTDA", "SA", "S", "CIA", "LIMITADA", "EIRELI", "ME"].includes(token));
  if (!tokensNome.length) return null;
  const candidatos = cotistas.map((cotista) => {
    const referencias = [cotista.nome, cotista.codigo_cliente].map(normalizar).filter(Boolean);
    const pontuacao = referencias.reduce((maior, referencia) => {
      const tokensReferencia = referencia.split(/[^A-Z0-9]+/).filter((token) => token.length >= 3);
      const compartilhados = tokensNome.filter((token) => tokensReferencia.includes(token)).length;
      const contem = referencia.includes(nomeNormalizado) || nomeNormalizado.includes(referencia) ? 1 : 0;
      return Math.max(maior, compartilhados * 10 + contem);
    }, 0);
    return { cotista, pontuacao };
  }).filter((item) => item.pontuacao > 0).sort((a, b) => b.pontuacao - a.pontuacao);
  return candidatos.length === 1 || candidatos[0].pontuacao > (candidatos[1]?.pontuacao || 0) ? candidatos[0].cotista : null;
}

function descricaoLinha(linha: LinhaRateio) {
  const trecho = linha.origem && linha.destino
    ? `${linha.origem} → ${linha.destino}`
    : linha.operacao || "Operação não informada";
  return [linha.data, linha.hora, trecho].filter(Boolean).join(" · ");
}

function dataDiario(data: string) {
  const brasileira = data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brasileira) return `${brasileira[3]}-${brasileira[2]}-${brasileira[1]}`;
  return data.slice(0, 10);
}

function codigoTrecho(valor: string | null | undefined) {
  return String(valor || "").trim().toUpperCase();
}

function converterHoraParaMinutos(horaStr: string | null | undefined): number | null {
  if (!horaStr) return null;
  const partes = horaStr.trim().split(":");
  if (partes.length < 2) return null;
  const horas = parseInt(partes[0], 10);
  const minutos = parseInt(partes[1], 10);
  return isNaN(horas) || isNaN(minutos) ? null : horas * 60 + minutos;
}

function responsavelDoLancamento(lancamento: DiarioLancamento) {
  const emprestado = [1, "1", true, "true", "sim"].includes(lancamento.voo_emprestado as never);
  if (emprestado) {
    return lancamento.socio_tomador_nome || lancamento.cliente_tomador_nome || null;
  }
  return lancamento.socio_nome || lancamento.cliente_nome || lancamento.cliente_proprietario || null;
}

function cotistaDoLancamento(cotistas: CotistaRecibo[], lancamento: DiarioLancamento | null) {
  if (!lancamento) return null;
  const emprestado = [1, "1", true, "true", "sim"].includes(lancamento.voo_emprestado as never);
  const clienteId = emprestado ? lancamento.cliente_tomador_emprestimo_id : lancamento.cliente_id;
  const socioId = emprestado ? lancamento.socio_tomador_emprestimo_id : lancamento.socio_id;
  if (!clienteId && !socioId) return null;
  return cotistas.find((cotista) =>
    (clienteId && cotista.cliente_id === clienteId) ||
    (socioId && (cotista.socio_id === socioId || cotista.cotista_ids?.includes(socioId))),
  ) || null;
}

/**
 * Localiza o(s) lançamento(s) do diário de bordo correspondentes a um item do demonstrativo.
 * Para INFRAERO (tarifa de pouso), o cruzamento é feito pelo aeródromo de CHEGADA, já que a
 * tarifa é cobrada por pouso — em caso de mais de um pouso no mesmo aeródromo no mesmo dia,
 * desempata pelo horário mais próximo do registrado no demonstrativo.
 * Para os demais tipos (ex.: DECEA), mantém o cruzamento por trecho completo (origem + destino).
 */
function encontrarLancamentos(item: ItemDemonstrativo, lancamentos: DiarioLancamento[], tipoDemonstrativo: TipoDemonstrativo) {
  const mesmaData = lancamentos.filter((lancamento) => {
    if (dataDiario(lancamento.data_registro) !== dataDiario(item.data)) return false;
    return !item.matricula || normalizar(lancamento.matricula_registro) === normalizar(item.matricula);
  });
  const operacao = codigoTrecho(item.operacao);

  if (tipoDemonstrativo === "INFRAERO") {
    const candidatosPouso = mesmaData.filter((lancamento) =>
      [lancamento.aerodromo_chegada, lancamento.aerodromo_chegada_icao].some((valor) => codigoTrecho(valor) === operacao),
    );

    if (candidatosPouso.length === 1) return candidatosPouso;

    // Alguns PDFs/escaneamentos deixam o código ICAO ilegível. Com matrícula,
    // data e horário ainda é seguro escolher o pouso mais próximo; sem horário,
    // só fazemos a associação automática quando existe uma única operação.
    if (!candidatosPouso.length && mesmaData.length === 1) return mesmaData;

    if (candidatosPouso.length > 1 && item.hora) {
      const minutosItem = converterHoraParaMinutos(item.hora);
      if (minutosItem !== null) {
        const ordenados = candidatosPouso
          .sort((a, b) => {
            const minA = converterHoraParaMinutos(a.tempo_pou || a.tempo_cor);
            const minB = converterHoraParaMinutos(b.tempo_pou || b.tempo_cor);
            if (minA === null) return 1;
            if (minB === null) return -1;
            return Math.abs(minA - minutosItem) - Math.abs(minB - minutosItem);
          });
        const melhor = ordenados[0];
        const melhorMinutos = melhor ? converterHoraParaMinutos(melhor.tempo_pou || melhor.tempo_cor) : null;
        return melhorMinutos === null || Math.abs(melhorMinutos - minutosItem) <= 15 ? ordenados.slice(0, 1) : [];
      }
    }
    if (!candidatosPouso.length && mesmaData.length > 1 && item.hora) {
      const minutosItem = converterHoraParaMinutos(item.hora);
      if (minutosItem !== null) {
        const ordenados = mesmaData
          .map((lancamento) => ({ lancamento, minutos: converterHoraParaMinutos(lancamento.tempo_pou || lancamento.tempo_cor) }))
          .filter((itemComHora): itemComHora is { lancamento: DiarioLancamento; minutos: number } => itemComHora.minutos !== null)
          .sort((a, b) => Math.abs(a.minutos - minutosItem) - Math.abs(b.minutos - minutosItem));
        const melhor = ordenados[0];
        return melhor && Math.abs(melhor.minutos - minutosItem) <= 15 ? [melhor.lancamento] : [];
      }
    }
    return candidatosPouso;
  }

  const origem = codigoTrecho(item.origem);
  const destino = codigoTrecho(item.destino);
  const porTrecho = origem && destino
    ? mesmaData.filter((lancamento) =>
        [lancamento.aerodromo_partida, lancamento.aerodromo_partida_icao].some((valor) => codigoTrecho(valor) === origem) &&
        [lancamento.aerodromo_chegada, lancamento.aerodromo_chegada_icao].some((valor) => codigoTrecho(valor) === destino),
      )
    : operacao
      ? mesmaData.filter((lancamento) =>
          [lancamento.aerodromo_partida, lancamento.aerodromo_partida_icao, lancamento.aerodromo_chegada, lancamento.aerodromo_chegada_icao]
            .some((valor) => codigoTrecho(valor) === operacao),
        )
      : [];
  const candidatos = porTrecho.length ? porTrecho : mesmaData.length === 1 ? mesmaData : [];
  return candidatos;
}

function naturezaEspecialDoLancamento(lancamento: DiarioLancamento | null) {
  if (!lancamento || !(lancamento.cliente_id || lancamento.holding_id || lancamento.socio_id)) return undefined;
  const natureza = normalizar(lancamento.natureza_voo);
  if (natureza.includes("TR - TRASLADO") || natureza.includes("TRASLADO")) return "TRASLADO" as const;
  if (natureza.includes("VT - VOO TESTE") || natureza.includes("VOO TESTE")) return "VOO_TESTE" as const;
  return undefined;
}

export default function ImportarDemonstrativoIA({ opcoes, dataVencimento, onCancel, onCreated }: Props) {
  const [tipo, setTipo] = useState<TipoDemonstrativo>("INFRAERO");
  const [aeronaveId, setAeronaveId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [demonstrativo, setDemonstrativo] = useState<DemonstrativoLido | null>(null);
  const [linhas, setLinhas] = useState<LinhaRateio[]>([]);
  const [voosAeronave, setVoosAeronave] = useState<NumeroVooOpcao[]>([]);
  const [carregandoLeitura, setCarregandoLeitura] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [progresso, setProgresso] = useState("");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [recibosGerados, setRecibosGerados] = useState<ReciboGerado[]>([]);
  const inputArquivo = useRef<HTMLInputElement>(null);

  const cotistas = useMemo(
    () => opcoes.cotistas.filter((cotista) => cotista.aeronave_id === aeronaveId),
    [aeronaveId, opcoes.cotistas],
  );
  const holdings = useMemo(
    () => opcoes.holdings.filter((holding) => holding.aeronave_id === aeronaveId),
    [aeronaveId, opcoes.holdings],
  );
  const destinos = useMemo<DestinoRecibo[]>(() => [
    ...holdings.map((holding) => ({ id: holding.id, nome: holding.nome, holding_id: holding.id })),
    ...cotistas,
  ], [holdings, cotistas]);
  const itensCotistas = destinos.map((destino) => ({
    id: destino.id,
    label: destino.holding_id ? `${destino.nome} · Holding` : destino.nome,
  }));
  const idsHolding = useMemo(() => new Set(holdings.map((holding) => holding.id)), [holdings]);
  const categoriasDemonstrativo = useMemo(() => {
    const permitidas = [
      { rotulo: "TARIFA INFRAERO", padrao: /infraero/i },
      { rotulo: "TARIFA DE NAVEGAÇÃO AÉREA - DECEA", padrao: /decea|navega/i },
      { rotulo: "TARIFAS DE POUSO", padrao: /pouso/i },
    ];
    return permitidas
      .map(({ rotulo, padrao }) => {
        const categoria = opcoes.categorias.find((item) => padrao.test(item.nome));
        return categoria ? { ...categoria, rotulo } : null;
      })
      .filter((categoria): categoria is NonNullable<typeof categoria> => Boolean(categoria));
  }, [opcoes.categorias]);
  const categoriaSelecionada = useMemo(
    () => opcoes.categorias.find((categoria) => categoria.id === categoriaId) || null,
    [categoriaId, opcoes.categorias],
  );
  const consolidado = useMemo(() => {
    const grupos = new Map<string, { cotista: DestinoRecibo; nome: string; valor: number; operacoes: number; numerosVoo: Set<string>; solicitacoesVoo: Set<string> }>();
    for (const linha of linhas) {
      const rateios = linha.percentuaisCotistas && !idsHolding.has(linha.cotistaId)
        ? Object.entries(linha.percentuaisCotistas).map(([cotistaId, percentual]) => ({ cotistaId, percentual }))
        : [{ cotistaId: linha.cotistaId, percentual: 100 }];
      for (const rateio of rateios) {
        const cotista = destinos.find((item) => item.id === rateio.cotistaId);
        if (!cotista || rateio.percentual <= 0) continue;
        const grupo = grupos.get(cotista.id) || { cotista, nome: cotista.nome, valor: 0, operacoes: 0, numerosVoo: new Set<string>(), solicitacoesVoo: new Set<string>() };
        grupo.valor += (Number(linha.valor) || 0) * rateio.percentual / 100;
        grupo.operacoes += 1;
        if (linha.numero_voo?.trim()) grupo.numerosVoo.add(linha.numero_voo.trim());
        if (linha.solicitacao_id) grupo.solicitacoesVoo.add(linha.solicitacao_id);
        grupos.set(cotista.id, grupo);
      }
    }
    return [...grupos.values()].map(({ numerosVoo, solicitacoesVoo, ...grupo }) => ({
      ...grupo,
      numero_voo: solicitacoesVoo.size === 1 ? [...solicitacoesVoo][0] : null,
      numero_voo_exibicao: numerosVoo.size === 1 ? [...numerosVoo][0] : null,
      valor: Math.round(grupo.valor * 100) / 100,
    }));
  }, [destinos, idsHolding, linhas]);
  const totalLinhas = useMemo(
    () => linhas.reduce((total, linha) => total + (Number(linha.valor) || 0), 0),
    [linhas],
  );
  const consolidadoComPercentual = useMemo(
    () => consolidado.map((grupo) => ({
      ...grupo,
      percentual: totalLinhas > 0 ? (grupo.valor / totalLinhas) * 100 : 0,
    })),
    [consolidado, totalLinhas],
  );
  const linhasSemCotista = linhas.filter((linha) => !linha.cotistaId && !linha.percentuaisCotistas).length;
  const linhasComRateioInvalido = linhas.filter((linha) => !idsHolding.has(linha.cotistaId) && linha.percentuaisCotistas && Math.abs(Object.values(linha.percentuaisCotistas).reduce((soma, valor) => soma + valor, 0) - 100) > 0.01).length;

  const selecionarAeronave = (id: string) => {
    setAeronaveId(id);
    setLinhas([]);
    setDemonstrativo(null);
    setRecibosGerados([]);
    setErro("");
    setSucesso("");
  };

  const lerDemonstrativo = async () => {
    if (!arquivo || !aeronaveId) {
      setErro("Selecione a aeronave e o demonstrativo antes de iniciar a leitura.");
      return;
    }
    setCarregandoLeitura(true);
    setErro("");
    setSucesso("");
    setRecibosGerados([]);
    try {
      const body = await arquivoParaBase64(arquivo);
      const resposta = await lerDemonstrativoRecibo({ ...body, tipo });
      const resultado = resposta.dados_extraidos as DemonstrativoLido;
      if (!resultado) throw new Error("A rota de leitura não retornou dados.");
      resultado.itens = Array.isArray(resultado.itens) ? resultado.itens : [];

      const meses = [...new Set(resultado.itens.map((item) => {
        const iso = dataDiario(item.data);
        return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(0, 7) : "";
      }).filter(Boolean))];
      const detalhes = await Promise.all(meses.map(async (mes) => {
        try {
          const [ano, numeroMes] = mes.split("-").map(Number);
          return await buscarDetalhesDiario(aeronaveId, ano, numeroMes);
        } catch {
          return null;
        }
      }));
      const respostaVoos = await buscarNumerosVooAeronave(aeronaveId).catch(() => ({ voos: [] }));
      setVoosAeronave(respostaVoos.voos || []);
      const lancamentos = detalhes.flatMap((detalhe) => detalhe?.lancamentos || []);
      const cotistasDaAeronave = opcoes.cotistas.filter((cotista) => cotista.aeronave_id === aeronaveId);
      const novasLinhas = resultado.itens.map((item) => {
        const candidatos = encontrarLancamentos(item, lancamentos, tipo);
        const lancamento = candidatos.find((candidato) => naturezaEspecialDoLancamento(candidato)) || (candidatos.length === 1 ? candidatos[0] : null);
        const numeroVoo = item.numero_voo || lancamento?.numero_voo || null;
        const solicitacoesCorrespondentes = numeroVoo
          ? respostaVoos.voos.filter((voo) => normalizar(voo.numero_voo) === normalizar(numeroVoo))
          : [];
        const responsavel = lancamento ? responsavelDoLancamento(lancamento) : null;
        const cotista = cotistaDoLancamento(cotistasDaAeronave, lancamento) || (!lancamento?.voo_emprestado ? cotistaPorNome(cotistasDaAeronave, responsavel) : null);
        const emprestimoSemTomador = Boolean(lancamento && [1, "1", true, "true", "sim"].includes(lancamento.voo_emprestado as never) && !lancamento.cliente_tomador_emprestimo_id && !lancamento.socio_tomador_emprestimo_id);
        const naturezaEspecial = naturezaEspecialDoLancamento(lancamento);
        const percentuaisCotistas = naturezaEspecial && cotistasDaAeronave.length
          ? Object.fromEntries(cotistasDaAeronave.map((itemCotista) => [itemCotista.id, 100 / cotistasDaAeronave.length]))
          : undefined;
        return {
          ...item,
          numero_voo: numeroVoo,
          solicitacao_id: solicitacoesCorrespondentes.length === 1 ? solicitacoesCorrespondentes[0].solicitacao_id : null,
          cotistaId: cotista?.id || "",
          nomeCotista: naturezaEspecial ? "Rateio entre cotistas" : cotista?.nome || responsavel || "",
          responsavelSugerido: responsavel,
          naturezaEspecial,
          percentuaisCotistas,
          confianca: (emprestimoSemTomador ? "baixa" : cotista ? "alta" : lancamento ? "media" : "baixa") as LinhaRateio["confianca"],
          observacao: emprestimoSemTomador ? "Empréstimo sem tomador identificado — preencher manualmente." : null,
        };
      });
      setDemonstrativo(resultado);
      setLinhas(novasLinhas);
      if (!categoriaId) {
        const categoriaTarifa = categoriasDemonstrativo[0];
        setCategoriaId(categoriaTarifa?.id || "");
      }
      const tipoAviso = resultado.tipo_detectado && resultado.tipo_detectado !== tipo ? ` Tipo detectado no documento: ${resultado.tipo_detectado}.` : "";
      setSucesso(`${novasLinhas.length} operação(ões) lida(s). Revise as atribuições antes de gerar os recibos.${tipoAviso}`);
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível ler o demonstrativo."));
    } finally {
      setCarregandoLeitura(false);
    }
  };

  const atualizarLinha = (indice: number, atualizacao: Partial<LinhaRateio>) => {
    setLinhas((atuais) => atuais.map((linha, index) => index === indice ? { ...linha, ...atualizacao } : linha));
  };

  const atualizarPercentualCotista = (indice: number, cotistaId: string, percentual: number) => {
    const linha = linhas[indice];
    if (!linha.percentuaisCotistas) return;
    atualizarLinha(indice, { percentuaisCotistas: { ...linha.percentuaisCotistas, [cotistaId]: Math.max(0, percentual) } });
  };

  const gerarPdf = async (recibo: Recibo, cotista: DestinoRecibo, nomePagador: string) => {
    const pdf = await gerarReciboPdf({
      numero: recibo.numero_recibo,
      valor: Number(recibo.valor || 0) / 100,
      descricao: recibo.descricao || "Tarifa aeronáutica rateada por voo",
      data: recibo.data_emissao,
      pagadorNome: nomePagador,
      pagadorDocumento: cotista.cnpj || cotista.cpf,
      pagadorEndereco: cotista.endereco,
      pagadorCidade: cotista.cidade,
      pagadorUf: cotista.uf,
    });
    return new File([pdf], `recibo-${recibo.numero_recibo}.pdf`, { type: "application/pdf" });
  };

  const gerarPdfDemonstrativo = () => {
    const aeronave = opcoes.aeronaves.find((item) => item.id === aeronaveId);
    return demonstrativoPdfFile({
      tipo,
      numeroDocumento: demonstrativo?.numero_documento,
      competencia: demonstrativo?.competencia,
      aeronave: aeronave?.matricula_registro,
      linhas: linhas.map((linha) => idsHolding.has(linha.cotistaId) ? { ...linha, percentuaisCotistas: undefined } : linha),
      cotistas: destinos,
    }, `demonstrativo-${demonstrativo?.numero_documento || hoje()}.pdf`);
  };

  const validarDemonstrativo = () => {
    if (!demonstrativo || !aeronaveId || !consolidado.length || linhasSemCotista || linhasComRateioInvalido) {
      setErro("Leia o demonstrativo, atribua os cotistas e confira se cada rateio soma 100% antes de salvar.");
      return false;
    }
    return true;
  };

  const salvarDemonstrativo = async () => {
    if (!validarDemonstrativo()) return;
    setGerando(true);
    setErro("");
    setProgresso("Gerando demonstrativo rateado...");
    try {
      await enviarDemonstrativoRecibo(gerarPdfDemonstrativo());
      setSucesso("Demonstrativo salvo em recibos e no R2.");
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível salvar o demonstrativo."));
    } finally {
      setProgresso("");
      setGerando(false);
    }
  };

  const gerarRecibos = async () => {
    if (!demonstrativo || !aeronaveId || !categoriaSelecionada || !consolidado.length || linhasSemCotista || linhasComRateioInvalido) {
      setErro("Informe a categoria, atribua os cotistas e confira se cada rateio de traslado ou voo teste soma 100%.");
      return;
    }
    const anexarDemonstrativo = window.confirm("Deseja criar o recibo junto com o demonstrativo?");
    setGerando(true);
    setErro("");
    setSucesso("");
    const criados: ReciboGerado[] = [];
    try {
      const grupos = consolidado.map((grupo) => {
        const descricao = [
          `Tarifa ${tipo}`,
          demonstrativo.numero_documento ? `documento ${demonstrativo.numero_documento}` : null,
          demonstrativo.competencia ? `competência ${demonstrativo.competencia}` : null,
          `${grupo.operacoes} voo(s) atribuído(s) a ${grupo.nome}`,
        ].filter(Boolean).join(" · ");
        return {
          cotista_id: grupo.cotista.holding_id ? null : grupo.cotista.id,
          holding_id: grupo.cotista.holding_id || null,
          aeronave_id: aeronaveId,
          nome_pagador: grupo.nome,
          documento_pagador: grupo.cotista.cnpj || grupo.cotista.cpf,
          endereco_pagador: grupo.cotista.endereco,
          cidade_pagador: grupo.cotista.cidade,
          uf_pagador: grupo.cotista.uf,
          valor_centavos: Math.round(grupo.valor * 100),
          descricao,
          data_emissao: hoje(),
          data_vencimento: dataVencimento,
          numero_voo: grupo.numero_voo,
          categoria_movimentacao_id: categoriaSelecionada.id,
          categoria_nome: categoriaSelecionada.nome,
          grupo_categoria: categoriaSelecionada.grupo_categoria || "DESPESAS REEMBOLSÁVEIS",
          numero_documento_anexo: demonstrativo.numero_documento,
          observacoes: linhas.filter((linha) => linha.cotistaId === grupo.cotista.id).map(descricaoLinha).join("\n"),
          idempotency_key: `demonstrativo:${demonstrativo.numero_documento || "sem-documento"}:${grupo.cotista.id}:${demonstrativo.competencia || hoje()}`,
        };
      });
      setProgresso("Gravando recibos revisados no Worker...");
      const resposta = await gerarRecibosDemonstrativo(grupos);
      for (let index = 0; index < resposta.recibos.length; index += 1) {
        const grupo = consolidado[index];
        const recibo = resposta.recibos[index];
        setProgresso(`Gerando PDF do recibo ${index + 1} de ${resposta.recibos.length}...`);
        if (arquivo) await enviarAnexoRecibo(arquivo, recibo.id);
        const pdf = await gerarPdf(recibo, grupo.cotista, grupo.nome);
        await enviarPdfRecibo(recibo.id, pdf);
        if (anexarDemonstrativo) {
          setProgresso(`Anexando demonstrativo ao recibo ${index + 1} de ${resposta.recibos.length}...`);
          await enviarDemonstrativoRecibo(gerarPdfDemonstrativo(), recibo.id);
        }
        criados.push(recibo);
      }
      setRecibosGerados(criados);
      await onCreated();
      setSucesso(`${criados.length} recibo(s) foram gerados e estão disponíveis no histórico.`);
    } catch (cause) {
      setRecibosGerados(criados);
      setErro(`${userFacingMessage(cause, "Não foi possível concluir a geração.")} Os recibos já concluídos permanecem disponíveis no histórico.`);
    } finally {
      setProgresso("");
      setGerando(false);
    }
  };

  const removerArquivo = () => {
    setArquivo(null);
    if (inputArquivo.current) inputArquivo.current.value = "";
  };

  return (
    <section className="documentos-despesas-painel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-secondary/20 px-5 py-3.5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.16em]">Leitura automática</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Importe um demonstrativo INFRAERO ou DECEA e revise o rateio por voo.</p>
        </div>
        <Button type="button" variant="outline" onClick={onCancel} disabled={gerando} className="h-8 gap-1.5 text-[11px]">
          <X size={14} /> Fechar
        </Button>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-[11px]">
            <span className="mb-1 block font-bold text-muted-foreground">TIPO DO DEMONSTRATIVO</span>
            <select value={tipo} onChange={(event) => setTipo(event.target.value as TipoDemonstrativo)} className="campo">
              <option value="INFRAERO">INFRAERO</option>
              <option value="DECEA">DECEA</option>
            </select>
          </label>
          <div>
            <span className="mb-1 block text-[11px] font-bold text-muted-foreground">AERONAVE</span>
            <SearchableCombobox
              items={opcoes.aeronaves.map((aeronave) => ({ id: aeronave.id, label: `${aeronave.matricula_registro}${aeronave.modelo ? ` · ${aeronave.modelo}` : ""}` }))}
              value={aeronaveId}
              onChange={selecionarAeronave}
              placeholder="Selecione a aeronave"
              searchPlaceholder="Buscar aeronave..."
              emptyMessage="Nenhuma aeronave encontrada."
            />
          </div>
          <div>
            <span className="mb-1 block text-[11px] font-bold text-muted-foreground">CATEGORIA DO RECIBO</span>
            <SearchableCombobox
              items={categoriasDemonstrativo.map((categoria) => ({ id: categoria.id, label: categoria.rotulo }))}
              value={categoriaId}
              onChange={setCategoriaId}
              placeholder="Selecione a categoria"
              searchPlaceholder="Buscar categoria"
              emptyMessage="Nenhuma das três categorias de tarifa foi encontrada."
            />
          </div>
        </div>

        <div className="rounded-sm border border-dashed border-primary/45 bg-primary/[.035] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={inputArquivo}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(event) => setArquivo(event.target.files?.[0] || null)}
              className="min-w-0 flex-1 text-[11px] file:mr-3 file:rounded-sm file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-primary"
            />
            <Button type="button" onClick={() => void lerDemonstrativo()} disabled={!arquivo || !aeronaveId || carregandoLeitura || gerando} className="h-9 gap-2 text-[11px]">
              {carregandoLeitura ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {carregandoLeitura ? "Lendo demonstrativo..." : "Ler demonstrativo"}
            </Button>
          </div>
          {arquivo && (
            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
              <FileText size={14} className="text-primary" />
              <span className="max-w-[360px] truncate font-medium text-foreground">{arquivo.name}</span>
              <button type="button" onClick={removerArquivo} className="ml-auto text-muted-foreground hover:text-destructive" aria-label="Remover arquivo">
                <X size={15} />
              </button>
            </div>
          )}
        </div>

        {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
        {sucesso && <Mensagem tipo="sucesso">{sucesso}</Mensagem>}

        {demonstrativo && (
          <>
            <div className="grid gap-3 rounded-sm border border-border bg-secondary/[.12] p-4 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
              <Dado label="Documento" valor={demonstrativo.numero_documento || "Não identificado"} />
              <Dado label="Competência" valor={demonstrativo.competencia || "Não identificada"} />
              <Dado label="Matrícula lida" valor={demonstrativo.aeronave_matricula || "Não identificada"} />
              <Dado label="Total lido" valor={moeda(demonstrativo.valor_total ?? totalLinhas)} />
            </div>

            {demonstrativo._meta?.precisa_revisao_manual && (
              <Mensagem tipo="alerta">O total extraído difere da soma das operações. Confira os valores antes de gerar os recibos.</Mensagem>
            )}

            <div className="overflow-x-auto rounded-sm border border-border">
              <table className="w-full min-w-[850px] text-left text-[11px]">
                <thead className="bg-secondary/40 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Data / hora</th>
                    <th className="px-3 py-2.5">Operação</th>
                    <th className="px-3 py-2.5">Cotista responsável</th>
                    <th className="px-3 py-2.5">Nome no recibo</th>
                    <th className="px-3 py-2.5 text-right">Valor rateado</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((linha, indice) => (
                    <tr key={`${linha.data}-${linha.hora}-${indice}`} className="border-t border-border/70">
                      <td className="px-3 py-3 text-muted-foreground">{[linha.data, linha.hora].filter(Boolean).join(" · ") || "—"}</td>
                      <td className="px-3 py-3">
                        <p>{linha.origem && linha.destino ? `${linha.origem} → ${linha.destino}` : linha.operacao || "—"}</p>
                        {linha.responsavelSugerido && <p className="mt-1 text-[10px] text-primary">Diário: {linha.responsavelSugerido}</p>}
                        {linha.naturezaEspecial && <p className="mt-1 text-[10px] font-bold text-amber-700">{linha.naturezaEspecial === "VOO_TESTE" ? "VT - Voo Teste" : "TR - Traslado"}</p>}
                        {linha.confianca === "baixa" && <p className="mt-1 text-[10px] font-bold text-amber-700">{linha.observacao || "Correspondência exige revisão manual."}</p>}
                      </td>
                      <td className="px-3 py-2">
                        {linha.percentuaisCotistas && holdings.length > 0 && (
                          <SearchableCombobox
                            items={holdings.map((holding) => ({ id: holding.id, label: `${holding.nome} · Holding` }))}
                            value={idsHolding.has(linha.cotistaId) ? linha.cotistaId : ""}
                            onChange={(cotistaId, nomeCotista) => atualizarLinha(indice, {
                              cotistaId, nomeCotista: nomeCotista || "Rateio entre cotistas",
                            })}
                            placeholder="Ou selecione uma holding"
                            clearable
                          />
                        )}
                        {linha.percentuaisCotistas && idsHolding.has(linha.cotistaId) ? (
                          <p className="mt-1 text-xs text-muted-foreground">Rateio igual entre os sócios da holding.</p>
                        ) : linha.percentuaisCotistas ? (
                          <div className="min-w-72 space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/50 p-2">
                            {cotistas.map((cotista) => (
                              <label key={cotista.id} className="flex items-center gap-2">
                                <span className="min-w-0 flex-1 truncate text-[10px] font-medium">{cotista.nome}</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  value={Number(linha.percentuaisCotistas?.[cotista.id] || 0).toFixed(2)}
                                  onChange={(event) => atualizarPercentualCotista(indice, cotista.id, Number(event.target.value) || 0)}
                                  className="campo w-20 text-right font-mono"
                                  aria-label={`Percentual de uso de ${cotista.nome}`}
                                />
                                <span className="text-[10px]">%</span>
                              </label>
                            ))}
                            <p className={`pt-1 text-right text-[10px] font-bold ${Math.abs(Object.values(linha.percentuaisCotistas).reduce((soma, valor) => soma + valor, 0) - 100) < 0.01 ? "text-emerald-700" : "text-red-600"}`}>
                              Total: {Object.values(linha.percentuaisCotistas).reduce((soma, valor) => soma + valor, 0).toFixed(2)}%
                            </p>
                          </div>
                        ) : (
                          <SearchableCombobox
                            items={itensCotistas}
                            value={linha.cotistaId}
                            onChange={(cotistaId) => {
                              const cotista = destinos.find((item) => item.id === cotistaId);
                              atualizarLinha(indice, { cotistaId, nomeCotista: cotista?.nome || linha.nomeCotista });
                            }}
                            placeholder="Selecione o cotista ou a holding"
                            searchPlaceholder="Buscar cotista..."
                            emptyMessage="Nenhum cotista para esta aeronave."
                          />
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          value={linha.nomeCotista}
                          onChange={(event) => atualizarLinha(indice, { nomeCotista: event.target.value })}
                          placeholder="Nome no recibo"
                          className="campo min-w-44"
                          aria-label={`Nome do cotista no recibo ${indice + 1}`}
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={Number(linha.valor || 0).toFixed(2)}
                          onChange={(event) => atualizarLinha(indice, { valor: Number(event.target.value) || 0 })}
                          className="campo ml-auto w-28 text-right font-mono"
                          aria-label={`Valor rateado da operação ${indice + 1}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {linhasSemCotista > 0 && <Mensagem tipo="alerta">Há {linhasSemCotista} linha(s) sem cotista definido. Atribua todas as operações para continuar.</Mensagem>}

            <div className="rounded-sm border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/20 px-4 py-3">
                <div>
                  <p className="text-[11px] font-bold">Recibos que serão gerados</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">Um recibo de reembolso para cada cotista, com os voos atribuídos.</p>
                </div>
                <strong className="text-sm">{moeda(totalLinhas)}</strong>
              </div>
              <div className="divide-y divide-border">
                {consolidadoComPercentual.map((grupo) => (
                  <div key={grupo.cotista.id} className="flex items-center justify-between gap-4 px-4 py-3 text-[11px]">
                    <span className="font-semibold">{grupo.nome} <span className="font-normal text-muted-foreground">· {grupo.operacoes} voo(s){grupo.numero_voo_exibicao ? ` · ${grupo.numero_voo_exibicao}` : ""} · {grupo.percentual.toFixed(2)}%</span></span>
                    <span className="font-mono font-bold">{moeda(grupo.valor)} <span className="font-normal text-muted-foreground">/ {moeda(totalLinhas)}</span></span>
                  </div>
                ))}
                {!consolidado.length && <p className="px-4 py-3 text-[11px] text-muted-foreground">Atribua as operações para visualizar os recibos.</p>}
              </div>
            </div>

            {recibosGerados.length > 0 && (
              <Mensagem tipo="sucesso">
                {recibosGerados.map((recibo) => `${recibo.numero_recibo} · ${recibo.nome_pagador}`).join(" | ")}
              </Mensagem>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
              {progresso && <span className="mr-auto self-center text-[11px] text-muted-foreground">{progresso}</span>}
              <Button type="button" variant="outline" onClick={onCancel} disabled={gerando} className="h-9 text-[11px]">Cancelar</Button>
              <Button type="button" variant="outline" onClick={() => void salvarDemonstrativo()} disabled={gerando || !demonstrativo} className="h-9 gap-2 text-[11px]">
                <FileText size={14} /> Salvar demonstrativo
              </Button>
              <Button type="button" onClick={() => void gerarRecibos()} disabled={gerando || !categoriaId || !consolidado.length || linhasSemCotista > 0 || linhasComRateioInvalido > 0} className="h-9 gap-2 text-[11px]">
                {gerando ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />}
                {gerando ? "Gerando recibos..." : "Gerar recibos"}
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Dado({ label, valor }: { label: string; valor: string }) {
  return <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{valor}</p></div>;
}

function Mensagem({ tipo, children }: { tipo: "erro" | "sucesso" | "alerta"; children: React.ReactNode }) {
  const estilos = {
    erro: "border-red-400/30 bg-red-400/10 text-red-700 dark:text-red-200",
    sucesso: "border-emerald-400/30 bg-emerald-400/10 text-emerald-700 dark:text-emerald-200",
    alerta: "border-amber-400/30 bg-amber-400/10 text-amber-700 dark:text-amber-200",
  };
  const Icon = tipo === "sucesso" ? CheckCircle2 : AlertCircle;
  return <div role={tipo === "erro" ? "alert" : "status"} className={`flex items-start gap-2 rounded-sm border p-3 text-[11px] ${estilos[tipo]}`}><Icon size={15} className="mt-0.5 shrink-0" /> <span>{children}</span></div>;
}
