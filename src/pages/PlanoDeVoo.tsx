import { Aviso } from "@/components/plano/AvisoPlano";
import { CriarRotas, ConsultaAerodromo } from "@/components/plano/ConsultasPlano";
import "@/styles/plano-de-voo.css";
import { MorphingTabs, type MorphingTabsItem } from "@/components/motion/morphing-tabs";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useState } from "react";
import { CloudSun, FilePlus2, FolderOpen, MapPin, Save, Plane, ClipboardList, FileText } from "lucide-react";

import { codigoAerodromoValido } from "@/lib/plano-voo";
import { TrechosDoVoo } from "@/components/plano/TrechosDoVoo";
import { BuscaVoo } from "@/components/plano/BuscaVoo";
import { PlanoIcao } from "@/components/plano/PlanoIcao";
import { ResumoVoo } from "@/components/plano/ResumoVoo";
import { Secao, TituloPlano } from "@/components/plano/Secao";
import { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import PlanosVooSalvos from "@/components/plano/PlanosVooSalvos";
import ConsultaMeteorologia from "@/components/plano/ConsultaMeteorologia";
import { buscarPlanosVoo, salvarPlanoVoo, type PlanoVooSalvo } from "@/lib/colaborador-api";

type AbaPlano = "completo" | "aerodromo" | "meteorologia" | "salvos";
type AbaCompleto = "formulario" | "rotas";

const MENU_PLANO: { id: AbaPlano; label: string; icon: typeof FilePlus2 }[] = [
  { id: "completo", label: "Planejamento", icon: FilePlus2 },
  { id: "aerodromo", label: "Aeródromos", icon: MapPin },
  { id: "meteorologia", label: "Meteorologia", icon: CloudSun },
  { id: "salvos", label: "Planos salvos", icon: FolderOpen },
];

export default function PlanoDeVoo({ agendamentoInicialId }: { agendamentoInicialId?: string } = {}) {
  const plano = usePlanoVoo();
  const { buscarVoo, pronto } = plano;
  // Aguarda a sessão e a restauração do rascunho antes de buscar o voo solicitado.
  useEffect(() => {
    if (pronto && agendamentoInicialId) void buscarVoo(agendamentoInicialId, true);
  }, [pronto, agendamentoInicialId, buscarVoo]);
  const [aba, setAba] = useState<AbaPlano>("completo");
  const [abaCompleto, setAbaCompleto] = useState<AbaCompleto>("formulario");
  const [planosSalvos, setPlanosSalvos] = useState<PlanoVooSalvo[]>([]);
  const [carregandoPlanos, setCarregandoPlanos] = useState(false);
  const [erroPlanos, setErroPlanos] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const carregarPlanosSalvos = useCallback(async () => {
    setCarregandoPlanos(true);
    setErroPlanos(null);
    try {
      setPlanosSalvos(await buscarPlanosVoo());
    } catch (error) {
      setErroPlanos(userFacingMessage(error, "Não foi possível carregar os planos salvos."));
    } finally {
      setCarregandoPlanos(false);
    }
  }, []);

  useEffect(() => {
    if (aba === "salvos") void carregarPlanosSalvos();
  }, [aba, carregarPlanosSalvos]);

  const icaos = plano.icaosDoVoo;

  const iniciarNovo = () => {
    plano.resetar();
    setAba("completo");
    setAbaCompleto("formulario");
    setSalvo(false);
    setMensagem(null);
  };

  const salvar = async () => {
    setSalvo(false);
    const adep = plano.formulario.adep.trim().toUpperCase();
    const ades = plano.formulario.ades.trim().toUpperCase();
    if (!codigoAerodromoValido(adep) || !codigoAerodromoValido(ades)) {
      setMensagem("Informe ADEP e ADES com códigos de aeródromo com quatro letras ou números antes de salvar.");
      return;
    }
    if (adep === ades) {
      setMensagem("ADEP e ADES precisam ser aeródromos diferentes.");
      return;
    }

    setSalvando(true);
    setMensagem(null);
    try {
      await salvarPlanoVoo({
        numero_voo: plano.formulario.identificacao || null,
        adep,
        ades,
        data_voo: plano.formulario.dataVoo || null,
        eobt: plano.formulario.eobt || null,
        form: plano.formulario,
        contexto: plano.contexto,
        pernas: plano.pernas,
        pernaSelecionadaId: plano.pernaSelecionadaId,
        formulariosPorPerna: plano.formulariosPorPerna,
        coordenadas: plano.coordenadas,
        minutosReserva: plano.minutosReserva,
        minutosTaxi: plano.minutosTaxi,
        ventoKt: plano.ventoKt,
        combustivelABordo: plano.combustivelABordo,
        consultaAerodromo: plano.consultaAerodromo,
        aerodromoAtivo: plano.aerodromoAtivo,
        segmentos: plano.segmentos,
        rota: plano.rotaAisweb,
        combustivel: plano.combustivel,
        distancia_total_nm: plano.distanciaTotalNM,
        minutos_voo: plano.minutosVoo,
        salvo_em: new Date().toISOString(),
      });
      setSalvo(true);
      setMensagem("Plano de voo salvo com sucesso.");
    } catch (error) {
      setMensagem(userFacingMessage(error, "Não foi possível salvar o plano de voo."));
    } finally {
      setSalvando(false);
    }
  };

  const abasPlanejamento: MorphingTabsItem[] = [
    {
      id: "formulario",
      label: "Formulário ICAO",
      content: (
        <>
          <div className="mb-3">
            <BuscaVoo
              carregando={plano.carregando || plano.carregandoSugestoes}
              selecionado={plano.contexto?.solicitacao.id}
              aoRecarregar={plano.recarregarVoos}
              erro={plano.erro}
              resumo={plano.contexto ? `${plano.formulario.adep} → ${plano.formulario.ades}` : null}
              sugestoes={plano.sugestoes}
              aoBuscar={(numero) => {
                setSalvo(false);
                setMensagem(null);
                void plano.buscarVoo(numero);
              }}
            />
          </div>
          <div className="plano-colunas">
            <div className="plano-contexto">
              <TrechosDoVoo
                pernas={plano.pernas}
                selecionada={plano.pernaSelecionadaId}
                aoSelecionar={(id) => {
                  plano.selecionarPerna(id);
                  setSalvo(false);
                  setMensagem(null);
                }}
              />
              {plano.contexto && (
                <Secao
                  titulo="Resumo do voo consultado" icone={ClipboardList}
                  descricao="Dados do agendamento usados para auxiliar o preenchimento"
                >
                  <ResumoVoo
                    contexto={plano.contexto}
                    perna={plano.pernaSelecionada}
                    formulario={plano.formulario}
                  />
                </Secao>
              )}
            </div>
            <div className="plano-editor">
              <Secao
                titulo="Formulário de plano de voo ICAO" icone={FileText}
                descricao="Itens 7 a 19 · revise e confirme os dados antes de encaminhar ao órgão AIS"
              >
                {plano.erroCadastroIcao && (
                  <Aviso erro>
                    Não foi possível consultar os dados ICAO da aeronave. Recarregue o voo ou preencha o formulário.
                  </Aviso>
                )}
                <PlanoIcao
                  formulario={plano.formulario}
                  atualizar={plano.atualizar}
                  avisoCruzeiro={plano.rotaAisweb?.warning}
                  observacoesRota={plano.rotaAisweb?.routes[0]?.remarks}
                  consultandoRota={plano.consultandoRota}
                  oferecerRotaDireta={plano.rotaAisweb?.rota_direta}
                />
              </Secao>
              {mensagem && (
                <Aviso erro={!salvo} sucesso={salvo}>
                  {mensagem}
                </Aviso>
              )}
              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => void salvar()}
                  disabled={salvando}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Save size={15} />{" "}
                  {salvando ? "Salvando..." : salvo ? "Plano salvo" : "Salvar plano de voo"}
                </button>
              </div>
            </div>
          </div>
        </>
      ),
    },
    {
      id: "rotas",
      label: "Rotas e mapa",
      content: <CriarRotas plano={plano} icaos={icaos} />,
    },
  ];

  const abasPlano: MorphingTabsItem[] = MENU_PLANO.map(({ id, label, icon: Icon }) => {
    let content: MorphingTabsItem["content"];
    if (id === "completo") {
      content = (
        <div className="plano-moldura">
          <MorphingTabs
            className="plano-tabs-inline"
            ariaLabel="Planejamento"
            value={abaCompleto}
            onValueChange={(valor) => {
              if (valor === "formulario" || valor === "rotas") setAbaCompleto(valor);
            }}
            items={abasPlanejamento}
            labels={{ label: "Planejamento" }}
            classNames={{
              root: "bg-transparent text-[var(--app-text)] rounded-none",
              activeTab: "plano-tabs-superficie-secundaria",
              tab: "plano-tabs-botao plano-tabs-botao-secundaria",
              content: "plano-tabs-conteudo plano-tabs-conteudo-secundaria",
            }}
          />
        </div>
      );
    } else if (id === "aerodromo") {
      content = <div className="plano-moldura"><ConsultaAerodromo plano={plano} icaos={icaos} /></div>;
    } else if (id === "meteorologia") {
      content = <div className="plano-moldura"><ConsultaMeteorologia /></div>;
    } else {
      content = (
        <div className="plano-moldura">
          <PlanosVooSalvos
            planos={planosSalvos}
            carregando={carregandoPlanos}
            erro={erroPlanos}
            aoAbrir={(salvo) => {
              plano.abrirSalvo(salvo.payload);
              setAba("completo");
              setAbaCompleto("formulario");
              setSalvo(false);
              setMensagem(null);
            }}
            onRecarregar={() => void carregarPlanosSalvos()}
          />
        </div>
      );
    }

    return {
      id,
      label,
      icon: <Icon size={16} />,
      content,
    };
  });

  if (!plano.pronto) return <p role="status" className="p-4 text-sm text-muted-foreground">Carregando plano de voo…</p>;

  return (
    <div className="plano-pagina">
      <header className="plano-cabecalho">
        <div className="plano-aba-titulo plano-faixa-cabecalho"><TituloPlano nivel="h1" titulo="Plano de voo" descricao="Planejamento, rotas e consultas aeronáuticas" icone={Plane} /></div>
        <button type="button" onClick={iniciarNovo} className="plano-novo">
          <FilePlus2 size={17} aria-hidden /> Novo plano
        </button>
      </header>
      <MorphingTabs
        className="plano-tabs-main"
        ariaLabel="Menu do plano de voo"
        value={aba}
        onValueChange={(valor) => {
          const item = MENU_PLANO.find(({ id }) => id === valor);
          if (item) setAba(item.id);
        }}
        items={abasPlano}
        labels={{ label: "Menu do plano de voo" }}
        classNames={{
          root: "bg-transparent text-[var(--app-text)] rounded-none",
          activeTab: "plano-tabs-superficie",
          tab: "plano-tabs-botao",
          content: "plano-tabs-conteudo",
        }}
      />
    </div>
  );
}
