import { Fragment, lazy, Suspense, useState, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, FileText, Paperclip } from "lucide-react";
import { buscarHistoricoRastreio, buscarPernasPlanoVoo, carregarArquivoColaborador, colaboradorRequest, type SolicitacaoVooInterna } from "@/lib/colaborador-api";
import { cardAgenda, subcardAgenda } from "./AgendamentoShell";
import { dataAgenda, historicoAgenda, horaAgenda, statusNormalizado } from "./agendaOperacionalModel";
import { StatusAgenda } from "./ListaAgendaOperacional";

const MapaRastreio = lazy(() => import("@/components/dashboard/operacoes/VooEmOperacaoMapa"));

type Servico = { id: string; tipo: string; estado: string; cadastro_id?: string; observacao?: string; dados: Record<string, string> };
type Escala = { id: string; icao: string; cidade?: string; servicos: Servico[] };
type Reserva = {
  id: string; servico_id: string; status: string; status_reserva?: string | null; hotel_nome?: string | null;
  data_checkin?: string | null; data_checkout?: string | null; tipo_quarto?: string | null;
  hospede_nome?: string | null; quantidade_hospedes?: number | null;
};
type Anexo = { id: string; nome: string; servico_id: string };
type Abastecimento = {
  id: string; escala_id?: string | null; local: string | null; data: string | null; tipo_combustivel: string | null;
  litros: number | null; valor_total: number | null; numero_comanda?: string | null; numero_nf?: string | null;
};
type Preparacao = {
  dados: { escalas: Escala[]; observacoes?: string; trechos: { destino_escala_id: string; pernoite: boolean }[] };
  reservas?: Reserva[]; abastecimentos?: Abastecimento[]; anexos?: Anexo[];
};

const nomes: Record<string, string> = {
  HOTEL: "Hospedagem", COMBUSTIVEL: "Abastecimento previsto", HANGAR: "Hangaragem / pátio", GPU: "GPU",
  AR_CONDICIONADO: "Ar-condicionado", TRANSFER: "Traslado", BALIZAMENTO: "Balizamento",
  PLANO_VOO: "Plano de voo", METEO_NOTAM: "Meteorologia e NOTAM",
};
const estados: Record<string, string> = {
  PENDENTE: "Pendente", EM_ANDAMENTO: "Em andamento", CONCLUIDO: "Confirmado / realizado",
  NAO_REALIZADO: "Não realizado", NAO_APLICAVEL: "Não se aplica",
};
const situacoesReserva: Record<string, string> = {
  SOLICITADA: "Solicitada", PENDENTE: "Pendente", CONFIRMADA: "Confirmada",
  CANCELADA: "Cancelada", CONCLUIDA: "Concluída", RECUSADA: "Recusada",
};
const cafe: Record<string, string> = {
  INCLUIDO: "Incluído", A_PARTE: "Cobrado à parte", NAO_OFERECE: "Não oferece", A_CONFIRMAR: "A confirmar",
};
const essenciais = new Set(["HOTEL", "COMBUSTIVEL", "HANGAR", "GPU"]);
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const quantidade = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const brl = (valor: string | number | null | undefined) => {
  if (valor == null || !String(valor).trim()) return null;
  const numero = Number(String(valor).replace(",", "."));
  return Number.isFinite(numero) ? moeda.format(numero) : null;
};
const dataBr = (valor?: string | null) => valor ? dataAgenda(valor) : null;
const rotaPreparacao = (id: string) => `/api/interno/agendamento/${encodeURIComponent(id)}/preparacao`;

function Campos({ campos }: { campos: [string, ReactNode][] }) {
  const preenchidos = campos.filter(([, valor]) => valor != null && valor !== "");
  if (!preenchidos.length) return null;
  return <dl className="briefing-campos">{preenchidos.map(([rotulo, valor]) => <div key={rotulo}>
    <dt>{rotulo}</dt><dd>{valor}</dd>
  </div>)}</dl>;
}

