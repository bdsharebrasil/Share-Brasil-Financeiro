// src/pages/GerenciarCotistas.tsx
import { useEffect, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  FileText,
  FolderOpen,
  LayoutGrid,
  List,
  MapPin,
  MoreHorizontal,
  Pencil,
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
  vincularAeronaveCliente,
  vincularAeronaveSocioShare,
  type ClienteShare,
} from "@/lib/colaborador-api";
import {
  emailsCadastrados,
  emailsParaSalvar,
  normalizarCadastro,
  textoMaiusculo,
} from "@/lib/cadastro-cotista";

type Aba = "gerais" | "endereco" | "contato" | "documentos" | "outros";
type Registro = Record<string, any>;

const ABAS: { id: Aba; label: string; icon: ReactNode }[] = [
  { id: "gerais", label: "Dados gerais", icon: <FileText size={16} /> },
  { id: "endereco", label: "Endereço", icon: <MapPin size={16} /> },
  { id: "contato", label: "Contato", icon: <Phone size={16} /> },
  { id: "documentos", label: "Documentos", icon: <FolderOpen size={16} /> },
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
  endereco: "",
  cidade: "",
  uf: "",
  observacoes: "",
  holding: false,
};
const SOCIO_VAZIO = { nome: "", cpf: "", email_principal: "", telefone: "" };

