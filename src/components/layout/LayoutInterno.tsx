import { AirplaneLoader } from "@/components/ui/airplane-loader";
import { contextoPonto } from "@/lib/ponto-api";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
const Perfil = lazy(() => import("@/pages/perfil"));
const DashboardOperacoes = lazy(() => import("@/pages/DashboardOperacoes"));
const DashboardFinanceiro = lazy(() => import("@/pages/DashboardFinanceiro"));
const FinanceiroShare = lazy(() => import("@/pages/FinanceiroShare"));
const MovimentacoesFinanceiras = lazy(() => import("@/components/dashboard/financeiro/MovimentacoesFinanceiras"));
const DashboardGestorResumo = lazy(() => import("@/components/dashboard/gestor/DashboardGestorResumo"));
const MenuGestor = lazy(() => import("@/components/dashboard/gestor/MenuGestor"));
const FinanceiroCotista = lazy(() => import("@/components/FinanceiroCotista/FinanceiroCotista"));
const EmissaoRecibo = lazy(() => import("@/pages/EmissaoRecibo"));
const ModuloInterno = lazy(() => import("@/pages/ModuloInterno"));
const Agendamentos = lazy(() => import("@/pages/Agendamentos"));
const PlanoDeVoo = lazy(() => import("@/pages/PlanoDeVoo"));
const DiarioBordo = lazy(() => import("@/pages/DiarioBordo"));
const JanelaDiarioFlutuante = lazy(() => import("@/components/diario/JanelaDiarioFlutuante").then((module) => ({ default: module.JanelaDiarioFlutuante })));
const Ferias = lazy(() => import("@/pages/Ferias"));
const Recados = lazy(() => import("@/pages/Recados"));
const GestaoTripulacao = lazy(() => import("@/pages/GestaoTripulacao"));
const ControleAbastecimento = lazy(() => import("@/pages/ControleAbastecimento"));
const CentroTreinamento = lazy(() => import("@/pages/CentroTreinamento"));
const CentroMateriais = lazy(() => import("@/pages/CentroMateriais"));
const SalaReuniao = lazy(() => import("@/pages/SalaReuniao"));
const AppsShareBrasil = lazy(() => import("@/pages/AppsShareBrasil"));
const GestaoColaborador = lazy(() => import("@/components/financeiro-share/GestaoColaborador"));
const EnviarPagamento = lazy(() => import("@/pages/EnviarPagamento"));
const ConfiguracoesGestor = lazy(() => import("@/components/dashboard/gestor/ConfiguracoesGestor"));
const RelatorioDespesaViagem = lazy(() => import("@/pages/RelatorioDespesaViagem"));
const Emails = lazy(() => import("@/pages/Emails"));
const EmailPessoal = lazy(() => import("@/pages/EmailPessoal"));
const Aerodromos = lazy(() => import("@/pages/Aerodromos"));
const Aniversarios = lazy(() => import("@/pages/Aniversarios"));
const CTM = lazy(() => import("@/pages/CTM"));
const AeronavesShareBrasil = lazy(() => import("@/pages/AeronavesShareBrasil"));
const DashboardShareBrasil = lazy(() => import("@/pages/ShareBrasil").then((module) => ({ default: module.DashboardShareBrasil })));
const PontoShareBrasil = lazy(() => import("@/pages/PontoProfissional"));
const AvisoEntradaPonto = lazy(() => import("@/components/ponto/AvisoEntradaPonto"));
const DocumentosShareBrasil = lazy(() => import("@/pages/ShareBrasil").then((module) => ({ default: module.DocumentosShareBrasil })));
const TarefasShareBrasil = lazy(() => import("@/pages/ShareBrasil").then((module) => ({ default: module.TarefasShareBrasil })));
const ContatosClientesShareBrasil = lazy(() => import("@/pages/ShareBrasil").then((module) => ({ default: module.ContatosClientesShareBrasil })));
const SenhasPastas = lazy(() => import("@/pages/SenhasPastas"));
const GerenciarCotistas = lazy(() => import("@/pages/GerenciarCotistas"));
import { menusAcessoRestrito, menusPorAmbiente, menuInicial, CALENDARIO_NOTIFICADO_EVENTO, CALENDARIO_NOTIFICADO_STORAGE, type Ambiente, type Tema } from "@/types/navegacao";
import { BarraSuperior } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { buscarAniversariantesHoje, buscarPerfilColaborador, type AniversarioShare } from "@/lib/colaborador-api";
import { limparNavegacao, restaurarNavegacao, salvarNavegacao } from "@/lib/navigation-state";
import { supabase } from "@/lib/supabase";
import { lerTemaUsuario, salvarTemaUsuario, aplicarTema } from "@/lib/tema-usuario";
import WelcomeToast from "@/components/layout/WelcomeToast";
import AniversariantesHojeAlert from "@/components/layout/AniversariantesHojeAlert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDiarioFlutuante } from "@/components/diario/diario-janela-flutuante-store";

const departamentosAcessoRestrito = new Set(["servicos_gerais", "colaborador_servicos_gerais"]);

