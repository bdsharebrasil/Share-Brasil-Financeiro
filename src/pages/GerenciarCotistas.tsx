// src/pages/GerenciarCotistas.tsx
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  FileText,
  FolderOpen,
  LayoutGrid,
  Loader2,
  List,
  MapPin,
  MoreHorizontal,
  Phone,
  Plane,
  Plus,
  Save,
  Search,
  ShieldCheck,
  UserRound,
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
  excluirVinculoAeronaveShare,
  vincularAeronaveHolding,
  vincularAeronaveCliente,
  type ClienteShare,
} from "@/lib/colaborador-api";
import {
  emailsCadastrados,
  emailsParaSalvar,
  normalizarCadastro,
  textoMaiusculo,
} from "@/lib/cadastro-cotista";
import "./gerenciar-cotistas.css";

type Aba = "gerais" | "endereco" | "contato" | "documentos" | "socios" | "outros";
type Registro = Record<string, any>;

const ABAS: { id: Aba; label: string; icon: ReactNode }[] = [
  { id: "gerais", label: "Dados gerais", icon: <FileText size={16} /> },
  { id: "endereco", label: "Endereço", icon: <MapPin size={16} /> },
  { id: "contato", label: "Contato", icon: <Phone size={16} /> },
  { id: "documentos", label: "Documentos", icon: <FolderOpen size={16} /> },
  { id: "socios", label: "Sócios", icon: <UserRound size={16} /> },
  { id: "outros", label: "Outros", icon: <MoreHorizontal size={16} /> },
];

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
const SOCIO_VAZIO = {
  nome: "", cpf: "", email_principal: "", telefone: "", cep: "", endereco: "", cidade: "", uf: "",
};

function parseListaJson(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? ""));
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item ?? "")) : [];
  } catch {
    return [];
  }
}

function identidadesDaEmpresa(registro: Registro) {
  const cnpjs = parseListaJson(registro.cnpjs);
  const razoes = parseListaJson(registro.razao_socials);
  return Array.from({ length: Math.max(cnpjs.length, razoes.length) }, (_, index) => ({
    cnpj: cnpjs[index] || "",
    razao_social: razoes[index] || "",
  }));
}

const inputCls =
  "h-10 rounded-lg border-border bg-card text-sm read-only:cursor-default read-only:border-transparent read-only:bg-secondary/40 read-only:shadow-none";

function Campo({
  label,
  obrigatorio,
  className = "",
  children,
}: {
  label: string;
  obrigatorio?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <span className="text-xs font-bold text-foreground">
        {label}
        {obrigatorio && <b className="text-red-600"> *</b>}
      </span>
      {children}
    </label>
  );
}

