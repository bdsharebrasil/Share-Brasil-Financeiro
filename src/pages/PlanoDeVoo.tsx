import { Aviso } from "@/components/plano/AvisoPlano";
import { CriarRotas, ConsultaAerodromo } from "@/components/plano/ConsultasPlano";
import "@/styles/plano-de-voo.css";
import { MorphingTabs, type MorphingTabsItem } from "@/components/motion/morphing-tabs";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CloudSun, FilePlus2, FolderOpen, MapPin, Save, Plane, ClipboardList, FileText, Send, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { codigoAerodromoValido } from "@/lib/plano-voo";
import { TrechosDoVoo } from "@/components/plano/TrechosDoVoo";
import { BuscaVoo } from "@/components/plano/BuscaVoo";
import { PlanoIcao } from "@/components/plano/PlanoIcao";
import { ResumoVoo } from "@/components/plano/ResumoVoo";
import { Secao, TituloPlano } from "@/components/plano/Secao";
import { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import { usePln } from "@/hooks/usePln";
import PlanosVooSalvos from "@/components/plano/PlanosVooSalvos";
import ConsultaMeteorologia from "@/components/plano/ConsultaMeteorologia";
import { buscarPlanosVoo, salvarPlanoVoo, registrarProtocoloPlnPlano, type PlanoVooSalvo } from "@/lib/colaborador-api";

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
  const pln = usePln();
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
  const [planoSalvoId, setPlanoSalvoId] = useState<string | null>(null);
  const [awareDcerta, setAwareDcerta] = useState(false);
  const [modalConformidade, setModalConformidade] = useState(false);
  const [confirmarCiencia, setConfirmarCiencia] = useState(false);
  const [modalEnvio, setModalEnvio] = useState(false);
  const [revisadoPeloPiloto, setRevisadoPeloPiloto] = useState(false);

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
    setPlanoSalvoId(null);
    setAwareDcerta(false);
    setRevisadoPeloPiloto(false);
  };

  const payloadPlanoAtual = () => ({
    numero_voo: plano.formulario.identificacao || null,
    adep: plano.formulario.adep.trim().toUpperCase(),
    ades: plano.formulario.ades.trim().toUpperCase(),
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
      const saved = await salvarPlanoVoo({ ...payloadPlanoAtual(), ...(pln.resultado ? { pln_message_id: pln.resultado.messageId } : {}) });
      setPlanoSalvoId(saved.id);
      setSalvo(true);
      setMensagem("Plano de voo salvo com sucesso.");
    } catch (error) {
      setMensagem(userFacingMessage(error, "Não foi possível salvar o plano de voo."));
    } finally {
      setSalvando(false);
    }
  };

  const validarPln = async () => {
    setAwareDcerta(false);
    setConfirmarCiencia(false);
    const resposta = await pln.validar(plano.formulario, false);
    if (resposta?.showComplianceModal) setModalConformidade(true);
  };

  const confirmarConformidade = async (ciente: boolean) => {
    setModalConformidade(false);
    setAwareDcerta(ciente);
    setConfirmarCiencia(false);
    if (ciente) await pln.validar(plano.formulario, true);
  };

  const confirmarEnvioPln = async () => {
    if (!revisadoPeloPiloto || !pln.validacaoVigente(plano.formulario, awareDcerta)) return;
    const enviado = await pln.enviar(plano.formulario, awareDcerta);
    if (!enviado) return;
    setModalEnvio(false);
    setRevisadoPeloPiloto(false);
    try {
      if (planoSalvoId) {
        await registrarProtocoloPlnPlano(planoSalvoId, enviado.messageId, payloadPlanoAtual());
      } else {
        const salvoAgora = await salvarPlanoVoo({ ...payloadPlanoAtual(), pln_message_id: enviado.messageId });
        setPlanoSalvoId(salvoAgora.id);
      }
      setSalvo(true);
      setMensagem(`Plano enviado ao PLN. Protocolo: ${enviado.messageId}`);
    } catch {
      setMensagem(`Envio confirmado pelo PLN (protocolo ${enviado.messageId}), mas não foi possível atualizar o plano salvo. Salve o plano novamente para registrar o protocolo.`);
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
              <section aria-labelledby="pln-title" className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={19} className="mt-0.5 text-primary" />
                  <div className="min-w-0 flex-1">
                    <h3 id="pln-title" className="text-sm font-bold text-foreground">Validação e envio ao PLN/SIGMA</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {pln.carregandoCredenciais ? "Consultando configuração segura do Worker…" : pln.credenciais?.cadastrado
                        ? `SIGMA configurado no Worker${pln.credenciais.usuarioMascarado ? ` (${pln.credenciais.usuarioMascarado})` : ""}. A senha não é exposta nesta tela.`
                        : "As credenciais SIGMA globais ainda não estão configuradas como secrets no Worker."}
                    </p>
                    {pln.credenciais?.cadastrado && !pln.credenciais.envioHabilitado && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300"><AlertTriangle size={13} />Modo seguro: envio real desabilitado no Worker.</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void validarPln()} disabled={pln.validando || pln.carregandoCredenciais || !pln.credenciais?.cadastrado} className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary/40 px-4 text-xs font-bold text-primary disabled:opacity-50">
                    <ShieldCheck size={15} />{pln.validando ? "Validando…" : "Validar no PLN"}
                  </button>
                  <button type="button" onClick={() => { setRevisadoPeloPiloto(false); setModalEnvio(true); }} disabled={modalConformidade || pln.enviando || !pln.credenciais?.envioHabilitado || !pln.validacaoVigente(plano.formulario, awareDcerta)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-destructive px-4 text-xs font-bold text-destructive-foreground disabled:opacity-50">
                    <Send size={15} />{pln.enviando ? "Enviando…" : "Enviar ao PLN"}
                  </button>
                </div>
                {pln.erro && <Aviso erro>{pln.erro}</Aviso>}
                {pln.validacao && (
                  <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-xs">
                    <p className="font-bold">Resultado da validação: {pln.validacao.status}</p>
                    {pln.validacao.erros?.map((item, i) => <p key={`${item.campo}-${i}`} className="text-destructive">{item.campo}: {item.mensagem}</p>)}
                    {pln.validacao.warnings?.map((item, i) => <p key={i} className="text-amber-700 dark:text-amber-300">Aviso: {typeof item === "string" ? item : item.message || JSON.stringify(item)}</p>)}
                    {pln.validacao.notificationMessages?.map((item, i) => <p key={`n-${i}`} className="text-muted-foreground">{item}</p>)}
                    {pln.validacao.showComplianceModal && <p className="font-semibold text-amber-700 dark:text-amber-300">O SIGMA solicitou confirmação de conformidade do piloto.</p>}
                    {pln.validacao.textoIcao && <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 font-mono text-[11px]">{pln.validacao.textoIcao}</pre>}
                    {pln.validacao.payloadHash && <p className="break-all font-mono text-[10px] text-muted-foreground">Hash validado: {pln.validacao.payloadHash}</p>}
                    {!pln.validacaoVigente(plano.formulario, awareDcerta) && <p className="font-semibold text-destructive">O formulário ou as confirmações mudaram. Valide novamente antes de enviar.</p>}
                  </div>
                )}
                {pln.resultado && <Aviso sucesso>Protocolo PLN: {pln.resultado.messageId}</Aviso>}
              </section>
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
              setPlanoSalvoId(salvo.id);
              setAwareDcerta(false);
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
      <Dialog open={modalConformidade} onOpenChange={setModalConformidade}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ciência de conformidade do voo</DialogTitle>
            <DialogDescription>O SIGMA apresentou uma solicitação de conformidade. Esta decisão pertence ao piloto. O Worker só incluirá `awareDcerta: true` no payload se você marcar a caixa abaixo e confirmar.</DialogDescription>
          </DialogHeader>
          {pln.validacao?.currentField18 && <pre className="whitespace-pre-wrap rounded border border-border bg-muted/40 p-3 font-mono text-xs">{pln.validacao.currentField18}</pre>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmarCiencia} onChange={e => setConfirmarCiencia(e.target.checked)} className="mt-1 h-4 w-4 accent-primary" /><span>Li o aviso e confirmo minha ciência como piloto.</span></label>
          <DialogFooter>
            <button type="button" onClick={() => void confirmarConformidade(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Continuar sem declarar ciência</button>
            <button type="button" disabled={!confirmarCiencia || pln.validando} onClick={() => void confirmarConformidade(true)} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{pln.validando ? "Revalidando…" : "Confirmar ciência e revalidar"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={modalEnvio} onOpenChange={open => { setModalEnvio(open); if (!open) setRevisadoPeloPiloto(false); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirmação final — envio real ao PLN/AFTN</DialogTitle>
            <DialogDescription>Este comando pode transmitir o plano à rede aeronáutica. Confira novamente os dados, o destino e o texto ICAO. A confirmação é exigida a cada envio.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3 text-sm">
            <span>Indicativo</span><strong>{plano.formulario.identificacao || "—"}</strong>
            <span>Rota</span><strong>{plano.formulario.adep} → {plano.formulario.ades}</strong>
            <span>Data / EOBT UTC</span><strong>{plano.formulario.dataVoo} · {plano.formulario.eobt}</strong>
            <span>Regra / tipo</span><strong>{plano.formulario.regraVoo} / {plano.formulario.tipoVoo}</strong>
          </div>
          {pln.validacao?.textoIcao && <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 font-mono text-xs">{pln.validacao.textoIcao}</pre>}
          <label className="flex items-start gap-2 rounded-lg border border-destructive/40 p-3 text-sm font-semibold"><input type="checkbox" checked={revisadoPeloPiloto} onChange={e => setRevisadoPeloPiloto(e.target.checked)} className="mt-1 h-4 w-4 accent-destructive" /><span>Revisei e confirmo o envio deste plano de voo real ao PLN/AFTN.</span></label>
          {!pln.credenciais?.envioHabilitado && <p className="text-sm font-semibold text-amber-700">Envio indisponível: o modo seguro permanece desligado no Worker.</p>}
          <DialogFooter>
            <button type="button" onClick={() => setModalEnvio(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancelar</button>
            <button type="button" disabled={!revisadoPeloPiloto || pln.enviando || !pln.credenciais?.envioHabilitado || !pln.validacaoVigente(plano.formulario, awareDcerta)} onClick={() => void confirmarEnvioPln()} className="rounded-lg bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground disabled:opacity-50">{pln.enviando ? "Enviando…" : "Confirmar e enviar ao PLN"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