const normalizarPapel = (valor: unknown) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const extrairListaPapeis = (entrada: unknown): string[] => {
  if (!entrada) return [];
  if (Array.isArray(entrada)) {
    return entrada.flatMap((item) => extrairListaPapeis(item));
  }
  if (typeof entrada === "object") {
    const obj = entrada as Record<string, unknown>;
    return [
      obj.funcao,
      obj.nome,
      obj.role,
      obj.tipo_user,
      obj.perfil,
      obj.cargo,
      obj.codigo,
      obj.slug,
    ]
      .map(normalizarPapel)
      .filter(Boolean);
  }
  if (typeof entrada === "string") {
    const normalizado = normalizarPapel(entrada);
    return normalizado ? [normalizado] : [];
  }
  return [];
};

const flagVerdadeira = (valor: unknown) =>
  valor === true || valor === 1 || valor === "1" || String(valor ?? "").trim().toLowerCase() === "true";

const possuiAlgumPapel = (papeis: string[], exatos: Set<string>, tokens: Set<string>) =>
  papeis.some((papel) => {
    if (exatos.has(papel)) return true;
    return papel.split("_").some((token) => tokens.has(token));
  });

export default function LayoutInterno({ usuarioSessaoId }: { usuarioSessaoId: string }) {
  const [navegacaoInicial] = useState(() => restaurarNavegacao(menusPorAmbiente, window.sessionStorage));
  const navegacaoFinanceiroShareLegada = navegacaoInicial.ambiente === "financeiro" && navegacaoInicial.menuAtivo === "financeiro-share";
  const [ambiente, setAmbiente] = useState<Ambiente>(navegacaoFinanceiroShareLegada ? "gestor" : navegacaoInicial.ambiente);
  const [podeAcessarGestor, setPodeAcessarGestor] = useState(false);
  const [podeVerNotificacaoFinanceira, setPodeVerNotificacaoFinanceira] = useState(false);
  const [podeAcessarMenuGestor, setPodeAcessarMenuGestor] = useState(false);
  const [podeGerirPonto, setPodeGerirPonto] = useState(false);
  const revisaoPermissaoPonto = useRef(0);
  const [podeVerMenuGestor, setPodeVerMenuGestor] = useState(false);
  const [acessoRestrito, setAcessoRestrito] = useState(false);
  const [usuarioPontoId, setUsuarioPontoId] = useState<string | null>(null);
  const [usuarioAtualId, setUsuarioAtualId] = useState<string | null>(null);
  const [nomeColaborador, setNomeColaborador] = useState<string | null>(null);
  const [exibirBoasVindas, setExibirBoasVindas] = useState(false);
  const [aniversariantesHoje, setAniversariantesHoje] = useState<AniversarioShare[]>([]);
  const [dataAniversariantesHoje, setDataAniversariantesHoje] = useState<string | null>(null);
  const [planoAgendamentoId, setPlanoAgendamentoId] = useState<string>();
  const [menuAtivo, setMenuAtivo] = useState(navegacaoFinanceiroShareLegada ? "financeiro-share" : navegacaoInicial.menuAtivo);
  const [tema, setTema] = useState<Tema>(() => lerTemaUsuario(usuarioSessaoId));
  const [menuAberto, setMenuAberto] = useState(false);
  const [sidebarRecolhida, setSidebarRecolhida] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const navegacaoManual = useRef(navegacaoInicial.manual);
  const navegacaoFinanceiroShareMigrada = useRef(false);
  const navegar = useNavigate();
  const localizacao = useLocation();
  const { aberta: diarioFlutuanteAberto } = useDiarioFlutuante();
  const rotaEmailPessoal = localizacao.pathname === "/meu-email";
  const rotaRecibo = localizacao.pathname === "/financeiro/emissao-recibo";
  const rotaFinanceiroShare = localizacao.pathname.startsWith("/gestor/financeiro-share");
  const abaFinanceiroShareInicial = rotaFinanceiroShare ? localizacao.pathname.split("/").filter(Boolean).pop() || "inicio" : "inicio";
  const moduloLegado = (() => { const aba = new URLSearchParams(localizacao.search).get("aba"); if (localizacao.pathname.endsWith("/contas-a-pagar") || aba === "contas-apagar" || aba === "caixa-empresa") return "saida"; if (localizacao.pathname.endsWith("/contas-a-receber") || aba === "contas-areceber") return "entrada"; if (localizacao.pathname.endsWith("/nota-fiscal-saida") || localizacao.pathname.endsWith("/recibo-saida") || aba === "nota-fiscal-saida") return "nf-saida"; if (aba === "baixas-portal") return "baixas"; if (aba === "holdings") return "holding"; if (aba === "salarios") return "folha"; return null; })();
  const rotaUrlFinanceiraLegada = ["/contas-a-pagar", "/contas-a-receber", "/nota-fiscal-saida", "/recibo-saida"].includes(localizacao.pathname);
  const rotaFinanceiroCotista = localizacao.pathname === "/gestor/financeiro-cotista";
  const rotaEnviarPagamento = localizacao.pathname === "/financeiro/enviar-pagamento";
  const rotaHistoricoEnvios = new URLSearchParams(localizacao.search).get("pagamentos") === "historico";
  const rotaMovimentacoes = localizacao.pathname === "/financeiro/movimentacoes";
  const salaReuniaoDireta = Boolean(new URLSearchParams(localizacao.search).get("sala_reuniao"));
  const resetarRolagem = useCallback(() => {
    requestAnimationFrame(() => {
      const viewport = scrollAreaRef.current?.querySelector<HTMLElement>("[data-radix-scroll-area-viewport]");
      viewport?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
  }, []);

  useEffect(() => { aplicarTema(tema); salvarTemaUsuario(usuarioSessaoId, tema); }, [tema, usuarioSessaoId]);
  useEffect(() => {
    if (rotaRecibo) {
      setAmbiente("financeiro");
      setMenuAtivo("recibos");
    }
  }, [rotaRecibo]);
  useEffect(() => {
    if (!rotaRecibo && menuAtivo === "recibos") setMenuAtivo("overview");
  }, [rotaRecibo, menuAtivo]);
  useEffect(() => {
    if (rotaFinanceiroShare) {
      setAmbiente("gestor");
      setMenuAtivo("financeiro-share");
      if (localizacao.pathname === "/gestor/financeiro-share") navegar("/gestor/financeiro-share/inicio", { replace: true });
    }
    else if (rotaUrlFinanceiraLegada) { setAmbiente("gestor"); setMenuAtivo("overview"); navegar(`/?modulo=${moduloLegado || "entrada"}`, { replace: true }); }
    else if (rotaFinanceiroCotista) { setAmbiente("gestor"); setMenuAtivo("financeiro-cotista"); }
  }, [rotaFinanceiroShare, localizacao.pathname, rotaUrlFinanceiraLegada, moduloLegado, rotaFinanceiroCotista, navegar]);
  useEffect(() => {
    if (!navegacaoFinanceiroShareMigrada.current && navegacaoFinanceiroShareLegada && !rotaFinanceiroShare && localizacao.pathname === "/") {
      navegacaoFinanceiroShareMigrada.current = true;
      navegar("/gestor/financeiro-share/inicio", { replace: true });
    }
  }, [navegacaoFinanceiroShareLegada, rotaFinanceiroShare, localizacao.pathname, navegar]);
  useEffect(() => {
    if (rotaEnviarPagamento) {
      setAmbiente("financeiro");
      setMenuAtivo(rotaHistoricoEnvios ? "historico-pagamentos" : "enviar-pagamento");
    } else if (menuAtivo === "enviar-pagamento" || menuAtivo === "historico-pagamentos") {
      setMenuAtivo("overview");
    }
  }, [rotaEnviarPagamento, rotaHistoricoEnvios, menuAtivo]);
  useEffect(() => { if (rotaMovimentacoes) { setAmbiente("financeiro"); setMenuAtivo("movimentacoes"); } }, [rotaMovimentacoes]);
  useEffect(() => { if (salaReuniaoDireta) { setAmbiente("share-brasil"); setMenuAtivo("sala-reuniao"); } }, [salaReuniaoDireta]);
  useEffect(() => { resetarRolagem(); }, [ambiente, menuAtivo, resetarRolagem]);
  const perfilResolvidoRef = useRef(false);
  const carregarIdentidade = useCallback(async () => {
    const revisaoPonto = ++revisaoPermissaoPonto.current;
    setPodeGerirPonto(false);
    setPodeVerNotificacaoFinanceira(false);
    const papeisPermitidosGestor = new Set([
      "admin",
      "administrador",
      "adm",
      "super_admin",
      "superadmin",
      "master",
      "gestor",
      "gestor_master",
      "gestormaster",
      "gestao",
      "financeiro_master",
      "financeiromaster",
      "diretor",
      "diretoria",
      "rh_master",
      "rh",
      "gerente",
      "gerencia",
      "socio",
      "proprietario",
      "owner",
      "presidente",
      "ceo",
      "cfo",
      "coo",
      "administracao",
    ]);
    const tokensPermitidosGestor = new Set([
      "admin",
      "administrador",
      "adm",
      "superadmin",
      "master",
      "gestor",
      "gestoria",
      "gestao",
      "diretor",
      "diretoria",
      "gerente",
      "gerencia",
      "rh",
      "socio",
      "proprietario",
      "owner",
      "presidente",
      "ceo",
      "cfo",
      "coo",
      "administracao",
    ]);
    const papeisPermitidosMenuGestor = new Set([
      "admin",
      "administrador",
      "adm",
      "super_admin",
      "superadmin",
      "master",
      "gestor",
      "gestor_master",
      "gestormaster",
      "gestao",
      "financeiro_master",
      "financeiromaster",
      "diretor",
      "diretoria",
      "rh_master",
      "owner",
      "socio",
      "proprietario",
      "presidente",
      "ceo",
    ]);
    const tokensPermitidosMenuGestor = new Set([
      "admin",
      "administrador",
      "adm",
      "superadmin",
      "master",
      "gestor",
      "gestoria",
      "gestao",
      "diretor",
      "diretoria",
      "owner",
      "socio",
      "proprietario",
      "presidente",
      "ceo",
    ]);
    const papeisVerMenuGestor = new Set([
      "admin",
      "administrador",
      "adm",
      "super_admin",
      "superadmin",
      "gestor_master",
      "gestormaster",
    ]);

    let papeisSession: string[] = [];
    let nomeSession: string | null = null;
    let flagAdminSession = false;
    let flagAdminMenuSession = false;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const appMeta = (session?.user?.app_metadata ?? {}) as Record<string, unknown>;
      const userMeta = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
      flagAdminSession = [
        appMeta.is_admin,
        appMeta.admin,
        appMeta.is_gestor,
        appMeta.gestor,
        appMeta.master,
        appMeta.super_admin,
        userMeta.is_admin,
        userMeta.admin,
        userMeta.is_gestor,
        userMeta.gestor,
        userMeta.master,
        userMeta.super_admin,
      ].some(flagVerdadeira);
      flagAdminMenuSession = [appMeta.is_admin, appMeta.admin, appMeta.super_admin, userMeta.is_admin, userMeta.admin, userMeta.super_admin].some(flagVerdadeira);
      papeisSession = [
        appMeta.role,
        appMeta.tipo_user,
        appMeta.perfil,
        appMeta.cargo,
        appMeta.funcao,
        appMeta.departamento,
        appMeta.nivel,
        appMeta.acesso,
        userMeta.role,
        userMeta.tipo_user,
        userMeta.perfil,
        userMeta.cargo,
        userMeta.funcao,
        userMeta.departamento,
        userMeta.nivel,
        userMeta.acesso,
      ]
        .map(normalizarPapel)
        .filter(Boolean)
        .concat(
          extrairListaPapeis(appMeta.funcoes),
          extrairListaPapeis(appMeta.roles),
          extrairListaPapeis(appMeta.permissoes),
          extrairListaPapeis(appMeta.permissions),
          extrairListaPapeis(userMeta.funcoes),
          extrairListaPapeis(userMeta.roles),
          extrairListaPapeis(userMeta.permissoes),
          extrairListaPapeis(userMeta.permissions),
        );
      const possivelNome = userMeta.nome_exibicao || userMeta.nome_completo || userMeta.full_name || userMeta.name;
      if (typeof possivelNome === "string" && possivelNome.trim()) nomeSession = possivelNome.trim();
    } catch {
      // ignora falha pontual ao ler sessão local
    }

    try {
      const response = await buscarPerfilColaborador();
      const bruto = (response ?? {}) as Record<string, unknown>;
      const perfilBruto = (
        response?.perfil ??
        bruto.colaborador ??
        bruto.user ??
        bruto
      ) as Record<string, unknown>;
      const perfilId = typeof perfilBruto?.id === "string" ? perfilBruto.id : null;
      setUsuarioPontoId(perfilId);
      setUsuarioAtualId(perfilId);

      const flagAdminPerfil = [
        perfilBruto?.is_admin,
        perfilBruto?.admin,
        perfilBruto?.is_gestor,
        perfilBruto?.gestor,
        perfilBruto?.master,
        perfilBruto?.super_admin,
        bruto.is_admin,
        bruto.admin,
        bruto.is_gestor,
        bruto.gestor,
      ].some(flagVerdadeira);
      const flagAdminMenuPerfil = [perfilBruto?.is_admin, perfilBruto?.admin, perfilBruto?.super_admin, bruto.is_admin, bruto.admin].some(flagVerdadeira);

      const papeisPerfil = [
        perfilBruto?.tipo_user,
        perfilBruto?.cargo,
        perfilBruto?.funcao,
        perfilBruto?.perfil,
        perfilBruto?.role,
        perfilBruto?.nivel,
        perfilBruto?.departamento,
        perfilBruto?.departamentos_email,
        bruto.tipo_user,
        bruto.role,
      ]
        .map(normalizarPapel)
        .filter(Boolean)
        .concat(
          extrairListaPapeis(response?.funcoes),
          extrairListaPapeis(perfilBruto?.funcoes),
          extrairListaPapeis(perfilBruto?.permissoes),
          extrairListaPapeis(bruto.permissoes),
          extrairListaPapeis(bruto.roles),
          papeisSession,
        );

      const bloqueadoGestor = papeisPerfil.some((papel) => departamentosAcessoRestrito.has(papel));
      setAcessoRestrito(bloqueadoGestor);
      const papeisNotificacaoFinanceira = new Set(["admin", "administrador", "financeiro_master", "financeiromaster"]);
      setPodeVerNotificacaoFinanceira(!bloqueadoGestor && papeisPerfil.some((papel) => papeisNotificacaoFinanceira.has(papel)));
      const permitido = !bloqueadoGestor && (flagAdminPerfil || flagAdminSession || possuiAlgumPapel(papeisPerfil, papeisPermitidosGestor, tokensPermitidosGestor));
      const menuGestorPermitido = !bloqueadoGestor && (flagAdminPerfil || flagAdminSession || possuiAlgumPapel(papeisPerfil, papeisPermitidosMenuGestor, tokensPermitidosMenuGestor));
      const nome =
        (typeof perfilBruto?.nome_exibicao === "string" && perfilBruto.nome_exibicao.trim()) ||
        (typeof perfilBruto?.nome_completo === "string" && perfilBruto.nome_completo.trim()) ||
        nomeSession ||
        null;
      if (nome) {
        setNomeColaborador(nome);
        const chaveBoasVindas = `share-brasil-boas-vindas:${nome}`;
        if (!window.localStorage.getItem(chaveBoasVindas)) {
          window.localStorage.setItem(chaveBoasVindas, "1");
          setExibirBoasVindas(true);
        }
      }
      setPodeAcessarGestor(permitido);
      setPodeAcessarMenuGestor(menuGestorPermitido);
      setPodeVerMenuGestor(!bloqueadoGestor && (flagAdminMenuPerfil || papeisPerfil.some((papel) => papeisVerMenuGestor.has(papel))));
      perfilResolvidoRef.current = true;
      if (permitido && !navegacaoManual.current && !rotaRecibo && !rotaFinanceiroShare && !rotaFinanceiroCotista && !rotaEnviarPagamento && !rotaMovimentacoes && !salaReuniaoDireta) {
        setAmbiente("gestor");
        setMenuAtivo(menuInicial("gestor"));
      }
    } catch (erroPerfil) {
      console.warn("Não foi possível carregar perfil completo do colaborador:", erroPerfil instanceof Error ? erroPerfil.message : erroPerfil);
      const bloqueadoGestorSession = papeisSession.some((papel) => departamentosAcessoRestrito.has(papel));
      setAcessoRestrito(bloqueadoGestorSession);
      const papeisNotificacaoFinanceira = new Set(["admin", "administrador", "financeiro_master", "financeiromaster"]);
      setPodeVerNotificacaoFinanceira(!bloqueadoGestorSession && papeisSession.some((papel) => papeisNotificacaoFinanceira.has(papel)));
      const permitidoSession = !bloqueadoGestorSession && (flagAdminSession || possuiAlgumPapel(papeisSession, papeisPermitidosGestor, tokensPermitidosGestor));
      const menuGestorSession = !bloqueadoGestorSession && (flagAdminSession || possuiAlgumPapel(papeisSession, papeisPermitidosMenuGestor, tokensPermitidosMenuGestor));
      if (nomeSession) setNomeColaborador(nomeSession);
      setPodeAcessarGestor(permitidoSession);
      setPodeAcessarMenuGestor(menuGestorSession);
      setPodeVerMenuGestor(!bloqueadoGestorSession && (flagAdminMenuSession || papeisSession.some((papel) => papeisVerMenuGestor.has(papel))));
      perfilResolvidoRef.current = true;
      if (permitidoSession && !navegacaoManual.current && !rotaRecibo && !rotaFinanceiroShare && !rotaFinanceiroCotista && !rotaEnviarPagamento && !rotaMovimentacoes && !salaReuniaoDireta) {
        setAmbiente("gestor");
        setMenuAtivo(menuInicial("gestor"));
      }
    }
    // Gestão de ponto tem política própria, independente do ambiente Gestor.
    try {
      const contexto = await contextoPonto();
      if (revisaoPonto === revisaoPermissaoPonto.current) setPodeGerirPonto(contexto.permissoes.gestor === true);
    } catch {
      if (revisaoPonto === revisaoPermissaoPonto.current) setPodeGerirPonto(false);
    }
  }, [rotaRecibo, rotaFinanceiroShare, rotaFinanceiroCotista, rotaEnviarPagamento, rotaMovimentacoes, salaReuniaoDireta]);

  useEffect(() => {
    if (navegacaoManual.current || perfilResolvidoRef.current) {
      salvarNavegacao(window.sessionStorage, {
        ambiente,
        menuAtivo,
        manual: navegacaoManual.current,
      });
    }
  }, [ambiente, menuAtivo]);

  useEffect(() => {
    void carregarIdentidade();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_IN" || evento === "TOKEN_REFRESHED" || evento === "USER_UPDATED") {
        void carregarIdentidade();
      }
    });
    void buscarAniversariantesHoje().then((response) => {
      setDataAniversariantesHoje(response.hoje);
      setAniversariantesHoje(response.aniversariantes || []);
    }).catch(() => undefined);
    return () => {
      subscription.unsubscribe();
    };
  }, [carregarIdentidade]);

  useEffect(() => {
    if (!usuarioAtualId || !dataAniversariantesHoje || !aniversariantesHoje.length) return;
    const chaveHoje = `share-brasil-aniversariantes-alerta:${dataAniversariantesHoje}:${usuarioAtualId}`;
    if (!window.localStorage.getItem(chaveHoje)) {
      window.localStorage.setItem(chaveHoje, "1");
      setAniversariantesHoje((atuais) => [...atuais]);
    } else {
      setAniversariantesHoje([]);
    }
  }, [usuarioAtualId, dataAniversariantesHoje, aniversariantesHoje.length]);

  useEffect(() => {
    if (!acessoRestrito || rotaEmailPessoal) return;
    if (ambiente === "share-brasil" && (menuAtivo === "perfil" || menusAcessoRestrito.includes(menuAtivo))) return;
    setAmbiente("share-brasil");
    setMenuAtivo("ponto");
    if (localizacao.pathname !== "/") navegar("/", { replace: true });
  }, [acessoRestrito, ambiente, menuAtivo, localizacao.pathname, navegar, rotaEmailPessoal]);

  const itens = menusPorAmbiente[ambiente];
  const itemAtivo = useMemo(() => itens.find((item) => item.id === menuAtivo) ?? itens[0], [itens, menuAtivo]);
  const trocarAmbiente = (proximo: Ambiente) => { if (proximo === "gestor" && !podeAcessarGestor) return; navegacaoManual.current = true; setAmbiente(proximo); setMenuAtivo(menuInicial(proximo)); if (rotaEmailPessoal || rotaRecibo || rotaFinanceiroShare || rotaFinanceiroCotista || rotaEnviarPagamento || rotaMovimentacoes) navegar("/"); setMenuAberto(false); };
  const selecionarMenu = (menu: string, aba?: string) => {
    if (ambiente === "gestor" && menu === "gestor" && !podeVerMenuGestor) return;
    if (ambiente === "gestor" && menu === "gestao-ponto" && !podeGerirPonto) return;
    navegacaoManual.current = true;
    setPlanoAgendamentoId(undefined);
    setMenuAtivo(menu);
    if (menu === "enviar-pagamento") { setAmbiente("financeiro"); navegar("/financeiro/enviar-pagamento"); }
    else if (menu === "historico-pagamentos") { setAmbiente("financeiro"); navegar("/financeiro/enviar-pagamento?pagamentos=historico"); }
    else if (menu === "movimentacoes") { setAmbiente("financeiro"); navegar("/financeiro/movimentacoes"); }
    else if (ambiente === "gestor" && menu === "financeiro-share") {
      setAmbiente("gestor");
      navegar(`/gestor/financeiro-share/${aba || "inicio"}`);
    }
    else if (ambiente === "gestor" && menu === "financeiro-cotista") navegar("/gestor/financeiro-cotista");
    else if (ambiente === "gestor" && menu === "overview" && localizacao.search) navegar("/");
    else if (menu === "recibos") navegar("/financeiro/emissao-recibo");
    else if (rotaEmailPessoal || rotaRecibo || rotaFinanceiroShare || rotaFinanceiroCotista || rotaEnviarPagamento || rotaMovimentacoes) navegar("/");
  };
  const abrirPerfil = () => { navegacaoManual.current = true; setMenuAtivo("perfil"); if (rotaEmailPessoal || rotaRecibo || rotaFinanceiroShare || rotaFinanceiroCotista || rotaEnviarPagamento || rotaMovimentacoes) navegar("/"); };
  const abrirEmailPessoal = () => { setMenuAberto(false); navegar("/meu-email"); resetarRolagem(); };
  const abrirRelatorioNotificado = (id: string) => { navegacaoManual.current = true; window.sessionStorage.setItem("share:relatorio-notificacao", id); setAmbiente("financeiro"); setMenuAtivo("despesas"); setMenuAberto(false); if (rotaRecibo || rotaEnviarPagamento || rotaMovimentacoes) navegar("/"); };
  const abrirCalendarioNotificado = (lembreteId?: string | null, data?: string | null) => { navegacaoManual.current = true; window.sessionStorage.setItem(CALENDARIO_NOTIFICADO_STORAGE, JSON.stringify({ id: lembreteId || null, data: data || null })); setAmbiente("share-brasil"); setMenuAtivo("tarefas"); setMenuAberto(false); window.dispatchEvent(new Event(CALENDARIO_NOTIFICADO_EVENTO)); if (rotaRecibo || rotaEnviarPagamento || rotaMovimentacoes) navegar("/"); };
  const abrirSolicitacoesPagamentoNotificadas = () => {
    navegacaoManual.current = true;
    setAmbiente("gestor");
    setMenuAtivo("overview");
    setMenuAberto(false);
    navegar("/?modulo=saida&aba=solicitacoes");
  };
  const sair = async () => { limparNavegacao(window.sessionStorage); await supabase.auth.signOut({ scope: "local" }).catch(() => undefined); navegar("/login", { replace: true }); };

  const renderConteudo = () => {
    if (rotaEmailPessoal) return <EmailPessoal aoVoltar={abrirPerfil} />;
    if (menuAtivo === "perfil") return <Perfil tema={tema} onAlternarTema={() => setTema(tema === "dark" ? "light" : "dark")} />;
    if (ambiente === "operacoes" && menuAtivo === "agendamentos") return <Agendamentos aoFechar={() => setMenuAtivo("overview")} aoAbrirPlano={(id) => { setPlanoAgendamentoId(id); setMenuAtivo("plano-de-voo"); }} />;
    if (ambiente === "operacoes" && menuAtivo === "plano-de-voo") return <PlanoDeVoo key={planoAgendamentoId || "novo-plano"} agendamentoInicialId={planoAgendamentoId} />;
    if (ambiente === "operacoes" && menuAtivo === "diario-de-bordo") return <DiarioBordo usuarioId={usuarioAtualId} aoVoltar={() => setMenuAtivo("overview")} aoAbrirAerodromos={() => setMenuAtivo("aerodromos")} />;
    if (ambiente === "operacoes" && menuAtivo === "aerodromos") return <Aerodromos aoVoltar={() => setMenuAtivo("diario-de-bordo")} />;
    if (ambiente === "operacoes" && menuAtivo === "tripulacao") return <GestaoTripulacao aoVoltar={() => setMenuAtivo("overview")} />;
    if (ambiente === "operacoes" && menuAtivo === "abastecimentos") return <ControleAbastecimento aoVoltar={() => setMenuAtivo("overview")} />;
    if (ambiente === "operacoes" && menuAtivo === "ctm") return <CTM />;
    if (ambiente === "gestor" && menuAtivo === "gestao-ponto" && podeGerirPonto) return <PontoShareBrasil gestaoInicial />;
    if (ambiente === "gestor" && menuAtivo === "ferias") return <Ferias />;
    if (ambiente === "gestor" && menuAtivo === "gestor" && podeVerMenuGestor) return <MenuGestor />;
    if (ambiente === "gestor" && menuAtivo === "financeiro-cotista") return <FinanceiroCotista permiteBaixaShare />;

    if (ambiente === "gestor" && menuAtivo === "financeiro-share") return <FinanceiroShare abaInicial={abaFinanceiroShareInicial} aoSelecionarAba={(aba) => navegar(`/gestor/financeiro-share/${aba}`)} />;
    if (ambiente === "financeiro" && ["enviar-pagamento", "historico-pagamentos"].includes(menuAtivo)) return <EnviarPagamento key={menuAtivo} aoAbrirHistorico={() => selecionarMenu("historico-pagamentos")} aoFecharHistorico={() => selecionarMenu("enviar-pagamento")} />;
    if (ambiente === "financeiro" && menuAtivo === "movimentacoes") return <MovimentacoesFinanceiras aoVoltar={() => selecionarMenu("overview")} />;
    if (ambiente === "financeiro" && menuAtivo === "recibos") return <EmissaoRecibo aoVoltar={() => selecionarMenu("overview")} />;
    if (ambiente === "financeiro" && menuAtivo === "despesas") return <RelatorioDespesaViagem aoVoltar={() => setMenuAtivo("overview")} aoResetarRolagem={resetarRolagem} />;
    if (ambiente === "financeiro" && menuAtivo === "email") return <Emails aoNavegar={selecionarMenu} />;
    if (menuAtivo === "balanco-cotista" && ambiente === "financeiro") return <DashboardFinanceiro aoNavegar={selecionarMenu} balancoCotistaAberto />;
    if (ambiente === "gestor" && podeAcessarGestor && menuAtivo === "gestao-colaborador") return <GestaoColaborador />;
    if (ambiente === "gestor" && podeAcessarGestor && menuAtivo === "configuracoes") return <ConfiguracoesGestor />;
    if (menuAtivo === "recados" && ["gestor", "operacoes", "financeiro", "share-brasil"].includes(ambiente)) return <Recados />;
    if (ambiente === "share-brasil" && menuAtivo === "aniversarios") return <Aniversarios />;
    if (ambiente === "share-brasil" && menuAtivo === "ponto") return <PontoShareBrasil />;
    if (ambiente === "share-brasil" && menuAtivo === "documentos") return <DocumentosShareBrasil />;
    if (ambiente === "share-brasil" && menuAtivo === "senhas") return <SenhasPastas />;
    if (ambiente === "share-brasil" && menuAtivo === "tarefas") return <TarefasShareBrasil usuarioId={usuarioSessaoId} podeAtribuir={podeAcessarMenuGestor} />;
    if (ambiente === "share-brasil" && menuAtivo === "contatos-clientes") return <ContatosClientesShareBrasil />;
    if (ambiente === "share-brasil" && (menuAtivo === "cotistas" || menuAtivo === "gerenciar-cotistas")) return <GerenciarCotistas aoVoltar={() => setMenuAtivo("overview")} />;
    if (ambiente === "share-brasil" && menuAtivo === "apps-share-brasil") return <AppsShareBrasil aoVoltar={() => selecionarMenu("overview")} />;
    if (ambiente === "share-brasil" && menuAtivo === "aeronaves") return <AeronavesShareBrasil />;
    if (ambiente === "share-brasil" && menuAtivo === "centro-treinamento") return <CentroTreinamento aoNavegar={selecionarMenu} />;
    if (ambiente === "share-brasil" && menuAtivo === "sala-reuniao") return <SalaReuniao />;
    if (ambiente === "share-brasil" && menuAtivo === "tutorial") return <CentroMateriais categoria="TUTORIAL" />;
    if (ambiente === "share-brasil" && menuAtivo === "treinamento") return <CentroMateriais categoria="TREINAMENTO" />;
    if (menuAtivo !== "overview" && itemAtivo) return <ModuloInterno ambiente={ambiente} menu={itemAtivo} aoVoltar={() => setMenuAtivo("overview")} />;
    if (ambiente === "operacoes") return <DashboardOperacoes aoNavegar={selecionarMenu} />;
    if (ambiente === "financeiro") return <DashboardFinanceiro aoNavegar={selecionarMenu} />;
    if (ambiente === "share-brasil") return <DashboardShareBrasil aoNavegar={selecionarMenu} />;
    return podeAcessarGestor ? <DashboardGestorResumo aoNavegar={selecionarMenu} podeVerNotificacaoFinanceira={podeVerNotificacaoFinanceira} /> : <DashboardShareBrasil aoNavegar={selecionarMenu} />;
  };

  const aniversarianteAtual = useMemo(() => aniversariantesHoje.find((item) => item.user_profile_id === usuarioAtualId) ?? null, [aniversariantesHoje, usuarioAtualId]);
  return <div className="app-shell app-noise fixed inset-0 flex min-w-0 max-w-[100vw] overflow-hidden bg-background" style={{ "--sidebar-w": rotaEmailPessoal ? "0px" : sidebarRecolhida ? "76px" : "232px" } as import("react").CSSProperties}>{!rotaEmailPessoal && <Sidebar usuarioSessaoId={usuarioSessaoId} ambiente={ambiente} menuAtivo={menuAtivo} restrito={acessoRestrito} aberta={menuAberto} recolhida={sidebarRecolhida} podeAcessarMenuGestor={podeAcessarMenuGestor} podeGerirPonto={podeGerirPonto} podeVerMenuGestor={podeVerMenuGestor} aoFechar={() => setMenuAberto(false)} aoAlternarRecolhimento={() => setSidebarRecolhida((atual) => !atual)} aoSelecionar={selecionarMenu} />}<div className="conteudo-principal flex min-h-0 min-w-0 flex-1 flex-col md:pl-[var(--sidebar-w,76px)] md:transition-[padding] md:duration-200"><BarraSuperior usuarioSessaoId={usuarioSessaoId} ambiente={ambiente} podeAcessarGestor={podeAcessarGestor} podeVerNotificacaoFinanceira={podeVerNotificacaoFinanceira} restrito={acessoRestrito} tema={tema} aoTrocarAmbiente={trocarAmbiente} aoAlternarTema={() => setTema(tema === "dark" ? "light" : "dark")} aoAbrirMenu={() => { if(rotaEmailPessoal) navegar("/"); setMenuAberto(true); }} aoAbrirPerfil={abrirPerfil} aoAbrirEmail={abrirEmailPessoal} aoAbrirRelatorio={abrirRelatorioNotificado} aoAbrirCalendario={abrirCalendarioNotificado} aoAbrirSolicitacoesPagamento={abrirSolicitacoesPagamentoNotificadas} aoSair={sair} /><ScrollArea ref={scrollAreaRef} className="app-main-scroll min-h-0 min-w-0 flex-1"><main data-painel-gestor={!rotaEmailPessoal && ((ambiente === "operacoes" && ["agendamentos", "tripulacao"].includes(menuAtivo)) || (ambiente === "gestor" && ["gestor", "financeiro-cotista", "overview"].includes(menuAtivo)) || (ambiente === "financeiro" && ["despesas", "balanco-cotista"].includes(menuAtivo)) || (ambiente === "share-brasil" && menuAtivo === "balanco-cotista")) ? "true" : undefined} className={rotaEmailPessoal ? "min-w-0 w-full p-2 md:p-4 dark:bg-background" : `mx-auto md:mx-[-2px] min-w-0 w-full ${menuAtivo === "plano-de-voo" ? "" : "max-w-[1540px] "}dark:bg-background px-4 py-6 md:px-[22px] md:py-8`}><Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><AirplaneLoader size={160} className="max-w-[70vw]" label="Carregando módulo" /></div>}>{renderConteudo()}</Suspense></main></ScrollArea></div>{diarioFlutuanteAberto && <Suspense fallback={null}><JanelaDiarioFlutuante usuarioId={usuarioAtualId} /></Suspense>}{usuarioPontoId && <Suspense fallback={null}><AvisoEntradaPonto key={usuarioPontoId} usuarioId={usuarioPontoId} /></Suspense>}{exibirBoasVindas && nomeColaborador && menuAtivo !== "perfil" && <WelcomeToast name={nomeColaborador} onClose={() => setExibirBoasVindas(false)} />}{aniversariantesHoje.length > 0 && <AniversariantesHojeAlert aniversariantes={aniversariantesHoje} aniversarianteAtual={aniversarianteAtual} onClose={() => setAniversariantesHoje([])} />}</div>;
}