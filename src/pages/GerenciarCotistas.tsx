import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  LayoutGrid,
  Loader2,
  List,
  MapPin,
  Pencil,
  Phone,
  PieChart,
  Plane,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { userFacingMessage } from "@/lib/errors";
import { consultarCep, formatarCep } from "@/lib/cep";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AnimatedToastStack,
  useAnimatedToastStack,
} from "@/components/motion/animated-toast-stack";
import { AreaAnexo } from "@/components/share-brasil/LayoutAnexos";
import { AnexoCliente, AnexoSocio } from "@/components/agenda/AnexosIntegrados";
import { DocumentosCotista } from "@/components/share-brasil/DocumentosCotista";
import {
  atualizarClienteShare,
  atualizarHoldingShare,
  atualizarSocioShare,
  buscarClientesShare,
  criarClienteShare,
  criarHoldingShare,
  criarSocioHoldingShare,
  atualizarVinculoAeronaveShare,
  vincularAeronaveHolding,
  vincularAeronaveCliente,
  vincularAeronaveSocioShare,
  excluirVinculoAeronaveShare,
  type ClienteShare,
} from "@/lib/colaborador-api";
import {
  CAMPOS_CLIENTE,
  CAMPOS_HOLDING,
  CAMPOS_SOCIO,
  apenasCampos,
  emailsCadastrados,
  emailsParaSalvar,
  normalizarStatusCotista,
  normalizarCadastro,
  textoMaiusculo,
} from "@/lib/cadastro-cotista";
import "./gerenciar-cotistas.css";

type Aba =
  | "gerais"
  | "socios"
  | "aeronaves"
  | "endereco"
  | "contato"
  | "documentos";

type TipoFiltro = "todos" | "cotista" | "holding";
type Registro = Record<string, any>;

const FORM_VAZIO: Registro = {
  razao_social: "",
  codigo_cliente: "",
  cnpj: "",
  inscricao_estadual: "",
  proprietario: "",
  contato_financeiro: "",
  telefone_financeiro: "",
  telefone_cliente: "",
  telefone_outro: "",
  email_principal: "",
  emails: "",
  conta_bancaria: "",
  fluxo_financeiro: "share",
  endereco: "",
  cep: "",
  cidade: "",
  uf: "",
  observacoes: "",
  identidadesAdicionais: [] as Array<{ razao_social: string; cnpj: string }>,
  holding: false,
};

const SOCIO_VAZIO: Registro = {
  nome: "",
  cpf: "",
  email_principal: "",
  emails: "",
  telefone: "",
  contato_financeiro: "",
  telefone_financeiro: "",
  cep: "",
  endereco: "",
  cidade: "",
  uf: "",
  holding_id: null,
};

function parseListaJson(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? ""));
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.map((item) => String(item ?? ""))
      : [];
  } catch {
    return [];
  }
}

function identidadesDaEmpresa(registro: Registro) {
  const cnpjs = parseListaJson(registro.cnpjs);
  const razoes = parseListaJson(registro.razao_socials);
  return Array.from(
    { length: Math.max(cnpjs.length, razoes.length) },
    (_, index) => ({
      cnpj: cnpjs[index] || "",
      razao_social: razoes[index] || "",
    }),
  );
}

function formatarPercentual(valor: unknown): string {
  const num = Number(valor);
  if (!Number.isFinite(num)) return "0%";
  return `${num.toLocaleString("pt-BR", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}%`;
}

const inputCls =
  "h-9 rounded-md border-border bg-card text-sm read-only:cursor-default read-only:border-transparent read-only:bg-secondary/40 read-only:shadow-none";

