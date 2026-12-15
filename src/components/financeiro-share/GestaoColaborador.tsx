import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Gift,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { FichaColaboradorAbas } from "@/components/GestaoColaboradorAbas";
import { EditarVinculoProfissional } from "@/components/colaboradores/EditarVinculoProfissional";
import { EditarExameAdmissional } from "@/components/colaboradores/EditarExameAdmissional";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  atualizarGestaoColaborador,
  buscarFichaColaborador,
  buscarFeriasCorporativas,
  buscarGestaoColaboradores,
  criarUsuarioColaborador,
  enviarDocumentoGestao,
  enviarFotoGestao,
  excluirGestaoColaborador,
  solicitarMedicinaTrabalho,
  type ColaboradorGestao,
  type FeriasCorporativasResponse,
  type FichaColaborador,
} from "@/lib/colaborador-api";
import {
  dataBr,
  hojeLocal,
  inativo,
  mensagemGestao,
  nomeColaborador,
  normalizar,
} from "@/lib/gestao-colaboradores";
import {
  AvatarColaborador,
  StatusColaborador,
  VazioColaboradores,
} from "@/components/colaboradores/ComponentesColaboradores";
import {
  FormularioColaborador,
  type CadastroColaborador,
} from "@/components/colaboradores/FormularioColaborador";
import "@/components/colaboradores/colaboradores.css";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

const coresPorDepartamento: Record<string, string> = {
  tripulante: "#60a5fa",
  financeiro: "#34d399",
  "financeiro master": "#34d399",
  operacoes: "#fb923c",
  administrativo: "#a78bfa",
};

