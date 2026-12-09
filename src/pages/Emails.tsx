import { SendButton } from "@/components/motion/send-button";
import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Reply,
  Forward,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  PenLine,
  Check,
  CheckCircle2,
  FileText,
  Landmark,
  Mail,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings,
  Star,
  Trash2,
  UserRound,
  XCircle,
  Inbox,
  AlertCircle,
  Eye,
  X,
  Building2,
  Download,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import "@/components/email/email-layout.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SeletorContatoEmail } from "@/components/email/SeletorContatoEmail";
import { AnexosEmail } from "@/components/email/AnexosEmail";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import ConfiguracaoContasBancarias from "@/components/email/ConfiguracaoContasBancarias";
import MinhaAssinaturaEmail from "@/components/email/MinhaAssinaturaEmail";
import logoShare from "@/assets/share-signature-logo.png";
import {
  buscarCentralEmail,
  buscarCaixasEmail,
  buscarMensagensCentralEmail,
  buscarRemetentesEmail, alterarEstadoCentralEmail, type RemetenteEmailDisponivel,
  enviarMensagemCentralEmail,
  buscarContasBancariasEmail,
  buscarPerfilColaborador,
  buscarMinhaAssinatura,
  alterarEstadoMensagem,
  buscarContagemMensagensNaoLidas,
  buscarMensagensPasta,
  buscarUsuariosMensagem,
  enviarEmailCliente,
  enviarMensagemInterna,
  baixarAnexoMensagem,
  baixarAnexoEmailEnviado,
  type AnexoEmail,
  type ContatoEmail,
  type ContaBancariaEmail,
  type PastaMensagem,
  type MensagemInterna,
  type UsuarioMensagem,
  type AssinaturaEmail,
  type EmailEnviado,
  type CentralEmailCaixa,
} from "@/lib/colaborador-api";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

const dataBr = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "—";

const horaBr = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const rotuloStatusEmail = (status?: string | null) =>
  ({
    enviado: "Enviado",
    erro: "Erro",
    pendente: "Pendente",
    processando: "Processando",
    enviado_parcial: "Enviado parcialmente",
    cancelado: "Cancelado",
  })[String(status || "").toLowerCase()] ||
  status ||
  "Desconhecido";

const normalizarEmailEnviado = (item: EmailEnviado): EmailEnviado => ({
  ...item,
  destinatarios: Array.isArray(item.destinatarios)
    ? item.destinatarios
    : (() => {
        try {
          const parsed = JSON.parse(String(item.destinatarios || "[]"));
          return Array.isArray(parsed) ? parsed.map(String) : [];
        } catch {
          return [];
        }
      })(),
});

type ToastData = { status: "sending" | "sent"; message: string };

