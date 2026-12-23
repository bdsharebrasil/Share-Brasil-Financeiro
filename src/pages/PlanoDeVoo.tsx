import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  CloudSun,
  FilePlus2,
  FileText,
  FolderOpen,
  Mail,
  MapPin,
  Plane,
  Route,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";

import { Aviso } from "@/components/plano/AvisoPlano";
import { BuscaVoo } from "@/components/plano/BuscaVoo";
import ConsultaMeteorologia from "@/components/plano/ConsultaMeteorologia";
import { ConsultaAerodromo, CriarRotas } from "@/components/plano/ConsultasPlano";
import { PlanoIcao } from "@/components/plano/PlanoIcao";
import PlanosVooSalvos from "@/components/plano/PlanosVooSalvos";
import MensagensPlano from "@/components/plano/MensagensPlano";
import { ResumoVoo } from "@/components/plano/ResumoVoo";
import { Secao } from "@/components/plano/Secao";
import { TrechosDoVoo } from "@/components/plano/TrechosDoVoo";
import { AeronavePlano, ResumoRota } from "@/components/plano/CartoesPlano";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePlanoVoo } from "@/hooks/usarPlanoVoo";
import { usePln } from "@/hooks/usePln";
import {
  buscarPlanosVoo,
  registrarProtocoloPlnPlano,
  salvarPlanoVoo,
  type PlanoVooSalvo,
} from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";
import { codigoAerodromoValido } from "@/lib/plano-voo";
import "@/styles/plano-de-voo.css";

type AbaPlano = "completo" | "aerodromo" | "meteorologia" | "mensagens" | "salvos";
type AbaCompleto = "formulario" | "rotas";

const SUBMENU_PLANO: { id: AbaCompleto; label: string; icon: typeof FilePlus2 }[] = [
  { id: "formulario", label: "Formulário ICAO", icon: FileText },
  { id: "rotas", label: "Rotas e mapa", icon: Route },
];

const MENU_PLANO: { id: AbaPlano; label: string; icon: typeof FilePlus2 }[] = [
  { id: "completo", label: "Planejamento", icon: FilePlus2 },
  { id: "aerodromo", label: "Aeródromos", icon: MapPin },
  { id: "meteorologia", label: "Meteorologia", icon: CloudSun },
  { id: "mensagens", label: "Mensagens PLN", icon: Mail },
  { id: "salvos", label: "Planos salvos", icon: FolderOpen },
];