function corDepartamento(nome: string | null) {
  const chave = (nome ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return coresPorDepartamento[chave] ?? "var(--rh-linha)";
}

async function enviarArquivoCadastro(
  colaboradorId: string,
  enviados: Map<string, string>,
  arquivo: File,
  categoria: string,
  nome: string,
  chave: string,
) {
  const assinatura = `${chave}:${arquivo.name}:${arquivo.size}:${arquivo.lastModified}`;
  const existente = enviados.get(assinatura);
  if (existente) return existente;
  const doc = await enviarDocumentoGestao(colaboradorId, arquivo, categoria, nome);
  const id = String(doc.id);
  enviados.set(assinatura, id);
  return id;
}

export default function GestaoColaborador() {
  const [colaboradores, setColaboradores] = useState<ColaboradorGestao[]>([]);
  const [busca, setBusca] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [ordem, setOrdem] = useState("nome");
  const [pagina, setPagina] = useState(1);
  const [visual, setVisual] = useState<"lista" | "cards">("cards");
  const [carregando, setCarregando] = useState(true);
  const [abrindo, setAbrindo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [formAberto, setFormAberto] = useState(false);
  const [ficha, setFicha] = useState<FichaColaborador | null>(null);
  const [editandoFicha, setEditandoFicha] = useState(false);
  const [editandoVinculo, setEditandoVinculo] = useState(false);
  const [editandoExame, setEditandoExame] = useState(false);
  const [etapaEdicao, setEtapaEdicao] = useState(0);
  const [acaoPerfil, setAcaoPerfil] = useState(false);
  const [versaoFoto, setVersaoFoto] = useState(0);
  const [erroForm, setErroForm] = useState("");
  const [aba, setAba] = useState<"ativos" | "inativos">("ativos");
  const [resumoFerias, setResumoFerias] =
    useState<FeriasCorporativasResponse | null>(null);
  // Retém o cadastro e os uploads concluídos enquanto este formulário estiver aberto.
  // Uma falha de anexo nunca deve disparar uma segunda criação da mesma pessoa.
  const progresso = useRef<{
    perfil: ColaboradorGestao | null;
    arquivos: Map<string, string>;
  }>({ perfil: null, arquivos: new Map() });
  const [parcial, setParcial] = useState(false);
  const travaSalvar = useRef(false);
  const travaFicha = useRef(false);
  const retornoFoco = useRef("");
  const progressoEdicao = useRef(new Map<string, string>());

  const carregar = async () => {
    setCarregando(true);
    try {
      setColaboradores(await buscarGestaoColaboradores());
    } catch (cause) {
      toast.error(
        mensagemGestao(
          cause,
          "Não foi possível carregar os colaboradores. Tente atualizar a página.",
        ),
      );
    } finally {
      setCarregando(false);
    }
  };
  const carregarResumo = () => {
    void buscarFeriasCorporativas(hojeLocal())
      .then(setResumoFerias)
      .catch(() => setResumoFerias(null));
  };
  useEffect(() => {
    void carregar();
    carregarResumo();
  }, []);
  useEffect(() => setPagina(1), [aba, busca, departamento, ordem]);
  const ativos = useMemo(
    () => colaboradores.filter((item) => !inativo(item.status)),
    [colaboradores],
  );
  const departamentos = useMemo(
    () =>
      [
        ...new Set(colaboradores.map((p) => p.departamento).filter(Boolean)),
      ].sort((a, b) => a!.localeCompare(b!, "pt-BR")),
    [colaboradores],
  );
  const filtrados = useMemo(
    () =>
      colaboradores
        .filter(
          (item) =>
            (aba === "inativos"
              ? inativo(item.status)
              : !inativo(item.status)) &&
            (!departamento || item.departamento === departamento) &&
            normalizar(
              `${item.nome_completo} ${item.nome_exibicao || ""} ${item.email} ${item.departamento || ""}`,
            ).includes(normalizar(busca)),
        )
        .sort((a, b) =>
          ordem === "admissao"
            ? (b.data_admissao || "").localeCompare(a.data_admissao || "") ||
              nomeColaborador(a).localeCompare(nomeColaborador(b), "pt-BR")
            : nomeColaborador(a).localeCompare(nomeColaborador(b), "pt-BR"),
        ),
    [aba, busca, departamento, ordem, colaboradores],
  );
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / 12));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const exibidos = filtrados.slice((paginaAtual - 1) * 12, paginaAtual * 12);
  const hoje = hojeLocal();
  const emFerias = (item: ColaboradorGestao) =>
    normalizar(item.status || "") === "ferias" ||
    Boolean(
      resumoFerias?.registros.some(
        (r) =>
          r.colaborador_id === item.id &&
          r.status.toLowerCase() === "aprovada" &&
          r.data_inicio <= hoje &&
          r.data_fim >= hoje,
      ),
    );
  const abrirFicha = async (item: ColaboradorGestao) => {
    if (travaFicha.current) return;
    travaFicha.current = true;
    retornoFoco.current = item.id;
    setAbrindo(item.id);
    try {
      setFicha(await buscarFichaColaborador(item.id));
      window.scrollTo({ top: 0 });
      requestAnimationFrame(() =>
        document.getElementById("rh-perfil-titulo")?.focus(),
      );
    } catch (cause) {
      toast.error(
        mensagemGestao(
          cause,
          "Não foi possível abrir a ficha. Tente novamente.",
        ),
      );
    } finally {
      setAbrindo("");
      travaFicha.current = false;
    }
  };
  const abrirFormulario = () => {
    setErroForm("");
    setParcial(false);
    progresso.current = { perfil: null, arquivos: new Map() };
    setFormAberto(true);
  };
  const fecharFormulario = () => {
    if (salvando) return;
    setFormAberto(false);
    if (parcial) {
      toast.info(
        "Cadastro salvo. Os documentos pendentes podem ser enviados na ficha do colaborador.",
      );
      void carregar();
    }
    setParcial(false);
  };
  const salvar = async ({ values, exame, anexos, solicitacao }: CadastroColaborador) => {
    if (travaSalvar.current) return;
    travaSalvar.current = true;
    setSalvando(true);
    setErroForm("");
    try {
      const anterior = progresso.current.perfil;
      const perfil = anterior
        ? Object.keys(values).length
          ? await atualizarGestaoColaborador(anterior.id, values)
          : anterior
        : await criarUsuarioColaborador(values);
      progresso.current.perfil = perfil;
      setParcial(true);
      const enviar = (
        arquivo: File,
        categoria: string,
        nome: string,
        chave: string,
      ) =>
        enviarArquivoCadastro(
          perfil.id,
          progresso.current.arquivos,
          arquivo,
          categoria,
          nome,
          chave,
        );
      if (exame) {
        const id = await enviar(
          exame,
          "exame_admissional",
          exame.name,
          "exame",
        );
        await atualizarGestaoColaborador(perfil.id, {
          exame_admissional_documento_id: id,
        });
      }
      const documentosEnviados = new Map<string, string>();
      for (const anexo of anexos) documentosEnviados.set(anexo.chave, await enviar(anexo.arquivo, anexo.chave === "aso" ? "aso" : "documentos", anexo.nome, anexo.chave));
      if (solicitacao) await solicitarMedicinaTrabalho(perfil.id, { empresa_id: solicitacao.empresaId, documento_ids: solicitacao.documentoChaves.map((chave) => documentosEnviados.get(chave)).filter(Boolean) as string[], data_exame: solicitacao.dataExame, cargo: solicitacao.cargo, riscos_ocupacionais: solicitacao.riscosOcupacionais, preferencia_agendamento: solicitacao.preferenciaAgendamento, unidade_atendimento: solicitacao.unidadeAtendimento });
      setFormAberto(false);
      setParcial(false);
      // Emite uma única confirmação, inclusive se a atualização da ficha falhar.
      let fichaAtualizada = true;
      if (ficha?.perfil.id === perfil.id) {
        try {
          setFicha(await buscarFichaColaborador(perfil.id));
        } catch {
          setFicha(null);
          fichaAtualizada = false;
        }
      }
      await carregar();
      carregarResumo();
      if (fichaAtualizada) {
        toast.success("Colaborador cadastrado. O acesso já está disponível.");
      } else {
        toast.info("Cadastro salvo. Abra a ficha novamente para consultar as informações atualizadas.");
      }
    } catch (cause) {
      setErroForm(
        `${progresso.current.perfil ? "O cadastro foi salvo, mas o envio não foi concluído. Tente novamente para enviar os documentos pendentes. " : ""}${mensagemGestao(cause, "Não foi possível concluir o cadastro. Confira os dados e tente novamente.")}`,
      );
    } finally {
      setSalvando(false);
      travaSalvar.current = false;
    }
  };
  const abrirEdicaoFicha = (etapaInicial = 0) => {
    progressoEdicao.current = new Map();
    setErroForm("");
    setEditandoFicha(true);
    setEtapaEdicao(etapaInicial);
  };
  const salvarEdicaoFicha = async ({
    values,
    exame,
    anexos,
    solicitacao,
    foto,
  }: CadastroColaborador) => {
    if (!ficha || travaSalvar.current) return;
    travaSalvar.current = true;
    setSalvando(true);
    setErroForm("");
    const colaboradorId = ficha.perfil.id;
    try {
      if (Object.keys(values).length)
        await atualizarGestaoColaborador(colaboradorId, values);
      if (exame) {
        const id = await enviarArquivoCadastro(
          colaboradorId,
          progressoEdicao.current,
          exame,
          "exame_admissional",
          exame.name,
          "exame",
        );
        await atualizarGestaoColaborador(colaboradorId, {
          exame_admissional_documento_id: id,
        });
      }
      const documentosEnviados = new Map<string, string>();
      for (const anexo of anexos) {
        const documentoId = await enviarArquivoCadastro(colaboradorId, progressoEdicao.current, anexo.arquivo, anexo.chave === "aso" ? "aso" : "documentos", anexo.nome, anexo.chave);
        documentosEnviados.set(anexo.chave, documentoId);
      }
      if (solicitacao) await solicitarMedicinaTrabalho(colaboradorId, { empresa_id: solicitacao.empresaId, documento_ids: solicitacao.documentoChaves.map((chave) => documentosEnviados.get(chave)).filter(Boolean) as string[], data_exame: solicitacao.dataExame, cargo: solicitacao.cargo, riscos_ocupacionais: solicitacao.riscosOcupacionais, preferencia_agendamento: solicitacao.preferenciaAgendamento, unidade_atendimento: solicitacao.unidadeAtendimento });
      if (foto) {
        await enviarFotoGestao(colaboradorId, foto);
        setVersaoFoto((versao) => versao + 1);
      }
      setEditandoFicha(false);
    } catch (cause) {
      setErroForm(
        mensagemGestao(
          cause,
          "Não foi possível salvar as alterações. Tente novamente.",
        ),
      );
      return;
    } finally {
      setSalvando(false);
      travaSalvar.current = false;
    }
    await carregar();
    carregarResumo();
    try {
      setFicha(await buscarFichaColaborador(colaboradorId));
      toast.success("Alterações salvas com sucesso.");
    } catch {
      toast.info("Alterações salvas. Reabra a ficha para consultar os dados atualizados.");
    }
  };
  const salvarCamposPerfil = async (
    values: Record<string, unknown>,
    { falha, sucesso, fechar }: { falha: string; sucesso: string; fechar: () => void },
  ) => {
    if (!ficha || travaSalvar.current) return;
    travaSalvar.current = true;
    setSalvando(true);
    setErroForm("");
    const colaboradorId = ficha.perfil.id;
    try {
      await atualizarGestaoColaborador(colaboradorId, values);
    } catch (cause) {
      setErroForm(mensagemGestao(cause, falha));
      return;
    } finally {
      setSalvando(false);
      travaSalvar.current = false;
    }
    fechar();
    await carregar();
    carregarResumo();
    try {
      setFicha(await buscarFichaColaborador(colaboradorId));
      toast.success(sucesso);
    } catch {
      toast.info("Alterações salvas. Reabra a ficha para consultar os dados atualizados.");
    }
  };
  const salvarVinculo = (values: Record<string, unknown>) =>
    salvarCamposPerfil(values, {
      falha: "Não foi possível salvar o vínculo profissional. Tente novamente.",
      sucesso: "Vínculo profissional atualizado.",
      fechar: () => setEditandoVinculo(false),
    });
  const salvarExame = (values: Record<string, unknown>) =>
    salvarCamposPerfil(values, {
      falha: "Não foi possível salvar o exame admissional. Tente novamente.",
      sucesso: "Exame admissional atualizado.",
      fechar: () => setEditandoExame(false),
    });
  const inativarPerfil = async () => {
    if (!ficha || !window.confirm(`Inativar o perfil de ${nomeColaborador(ficha.perfil)}?`)) return;
    const colaboradorId = ficha.perfil.id;
    setAcaoPerfil(true);
    try {
      await atualizarGestaoColaborador(colaboradorId, { status: "inativo" });
      await carregar();
      setFicha(await buscarFichaColaborador(colaboradorId));
      toast.success("Perfil inativado com sucesso.");
    } catch (cause) {
      toast.error(mensagemGestao(cause, "Não foi possível inativar o perfil."));
    } finally {
      setAcaoPerfil(false);
    }
  };
  const excluirPerfil = async () => {
    if (!ficha || !window.confirm(`Excluir permanentemente o perfil de ${nomeColaborador(ficha.perfil)}? Esta ação não pode ser desfeita.`)) return;
    const colaboradorId = ficha.perfil.id;
    setAcaoPerfil(true);
    try {
      await excluirGestaoColaborador(colaboradorId);
      setFicha(null);
      setEditandoFicha(false);
      setEditandoVinculo(false);
      setEditandoExame(false);
      await carregar();
      toast.success("Perfil excluído com sucesso.");
    } catch (cause) {
      toast.error(mensagemGestao(cause, "Não foi possível excluir o perfil."));
    } finally {
      setAcaoPerfil(false);
    }
  };
  const completude = (item: ColaboradorGestao) => {
    const itens = [
      item.telefone,
      item.cpf,
      item.data_nascimento,
      item.data_admissao,
      item.exame_admissional_realizado,
    ];
    const total = itens.filter(Boolean).length;
    return {
      total,
      rotulo: total === 5 ? "Completo" : total >= 3 ? "Parcial" : "Incompleto",
      tom: total === 5 ? "verde" : total >= 3 ? "ambar" : "vermelho",
    };
  };
  const grupos = departamentos
    .map((d) => ({
      nome: d!,
      total: ativos.filter((p) => p.departamento === d).length,
    }))
    .filter((d) => d.total)
    .sort((a, b) => b.total - a.total);
  const aniversarios = ativos
    .filter((p) => p.data_nascimento?.slice(5, 7) === hoje.slice(5, 7))
    .sort((a, b) =>
      a
        .data_nascimento!.slice(8, 10)
        .localeCompare(b.data_nascimento!.slice(8, 10)),
    );
  const indicadores = [
    {
      titulo: "Colaboradores ativos",
      valor: carregando ? "—" : String(ativos.length),
      detalhe: "Pessoas na equipe",
      icon: Users,
    },
    {
      titulo: "Em férias",
      valor: resumoFerias ? String(resumoFerias.resumo.ativas) : "—",
      detalhe: resumoFerias ? "Afastamentos atuais" : "Resumo indisponível",
      icon: CalendarDays,
    },
    {
      titulo: "Férias solicitadas",
      valor: resumoFerias ? String(resumoFerias.resumo.solicitadas) : "—",
      detalhe: resumoFerias ? "Aguardando aprovação" : "Resumo indisponível",
      icon: CalendarDays,
    },
  ];
  const formulario = formAberto && (
    <FormularioColaborador
      inicial={null}
      salvando={salvando}
      erro={erroForm}
      parcial={parcial}
      onCancel={fecharFormulario}
      onSave={salvar}
    />
  );
  const fecharFicha = () => {
    setFicha(null);
    setEditandoFicha(false);
    setEditandoVinculo(false);
    setEditandoExame(false);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          `[data-colaborador-ficha="${CSS.escape(retornoFoco.current)}"]`,
        )
        ?.focus(),
    );
  };
  if (ficha)
    return (
      <div className="rh rh-enter">
        <FichaColaboradorAbas
          key={ficha.perfil.id}
          ficha={ficha}
          versaoFoto={versaoFoto}
          onClose={fecharFicha}
          onEditar={abrirEdicaoFicha}
          onEditarVinculo={() => {
            setErroForm("");
            setEditandoVinculo(true);
          }}
          onEditarExame={() => {
            setErroForm("");
            setEditandoExame(true);
          }}
          onInativar={() => void inativarPerfil()}
          onExcluir={() => void excluirPerfil()}
          acaoEmAndamento={acaoPerfil}
        />
        {editandoFicha && (
          <FormularioColaborador
            inicial={ficha.perfil}
            salvando={salvando}
            erro={erroForm}
            parcial={false}
            onCancel={() => setEditandoFicha(false)}
            onSave={salvarEdicaoFicha}
          />
        )}
        {editandoVinculo && (
          <EditarVinculoProfissional
            perfil={ficha.perfil}
            salvando={salvando}
            erro={erroForm}
            onCancel={() => setEditandoVinculo(false)}
            onSave={salvarVinculo}
          />
        )}
        {editandoExame && (
          <EditarExameAdmissional
            perfil={ficha.perfil}
            salvando={salvando}
            erro={erroForm}
            onCancel={() => setEditandoExame(false)}
            onSave={salvarExame}
          />
        )}
      </div>
    );
  return (
    <div className="rh rh-enter">
      <header className="rh-top">
        <div>
          <h1>Gestão de Colaboradores</h1>
        </div>
        <div className="rh-actions">
          <button
            type="button"
            className="rh-btn rh-icon-btn"
            onClick={() => {
              void carregar();
              carregarResumo();
            }}
            disabled={carregando}
            aria-label="Atualizar colaboradores"
          >
            <RefreshCw size={16} className={carregando ? "rh-spin" : ""} />
          </button>
          <button
            type="button"
            className="rh-btn rh-btn-primary"
            onClick={() => abrirFormulario()}
          >
            <Plus size={17} /> Novo colaborador
          </button>
        </div>
      </header>
      <section className="rh-metrics" aria-label="Resumo da equipe">
        {indicadores.map(({ titulo, valor, detalhe, icon: Icon }) => (
          <div className="rh-metric" key={titulo}>
            <div className="rh-metric-top">
              <span>{titulo}</span>
              <span className="rh-metric-icon">
                <Icon size={13} />
              </span>
            </div>
            <strong>{valor}</strong>
            <small>{detalhe}</small>
          </div>
        ))}
      </section>
      <div className="rh-workspace rh-master-detail">
        <section className="rh-panel rh-master-list" aria-label="Diretório de colaboradores">
          <div className="rh-tabs" aria-label="Situação dos colaboradores">
            <button
              type="button"
              aria-pressed={aba === "ativos"}
              onClick={() => setAba("ativos")}
            >
              Ativos<span className="rh-count">{ativos.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={aba === "inativos"}
              onClick={() => setAba("inativos")}
            >
              Inativos
              <span className="rh-count">
                {colaboradores.length - ativos.length}
              </span>
            </button>
          </div>
          <div className="rh-toolbar">
            <Field orientation="horizontal" className="rh-search">
              <FieldLabel htmlFor="rh-search" className="sr-only">Buscar colaboradores</FieldLabel>
              <Search size={17} />
              <Input
                id="rh-search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar nome, e-mail ou departamento"
                className="rh-input"
              />
              {busca && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setBusca("")}
                >
                  ×
                </button>
              )}
            </Field>
            <Field className="rh-filter-field">
              <FieldLabel htmlFor="rh-departamento" className="sr-only">Filtrar departamento</FieldLabel>
              <Select value={departamento || "__TODOS__"} onValueChange={(value) => setDepartamento(value === "__TODOS__" ? "" : value)}>
                <SelectTrigger id="rh-departamento" className="rh-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__TODOS__">Todos os departamentos</SelectItem>
                  {departamentos.map((d) => <SelectItem key={d} value={d!}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field className="rh-filter-field">
              <FieldLabel htmlFor="rh-ordem" className="sr-only">Ordenar colaboradores</FieldLabel>
              <Select value={ordem} onValueChange={setOrdem}>
                <SelectTrigger id="rh-ordem" className="rh-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nome">Nome: A–Z</SelectItem>
                  <SelectItem value="admissao">Admissão recente</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="rh-view-toggle" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                aria-pressed={visual === "cards"}
                aria-label="Ver como pastas"
                title="Pastas"
                onClick={() => setVisual("cards")}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                aria-pressed={visual === "lista"}
                aria-label="Ver como lista"
                title="Lista"
                onClick={() => setVisual("lista")}
              >
                <List size={16} />
              </button>
            </div>
          </div>
          {carregando ? (
            <div
              className="rh-loading"
              role="status"
              aria-label="Carregando colaboradores"
            >
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="rh-skeleton" />
              ))}
            </div>
          ) : !filtrados.length ? (
            <VazioColaboradores
              titulo={
                busca || departamento
                  ? "Nenhum resultado para os filtros"
                  : aba === "inativos"
                    ? "Nenhum colaborador inativo"
                    : "Sua equipe começa aqui"
              }
              detalhe={
                busca || departamento
                  ? "Tente outro nome ou selecione outro departamento."
                  : aba === "ativos"
                    ? "Adicione o primeiro colaborador para organizar os cadastros."
                    : undefined
              }
              acao={
                busca || departamento ? (
                  <button
                    type="button"
                    className="rh-btn"
                    onClick={() => {
                      setBusca("");
                      setDepartamento("");
                    }}
                  >
                    Limpar filtros
                  </button>
                ) : aba === "ativos" ? (
                  <button
                    type="button"
                    className="rh-btn rh-btn-primary"
                    onClick={() => abrirFormulario()}
                  >
                    <Plus size={16} /> Novo colaborador
                  </button>
                ) : undefined
              }
            />
          ) : visual === "lista" ? (
            <div className="rh-table-wrap">
              <table className="rh-table">
                <thead>
                  <tr>
                    <th scope="col">Colaborador</th>
                    <th scope="col">Departamento</th>
                    <th scope="col">Admissão</th>
                    <th scope="col">Exame</th>
                    <th scope="col">
                      <span className="sr-only">Abrir ficha</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {exibidos.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          className="rh-person"
                          data-colaborador-ficha={item.id}
                          disabled={Boolean(abrindo)}
                          onClick={() => void abrirFicha(item)}
                        >
                          <AvatarColaborador
                            nome={nomeColaborador(item)}
                            url={item.url_avatar}
                            colaboradorId={item.id} versao={versaoFoto}
                          />
                          <span>
                            <strong>{nomeColaborador(item)}</strong>
                            <small>{item.email}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        {item.departamento || (
                          <span className="rh-text-muted">Não informado</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {dataBr(item.data_admissao)}
                      </td>
                      <td>
                        <StatusColaborador
                          tom={
                            item.exame_admissional_realizado ? "verde" : "ambar"
                          }
                        >
                          {item.exame_admissional_realizado
                            ? "Realizado"
                            : "Pendente"}
                        </StatusColaborador>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="rh-btn rh-icon-btn"
                          disabled={Boolean(abrindo)}
                          aria-label={`Abrir ficha de ${nomeColaborador(item)}`}
                          onClick={() => void abrirFicha(item)}
                        >
                          {abrindo === item.id ? (
                            <Loader2 size={16} className="rh-spin" />
                          ) : (
                            <ArrowRight size={16} />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rh-grid rh-enter">
              {exibidos.map((item) => {
                const c = completude(item);
                return (
                  <button
                    type="button"
                    className="rh-pasta"
                    style={{ "--rh-cor": corDepartamento(item.departamento) } as CSSProperties}
                    data-colaborador-ficha={item.id}
                    key={item.id}
                    onClick={() => void abrirFicha(item)}
                    disabled={Boolean(abrindo)}
                    aria-label={`Abrir ficha de ${nomeColaborador(item)}`}
                  >
                    <span className="rh-pasta-abrir" aria-hidden="true">
                      {abrindo === item.id ? (
                        <Loader2 size={16} className="rh-spin" />
                      ) : (
                        <ArrowUpRight size={18} />
                      )}
                    </span>
                    <AvatarColaborador
                      nome={nomeColaborador(item)}
                      url={item.url_avatar}
                      colaboradorId={item.id}
                      versao={versaoFoto}
                      grande
                    />
                    <span className="rh-pasta-titulo">
                      <strong>{nomeColaborador(item)}</strong>
                      {item.funcoes?.length ? (
                        <small>{item.funcoes.join(" · ")}</small>
                      ) : null}
                    </span>
                    <span className="rh-pasta-rodape">
                      <span className="rh-pasta-col">
                        <small>Departamento</small>
                        <span className="rh-pasta-tags">
                          <span className="rh-tag">
                            {item.departamento || "Não informado"}
                          </span>
                          <span className="rh-tag">
                            Admissão {dataBr(item.data_admissao)}
                          </span>
                        </span>
                      </span>
                      <span className="rh-pasta-col rh-pasta-col-fim">
                        <small>
                          {inativo(item.status)
                            ? "Inativo"
                            : emFerias(item)
                              ? "Em férias"
                              : `Cadastro ${c.rotulo.toLowerCase()}`}
                        </small>
                        <span
                          className="rh-dots"
                          role="img"
                          aria-label={`${c.total} de 5 dados preenchidos`}
                        >
                          {Array.from({ length: 5 }, (_, i) => (
                            <i
                              key={i}
                              className={i < c.total ? `rh-dot-${c.tom}` : ""}
                            />
                          ))}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <footer className="rh-footer">
            <span role="status">
              {filtrados.length
                ? `${(paginaAtual - 1) * 12 + 1}–${Math.min(paginaAtual * 12, filtrados.length)} de ${filtrados.length} colaboradores`
                : "0 colaboradores"}
            </span>
            <div className="rh-actions">
              <button
                type="button"
                className="rh-btn rh-icon-btn"
                aria-label="Página anterior"
                disabled={paginaAtual <= 1}
                onClick={() => setPagina((p) => p - 1)}
              >
                <ChevronLeft size={15} />
              </button>
              <span>
                {paginaAtual} / {totalPaginas}
              </span>
              <button
                type="button"
                className="rh-btn rh-icon-btn"
                aria-label="Próxima página"
                disabled={paginaAtual >= totalPaginas}
                onClick={() => setPagina((p) => p + 1)}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </footer>
        </section>
        <aside className="rh-side rh-master-detail-pane">
          <section className="rh-panel" aria-label="Aniversariantes do mês">
            <header className="rh-panel-head">
              <div>
                <h2>Aniversariantes</h2>
                <p>
                  {new Date().toLocaleDateString("pt-BR", { month: "long" })}
                </p>
              </div>
              <Gift size={17} className="rh-text-muted" />
            </header>
            <div className="rh-side-body">
              {aniversarios.length ? (
                aniversarios.map((p) => (
                  <button
                    type="button"
                    className="rh-person"
                    style={{ minWidth: 0 }}
                    key={p.id}
                    disabled={Boolean(abrindo)}
                    onClick={() => void abrirFicha(p)}
                  >
                    <AvatarColaborador
                      nome={nomeColaborador(p)}
                      url={p.url_avatar}
                      colaboradorId={p.id} versao={versaoFoto}
                    />
                    <span>
                      <strong>{nomeColaborador(p)}</strong>
                      <small>Dia {p.data_nascimento!.slice(8, 10)}</small>
                    </span>
                  </button>
                ))
              ) : (
                <p className="rh-side-note">
                  {carregando
                    ? "Carregando aniversariantes..."
                    : "Nenhum aniversário informado neste mês."}
                </p>
              )}
            </div>
          </section>
          <section className="rh-panel" aria-label="Equipe por departamento">
            <header className="rh-panel-head">
              <h2>Equipe por departamento</h2>
              <Users size={16} className="rh-text-muted" />
            </header>
            <div className="rh-side-body">
              {grupos.length ? (
                grupos.map((g) => (
                  <button
                    type="button"
                    style={{ textAlign: "left" }}
                    key={g.nome}
                    onClick={() => {
                      setDepartamento(g.nome);
                      setAba("ativos");
                    }}
                  >
                    <span className="rh-bar-label">
                      <span>{g.nome}</span>
                      <strong>{g.total}</strong>
                    </span>
                    <span className="rh-bar">
                      <span
                        style={{
                          width: `${(g.total / Math.max(ativos.length, 1)) * 100}%`,
                        }}
                      />
                    </span>
                  </button>
                ))
              ) : (
                <p className="rh-side-note">
                  {carregando
                    ? "Carregando equipe..."
                    : "Nenhum departamento informado."}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
      {formulario}
    </div>
  );
}
