
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  buscarAerodromos,
  buscarRotaer,
  calcularPlanoVoo,
} from "@/lib/flightplan-api";

import { supabase } from "@/lib/supabase";

import {
  codigoAerodromoValido,
  formularioDaPerna,
  ordenarPernas,
  pernaInicial,
  pernaPodePlanejar,
  guardarRascunho,
  lerRascunho,
  localizarAgendamento,
  pernaDoAgendamento,
  vinculosDoAgendamento,
  horarioFpl,
  preencherCadastroIcao,
  pessoasNoPlano,
  identificacaoFpl,
  aplicarSugestaoCruzeiro,
  type RascunhoPlano,
} from "@/lib/plano-voo";

import {
  buscarAeronaveShare,
  buscarPainelAgendamento,
  buscarPernasPlanoVoo,
} from "@/lib/colaborador-api";

import {
  calcularCombustivel,
  distanciaKm,
  distanciaNM,
  interpretarCoordenadas,
  proaVerdadeira,
  tempoMinutos,
} from "@/lib/navegacao";

import { horaMinutoParaMinutos } from "@/lib/format";

import type {
  ContextoVoo,
  DadosIcaoAeronave,
  FormularioIcao,
  PontoRota,
  PernaPlanoVoo,
  RespostaRotas,
  Segmento,
  SugestaoVoo,
} from "@/lib/tipos";

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function dataLocal(): string {
  const agora = new Date();

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function formularioInicial(): FormularioIcao {
  return {
    identificacao: "",
    regraVoo: "I",
    tipoVoo: "N",
    numeroAeronaves: "1",
    tipoAeronave: "",
    esteira: "",
    equipamento: "",
    adep: "",
    dataVoo: dataLocal(),
    eobt: "",
    velocidade: "",
    nivel: "",
    rota: "",
    ades: "",
    eet: "",
    alternado1: "",
    alternado2: "",
    outrasInformacoes: "",
    autonomia: "",
    pessoasABordo: "",
    radioEmergencia: "",
    sobrevivencia: "",
    coletes: "",
    botes: "",
    corAeronave: "",
    observacoes: "",
    piloto: "",
  };
}

const FORMULARIO_INICIAL = formularioInicial();

type Coordenada = {
  lat: number;
  lon: number;
  nome: string;
};

type CoordenadasMapa = Record<string, Coordenada>;

/* =========================================================
   HOOK PRINCIPAL
   ========================================================= */

export function usePlanoVoo() {
  /* -------------------------------------------------------
     ESTADOS PRINCIPAIS
     ------------------------------------------------------- */

  const [contexto, setContexto] = useState<ContextoVoo | null>(null);

  const [sugestoes, setSugestoes] = useState<SugestaoVoo[]>([]);

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [formulario, setFormulario] = useState<FormularioIcao>(
    FORMULARIO_INICIAL,
  );

  /* -------------------------------------------------------
     COORDENADAS E MAPA
     ------------------------------------------------------- */

  const [coordenadas, setCoordenadas] = useState<CoordenadasMapa>({});

  const [carregandoCoordenadas, setCarregandoCoordenadas] =
    useState(false);

  const [erroCoordenadas, setErroCoordenadas] = useState(false);

  const [revisaoCoordenadas, setRevisaoCoordenadas] = useState(0);

  /* -------------------------------------------------------
     ROTAS AISWEB
     ------------------------------------------------------- */

  const [rotaAisweb, setRotaAisweb] =
    useState<RespostaRotas | null>(null);

  const [consultandoRota, setConsultandoRota] = useState(false);

  const [revisaoRota, setRevisaoRota] = useState(0);

  /* -------------------------------------------------------
     AERONAVE E COMBUSTÍVEL
     ------------------------------------------------------- */

  const [erroCadastroIcao, setErroCadastroIcao] = useState(false);

  const [minutosReserva, setMinutosReserva] = useState(45);
  const [minutosTaxi, setMinutosTaxi] = useState(10);

  const [ventoKt, setVentoKt] = useState(0);

  const [combustivelABordo, setCombustivelABordo] =
    useState<string>("");

  /* -------------------------------------------------------
     MÚLTIPLAS PERNAS
     ------------------------------------------------------- */

  const [pernas, setPernas] = useState<PernaPlanoVoo[]>([]);

  const [pernaSelecionadaId, setPernaSelecionadaId] = useState("");

  const [formulariosPorPerna, setFormulariosPorPerna] = useState<
    Record<string, FormularioIcao>
  >({});

  /* -------------------------------------------------------
     AERÓDROMOS
     ------------------------------------------------------- */

  const [consultaAerodromo, setConsultaAerodromo] = useState("");

  const [aerodromoAtivo, setAerodromoAtivo] = useState("");

  /* -------------------------------------------------------
     AUTENTICAÇÃO E INICIALIZAÇÃO
     ------------------------------------------------------- */

  const [usuario, setUsuario] = useState<string | null>(null);

  const [pronto, setPronto] = useState(false);

  const [carregandoSugestoes, setCarregandoSugestoes] =
    useState(true);

  /* -------------------------------------------------------
     CONTROLE DE ATUALIZAÇÕES
     ------------------------------------------------------- */

  const [revisaoVoos, setRevisaoVoos] = useState(0);

  const [revisaoPlano, setRevisaoPlano] = useState(0);

  const consulta = useRef(0);

  const painelRef = useRef<
    Awaited<ReturnType<typeof buscarPainelAgendamento>> | null
  >(null);

  const coordenadasRef = useRef<CoordenadasMapa>(coordenadas);

  coordenadasRef.current = coordenadas;

  const idAeronave = contexto?.aeronave?.id;

  /* =======================================================
     RESTAURAÇÃO DO FORMULÁRIO
     ======================================================= */

  const restaurar = useCallback(
    (dados: Partial<RascunhoPlano> | null) => {
      consulta.current += 1;

      setRevisaoPlano((r) => r + 1);

      setFormulario({
        ...formularioInicial(),
        ...dados?.formulario,
      });

      const contextoSalvo = dados?.contexto;

      const agendamento = painelRef.current?.agendamentos.find(
        (item) => item.id === contextoSalvo?.solicitacao.id,
      );

      setContexto(
        contextoSalvo
          ? {
              ...contextoSalvo,
              ...(agendamento
                ? vinculosDoAgendamento(agendamento)
                : {}),
            }
          : null,
      );

      setCoordenadas(dados?.coordenadas ?? {});

      setCarregandoCoordenadas(false);
      setErroCoordenadas(false);

      setRotaAisweb(dados?.rotaAisweb ?? null);

      setPernas(ordenarPernas(dados?.pernas ?? []));

      setPernaSelecionadaId(dados?.pernaSelecionadaId ?? "");

      setFormulariosPorPerna(dados?.formulariosPorPerna ?? {});

      setMinutosReserva(dados?.minutosReserva ?? 45);

      setMinutosTaxi(dados?.minutosTaxi ?? 10);

      setVentoKt(dados?.ventoKt ?? 0);

      setCombustivelABordo(dados?.combustivelABordo ?? "");

      setConsultaAerodromo(dados?.consultaAerodromo ?? "");

      setAerodromoAtivo(dados?.aerodromoAtivo ?? "");

      setErro(null);
      setCarregando(false);
      setConsultandoRota(false);
    },
    [],
  );

  /* =======================================================
     AUTENTICAÇÃO
     ======================================================= */

  useEffect(() => {
    let ativo = true;
    let eventoRecebido = false;

    let usuarioCarregado: string | null | undefined;

    const carregarUsuario = (id: string | null) => {
      if (!ativo || usuarioCarregado === id) return;

      if (usuarioCarregado !== undefined) {
        consulta.current += 1;

        painelRef.current = null;

        setSugestoes([]);
        setRevisaoVoos((r) => r + 1);
      }

      usuarioCarregado = id;

      let dados: Partial<RascunhoPlano> | null = null;

      try {
        if (id) {
          dados = lerRascunho(window.localStorage, id);
        }
      } catch {
        // Armazenamento local indisponível.
      }

      restaurar(dados);

      setUsuario(id);
      setPronto(true);
    };

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!eventoRecebido) {
          carregarUsuario(data.session?.user.id ?? null);
        }
      })
      .catch(() => {
        if (!eventoRecebido) {
          carregarUsuario(null);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (evento === "TOKEN_REFRESHED" || evento === "USER_UPDATED") {
        return;
      }

      eventoRecebido = true;

      carregarUsuario(sessao?.user.id ?? null);
    });

    return () => {
      ativo = false;

      consulta.current += 1;

      subscription.unsubscribe();
    };
  }, [restaurar]);

  /* =======================================================
     SALVAMENTO AUTOMÁTICO DO RASCUNHO
     ======================================================= */

  useEffect(() => {
    if (!pronto || !usuario) return;

    try {
      guardarRascunho(window.localStorage, usuario, {
        pernas,
        pernaSelecionadaId,
        formulariosPorPerna,
        formulario,
        contexto,
        coordenadas,
        rotaAisweb,
        minutosReserva,
        minutosTaxi,
        ventoKt,
        combustivelABordo,
        consultaAerodromo,
        aerodromoAtivo,
      });
    } catch {
      // O formulário continua disponível sem armazenamento local.
    }
  }, [
    pronto,
    usuario,
    pernas,
    pernaSelecionadaId,
    formulariosPorPerna,
    formulario,
    contexto,
    coordenadas,
    rotaAisweb,
    minutosReserva,
    minutosTaxi,
    ventoKt,
    combustivelABordo,
    consultaAerodromo,
    aerodromoAtivo,
  ]);

  /* =======================================================
     ATUALIZAÇÃO DOS CAMPOS
     ======================================================= */

  const atualizar = useCallback(
    <C extends keyof FormularioIcao>(
      campo: C,
      valor: FormularioIcao[C],
    ) => {
      const mudaRota =
        campo === "adep" ||
        campo === "ades" ||
        campo === "regraVoo" ||
        campo === "rota";

      if (mudaRota) {
        consulta.current += 1;

        setConsultandoRota(false);
        setRotaAisweb(null);
      }

      setFormulario((atual) => ({
        ...atual,
        ...(mudaRota && atual[campo] !== valor
          ? {
              rota: "",
              nivel: "",
            }
          : {}),
        [campo]: valor,
      }));
    },
    [],
  );

  /* =======================================================
     RESETAR FORMULÁRIO
     ======================================================= */

  const resetar = useCallback(() => {
    restaurar(null);
  }, [restaurar]);

  /* =======================================================
     ABRIR PLANO SALVO
     ======================================================= */

  const abrirSalvo = useCallback(
    (payload: Record<string, unknown>) => {
      const dadosFormulario =
        payload.form && typeof payload.form === "object"
          ? (payload.form as Partial<FormularioIcao>)
          : {};

      restaurar({
        ...payload,

        formulario: {
          ...formularioInicial(),

          identificacao:
            String(payload.numero_voo ?? ""),

          adep: String(payload.adep ?? ""),

          ades: String(payload.ades ?? ""),

          dataVoo: String(payload.data_voo ?? dataLocal()),

          eobt: String(payload.eobt ?? ""),

          ...dadosFormulario,
        },

        rotaAisweb:
          (payload.rota as RespostaRotas | null) ?? null,
      } as Partial<RascunhoPlano>);
    },
    [restaurar],
  );

  /* =======================================================
     CARREGAR LISTA DE VOOS
     ======================================================= */

  useEffect(() => {
    let ativo = true;

    setCarregandoSugestoes(true);

    void buscarPainelAgendamento(
      "2000-01-01",
      "2099-12-31",
    )
      .then((painel) => {
        if (!ativo) return;

        painelRef.current = painel;

        setContexto((atual) => {
          const agendamento = painel.agendamentos.find(
            (item) => item.id === atual?.solicitacao.id,
          );

          return atual && agendamento
            ? {
                ...atual,
                ...vinculosDoAgendamento(agendamento),
              }
            : atual;
        });

        setSugestoes(
          painel.agendamentos
            .filter((item) => item.numero_voo)
            .sort((a, b) =>
              a.numero_voo!.localeCompare(
                b.numero_voo!,
                "pt-BR",
                {
                  numeric: true,
                  sensitivity: "base",
                },
              ),
            )
            .map((item) => ({
              id: item.id,
              cliente:
                item.cliente_razao_social || item.socio_nome,
              numero_voo: item.numero_voo!,
              origem: item.origem,
              destino: item.destino,
              data_agendada: item.data_agendada,
              status: item.status,
              matricula_registro: item.matricula_registro,
              modelo: item.modelo,
            })),
        );

        setErro((atual) =>
          atual?.includes("lista de voos") ? null : atual,
        );
      })
      .catch(() => {
        if (!ativo) return;

        setSugestoes([]);

        setErro(
          "Não foi possível carregar a lista de voos. Tente novamente.",
        );
      })
      .finally(() => {
        if (ativo) {
          setCarregandoSugestoes(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [revisaoVoos]);

  /* =======================================================
     BUSCAR VOO
     ======================================================= */

  const buscarVoo = useCallback(
    async (
      numeroVoo: string,
      abrirAgendamentoExato = false,
    ) => {
      const sequencia = ++consulta.current;

      setCarregando(true);
      setErro(null);

      if (abrirAgendamentoExato) {
        setContexto(null);
        setPernas([]);
        setPernaSelecionadaId("");
        setFormulariosPorPerna({});

        setFormulario(formularioInicial());

        setRotaAisweb(null);

        setCoordenadas({});

        setCombustivelABordo("");
        setVentoKt(0);

        setMinutosReserva(45);
        setMinutosTaxi(10);
      }

      try {
        const painel =
          (abrirAgendamentoExato ? null : painelRef.current) ??
          (await buscarPainelAgendamento(
            "2000-01-01",
            "2099-12-31",
          ).catch(() => {
            throw new Error(
              "Não foi possível consultar os voos. Tente novamente.",
            );
          }));

        if (sequencia !== consulta.current) return;

        const solicitacao = localizarAgendamento(
          painel.agendamentos,
          numeroVoo,
        );

        let avisoPernas: string | null = null;

        const dadosPernas = await buscarPernasPlanoVoo(
          solicitacao.id,
        ).catch(() => {
          if (!abrirAgendamentoExato) {
            throw new Error(
              "Não foi possível carregar os trechos deste voo. Tente buscar novamente.",
            );
          }

          avisoPernas =
            "Dados do agendamento carregados; não foi possível consultar as pernas registradas. Confira os trechos antes de salvar.";

          return { pernas: [] };
        });

        if (sequencia !== consulta.current) return;

        const pernasDoVoo = ordenarPernas(dadosPernas.pernas);

        const selecionada = abrirAgendamentoExato
          ? pernaDoAgendamento(pernasDoVoo, solicitacao)
          : pernaInicial(pernasDoVoo);

        if (
          pernasDoVoo.length &&
          !selecionada &&
          !abrirAgendamentoExato
        ) {
          throw new Error(
            "Os trechos deste voo estão cancelados ou com origem e destino incompletos. Revise as pernas cadastradas.",
          );
        }

        const aeronave =
          painel.aeronaves.find(
            (item) => item.id === solicitacao.aeronave_id,
          ) ?? null;

        const piloto =
          painel.tripulacao.find(
            (item) => item.id === solicitacao.piloto_id,
          ) ?? null;

        const copiloto =
          painel.tripulacao.find(
            (item) => item.id === solicitacao.copiloto_id,
          ) ?? null;

        const novoContexto: ContextoVoo = {
          solicitacao: {
            id: solicitacao.id,
            numero_voo: solicitacao.numero_voo,
            origem: solicitacao.origem,
            destino: solicitacao.destino,
            data_agendada: solicitacao.data_agendada,
            horario_previsto_agendamento:
              solicitacao.horario_previsto_agendamento,
            dias_duracao: solicitacao.dias_duracao,
            numero_passageiros: solicitacao.numero_passageiros,
            status: solicitacao.status,
            observacoes: solicitacao.observacoes ?? null,
            regras_voo: solicitacao.regras_voo ?? null,
            tipo_voo: solicitacao.tipo_voo ?? null,
            nivel_voo: solicitacao.nivel_voo ?? null,
            rota_icao: solicitacao.rota_icao ?? null,
          },

          aeronave: aeronave
            ? {
                id: aeronave.id,
                matricula_registro: aeronave.matricula_registro,
                fabricante: aeronave.fabricante,
                modelo: aeronave.modelo,
                tipo_aeronave: aeronave.tipo_aeronave,
                consumo_combustivel:
                  Number(aeronave.consumo_combustivel) || null,
                velocidade_cruzeiro:
                  aeronave.velocidade_cruzeiro ?? null,
                performance_velocidade_cruzeiro_kt:
                  aeronave.performance_velocidade_cruzeiro_kt,
                performance_categoria:
                  aeronave.performance_categoria,
                base: aeronave.base,
                ano: aeronave.ano,
              }
            : null,

          ...vinculosDoAgendamento(solicitacao),

          tripulacao: {
            piloto: piloto
              ? {
                  id: piloto.id,
                  canac: piloto.canac,
                  nome_completo: piloto.nome_completo,
                  tipo_licenca: piloto.tipo_licenca,
                }
              : null,

            copiloto: copiloto
              ? {
                  id: copiloto.id,
                  canac: copiloto.canac,
                  nome_completo: copiloto.nome_completo,
                  tipo_licenca: copiloto.tipo_licenca,
                }
              : null,
          },

          passageiros: solicitacao.numero_passageiros || 0,

          fonte: "agendamento",
        };

        const velocidade =
          aeronave?.performance_velocidade_cruzeiro_kt ??
          Number(aeronave?.velocidade_cruzeiro) ??
          null;

        const horario = horarioFpl(
          solicitacao.horario_previsto_agendamento,
          solicitacao.data_agendada?.slice(0, 10) ||
            dataLocal(),
        );

        const base: FormularioIcao = {
          ...formularioInicial(),

          identificacao: identificacaoFpl(aeronave?.matricula_registro),

          regraVoo: solicitacao.regras_voo ?? "I",

          tipoVoo: solicitacao.tipo_voo ?? "N",

          adep: solicitacao.origem.toUpperCase(),

          ades: solicitacao.destino.toUpperCase(),

          dataVoo: horario.data,

          eobt: horario.hora,

          nivel: String(solicitacao.nivel_voo ?? "").trim().toUpperCase(),

          rota: String(solicitacao.rota_icao ?? "").trim().toUpperCase(),

          velocidade: velocidade
            ? `N${String(Math.round(velocidade)).padStart(4, "0")}`
            : "",

          pessoasABordo: pessoasNoPlano(
            solicitacao.numero_passageiros,
            Number(Boolean(piloto)) +
              Number(Boolean(copiloto)),
          ),

          piloto: piloto?.nome_completo ?? "",

          outrasInformacoes: aeronave?.matricula_registro
            ? `REG/${aeronave.matricula_registro.replace("-", "")}`
            : "",
        };

        setContexto(novoContexto);

        setRotaAisweb(null);

        setConsultaAerodromo("");
        setAerodromoAtivo("");

        setRevisaoPlano((r) => r + 1);

        setPernas(pernasDoVoo);

        setPernaSelecionadaId(selecionada?.id ?? "");

        setFormulariosPorPerna({});

        setFormulario(
          selecionada
            ? formularioDaPerna(
                base,
                selecionada,
                (abrirAgendamentoExato ||
                  pernasDoVoo[0]?.id === selecionada.id) &&
                  selecionada.data.slice(0, 10) ===
                    solicitacao.data_agendada.slice(0, 10)
                  ? solicitacao.horario_previsto_agendamento
                  : null,
                Number(Boolean(piloto)) +
                  Number(Boolean(copiloto)),
              )
            : base,
        );

        if (avisoPernas) {
          setErro(avisoPernas);
        }
      } catch (e) {
        if (sequencia !== consulta.current) return;

        setErro(
          userFacingMessage(e, "Falha ao consultar o voo."),
        );
      } finally {
        if (sequencia === consulta.current) {
          setCarregando(false);
        }
      }
    },
    [],
  );

  /* =======================================================
     SELECIONAR PERNA
     ======================================================= */

  const selecionarPerna = useCallback(
    (id: string) => {
      const perna = pernas.find((p) => p.id === id);

      if (
        !perna ||
        !pernaPodePlanejar(perna) ||
        id === pernaSelecionadaId
      ) {
        return;
      }

      consulta.current += 1;

      setCarregando(false);
      setConsultandoRota(false);

      setFormulariosPorPerna((atual) => ({
        ...atual,

        ...(pernaSelecionadaId
          ? {
              [pernaSelecionadaId]: formulario,
            }
          : {}),
      }));

      setFormulario(
        formulariosPorPerna[id] ??
          formularioDaPerna(
            formulario,
            perna,
            pernas[0]?.id === id &&
              perna.data.slice(0, 10) ===
                contexto?.solicitacao.data_agendada.slice(0, 10)
              ? contexto?.solicitacao.horario_previsto_agendamento
              : null,
            Number(Boolean(contexto?.tripulacao.piloto)) +
              Number(Boolean(contexto?.tripulacao.copiloto)),
          ),
      );

      setPernaSelecionadaId(id);

      setRotaAisweb(null);

      setConsultaAerodromo("");

      setAerodromoAtivo(perna.origem.trim().toUpperCase());

      setErro(null);
    },
    [
      pernas,
      pernaSelecionadaId,
      formulario,
      formulariosPorPerna,
      contexto,
    ],
  );

  /* =======================================================
     AERÓDROMOS DE INTERESSE
     ======================================================= */

  const icaosDeInteresse = useMemo(
    () =>
      [
        formulario.adep,
        formulario.ades,
        formulario.alternado1,
        formulario.alternado2,
      ]
        .map((v) => v.trim().toUpperCase())
        .filter(codigoAerodromoValido),

    [
      formulario.adep,
      formulario.ades,
      formulario.alternado1,
      formulario.alternado2,
    ],
  );

  /* =======================================================
     BUSCAR COORDENADAS
     ======================================================= */

  useEffect(() => {
    let ativo = true;

    const atuais = coordenadasRef.current;

    const pendentes = icaosDeInteresse.filter(
      (icao) => !atuais[icao],
    );

    if (!pendentes.length) {
      setCarregandoCoordenadas(false);
      setErroCoordenadas(false);
      return;
    }

    setCarregandoCoordenadas(true);
    setErroCoordenadas(false);

    void (async () => {
      try {
        const { aerodromos } = await buscarAerodromos().catch(
          () => ({ aerodromos: [] }),
        );

        if (!ativo) return;

        const novas: CoordenadasMapa = {};

        await Promise.all(
          pendentes.map(async (icao) => {
            const achado = aerodromos.find(
              (a) => a.id.toUpperCase() === icao,
            );

            const coord = interpretarCoordenadas(
              achado?.coordenadas,
            );

            if (achado && coord) {
              novas[icao] = {
                ...coord,
                nome: achado.name,
              };

              return;
            }

            try {
              const { airport } = await buscarRotaer(icao);

              const lat = airport.coordinates?.lat;
              const lon = airport.coordinates?.lng;

              if (
                lat != null &&
                lon != null &&
                Number.isFinite(lat) &&
                Number.isFinite(lon) &&
                Math.abs(lat) <= 90 &&
                Math.abs(lon) <= 180
              ) {
                novas[icao] = {
                  lat,
                  lon,
                  nome: airport.name || icao,
                };
              }
            } catch {
              // Não inventar coordenadas.
            }
          }),
        );

        if (!ativo) return;

        if (Object.keys(novas).length) {
          setCoordenadas((prev) => ({
            ...prev,
            ...novas,
          }));
        }

        setErroCoordenadas(
          pendentes.some(
            (icao) =>
              !novas[icao] &&
              !coordenadasRef.current[icao],
          ),
        );
      } catch {
        if (ativo) {
          setErroCoordenadas(true);
        }
      } finally {
        if (ativo) {
          setCarregandoCoordenadas(false);
        }
      }
    })();

    return () => {
      ativo = false;
    };
  }, [
    icaosDeInteresse,
    revisaoPlano,
    revisaoCoordenadas,
  ]);

  /* =======================================================
     DADOS DA AERONAVE CADASTRADA
     ======================================================= */

  useEffect(() => {
    if (!idAeronave) {
      setErroCadastroIcao(false);
      return;
    }

    let ativo = true;

    setErroCadastroIcao(false);

    void buscarAeronaveShare(idAeronave)
      .then(({ aeronave }) => {
        if (!ativo) return;

        const dados: DadosIcaoAeronave = aeronave;

        setFormulario((atual) =>
          preencherCadastroIcao(atual, dados),
        );

        setFormulariosPorPerna((atuais) =>
          Object.fromEntries(
            Object.entries(atuais).map(([id, atual]) => [
              id,
              preencherCadastroIcao(atual, dados),
            ]),
          ),
        );
      })
      .catch(() => {
        if (ativo) {
          setErroCadastroIcao(true);
        }
      });

    return () => {
      ativo = false;
    };
  }, [
    idAeronave,
    contexto?.solicitacao.id,
    revisaoPlano,
    revisaoVoos,
  ]);

  /* =======================================================
     CONSULTAR ROTA AISWEB / DECEA
     ======================================================= */

  const {
    adep: origem,
    ades: destino,
    regraVoo,
    dataVoo,
  } = formulario;

  useEffect(() => {
    const adep = origem.trim().toUpperCase();
    const ades = destino.trim().toUpperCase();

    let ativo = true;

    setConsultandoRota(false);

    if (
      !codigoAerodromoValido(adep) ||
      !codigoAerodromoValido(ades) ||
      adep === ades
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      if (!ativo) return;

      setConsultandoRota(true);

      try {
        const dados = await calcularPlanoVoo({
          adep,
          ades,
          aircraftId: idAeronave,
          regraVoo,
          dataVoo,
          reserveMin: minutosReserva,
        });

        if (!ativo) return;

        const sugestao = dados.flightplan.sugestao_icao;

        // IFR só recebe rota/nivel de uma sugestão verificada; nunca herda o
        // DCT genérico do cálculo de distância quando não há caminho publicado.
        const usouRotaPublicada = Boolean(sugestao?.rota)
          && ["AISWEB/DECEA", "GeoAISWEB/DECEA"].includes(dados.flightplan.route_source);
        const rotaEfetiva = regraVoo === "V"
          ? (sugestao?.rota || dados.flightplan.route)
          : (usouRotaPublicada ? (sugestao?.rota ?? "") : "");

        setRotaAisweb({
          adep,
          ades,

          routes: rotaEfetiva
            ? [
                {
                  route: rotaEfetiva,
                  level: sugestao?.rota ? (sugestao.nivel ?? "") : "",
                  remarks:
                    sugestao?.observacoes ||
                    sugestao?.aviso || "Sugestão indisponível; confira AIP/cartas e preencha manualmente.",
                  source: dados.flightplan.route_source,
                  distance_nm: usouRotaPublicada ? sugestao?.distancia_nm : undefined,
                  route_points: usouRotaPublicada ? sugestao?.route_points : undefined,
                },
              ]
            : [],

          preferred_available: usouRotaPublicada,

          source: usouRotaPublicada ? "AISWEB/DECEA" : "fallback",

          rota_direta: regraVoo === "V" ? (sugestao?.rota_direta ?? !sugestao?.rota) : false,

          warning:
            sugestao?.aviso ??
            "Nenhum caminho IFR compatível foi confirmado. Não foi sugerido DCT nem nível; consulte AIP/cartas, NOTAM e valide com o piloto.",
        });

        setCoordenadas((atual) => ({
          ...atual,

          [adep]: {
            lat: dados.departure.lat,
            lon: dados.departure.lon,
            nome: dados.departure.name,
          },

          [ades]: {
            lat: dados.destination.lat,
            lon: dados.destination.lon,
            nome: dados.destination.name,
          },
          ...Object.fromEntries((sugestao?.route_points ?? []).map((ponto) => [
            ponto.ident,
            { lat: ponto.lat, lon: ponto.lon, nome: ponto.ident },
          ])),
        }));

        if (sugestao) {
          setFormulario((atual) => {
            if (
              atual.adep.trim().toUpperCase() !== adep ||
              atual.ades.trim().toUpperCase() !== ades ||
              atual.regraVoo !== regraVoo
            ) {
              return atual;
            }

            return { ...atual, ...aplicarSugestaoCruzeiro(atual.rota, atual.nivel, {
              rota: usouRotaPublicada ? sugestao.rota : "",
              nivel: usouRotaPublicada ? sugestao.nivel : "",
              rota_direta: regraVoo === "V" && sugestao.rota_direta === true,
            }) };
          });
        }
      } catch {
        if (!ativo) return;

        setRotaAisweb({
          adep,
          ades,
          routes: [],
          preferred_available: false,
          source: "fallback",

          warning:
            "Não foi possível consultar a rota. Confira os aeródromos ou tente novamente em Rotas e mapa.",
        });
      } finally {
        if (ativo) {
          setConsultandoRota(false);
        }
      }
    }, 300);

    return () => {
      ativo = false;
      window.clearTimeout(timer);
    };
  }, [
    origem,
    destino,
    regraVoo,
    dataVoo,
    idAeronave,
    pernaSelecionadaId,
    contexto?.solicitacao.id,
    minutosReserva,
    revisaoRota,
    revisaoPlano,
  ]);

  /* =======================================================
     RECONSULTAR ROTA
     ======================================================= */

  const consultarRotaAisweb = useCallback(() => {
    setRevisaoRota((atual) => atual + 1);
  }, []);

  /* =======================================================
     RECONSULTAR COORDENADAS
     ======================================================= */

  const tentarCoordenadas = useCallback(() => {
    setRevisaoCoordenadas((atual) => atual + 1);
  }, []);

  /* =======================================================
     PONTOS DO MAPA
     ======================================================= */

  const pontos: PontoRota[] = useMemo(() => {
    const lista: PontoRota[] = [];

    const adicionar = (
      icao: string,
      tipo: PontoRota["tipo"],
    ) => {
      const codigo = icao.trim().toUpperCase();

      const coord = coordenadas[codigo];

      if (coord) {
        lista.push({
          nome: codigo,
          lat: coord.lat,
          lon: coord.lon,
          tipo,
        });
      }
    };

    adicionar(formulario.adep, "adep");
    if (rotaAisweb?.source === "GeoAISWEB/DECEA") {
      for (const ponto of rotaAisweb.routes[0]?.route_points ?? []) {
        if (ponto.ident !== formulario.adep && ponto.ident !== formulario.ades) {
          adicionar(ponto.ident, "ponto");
        }
      }
    }
    adicionar(formulario.ades, "ades");

    if (formulario.alternado1) {
      adicionar(formulario.alternado1, "alternado");
    }

    if (formulario.alternado2) {
      adicionar(formulario.alternado2, "alternado");
    }

    return lista;
  }, [
    formulario.adep,
    formulario.ades,
    formulario.alternado1,
    formulario.alternado2,
    coordenadas,
    rotaAisweb,
  ]);

  /* =======================================================
     VELOCIDADE DE CRUZEIRO
     ======================================================= */

  const velocidadeKt = useMemo(() => {
    const numerico = Number(
      formulario.velocidade.replace(/[^\d]/g, ""),
    );

    if (numerico > 0) return numerico;

    const perf =
      contexto?.aeronave?.performance_velocidade_cruzeiro_kt;

    if (perf) return Number(perf);

    const cadastrada =
      contexto?.aeronave?.velocidade_cruzeiro;

    return cadastrada ? Number(cadastrada) : 0;
  }, [formulario.velocidade, contexto]);

  const velocidadeSolo = Math.max(
    velocidadeKt - ventoKt,
    1,
  );

  /* =======================================================
     SEGMENTOS E DISTÂNCIAS
     ======================================================= */

  const segmentos: Segmento[] = useMemo(() => {
    const principais = pontos.filter((p) => p.tipo !== "alternado");

    const lista: Segmento[] = [];

    principais.forEach((ponto, indice) => {
      const anterior = principais[indice - 1];

      if (!anterior) {
        lista.push({
          seq: 1,
          de: ponto.nome,
          para: ponto.nome,
          lat: ponto.lat,
          lon: ponto.lon,
          distanciaNM: 0,
          distanciaKm: 0,
          proaVerdadeira: 0,
          minutos: 0,
        });

        return;
      }

      const nm = distanciaNM(anterior, ponto);

      lista.push({
        seq: indice + 1,
        de: anterior.nome,
        para: ponto.nome,
        lat: ponto.lat,
        lon: ponto.lon,
        distanciaNM: nm,
        distanciaKm: distanciaKm(anterior, ponto),
        proaVerdadeira: proaVerdadeira(anterior, ponto),
        minutos: tempoMinutos(nm, velocidadeSolo),
      });
    });

    return lista;
  }, [pontos, velocidadeSolo]);

  /* =======================================================
     DISTÂNCIA TOTAL E TEMPO DE VOO
     ======================================================= */

  const distanciaTotalNM = useMemo(
    () =>
      segmentos.reduce(
        (soma, segmento) => soma + segmento.distanciaNM,
        0,
      ),
    [segmentos],
  );

  const minutosVoo = useMemo(
    () =>
      segmentos.reduce(
        (soma, segmento) =>
          soma + (segmento.minutos ?? 0),
        0,
      ),
    [segmentos],
  );

  /* =======================================================
     COMBUSTÍVEL
     ======================================================= */

  const consumoHora = Number(
    contexto?.aeronave?.consumo_combustivel ?? 0,
  );

  const combustivel = useMemo(
    () =>
      calcularCombustivel({
        minutosVoo,
        consumoPorHora: consumoHora,
        minutosReserva,
        minutosTaxi,

        combustivelABordo: combustivelABordo
          ? Number(combustivelABordo)
          : undefined,
      }),
    [
      minutosVoo,
      consumoHora,
      minutosReserva,
      minutosTaxi,
      combustivelABordo,
    ],
  );

  /* =======================================================
     EET — FORMATO HHMM
     ======================================================= */

  useEffect(() => {
    if (minutosVoo <= 0) return;

    const totalMinutos = Math.round(minutosVoo);

    const horas = Math.floor(totalMinutos / 60);

    const minutos = totalMinutos % 60;

    const eet =
      `${String(horas).padStart(2, "0")}` +
      `${String(minutos).padStart(2, "0")}`;

    setFormulario((atual) => {
      if (atual.eet === eet) return atual;

      return {
        ...atual,
        eet,
      };
    });
  }, [minutosVoo]);

  /* =======================================================
     LISTA COMPLETA DE ICAOS DO VOO
     ======================================================= */

  const icaosDoVoo = useMemo(
    () =>
      [
        ...new Set([
          ...icaosDeInteresse,

          ...pernas.flatMap((perna) => [
            perna.origem.trim().toUpperCase(),
            perna.destino.trim().toUpperCase(),
          ]),
        ]),
      ].filter(codigoAerodromoValido),
    [icaosDeInteresse, pernas],
  );

  /* =======================================================
     RESULTADO DO HOOK
     ======================================================= */

  return {
    pronto,

    // Pernas
    pernas,
    pernaSelecionadaId,
    selecionarPerna,
    formulariosPorPerna,

    pernaSelecionada: pernas.find(
      (perna) => perna.id === pernaSelecionadaId,
    ),

    // Aeródromos
    icaosDoVoo,
    consultaAerodromo,
    setConsultaAerodromo,
    aerodromoAtivo,
    setAerodromoAtivo,

    // Voos
    carregandoSugestoes,
    recarregarVoos: () =>
      setRevisaoVoos((r) => r + 1),

    sugestoes,
    contexto,

    // Formulário
    formulario,
    atualizar,
    resetar,
    abrirSalvo,

    // Busca
    carregando,
    erro,
    buscarVoo,

    // Coordenadas
    coordenadas,
    carregandoCoordenadas,
    erroCoordenadas,
    tentarCoordenadas,
    pontos,

    // Navegação
    segmentos,
    distanciaTotalNM,
    minutosVoo,
    velocidadeKt,
    velocidadeSolo,

    // Vento
    ventoKt,
    setVentoKt,

    // Reserva
    minutosReserva,
    setMinutosReserva,

    // Táxi
    minutosTaxi,
    setMinutosTaxi,

    // Combustível
    combustivelABordo,
    setCombustivelABordo,
    combustivel,
    consumoHora,

    // AISWEB / DECEA
    rotaAisweb,
    consultandoRota,
    consultarRotaAisweb,

    // Cadastro da aeronave
    erroCadastroIcao:
      Boolean(idAeronave) && erroCadastroIcao,

    // Conversão de horários
    horaMinutoParaMinutos,
  };
}