export default function PlanoDeVoo({
  agendamentoInicialId,
}: { agendamentoInicialId?: string } = {}) {
  const plano = usePlanoVoo();
  const pln = usePln();
  const { buscarVoo, pronto } = plano;

  useEffect(() => {
    if (pronto && agendamentoInicialId) {
      setAba("completo");
      setAbaCompleto("rotas");
      void buscarVoo(agendamentoInicialId, true);
    }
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
  const [mensagensNaoLidas, setMensagensNaoLidas] = useState(0);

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

  const vendoSalvos = aba === "salvos";
  useEffect(() => {
    void carregarPlanosSalvos();
  }, [vendoSalvos, carregarPlanosSalvos]);

  const vendoMensagens = aba === "mensagens";
  useEffect(() => {
    if (vendoMensagens) return;
    let cancelado = false;
    const verificar = async () => {
      try {
        const { buscarMensagensPln } = await import("@/hooks/usePlnMensagens");
        const resposta = await buscarMensagensPln();
        if (!cancelado) setMensagensNaoLidas(resposta.naoLidas ?? 0);
      } catch { /* o contador é apenas informativo */ }
    };
    void verificar();
    const timer = window.setInterval(() => { void verificar(); }, 60_000);
    return () => { cancelado = true; window.clearInterval(timer); };
  }, [vendoMensagens]);

  const icaos = plano.icaosDoVoo;
  const adepAtual = plano.formulario.adep.trim().toUpperCase();
  const adesAtual = plano.formulario.ades.trim().toUpperCase();
  const validacaoAtiva = pln.validacaoVigente(plano.formulario, awareDcerta);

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
    adep: adepAtual,
    ades: adesAtual,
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
    if (!codigoAerodromoValido(adepAtual) || !codigoAerodromoValido(adesAtual)) {
      setMensagem("Informe ADEP e ADES com códigos de aeródromo com quatro letras ou números antes de salvar.");
      return;
    }
    if (adepAtual === adesAtual) {
      setMensagem("ADEP e ADES precisam ser aeródromos diferentes.");
      return;
    }

    setSalvando(true);
    setMensagem(null);
    try {
      const saved = await salvarPlanoVoo({
        ...payloadPlanoAtual(),
        ...(pln.resultado ? { pln_message_id: pln.resultado.messageId } : {}),
      });
      setPlanoSalvoId(saved.id);
      setSalvo(true);
      setMensagem("Plano de voo salvo com sucesso.");
      void carregarPlanosSalvos();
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
    if (!revisadoPeloPiloto || !validacaoAtiva) return;
    const enviado = await pln.enviar(plano.formulario, awareDcerta);
    if (!enviado) return;
    setModalEnvio(false);
    setRevisadoPeloPiloto(false);
    try {
      if (planoSalvoId) {
        await registrarProtocoloPlnPlano(planoSalvoId, enviado.messageId, payloadPlanoAtual());
      } else {
        const salvoAgora = await salvarPlanoVoo({
          ...payloadPlanoAtual(),
          pln_message_id: enviado.messageId,
        });
        setPlanoSalvoId(salvoAgora.id);
      }
      setSalvo(true);
      setMensagem(`Plano enviado ao PLN. Protocolo: ${enviado.messageId}`);
    } catch {
      setMensagem(
        `Envio confirmado pelo PLN (protocolo ${enviado.messageId}), mas não foi possível atualizar o plano salvo. Salve o plano novamente para registrar o protocolo.`
      );
    }
  };

  const formularioIcao = (
    <div className="grid min-w-0 gap-4">
      <BuscaVoo
        carregando={plano.carregando || plano.carregandoSugestoes}
        selecionado={plano.contexto?.solicitacao.id}
        aoRecarregar={plano.recarregarVoos}
        erro={plano.erro}
        resumo={plano.contexto ? `${adepAtual} → ${adesAtual}` : null}
        sugestoes={plano.sugestoes}
        aoBuscar={(numero) => {
          setSalvo(false);
          setMensagem(null);
          void plano.buscarVoo(numero);
        }}
      />

      <div className="plano-colunas">
        <div className="plano-contexto">
          <AeronavePlano plano={plano} />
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
              titulo="Resumo do voo consultado"
              icone={ClipboardList}
              descricao="Dados do agendamento usados no preenchimento"
            >
              <ResumoVoo
                contexto={plano.contexto}
                perna={plano.pernaSelecionada}
                formulario={plano.formulario}
              />
            </Secao>
          )}
          <ResumoRota plano={plano} aoVerMapa={() => setAbaCompleto("rotas")} />
        </div>

        <div className="plano-editor">
              <Secao
                titulo="Formulário de plano de voo ICAO"
                icone={FileText}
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

              {/* Card PLN/SIGMA usando a mesma estrutura section.rounded-xl de <Secao> */}
              <section
                aria-labelledby="pln-title"
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck size={17} className="shrink-0 text-primary" />
                    <h3 id="pln-title" className="text-sm font-bold text-foreground">
                      Validação e envio ao PLN/SIGMA
                    </h3>
                  </div>

                  {!pln.carregandoCredenciais && (
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        pln.credenciais?.cadastrado
                          ? pln.credenciais.envioHabilitado
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                          : "border-border bg-muted/50 text-muted-foreground"
                      }`}
                    >
                      {pln.credenciais?.cadastrado
                        ? pln.credenciais.envioHabilitado
                          ? "ENVIO ATIVO"
                          : pln.credenciais.integracaoConfigurada
                            ? "MODO SEGURO"
                            : "INTEGRAÇÃO PENDENTE"
                        : "SEM CREDENCIAIS"}
                    </span>
                  )}
                </header>

                <div className="space-y-3 p-4">
                 

                  {pln.credenciais?.cadastrado && !pln.credenciais.integracaoConfigurada && (
                    <p className="flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle size={14} className="shrink-0" />
                      Integração pendente: os contratos oficiais de validação/envio do SIGMA ainda não estão configurados. Validação e envio real estão indisponíveis.
                    </p>
                  )}
                  {pln.credenciais?.cadastrado && pln.credenciais.integracaoConfigurada && !pln.credenciais.envioHabilitado && (
                    <p className="flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle size={14} className="shrink-0" />
                      Modo seguro: envio real desabilitado pela configuração.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void pln.conectar()}
                      disabled={pln.conectando || pln.conectado || pln.carregandoCredenciais}
                      className={`inline-flex h-9 items-center gap-2 rounded-lg border px-4 text-xs font-bold transition-colors disabled:opacity-45 ${
                        pln.conectado
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-primary/40 bg-primary/5 text-primary hover:bg-primary/10"
                      }`}
                    >
                      {pln.conectado ? <CheckCircle2 size={15} /> : <ShieldCheck size={15} />}
                      {pln.conectando
                        ? "Conectando…"
                        : pln.conectado
                          ? "Sessão autenticada no SIGMA"
                          : "Conectar ao SIGMA/PLN"}
                    </button>

                    <button
                      type="button"
                      onClick={() => void validarPln()}
                      disabled={
                        pln.validando ||
                        pln.carregandoCredenciais ||
                        !pln.credenciais?.cadastrado ||
                        !pln.credenciais.integracaoConfigurada
                      }
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-4 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-45"
                    >
                      <ShieldCheck size={15} />
                      {pln.validando ? "Validando…" : "Validar no PLN"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRevisadoPeloPiloto(false);
                        setModalEnvio(true);
                      }}
                      disabled={
                        modalConformidade ||
                        pln.enviando ||
                        !pln.credenciais?.envioHabilitado ||
                        !validacaoAtiva
                      }
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-destructive px-4 text-xs font-bold text-destructive-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
                    >
                      <Send size={15} />
                      {pln.enviando ? "Enviando…" : "Enviar ao PLN"}
                    </button>
                  </div>

                  {pln.erro && <Aviso erro>{pln.erro}</Aviso>}

                  {pln.validacao && (
                    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs dark:bg-[#0b0f18]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-foreground">
                          Resultado da validação:{" "}
                          <span className="font-mono uppercase text-primary">
                            {pln.validacao.status}
                          </span>
                        </p>
                        {validacaoAtiva && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={13} /> Validação vigente
                          </span>
                        )}
                      </div>

                      {pln.validacao.erros?.map((item, i) => (
                        <p key={`${item.campo}-${i}`} className="font-medium text-destructive">
                          {item.campo}: {item.mensagem}
                        </p>
                      ))}

                      {pln.validacao.warnings?.map((item, i) => (
                        <p key={i} className="text-amber-700 dark:text-amber-300">
                          Aviso:{" "}
                          {typeof item === "string"
                            ? item
                            : item.message || JSON.stringify(item)}
                        </p>
                      ))}

                      {pln.validacao.notificationMessages?.map((item, i) => (
                        <p key={`n-${i}`} className="text-muted-foreground">
                          {item}
                        </p>
                      ))}

                      {pln.validacao.showComplianceModal && (
                        <p className="font-semibold text-amber-700 dark:text-amber-300">
                          O SIGMA solicitou confirmação de conformidade do piloto.
                        </p>
                      )}

                      {pln.validacao.textoIcao && (
                        <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 font-mono text-[11px] leading-relaxed dark:bg-[#070a10] dark:text-slate-200">
                          {pln.validacao.textoIcao}
                        </pre>
                      )}

                      {pln.validacao.payloadHash && (
                        <p className="break-all font-mono text-[10px] text-muted-foreground">
                          Hash validado: {pln.validacao.payloadHash}
                        </p>
                      )}

                      {!validacaoAtiva && (
                        <p className="font-semibold text-destructive">
                          O formulário ou as confirmações mudaram. Valide novamente antes de enviar.
                        </p>
                      )}
                    </div>
                  )}

                  {pln.resultado && (
                    <Aviso sucesso>Protocolo PLN: {pln.resultado.messageId}</Aviso>
                  )}
                </div>
              </section>

              {mensagem && (
                <Aviso erro={!salvo} sucesso={salvo}>
                  {mensagem}
                </Aviso>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {planoSalvoId
                    ? `ID salvo: ${planoSalvoId}`
                    : "Rascunho não salvo no histórico"}
                </span>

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
    </div>
  );

  const abrirAerodromo = (icao: string) => {
    plano.setConsultaAerodromo(icao);
    plano.setAerodromoAtivo(icao);
    setAba("aerodromo");
  };

  const conteudo = () => {
    if (aba === "aerodromo") return <ConsultaAerodromo plano={plano} icaos={icaos} />;
    if (aba === "meteorologia") return <ConsultaMeteorologia icaos={icaos} />;
    if (aba === "mensagens") {
      return (
        <MensagensPlano
          ativo
          aoAbrirPlano={() => { setAba("completo"); setAbaCompleto("formulario"); }}
          aoVerAprovada={() => { setAba("completo"); setAbaCompleto("formulario"); }}
        />
      );
    }
    if (aba === "salvos") {
      return (
        <PlanosVooSalvos
          planos={planosSalvos}
          carregando={carregandoPlanos}
          erro={erroPlanos}
          aoAbrir={(item) => {
            plano.abrirSalvo(item.payload);
            setPlanoSalvoId(item.id);
            setAwareDcerta(false);
            setAba("completo");
            setAbaCompleto("formulario");
            setSalvo(false);
            setMensagem(null);
          }}
          onRecarregar={() => void carregarPlanosSalvos()}
        />
      );
    }
    return (
      <div className="grid min-w-0 gap-4">
        <div role="tablist" aria-label="Planejamento" className="flex gap-2 border-b border-border">
          {SUBMENU_PLANO.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={abaCompleto === id}
              onClick={() => setAbaCompleto(id)}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-xs font-semibold transition-colors ${
                abaCompleto === id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        {abaCompleto === "formulario" ? formularioIcao : <CriarRotas plano={plano} aoAbrirAerodromo={abrirAerodromo} />}
      </div>
    );
  };

  if (!plano.pronto) {
    return (
      <p role="status" className="p-4 text-sm text-muted-foreground">
        Carregando plano de voo…
      </p>
    );
  }

  return (
    <div className="plano-pagina">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Plane size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-foreground">Plano de voo</h1>
            <p className="text-xs text-muted-foreground">
              Planejamento ICAO (itens 7 a 19), rotas, combustível e consultas aeronáuticas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(plano.formulario.identificacao || adepAtual || adesAtual) && (
            <div className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 font-mono text-xs tabular-nums text-foreground" aria-label="Resumo operacional ativo">
              <span className="font-bold text-primary">{plano.formulario.identificacao || "SEM IND."}</span>
              <span className="opacity-40">·</span>
              <span>{adepAtual || "----"} → {adesAtual || "----"}</span>
              {plano.formulario.eobt && (
                <>
                  <span className="opacity-40">·</span>
                  <span>{plano.formulario.eobt}Z</span>
                </>
              )}
            </div>
          )}

          <button type="button" onClick={iniciarNovo} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/30 bg-primary/15 px-4 text-xs font-bold text-primary transition-colors hover:bg-primary/25">
            <FilePlus2 size={16} aria-hidden="true" /> Novo plano
          </button>
        </div>
      </header>

      <div role="tablist" aria-label="Menu do plano de voo" className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1">
        {MENU_PLANO.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors ${
              aba === id
                ? "border-primary/35 bg-primary/15 text-primary"
                : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
          >
            <Icon size={16} aria-hidden="true" /> {label}
            {id === "salvos" && planosSalvos.length > 0 && (
              <span className="rounded bg-muted px-1.5 font-mono text-[10px]">{planosSalvos.length}</span>
            )}
            {id === "mensagens" && mensagensNaoLidas > 0 && (
              <span className="rounded bg-primary px-1.5 font-mono text-[10px] text-primary-foreground">{mensagensNaoLidas}</span>
            )}
          </button>
        ))}
      </div>

      <div className="min-w-0">{conteudo()}</div>

      <Dialog open={modalConformidade} onOpenChange={setModalConformidade}>
        <DialogContent className="dark:border-[#283449] dark:bg-[#151c2a] dark:text-slate-100">
          <DialogHeader>
            <DialogTitle>Ciência de conformidade do voo</DialogTitle>
            <DialogDescription className="dark:text-slate-400">
              O SIGMA apresentou uma solicitação de conformidade. Esta decisão pertence ao piloto.{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs dark:bg-[#0b0f18]">
                awareDcerta: true
              </code>{" "}
              no payload se você marcar a caixa abaixo e confirmar.
            </DialogDescription>
          </DialogHeader>
          {pln.validacao?.currentField18 && (
            <pre className="whitespace-pre-wrap rounded border border-border bg-muted/40 p-3 font-mono text-xs dark:border-[#283449] dark:bg-[#0b0f18]">
              {pln.validacao.currentField18}
            </pre>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmarCiencia}
              onChange={(e) => setConfirmarCiencia(e.target.checked)}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span>Li o aviso e confirmo minha ciência como piloto.</span>
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={() => void confirmarConformidade(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm dark:border-[#283449] dark:hover:bg-[#1e293b]"
            >
              Continuar sem declarar ciência
            </button>
            <button
              type="button"
              disabled={!confirmarCiencia || pln.validando}
              onClick={() => void confirmarConformidade(true)}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {pln.validando ? "Revalidando…" : "Confirmar ciência e revalidar"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modalEnvio}
        onOpenChange={(open) => {
          setModalEnvio(open);
          if (!open) setRevisadoPeloPiloto(false);
        }}
      >
        <DialogContent className="dark:border-[#283449] dark:bg-[#151c2a] dark:text-slate-100 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirmação final — envio real ao PLN/AFTN</DialogTitle>
            <DialogDescription className="dark:text-slate-400">
              Este comando pode transmitir o plano à rede aeronáutica. Confira novamente os dados, o destino e o texto ICAO. A confirmação é exigida a cada envio.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm dark:border-[#283449] dark:bg-[#0b0f18]">
            <span className="text-muted-foreground">Indicativo</span>
            <strong className="font-mono">{plano.formulario.identificacao || "—"}</strong>
            <span className="text-muted-foreground">Rota</span>
            <strong className="font-mono">
              {adepAtual || "----"} → {adesAtual || "----"}
            </strong>
            <span className="text-muted-foreground">Data / EOBT UTC</span>
            <strong className="font-mono">
              {plano.formulario.dataVoo} · {plano.formulario.eobt}
            </strong>
            <span className="text-muted-foreground">Regra / tipo</span>
            <strong className="font-mono">
              {plano.formulario.regraVoo} / {plano.formulario.tipoVoo}
            </strong>
          </div>
          {pln.validacao?.textoIcao && (
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-3 font-mono text-xs dark:border-[#283449] dark:bg-[#070a10]">
              {pln.validacao.textoIcao}
            </pre>
          )}
          <label className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={revisadoPeloPiloto}
              onChange={(e) => setRevisadoPeloPiloto(e.target.checked)}
              className="mt-1 h-4 w-4 accent-destructive"
            />
            <span>Revisei e confirmo o envio deste plano de voo real ao PLN/AFTN.</span>
          </label>
          <p className="text-xs text-amber-700 dark:text-amber-300">
            A validação usa a rota observada no SIGMA. A rota de envio é uma tentativa não confirmada; a resposta/erro será exibida aqui.
          </p>
          {pln.erro && <Aviso erro>{pln.erro}</Aviso>}
          <DialogFooter>
            <button
              type="button"
              onClick={() => setModalEnvio(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm dark:border-[#283449] dark:hover:bg-[#1e293b]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={
                !revisadoPeloPiloto ||
                pln.enviando ||
                !pln.credenciais?.envioHabilitado ||
                !validacaoAtiva
              }
              onClick={() => void confirmarEnvioPln()}
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground disabled:opacity-50"
            >
              {pln.enviando ? "Enviando…" : "Confirmar e enviar ao PLN"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