export default function Emails(_props: {
  aoNavegar: (menu: string) => void;
}) {
  const [contatos, setContatos] = useState<ContatoEmail[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioMensagem[]>([]);
  const [caixasEmail, setCaixasEmail] = useState<CentralEmailCaixa[]>([]);
  const [caixaEmailAtiva, setCaixaEmailAtiva] = useState("");
  const [mensagensPasta, setMensagensPasta] = useState<MensagemInterna[]>([]);
  const [contagemNaoLidas, setContagemNaoLidas] = useState(0);
  const [anexos, setAnexos] = useState<AnexoEmail[]>([]);
  const [historicoEmails, setHistoricoEmails] = useState<EmailEnviado[]>([]);
  const [remetente, setRemetente] = useState<{
    nome: string;
    email: string;
  } | null>(null);
  const [assinatura, setAssinatura] = useState<AssinaturaEmail | null>(null);

  const [busca, setBusca] = useState("");
  const [buscaGeral, setBuscaGeral] = useState("");
  const [destinatario, setDestinatario] = useState("");
  const [remetentesExternos,setRemetentesExternos]=useState<RemetenteEmailDisponivel[]>([]);
  const [remetenteExternoId,setRemetenteExternoId]=useState("");
  const remetenteExterno=remetentesExternos.find(r=>r.id===remetenteExternoId);
  const [nomeDestinatario, setNomeDestinatario] = useState("");
  const [tipoEnvio, setTipoEnvio] = useState<"email" | "interno">("email");
  const [destinatarioUsuarioId, setDestinatarioUsuarioId] = useState("");
  const [assunto, setAssunto] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [arquivosNovos, setArquivosNovos] = useState<File[]>([]);

  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [toast, setToast] = useState<ToastData | null>(null);
  const [pastaAtiva, setPastaAtiva] = useState<PastaMensagem>("inbox");
  const [modoCriacao, setModoCriacao] = useState(false);
  const [menuRecolhido, setMenuRecolhido] = useState(false);
  const [mensagemInternaSelecionada, setMensagemInternaSelecionada] =
    useState<MensagemInterna | null>(null);
  const [emailEnviadoSelecionado, setEmailEnviadoSelecionado] =
    useState<EmailEnviado | null>(null);
  const [configAberta, setConfigAberta] = useState<
    "assinatura" | "bancarios" | null
  >(null);
  const [contasBancarias, setContasBancarias] = useState<ContaBancariaEmail[]>(
    [],
  );
  const [categoriaAtiva, setCategoriaAtiva] = useState<string | null>(null);
  const [categoriasMensagem, setCategoriasMensagem] = useState<
    Record<string, string>
  >(() => {
    try {
      return JSON.parse(localStorage.getItem("share-email-categorias") || "{}");
    } catch {
      return {};
    }
  });
  const [anexoVisualizado, setAnexoVisualizado] = useState<{
    nome: string;
    tipo: string;
    url: string;
  } | null>(null);

  const carregarPasta = useCallback(async (pasta: PastaMensagem = pastaAtiva) => {
    try {
      const pastaCentral = pasta === "arquivo" ? "arquivadas" : pasta === "favoritas" ? "inbox" : pasta;
      const central = await buscarMensagensCentralEmail(pastaCentral, caixaEmailAtiva || undefined, buscaGeral);
      const mensagens = (central.mensagens || []).map((item) => ({
        id: item.id,
        remetente_id: item.autor_usuario_id || "",
        destinatario_id: "",
        remetente_nome: item.remetente,
        remetente_email: item.remetente,
        origem_central: item.origem,
        caixa_central_id: item.caixa_id,
        destinatario_nome: "",
        assunto: item.assunto,
        conteudo: item.texto || "",
        lida: item.lida,
        favorita: item.favorita,
        arquivada: item.arquivada,
        excluida: item.excluida,
        papel: item.origem==="EXTERNA_ENVIADA" ? "remetente" as const : "destinatario" as const,
        criado_em: item.criado_em,
        anexos: [],
      }));
      setMensagensPasta(mensagens);
      setMensagemInternaSelecionada((atual) => atual ? mensagens.find((item) => item.id === atual.id) || null : null);
    } catch (cause) {
      const mensagens = await buscarMensagensPasta(pasta).catch(() => []);
      if (!caixasEmail.length) {
        setMensagensPasta(Array.isArray(mensagens) ? mensagens : []);
      }
      setErro(userFacingMessage(cause, "Não foi possível carregar as mensagens."));
    }
  }, [buscaGeral, caixaEmailAtiva, caixasEmail, pastaAtiva]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const [
        dados,
        caixasResponse,
        perfil,
        assinaturaAtual,
        mensagens,
        usuariosResponse,
        naoLidas,
      ] = await Promise.all([
        buscarCentralEmail(),
        buscarCaixasEmail(),
        buscarPerfilColaborador(),
        buscarMinhaAssinatura(),
        buscarMensagensPasta(pastaAtiva),
        buscarUsuariosMensagem(),
        buscarContagemMensagensNaoLidas(),
      ]);
      setRemetente({
        nome: perfil.perfil.nome_exibicao || perfil.perfil.nome_completo,
        email: perfil.perfil.email,
      });
      const caixas = caixasResponse?.caixas || [];
      setCaixasEmail(caixas);
      void buscarRemetentesEmail().then(({remetentes})=>{setRemetentesExternos(remetentes);setRemetenteExternoId(atual=>remetentes.some(r=>r.id===atual&&r.habilitado)?atual:remetentes.find(r=>r.habilitado)?.id||"");}).catch(()=>{setRemetentesExternos([]);setRemetenteExternoId("");});
      if (!caixaEmailAtiva && caixas.length) setCaixaEmailAtiva((caixas.find(c=>c.tipo==="INDIVIDUAL")||caixas[0]).id);
      setAssinatura(assinaturaAtual);
      setContatos(Array.isArray(dados?.contatos) ? dados.contatos : []);
      setAnexos(Array.isArray(dados?.anexos) ? dados.anexos : []);
      setHistoricoEmails(
        Array.isArray(dados?.historico)
          ? dados.historico.map(normalizarEmailEnviado)
          : [],
      );
      setMensagensPasta(Array.isArray(mensagens) ? mensagens : []);
      setUsuarios(
        Array.isArray(usuariosResponse?.usuarios)
          ? usuariosResponse.usuarios
          : [],
      );
      setContagemNaoLidas(Number(naoLidas?.unread || 0));
    } catch (cause) {
      setErro(
        userFacingMessage(cause, "Não foi possível carregar a central de e-mail."),
      );
    } finally {
      setCarregando(false);
    }
  }, [caixaEmailAtiva, pastaAtiva]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (!caixaEmailAtiva) return;
    void carregarPasta(pastaAtiva);
  }, [caixaEmailAtiva, carregarPasta, pastaAtiva]);

  useEffect(() => {
    if (configAberta !== "bancarios" && !modoCriacao) return;
    void buscarContasBancariasEmail()
      .then((dados) => setContasBancarias(dados.contas))
      .catch(() => setErro("Não foi possível carregar as contas bancárias."));
  }, [configAberta, modoCriacao]);

  useEffect(() => {
    if (!erro && !sucesso) return;
    const timer = window.setTimeout(() => {
      setErro("");
      setSucesso("");
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [erro, sucesso]);

  const contatosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return contatos;
    return contatos.filter((item) =>
      `${item.nome} ${item.email} ${item.tipo}`.toLowerCase().includes(termo),
    );
  }, [busca, contatos]);

  const anexosSelecionados = useMemo(
    () => anexos.filter((item) => selecionados.includes(item.id)),
    [anexos, selecionados],
  );

  const selecionarContato = (contato: ContatoEmail) => {
    const atuais = destinatario
      .split(";")
      .map((email) => email.trim())
      .filter(Boolean);
    if (
      !atuais.some(
        (email) => email.toLowerCase() === contato.email.toLowerCase(),
      )
    ) {
      setDestinatario([...atuais, contato.email].join("; "));
    }
    setNomeDestinatario(atuais.length === 0 ? contato.nome : "");
  };

  const alternarAnexo = (id: string) => {
    setSelecionados((atual) =>
      atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id],
    );
  };

  const inserirDadosBancarios = (conta: ContaBancariaEmail) => {
    setMensagem((atual) =>
      atual.trim() ? `${atual.trim()}\n\n${conta.texto}` : conta.texto,
    );
  };

  const classificarMensagem = (id: string, categoria: string) => {
    const atual = { ...categoriasMensagem, [id]: categoria };
    if (!categoria) delete atual[id];
    setCategoriasMensagem(atual);
    localStorage.setItem("share-email-categorias", JSON.stringify(atual));
    setSucesso(categoria ? `Mensagem classificada como ${categoria}.` : "Categoria removida.");
  };

  const limparFormulario = () => {
    setAssunto("");
    setMensagem("");
    setDestinatario("");
    setNomeDestinatario("");
    setDestinatarioUsuarioId("");
    setTipoEnvio("email");
    setSelecionados([]);
    setArquivosNovos([]);
    setBusca("");
  };

  const enviar = async () => {
    if (enviando) return false;
    if (!(tipoEnvio === "interno" ? destinatarioUsuarioId : destinatario.trim()) || !assunto.trim() || !mensagem.trim()) {
      setErro("Informe destinatário, assunto e mensagem.");
      setSucesso("");
      return false;
    }

    if(tipoEnvio==="email"&&!remetenteExterno?.habilitado){setErro("Selecione um remetente autorizado.");return false;}
    setEnviando(true);
    setErro("");
    setSucesso("");
    setToast({
      status: "sending",
      message:
        tipoEnvio === "email" ? "Enviando e-mail..." : "Enviando mensagem...",
    });

    try {
      const destinatarios = destinatario
        .split(";")
        .map((email) => email.trim())
        .filter(Boolean);
      if (tipoEnvio === "interno") {
        if (!destinatarioUsuarioId) {
          setToast(null);
          setErro("Selecione um usuário destinatário.");
          setEnviando(false);
          return false;
        }
        const usuarioDestino = usuarios.find((item) => item.id === destinatarioUsuarioId);
        const caixa = caixasEmail.find((item) => item.id === caixaEmailAtiva) || caixasEmail[0];
        if (caixa && usuarioDestino?.email && !arquivosNovos.length) {
          await enviarMensagemCentralEmail({ caixa_id: caixa.id, para: [usuarioDestino.email], assunto: assunto.trim(), texto: mensagem.trim() });
        } else {
          await enviarMensagemInterna({ destinatario_id: destinatarioUsuarioId, assunto: assunto.trim(), conteudo: mensagem.trim(), arquivos: arquivosNovos });
        }
      } else
        await enviarEmailCliente({
          remetente_id:remetenteExternoId,
          destinatarios,
          assunto: assunto.trim(),
          mensagem: mensagem.trim(),
          anexos: anexosSelecionados.map(({ id }) => id),
          arquivos: arquivosNovos,
          nome_destinatario: nomeDestinatario || undefined,
        });

      setSucesso(
        tipoEnvio === "interno"
          ? "Mensagem interna enviada para o inbox do usuário."
          : `E-mail enviado com sucesso para ${destinatarios.join(", ")}.`,
      );
      setToast({
        status: "sent",
        message: tipoEnvio === "email" ? "Enviado" : "Mensagem enviada",
      });
      window.setTimeout(() => setToast(null), 1400);
      return true;
    } catch (cause) {
      setToast(null);
      setErro(
        userFacingMessage(cause, "Não foi possível enviar o e-mail."),
      );
      setEnviando(false);
      return false;
    }
  };

  const mensagensFiltradas = useMemo(() => {
    const termo = buscaGeral.trim().toLowerCase();
    if (!termo) return mensagensPasta;
    return mensagensPasta.filter((item) =>
      `${item.assunto || ""} ${item.conteudo} ${item.remetente_nome} ${item.destinatario_nome}`
        .toLowerCase()
        .includes(termo),
    );
  }, [mensagensPasta, buscaGeral]);
  const mensagensVisiveis = useMemo(
    () =>
      categoriaAtiva
        ? mensagensFiltradas.filter(
            (item) => categoriasMensagem[item.id] === categoriaAtiva,
          )
        : mensagensFiltradas,
    [mensagensFiltradas, categoriaAtiva, categoriasMensagem],
  );

  const atualizarMensagem = async (
    id: string,
    estado: Parameters<typeof alterarEstadoMensagem>[1],
    mensagemSucesso: string,
  ) => {
    try {
      const item=mensagensPasta.find(m=>m.id===id) as (MensagemInterna & {origem_central?:string})|undefined;
      if(item?.origem_central) await alterarEstadoCentralEmail(id,estado);
      else await alterarEstadoMensagem(id, estado);
      setMensagemInternaSelecionada((atual) =>
        atual?.id === id ? { ...atual, ...estado } : atual,
      );
      setSucesso(mensagemSucesso);
      await Promise.all([
        carregarPasta(),
        buscarContagemMensagensNaoLidas().then(({ unread }) =>
          setContagemNaoLidas(unread),
        ),
      ]);
    } catch (cause) {
      setErro(
        userFacingMessage(cause, "Não foi possível atualizar a mensagem."),
      );
    }
  };

  const abrirAnexoMensagem = async (
    mensagemId: string,
    anexoId: string,
    nomeArquivo: string,
  ) => {
    try {
      const blob = await baixarAnexoMensagem(mensagemId, anexoId);
      const url = URL.createObjectURL(blob);
      setAnexoVisualizado({
        nome: nomeArquivo,
        tipo: blob.type || "application/pdf",
        url,
      });
    } catch (cause) {
      setErro(
        userFacingMessage(cause, "Não foi possível abrir o anexo."),
      );
    }
  };

  const abrirAnexoEmail = async (
    email: EmailEnviado,
    indice: number,
    nomeArquivo: string,
  ) => {
    try {
      const blob = await baixarAnexoEmailEnviado(email.id, indice);
      const url = URL.createObjectURL(blob);
      setAnexoVisualizado({
        nome: nomeArquivo,
        tipo: blob.type || "application/octet-stream",
        url,
      });
    } catch (cause) {
      setErro(
        userFacingMessage(cause, "Não foi possível abrir o anexo do e-mail."),
      );
    }
  };

  const pastasMenu: Array<{
    id: PastaMensagem;
    label: string;
    icon: typeof Inbox;
  }> = [
    { id: "inbox", label: "Caixa de entrada", icon: Inbox },
    { id: "favoritas", label: "Favoritas", icon: Star },
    { id: "enviadas", label: "Enviados", icon: Send },
    { id: "nao-lidas", label: "Não lidas", icon: AlertCircle },
    { id: "arquivo", label: "Arquivo", icon: Archive },
  ];
  const pastaAtual = pastasMenu.find((item) => item.id === pastaAtiva)!;
  const historicoFiltrado = historicoEmails.filter((email) =>
    `${email.assunto || ""} ${email.destinatarios.join(" ")} ${email.mensagem || ""}`
      .toLowerCase()
      .includes(buscaGeral.trim().toLowerCase()),
  );
  const autorSelecionado = mensagemInternaSelecionada
    ? usuarios.find((u) => u.id === mensagemInternaSelecionada.remetente_id)
    : undefined;
  const destinatarioSelecionado = mensagemInternaSelecionada
    ? usuarios.find((u) => u.id === mensagemInternaSelecionada.destinatario_id)
    : undefined;
  const nomeAutor =
    mensagemInternaSelecionada?.remetente_nome ||
    autorSelecionado?.nome ||
    (mensagemInternaSelecionada?.papel === "remetente"
      ? remetente?.nome
      : undefined) ||
    "Remetente não informado";
  const emailAutor =
    autorSelecionado?.email ||
    (mensagemInternaSelecionada?.papel === "remetente"
      ? remetente?.email
      : undefined) ||
    (
      mensagemInternaSelecionada as
        | (MensagemInterna & { remetente_email?: string })
        | null
    )?.remetente_email;

  const temSelecionada = Boolean(
    mensagemInternaSelecionada || emailEnviadoSelecionado,
  );
  const abrirPasta = (pasta: PastaMensagem) => {
    setPastaAtiva(pasta);
    setConfigAberta(null);
    setCategoriaAtiva(null);
    setMensagemInternaSelecionada(null);
    setEmailEnviadoSelecionado(null);
  };
  const escrever = () => {
    limparFormulario();
    setModoCriacao(true);
    void buscarMinhaAssinatura()
      .then(setAssinatura)
      .catch(() => undefined);
  };

  // As mensagens externas enviadas não têm classificação na API atual.
  const historicoVisivel = categoriaAtiva ? [] : historicoFiltrado;
  const abrirEmailEnviado = (email: EmailEnviado) => {
    setEmailEnviadoSelecionado(email);
    setMensagemInternaSelecionada(null);
  };
  const abrirMensagem = (item: MensagemInterna) => {
    setMensagemInternaSelecionada(item);
    setEmailEnviadoSelecionado(null);
    if (!item.lida && item.papel === "destinatario") void atualizarMensagem(item.id, { lida: 1 }, "");
  };
  const fecharLeitura = () => {
    setMensagemInternaSelecionada(null);
    setEmailEnviadoSelecionado(null);
  };
  const ordemMensagens = [
    ...(pastaAtiva === "enviadas" ? historicoVisivel.map((email) => ({ chave: `e-${email.id}`, abrir: () => abrirEmailEnviado(email) })) : []),
    ...mensagensVisiveis.map((item) => ({ chave: `i-${item.id}`, abrir: () => abrirMensagem(item) })),
  ];
  const chaveAtual = mensagemInternaSelecionada ? `i-${mensagemInternaSelecionada.id}` : `e-${emailEnviadoSelecionado?.id}`;
  const indiceAtual = ordemMensagens.findIndex((item) => item.chave === chaveAtual);
  const navegarMensagem = (direcao: number) => ordemMensagens[indiceAtual + direcao]?.abrir();
  const responder = () => {
    const item = mensagemInternaSelecionada;
    if (!item || item.papel !== "destinatario") return;
    limparFormulario();
    const central=item as MensagemInterna & {origem_central?:string;caixa_central_id?:string;remetente_email?:string};
    if(central.origem_central==="INBOUND"){
      setTipoEnvio("email"); setDestinatario(central.remetente_email||""); setRemetenteExternoId(central.caixa_central_id||"");
    } else {
      setTipoEnvio("interno"); setDestinatarioUsuarioId(item.remetente_id); setDestinatario(emailAutor||nomeAutor);
    }
    setAssunto(/^re:/i.test(item.assunto || "") ? item.assunto || "" : `Re: ${item.assunto || "(Sem assunto)"}`);
    setMensagem(`\n\n— Mensagem original —\n${item.conteudo || ""}`);
    setModoCriacao(true);
  };
  const encaminhar = () => {
    const item = mensagemInternaSelecionada;
    const externo = emailEnviadoSelecionado;
    if (!item && !externo) return;
    limparFormulario();
    if (item) setTipoEnvio("interno");
    const titulo = item?.assunto || externo?.assunto || "(Sem assunto)";
    setAssunto(/^enc:/i.test(titulo) ? titulo : `Enc: ${titulo}`);
    setMensagem(`\n\n— Mensagem encaminhada —\nDe: ${item ? nomeAutor : remetente?.nome || "Você"}\nAssunto: ${titulo}\n\n${item?.conteudo ?? externo?.mensagem ?? ""}`);
    setModoCriacao(true);
  };

  return (
    <div className="email-central">
      {toast && <EmailToast toast={toast} onDone={() => setToast(null)} />}
      <h1 className="sr-only">Central de e-mail</h1>
      {!modoCriacao && (erro || sucesso) && (
        <div
          role={erro ? "alert" : "status"}
          className={`email-aviso ${erro ? "email-aviso--erro" : "email-aviso--sucesso"}`}
        >
          {erro ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{erro || sucesso}</span>
        </div>
      )}

      <div className={`email-corpo ${menuRecolhido ? "email-corpo--menu-recolhido" : ""}`}>
        <aside
          className={`email-menu ${menuRecolhido ? "email-menu--recolhido" : ""}`}
          aria-label="Pastas e configurações de e-mail"
        >
          <div className="email-menu-topo">
            <button
              type="button"
              onClick={() => setMenuRecolhido((atual) => !atual)}
              aria-label={menuRecolhido ? "Expandir menu de e-mail" : "Recolher menu de e-mail"}
              aria-expanded={!menuRecolhido}
              className="email-recolher"
            >
              {menuRecolhido ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
          <Button type="button" onClick={escrever} className="email-escrever" aria-label="Novo e-mail">
            <PenLine size={17} /> <span className="email-rotulo">Novo e-mail</span>
          </Button>
          <nav aria-label="Pastas de mensagens" className="space-y-1">
            {pastasMenu.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => abrirPasta(id)}
                aria-current={
                  !configAberta && pastaAtiva === id ? "page" : undefined
                }
                className={`email-item-menu ${!configAberta && pastaAtiva === id ? "is-active" : ""}`}
              >
                <Icon size={17} />
                <span className="email-rotulo flex-1 text-left">{label}</span>
                {id === "inbox" && contagemNaoLidas > 0 && (
                  <span className="email-contador">{contagemNaoLidas}</span>
                )}
              </button>
            ))}
          </nav>
          {caixasEmail.length > 0 && (
            <div className="email-menu-secao">
              <p className="email-legenda">Caixas</p>
              {caixasEmail.map((caixa) => (
                <button
                  key={caixa.id}
                  type="button"
                  onClick={() => { setCaixaEmailAtiva(caixa.id); setConfigAberta(null); }}
                  aria-pressed={caixaEmailAtiva === caixa.id}
                  className={`email-item-menu ${caixaEmailAtiva === caixa.id ? "is-active" : ""}`}
                  title={caixa.endereco}
                >
                  {caixa.tipo === "COMPARTILHADA" ? <Building2 size={17} /> : <UserRound size={17} />}
                  <span className="email-rotulo flex-1 text-left">{caixa.tipo === "COMPARTILHADA" ? caixa.nome : "Minha caixa"}</span>
                </button>
              ))}
            </div>
          )}
          <div className="email-menu-secao">
            <p className="email-legenda">Categorias</p>
            {[
              ["Financeiro", "financeiro"],
              ["Operacional", "operacional"],
              ["Urgente", "urgente"],
            ].map(([categoria, cor]) => (
              <button
                key={categoria}
                type="button"
                onClick={() => {
                  setConfigAberta(null);
                  fecharLeitura();
                  setCategoriaAtiva(categoriaAtiva === categoria ? null : categoria);
                }}
                aria-pressed={categoriaAtiva === categoria}
                className={`email-item-menu ${categoriaAtiva === categoria ? "is-active" : ""}`}
              >
                <span className={`email-categoria-ponto ${cor}`} />
                <span className="email-rotulo">{categoria}</span>
              </button>
            ))}
          </div>
          <div className="email-menu-config">
            <p className="email-legenda">Configurações</p>
            <button
              type="button"
              onClick={() => setConfigAberta("assinatura")}
              className={`email-item-menu ${configAberta === "assinatura" ? "is-active" : ""}`}
            >
              <Settings size={17} /> <span className="email-rotulo">Minha assinatura</span>
            </button>
            <button
              type="button"
              onClick={() => setConfigAberta("bancarios")}
              className={`email-item-menu ${configAberta === "bancarios" ? "is-active" : ""}`}
            >
              <Landmark size={17} /> <span className="email-rotulo">Contas bancárias</span>
            </button>
          </div>
        </aside>

        <section
          className={`email-painel ${temSelecionada ? "tem-selecao" : ""} ${configAberta ? "tem-configuracao" : ""}`}
          aria-label="Central de mensagens"
        >
          {!configAberta && (
            <div className="email-lista">
              <div className="email-lista-toolbar">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Pesquisar mensagens</span>
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    value={buscaGeral}
                    onChange={(e) => setBuscaGeral(e.target.value)}
                    placeholder="Buscar mensagens..."
                    className="h-10 pl-9 text-xs"
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void carregar()}
                  disabled={carregando}
                  aria-label="Atualizar mensagens"
                  title="Atualizar mensagens"
                >
                  <RefreshCw
                    size={16}
                    className={carregando ? "animate-spin" : ""}
                  />
                </Button>
              </div>
              <div className="email-lista-contexto">
                <h2 className="text-sm font-semibold">{pastaAtual.label}</h2>
                <span className="text-xs text-muted-foreground">
                  {pastaAtiva === "enviadas"
                    ? historicoVisivel.length + mensagensVisiveis.length
                    : mensagensVisiveis.length}
                </span>
              </div>
              <div className="email-navegacao-mobile">
                <label className="sr-only" htmlFor="email-pasta-mobile">
                  Pasta de mensagens
                </label>
                <select
                  id="email-pasta-mobile"
                  className="campo"
                  value={pastaAtiva}
                  onChange={(e) => abrirPasta(e.target.value as PastaMensagem)}
                >
                  {pastasMenu.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <label className="sr-only" htmlFor="email-categoria-mobile">
                  Categoria
                </label>
                <select
                  id="email-categoria-mobile"
                  className="campo"
                  value={categoriaAtiva || ""}
                  onChange={(e) => setCategoriaAtiva(e.target.value || null)}
                >
                  <option value="">Todas as categorias</option>
                  <option>Financeiro</option>
                  <option>Operacional</option>
                  <option>Urgente</option>
                </select>
                <Button type="button" variant="ghost" size="icon" title="Configurações" aria-label="Configurações" onClick={() => setConfigAberta("assinatura")}><Settings size={18} /></Button>
                <Button type="button" size="icon" title="Novo e-mail" aria-label="Novo e-mail" onClick={escrever}><PenLine size={17} /></Button>
              </div>
              {categoriaAtiva && (
                <div className="flex items-center justify-between border-b border-border bg-primary/5 px-4 py-2 text-xs text-primary">
                  <span>{categoriaAtiva}</span>
                  <button
                    type="button"
                    aria-label="Limpar filtro de categoria"
                    onClick={() => setCategoriaAtiva(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className="email-lista-scroll" aria-busy={carregando}>
                {carregando ? (
                  <div className="email-vazio" role="status">
                    <Loader2 size={24} className="animate-spin text-primary" />
                    <p>Carregando mensagens...</p>
                  </div>
                ) : mensagensVisiveis.length === 0 && (pastaAtiva !== "enviadas" || historicoVisivel.length === 0) ? (
                  <div className="email-vazio">
                    <Inbox size={28} />
                    <p>Nenhuma mensagem encontrada.</p>
                    <span>{buscaGeral || categoriaAtiva ? "Tente outra busca ou categoria." : "As mensagens desta pasta aparecerão aqui."}</span>
                  </div>
                ) : (
                  <>
                    {pastaAtiva === "enviadas" && historicoVisivel.map((email) => (
                      <LinhaEmail key={`externo-${email.id}`}
                        nome={`Para: ${email.destinatarios.join(", ") || "Não informado"}`}
                        assunto={email.assunto || "(Sem assunto)"}
                        texto={email.mensagem || "Sem texto"}
                        data={email.email_enviado_em || email.criado_em}
                        selecionada={emailEnviadoSelecionado?.id === email.id}
                        anexos={email.quantidade_anexos || 0}
                        status={rotuloStatusEmail(email.status)}
                        onClick={() => abrirEmailEnviado(email)}
                      />
                    ))}
                    {mensagensVisiveis.map((item) => (
                      <LinhaEmail key={`interno-${item.id}`}
                        nome={(item.papel === "remetente" ? item.destinatario_nome || item.destinatario_id : item.remetente_nome || item.remetente_id) || "Não informado"}
                        assunto={item.assunto || "(Sem assunto)"}
                        texto={item.conteudo || ""}
                        data={item.criado_em}
                        selecionada={mensagemInternaSelecionada?.id === item.id}
                        naoLida={!item.lida && item.papel === "destinatario"}
                        favorita={Boolean(item.favorita)}
                        anexos={item.anexos?.length || 0}
                        status={categoriasMensagem[item.id]}
                        onClick={() => abrirMensagem(item)}
                      />
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          <div className="email-leitura">
            {configAberta ? (
              <div className="email-configuracao">
                <header className="email-leitura-cabecalho">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfigAberta(null)}
                    className="w-fit gap-2"
                  >
                    <ArrowLeft size={15} /> Voltar às mensagens
                  </Button>
                  <div className="email-config-tabs">
                    <Button type="button" variant={configAberta === "assinatura" ? "default" : "outline"} onClick={() => setConfigAberta("assinatura")}>Minha assinatura</Button>
                    <Button type="button" variant={configAberta === "bancarios" ? "default" : "outline"} onClick={() => setConfigAberta("bancarios")}>Contas bancárias</Button>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold">
                    {configAberta === "assinatura"
                      ? "Minha assinatura"
                      : "Contas bancárias"}
                  </h2>
                </header>
                <div className="email-leitura-scroll">
                  {configAberta === "assinatura" ? (
                    <MinhaAssinaturaEmail embedded />
                  ) : (
                    <ConfiguracaoContasBancarias
                      contas={contasBancarias}
                      onSaved={() => {
                        void buscarContasBancariasEmail().then((dados) =>
                          setContasBancarias(dados.contas),
                        );
                      }}
                    />
                  )}
                </div>
              </div>
            ) : temSelecionada ? (
              <>
                <div className="email-acoes-leitura" aria-label="Ações da mensagem">
                  <AcaoEmail className="email-voltar" rotulo="Voltar à lista" icone={ArrowLeft} onClick={fecharLeitura} />
                  {mensagemInternaSelecionada?.papel === "destinatario" && <AcaoEmail rotulo="Responder" icone={Reply} onClick={responder} />}
                  <AcaoEmail rotulo="Encaminhar" icone={Forward} onClick={encaminhar} />
                  {mensagemInternaSelecionada && <>
                    <span className="email-acao-divisor" />
                    <AcaoEmail rotulo={mensagemInternaSelecionada.favorita ? "Remover dos favoritos" : "Favoritar"} icone={Star} ativo={Boolean(mensagemInternaSelecionada.favorita)} onClick={() => void atualizarMensagem(mensagemInternaSelecionada.id, { favorita: mensagemInternaSelecionada.favorita ? 0 : 1 }, "Favorito atualizado.")} />
                    <AcaoEmail rotulo={mensagemInternaSelecionada.arquivada ? "Desarquivar" : "Arquivar"} icone={Archive} onClick={() => void atualizarMensagem(mensagemInternaSelecionada.id, { arquivada: mensagemInternaSelecionada.arquivada ? 0 : 1 }, "Arquivo atualizado.")} />
                    <AcaoEmail rotulo={mensagemInternaSelecionada.lida ? "Marcar como não lida" : "Marcar como lida"} icone={Eye} onClick={() => void atualizarMensagem(mensagemInternaSelecionada.id, { lida: mensagemInternaSelecionada.lida ? 0 : 1 }, mensagemInternaSelecionada.lida ? "" : "Estado de leitura atualizado.")} />
                    <AcaoEmail rotulo="Excluir" icone={Trash2} className="email-acao-perigo" onClick={() => { if (window.confirm("Excluir esta mensagem?")) void atualizarMensagem(mensagemInternaSelecionada.id, { excluida: 1 }, "Mensagem excluída."); }} />
                  </>}
                  <div className="email-acoes-direita">
                    {mensagemInternaSelecionada && <details className="email-mais-opcoes">
                      <summary title="Mais opções"><MoreHorizontal size={18} /><span>Mais opções</span></summary>
                      <div className="email-opcoes-popover">
                        <label htmlFor="email-classificacao">Categoria</label>
                        <select id="email-classificacao" className="campo" value={categoriasMensagem[mensagemInternaSelecionada.id] || ""} onChange={(e) => classificarMensagem(mensagemInternaSelecionada.id, e.target.value)}>
                          <option value="">Sem categoria</option><option>Financeiro</option><option>Operacional</option><option>Urgente</option>
                        </select>
                      </div>
                    </details>}
                    <AcaoEmail rotulo="Mensagem anterior" icone={ChevronLeft} disabled={indiceAtual <= 0} onClick={() => navegarMensagem(-1)} />
                    <AcaoEmail rotulo="Próxima mensagem" icone={ChevronRight} disabled={indiceAtual < 0 || indiceAtual >= ordemMensagens.length - 1} onClick={() => navegarMensagem(1)} />
                  </div>
                </div>
                <div className="email-leitura-scroll" key={mensagemInternaSelecionada ? `i-${mensagemInternaSelecionada.id}` : `e-${emailEnviadoSelecionado?.id}`}>
                  <article className="email-documento">
                    <header className="email-leitura-cabecalho">
                      <IdentidadeEmail nome={mensagemInternaSelecionada ? nomeAutor : remetente?.nome || "Você"}
                        email={mensagemInternaSelecionada ? emailAutor : remetente?.email}
                        destinatario={mensagemInternaSelecionada ? [mensagemInternaSelecionada.destinatario_nome || destinatarioSelecionado?.nome, destinatarioSelecionado?.email].filter(Boolean).join(" · ") || "Não informado" : emailEnviadoSelecionado?.destinatarios.join(", ") || "Não informado"}
                        data={mensagemInternaSelecionada ? mensagemInternaSelecionada.criado_em : emailEnviadoSelecionado?.email_enviado_em || emailEnviadoSelecionado?.criado_em || null}
                      />
                      <h2 className="email-assunto">{mensagemInternaSelecionada?.assunto || emailEnviadoSelecionado?.assunto || "(Sem assunto)"}</h2>
                      {emailEnviadoSelecionado && <span className="email-etiqueta">{rotuloStatusEmail(emailEnviadoSelecionado.status)}</span>}
                      {mensagemInternaSelecionada && categoriasMensagem[mensagemInternaSelecionada.id] && <span className="email-etiqueta">{categoriasMensagem[mensagemInternaSelecionada.id]}</span>}
                    </header>
                    <div className="email-texto">{mensagemInternaSelecionada?.conteudo ?? emailEnviadoSelecionado?.mensagem ?? "(Sem texto registrado.)"}</div>
                    {!!mensagemInternaSelecionada?.anexos?.length && <section className="email-anexos-leitura">
                      <h3 className="email-legenda">Anexos ({mensagemInternaSelecionada.anexos.length})</h3>
                      <div className="email-anexos-grid">{mensagemInternaSelecionada.anexos.map((anexo) => <ArquivoEmail key={anexo.id} nome={anexo.nome_arquivo} onClick={() => void abrirAnexoMensagem(mensagemInternaSelecionada.id, anexo.id, anexo.nome_arquivo)} />)}</div>
                    </section>}
                    {!!emailEnviadoSelecionado?.anexos_detalhes?.length && <section className="email-anexos-leitura">
                      <h3 className="email-legenda">Anexos ({emailEnviadoSelecionado.anexos_detalhes.length})</h3>
                      <div className="email-anexos-grid">{emailEnviadoSelecionado.anexos_detalhes.map((anexo, indice) => <ArquivoEmail key={`${anexo.nome_arquivo}-${indice}`} nome={anexo.nome_arquivo} onClick={() => void abrirAnexoEmail(emailEnviadoSelecionado, indice, anexo.nome_arquivo)} />)}</div>
                    </section>}
                    <div className="email-resposta">
                      <Reply size={17} aria-hidden="true" />
                      <span>{mensagemInternaSelecionada?.papel === "destinatario" && <><button type="button" onClick={responder}>Responder</button> ou </>}<button type="button" onClick={encaminhar}>Encaminhar</button> esta mensagem.</span>
                    </div>
                  </article>
                </div>
              </>
            ) : (
              <div className="email-vazio email-vazio-leitura">
                <p className="max-w-xs text-sm leading-6">
                  Selecione uma mensagem para ler ou escreva um novo e-mail.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={escrever}
                  className="mt-2 gap-2"
                >
                  <PenLine size={15} /> Escrever mensagem
                </Button>
              </div>
            )}
          </div>
        </section>
      </div>

      <Dialog open={modoCriacao} onOpenChange={(open) => { if (!enviando) setModoCriacao(open); }}>
        <DialogContent
          className="email-compositor !flex !max-w-3xl !flex-col !gap-0 !overflow-hidden !rounded-2xl !p-0"
          aria-describedby="email-compositor-descricao"
        >
          <DialogHeader className="email-compositor-cabecalho !space-y-1 !text-left">
            <DialogTitle className="text-lg font-semibold">
              Nova mensagem
            </DialogTitle>
            <p
              id="email-compositor-descricao"
              className="text-xs text-muted-foreground"
            >
              De: {tipoEnvio==="email" ? remetenteExterno?.from || "Selecione um remetente" : remetente?.email || "seu e-mail"}
            </p>
          </DialogHeader>
          <div className="email-compositor-scroll">
            {erro && (
              <TransientNotice status="error"><div role="alert" className="email-aviso email-aviso--erro mb-4">
                <XCircle size={16} />
                <span>{erro}</span>
              </div></TransientNotice>
            )}
            <div
              role="group"
              aria-label="Tipo de mensagem"
              className="email-tipo-envio"
            >
              <button
                type="button"
                aria-pressed={tipoEnvio === "email"}
                onClick={() => {
                  setTipoEnvio("email");
                  setDestinatarioUsuarioId("");
                  setDestinatario("");
                }}
                className={tipoEnvio === "email" ? "is-active" : ""}
              >
                <Mail size={14} /> E-mail externo
              </button>
              <button
                type="button"
                aria-pressed={tipoEnvio === "interno"}
                onClick={() => {
                  setTipoEnvio("interno");
                  setDestinatario("");
                  setNomeDestinatario("");
                }}
                className={tipoEnvio === "interno" ? "is-active" : ""}
              >
                <UserRound size={14} /> Mensagem interna
              </button>
            </div>
            {tipoEnvio==="email"&&<div className="email-campo"><label htmlFor="email-remetente" className="email-rotulo">De</label><select id="email-remetente" className="campo" value={remetenteExternoId} onChange={e=>setRemetenteExternoId(e.target.value)} disabled={enviando}><option value="">Selecione o remetente</option>{remetentesExternos.map(r=><option key={r.id} value={r.id} disabled={!r.habilitado}>{r.nome} — {r.endereco}{!r.habilitado?" (aguardando ativação)":""}</option>)}</select>{remetenteExterno&&<p className="text-xs text-muted-foreground">Envio: {remetenteExterno.from} · Respostas: {remetenteExterno.destino==="ZOHO"?"Zoho":"Central de E-mail"} ({remetenteExterno.reply_to})</p>}</div>}
            <div className="email-campo">
              <label
                className="email-rotulo"
                htmlFor={
                  tipoEnvio === "email" ? "email-destinatario" : undefined
                }
              >
                Para
              </label>
              {tipoEnvio === "interno" ? (
                <SearchableCombobox
                  items={usuarios.map((usuario) => ({
                    id: usuario.id,
                    label: `${usuario.nome} · ${usuario.email}`,
                    search: `${usuario.nome} ${usuario.email} ${usuario.departamento || ""}`,
                  }))}
                  value={destinatarioUsuarioId}
                  onChange={(id, label) => {
                    const usuario = usuarios.find((item) => item.id === id);
                    setDestinatarioUsuarioId(id);
                    setDestinatario(usuario?.email || label);
                  }}
                  placeholder="Busque usuário corporativo..."
                  searchPlaceholder="Digite nome..."
                  emptyMessage="Usuário não encontrado."
                />
              ) : (
                <>
                  <Input
                    id="email-destinatario"
                    value={destinatario}
                    onChange={(e) => {
                      setDestinatario(e.target.value);
                      setNomeDestinatario("");
                    }}
                    placeholder="nome@empresa.com; outro@empresa.com"
                    className="h-11 text-sm"
                  />
                  <SeletorContatoEmail
                    contatos={contatosFiltrados}
                    busca={busca}
                    emailSelecionado={destinatario}
                    onBusca={setBusca}
                    onSelecionar={selecionarContato}
                  />
                </>
              )}
            </div>
            <div className="email-campo">
              <label className="email-rotulo" htmlFor="email-assunto">
                Assunto
              </label>
              <Input
                id="email-assunto"
                value={assunto}
                onChange={(e) => setAssunto(e.target.value)}
                placeholder="Assunto da mensagem"
                className="h-11 text-sm"
              />
            </div>
            <div className="email-campo">
              <label className="email-rotulo" htmlFor="email-conteudo">
                Mensagem
              </label>
              <Textarea
                id="email-conteudo"
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Escreva sua mensagem..."
                rows={8}
                className="min-h-[200px] resize-y text-sm leading-7"
              />
            </div>
            {tipoEnvio === "email" && contasBancarias.length > 0 && (
              <section className="email-bancos">
                <p className="email-rotulo">
                  <Landmark size={14} /> Inserir dados bancários
                </p>
                <div className="flex flex-wrap gap-2">
                  {contasBancarias.map((conta) => (
                    <Button
                      key={conta.id}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => inserirDadosBancarios(conta)}
                      className="gap-2 text-xs"
                    >
                      <Building2 size={13} />
                      {conta.banco}
                    </Button>
                  ))}
                </div>
              </section>
            )}
            {tipoEnvio === "email" && assinatura && (
              <section className="email-assinatura">
                <p className="email-legenda">Assinatura automática</p>
                <div className="flex flex-wrap items-center gap-4">
                  <img
                    src={assinatura.logo_url || logoShare}
                    alt="Share Brasil"
                    className="h-auto max-h-14 w-28 object-contain"
                  />
                  <div className="min-w-0 text-xs leading-5 text-muted-foreground">
                    <strong className="block text-sm font-semibold text-foreground">
                      {assinatura.nome || "Nome"}
                    </strong>
                    {assinatura.cargo && <p>{assinatura.cargo}</p>}
                    {assinatura.telefone && <p>{assinatura.telefone}</p>}
                    {assinatura.email && <p>{assinatura.email}</p>}
                    {assinatura.endereco && <p>{assinatura.endereco}</p>}
                  </div>
                </div>
              </section>
            )}
          </div>
          <DialogFooter className="email-compositor-rodape !flex-col !items-stretch !gap-3 !space-x-0">
            <AnexosEmail
              anexos={tipoEnvio === "email" ? anexos : []}
              selecionados={tipoEnvio === "email" ? selecionados : []}
              onAlternar={alternarAnexo}
              arquivosNovos={arquivosNovos}
              onAdicionarArquivos={(novos) =>
                setArquivosNovos((prev) => [...prev, ...novos])
              }
              onRemoverArquivo={(idx) =>
                setArquivosNovos((prev) => prev.filter((_, i) => i !== idx))
              }
            />
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  limparFormulario();
                  setModoCriacao(false);
                }}
                disabled={enviando}
                className="gap-2 text-muted-foreground"
              >
                <Trash2 size={15} /> Descartar
              </Button>
              <SendButton
                disabled={enviando}
                onSend={enviar}
                onComplete={() => { limparFormulario(); setModoCriacao(false); setEnviando(false); void carregar(); }}
                labels={{ send: "Enviar", sending: "Enviando", sent: "Enviado" }}
                className="min-w-28 justify-center"
              />
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {anexoVisualizado && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              URL.revokeObjectURL(anexoVisualizado.url);
              setAnexoVisualizado(null);
            }
          }}
        >
          <DialogContent
            className="!flex h-[min(90dvh,900px)] !max-w-5xl !flex-col !gap-0 !overflow-hidden !p-0"
            aria-describedby={undefined}
          >
            <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left">
              <DialogTitle className="truncate text-sm font-semibold">
                {anexoVisualizado.nome}
              </DialogTitle>
            </DialogHeader>
            <div className="min-h-0 flex-1 bg-muted/30 p-3">
              {anexoVisualizado.tipo.includes("pdf") ? (
                <iframe
                  title={anexoVisualizado.nome}
                  src={anexoVisualizado.url}
                  className="h-full w-full rounded-lg bg-white"
                />
              ) : anexoVisualizado.tipo.startsWith("image/") ? (
                <img
                  src={anexoVisualizado.url}
                  alt={anexoVisualizado.nome}
                  className="mx-auto h-full max-w-full rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-5 text-sm text-muted-foreground">
                  Este tipo de arquivo não possui pré-visualização. Use o
                  download para abrir no aplicativo compatível.
                </div>
              )}
            </div>
            <DialogFooter className="border-t border-border p-3">
              <a
                href={anexoVisualizado.url}
                download={anexoVisualizado.nome}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                <Download size={14} /> Baixar arquivo
              </a>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function EmailToast({
  toast,
  onDone,
}: {
  toast: ToastData;
  onDone: () => void;
}) {
  const isSent = toast.status === "sent";
  return (
    <div
      className={`fixed bottom-6 right-6 z-[60] flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl ${isSent ? "border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950 dark:text-emerald-200" : "border-sky-600/40 bg-sky-50 text-sky-900 dark:border-sky-400/30 dark:bg-sky-950 dark:text-sky-200"}`}
      role="status"
      aria-live="polite"
      onAnimationEnd={() => {
        if (isSent) onDone();
      }}
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full ${isSent ? "bg-emerald-500 text-white" : "bg-sky-500 text-white"}`}
      >
        {isSent ? (
          <Check size={12} />
        ) : (
          <Loader2 size={11} className="animate-spin" />
        )}
      </span>
      <span>{toast.message}</span>
    </div>
  );
}

function IdentidadeEmail({ nome, email, destinatario, data }: { nome: string; email?: string; destinatario: string; data: string | null }) {
  const iniciais = nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0].toUpperCase()).join("") || "?";
  return (
    <div className="email-identidade">
      <span className="email-avatar" aria-hidden="true">{iniciais}</span>
      <div className="email-identidade-dados">
        <p className="email-remetente-nome">{nome}</p>
        {email && <a className="email-remetente-endereco" href={`mailto:${email}`}>{email}</a>}
        <details className="email-destinatarios">
          <summary>Para: <span>{destinatario}</span></summary>
          <dl><dt>De</dt><dd>{nome}{email ? ` <${email}>` : ""}</dd><dt>Para</dt><dd>{destinatario}</dd></dl>
        </details>
      </div>
      <time className="email-data-leitura"><span>{dataBr(data)}</span><span>{horaBr(data)}</span></time>
    </div>
  );
}

function dataLista(valor: string | null) {
  if (!valor) return "—";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "—";
  const hoje = new Date();
  if (data.toDateString() === hoje.toDateString()) return horaBr(valor);
  hoje.setDate(hoje.getDate() - 1);
  if (data.toDateString() === hoje.toDateString()) return "Ontem";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", ...(data.getFullYear() !== new Date().getFullYear() ? { year: "2-digit" } : {}) });
}

function LinhaEmail({ nome, assunto, texto, data, selecionada, naoLida, favorita, anexos, status, onClick }: {
  nome: string; assunto: string; texto: string; data: string | null; selecionada: boolean; naoLida?: boolean; favorita?: boolean; anexos: number; status?: string; onClick: () => void;
}) {
  return <button type="button" aria-pressed={selecionada} className={`email-mensagem ${selecionada ? "is-selected" : ""} ${naoLida ? "nao-lida" : ""}`} onClick={onClick}>
    <div className="email-mensagem-topo"><span className="email-mensagem-nome">{naoLida && <span className="email-nao-lida" aria-label="Não lida" />}{nome}</span><time>{dataLista(data)}</time></div>
    <p className="email-mensagem-assunto">{assunto}</p>
    <p className="email-mensagem-previa">{texto.replace(/\s+/g, " ").trim() || "Sem texto"}</p>
    {(favorita || anexos > 0 || status) && <div className="email-mensagem-meta">{favorita && <Star size={12} className="email-favorita" />}{anexos > 0 && <span><Paperclip size={12} /> {anexos}</span>}{status && <span className="email-etiqueta">{status}</span>}</div>}
  </button>;
}

function AcaoEmail({ rotulo, icone: Icon, onClick, ativo, disabled, className = "" }: { rotulo: string; icone: typeof Reply; onClick: () => void; ativo?: boolean; disabled?: boolean; className?: string }) {
  return <button type="button" className={`email-acao ${className}`} aria-label={rotulo} title={rotulo} aria-pressed={ativo} disabled={disabled} onClick={onClick}><Icon size={18} /></button>;
}

function ArquivoEmail({ nome, onClick }: { nome: string; onClick: () => void }) {
  const pdf = /\.pdf$/i.test(nome);
  return <button type="button" className="email-arquivo" title={`Visualizar ou baixar ${nome}`} onClick={onClick}>
    <span className={`email-arquivo-icone ${pdf ? "is-pdf" : ""}`}><FileText size={21} /></span>
    <span className="email-arquivo-dados"><strong>{nome}</strong><small>{pdf ? "Documento PDF" : "Arquivo anexo"}</small></span>
    <Download size={16} className="email-arquivo-download" />
  </button>;
}