function Opcoes<T extends string>({
  legenda,
  value,
  opcoes,
  onChange,
  disabled = false,
  className = "",
}: {
  legenda: string;
  value: T;
  opcoes: { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <fieldset className={`grid min-w-0 content-start gap-2 ${className}`}>
      <legend className="mb-1 text-xs font-bold text-foreground">
        {legenda} <b className="text-red-600">*</b>
      </legend>
      <div className="flex h-10 flex-wrap items-center gap-6">
        {opcoes.map((opcao) => (
          <label key={opcao.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={value === opcao.value}
              disabled={disabled}
              onChange={() => onChange(opcao.value)}
              className="size-4 accent-[var(--gc)]"
            />
            {opcao.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function GerenciarCotistas({ aoVoltar }: { aoVoltar?: () => void }) {
  const [clientes, setClientes] = useState<ClienteShare[]>([]);
  const [socios, setSocios] = useState<ClienteShare[]>([]);
  const [vinculos, setVinculos] = useState<ClienteShare[]>([]);
  const [aeronaves, setAeronaves] = useState<ClienteShare[]>([]);
  const [documentos, setDocumentos] = useState<ClienteShare[]>([]);

  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<"ativos" | "inativos">("ativos");
  const [visualizacao, setVisualizacao] = useState<"lista" | "grade">("lista");
  // undefined = lista · null = novo cadastro · string = cotista aberto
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
  const [novaAeronaveId, setNovaAeronaveId] = useState("");
  const [novoPercentual, setNovoPercentual] = useState("100");
  const [socioId, setSocioId] = useState<string>();
  const [socioForm, setSocioForm] = useState<Registro>({});
  const [aeronaveId, setAeronaveId] = useState("");
  const [percentual, setPercentual] = useState("100");

  const [salvando, setSalvando] = useState(false);
  const {
    toasts,
    showToast,
    dismissToast,
    pause,
    resume,
  } = useAnimatedToastStack({ limit: 4 });

  const ehHolding = Boolean(form.holding);
  const selecionado = clientes.find((item) => item.id === aberto);
  const sociosDoCotista = socios.filter(
    (item) => item.cliente_id === aberto || item.holding_id === aberto,
  );
  const socioAtual = sociosDoCotista.find((item) => item.id === socioId);
  const vinculosDoCotista = vinculos.filter((item) =>
    item.cliente_id === aberto || (ehHolding && sociosDoCotista.some((socio) => socio.id === item.socio_id)),
  );
  const socioInativo = socioAtual?.status === "inativo";
  const documentosDoCliente = documentos.filter(
    (item) => item.cotista_id === aberto && !item.socio_id,
  );
  const novo = aberto === null;
  const grade = visualizacao === "grade";

  const exibirErro = useCallback(
    (mensagem: string) =>
      showToast({ title: "Erro", description: mensagem, status: "error" }),
    [showToast],
  );

  const carregar = useCallback(() => {
    void buscarClientesShare()
      .then((data) => {
        const holdings = (data.holdings || []).map((holding) => ({
          ...holding,
          razao_social: holding.nome,
          holding: 1,
          status: holding.ativo === 0 ? "inativo" : "ativo",
        }));
        setClientes([...data.clientes, ...holdings]);
        setSocios(data.socios);
        setVinculos(data.vinculos);
        setAeronaves(data.aeronaves);
        setDocumentos([...data.documentos, ...(data.documentos_socios || [])]);
      })
      .catch((e) => exibirErro(userFacingMessage(e, "Não foi possível carregar os cotistas.")));
  }, [exibirErro]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => () => {
    cepControllerRef.current?.abort();
    cepSocioControllerRef.current?.abort();
  }, []);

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
        fluxo_financeiro: String(selecionado.fluxo_financeiro || "share").toLowerCase(),
      }),
    );
  }, [selecionado]);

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
  }, [socioAtual]);

  const cotistasFiltrados = clientes.filter((item) =>
    `${item.razao_social || ""} ${item.cnpj || ""} ${item.codigo_cliente || ""}`
      .toLowerCase()
      .includes(busca.trim().toLowerCase()),
  );
  const grupos = {
    ativos: {
      titulo: "Ativos",
      itens: cotistasFiltrados.filter((item) => item.status !== "inativo"),
      vazio: "Nenhum cotista ativo encontrado.",
    },
    inativos: {
      titulo: "Inativos",
      itens: cotistasFiltrados.filter((item) => item.status === "inativo"),
      vazio: "Nenhum cotista inativo encontrado.",
    },
  };
  const grupo = grupos[situacao];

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
        endereco: textoMaiusculo([endereco.logradouro, endereco.bairro].filter(Boolean).join(", ")),
        cidade: textoMaiusculo(endereco.cidade),
        uf: textoMaiusculo(endereco.uf),
      }));
      requestAnimationFrame(() => enderecoInputRef.current?.focus());
    } finally {
      if (cepControllerRef.current === controller) setBuscandoCep(false);
    }
  };

  const aoMudarCepSocio = async (valor: string) => {
    const cep = formatarCep(valor);
    setSocioInicial((atual) => ({ ...atual, cep }));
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
      setSocioInicial((atual) => ({
        ...atual,
        cep: endereco.cep,
        endereco: textoMaiusculo([endereco.logradouro, endereco.bairro].filter(Boolean).join(", ")),
        cidade: textoMaiusculo(endereco.cidade),
        uf: textoMaiusculo(endereco.uf),
      }));
      requestAnimationFrame(() => enderecoSocioInputRef.current?.focus());
    } finally {
      if (cepSocioControllerRef.current === controller) setBuscandoCepSocio(false);
    }
  };

  const alterarIdentidadeAdicional = (index: number, campo: "razao_social" | "cnpj", valor: string) =>
    setForm((atual) => ({
      ...atual,
      identidadesAdicionais: (Array.isArray(atual.identidadesAdicionais) ? atual.identidadesAdicionais : []).map((item: Registro, i: number) =>
        i === index ? { ...item, [campo]: campo === "razao_social" ? textoMaiusculo(valor) : valor } : item,
      ),
    }));

  const payloadIdentidadesAdicionais = () => {
    const linhas = (Array.isArray(form.identidadesAdicionais) ? form.identidadesAdicionais : []) as Array<{ razao_social?: string; cnpj?: string }>;
    const preenchidas = linhas.map((item) => ({
      razao_social: String(item.razao_social || "").trim(),
      cnpj: String(item.cnpj || "").trim(),
    }));
    if (preenchidas.some((item) => Boolean(item.razao_social) !== Boolean(item.cnpj))) return null;
    const validas = preenchidas.filter((item) => item.razao_social && item.cnpj);
    return {
      razao_socials: validas.map((item) => textoMaiusculo(item.razao_social)),
      cnpjs: validas.map((item) => item.cnpj),
    };
  };

  const abrir = (id: string | null) => {
    cancelarBuscasCep();
    setAberto(id);
    setAba("gerais");
    setSocioId(undefined);
    if (id === null) {
      setForm(FORM_VAZIO);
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
  };

  const exibirSucesso = (mensagem: string) =>
    showToast({ title: "Concluído", description: mensagem, status: "success" });

  const falha = (e: unknown, fallback: string) =>
    exibirErro(userFacingMessage(e, fallback));

  const salvar = async () => {
    if (!String(form.razao_social || "").trim()) {
      exibirErro("Informe a razão social.");
      setAba("gerais");
      return;
    }
    const identidadesAdicionais = payloadIdentidadesAdicionais();
    if (!identidadesAdicionais) {
      exibirErro("Preencha razão social e CNPJ em cada cadastro adicional, ou remova a linha incompleta.");
      setAba("gerais");
      return;
    }
    setSalvando(true);
    try {
      const emails = emailsParaSalvar(form.emails);
      if (novo && ehHolding) {
        if (!socioInicial.nome || !socioInicial.cpf)
          throw new Error("Informe nome e CPF do primeiro sócio da holding.");
        if (!novaAeronaveId)
          throw new Error("Selecione a aeronave do primeiro sócio da holding.");
        const percentualInicial = Number(novoPercentual);
        if (!Number.isFinite(percentualInicial) || percentualInicial <= 0 || percentualInicial > 100)
          throw new Error("Informe um percentual maior que 0 e menor ou igual a 100 para a aeronave.");
        const holding = await criarHoldingShare(
          normalizarCadastro({
            nome: form.razao_social,
            conta_bancaria: form.fluxo_financeiro === "propria" ? null : (form.conta_bancaria || form.codigo_cliente),
            fluxo_financeiro: form.fluxo_financeiro || "share",
            cnpj: form.cnpj,
            ...identidadesAdicionais,
            inscricao_estadual: form.inscricao_estadual,
            proprietario: form.proprietario,
            endereco: form.endereco,
            cep: form.cep,
            cidade: form.cidade,
            uf: form.uf,
            emails,
          }),
        );
        await criarSocioHoldingShare(holding.id, normalizarCadastro({
          ...socioInicial,
          aeronave_id: novaAeronaveId,
          percentual_sociedade: percentualInicial,
        }));
        exibirSucesso("Holding, sócio e aeronave vinculados.");
        cancelarBuscasCep();
        setAberto(holding.id);
        setAba("outros");
      } else if (novo) {
        const pct = Number(novoPercentual);
        if (novaAeronaveId && (!Number.isFinite(pct) || pct < 0 || pct > 100))
          throw new Error("Informe um percentual entre 0 e 100.");
        const criado = await criarClienteShare(
          normalizarCadastro({
            ...form,
            ...identidadesAdicionais,
            emails,
            holding: 0,
            aeronave_id: novaAeronaveId || null,
            percentual_sociedade: novaAeronaveId ? pct : null,
          }),
        );
        exibirSucesso("Cotista criado. Agora você pode anexar documentos.");
        cancelarBuscasCep();
        setAberto(criado.id);
        setAba("documentos");
      } else if (aberto) {
        const payload = normalizarCadastro({ ...form, ...identidadesAdicionais, emails });
        if (selecionado?.holding) await atualizarHoldingShare(aberto, {
          ...payload,
          fluxo_financeiro: form.fluxo_financeiro || "share",
          ...(form.fluxo_financeiro === "propria" ? { conta_bancaria: null } : {}),
        });
        else await atualizarClienteShare(aberto, payload);
        exibirSucesso("Cadastro atualizado.");
      }
      carregar();
    } catch (e) {
      falha(e, "Não foi possível salvar o cotista.");
    } finally {
      setSalvando(false);
    }
  };

  const alternarStatus = async () => {
    if (!aberto || !selecionado) return;
    try {
      const proximo = selecionado.status === "inativo" ? "ativo" : "inativo";
      if (selecionado.holding) await atualizarHoldingShare(aberto, { ativo: proximo !== "inativo" });
      else await atualizarClienteShare(aberto, { status: proximo });
      exibirSucesso(proximo === "inativo" ? "Cotista movido para inativos." : "Cotista reativado.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status.");
    }
  };

  const alternarStatusSocio = async () => {
    if (!socioId) return;
    try {
      await atualizarSocioShare(socioId, { status: socioInativo ? "ativo" : "inativo" });
      exibirSucesso(socioInativo ? "Sócio reativado." : "Sócio movido para inativos.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status do sócio.");
    }
  };

  const vincular = async () => {
    if (!aeronaveId) return;
    const dados = { aeronave_id: aeronaveId, percentual_sociedade: Number(percentual) || 100 };
    if (ehHolding && sociosDoCotista.length === 0) {
      setSocioId("__novo__");
      setSocioForm({ ...SOCIO_VAZIO });
      setAba("socios");
      exibirErro("Cadastre o primeiro sócio da holding para registrar a aeronave e a participação.");
      return;
    }
    try {
      if (aberto && ehHolding)
        await vincularAeronaveHolding(aberto, dados);
      else if (aberto)
        await vincularAeronaveCliente(aberto, { ...dados, codigo_cliente: form.codigo_cliente || null });
      else return;
      exibirSucesso("Participação vinculada à aeronave.");
      setAeronaveId("");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível vincular a aeronave.");
    }
  };

  const iniciarNovoSocio = () => {
    if (!ehHolding || !aberto || novo) return;
    setSocioId("__novo__");
    setSocioForm({ ...SOCIO_VAZIO });
    setAeronaveId("");
    setPercentual("100");
    setAba("socios");
  };

  const salvarSocio = async () => {
    if (!aberto || socioId !== "__novo__") return;
    const nome = String(socioForm.nome || "").trim();
    const documento = String(socioForm.cpf || "").trim();
    if (!nome || !documento) { exibirErro("Informe o nome/razão social e CPF ou CNPJ do sócio."); return; }
    const pct = Number(percentual);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) { exibirErro("Informe um percentual maior que 0 e menor ou igual a 100."); return; }
    const primeiroSocio = sociosDoCotista.length === 0;
    if (primeiroSocio && !aeronaveId) { exibirErro("Selecione a aeronave do primeiro sócio da holding."); return; }
    setSalvando(true);
    try {
      await criarSocioHoldingShare(aberto, normalizarCadastro({ ...socioForm, cpf: documento, ...(primeiroSocio ? { aeronave_id: aeronaveId } : {}), percentual_sociedade: pct, emails: emailsParaSalvar(socioForm.emails) }));
      exibirSucesso("Sócio criado e participação da holding rateada.");
      setSocioId(undefined);
      setSocioForm({});
      setAeronaveId("");
      carregar();
    } catch (e) { falha(e, "Não foi possível criar o sócio."); }
    finally { setSalvando(false); }
  };

  const salvarEdicaoSocio = async () => {
    if (!socioAtual || socioId === "__novo__") return;
    setSalvando(true);
    try {
      await atualizarSocioShare(socioAtual.id, normalizarCadastro({ ...socioForm, emails: emailsParaSalvar(socioForm.emails) }));
      exibirSucesso("Dados do sócio atualizados.");
      carregar();
    } catch (e) { falha(e, "Não foi possível atualizar os dados do sócio."); }
    finally { setSalvando(false); }
  };

  const editarVinculo = async (vinculoId: string) => {
    const valor = window.prompt("Informe o novo percentual de sociedade (0 a 100):", "100");
    if (valor === null) return;
    const novoPercentual = Number(valor.replace(",", "."));
    if (!Number.isFinite(novoPercentual) || novoPercentual < 0 || novoPercentual > 100) {
      exibirErro("Informe um percentual entre 0 e 100.");
      return;
    }
    try {
      await atualizarVinculoAeronaveShare(vinculoId, { percentual_sociedade: novoPercentual });
      exibirSucesso("Percentual da aeronave atualizado.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível editar o vínculo da aeronave.");
    }
  };

  const excluirVinculo = async (vinculoId: string) => {
    if (!window.confirm("Excluir o vínculo desta aeronave? O histórico financeiro será preservado.")) return;
    try {
      await excluirVinculoAeronaveShare(vinculoId);
      exibirSucesso("Vínculo da aeronave excluído.");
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
    <Campo label={label} obrigatorio={props.obrigatorio} className={props.className}>
      <Input
        ref={campo === "endereco" ? enderecoInputRef : undefined}
        className={inputCls}
        placeholder={props.placeholder}
        value={String(form[campo] ?? "")}
        onChange={(e) => set(campo, e.target.value)}
      />
    </Campo>
  );

  const textoSocio = (campo: string, label: string, className = "") => (
    <Campo label={label} className={className}>
      <Input
        className={inputCls}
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
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem]">
      <Select value={valor || "__NONE__"} onValueChange={(v) => aoMudar(v === "__NONE__" ? "" : v)}>
        <SelectTrigger aria-label={placeholder} className={`${inputCls} w-full min-w-0`}>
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
      <Input
        type="number"
        min="0"
        max="100"
        step="0.01"
        value={pct}
        disabled={desabilitarPct}
        onChange={(e) => aoMudarPct(e.target.value)}
        aria-label="Percentual de sociedade"
        placeholder="%"
        className={`${inputCls} w-full`}
      />
    </div>
  );

  // ─────────── Lista ───────────
  const lista = (
    <>
      <div className="grid gap-3 md:grid-cols-[auto_minmax(15rem,1fr)_auto] md:items-center">
        <label htmlFor="busca-cotista" className="text-sm font-bold">
          Pesquisa
        </label>
        <div className="relative min-w-0">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="busca-cotista"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite o código, CNPJ ou razão social..."
            className="h-11 w-full rounded-xl border-border bg-card pl-10 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex rounded-lg border border-border bg-card p-1"
          >
            {(
              [
                { valor: "lista", rotulo: "Lista", icone: <List size={14} /> },
                { valor: "grade", rotulo: "Grade", icone: <LayoutGrid size={14} /> },
              ] as const
            ).map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                aria-pressed={visualizacao === opcao.valor}
                onClick={() => setVisualizacao(opcao.valor)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold ${
                  visualizacao === opcao.valor
                    ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                    : "text-muted-foreground"
                }`}
              >
                {opcao.icone}
                {opcao.rotulo}
              </button>
            ))}
          </div>
          <Button
            type="button"
            onClick={() => abrir(null)}
            className="h-10 gap-2 bg-[var(--app-action)] text-xs text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
          >
            <Plus size={14} /> Novo cotista
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center border-b border-border px-4 py-3">
          <div
            role="tablist"
            aria-label="Situação dos cotistas"
            className="flex rounded-lg border border-border bg-background p-1"
          >
            {(["ativos", "inativos"] as const).map((valor) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={situacao === valor}
                onClick={() => setSituacao(valor)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold ${
                  situacao === valor
                    ? "bg-[var(--app-action)] text-[var(--app-action-text)]"
                    : "text-muted-foreground"
                }`}
              >
                {grupos[valor].titulo} ({grupos[valor].itens.length})
              </button>
            ))}
          </div>
        </div>
        {grupo.itens.length ? (
          <ul
            className={
              grade
                ? "m-0 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3"
                : "m-0 divide-y divide-border p-0"
            }
          >
            {grupo.itens.map((item) => {
              const aeronavesDoItem = vinculos.filter((v) =>
                v.cliente_id === item.id || (item.holding && socios.some((socio) => socio.holding_id === item.id && socio.id === v.socio_id)),
              );
              return (
                <li key={item.id} className="min-w-0 list-none">
                  <button
                    type="button"
                    onClick={() => abrir(item.id)}
                    className={`flex w-full min-w-0 gap-4 text-left transition-colors hover:bg-[var(--gc-soft)]/60 dark:hover:bg-white/[.04] ${
                      grade
                        ? "h-full flex-col items-start rounded-xl border border-border p-4"
                        : "flex-wrap items-center px-4 py-3"
                    }`}
                  >
                    <img
                      src={item.url_logo || "/icon.png"}
                      alt={`Logo de ${item.razao_social || "cotista"}`}
                      onError={(e) => (e.currentTarget.src = "/icon.png")}
                      className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm">
                        {item.razao_social || "Sem razão social"}
                      </strong>
                      <small className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                        {item.cnpj || "CNPJ não informado"}
                        {item.codigo_cliente ? ` · ${item.codigo_cliente}` : ""}
                      </small>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Plane size={12} className="text-[var(--gc)]" />
                      {aeronavesDoItem.length ? (
                        aeronavesDoItem.slice(0, 4).map((v) => (
                          <span
                            key={v.id}
                            className="rounded-md bg-secondary px-2 py-1 text-[11px]"
                          >
                            {v.matricula_registro || "Aeronave"}
                            {v.percentual_sociedade ? ` (${v.percentual_sociedade}%)` : ""}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Sem aeronave</span>
                      )}
                    </span>
                    {item.holding ? (
                      <span className="rounded-full bg-[var(--gc-soft)] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[var(--gc)]">
                        Holding
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                        item.status === "inativo"
                          ? "bg-amber-400/15 text-amber-600"
                          : "bg-emerald-400/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {item.status === "inativo" ? "Inativo" : "Ativo"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {grupo.vazio}
          </p>
        )}
      </section>
    </>
  );

  // ─────────── Formulário (abas do Figma) ───────────
  const conteudoAba = () => {
    if (aba === "endereco")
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
                <Loader2 size={15} aria-label="Buscando CEP" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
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

    if (aba === "contato")
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("telefone_cliente", "Telefone principal", { placeholder: "(00) 00000-0000" })}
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
          <Campo label="E-mails adicionais" className="sm:col-span-2">
            <Input
              className={inputCls}
              value={String(form.emails ?? "")}
              onChange={(e) => set("emails", e.target.value)}
              placeholder="Separados por vírgula"
            />
          </Campo>
          {ehHolding && form.fluxo_financeiro !== "propria" && texto("conta_bancaria", "Conta bancária")}
        </div>
      );

    if (aba === "documentos")
      return novo || !aberto ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Salve o cotista para anexar documentos.
        </p>
      ) : (
        <DocumentosCotista
          key={`documentos-${aberto}`}
          clienteId={aberto}
          documentos={documentosDoCliente}
          aoAtualizar={carregar}
          aoSucesso={(mensagem) => {
            exibirSucesso(mensagem);
          }}
          aoErro={(mensagem) => {
            exibirErro(mensagem);
          }}
        />
      );

    if (aba === "outros")
      return (
        <div className="space-y-6">
          <Campo label="Observações">
            <Textarea
              rows={4}
              className="bg-card text-sm read-only:cursor-default read-only:border-transparent read-only:bg-secondary/40 read-only:shadow-none"
              value={String(form.observacoes ?? "")}
              onChange={(e) => set("observacoes", e.target.value)}
              placeholder="Informações complementares relevantes para a equipe."
            />
          </Campo>

          <div className="grid gap-2 rounded-xl border border-[var(--gc)]/25 bg-[var(--gc-soft)]/40 p-4 dark:bg-white/[.03]">
            <p className="text-sm font-bold">Aeronaves vinculadas</p>
            {novo ? (
              <>
                <p className="text-xs text-muted-foreground">
                  {ehHolding
                    ? "Selecione a aeronave que ficará vinculada à holding e informe a participação inicial do primeiro sócio."
                    : "Vincule uma aeronave ao cotista, se necessário."
                  }
                </p>
                <div className="grid gap-2">
                  {seletorAeronave(
                    novaAeronaveId,
                    setNovaAeronaveId,
                    novoPercentual,
                    setNovoPercentual,
                    !novaAeronaveId,
                    ehHolding ? "Selecionar aeronave" : "Não vincular agora",
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  {seletorAeronave(aeronaveId, setAeronaveId, percentual, setPercentual)}
                  <Button
                    type="button"
                    onClick={() => void vincular()}
                    className="h-10 text-xs"
                  >
                    Vincular
                  </Button>
                </div>
                {vinculosDoCotista.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>{item.matricula_registro || "Aeronave"} · {item.fabricante} {item.modelo} · {item.percentual_sociedade}%</span>
                    <span className="flex gap-1">
                      <Button type="button" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => void editarVinculo(item.id)}>Editar</Button>
                      <Button type="button" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => void excluirVinculo(item.id)}>Excluir</Button>
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      );

    if (aba === "socios")
      return (
        <div className="space-y-6">
          {!ehHolding ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              A aba de sócios está disponível somente para cadastros do tipo holding.
            </p>
          ) : novo ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Salve a holding para cadastrar e administrar seus sócios.
            </p>
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">Sócios da holding</p>
                  <p className="mt-1 text-xs text-muted-foreground">Cadastre os sócios e informe o percentual da cota da aeronave da holding. Para a primeira participação, selecione a aeronave no cadastro do primeiro sócio.</p>
                </div>
                <Button type="button" variant="outline" className="h-8 gap-1 text-xs" onClick={iniciarNovoSocio}>
                  <Plus size={13} /> Adicionar sócio
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {sociosDoCotista.map((socio) => (
                  <button
                    key={socio.id}
                    type="button"
                    onClick={() => setSocioId(socio.id)}
                    aria-pressed={socioId === socio.id}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                      socioId === socio.id
                        ? "border-[var(--gc)] bg-[var(--gc-soft)] text-[var(--gc)]"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    <UserRound size={12} className="mr-1 inline" />
                    {socio.nome || "Sócio"}
                  </button>
                ))}
              </div>

              {(socioAtual || socioId === "__novo__") && (
                <div className="grid gap-4 rounded-xl border border-border p-4">
                  {socioId === "__novo__" && (
                    <p className="text-xs text-muted-foreground">
                      {sociosDoCotista.length === 0 ? "Selecione a aeronave para registrar a primeira participação da holding." : "A aeronave já vinculada à holding será usada automaticamente."} Informe o nome/razão social, CPF ou CNPJ e o percentual da cota deste sócio.
                    </p>
                  )}
                  {socioId === "__novo__" && sociosDoCotista.length === 0 && (
                    <Campo label="Aeronave da holding" obrigatorio>
                      {seletorAeronave(aeronaveId, setAeronaveId, percentual, setPercentual, false, "Selecionar aeronave")}
                    </Campo>
                  )}
                  {socioId === "__novo__" && (
                    <Campo label="Usar dados de cliente existente (opcional)">
                      <Select value={String(socioForm.cliente_id || "__NONE__")} onValueChange={(value) => {
                        const cliente = clientes.find((item) => item.id === value);
                        setSocioForm((atual) => value === "__NONE__" ? { ...atual, cliente_id: null } : { ...atual, cliente_id: value, nome: cliente?.razao_social || atual.nome, cpf: cliente?.cnpj || atual.cpf });
                      }}>
                        <SelectTrigger className={inputCls}><SelectValue placeholder="Selecionar cliente" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">Cadastrar manualmente</SelectItem>
                          {clientes.filter((item) => !item.holding).map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.razao_social} · {item.cnpj || "sem documento"}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Campo>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {textoSocio("nome", "Nome / razão social")}
                    {textoSocio("cpf", "CPF ou CNPJ")}
                    <Campo label="E-mail principal">
                      <Input
                        className={inputCls}
                        value={String(socioForm.email_principal ?? "")}
                        onChange={(e) => setSocio("email_principal", e.target.value)}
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
                    {textoSocio("telefone", "Telefone")}
                    {textoSocio("contato_financeiro", "Contato financeiro")}
                    {textoSocio("telefone_financeiro", "Telefone financeiro")}
                    {textoSocio("cep", "CEP")}
                    {textoSocio("endereco", "Endereço")}
                    {textoSocio("cidade", "Cidade")}
                    {textoSocio("uf", "UF")}
                  </div>
                  {socioId === "__novo__" && (
                    <Campo label="Percentual da cota da aeronave na holding" obrigatorio>
                      <Input type="number" min="0.01" max="100" step="0.01" value={percentual} onChange={(e) => setPercentual(e.target.value)} className={inputCls} />
                    </Campo>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => void (socioId === "__novo__" ? salvarSocio() : salvarEdicaoSocio())} className="h-9 gap-2 text-xs">
                      <Save size={13} /> {socioId === "__novo__" ? "Criar sócio" : "Salvar sócio"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void alternarStatusSocio()}
                      disabled={socioId === "__novo__"}
                      className="h-9 gap-2 text-xs"
                    >
                      <ShieldCheck size={13} /> {socioInativo ? "Reativar" : "Tornar inativo"}
                    </Button>
                  </div>
                  {socioAtual && (
                    <AreaAnexo>
                      <AnexoSocio key={socioAtual.id} socioId={socioAtual.id} aoConcluir={carregar} />
                    </AreaAnexo>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      );

    // gerais
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Opcoes
          legenda="Tipo de cadastro"
          value={ehHolding ? "holding" : "cotista"}
          disabled={!novo}
          opcoes={[
            { value: "cotista", label: "Cotista" },
            { value: "holding", label: "Holding" },
          ]}
          onChange={(valor) =>
            novo && setForm((atual) => ({ ...atual, holding: valor === "holding" }))
          }
        />
        {texto("codigo_cliente", "Código do cliente")}
        {texto("razao_social", "Razão social", { obrigatorio: true, className: "sm:col-span-2" })}
        {texto("cnpj", "CNPJ", { placeholder: "00.000.000/0000-00" })}
        <section className="grid gap-3 rounded-xl border border-border bg-secondary/20 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Outros CNPJs e razões sociais</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Permanecem vinculados a este cadastro principal e não criam outro cotista no balanço.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-2 text-xs"
              onClick={() => setForm((atual) => ({
                ...atual,
                identidadesAdicionais: [...(Array.isArray(atual.identidadesAdicionais) ? atual.identidadesAdicionais : []), { razao_social: "", cnpj: "" }],
              }))}
            >
              <Plus size={14} /> Adicionar cadastro
            </Button>
          </div>
          {(Array.isArray(form.identidadesAdicionais) ? form.identidadesAdicionais : []).map((item: Registro, index: number) => (
            <div key={index} className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <Campo label={`Razão social adicional ${index + 1}`}>
                <Input className={inputCls} value={String(item.razao_social ?? "")} onChange={(event) => alterarIdentidadeAdicional(index, "razao_social", event.target.value)} />
              </Campo>
              <Campo label="CNPJ">
                <Input className={inputCls} inputMode="numeric" maxLength={18} placeholder="00.000.000/0000-00" value={String(item.cnpj ?? "")} onChange={(event) => alterarIdentidadeAdicional(index, "cnpj", event.target.value)} />
              </Campo>
              <Button type="button" variant="outline" aria-label={`Remover cadastro adicional ${index + 1}`} className="h-10 text-xs" onClick={() => setForm((atual) => ({
                ...atual,
                identidadesAdicionais: (Array.isArray(atual.identidadesAdicionais) ? atual.identidadesAdicionais : []).filter((_: Registro, i: number) => i !== index),
              }))}>
                <X size={14} />
              </Button>
            </div>
          ))}
        </section>
        {texto("inscricao_estadual", "Inscrição estadual")}
        {texto("proprietario", "Responsável / proprietário", { className: "sm:col-span-2" })}

        {ehHolding && (
          <div className="grid gap-2 rounded-xl border border-border bg-secondary/20 p-4 sm:col-span-2">
            <Campo label="Administração financeira da holding">
              <Select
                value={String(form.fluxo_financeiro || "share")}
                onValueChange={(valor) => setForm((atual) => ({
                  ...atual,
                  fluxo_financeiro: valor,
                  ...(valor === "propria" ? { conta_bancaria: "" } : {}),
                }))}
              >
                <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="share">Share Brasil</SelectItem>
                  <SelectItem value="propria">Própria · cada sócio paga sua despesa</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
            <p className="text-xs text-muted-foreground">Share Brasil usa a conta e o extrato da holding. No fluxo próprio, a holding segue o acerto dos cotistas e não precisa de conta bancária própria.</p>
          </div>
        )}

        {novo && ehHolding && (
          <div className="grid gap-4 rounded-xl border border-[var(--gc)]/25 bg-[var(--gc-soft)]/40 p-4 dark:bg-white/[.03] sm:col-span-2 sm:grid-cols-2">
            <p className="text-xs font-bold sm:col-span-2">Primeiro sócio da holding *</p>
            {(
              [
                ["nome", "Nome completo"],
                ["cpf", "CPF"],
                ["email_principal", "E-mail"],
                ["telefone", "Telefone"],
              ] as const
            ).map(([campo, label]) => (
              <Campo key={campo} label={label}>
                <Input
                  className={inputCls}
                  value={socioInicial[campo]}
                  onChange={(e) =>
                    setSocioInicial((atual) => ({
                      ...atual,
                      [campo]: campo.startsWith("email")
                        ? e.target.value
                        : textoMaiusculo(e.target.value),
                    }))
                  }
                />
              </Campo>
            ))}
            <div className="relative">
              <Campo label="CEP">
                <Input
                  inputMode="numeric"
                  maxLength={9}
                  className={`${inputCls} pr-9 font-mono`}
                  placeholder="00000-000"
                  value={String(socioInicial.cep ?? "")}
                  onChange={(event) => void aoMudarCepSocio(event.target.value)}
                />
              </Campo>
              {buscandoCepSocio && <Loader2 size={15} aria-label="Buscando CEP do sócio" className="pointer-events-none absolute right-3 top-8 animate-spin text-muted-foreground" />}
            </div>
            {(["endereco", "cidade", "uf"] as const).map((campo) => (
              <Campo key={campo} label={campo === "endereco" ? "Endereço" : campo === "cidade" ? "Cidade" : "UF"} className={campo === "endereco" ? "sm:col-span-2" : ""}>
                <Input
                  ref={campo === "endereco" ? enderecoSocioInputRef : undefined}
                  className={inputCls}
                  placeholder={campo === "endereco" ? "Rua, avenida, número e bairro" : campo === "uf" ? "SP" : undefined}
                  value={String(socioInicial[campo] ?? "")}
                  onChange={(event) => setSocioInicial((atual) => ({ ...atual, [campo]: textoMaiusculo(event.target.value) }))}
                />
              </Campo>
            ))}
          </div>
        )}

        {!novo && selecionado && (
          <div className="sm:col-span-2">
            <AreaAnexo>
              <AnexoCliente
                key={`logo-${aberto}`}
                clienteId={aberto as string}
                holding={Boolean(selecionado.holding)}
                tipo="logo"
                aoConcluir={carregar}
              />
            </AreaAnexo>
          </div>
        )}
      </div>
    );
  };

  const formulario = (
    <>
      <div className="gc-formulario">
        <nav aria-label="Seções do cadastro" className="gc-abas">
          {ABAS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-selected={aba === item.id}
              onClick={() => setAba(item.id)}
              className="gc-aba"
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <section className="gc-painel">
          <div className="mb-5 flex items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-[.08em] text-[var(--gc)]">
                {novo
                  ? "Novo cotista"
                  : ehHolding
                    ? "Cadastro de holding"
                    : "Cadastro de cotista"}
              </span>
              <h2 className="mt-1 text-xl font-normal">
                {ABAS.find((item) => item.id === aba)?.label}
              </h2>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              <b className="text-red-600">*</b> Campos obrigatórios
            </span>
          </div>
          <div key={aba} className="gc-conteudo-aba">
            {conteudoAba()}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {novo && (
          <Button
            type="button"
            variant="outline"
            onClick={fechar}
            disabled={salvando}
            className="h-10 gap-2 text-xs"
          >
            <X size={14} /> Cancelar
          </Button>
        )}
        <Button
          type="button"
          disabled={salvando}
          onClick={() => void salvar()}
          className="h-10 gap-2 bg-[var(--app-action)] text-xs text-[var(--app-action-text)] hover:bg-[var(--app-action-hover)]"
        >
          <Save size={14} />{" "}
          {salvando ? "Salvando…" : novo ? "Salvar cotista" : "Salvar alterações"}
        </Button>
      </div>
    </>
  );

  return (
    <div className="gc-workspace route-enter w-full min-w-0 max-w-full space-y-5">
      {aberto === undefined && (
        <header className="flex flex-wrap items-center gap-4">
          {aoVoltar && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={aoVoltar}
              aria-label="Voltar"
              className="size-10"
            >
              <ChevronLeft size={16} />
            </Button>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-[-.04em]">Gerenciar cotistas</h1>
          </div>
        </header>
      )}

      {aberto !== undefined && (
        <header className="gc-cadastro-header flex flex-col gap-4 rounded-2xl border p-4 shadow-[var(--app-elevation)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src={selecionado?.url_logo || "/icon.png"}
              alt={`Logo de ${novo ? "novo cotista" : selecionado?.razao_social || "cotista"}`}
              onError={(event) => {
                event.currentTarget.src = "/icon.png";
              }}
              className="size-16 shrink-0 rounded-2xl border border-border bg-white object-contain p-1"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[.08em] text-[var(--gc)]">
                {novo ? "Novo cadastro" : selecionado?.holding ? "Holding" : "Cotista"}
              </p>
              <h2 className="truncate text-xl font-bold tracking-tight">
                {novo ? "Novo cotista" : selecionado?.razao_social || "Cotista"}
              </h2>
              {!novo && (
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {selecionado?.cnpj || "CNPJ não informado"}
                  {selecionado?.codigo_cliente ? ` · ${selecionado.codigo_cliente}` : ""}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={fechar}
              className="h-10 gap-2 text-xs"
            >
              <ChevronLeft size={14} /> Voltar à lista
            </Button>
            {!novo && selecionado && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void alternarStatus()}
                disabled={salvando}
                className="h-10 gap-2 text-xs"
              >
                <ShieldCheck size={14} />{" "}
                {selecionado.status === "inativo" ? "Reativar" : "Tornar inativo"}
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
        labels={{ dismiss: "Fechar aviso", region: "Notificações", more: "Mais {count}" }}
      />

      {aberto === undefined ? lista : formulario}
    </div>
  );
}
