import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  FolderOpen,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Power,
  Trash2,
  UserRound,
  WalletCards,
} from "lucide-react";
import {
  formatarCpf,
  formatarTelefone,
  TIPOS_CONTA,
  TIPOS_CHAVE_PIX,
} from "@/lib/cadastro-colaborador";
import type { FichaColaborador } from "@/lib/colaborador-api";
import { DocumentosColaborador } from "@/components/colaboradores/DocumentosColaborador";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  brl,
  dataBr,
  formatarFuncao,
  hojeLocal,
  inativo,
  nomeColaborador,
} from "@/lib/gestao-colaboradores";
import {
  AvatarColaborador,
  DadoFicha,
  StatusColaborador,
  VazioColaboradores,
} from "@/components/colaboradores/ComponentesColaboradores";
import "@/components/colaboradores/colaboradores.css";

export function FichaColaboradorAbas({
  ficha,
  onClose,
  onEditar,
  onInativar,
  onExcluir,
  onEditarVinculo,
  onEditarExame,
  versaoFoto,
  acaoEmAndamento = false,
}: {
  ficha: FichaColaborador;
  onClose: () => void;
  onEditar: () => void;
  onInativar: () => void;
  onExcluir: () => void;
  onEditarVinculo: () => void;
  onEditarExame: () => void;
  versaoFoto: number;
  acaoEmAndamento?: boolean;
}) {
  const { perfil } = ficha;
  const hoje = hojeLocal();
  const feriasAtuais =
    ficha.ferias.some(
      (f) =>
        f.status.toLowerCase() === "aprovada" &&
        f.data_inicio <= hoje &&
        f.data_fim >= hoje,
    ) || perfil.status?.toLowerCase() === "ferias";
  return (
    <div>
      <button type="button" className="rh-profile-back" onClick={onClose}>
        <ArrowLeft size={15} /> Todos os colaboradores
      </button>
      <Tabs defaultValue="pessoal">
        <section className="rh-panel rh-profile-header">
          <div className="rh-profile-identity">
            <div className="rh-profile-name">
              <AvatarColaborador
                nome={nomeColaborador(perfil)}
                url={perfil.url_avatar}
                colaboradorId={perfil.id}
                versao={versaoFoto}
                grande
              />
              <div className="rh-profile-details">
                <div className="rh-profile-badges">
                  <StatusColaborador
                    tom={
                      inativo(perfil.status)
                        ? "neutro"
                        : feriasAtuais
                          ? "ambar"
                          : "verde"
                    }
                  >
                    {inativo(perfil.status)
                      ? "Inativo"
                      : feriasAtuais
                        ? "Em férias"
                        : "Ativo"}
                  </StatusColaborador>
                  {ficha.funcoes.map((funcao) => (
                    <StatusColaborador key={funcao.id} tom="azul">
                      {formatarFuncao(funcao.funcao)}
                    </StatusColaborador>
                  ))}
                </div>
                <h1 id="rh-perfil-titulo" tabIndex={-1}>
                  {nomeColaborador(perfil)}
                </h1>
                <div className="rh-profile-contact">
                  <a href={`mailto:${perfil.email}`}>
                    <Mail size={13} />
                    {perfil.email}
                  </a>
                  {perfil.telefone && (
                    <a href={`tel:${perfil.telefone.replace(/[^+\d]/g, "")}`}>
                      <Phone size={13} />
                      {perfil.telefone}
                    </a>
                  )}
                </div>
                <dl className="rh-profile-meta">
                  <DadoFicha
                    titulo="Departamento"
                    valor={perfil.departamento}
                  />
                  <DadoFicha
                    titulo="Admissão"
                    valor={dataBr(perfil.data_admissao)}
                  />
                </dl>
              </div>
            </div>
            <div className="rh-actions rh-profile-actions">
              <button type="button" className="rh-btn" onClick={onEditar} disabled={acaoEmAndamento}>
                <Pencil size={15} /> Editar cadastro
              </button>
              {!inativo(perfil.status) && (
                <button type="button" className="rh-btn" onClick={onInativar} disabled={acaoEmAndamento}>
                  <Power size={15} /> Inativar
                </button>
              )}
              <button type="button" className="rh-btn rh-btn-danger" onClick={onExcluir} disabled={acaoEmAndamento}>
                <Trash2 size={15} /> Excluir perfil
              </button>
            </div>
          </div>
          <TabsList
            className="rh-profile-tabs mx-[-18px] border-[rgba(94,114,161,0)]"
            aria-label="Informações do colaborador"
          >
            <TabsTrigger value="pessoal" className="rh-profile-tab">
              <UserRound size={15} /> Dados pessoais
            </TabsTrigger>
            <TabsTrigger value="profissional" className="rh-profile-tab">
              <BriefcaseBusiness size={15} /> Profissional
            </TabsTrigger>
            <TabsTrigger value="documentos" className="rh-profile-tab">
              <FolderOpen size={15} /> Documentos
            </TabsTrigger>
            <TabsTrigger value="ferias" className="rh-profile-tab">
              <CalendarDays size={15} /> Férias
            </TabsTrigger>
            <TabsTrigger value="extrato" className="rh-profile-tab">
              <WalletCards size={15} /> Extrato recebido
            </TabsTrigger>
          </TabsList>
        </section>
        <TabsContent value="pessoal" className="rh-profile-content rh-enter">
          <div className="rh-profile-layout">
            <div>
              <section className="rh-panel rh-profile-section">
                <header className="rh-panel-head">
                  <h2>Informações pessoais</h2>
                  <UserRound size={16} className="rh-text-muted" />
                </header>
                <dl className="rh-details-grid">
                  <DadoFicha
                    titulo="Nome completo"
                    valor={perfil.nome_completo}
                  />
                  <DadoFicha
                    titulo="Nome de exibição"
                    valor={perfil.nome_exibicao}
                  />
                  <DadoFicha
                    titulo="Data de nascimento"
                    valor={dataBr(perfil.data_nascimento)}
                  />
                  <DadoFicha
                    titulo="CPF"
                    valor={formatarCpf(perfil.cpf || "")}
                  />
                  <DadoFicha titulo="RG" valor={perfil.rg} />
                </dl>
              </section>
              <section className="rh-panel rh-profile-section">
                <header className="rh-panel-head">
                  <h2>Contato e localização</h2>
                  <MapPin size={16} className="rh-text-muted" />
                </header>
                <dl className="rh-details-grid">
                  <DadoFicha titulo="E-mail" valor={perfil.email} />
                  <DadoFicha
                    titulo="Telefone"
                    valor={formatarTelefone(perfil.telefone || "")}
                  />
                  <div className="rh-field-wide">
                    <DadoFicha titulo="Endereço" valor={perfil.endereco} />
                  </div>
                  <DadoFicha
                    titulo="Cidade / UF"
                    valor={[perfil.cidade, perfil.uf]
                      .filter(Boolean)
                      .join(" / ")}
                  />
                </dl>
              </section>
              <section className="rh-panel rh-profile-section">
                <header className="rh-panel-head">
                  <h2>Dados bancários</h2>
                  <WalletCards size={16} className="rh-text-muted" />
                </header>
                <dl className="rh-details-grid">
                  <DadoFicha titulo="Banco" valor={perfil.nome_banco} />
                  <DadoFicha
                    titulo="Tipo de conta"
                    valor={
                      TIPOS_CONTA.find((t) => t.value === perfil.tipo_conta)
                        ?.label || perfil.tipo_conta
                    }
                  />
                  <DadoFicha titulo="Agência" valor={perfil.agencia_numero} />
                  <DadoFicha
                    titulo="Número da conta"
                    valor={perfil.conta_numero}
                  />
                  <DadoFicha
                    titulo="Tipo de chave Pix"
                    valor={
                      TIPOS_CHAVE_PIX.find(
                        (t) => t.value === perfil.tipo_chave_pix,
                      )?.label || perfil.tipo_chave_pix
                    }
                  />
                  <DadoFicha titulo="Chave Pix" valor={perfil.pix} />
                </dl>
              </section>
            </div>
          </div>
        </TabsContent>
        <TabsContent
          value="profissional"
          className="rh-profile-content rh-enter"
        >
          <div className="rh-profile-layout">
            <div>
              <section className="rh-panel rh-profile-section">
                <header className="rh-panel-head">
                  <div>
                    <h2>Vínculo profissional</h2>
                  </div>
                  <button
                    type="button"
                    className="rh-btn rh-icon-btn"
                    onClick={onEditarVinculo}
                    disabled={acaoEmAndamento}
                    aria-label="Editar vínculo profissional"
                    title="Editar vínculo profissional"
                  >
                    <Pencil size={15} />
                  </button>
                </header>
                <dl className="rh-details-grid">
                  <DadoFicha titulo="Departamento" valor={perfil.departamento} />
                  <DadoFicha titulo="Admissão" valor={dataBr(perfil.data_admissao)} />
                  <DadoFicha titulo="Situação" valor={perfil.status} />
                  <DadoFicha titulo="CANAC" valor={perfil.canac} />
                  <DadoFicha
                    titulo="Funções"
                    valor={ficha.funcoes.map((funcao) => formatarFuncao(funcao.funcao)).join(", ")}
                  />
                </dl>
              </section>
              <section className="rh-panel rh-profile-section">
                <header className="rh-panel-head">
                  <h2>Exame admissional</h2>
                  {perfil.exame_admissional_realizado ? (
                    <StatusColaborador tom="verde">Realizado</StatusColaborador>
                  ) : (
                    <button
                      type="button"
                      className="rh-status rh-status-ambar rh-status-acao"
                      onClick={onEditarExame}
                      disabled={acaoEmAndamento}
                      aria-label="Editar prazo do exame admissional"
                      title="Editar prazo do exame admissional"
                    >
                      <span />
                      Pendente
                      <Pencil size={11} />
                    </button>
                  )}
                </header>
                <dl className="rh-details-grid">
                  <DadoFicha
                    titulo="Data do exame"
                    valor={dataBr(perfil.exame_admissional_data)}
                  />
                  <DadoFicha
                    titulo="Local"
                    valor={perfil.exame_admissional_local}
                  />
                  <DadoFicha
                    titulo="Empresa responsável"
                    valor={perfil.exame_admissional_empresa}
                  />
                  <DadoFicha
                    titulo="Prazo para realizar"
                    valor={dataBr(perfil.exame_admissional_prazo)}
                  />
                  <DadoFicha
                    titulo="Comprovante"
                    valor={
                      perfil.exame_admissional_documento_id
                        ? "Anexado em documentos"
                        : "Não anexado"
                    }
                  />
                </dl>
              </section>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="documentos" className="rh-profile-content rh-enter">
          <DocumentosColaborador
            documentos={ficha.documentos}
            colaboradorId={perfil.id}
          />
        </TabsContent>
        <TabsContent value="ferias" className="rh-profile-content rh-enter">
          <section className="rh-panel">
            <header className="rh-panel-head">
              <div>
                <h2>Histórico de férias</h2>
                <p>{ficha.ferias.length} solicitação(ões)</p>
              </div>
              <CalendarDays size={17} className="rh-text-muted" />
            </header>
            {ficha.ferias.length ? (
              <div className="rh-table-wrap">
                <table className="rh-table">
                  <thead>
                    <tr>
                      <th>Período</th>
                      <th>Dias</th>
                      <th>Situação</th>
                      <th>Observações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ficha.ferias.map((f) => (
                      <tr key={f.id}>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {dataBr(f.data_inicio)} a {dataBr(f.data_fim)}
                        </td>
                        <td>{f.quantidade_dias}</td>
                        <td>
                          <StatusColaborador
                            tom={
                              f.status === "aprovada"
                                ? "verde"
                                : f.status === "solicitada"
                                  ? "ambar"
                                  : f.status === "reprovada"
                                    ? "vermelho"
                                    : "neutro"
                            }
                          >
                            {{
                              aprovada: "Aprovada",
                              solicitada: "Solicitada",
                              reprovada: "Reprovada",
                              cancelada: "Cancelada",
                            }[f.status] || f.status}
                          </StatusColaborador>
                        </td>
                        <td>{f.motivo_reprovacao || f.observacoes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <VazioColaboradores
                titulo="Nenhuma solicitação de férias"
                detalhe="As solicitações deste colaborador aparecerão aqui."
              />
            )}
          </section>
        </TabsContent>
        <TabsContent value="extrato" className="rh-profile-content rh-enter">
          <section className="rh-panel">
            <header className="rh-panel-head">
              <div>
                <h2>Extrato do colaborador</h2>
                <p>Últimos {ficha.recebimentos.length} registros disponíveis</p>
              </div>
              <WalletCards size={17} className="rh-text-muted" />
            </header>
            {ficha.recebimentos.length ? (
              <div className="rh-table-wrap">
                <table className="rh-table">
                  <thead>
                    <tr>
                      <th>Descrição</th>
                      <th>Vencimento</th>
                      <th>Pagamento</th>
                      <th>Situação</th>
                      <th style={{ textAlign: "right" }}>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ficha.recebimentos.map((r) => {
                      const status = String(r.status || "").toLowerCase();
                      const pago =
                        Boolean(r.data_pagamento) || status === "pago";
                      return (
                        <tr key={r.id}>
                          <td>
                            <strong>
                              {r.descricao || r.tipo || "Recebimento"}
                            </strong>
                            {r.observacoes && (
                              <p className="rh-inline-meta">{r.observacoes}</p>
                            )}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {dataBr(
                              String(
                                r.data_vencimento ||
                                  r.vencimento ||
                                  r.data ||
                                  "",
                              ),
                            )}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {dataBr(r.data_pagamento)}
                          </td>
                          <td>
                            <StatusColaborador
                              tom={
                                status === "cancelado"
                                  ? "neutro"
                                  : pago
                                    ? "verde"
                                    : "ambar"
                              }
                            >
                              {status === "cancelado"
                                ? "Cancelado"
                                : pago
                                  ? "Pago"
                                  : status === "pendente"
                                    ? "Pendente"
                                    : String(r.status || "Registrado").replace(
                                        /_/g,
                                        " ",
                                      )}
                            </StatusColaborador>
                          </td>
                          <td
                            style={{
                              textAlign: "right",
                              whiteSpace: "nowrap",
                              fontWeight: 600,
                            }}
                          >
                            {brl(r.valor)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <VazioColaboradores
                titulo="Nenhum recebimento disponível"
                detalhe="Os registros financeiros vinculados ao colaborador aparecerão aqui."
              />
            )}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