function ArquivoBriefing({ solicitacaoId, anexo }: { solicitacaoId: string; anexo: Anexo }) {
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState(false);
  const baixar = async () => {
    setBaixando(true);
    setErro(false);
    try {
      const blob = await carregarArquivoColaborador(rotaPreparacao(solicitacaoId) + "/anexos/" + encodeURIComponent(anexo.id));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = anexo.nome;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch {
      setErro(true);
    } finally {
      setBaixando(false);
    }
  };
  return <div>
    <button type="button" className="agenda-control" disabled={baixando} onClick={() => void baixar()}>
      <Paperclip size={14} aria-hidden />{baixando ? "Baixando…" : anexo.nome}
    </button>
    {erro && <p role="alert" className="mt-1 text-xs text-muted-foreground">Não foi possível baixar o anexo.</p>}
  </div>;
}

function servicoRegistrado(servico: Servico, prep: Preparacao) {
  return Boolean(servico.estado && servico.estado !== "PENDENTE" || servico.cadastro_id || servico.observacao?.trim()
    || Object.entries(servico.dados).some(([campo, valor]) => campo !== "cadastro_copiado_em" && Boolean(valor?.trim()))
    || prep.reservas?.some(r => r.servico_id === servico.id) || prep.anexos?.some(a => a.servico_id === servico.id));
}

function ServicoBriefing({ servico, prep, solicitacaoId }: { servico: Servico; prep: Preparacao; solicitacaoId: string }) {
  const registrado = servicoRegistrado(servico, prep);
  const d = servico.dados;
  const reservas = prep.reservas?.filter(r => r.servico_id === servico.id) || [];
  const reserva = reservas.find(r => r.status_reserva) || reservas[0];
  const cafeRegistrado = cafe[d.cafe_estado];
  const diarias = brl(d.valor_acordado);
  const precoLitro = brl(d.cotacao);
  const fornecedor = d.nome || d.nome_fornecedor || reserva?.hotel_nome;
  const eHotel = servico.tipo === "HOTEL";
  const eCombustivel = servico.tipo === "COMBUSTIVEL";
  return <div className={subcardAgenda + " briefing-servico"}>
    <div className="briefing-linha">
      <h5>{nomes[servico.tipo] || servico.tipo}</h5>
      <span className="agenda-status" data-tone={registrado && servico.estado === "CONCLUIDO" ? "success" : "neutral"}>
        {registrado ? estados[servico.estado] || "Registrado" : "Sem registro"}
      </span>
    </div>
    {registrado && <>
      {fornecedor && <p className="font-semibold">{fornecedor}</p>}
      <Campos campos={[
        ["Telefone", d.telefone],
        ["Endereço", d.endereco],
        ["Check-in", eHotel && dataBr(reserva?.data_checkin || d.checkin) || null],
        ["Check-out", eHotel && dataBr(reserva?.data_checkout || d.checkout) || null],
        ["Quarto", eHotel && (reserva?.tipo_quarto || d.tipo_quarto) || null],
        ["Hóspedes", eHotel && (reserva?.hospede_nome || d.hospedes) || null],
        ["Quantidade", eHotel && (reserva?.quantidade_hospedes || d.quantidade_hospedes) || null],
        ["Café da manhã", eHotel && cafeRegistrado ? [cafeRegistrado, brl(d.cafe_valor)].filter(Boolean).join(" · ") : null],
        ["Valor acordado", diarias ? diarias + (eHotel && d.valor_acordado_tipo === "PESSOA" ? " por pessoa" : "") : null],
        ["Disponibilidade informada", d.disponibilidade],
        ["Combustível", eCombustivel ? d.tipo_combustivel : null],
        ["Quantidade prevista", eCombustivel && d.litros ? d.litros + " L" : null],
        ["Cotação", eCombustivel && precoLitro ? precoLitro + "/L" : null],
        ["Protocolo", d.protocolo || d.acionamento],
      ]} />
      {reserva && <p className="text-xs text-muted-foreground">
        {reserva.status_reserva ? "Reserva " + (situacoesReserva[reserva.status_reserva] || reserva.status_reserva).toLocaleLowerCase("pt-BR")
          : reserva.status === "ENVIADO" ? "Solicitação de reserva enviada" : reserva.status === "FALHA" ? "Falha no envio da reserva" : "Envio da reserva pendente"}
      </p>}
      {servico.observacao && <p className="briefing-observacao">{servico.observacao}</p>}
      {prep.anexos?.filter(a => a.servico_id === servico.id).map(anexo =>
        <ArquivoBriefing key={anexo.id} solicitacaoId={solicitacaoId} anexo={anexo} />)}
    </>}
  </div>;
}

function PreparacaoRegistrada({ id, prep }: { id: string; prep: Preparacao }) {
  const combustivel = (prep.abastecimentos || []).map(abastecimento => ({
    ...abastecimento,
    escala: prep.dados.escalas.find(e => e.id === abastecimento.escala_id)?.icao || abastecimento.local,
  }));
  const escalas = prep.dados.escalas.filter(e => e.servicos.some(s => servicoRegistrado(s, prep)) ||
    prep.dados.trechos.some(t => t.destino_escala_id === e.id && t.pernoite));
  if (!escalas.length && !combustivel.length && !prep.dados.observacoes) {
    return <p className="text-sm text-muted-foreground">Nenhum serviço ou abastecimento registrado neste trecho.</p>;
  }
  return <div className="space-y-4">
    {escalas.map(e => <section key={e.id} className="space-y-2">
      <h4 className="text-sm font-semibold">{[e.icao || "Escala", e.cidade].filter(Boolean).join(" · ")}
        {prep.dados.trechos.some(t => t.destino_escala_id === e.id && t.pernoite) && <span className="ml-2 font-normal text-muted-foreground">Pernoite previsto</span>}
      </h4>
      <div className="briefing-servicos">{e.servicos.filter(s => essenciais.has(s.tipo) || servicoRegistrado(s, prep)).map(servico =>
        <ServicoBriefing key={servico.id} servico={servico} prep={prep} solicitacaoId={id} />)}
      </div>
    </section>)}
    {combustivel.length > 0 && <section className="space-y-2">
      <h4 className="text-sm font-semibold">Abastecimentos registrados</h4>
      <div className="briefing-servicos">{combustivel.map(a => <div key={a.id} className={subcardAgenda + " briefing-servico"}>
        <h5>{[a.escala, a.tipo_combustivel].filter(Boolean).join(" · ") || "Abastecimento"}</h5>
        <Campos campos={[
          ["Data", dataBr(a.data)],
          ["Quantidade", a.litros != null ? quantidade.format(a.litros) + " L" : null],
          ["Valor total", brl(a.valor_total)], ["Comanda", a.numero_comanda], ["Nota fiscal", a.numero_nf],
        ]} />
      </div>)}</div>
    </section>}
    {prep.dados.observacoes && <div>
      <h4 className="text-sm font-semibold">Observações da preparação</h4>
      <p className="briefing-observacao">{prep.dados.observacoes}</p>
    </div>}
  </div>;
}

function TrajetoGravado({ id }: { id: string }) {
  const consulta = useQuery({ queryKey: ["agenda-shell-rastreio", id], queryFn: () => buscarHistoricoRastreio(id), staleTime: 30_000 });
  if (consulta.isPending) return <p role="status">Carregando trajeto…</p>;
  if (consulta.isError || consulta.data.historico_disponivel === false) return <p role="alert">Rastreio indisponível. <button className="underline" type="button" onClick={() => void consulta.refetch()}>Tentar novamente</button></p>;
  if (!consulta.data.trilha?.length) return <p>Nenhuma posição gravada.</p>;
  return <Suspense fallback={<p role="status">Carregando mapa…</p>}><MapaRastreio voo={consulta.data} historico altura={340} /></Suspense>;
}

export default function BriefingVooEncerrado({ item, operacao, itens }: {
  item: SolicitacaoVooInterna;
  operacao: SolicitacaoVooInterna;
  itens: SolicitacaoVooInterna[];
}) {
  const unico = Boolean(item.solicitacao_origem_id);
  const seguintes = itens.filter(t => t.solicitacao_origem_id === operacao.id && historicoAgenda(t))
    .sort((a, b) => a.data_agendada.localeCompare(b.data_agendada) || (a.horario_previsto_agendamento || "").localeCompare(b.horario_previsto_agendamento || ""));
  const escalas = unico ? [item] : [item, ...seguintes];
  const consultas = useQueries({ queries: escalas.map(t => ({
    queryKey: ["briefing-voo-encerrado", t.id],
    queryFn: () => colaboradorRequest<Preparacao>(rotaPreparacao(t.id)),
    staleTime: 60_000,
  })) });
  const pernas = useQuery({
    queryKey: ["agenda-pernas-registradas", item.id],
    queryFn: () => buscarPernasPlanoVoo(item.id),
    staleTime: 60_000,
  });
  const [rastreioAberto, setRastreioAberto] = useState(false);
  const horarios = pernas.data?.pernas || [];
  const tripulantes = Array.from(new Set([item.piloto_nome, item.copiloto_nome].filter(Boolean)));
  const aeroportoInicial = horarios[0]?.origem || item.origem;
  const aeroportoFinal = horarios[horarios.length - 1]?.destino || item.destino;
  const vooRealizado = ["encerrada", "concluida"].includes(statusNormalizado(item.status));
  return <article className={cardAgenda + " briefing-voo"}>
    <header className="briefing-cabecalho">
      <div className="briefing-linha">
        <h2 className="flex items-center gap-2 text-lg font-bold"><FileText size={19} aria-hidden /> Briefing do voo</h2>
        <StatusAgenda item={item} />
      </div>
      <p className="flex items-center gap-2 text-base font-semibold">{aeroportoInicial || "—"} <ArrowRight size={16} aria-hidden /> {aeroportoFinal || "—"}</p>
      <Campos campos={[
        ["Data", dataBr(item.data_agendada)],
        ["Aeronave", [item.matricula_registro, item.modelo].filter(Boolean).join(" · ")],
        ["Cotista", item.socio_nome || item.cliente_razao_social],
        ["Tripulação", tripulantes.join(" · ")],
      ]} />
      {item.motivo_rejeicao && <p className="briefing-observacao">{item.motivo_rejeicao}</p>}
    </header>
    <section className="briefing-secao">
      <div className="briefing-linha"><h3>Trechos e horários</h3><span className="text-xs text-muted-foreground">UTC</span></div>
      {pernas.isPending ? <p role="status">Carregando trechos…</p> : pernas.isError
        ? <p role="alert">Não foi possível consultar os horários. <button className="underline" type="button" onClick={() => void pernas.refetch()}>Tentar novamente</button></p>
        : horarios.length ? <div className="overflow-x-auto">
          <table className="briefing-horarios w-full text-left text-xs" aria-label="Horários registrados">
            <thead><tr>{["Trecho", "Data", "Acionamento", "Decolagem", "Pouso", "Corte"].map(t => <th scope="col" key={t}>{t}</th>)}</tr></thead>
            <tbody>{horarios.map(t => <tr key={t.id}>
              <th scope="row">{t.origem} → {t.destino}</th><td>{dataAgenda(t.data)}</td>
              <td data-rotulo="Acionamento">{horaAgenda(t.horario_ac)}</td><td data-rotulo="Decolagem">{horaAgenda(t.horario_dep)}</td>
              <td data-rotulo="Pouso">{horaAgenda(t.horario_pouso)}</td><td data-rotulo="Corte">{horaAgenda(t.horario_corte)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>Sem horários registrados.</p>}
    </section>
    <section className="briefing-secao">
      <h3>Serviços e reservas</h3>
      {escalas.map((t, indice) => {
        const q = consultas[indice];
        return <Fragment key={t.id}>
          {escalas.length > 1 && <h4 className="text-sm font-semibold">{t.origem} → {t.destino} <span className="font-normal text-muted-foreground">· {dataAgenda(t.data_agendada)}</span></h4>}
          {q.isPending ? <p role="status">Carregando preparação…</p> : q.isError
            ? <p role="alert">Não foi possível consultar a preparação. <button type="button" className="underline" onClick={() => void q.refetch()}>Tentar novamente</button></p>
            : <PreparacaoRegistrada id={t.id} prep={q.data} />}
        </Fragment>;
      })}
    </section>
    {vooRealizado && <details className="briefing-secao" onToggle={event => setRastreioAberto(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Trajeto ADS-B</summary>
      {rastreioAberto && <TrajetoGravado id={item.id} />}
    </details>}
  </article>;
}