// Tema verde do Figma, escopado nesta página (não altera o resto do app).
const tema = { "--gc": "#067729", "--gc-soft": "#e7f5eb" } as React.CSSProperties;
const inputCls = "h-10 rounded-lg border-border bg-card text-sm read-only:cursor-default read-only:border-transparent read-only:bg-secondary/40 read-only:shadow-none";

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
    <fieldset className={`grid content-start gap-2 ${className}`}>
      <legend className="mb-1 text-xs font-bold text-foreground">
        {legenda} <b className="text-red-600">*</b>
      </legend>
      <div className="flex h-10 items-center gap-6">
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
  const [filtro, setFiltro] = useState<"todos" | "ativos" | "inativos">("todos");
  const [visualizacao, setVisualizacao] = useState<"lista" | "grade">("lista");
  // undefined = lista · null = novo cadastro · string = cotista aberto
  const [aberto, setAberto] = useState<string | null | undefined>(undefined);
  const [aba, setAba] = useState<Aba>("gerais");
  const [editando, setEditando] = useState(false);

  const [form, setForm] = useState<Registro>(FORM_VAZIO);
  const [socioInicial, setSocioInicial] = useState<Registro>(SOCIO_VAZIO);
  const [novaAeronaveId, setNovaAeronaveId] = useState("");
  const [novoPercentual, setNovoPercentual] = useState("100");
  const [socioId, setSocioId] = useState<string>();
  const [socioForm, setSocioForm] = useState<Registro>({});
  const [aeronaveId, setAeronaveId] = useState("");
  const [percentual, setPercentual] = useState("100");

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const selecionado = clientes.find((item) => item.id === aberto);
  const sociosDoCotista = socios.filter(
    (item) => item.cliente_id === aberto || item.holding_id === aberto,
  );
  const socioAtual = sociosDoCotista.find((item) => item.id === socioId);
  const vinculosDoCotista = vinculos.filter((item) => item.cliente_id === aberto);
  const vinculosDoSocio = vinculos.filter((item) => item.socio_id === socioId);
  const socioInativo =
    vinculosDoSocio.length > 0 && vinculosDoSocio.every((item) => item.status === "inativo");
  const documentosDoCliente = documentos.filter(
    (item) => item.cliente_id === aberto && !item.socio_id,
  );
  const novo = aberto === null;
  const travado = !novo && !editando;
  const grade = visualizacao === "grade";
  const ehHolding = Boolean(form.holding);

  const carregar = () => {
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
      .catch((e) => setErro(userFacingMessage(e, "Não foi possível carregar os cotistas.")));
  };
  useEffect(carregar, []);

  useEffect(() => {
    if (!selecionado) return;
    setForm({
      ...selecionado,
      emails: emailsCadastrados(selecionado)
        .filter((email) => email !== selecionado.email_principal)
        .join(", "),
      conta_bancaria: selecionado.conta_bancaria || "",
    });
  }, [selecionado]);

  useEffect(() => {
    if (!socioAtual) return;
    setSocioForm({
      ...socioAtual,
      emails: emailsCadastrados(socioAtual)
        .filter((email) => email !== socioAtual.email_principal)
        .join(", "),
    });
  }, [socioAtual]);

  const visiveis = clientes.filter(
    (item) =>
      (filtro === "todos" ||
        (filtro === "ativos" ? item.status !== "inativo" : item.status === "inativo")) &&
      `${item.razao_social || ""} ${item.cnpj || ""} ${item.codigo_cliente || ""}`
        .toLowerCase()
        .includes(busca.trim().toLowerCase()),
  );

  const set = (campo: string, valor: string) =>
    setForm((atual) => ({
      ...atual,
      [campo]: campo.startsWith("email") || campo === "observacoes" ? valor : textoMaiusculo(valor),
    }));
  const setSocio = (campo: string, valor: string) =>
    setSocioForm((atual) => ({
      ...atual,
      [campo]: campo.startsWith("email") || campo === "observacoes" ? valor : textoMaiusculo(valor),
    }));

  const abrir = (id: string | null) => {
    setAberto(id);
    setEditando(id === null);
    setAba("gerais");
    setSocioId(undefined);
    setErro(null);
    setOk(null);
    if (id === null) {
      setForm(FORM_VAZIO);
      setSocioInicial(SOCIO_VAZIO);
      setNovaAeronaveId("");
      setNovoPercentual("100");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const fechar = () => {
    setAberto(undefined);
    setEditando(false);
    setSocioId(undefined);
  };

  const cancelarEdicao = () => {
    if (!selecionado) return;
    setForm({
      ...selecionado,
      emails: emailsCadastrados(selecionado)
        .filter((email) => email !== selecionado.email_principal)
        .join(", "),
      conta_bancaria: selecionado.conta_bancaria || "",
    });
    setEditando(false);
    setErro(null);
    setOk(null);
  };

  const falha = (e: unknown, fallback: string) => {
    setOk(null);
    setErro(userFacingMessage(e, fallback));
  };

  const salvar = async () => {
    if (!String(form.razao_social || "").trim()) {
      setErro("Informe a razão social.");
      setAba("gerais");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const emails = emailsParaSalvar(form.emails);
      if (novo && ehHolding) {
        if (!socioInicial.nome || !socioInicial.cpf)
          throw new Error("Informe nome e CPF do primeiro sócio da holding.");
        const holding = await criarHoldingShare(
          normalizarCadastro({
            nome: form.razao_social,
            conta_bancaria: form.conta_bancaria || form.codigo_cliente,
            cnpj: form.cnpj,
            inscricao_estadual: form.inscricao_estadual,
            proprietario: form.proprietario,
            endereco: form.endereco,
            cidade: form.cidade,
            uf: form.uf,
            emails,
          }),
        );
        await criarSocioHoldingShare(holding.id, normalizarCadastro(socioInicial));
        setOk("Holding e sócio criados. Vincule o sócio às aeronaves na aba Outros.");
        setAberto(holding.id);
        setEditando(false);
        setAba("outros");
      } else if (novo) {
        const pct = Number(novoPercentual);
        if (novaAeronaveId && (!Number.isFinite(pct) || pct < 0 || pct > 100))
          throw new Error("Informe um percentual entre 0 e 100.");
        const criado = await criarClienteShare(
          normalizarCadastro({
            ...form,
            emails,
            holding: 0,
            aeronave_id: novaAeronaveId || null,
            percentual_sociedade: novaAeronaveId ? pct : null,
          }),
        );
        setOk("Cotista criado. Agora você pode anexar documentos.");
        setAberto(criado.id);
        setEditando(false);
        setAba("documentos");
      } else if (aberto) {
        const payload = normalizarCadastro({ ...form, emails });
        if (selecionado?.holding) await atualizarHoldingShare(aberto, payload);
        else await atualizarClienteShare(aberto, payload);
        setOk("Cadastro atualizado.");
        setEditando(false);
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
      setOk(proximo === "inativo" ? "Cotista movido para inativos." : "Cotista reativado.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status.");
    }
  };

  const salvarSocio = async () => {
    if (!socioId) return;
    try {
      await atualizarSocioShare(socioId, {
        ...normalizarCadastro(socioForm),
        emails: emailsParaSalvar(socioForm.emails),
      });
      setOk("Sócio atualizado.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o sócio.");
    }
  };

  const alternarStatusSocio = async () => {
    if (!socioId) return;
    try {
      await atualizarSocioShare(socioId, { status: socioInativo ? "ativo" : "inativo" });
      setOk(socioInativo ? "Sócio reativado." : "Sócio movido para inativos.");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível atualizar o status do sócio.");
    }
  };

  const vincular = async (alvo: "cotista" | "socio") => {
    if (!aeronaveId) return;
    const dados = { aeronave_id: aeronaveId, percentual_sociedade: Number(percentual) || 100 };
    try {
      if (alvo === "socio" && socioId) await vincularAeronaveSocioShare(socioId, dados);
      else if (aberto)
        await vincularAeronaveCliente(aberto, { ...dados, codigo_cliente: form.codigo_cliente || null });
      else return;
      setOk("Participação vinculada à aeronave.");
      setAeronaveId("");
      carregar();
    } catch (e) {
      falha(e, "Não foi possível vincular a aeronave.");
    }
  };

  const texto = (campo: string, label: string, props: { obrigatorio?: boolean; className?: string; placeholder?: string } = {}) => (
    <Campo label={label} obrigatorio={props.obrigatorio} className={props.className}>
      <Input
        className={inputCls}
        placeholder={props.placeholder}
        value={String(form[campo] ?? "")}
        readOnly={!novo && !editando}
        onChange={(e) => set(campo, e.target.value)}
      />
    </Campo>
  );
  const textoSocio = (campo: string, label: string, className = "") => (
    <Campo label={label} className={className}>
      <Input
        className={inputCls}
        value={String(socioForm[campo] ?? "")}
        readOnly={!editando}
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
    <div className="flex flex-wrap gap-2">
      <Select value={valor || "__NONE__"} onValueChange={(v) => aoMudar(v === "__NONE__" ? "" : v)} disabled={travado}>
        <SelectTrigger aria-label={placeholder} className={`${inputCls} w-full flex-[1_1_14rem]`}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__NONE__">{placeholder}</SelectItem>
          {aeronaves
            .filter((item) => Boolean(item.id))
            .map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>
                {item.matricula_registro || "Aeronave"} · {[item.fabricante, item.modelo].filter(Boolean).join(" ")}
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
        disabled={desabilitarPct || travado}
        onChange={(e) => aoMudarPct(e.target.value)}
        aria-label="Percentual de sociedade"
        placeholder="%"
        className={`${inputCls} w-28`}
      />
    </div>
  );

  // ─────────── Lista ───────────
  const lista = (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="busca-cotista" className="text-sm font-bold">
          Pesquisa
        </label>
        <div className="relative min-w-[240px] flex-1">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="busca-cotista"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite o código, CNPJ ou razão social..."
            className="h-12 rounded-xl border-border bg-card pl-10 text-sm"
          />
        </div>
        <div role="group" aria-label="Filtrar por situação" className="flex rounded-lg border border-border bg-card p-1">
          {(["todos", "ativos", "inativos"] as const).map((valor) => (
            <button
              key={valor}
              type="button"
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
              className={`rounded-md px-3 py-1.5 text-[11px] font-bold capitalize ${filtro === valor ? "bg-[var(--gc)] text-white" : "text-muted-foreground"}`}
            >
              {valor}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Modo de visualização" className="flex rounded-lg border border-border bg-card p-1">
          {([
            { valor: "lista", rotulo: "Lista", icone: <List size={14} /> },
            { valor: "grade", rotulo: "Grade", icone: <LayoutGrid size={14} /> },
          ] as const).map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={visualizacao === opcao.valor}
              onClick={() => setVisualizacao(opcao.valor)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold ${visualizacao === opcao.valor ? "bg-[var(--gc)] text-white" : "text-muted-foreground"}`}
            >
              {opcao.icone}
              {opcao.rotulo}
            </button>
          ))}
        </div>
        <Button type="button" onClick={() => abrir(null)} className="h-10 gap-2 bg-[var(--gc)] text-xs text-white hover:bg-[var(--gc)]/90">
          <Plus size={14} /> Novo cotista
        </Button>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3 text-xs font-bold">
          {visiveis.length} {visiveis.length === 1 ? "cotista" : "cotistas"}
        </div>
        {visiveis.length ? (
          <ul className={grade ? "m-0 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3" : "m-0 divide-y divide-border p-0"}>
            {visiveis.map((item) => {
              const aeronavesDoItem = vinculos.filter((v) => v.cliente_id === item.id);
              return (
                <li key={item.id} className="list-none">
                  <button
                    type="button"
                    onClick={() => abrir(item.id)}
                    className={`flex w-full min-w-0 gap-4 text-left transition-colors hover:bg-[var(--gc-soft)]/60 dark:hover:bg-white/[.04] ${grade ? "h-full flex-col items-start rounded-xl border border-border p-4" : "flex-wrap items-center px-4 py-3"}`}
                  >
                    <img
                      src={item.url_logo || "/icon.png"}
                      alt={`Logo de ${item.razao_social || "cotista"}`}
                      onError={(e) => (e.currentTarget.src = "/icon.png")}
                      className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm">{item.razao_social || "Sem razão social"}</strong>
                      <small className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                        {item.cnpj || "CNPJ não informado"}
                        {item.codigo_cliente ? ` · ${item.codigo_cliente}` : ""}
                      </small>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Plane size={12} className="text-[var(--gc)]" />
                      {aeronavesDoItem.length ? (
                        aeronavesDoItem.slice(0, 4).map((v) => (
                          <span key={v.id} className="rounded-md bg-secondary px-2 py-1 text-[11px]">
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
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${item.status === "inativo" ? "bg-amber-400/15 text-amber-600" : "bg-emerald-400/15 text-emerald-700 dark:text-emerald-300"}`}
                    >
                      {item.status === "inativo" ? "Inativo" : "Ativo"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">Nenhum cotista encontrado.</p>
        )}
      </section>
    </>
  );

  // ─────────── Formulário (abas do Figma) ───────────
  const conteudoAba = () => {
    if (aba === "endereco")
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("endereco", "Endereço", { className: "sm:col-span-2", placeholder: "Rua, avenida ou estrada" })}
          {texto("cidade", "Cidade")}
          {texto("uf", "UF")}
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
              readOnly={!novo && !editando}
              onChange={(e) => set("email_principal", e.target.value)}
              placeholder="nome@empresa.com.br"
            />
          </Campo>
          <Campo label="E-mails adicionais" className="sm:col-span-2">
            <Input
              className={inputCls}
              value={String(form.emails ?? "")}
              readOnly={!novo && !editando}
              onChange={(e) => set("emails", e.target.value)}
              placeholder="Separados por vírgula"
            />
          </Campo>
          {ehHolding && texto("conta_bancaria", "Conta bancária")}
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
            setErro(null);
            setOk(mensagem);
          }}
          aoErro={(mensagem) => {
            setOk(null);
            setErro(mensagem);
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
              readOnly={!novo && !editando}
              onChange={(e) => set("observacoes", e.target.value)}
              placeholder="Informações complementares relevantes para a equipe."
            />
          </Campo>

          {novo ? (
            !ehHolding && (
              <div className="grid gap-2 rounded-xl border border-[var(--gc)]/25 bg-[var(--gc-soft)]/40 p-4 dark:bg-white/[.03]">
                <p className="text-xs font-bold">Vincular aeronave (opcional)</p>
                {seletorAeronave(novaAeronaveId, setNovaAeronaveId, novoPercentual, setNovoPercentual, !novaAeronaveId, "Não vincular agora")}
              </div>
            )
          ) : (
            <>
              <div className="grid gap-2">
                <p className="text-sm font-bold">Aeronaves vinculadas</p>
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {seletorAeronave(aeronaveId, setAeronaveId, percentual, setPercentual)}
                  </div>
                  <Button type="button" disabled={travado} onClick={() => void vincular("cotista")} className="h-10 text-xs">
                    Vincular
                  </Button>
                </div>
                {vinculosDoCotista.map((item) => (
                  <p key={item.id} className="text-[11px] text-muted-foreground">
                    {item.matricula_registro || "Aeronave"} · {item.fabricante} {item.modelo} · {item.percentual_sociedade}%
                  </p>
                ))}
              </div>

              {sociosDoCotista.length > 0 && (
                <div className="grid gap-3 border-t border-border pt-5">
                  <p className="text-sm font-bold">Sócios</p>
                  <div className="flex flex-wrap gap-2">
                    {sociosDoCotista.map((socio) => (
                      <button
                        key={socio.id}
                        type="button"
                        onClick={() => setSocioId(socio.id)}
                        aria-pressed={socioId === socio.id}
                        className={`rounded-lg border px-3 py-2 text-xs font-bold ${socioId === socio.id ? "border-[var(--gc)] bg-[var(--gc-soft)] text-[var(--gc)]" : "border-border text-muted-foreground"}`}
                      >
                        <UserRound size={12} className="mr-1 inline" />
                        {socio.nome || "Sócio"}
                      </button>
                    ))}
                  </div>

                  {socioAtual && (
                    <div className="grid gap-4 rounded-xl border border-border p-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        {textoSocio("nome", "Nome completo")}
                        {textoSocio("cpf", "CPF")}
                        <Campo label="E-mail principal">
                          <Input className={inputCls} value={String(socioForm.email_principal ?? "")} readOnly={!editando} onChange={(e) => setSocio("email_principal", e.target.value)} />
                        </Campo>
                        <Campo label="E-mails adicionais">
                          <Input className={inputCls} value={String(socioForm.emails ?? "")} readOnly={!editando} onChange={(e) => setSocio("emails", e.target.value)} placeholder="Separados por vírgula" />
                        </Campo>
                        {textoSocio("telefone", "Telefone")}
                        {textoSocio("contato_financeiro", "Contato financeiro")}
                        {textoSocio("telefone_financeiro", "Telefone financeiro")}
                        {textoSocio("endereco", "Endereço")}
                        {textoSocio("cidade", "Cidade")}
                        {textoSocio("uf", "UF")}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {editando && <Button type="button" onClick={() => void salvarSocio()} className="h-9 gap-2 text-xs">
                          <CheckCircle2 size={14} /> Salvar sócio
                        </Button>}
                        <Button type="button" variant="outline" onClick={() => void alternarStatusSocio()} className="h-9 gap-2 text-xs">
                          <ShieldCheck size={13} /> {socioInativo ? "Reativar" : "Tornar inativo"}
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-start gap-2">
                        <div className="min-w-0 flex-1">
                          {seletorAeronave(aeronaveId, setAeronaveId, percentual, setPercentual)}
                        </div>
                        <Button type="button" variant="outline" disabled={travado} onClick={() => void vincular("socio")} className="h-10 text-xs">
                          Vincular ao sócio
                        </Button>
                      </div>
                      <AreaAnexo>
                        <AnexoSocio key={socioAtual.id} socioId={socioAtual.id} aoConcluir={carregar} />
                      </AreaAnexo>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      );

    // gerais
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Opcoes
          legenda="Tipo de cadastro"
          value={ehHolding ? "holding" : "cotista"}
          disabled={!novo && !editando}
          opcoes={[
            { value: "cotista", label: "Cotista" },
            { value: "holding", label: "Holding" },
          ]}
          onChange={(valor) => novo && setForm((atual) => ({ ...atual, holding: valor === "holding" }))}
        />
        {texto("codigo_cliente", "Código do cliente")}
        {texto("razao_social", "Razão social", { obrigatorio: true, className: "sm:col-span-2" })}
        {texto("cnpj", "CNPJ", { placeholder: "00.000.000/0000-00" })}
        {texto("inscricao_estadual", "Inscrição estadual")}
        {texto("proprietario", "Responsável / proprietário", { className: "sm:col-span-2" })}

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
                  onChange={(e) => setSocioInicial((atual) => ({ ...atual, [campo]: e.target.value }))}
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
      <nav aria-label="Seções do cadastro" className="flex flex-wrap gap-2 border-b border-[var(--gc)]">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-selected={aba === item.id}
            onClick={() => setAba(item.id)}
            className={`-mb-px flex h-11 items-center gap-2 rounded-t-xl border border-b-0 px-5 text-sm font-bold ${aba === item.id ? "border-[var(--gc)] bg-card text-[var(--gc)]" : "border-border bg-secondary/40 text-muted-foreground"}`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      <section className="rounded-b-xl border border-t-0 border-[var(--gc)] bg-card p-6">
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[.08em] text-[var(--gc)]">
              {novo ? "Novo cotista" : ehHolding ? "Cadastro de holding" : "Cadastro de cotista"}
            </span>
            <h2 className="mt-1 text-xl font-normal">{ABAS.find((item) => item.id === aba)?.label}</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            <b className="text-red-600">*</b> Campos obrigatórios
          </span>
        </div>
        {conteudoAba()}
      </section>

      {(novo || editando) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={novo ? fechar : cancelarEdicao} disabled={salvando} className="h-10 gap-2 text-xs">
            <X size={14} /> Cancelar
          </Button>
          <Button
            type="button"
            disabled={salvando}
            onClick={() => void salvar()}
            className="h-10 gap-2 bg-[var(--gc)] text-xs text-white hover:bg-[var(--gc)]/90"
          >
            <Save size={14} /> {salvando ? "Salvando…" : "Salvar cotista"}
          </Button>
        </div>
      )}
    </>
  );

  return (
    <div style={tema} className="route-enter w-full min-w-0 max-w-full space-y-5">
      {aberto === undefined && (
        <header className="flex flex-wrap items-center gap-4">
        {aoVoltar && (
          <Button type="button" variant="outline" size="icon" onClick={aoVoltar} aria-label="Voltar" className="size-10">
            <ChevronLeft size={16} />
          </Button>
        )}
        <span className="grid size-12 place-items-center rounded-xl bg-[var(--gc-soft)] text-[var(--gc)]">
          <UserRound size={26} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-[-.04em]">Gerenciar cotistas</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Cadastros, sócios, aeronaves e documentos dos cotistas.
          </p>
        </div>
      </header>
      )}

      {aberto !== undefined && (
        <header className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--app-elevation)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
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
            <Button type="button" variant="outline" onClick={fechar} className="h-10 gap-2 text-xs">
              <ChevronLeft size={14} /> Voltar à lista
            </Button>
            {!novo && selecionado && (
              <Button type="button" variant="outline" onClick={() => void alternarStatus()} disabled={editando || salvando} className="h-10 gap-2 text-xs">
                <ShieldCheck size={14} /> {selecionado.status === "inativo" ? "Reativar" : "Tornar inativo"}
              </Button>
            )}
            {!novo && selecionado && !editando && (
              <Button type="button" onClick={() => { setEditando(true); setErro(null); setOk(null); }} className="h-10 gap-2 text-xs bg-[var(--gc)] text-white hover:bg-[var(--gc)]/90">
                <Pencil size={14} /> Editar cotista
              </Button>
            )}
          </div>
        </header>
      )}

      {erro && (
        <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-xs text-red-500">
          {erro}
        </p>
      )}
      {ok && (
        <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-600 dark:text-emerald-300">
          {ok}
        </p>
      )}

      {aberto === undefined ? lista : formulario}
    </div>
  );
}