function Campo({
  label,
  obrigatorio,
  hint,
  className = "",
  children,
}: {
  label: string;
  obrigatorio?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
        <span>
          {label}
          {obrigatorio && <b className="text-red-600"> *</b>}
        </span>
        {hint && (
          <span className="font-normal text-[11px] text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

function SecaoBloco({
  numero,
  titulo,
  descricao,
  badge,
  children,
}: {
  numero?: string;
  titulo: string;
  descricao?: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex items-start gap-2.5">
          {numero && (
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-[var(--gc-soft)] font-mono text-[11px] font-bold text-[var(--gc)]">
              {numero}
            </span>
          )}
          <div>
            <h3 className="text-sm font-bold text-foreground">{titulo}</h3>
            {descricao && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {descricao}
              </p>
            )}
          </div>
        </div>
        {badge}
      </div>
      {children}
    </section>
  );
}

export default function GerenciarCotistas({
  aoVoltar,
}: {
  aoVoltar?: () => void;
}) {
  const [clientes, setClientes] = useState<ClienteShare[]>([]);
  const [socios, setSocios] = useState<ClienteShare[]>([]);
  const [vinculos, setVinculos] = useState<ClienteShare[]>([]);
  const [aeronaves, setAeronaves] = useState<ClienteShare[]>([]);
  const [documentos, setDocumentos] = useState<ClienteShare[]>([]);

  const [busca, setBusca] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltro>("todos");
  const [situacao, setSituacao] = useState<"ativos" | "inativos">("ativos");
  const [visualizacao, setVisualizacao] = useState<"lista" | "grade">("lista");

  // undefined = lista · null = novo cadastro · string = cadastro aberto
  const [aberto, setAberto] = useState<string | null | undefined>(undefined);
  const [aba, setAba] = useState<Aba>("gerais");

  const [form, setForm] = useState<Registro>(FORM_VAZIO);
  const [socioInicial, setSocioInicial] = useState<Registro>(SOCIO_VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [buscandoCepSocio, setBuscandoCepSocio] = useState(false);

  const enderecoInputRef = useRef<HTMLInputElement>(null);
  const enderecoSocioInputRef = useRef<HTMLInputElement>(null);
  const cepControllerRef = useRef<AbortController | null>(null);
  const cepSocioControllerRef = useRef<AbortController | null>(null);

  const cancelarBuscasCep = () => {
    cepControllerRef.current?.abort();
    cepSocioControllerRef.current?.abort();
    cepControllerRef.current = null;
    cepSocioControllerRef.current = null;
    setBuscandoCep(false);
    setBuscandoCepSocio(false);
  };

  // Vínculo de aeronave na criação
  const [novaAeronaveId, setNovaAeronaveId] = useState("");
  const [novoPercentual, setNovoPercentual] = useState("100");

  // Gestão de sócios dentro da holding
  const [socioId, setSocioId] = useState<string | undefined>(undefined);
  const [socioForm, setSocioForm] = useState<Registro>({});
  const [socioCotaEditada, setSocioCotaEditada] = useState<string>("");

  // Vínculo de aeronave em cadastro existente
  const [aeronaveId, setAeronaveId] = useState("");
  const [percentual, setPercentual] = useState("100");
  const [editandoVinculoId, setEditandoVinculoId] = useState<string | null>(
    null,
  );
  const [percentualEditado, setPercentualEditado] = useState("");
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);

  const [salvando, setSalvando] = useState(false);
  const { toasts, showToast, dismissToast, pause, resume } =
    useAnimatedToastStack({ limit: 4 });

  const ehHolding = Boolean(form.holding);
  const novo = aberto === null;
  const grade = visualizacao === "grade";

  const selecionado = useMemo(
    () => clientes.find((item) => item.id === aberto),
    [clientes, aberto],
  );

  const sociosDoCotista = useMemo(
    () =>
      socios.filter(
        (item) => item.cliente_id === aberto || item.holding_id === aberto,
      ),
    [socios, aberto],
  );

  const socioAtual = useMemo(
    () => sociosDoCotista.find((item) => item.id === socioId),
    [sociosDoCotista, socioId],
  );

  const vinculosDoCotista = useMemo(
    () =>
      vinculos.filter(
        (item) =>
          item.status !== "inativo" &&
          (item.cliente_id === aberto ||
            (ehHolding &&
              sociosDoCotista.some((socio) => socio.id === item.socio_id))),
      ),
    [vinculos, aberto, ehHolding, sociosDoCotista],
  );

  const vinculoDoSocioAtual = useMemo(
    () =>
      socioAtual
        ? vinculosDoCotista.find((v) => v.socio_id === socioAtual.id)
        : undefined,
    [socioAtual, vinculosDoCotista],
  );

  const resumoRateioHolding = useMemo(() => {
    if (!ehHolding) return { totalPercentual: 0, ativos: 0, inativos: 0 };
    const ativos = sociosDoCotista.filter((s) => s.status !== "inativo");
    const inativos = sociosDoCotista.filter((s) => s.status === "inativo");
    const totalPercentual = ativos.reduce((acc, socio) => {
      const vinculo = vinculosDoCotista.find((v) => v.socio_id === socio.id);
      const pct = Number(
        vinculo?.percentual_sociedade ?? socio.percentual_sociedade ?? 0,
      );
      return acc + (Number.isFinite(pct) ? pct : 0);
    }, 0);
    return {
      totalPercentual,
      ativos: ativos.length,
      inativos: inativos.length,
    };
  }, [ehHolding, sociosDoCotista, vinculosDoCotista]);

  const abasDisponiveis = useMemo<{ id: Aba; label: string; icon: ReactNode; badge?: string }[]>(() => {
    if (ehHolding) {
      return [
        {
          id: "gerais",
          label: "Dados da holding",
          icon: <Building2 size={15} />,
        },
        {
          id: "socios",
          label: "Sócios e rateio",
          icon: <Users size={15} />,
          badge: String(sociosDoCotista.length),
        },
        {
          id: "aeronaves",
          label: "Aeronaves",
          icon: <Plane size={15} />,
          badge: String(vinculosDoCotista.length),
        },
        { id: "endereco", label: "Endereço", icon: <MapPin size={15} /> },
        { id: "contato", label: "Contato", icon: <Phone size={15} /> },
        {
          id: "documentos",
          label: "Documentos",
          icon: <FolderOpen size={15} />,
        },
      ];
    }
    return [
      { id: "gerais", label: "Dados gerais", icon: <FileText size={15} /> },
      {
        id: "aeronaves",
        label: "Aeronaves",
        icon: <Plane size={15} />,
        badge: String(vinculosDoCotista.length),
      },
      { id: "endereco", label: "Endereço", icon: <MapPin size={15} /> },
      { id: "contato", label: "Contato", icon: <Phone size={15} /> },
      {
        id: "documentos",
        label: "Documentos",
        icon: <FolderOpen size={15} />,
      },
    ];
  }, [ehHolding, sociosDoCotista.length, vinculosDoCotista.length]);

  const socioInativo = socioAtual?.status === "inativo";
  const documentosDoCliente = documentos.filter(
    (item) => item.cotista_id === aberto && !item.socio_id,
  );

  const exibirErro = useCallback(
    (mensagem: string) =>
      showToast({ title: "Atenção", description: mensagem, status: "error" }),
    [showToast],
  );

  const exibirSucesso = useCallback(
    (mensagem: string) =>
      showToast({
        title: "Concluído",
        description: mensagem,
        status: "success",
      }),
    [showToast],
  );

  const falha = useCallback(
    (e: unknown, fallback: string) => exibirErro(userFacingMessage(e, fallback)),
    [exibirErro],
  );

  const carregar = useCallback(() => {
    void buscarClientesShare()
      .then((data) => {
        const clientes = data.clientes.map((cliente) => ({
          ...cliente,
          status: normalizarStatusCotista(cliente),
        }));
        const holdings = (data.holdings || []).map((holding) => ({
          ...holding,
          razao_social: holding.nome,
          holding: 1,
          status: normalizarStatusCotista(holding),
        }));
        setClientes([...clientes, ...holdings]);
        setSocios(data.socios.map((socio) => ({
          ...socio,
          status: normalizarStatusCotista(socio),
        })));
        setVinculos(data.vinculos.map((vinculo) => ({
          ...vinculo,
          status: normalizarStatusCotista(vinculo),
        })));
        setAeronaves(data.aeronaves);
        setDocumentos([...data.documentos, ...(data.documentos_socios || [])]);
      })
      .catch((e) =>
        exibirErro(
          userFacingMessage(e, "Não foi possível carregar os cotistas."),
        ),
      );
  }, [exibirErro]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(
    () => () => {
      cepControllerRef.current?.abort();
      cepSocioControllerRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!selecionado) return;
    setForm(
      normalizarCadastro({
        ...selecionado,
        identidadesAdicionais: identidadesDaEmpresa(selecionado),
        emails: emailsCadastrados(selecionado)
          .filter((email) => email !== selecionado.email_principal)
          .join(", "),
        conta_bancaria: selecionado.conta_bancaria || "",
        fluxo_financeiro: String(
          selecionado.fluxo_financeiro || "share",
        ).toLowerCase(),
      }),
    );
  }, [selecionado]);

  // Auto-seleciona o primeiro sócio ao abrir a aba de sócios se nenhum estiver selecionado
  useEffect(() => {
    if (
      aba === "socios" &&
      ehHolding &&
      !novo &&
      !socioId &&
      sociosDoCotista.length > 0
    ) {
      setSocioId(sociosDoCotista[0].id);
    }
  }, [aba, ehHolding, novo, socioId, sociosDoCotista]);

  useEffect(() => {
    if (!socioAtual) return;
    setSocioForm(
      normalizarCadastro({
        ...socioAtual,
        emails: emailsCadastrados(socioAtual)
          .filter((email) => email !== socioAtual.email_principal)
          .join(", "),
      }),
    );
    const pct =
      vinculoDoSocioAtual?.percentual_sociedade ??
      socioAtual.percentual_sociedade ??
      "";
    setSocioCotaEditada(pct !== "" && pct !== null ? String(pct) : "");
  }, [socioAtual, vinculoDoSocioAtual]);

  // Filtragem da listagem
  const registrosPorSituacao = useMemo(
    () =>
      clientes.filter((item) =>
        situacao === "ativos"
          ? item.status !== "inativo"
          : item.status === "inativo",
      ),
    [clientes, situacao],
  );

  const contadoresTipo = useMemo(() => {
    const cotistasCount = registrosPorSituacao.filter((i) => !i.holding).length;
    const holdingsCount = registrosPorSituacao.filter((i) =>
      Boolean(i.holding),
    ).length;
    return {
      todos: registrosPorSituacao.length,
      cotista: cotistasCount,
      holding: holdingsCount,
    };
  }, [registrosPorSituacao]);

  const itensFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return registrosPorSituacao.filter((item) => {
      if (tipoFiltro === "cotista" && item.holding) return false;
      if (tipoFiltro === "holding" && !item.holding) return false;
      if (!termo) return true;
      const textoBusca = `${item.razao_social || ""} ${item.cnpj || ""} ${
        item.codigo_cliente || ""
      }`.toLowerCase();
      return textoBusca.includes(termo);
    });
  }, [registrosPorSituacao, tipoFiltro, busca]);

  const set = (campo: string, valor: string) =>
    setForm((atual) => ({
      ...atual,
      [campo]: campo.startsWith("email") ? valor : textoMaiusculo(valor),
    }));

  const setSocio = (campo: string, valor: string) =>
    setSocioForm((atual) => ({
      ...atual,
      [campo]: campo.startsWith("email") ? valor : textoMaiusculo(valor),
    }));

  const aoMudarCep = async (valor: string) => {
    const cep = formatarCep(valor);
    set("cep", cep);
    cepControllerRef.current?.abort();
    if (cep.replace(/\D/g, "").length !== 8) {
      setBuscandoCep(false);
      return;
    }
    const controller = new AbortController();
    cepControllerRef.current = controller;
    setBuscandoCep(true);
    try {
      const endereco = await consultarCep(cep, controller.signal);
      if (!endereco || controller.signal.aborted) return;
      setForm((atual) => ({
        ...atual,
        cep: endereco.cep,
        endereco: textoMaiusculo(
          [endereco.logradouro, endereco.bairro].filter(Boolean).join(", "),
        ),
        cidade: textoMaiusculo(endereco.cidade),
        uf: textoMaiusculo(endereco.uf),
      }));
      requestAnimationFrame(() => enderecoInputRef.current?.focus());
    } finally {
      if (cepControllerRef.current === controller) setBuscandoCep(false);
    }
  };

  const aoMudarCepSocio = async (valor: string, modo: "inicial" | "edicao") => {
    const cep = formatarCep(valor);
    if (modo === "inicial") {
      setSocioInicial((atual) => ({ ...atual, cep }));
    } else {
      setSocioForm((atual) => ({ ...atual, cep }));
    }
    cepSocioControllerRef.current?.abort();
    if (cep.replace(/\D/g, "").length !== 8) {
      setBuscandoCepSocio(false);
      return;
    }
    const controller = new AbortController();
    cepSocioControllerRef.current = controller;
    setBuscandoCepSocio(true);
    try {
      const endereco = await consultarCep(cep, controller.signal);
      if (!endereco || controller.signal.aborted) return;
      const patch = {
        cep: endereco.cep,
        endereco: textoMaiusculo(
          [endereco.logradouro, endereco.bairro].filter(Boolean).join(", "),
        ),
        cidade: textoMaiusculo(endereco.cidade),
        uf: textoMaiusculo(endereco.uf),
      };
      if (modo === "inicial") {
        setSocioInicial((atual) => ({ ...atual, ...patch }));
      } else {
        setSocioForm((atual) => ({ ...atual, ...patch }));
      }
      requestAnimationFrame(() => enderecoSocioInputRef.current?.focus());
    } finally {
      if (cepSocioControllerRef.current === controller)
        setBuscandoCepSocio(false);
    }
  };

  const alterarIdentidadeAdicional = (
    index: number,
    campo: "razao_social" | "cnpj",
    valor: string,
  ) =>
    setForm((atual) => ({
      ...atual,
      identidadesAdicionais: (
        Array.isArray(atual.identidadesAdicionais)
          ? atual.identidadesAdicionais
          : []
      ).map((item: Registro, i: number) =>
        i === index
          ? {
              ...item,
              [campo]:
                campo === "razao_social" ? textoMaiusculo(valor) : valor,
            }
          : item,
      ),
    }));

  const payloadIdentidadesAdicionais = () => {
    const linhas = (
      Array.isArray(form.identidadesAdicionais)
        ? form.identidadesAdicionais
        : []
    ) as Array<{ razao_social?: string; cnpj?: string }>;
    const preenchidas = linhas.map((item) => ({
      razao_social: String(item.razao_social || "").trim(),
      cnpj: String(item.cnpj || "").trim(),
    }));
    if (
      preenchidas.some(
        (item) => Boolean(item.razao_social) !== Boolean(item.cnpj),
      )
    )
      return null;
    const validas = preenchidas.filter((item) => item.razao_social && item.cnpj);
    return {
      razao_socials: validas.map((item) => textoMaiusculo(item.razao_social)),
      cnpjs: validas.map((item) => item.cnpj),
    };
  };

  const abrir = (id: string | null, comoHolding = false) => {
    cancelarBuscasCep();
    setAberto(id);
    setAba("gerais");
    setSocioId(undefined);
    setEditandoVinculoId(null);
    setConfirmandoExclusaoId(null);
    if (id === null) {
      setForm({ ...FORM_VAZIO, holding: comoHolding });
      setSocioInicial(SOCIO_VAZIO);
      setNovaAeronaveId("");
      setNovoPercentual("100");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const fechar = () => {
    cancelarBuscasCep();
    setAberto(undefined);
    setSocioId(undefined);
    setEditandoVinculoId(null);
    setConfirmandoExclusaoId(null);
  };

  const salvar = async () => {
    if (!String(form.razao_social || "").trim()) {
      exibirErro(
        ehHolding
          ? "Informe a razão social da holding."
          : "Informe a razão social do cotista.",
      );
      setAba("gerais");
      return;
    }
    const identidadesAdicionais = payloadIdentidadesAdicionais();
    if (!identidadesAdicionais) {
      exibirErro(
        "Preencha razão social e CNPJ em cada cadastro adicional, ou remova a linha incompleta.",
      );
      setAba("gerais");
      return;
    }
    if (novo && ehHolding && !novaAeronaveId) {
      exibirErro("Selecione a aeronave da holding e a cota do primeiro sócio.");
      setAba("gerais");
      return;
    }
    if (novo && ehHolding) {
      const percentualInicial = Number(novoPercentual);
      if (
        !Number.isFinite(percentualInicial) ||
        percentualInicial <= 0 ||
        percentualInicial > 100
      ) {
        exibirErro("Informe a cota do primeiro sócio entre 0,01 e 100%.");
        setAba("gerais");
        return;
      }
    }
    setSalvando(true);
    try {
      const emails = emailsParaSalvar(form.emails);
      if (novo && ehHolding) {
        const emailsHolding = emailsParaSalvar(
          [form.email_principal, form.emails].filter(Boolean).join(","),
        );
        const holding = await criarHoldingShare({
          ...apenasCampos(
            normalizarCadastro({
              ...form,
              nome: form.razao_social,
              conta_bancaria:
                form.fluxo_financeiro === "propria"
                  ? null
                  : form.conta_bancaria || null,
              fluxo_financeiro: form.fluxo_financeiro || "share",
              ...identidadesAdicionais,
              emails: emailsHolding,
            }),
            CAMPOS_HOLDING,
          ),
          aeronave_id: novaAeronaveId,
        });
        exibirSucesso(
          "Holding cadastrada. Agora vincule o primeiro sócio e a aeronave.",
        );
        cancelarBuscasCep();
        setAberto(holding.id);
        setSocioId("__novo__");
        setSocioForm({ ...SOCIO_VAZIO });
        setAeronaveId(novaAeronaveId);
        setPercentual(novoPercentual);
        setAba("socios");
      } else if (novo) {
        const pct = Number(novoPercentual);
        if (novaAeronaveId && (!Number.isFinite(pct) || pct <= 0 || pct > 100)) {
          throw new Error("Informe um percentual entre 0,01 e 100.");
        }
        const criado = await criarClienteShare({
          ...apenasCampos(
            normalizarCadastro({
              ...form,
              ...identidadesAdicionais,
              emails,
            }),
            CAMPOS_CLIENTE,
          ),
          holding: 0,
          ...(novaAeronaveId
            ? { aeronave_id: novaAeronaveId, percentual_sociedade: pct }
            : {}),
        });
        exibirSucesso("Cotista criado. Agora você pode anexar documentos.");
        cancelarBuscasCep();
        setAberto(criado.id);
        setAba("documentos");
      } else if (aberto) {
        if (selecionado?.holding) {
          await atualizarHoldingShare(
            aberto,
            apenasCampos(
              normalizarCadastro({
                ...form,
                nome: form.razao_social,
                ...identidadesAdicionais,
                emails: emailsParaSalvar(
                  [form.email_principal, form.emails].filter(Boolean).join(","),
                ),
                fluxo_financeiro: form.fluxo_financeiro || "share",
                conta_bancaria:
                  form.fluxo_financeiro === "propria"
                    ? null
                    : form.conta_bancaria || null,
              }),
              CAMPOS_HOLDING,
            ),
          );
        } else {
          await atualizarClienteShare(
            aberto,
            apenasCampos(
              normalizarCadastro({
                ...form,
                ...identidadesAdicionais,
                emails,
              }),
              CAMPOS_CLIENTE,
            ),
          );
        }
        exibirSucesso("Cadastro atualizado.");
      }
      carregar();
    } catch (e) {
      falha(e, "Não foi possível salvar o cadastro.");
    } finally {
      setSalvando(false);
    }
  };

  const alternarStatus = async () => {
    if (!aberto || !selecionado) return;
    try {
      const proximo = selecionado.status === "inativo" ? "ativo" : "inativo";
      if (selecionado.holding) {
        await atualizarHoldingShare(aberto, { ativo: proximo !== "inativo" });
      } else {
        await atualizarClienteShare(aberto, { status: proximo });
      }
      exibirSucesso(
        proximo === "inativo"
          ? "Cadastro movido para inativos."
          : "Cadastro reativado.",
      );
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status.");
    }
  };

  const alternarStatusSocio = async () => {
    if (!socioId || socioId === "__novo__") return;
    try {
      await atualizarSocioShare(socioId, {
        status: socioInativo ? "ativo" : "inativo",
      });
      exibirSucesso(
        socioInativo ? "Sócio reativado." : "Sócio movido para inativos.",
      );
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status do sócio.");
    }
  };

  const vincular = async () => {
    if (!aeronaveId) {
      exibirErro("Selecione uma aeronave para vincular.");
      return;
    }
    const pct = Number(percentual);
    if (!ehHolding && (!Number.isFinite(pct) || pct <= 0 || pct > 100)) {
      exibirErro("Informe um percentual entre 0,01 e 100.");
      return;
    }
    if (ehHolding && sociosDoCotista.length === 0) {
      setSocioId("__novo__");
      setSocioForm({ ...SOCIO_VAZIO });
      setAba("socios");
      exibirErro(
        "Cadastre o primeiro sócio da holding para registrar a aeronave e o rateio.",
      );
      return;
    }
    try {
      if (aberto && ehHolding) {
        const participacoes = sociosDoCotista
          .filter((socio) => socio.status !== "inativo")
          .map((socio) => ({
            socio,
            percentual: Number(
              vinculosDoCotista.find((v) => v.socio_id === socio.id)
                ?.percentual_sociedade ?? socio.percentual_sociedade,
            ),
          }));
        const soma = participacoes.reduce(
          (total, participacao) => total + participacao.percentual,
          0,
        );
        if (
          participacoes.length === 0 ||
          participacoes.some(
            (participacao) =>
              !Number.isFinite(participacao.percentual) ||
              participacao.percentual <= 0,
          ) ||
          Math.abs(soma - 100) > 0.0001
        ) {
          throw new Error(
            "Defina as cotas dos sócios para totalizar 100% antes de vincular outra aeronave.",
          );
        }
        await vincularAeronaveHolding(aberto, {
          aeronave_id: aeronaveId,
          percentual_sociedade: 100,
        });
        for (const participacao of participacoes) {
          await vincularAeronaveSocioShare(participacao.socio.id, {
            aeronave_id: aeronaveId,
            percentual_sociedade: participacao.percentual,
          });
        }
      } else if (aberto) {
        await vincularAeronaveCliente(aberto, {
          aeronave_id: aeronaveId,
          percentual_sociedade: pct,
          codigo_cliente: form.codigo_cliente || null,
        });
      } else {
        return;
      }
      exibirSucesso("Participação vinculada à aeronave.");
      setAeronaveId("");
      setPercentual("100");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível vincular a aeronave.");
    }
  };

  const iniciarNovoSocio = () => {
    if (!ehHolding || !aberto || novo) return;
    setSocioId("__novo__");
    setSocioForm({ ...SOCIO_VAZIO });
    setAeronaveId(
      Array.from(new Set(vinculosDoCotista.map((v) => v.aeronave_id)))[0] || "",
    );
    setPercentual("100");
    setAba("socios");
  };

  const salvarSocio = async () => {
    if (!aberto || socioId !== "__novo__") return;
    const nome = String(socioForm.nome || "").trim();
    const documento = String(socioForm.cpf || "").trim();
    if (!nome || !documento) {
      exibirErro("Informe o nome/razão social e CPF ou CNPJ do sócio.");
      return;
    }
    const pct = Number(percentual);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      exibirErro("Informe um percentual maior que 0 e menor ou igual a 100.");
      return;
    }
    if (!aeronaveId) {
      exibirErro("Selecione a aeronave vinculada à participação deste sócio.");
      return;
    }
    setSalvando(true);
    try {
      await criarSocioHoldingShare(aberto, {
        ...apenasCampos(
          normalizarCadastro({
            ...socioForm,
            cpf: documento,
            emails: emailsParaSalvar(socioForm.emails),
          }),
          CAMPOS_SOCIO,
        ),
        aeronave_id: aeronaveId,
        codigo_cliente:
          clientes.find((cliente) => cliente.id === socioForm.cliente_id)
            ?.codigo_cliente ||
          form.codigo_cliente ||
          null,
        modelo_aeronave:
          aeronaves.find((aeronave) => aeronave.id === aeronaveId)?.modelo ||
          null,
        percentual_sociedade: pct,
      });
      exibirSucesso("Sócio adicionado e participação da holding rateada.");
      setSocioId(undefined);
      setSocioForm({});
      setAeronaveId("");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível criar o sócio.");
    } finally {
      setSalvando(false);
    }
  };

  const salvarEdicaoSocio = async () => {
    if (!socioAtual || socioId === "__novo__") return;
    setSalvando(true);
    try {
      await atualizarSocioShare(
        socioAtual.id,
        apenasCampos(
          normalizarCadastro({
            ...socioForm,
            emails: emailsParaSalvar(socioForm.emails),
          }),
          CAMPOS_SOCIO,
        ),
      );
      // Se houver vínculo associado ao sócio e o percentual foi alterado, atualiza também
      if (vinculoDoSocioAtual && socioCotaEditada !== "") {
        const novoPct = Number(socioCotaEditada.replace(",", "."));
        const pctAtual = Number(vinculoDoSocioAtual.percentual_sociedade);
        if (
          Number.isFinite(novoPct) &&
          novoPct > 0 &&
          novoPct <= 100 &&
          novoPct !== pctAtual
        ) {
          await atualizarVinculoAeronaveShare(vinculoDoSocioAtual.id, {
            percentual_sociedade: novoPct,
          });
        }
      }
      exibirSucesso("Dados do sócio atualizados.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar os dados do sócio.");
    } finally {
      setSalvando(false);
    }
  };

  const salvarEdicaoVinculo = async (vinculoId: string) => {
    const novoPct = Number(percentualEditado.replace(",", "."));
    if (!Number.isFinite(novoPct) || novoPct <= 0 || novoPct > 100) {
      exibirErro("Informe um percentual entre 0,01 e 100.");
      return;
    }
    try {
      await atualizarVinculoAeronaveShare(vinculoId, {
        percentual_sociedade: novoPct,
      });
      exibirSucesso("Percentual da aeronave atualizado.");
      setEditandoVinculoId(null);
      carregar();
    } catch (e) {
      falha(e, "Não foi possível editar o vínculo da aeronave.");
    }
  };

  const confirmarExclusaoVinculo = async (vinculoId: string) => {
    try {
      await excluirVinculoAeronaveShare(vinculoId);
      exibirSucesso("Vínculo da aeronave removido.");
      setConfirmandoExclusaoId(null);
      carregar();
    } catch (e) {
      falha(e, "Não foi possível excluir o vínculo da aeronave.");
    }
  };

  const texto = (
    campo: string,
    label: string,
    props: { obrigatorio?: boolean; className?: string; placeholder?: string } = {},
  ) => (
    <Campo
      label={label}
      obrigatorio={props.obrigatorio}
      className={props.className}
    >
      <Input
        ref={campo === "endereco" ? enderecoInputRef : undefined}
        className={inputCls}
        placeholder={props.placeholder}
        value={String(form[campo] ?? "")}
        onChange={(e) => set(campo, e.target.value)}
      />
    </Campo>
  );

  const textoSocio = (
    campo: string,
    label: string,
    props: { obrigatorio?: boolean; className?: string; placeholder?: string } = {},
  ) => (
    <Campo
      label={label}
      obrigatorio={props.obrigatorio}
      className={props.className}
    >
      <Input
        ref={campo === "endereco" ? enderecoSocioInputRef : undefined}
        className={inputCls}
        placeholder={props.placeholder}
        value={String(socioForm[campo] ?? "")}
        onChange={(e) => setSocio(campo, e.target.value)}
      />
    </Campo>
  );

  const seletorAeronave = (
    valor: string,
    aoMudar: (v: string) => void,
    pct: string,
    aoMudarPct: (v: string) => void,
    desabilitarPct = false,
    placeholder = "Selecionar aeronave",
  ) => (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
      <Select
        value={valor || "__NONE__"}
        onValueChange={(v) => aoMudar(v === "__NONE__" ? "" : v)}
      >
        <SelectTrigger
          aria-label={placeholder}
          className={`${inputCls} w-full min-w-0`}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__NONE__">{placeholder}</SelectItem>
          {aeronaves
            .filter((item) => Boolean(item.id))
            .map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>
                {item.matricula_registro || "Aeronave"} ·{" "}
                {[item.fabricante, item.modelo].filter(Boolean).join(" ")}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <div className="relative">
        <Input
          type="number"
          min="0.01"
          max="100"
          step="0.01"
          value={pct}
          disabled={desabilitarPct}
          onChange={(e) => aoMudarPct(e.target.value)}
          aria-label="Percentual de participação"
          placeholder="100"
          className={`${inputCls} w-full pr-7 font-mono tabular-nums`}
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">
          %
        </span>
      </div>
    </div>
  );

  // ─────────── VIEW 1: DIRETÓRIO DE COTISTAS E HOLDINGS ───────────
  const renderDiretorio = () => (
    <div className="space-y-4">
      {/* Barra de controles e ações de criação separadas */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 max-w-xl">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="busca-cotista"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por razão social, CNPJ ou código..."
            className="h-9 w-full rounded-lg border-border bg-background pl-9 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex rounded-lg border border-border bg-background p-0.5"
          >
            {(
              [
                { valor: "lista", rotulo: "Lista", icone: <List size={14} /> },
                {
                  valor: "grade",
                  rotulo: "Grade",
                  icone: <LayoutGrid size={14} />,
                },
              ] as const
            ).map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                aria-pressed={visualizacao === opcao.valor}
                onClick={() => setVisualizacao(opcao.valor)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  visualizacao === opcao.valor
                    ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opcao.icone}
                {opcao.rotulo}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => abrir(null, false)}
            className="h-9 gap-1.5 text-xs font-semibold"
          >
            <Plus size={14} /> Novo cotista
          </Button>
          <Button
            type="button"
            onClick={() => abrir(null, true)}
            className="h-9 gap-1.5 bg-[var(--app-action)] text-xs font-semibold text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
          >
            <Building2 size={14} /> Nova holding
          </Button>
        </div>
      </div>

      {/* Painel principal com filtros segmentados por Modelo e Situação */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/20 px-4 py-2.5">
          {/* Segmentação por Modelo: Todos | Cotistas Diretos | Holdings */}
          <div
            role="tablist"
            aria-label="Tipo de entidade"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-0.5"
          >
            {(
              [
                {
                  id: "todos",
                  label: "Todos",
                  count: contadoresTipo.todos,
                },
                {
                  id: "cotista",
                  label: "Cotistas",
                  count: contadoresTipo.cotista,
                },
                {
                  id: "holding",
                  label: "Holdings",
                  count: contadoresTipo.holding,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tipoFiltro === tab.id}
                onClick={() => setTipoFiltro(tab.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  tipoFiltro === tab.id
                    ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
                <span
                  className={`rounded px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                    tipoFiltro === tab.id
                      ? "bg-white/20 text-current"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Segmentação por Situação: Ativos | Inativos */}
          <div
            role="tablist"
            aria-label="Situação cadastral"
            className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5"
          >
            {(["ativos", "inativos"] as const).map((valor) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={situacao === valor}
                onClick={() => setSituacao(valor)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                  situacao === valor
                    ? "bg-secondary text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {valor}
              </button>
            ))}
          </div>
        </div>

        {/* Cabeçalho da tabela em modo Lista */}
        {!grade && itensFiltrados.length > 0 && (
          <div className="hidden border-b border-border bg-secondary/10 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem_1.5rem] md:gap-4">
            <span>Entidade / Razão Social</span>
            <span>CNPJ / Código</span>
            <span>Composição e Aeronaves</span>
            <span>Situação</span>
            <span className="sr-only">Abrir</span>
          </div>
        )}

        {itensFiltrados.length ? (
          <ul
            className={
              grade
                ? "m-0 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3"
                : "m-0 divide-y divide-border p-0"
            }
          >
            {itensFiltrados.map((item) => {
              const ehItemHolding = Boolean(item.holding);
              const sociosItem = ehItemHolding
                ? socios.filter((s) => s.holding_id === item.id)
                : [];
              const aeronavesDoItem = vinculos.filter(
                (v) =>
                  v.cliente_id === item.id ||
                  (ehItemHolding &&
                    sociosItem.some((socio) => socio.id === v.socio_id)),
              );
              const matriculasUnicas = Array.from(
                new Set(
                  aeronavesDoItem
                    .map((v) => v.matricula_registro)
                    .filter(Boolean),
                ),
              );

              if (grade) {
                return (
                  <li key={item.id} className="min-w-0 list-none">
                    <button
                      type="button"
                      onClick={() => abrir(item.id)}
                      className="flex h-full w-full min-w-0 flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-[var(--gc)]/50 hover:bg-[var(--gc-soft)]/30 dark:hover:bg-white/[.03]"
                    >
                      <div className="flex w-full items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={item.url_logo || "/icon.png"}
                            alt={`Logo de ${item.razao_social || "entidade"}`}
                            onError={(e) => (e.currentTarget.src = "/icon.png")}
                            className="size-10 shrink-0 rounded-lg border border-border bg-white object-contain p-0.5"
                          />
                          <div className="min-w-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                ehItemHolding
                                  ? "bg-[var(--gc-soft)] text-[var(--gc)]"
                                  : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {ehItemHolding ? "Holding" : "Cotista"}
                            </span>
                            <strong className="mt-1 block truncate text-sm font-bold text-foreground">
                              {item.razao_social || "Sem razão social"}
                            </strong>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.status === "inativo"
                              ? "bg-amber-500/15 text-amber-600"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {item.status === "inativo" ? "Inativo" : "Ativo"}
                        </span>
                      </div>

                      <div className="space-y-2 border-t border-border/60 pt-2.5 text-xs">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="font-mono text-[11px] tabular-nums">
                            {item.cnpj || "CNPJ não informado"}
                          </span>
                          {item.codigo_cliente && (
                            <span className="font-mono text-[11px]">
                              #{item.codigo_cliente}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ehItemHolding && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-semibold">
                              <Users size={11} className="text-[var(--gc)]" />
                              {sociosItem.length}{" "}
                              {sociosItem.length === 1 ? "sócio" : "sócios"}
                            </span>
                          )}
                          {matriculasUnicas.length > 0 ? (
                            matriculasUnicas.map((mat) => (
                              <span
                                key={String(mat)}
                                className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold"
                              >
                                <Plane size={10} className="text-[var(--gc)]" />
                                {String(mat)}
                                {ehItemHolding ? " · 100% holding" : ""}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Sem aeronave
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              }

              return (
                <li key={item.id} className="min-w-0 list-none">
                  <button
                    type="button"
                    onClick={() => abrir(item.id)}
                    className="grid w-full min-w-0 grid-cols-1 items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[var(--gc-soft)]/40 dark:hover:bg-white/[.03] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem_1.5rem] md:gap-4"
                  >
                    {/* Coluna 1: Entidade */}
                    <span className="flex min-w-0 items-center gap-3">
                      <img
                        src={item.url_logo || "/icon.png"}
                        alt={`Logo de ${item.razao_social || "entidade"}`}
                        onError={(e) => (e.currentTarget.src = "/icon.png")}
                        className="size-9 shrink-0 rounded-lg border border-border bg-white object-contain p-0.5"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <strong className="truncate text-sm font-semibold text-foreground">
                            {item.razao_social || "Sem razão social"}
                          </strong>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              ehItemHolding
                                ? "bg-[var(--gc-soft)] text-[var(--gc)]"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {ehItemHolding ? "Holding" : "Cotista"}
                          </span>
                        </span>
                      </span>
                    </span>

                    {/* Coluna 2: CNPJ / Código */}
                    <span className="min-w-0 font-mono text-xs tabular-nums text-muted-foreground">
                      <span className="block truncate">
                        {item.cnpj || "CNPJ não informado"}
                      </span>
                      {item.codigo_cliente && (
                        <span className="block text-[11px] opacity-80">
                          Cód. {item.codigo_cliente}
                        </span>
                      )}
                    </span>

                    {/* Coluna 3: Estrutura (Sócios se Holding + Aeronaves) */}
                    <span className="flex flex-wrap items-center gap-1.5">
                      {ehItemHolding && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          <Users size={11} className="text-[var(--gc)]" />
                          {sociosItem.length}{" "}
                          {sociosItem.length === 1 ? "sócio" : "sócios"}
                        </span>
                      )}
                      {aeronavesDoItem.length > 0 ? (
                        (ehItemHolding
                      ? Array.from(
                          new Map(
                            aeronavesDoItem.map((v) => [v.aeronave_id, v]),
                          ).values(),
                        )
                      : aeronavesDoItem
                        ).slice(0, 3).map((v) => (
                          <span
                        key={v.aeronave_id || v.id}
                            className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium"
                          >
                            <Plane size={10} className="text-[var(--gc)]" />
                            {v.matricula_registro || "Aeronave"}
                        {ehItemHolding
                          ? " (100% da holding)"
                          : v.percentual_sociedade
                            ? ` (${formatarPercentual(v.percentual_sociedade)})`
                              : ""}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sem aeronave
                        </span>
                      )}
                    </span>

                    {/* Coluna 4: Situação */}
                    <span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === "inativo"
                            ? "bg-amber-500/15 text-amber-600"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            item.status === "inativo"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          }`}
                        />
                        {item.status === "inativo" ? "Inativo" : "Ativo"}
                      </span>
                    </span>

                    {/* Coluna 5: Indicador de navegação */}
                    <ChevronRight
                      size={15}
                      className="hidden text-muted-foreground md:block"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <p className="text-sm font-medium text-foreground">
              Nenhum registro encontrado para os filtros selecionados.
            </p>
            <p className="text-xs text-muted-foreground">
              Ajuste o termo de busca ou altere o filtro de tipo/situação.
            </p>
          </div>
        )}
      </section>
    </div>
  );

  // ─────────── VIEW 2: FLUXO DE CRIAÇÃO (NOVO COTISTA OU NOVA HOLDING) ───────────
  const renderFluxoCriacao = () => (
    <div className="space-y-4">
      {/* Seletor de modelo societário no topo da criação */}
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            {
              valor: false,
              titulo: "Cotista",
              subtitulo:
                "Pessoa física ou jurídica com participação direta na aeronave.",
              icone: <UserRound size={16} />,
            },
            {
              valor: true,
              titulo: "Holding Compartilhada",
              subtitulo:
                "Empresa administradora com múltiplos sócios e rateio interno de cotas.",
              icone: <Building2 size={16} />,
            },
          ] as const
        ).map((opcao) => {
          const ativo = ehHolding === opcao.valor;
          return (
            <button
              key={String(opcao.valor)}
              type="button"
              onClick={() =>
                setForm((atual) => ({ ...atual, holding: opcao.valor }))
              }
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                ativo
                  ? "border-[var(--gc)] bg-[var(--gc-soft)]/50 dark:bg-white/[.04]"
                  : "border-border bg-card hover:border-border/80"
              }`}
            >
              <span
                className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                  ativo
                    ? "bg-[var(--gc)] text-white"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {opcao.icone}
              </span>
              <span className="min-w-0">
                <strong className="block text-sm font-bold text-foreground">
                  {opcao.titulo}
                </strong>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {opcao.subtitulo}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Bloco 1: Identificação */}
      <SecaoBloco
        numero="1"
        titulo={ehHolding ? "Dados da Holding" : "Dados do Cotista"}
        descricao="Identificação e administrativa principal."
      >
        <div className="grid gap-4 sm:grid-cols-6">
          {texto("razao_social", "Razão social", {
            obrigatorio: true,
            className: "sm:col-span-4",
          })}
          {texto("codigo_cliente", "Código interno", {
            className: "sm:col-span-2",
            placeholder: "Ex.: COT-001",
          })}
          {texto("cnpj", "CNPJ", {
            className: "sm:col-span-2",
            placeholder: "00.000.000/0000-00",
          })}
          {texto("inscricao_estadual", "Inscrição estadual", {
            className: "sm:col-span-2",
          })}
          {texto("proprietario", "Responsável / administrador", {
            className: "sm:col-span-2",
          })}

          {ehHolding && (
            <div className="grid gap-3 rounded-lg border border-border bg-secondary/20 p-3.5 sm:col-span-6 sm:grid-cols-2">
              <Campo label="Administração financeira da holding" obrigatorio>
                <Select
                  value={String(form.fluxo_financeiro || "share").toLowerCase()}
                  onValueChange={(valor) =>
                    setForm((atual) => ({
                      ...atual,
                      fluxo_financeiro: valor,
                      ...(valor === "propria" ? { conta_bancaria: "" } : {}),
                    }))
                  }
                >
                  <SelectTrigger className={inputCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="share">
                      Share Brasil (conta e extrato da holding)
                    </SelectItem>
                    <SelectItem value="propria">
                      Própria (cada sócio paga sua despesa)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              {form.fluxo_financeiro !== "propria" ? (
                texto("conta_bancaria", "Conta bancária da holding", {
                  placeholder: "Banco / Agência / Conta",
                })
              ) : (
                <div className="flex items-center text-xs text-muted-foreground">
                  No fluxo próprio, o rateio financeiro segue direto para cada
                  sócio, dispensando conta bancária da holding.
                </div>
              )}
            </div>
          )}
        </div>
      </SecaoBloco>

      {/* Bloco 2: Se Holding -> Primeiro Sócio Obrigatório | Se Cotista -> Contato & Endereço */}
      {ehHolding ? (
        <SecaoBloco
          numero="2"
          titulo="Primeiro Sócio"
          descricao="Toda holding exige ao menos um sócio vinculado para rateio inicial da aeronave."
        >
          <div className="grid gap-4 sm:grid-cols-6">
            <Campo
              label="Importar de cotista já cadastrado (opcional)"
              className="sm:col-span-6"
            >
              <Select
                value={String(socioInicial.cliente_id || "__NONE__")}
                onValueChange={(value) => {
                  if (value === "__NONE__") {
                    setSocioInicial((atual) => ({ ...atual, cliente_id: null }));
                    return;
                  }
                  const cliente = clientes.find((item) => item.id === value);
                  if (!cliente) return;
                  setSocioInicial((atual) => ({
                    ...atual,
                    cliente_id: value,
                    nome: cliente.razao_social || atual.nome,
                    cpf: cliente.cnpj || atual.cpf,
                    email_principal:
                      cliente.email_principal || atual.email_principal,
                    telefone: cliente.telefone_cliente || atual.telefone,
                    cep: cliente.cep || atual.cep,
                    endereco: cliente.endereco || atual.endereco,
                    cidade: cliente.cidade || atual.cidade,
                    uf: cliente.uf || atual.uf,
                  }));
                }}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue placeholder="Preencher manualmente" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__NONE__">
                    Preencher dados manualmente
                  </SelectItem>
                  {clientes
                    .filter((item) => !item.holding)
                    .map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.razao_social} · {item.cnpj || "sem documento"}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Campo>

            <Campo
              label="Nome / Razão social do sócio"
              obrigatorio
              className="sm:col-span-4"
            >
              <Input
                className={inputCls}
                value={String(socioInicial.nome ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    nome: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
            <Campo
              label="CPF ou CNPJ"
              obrigatorio
              className="sm:col-span-2"
            >
              <Input
                className={`${inputCls} font-mono`}
                value={String(socioInicial.cpf ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    cpf: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
            <Campo label="E-mail principal" className="sm:col-span-3">
              <Input
                type="email"
                className={inputCls}
                value={String(socioInicial.email_principal ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    email_principal: e.target.value,
                  }))
                }
              />
            </Campo>
            <Campo label="Telefone" className="sm:col-span-3">
              <Input
                className={inputCls}
                placeholder="(00) 00000-0000"
                value={String(socioInicial.telefone ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    telefone: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
            <Campo label="CEP" className="sm:col-span-2">
              <div className="relative">
                <Input
                  inputMode="numeric"
                  maxLength={9}
                  className={`${inputCls} pr-9 font-mono`}
                  placeholder="00000-000"
                  value={String(socioInicial.cep ?? "")}
                  onChange={(e) => void aoMudarCepSocio(e.target.value, "inicial")}
                />
                {buscandoCepSocio && (
                  <Loader2
                    size={14}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
                  />
                )}
              </div>
            </Campo>
            <Campo label="Endereço" className="sm:col-span-4">
              <Input
                ref={enderecoSocioInputRef}
                className={inputCls}
                value={String(socioInicial.endereco ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    endereco: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
            <Campo label="Cidade" className="sm:col-span-4">
              <Input
                className={inputCls}
                value={String(socioInicial.cidade ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    cidade: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
            <Campo label="UF" className="sm:col-span-2">
              <Input
                maxLength={2}
                className={inputCls}
                value={String(socioInicial.uf ?? "")}
                onChange={(e) =>
                  setSocioInicial((atual) => ({
                    ...atual,
                    uf: textoMaiusculo(e.target.value),
                  }))
                }
              />
            </Campo>
          </div>
        </SecaoBloco>
      ) : (
        <SecaoBloco
          numero="2"
          titulo="Contato e Endereço (Opcional)"
          descricao="Você também poderá completar ou editar estes dados depois."
        >
          <div className="grid gap-4 sm:grid-cols-6">
            {texto("telefone_cliente", "Telefone principal", {
              className: "sm:col-span-2",
              placeholder: "(00) 00000-0000",
            })}
            <Campo label="E-mail principal" className="sm:col-span-2">
              <Input
                type="email"
                className={inputCls}
                value={String(form.email_principal ?? "")}
                onChange={(e) => set("email_principal", e.target.value)}
              />
            </Campo>
            {texto("contato_financeiro", "Contato financeiro", {
              className: "sm:col-span-2",
            })}
            <Campo label="CEP" className="sm:col-span-2">
              <div className="relative">
                <Input
                  inputMode="numeric"
                  maxLength={9}
                  className={`${inputCls} pr-9 font-mono`}
                  placeholder="00000-000"
                  value={String(form.cep ?? "")}
                  onChange={(e) => void aoMudarCep(e.target.value)}
                />
                {buscandoCep && (
                  <Loader2
                    size={14}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
                  />
                )}
              </div>
            </Campo>
            {texto("endereco", "Endereço", { className: "sm:col-span-4" })}
            {texto("cidade", "Cidade", { className: "sm:col-span-4" })}
            {texto("uf", "UF", { className: "sm:col-span-2" })}
          </div>
        </SecaoBloco>
      )}

      {/* Bloco 3: Aeronave & Participação */}
      <SecaoBloco
        numero="3"
        titulo={
          ehHolding
            ? "Aeronave e Cota Inicial da Holding"
            : "Vínculo Inicial de Aeronave (Opcional)"
        }
        descricao={
          ehHolding
            ? "Selecione a aeronave operada pela holding e o percentual inicial deste primeiro sócio."
            : "Vincule uma aeronave agora ou faça isso posteriormente na aba Aeronaves."
        }
      >
        <div className="max-w-xl">
          <Campo
            label={
              ehHolding
                ? "Aeronave e percentual da cota do 1º sócio"
                : "Aeronave e percentual de participação"
            }
            obrigatorio={ehHolding}
          >
            {seletorAeronave(
              novaAeronaveId,
              setNovaAeronaveId,
              novoPercentual,
              setNovoPercentual,
              !novaAeronaveId,
              ehHolding ? "Selecionar aeronave" : "Não vincular agora",
            )}
          </Campo>
        </div>
      </SecaoBloco>
    </div>
  );

  // ─────────── VIEW 3: WORKSPACE DE SÓCIOS & RATEIO (HOLDING) ───────────
  const renderSociosHolding = () => {
    const rateioCompleto =
      Math.abs(resumoRateioHolding.totalPercentual - 100) < 0.01;
    const rateioExcedido = resumoRateioHolding.totalPercentual > 100.01;

    return (
      <div className="space-y-4">
        {/* Faixa de resumo societário e rateio */}
        <div className="grid gap-3 rounded-xl border border-border bg-secondary/20 p-3.5 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-card px-3.5 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Sócios na holding
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <strong className="font-mono text-lg font-bold tabular-nums">
                {resumoRateioHolding.ativos}
              </strong>
              <span className="text-xs text-muted-foreground">
                {resumoRateioHolding.ativos === 1 ? "ativo" : "ativos"}
                {resumoRateioHolding.inativos > 0
                  ? ` · ${resumoRateioHolding.inativos} inativo(s)`
                  : ""}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <PieChart size={12} /> Total rateado (ativos)
            </span>
            <div className="mt-1 flex items-center gap-2">
              <strong
                className={`font-mono text-lg font-bold tabular-nums ${
                  rateioExcedido
                    ? "text-red-600"
                    : rateioCompleto
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600"
                }`}
              >
                {formatarPercentual(resumoRateioHolding.totalPercentual)}
              </strong>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  rateioExcedido
                    ? "bg-red-500/15 text-red-600"
                    : rateioCompleto
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                {rateioExcedido
                  ? "Acima de 100%"
                  : rateioCompleto
                    ? "Fechado 100%"
                    : `Falta ${formatarPercentual(
                        Math.max(0, 100 - resumoRateioHolding.totalPercentual),
                      )}`}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card px-3.5 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Regime financeiro
            </span>
            <p className="mt-1 text-sm font-bold text-foreground">
              {form.fluxo_financeiro === "propria"
                ? "Própria (direto por sócio)"
                : "Conta Share Brasil"}
            </p>
          </div>
        </div>

        {/* Layout Master-Detail: Lista de sócios à esquerda | Dossiê do sócio à direita */}
        <div className="grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
          {/* Coluna Esquerda: Lista de Sócios */}
          <aside className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/20 px-3.5 py-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Quadro societário
              </span>
              <Button
                type="button"
                size="sm"
                onClick={iniciarNovoSocio}
                className="h-7 gap-1 bg-[var(--app-action)] px-2.5 text-[11px] font-semibold text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
              >
                <Plus size={12} /> Novo sócio
              </Button>
            </div>

            {sociosDoCotista.length === 0 && socioId !== "__novo__" ? (
              <div className="p-5 text-center text-xs text-muted-foreground">
                Nenhum sócio cadastrado nesta holding. Clique em{" "}
                <strong>Novo sócio</strong> para iniciar.
              </div>
            ) : (
              <ul className="m-0 divide-y divide-border p-0">
                {socioId === "__novo__" && (
                  <li className="list-none bg-[var(--gc-soft)]/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--gc)]">
                        + Novo sócio em cadastro
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Preencha os dados ao lado e salve.
                    </p>
                  </li>
                )}

                {sociosDoCotista.map((socio) => {
                  const selecionadoSocio = socioId === socio.id;
                  const vinculo = vinculosDoCotista.find(
                    (v) => v.socio_id === socio.id,
                  );
                  const pct =
                    vinculo?.percentual_sociedade ?? socio.percentual_sociedade;
                  const inativo = socio.status === "inativo";

                  return (
                    <li key={socio.id} className="list-none">
                      <button
                        type="button"
                        onClick={() => setSocioId(socio.id)}
                        aria-pressed={selecionadoSocio}
                        className={`flex w-full items-start justify-between gap-2.5 p-3 text-left transition-colors ${
                          selecionadoSocio
                            ? "bg-[var(--gc-soft)]/70 dark:bg-white/[.06]"
                            : "hover:bg-secondary/30"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${
                                inativo ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                            />
                            <strong className="truncate text-xs font-bold text-foreground">
                              {socio.nome || "Sócio sem nome"}
                            </strong>
                          </div>
                          <span className="mt-1 block truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                            {socio.cpf || "CPF/CNPJ não informado"}
                          </span>
                          {vinculo?.matricula_registro && (
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                              <Plane size={10} />
                              {vinculo.matricula_registro}
                            </span>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {pct !== undefined && pct !== null && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                selecionadoSocio
                                  ? "bg-[var(--gc)] text-white"
                                  : "bg-secondary text-foreground"
                              }`}
                            >
                              {formatarPercentual(pct)}
                            </span>
                          )}
                          {inativo && (
                            <span className="text-[10px] font-semibold uppercase text-amber-600">
                              Inativo
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Coluna Direita: Dossiê Individual do Sócio */}
          <div className="min-w-0">
            {socioAtual || socioId === "__novo__" ? (
              <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--gc)]">
                      {socioId === "__novo__"
                        ? "Novo membro da holding"
                        : "Ficha individual do sócio"}
                    </span>
                    <h3 className="mt-0.5 text-base font-bold text-foreground">
                      {socioId === "__novo__"
                        ? "Cadastrar sócio"
                        : socioAtual?.nome || "Sócio"}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {socioId === "__novo__" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSocioId(sociosDoCotista[0]?.id ?? undefined)
                        }
                        className="h-8 text-xs"
                      >
                        Cancelar
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void alternarStatusSocio()}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <ShieldCheck size={13} />
                        {socioInativo ? "Reativar sócio" : "Inativar sócio"}
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      disabled={salvando}
                      onClick={() =>
                        void (socioId === "__novo__"
                          ? salvarSocio()
                          : salvarEdicaoSocio())
                      }
                      className="h-8 gap-1.5 bg-[var(--app-action)] text-xs text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
                    >
                      <Save size={13} />
                      {socioId === "__novo__"
                        ? "Criar sócio"
                        : "Salvar sócio"}
                    </Button>
                  </div>
                </div>

                {socioId === "__novo__" && (
                  <div className="grid gap-4 rounded-lg border border-border bg-secondary/20 p-3.5 sm:grid-cols-2">
                    {sociosDoCotista.length === 0 ? (
                      <Campo
                        label="Aeronave da holding e cota do 1º sócio"
                        obrigatorio
                        className="sm:col-span-2"
                      >
                        {seletorAeronave(
                          aeronaveId,
                          setAeronaveId,
                          percentual,
                          setPercentual,
                          false,
                          "Selecionar aeronave",
                        )}
                      </Campo>
                    ) : (
                      <Campo
                        label="Aeronave vinculada e percentual da cota"
                        obrigatorio
                      >
                        {seletorAeronave(
                          aeronaveId,
                          setAeronaveId,
                          percentual,
                          setPercentual,
                          false,
                        )}
                      </Campo>
                    )}

                    <Campo
                      label="Importar de cotista existente (opcional)"
                      className={
                        sociosDoCotista.length === 0 ? "sm:col-span-2" : ""
                      }
                    >
                      <Select
                        value={String(socioForm.cliente_id || "__NONE__")}
                        onValueChange={(value) => {
                          if (value === "__NONE__") {
                            setSocioForm((atual) => ({
                              ...atual,
                              cliente_id: null,
                            }));
                            return;
                          }
                          const cliente = clientes.find(
                            (item) => item.id === value,
                          );
                          if (!cliente) return;
                          setSocioForm((atual) => ({
                            ...atual,
                            cliente_id: value,
                            nome: cliente.razao_social || atual.nome,
                            cpf: cliente.cnpj || atual.cpf,
                            email_principal:
                              cliente.email_principal || atual.email_principal,
                            telefone:
                              cliente.telefone_cliente || atual.telefone,
                            contato_financeiro:
                              cliente.contato_financeiro ||
                              atual.contato_financeiro,
                            telefone_financeiro:
                              cliente.telefone_financeiro ||
                              atual.telefone_financeiro,
                            cep: cliente.cep || atual.cep,
                            endereco: cliente.endereco || atual.endereco,
                            cidade: cliente.cidade || atual.cidade,
                            uf: cliente.uf || atual.uf,
                          }));
                        }}
                      >
                        <SelectTrigger className={inputCls}>
                          <SelectValue placeholder="Cadastrar manualmente" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">
                            Cadastrar manualmente
                          </SelectItem>
                          {clientes
                            .filter((item) => !item.holding)
                            .map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.razao_social} ·{" "}
                                {item.cnpj || "sem documento"}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </Campo>
                  </div>
                )}

                {/* Subseção: Identificação & Participação */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Identificação e participação
                  </h4>
                  <div className="grid gap-3.5 sm:grid-cols-6">
                    {textoSocio("nome", "Nome / Razão social", {
                      obrigatorio: true,
                      className:
                        socioId !== "__novo__" && vinculoDoSocioAtual
                          ? "sm:col-span-3"
                          : "sm:col-span-4",
                    })}
                    {textoSocio("cpf", "CPF ou CNPJ", {
                      obrigatorio: true,
                      className: "sm:col-span-2",
                    })}
                    {socioId !== "__novo__" && vinculoDoSocioAtual && (
                      <Campo
                        label="Cota (%)"
                        hint={vinculoDoSocioAtual.matricula_registro || ""}
                        className="sm:col-span-1"
                      >
                        <div className="relative">
                          <Input
                            type="number"
                            min="0.01"
                            max="100"
                            step="0.01"
                            value={socioCotaEditada}
                            onChange={(e) =>
                              setSocioCotaEditada(e.target.value)
                            }
                            className={`${inputCls} pr-6 font-mono tabular-nums`}
                          />
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[11px] text-muted-foreground">
                            %
                          </span>
                        </div>
                      </Campo>
                    )}
                  </div>
                </div>

                {/* Subseção: Contato & Financeiro do Sócio */}
                <div className="space-y-3 border-t border-border/70 pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Contato e financeiro
                  </h4>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <Campo label="E-mail principal">
                      <Input
                        type="email"
                        className={inputCls}
                        value={String(socioForm.email_principal ?? "")}
                        onChange={(e) =>
                          setSocio("email_principal", e.target.value)
                        }
                      />
                    </Campo>
                    <Campo label="E-mails adicionais">
                      <Input
                        className={inputCls}
                        value={String(socioForm.emails ?? "")}
                        onChange={(e) => setSocio("emails", e.target.value)}
                        placeholder="Separados por vírgula"
                      />
                    </Campo>
                    {textoSocio("telefone", "Telefone principal")}
                    {textoSocio("contato_financeiro", "Contato financeiro")}
                    {textoSocio("telefone_financeiro", "Telefone financeiro")}
                  </div>
                </div>

                {/* Subseção: Endereço do Sócio */}
                <div className="space-y-3 border-t border-border/70 pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Endereço
                  </h4>
                  <div className="grid gap-3.5 sm:grid-cols-6">
                    <Campo label="CEP" className="sm:col-span-2">
                      <div className="relative">
                        <Input
                          inputMode="numeric"
                          maxLength={9}
                          className={`${inputCls} pr-9 font-mono`}
                          placeholder="00000-000"
                          value={String(socioForm.cep ?? "")}
                          onChange={(e) =>
                            void aoMudarCepSocio(e.target.value, "edicao")
                          }
                        />
                        {buscandoCepSocio && (
                          <Loader2
                            size={14}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
                          />
                        )}
                      </div>
                    </Campo>
                    {textoSocio("endereco", "Endereço", {
                      className: "sm:col-span-4",
                    })}
                    {textoSocio("cidade", "Cidade", {
                      className: "sm:col-span-4",
                    })}
                    {textoSocio("uf", "UF", { className: "sm:col-span-2" })}
                  </div>
                </div>

                {/* Subseção: Documentos Individuais do Sócio */}
                {socioAtual && (
                  <div className="space-y-3 border-t border-border/70 pt-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Documentos do sócio
                    </h4>
                    <AreaAnexo>
                      <AnexoSocio
                        key={socioAtual.id}
                        socioId={socioAtual.id}
                        aoConcluir={carregar}
                      />
                    </AreaAnexo>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[14rem] items-center justify-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Selecione um sócio na lista ao lado ou cadastre um novo membro.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ─────────── VIEW 4: CONTEÚDO DAS ABAS DE CADASTRO EXISTENTE ───────────
  const renderConteudoAba = () => {
    if (aba === "socios") {
      return renderSociosHolding();
    }

    if (aba === "aeronaves") {
      return (
        <div className="space-y-5">
          {/* Formulário de novo vínculo */}
          <div className="rounded-xl border border-border bg-secondary/20 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Vincular nova aeronave
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {ehHolding
                ? "A aeronave será vinculada como 100% da holding; as cotas atuais dos sócios serão aplicadas."
                : "Adicione uma aeronave vinculada a este cotista e informe seu percentual de participação."}
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              {seletorAeronave(
                aeronaveId,
                setAeronaveId,
                ehHolding ? "100" : percentual,
                setPercentual,
                ehHolding,
              )}
              <Button
                type="button"
                onClick={() => void vincular()}
                className="h-9 gap-1.5 bg-[var(--app-action)] text-xs text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
              >
                <Plus size={14} /> Vincular aeronave
              </Button>
            </div>
          </div>

          {/* Lista estruturada de aeronaves vinculadas */}
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border bg-secondary/20 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Aeronaves e cotas dos sócios (
              {ehHolding
                ? new Set(vinculosDoCotista.map((v) => v.aeronave_id)).size
                : vinculosDoCotista.length}
              )
            </div>
            {vinculosDoCotista.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhuma aeronave vinculada até o momento.
              </p>
            ) : (
              <ul className="m-0 divide-y divide-border p-0">
                {vinculosDoCotista.map((item) => {
                  const socioVinculado = ehHolding
                    ? sociosDoCotista.find((s) => s.id === item.socio_id)
                    : undefined;
                  const primeiroVinculoDaAeronave =
                    !ehHolding ||
                    vinculosDoCotista.find(
                      (v) => v.aeronave_id === item.aeronave_id,
                    )?.id === item.id;
                  const estaEditando = editandoVinculoId === item.id;
                  const estaConfirmandoExclusao =
                    confirmandoExclusaoId === item.id;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {primeiroVinculoDaAeronave ? (
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--gc-soft)] text-[var(--gc)]">
                            <Plane size={16} />
                          </span>
                        ) : (
                          <span className="size-9 shrink-0" />
                        )}
                        <div className="min-w-0">
                          {primeiroVinculoDaAeronave && (
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="font-mono text-sm font-bold text-foreground">
                                {item.matricula_registro || "Aeronave"}
                              </strong>
                              <span className="text-xs text-muted-foreground">
                                {[item.fabricante, item.modelo]
                                  .filter(Boolean)
                                  .join(" ")}
                              </span>
                              {ehHolding && (
                                <span className="rounded-md bg-[var(--gc-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gc)]">
                                  100% da holding
                                </span>
                              )}
                            </div>
                          )}
                          {socioVinculado && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Cota do sócio:{" "}
                              <strong className="font-semibold text-foreground">
                                {socioVinculado.nome}
                              </strong>
                              {" · "}
                              {formatarPercentual(item.percentual_sociedade)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {estaEditando ? (
                          <>
                            <div className="relative w-24">
                              <Input
                                type="number"
                                min="0.01"
                                max="100"
                                step="0.01"
                                value={percentualEditado}
                                onChange={(e) =>
                                  setPercentualEditado(e.target.value)
                                }
                                className="h-8 pr-6 font-mono text-xs tabular-nums"
                                autoFocus
                              />
                              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[11px] text-muted-foreground">
                                %
                              </span>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void salvarEdicaoVinculo(item.id)}
                              className="h-8 gap-1 bg-[var(--app-action)] px-2.5 text-xs text-[var(--app-action-text)]"
                            >
                              <Check size={13} /> Salvar
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setEditandoVinculoId(null)}
                              className="h-8 px-2 text-xs"
                            >
                              <X size={13} />
                            </Button>
                          </>
                        ) : estaConfirmandoExclusao ? (
                          <>
                            <span className="text-xs font-medium text-red-600">
                              Remover vínculo?
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                void confirmarExclusaoVinculo(item.id)
                              }
                              className="h-8 bg-red-600 px-2.5 text-xs text-white hover:bg-red-700"
                            >
                              Confirmar
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmandoExclusaoId(null)}
                              className="h-8 px-2.5 text-xs"
                            >
                              Cancelar
                            </Button>
                          </>
                        ) : (
                          <>
                            <span className="rounded-md bg-secondary px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                              {formatarPercentual(item.percentual_sociedade)}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setConfirmandoExclusaoId(null);
                                setEditandoVinculoId(item.id);
                                setPercentualEditado(
                                  String(item.percentual_sociedade ?? "100"),
                                );
                              }}
                              className="h-8 gap-1 px-2.5 text-xs"
                            >
                              <Pencil size={12} /> Cota
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditandoVinculoId(null);
                                setConfirmandoExclusaoId(item.id);
                              }}
                              aria-label="Excluir vínculo"
                              className="h-8 px-2 text-xs text-muted-foreground hover:text-red-600"
                            >
                              <Trash2 size={13} />
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      );
    }

    if (aba === "endereco") {
      return (
        <div className="grid gap-4 sm:grid-cols-6">
          <Campo label="CEP" className="sm:col-span-2">
            <div className="relative">
              <Input
                inputMode="numeric"
                maxLength={9}
                className={`${inputCls} pr-9 font-mono`}
                placeholder="00000-000"
                value={String(form.cep ?? "")}
                onChange={(event) => void aoMudarCep(event.target.value)}
              />
              {buscandoCep && (
                <Loader2
                  size={15}
                  aria-label="Buscando CEP"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
                />
              )}
            </div>
          </Campo>
          {texto("endereco", "Endereço", {
            className: "sm:col-span-4",
            placeholder: "Rua, avenida, número e bairro",
          })}
          {texto("cidade", "Cidade", { className: "sm:col-span-4" })}
          {texto("uf", "UF", { className: "sm:col-span-2", placeholder: "SP" })}
        </div>
      );
    }

    if (aba === "contato") {
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("telefone_cliente", "Telefone principal", {
            placeholder: "(00) 00000-0000",
          })}
          {texto("telefone_financeiro", "Telefone financeiro")}
          {texto("telefone_outro", "Telefone alternativo")}
          {texto("contato_financeiro", "Contato financeiro")}
          <Campo label="E-mail principal">
            <Input
              type="email"
              className={inputCls}
              value={String(form.email_principal ?? "")}
              onChange={(e) => set("email_principal", e.target.value)}
              placeholder="nome@empresa.com.br"
            />
          </Campo>
          <Campo label="E-mails adicionais">
            <Input
              className={inputCls}
              value={String(form.emails ?? "")}
              onChange={(e) => set("emails", e.target.value)}
              placeholder="Separados por vírgula"
            />
          </Campo>
          {ehHolding &&
            form.fluxo_financeiro !== "propria" &&
            texto("conta_bancaria", "Conta bancária da holding", {
              className: "sm:col-span-2",
            })}
        </div>
      );
    }

    if (aba === "documentos") {
      return !aberto ? null : (
        <DocumentosCotista
          key={`documentos-${aberto}`}
          clienteId={aberto}
          documentos={documentosDoCliente}
          aoAtualizar={carregar}
          aoSucesso={exibirSucesso}
          aoErro={exibirErro}
        />
      );
    }

    // Aba "gerais" (Dados gerais / Dados da holding)
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-6">
          {texto("razao_social", "Razão social", {
            obrigatorio: true,
            className: "sm:col-span-4",
          })}
          {texto("codigo_cliente", "Código do cliente", {
            className: "sm:col-span-2",
          })}
          {texto("cnpj", "CNPJ", {
            className: "sm:col-span-2",
            placeholder: "00.000.000/0000-00",
          })}
          {texto("inscricao_estadual", "Inscrição estadual", {
            className: "sm:col-span-2",
          })}
          {texto("proprietario", "Responsável / proprietário", {
            className: "sm:col-span-2",
          })}

          {ehHolding && (
            <div className="grid gap-3 rounded-xl border border-border bg-secondary/20 p-4 sm:col-span-6 sm:grid-cols-2">
              <Campo label="Administração financeira da holding">
                <Select
                  value={String(form.fluxo_financeiro || "share").toLowerCase()}
                  onValueChange={(valor) =>
                    setForm((atual) => ({
                      ...atual,
                      fluxo_financeiro: valor,
                      ...(valor === "propria" ? { conta_bancaria: "" } : {}),
                    }))
                  }
                >
                  <SelectTrigger className={inputCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="share">Share Brasil</SelectItem>
                    <SelectItem value="propria">
                      Própria · cada sócio paga sua despesa
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              <div className="flex items-center text-xs text-muted-foreground">
                Share Brasil utiliza a conta e o extrato da holding. No fluxo
                próprio, cada sócio recebe seu rateio diretamente e não exige
                conta bancária própria da holding.
              </div>
            </div>
          )}
        </div>

        {/* Outros CNPJs e razões sociais */}
        <section className="grid gap-3 rounded-xl border border-border bg-secondary/20 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">
                Outros CNPJs e razões sociais
              </h3>
            
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() =>
                setForm((atual) => ({
                  ...atual,
                  identidadesAdicionais: [
                    ...(Array.isArray(atual.identidadesAdicionais)
                      ? atual.identidadesAdicionais
                      : []),
                    { razao_social: "", cnpj: "" },
                  ],
                }))
              }
            >
              <Plus size={13} /> Adicionar CNPJ
            </Button>
          </div>
          {(Array.isArray(form.identidadesAdicionais)
            ? form.identidadesAdicionais
            : []
          ).map((item: Registro, index: number) => (
            <div
              key={index}
              className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end"
            >
              <Campo label={`Razão social adicional ${index + 1}`}>
                <Input
                  className={inputCls}
                  value={String(item.razao_social ?? "")}
                  onChange={(event) =>
                    alterarIdentidadeAdicional(
                      index,
                      "razao_social",
                      event.target.value,
                    )
                  }
                />
              </Campo>
              <Campo label="CNPJ">
                <Input
                  className={`${inputCls} font-mono`}
                  inputMode="numeric"
                  maxLength={18}
                  placeholder="00.000.000/0000-00"
                  value={String(item.cnpj ?? "")}
                  onChange={(event) =>
                    alterarIdentidadeAdicional(index, "cnpj", event.target.value)
                  }
                />
              </Campo>
              <Button
                type="button"
                variant="outline"
                aria-label={`Remover cadastro adicional ${index + 1}`}
                className="h-9 px-2.5 text-xs"
                onClick={() =>
                  setForm((atual) => ({
                    ...atual,
                    identidadesAdicionais: (
                      Array.isArray(atual.identidadesAdicionais)
                        ? atual.identidadesAdicionais
                        : []
                    ).filter((_: Registro, i: number) => i !== index),
                  }))
                }
              >
                <X size={14} />
              </Button>
            </div>
          ))}
        </section>

        {/* Observações internas */}
        <Campo label="Observações internas">
          <Textarea
            rows={3}
            className="bg-card text-sm"
            value={String(form.observacoes ?? "")}
            onChange={(e) => set("observacoes", e.target.value)}
            placeholder="Notas operacionais ou financeiras relevantes para a equipe."
          />
        </Campo>

        {/* Logotipo */}
        {selecionado && (
          <AreaAnexo>
            <AnexoCliente
              key={`logo-${aberto}`}
              clienteId={aberto as string}
              holding={Boolean(selecionado.holding)}
              tipo="logo"
              aoConcluir={carregar}
            />
          </AreaAnexo>
        )}
      </div>
    );
  };

  // ─────────── CONTAINER DE FORMULÁRIO / DETALHE ───────────
  const renderFormulario = () => (
    <div className="space-y-4">
      {novo ? (
        renderFluxoCriacao()
      ) : (
        <div className="gc-formulario">
          <nav aria-label="Seções do cadastro" className="gc-abas">
            {abasDisponiveis.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-selected={aba === item.id}
                onClick={() => setAba(item.id)}
                className="gc-aba"
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="gc-aba-badge">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>

          <section className="gc-painel">
            <div key={aba} className="gc-conteudo-aba">
              {renderConteudoAba()}
            </div>
          </section>
        </div>
      )}

      {/* Barra de ação inferior (oculta na aba de sócios pois o sócio tem salvar próprio) */}
      {(novo || aba !== "socios") && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          {novo && (
            <Button
              type="button"
              variant="outline"
              onClick={fechar}
              disabled={salvando}
              className="h-9 gap-1.5 text-xs"
            >
              <X size={14} /> Cancelar
            </Button>
          )}
          <Button
            type="button"
            disabled={salvando}
            onClick={() => void salvar()}
            className="h-9 gap-1.5 bg-[var(--app-action)] text-xs font-semibold text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
          >
            <Save size={14} />
            {salvando
              ? "Salvando…"
              : novo
                ? ehHolding
                  ? "Cadastrar holding"
                  : "Cadastrar cotista"
                : "Salvar alterações"}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="gc-workspace route-enter w-full min-w-0 max-w-full space-y-4">
      {/* Cabeçalho da página de listagem */}
      {aberto === undefined && (
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {aoVoltar && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={aoVoltar}
                aria-label="Voltar"
                className="size-9"
              >
                <ChevronLeft size={16} />
              </Button>
            )}
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Cotistas e Holdings
              </h1>
              
            </div>
          </div>
        </header>
      )}

      {/* Cabeçalho contextual do cadastro aberto */}
      {aberto !== undefined && (
        <header className="gc-cadastro-header flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src={selecionado?.url_logo || "/icon.png"}
              alt={`Logo de ${
                novo ? "novo cadastro" : selecionado?.razao_social || "entidade"
              }`}
              onError={(event) => {
                event.currentTarget.src = "/icon.png";
              }}
              className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain p-1"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[var(--gc-soft)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gc)]">
                  {novo
                    ? ehHolding
                      ? "Nova Holding"
                      : "Novo Cotista"
                    : ehHolding
                      ? "Holding Compartilhada"
                      : "Cotista Direto"}
                </span>
                {!novo && selecionado && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      selecionado.status === "inativo"
                        ? "bg-amber-500/15 text-amber-600"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {selecionado.status === "inativo" ? "Inativo" : "Ativo"}
                  </span>
                )}
              </div>
              <h2 className="mt-1 truncate text-lg font-bold tracking-tight">
                {novo
                  ? form.razao_social ||
                    (ehHolding
                      ? "Nova Holding"
                      : "Novo Cotista")
                  : selecionado?.razao_social || "Cadastro"}
              </h2>
              {!novo && (
                <p className="truncate font-mono text-xs tabular-nums text-muted-foreground">
                  {selecionado?.cnpj || "CNPJ não informado"}
                  {selecionado?.codigo_cliente
                    ? ` · Cód. ${selecionado.codigo_cliente}`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={fechar}
              className="h-9 gap-1.5 text-xs"
            >
              <ChevronLeft size={14} /> Voltar à lista
            </Button>
            {!novo && selecionado && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void alternarStatus()}
                disabled={salvando}
                className="h-9 gap-1.5 text-xs"
              >
                <ShieldCheck size={14} />
                {selecionado.status === "inativo"
                  ? "Reativar"
                  : "Tornar inativo"}
              </Button>
            )}
          </div>
        </header>
      )}

      <AnimatedToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        placement="fixed"
        position="top-right"
        onPause={pause}
        onResume={resume}
        labels={{
          dismiss: "Fechar aviso",
          region: "Notificações",
          more: "Mais {count}",
        }}
      />

      {aberto === undefined ? renderDiretorio() : renderFormulario()}
    </div>
  );
}
