import { TransientNotice } from "@/components/ui/transient-notice";
import { userFacingMessage } from "@/lib/errors";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { Eye, Mail, MapPin, Pencil, Phone, Plus, Save, Search, Trash2, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  atualizarContatoShare, buscarContatosShare, criarContatoShare, excluirContatoShare,
  type ContatoAgenda,
} from "@/lib/colaborador-api";
import { RadioGroup, RadioGroupItem } from "@/components/motion/radio";
import { Switch } from "@/components/motion/switch";
import "./agenda-contatos.css";

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const SERVICOS = [
  { nome: "GPU", disponibilidade: "gpu", custo: "custo_gpu", valor: "valor_gpu" },
  { nome: "Transfer", disponibilidade: "transfer", custo: "custo_transfer", valor: "valor_transfer" },
] as const;

const SEM_SERVICOS_HANGAR = { gpu: "", transfer: "", custo_gpu: "", custo_transfer: "", valor_gpu: "", valor_transfer: "", ar_condicionado: "", pernoite: "" };

const CATEGORIAS = ["FORNECEDOR", "FORNECEDOR PEÇAS", "MANUTENÇÃO", "HANGAR", "OUTRO"] as const;
type CategoriaContato = typeof CATEGORIAS[number];
const ehCategoria = (valor: string) => (CATEGORIAS as readonly string[]).includes(valor);
const ehCategoriaSelecionavel = (valor: string) => ehCategoria(valor) || valor === "HOTEL" || valor === "ABASTECIMENTO";

export type FormularioContato = {
  codigo_icao: string; nome: string; telefone: string; email: string; empresa: string; razao_social: string;
  cnpj: string; categoria: string; categoria_tipo: string; categoria_personalizada: string;
  gpu: string; transfer: string; custo_gpu: string; custo_transfer: string;
  valor_gpu: string; valor_transfer: string; ar_condicionado: string; pernoite: string;
  atendimento_pista: string; endereco: string; cidade: string;
  uf: string; observacoes: string;
};

function vazio(): FormularioContato {
  return { codigo_icao: "", nome: "", telefone: "", email: "", empresa: "", razao_social: "", cnpj: "", categoria: "",
    categoria_tipo: "", categoria_personalizada: "", gpu: "", transfer: "", custo_gpu: "",
    custo_transfer: "", valor_gpu: "", valor_transfer: "", ar_condicionado: "", pernoite: "",
    atendimento_pista: "", endereco: "", cidade: "", uf: "", observacoes: "" };
}

function normalizar(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

/** Aceita 1250.50, 1250,50 ou 1.250,50; a API recebe string decimal sem separador de milhar. */
export function valorDecimal(value: string): string {
  const limpo = value.trim().replace(/\s/g, "");
  return limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
}

/** Formata como (11) 98765-4321 ou (11) 3456-7890. */
export function formatarTelefone(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function contatoParaFormulario(item?: ContatoAgenda): FormularioContato {
  if (!item) return vazio();
  const form = vazio();
  for (const key of Object.keys(form) as (keyof FormularioContato)[]) {
    // Todos estes campos já existem no contrato usado pela tela original.
    if (key in item) form[key] = String(item[key as keyof ContatoAgenda] ?? "");
  }
  const tipo = String(item.categoria_tipo || "").toUpperCase();
  const categoria = String(item.categoria || "").toUpperCase();
  form.categoria_tipo = ehCategoria(tipo) ? tipo
    : ehCategoria(categoria) && categoria !== "OUTRO" ? categoria : "OUTRO";
  form.categoria_personalizada = item.categoria_personalizada || (form.categoria_tipo === "OUTRO" ? String(item.categoria || "") : "");
  form.uf = form.uf.toUpperCase();
  form.telefone = formatarTelefone(form.telefone);
  for (const servico of SERVICOS) {
    const valor = String(item[servico.valor] ?? "");
    form[servico.custo] = valor === "GRATUITO" ? "GRATUITO" : valor ? "COBRADO" : "";
    form[servico.valor] = valor === "GRATUITO" ? "" : valor;
  }
  return form;
}

export function prepararContato(form: FormularioContato): FormularioContato {
  const payload = { ...form };
  for (const key of Object.keys(payload) as (keyof FormularioContato)[]) {
    payload[key] = payload[key].trim().toLocaleUpperCase("pt-BR");
  }
  if (!payload.nome) throw new Error("Informe o nome do contato.");
  if (!ehCategoriaSelecionavel(payload.categoria_tipo)) throw new Error("Selecione uma categoria válida.");
  if (payload.categoria_tipo === "OUTRO" && !payload.categoria_personalizada) throw new Error("Informe a categoria para a opção Outro.");
  payload.categoria = payload.categoria_tipo === "OUTRO" ? payload.categoria_personalizada : payload.categoria_tipo;
  if (payload.categoria_tipo === "OUTRO" && ["hotel", "hoteis"].includes(normalizar(payload.categoria))) throw new Error("Esse fornecedor deverá ser salvo em Share Brasil → Hotéis.");
  if (payload.categoria_tipo === "OUTRO" && ["combustivel", "combustiveis", "abastecimento"].includes(normalizar(payload.categoria))) throw new Error("Esse fornecedor deve ser salvo em Operações → Abastecimento → Fornecedores.");
  if (payload.categoria_tipo === "ABASTECIMENTO" && !payload.cidade) throw new Error("Informe a cidade do fornecedor de combustível.");
  if (payload.categoria_tipo !== "OUTRO") payload.categoria_personalizada = "";
  payload.uf = payload.uf.toUpperCase();
  payload.codigo_icao = payload.codigo_icao.toUpperCase();
  if (payload.codigo_icao && !/^[A-Z0-9]{4}$/.test(payload.codigo_icao)) throw new Error("Informe quatro letras ou números para o código ICAO.");
  if (payload.categoria_tipo !== "HANGAR") payload.atendimento_pista = "";
  if (payload.categoria_tipo !== "HANGAR" || payload.atendimento_pista !== "SIM") {
    Object.assign(payload, SEM_SERVICOS_HANGAR);
    if (payload.categoria_tipo === "HANGAR") Object.assign(payload, { gpu: "NAO", transfer: "NAO" });
    return payload;
  }
  for (const servico of SERVICOS) {
    if (payload[servico.disponibilidade] !== "SIM") {
      payload[servico.disponibilidade] = "NAO"; payload[servico.custo] = ""; payload[servico.valor] = "";
      continue;
    }
    if (!payload[servico.valor]) {
      payload[servico.custo] = "GRATUITO"; payload[servico.valor] = "GRATUITO";
      continue;
    }
    const valor = valorDecimal(payload[servico.valor]);
    if (!/^\d+(\.\d{1,2})?$/.test(valor) || !Number.isFinite(Number(valor)) || Number(valor) <= 0) {
      throw new Error(`Informe um valor válido, maior que zero, para ${servico.nome} (até duas casas decimais).`);
    }
    payload[servico.custo] = "COBRADO"; payload[servico.valor] = valor;
  }
  for (const key of ["ar_condicionado", "pernoite"] as const) {
    if (!payload[key] || payload[key] === "SIM") continue;
    const valor = valorDecimal(payload[key]);
    if (!/^\d+(\.\d{1,2})?$/.test(valor) || !Number.isFinite(Number(valor)) || Number(valor) <= 0) {
      throw new Error(`Informe um valor válido, maior que zero, para ${key === "ar_condicionado" ? "ar condicionado" : "pernoite"} (até duas casas decimais).`);
    }
    payload[key] = valor;
  }
  return payload;
}

const campoClasse = "h-10 min-w-0 max-w-full rounded-lg border-border/70 bg-background/70 text-sm";
const selectClasse = "h-10 w-full min-w-0 max-w-full rounded-lg border border-border/70 bg-background/70 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
const rotuloClasse = "text-xs font-semibold text-foreground";
const tituloSecao = "text-[11px] font-semibold uppercase tracking-[.1em] text-muted-foreground";

type CampoProps = InputHTMLAttributes<HTMLInputElement> & { label: string };
function Campo({ label, id, ...props }: CampoProps) {
  return (
    <Field className="gap-1.5">
      <FieldLabel htmlFor={id} className={rotuloClasse}>{label}{props.required && " *"}</FieldLabel>
      <Input {...props} id={id} className={campoClasse} />
    </Field>
  );
}

type CampoTelefoneProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  label?: string;
  value: string;
  /** Recebe a string JÁ FORMATADA, não o evento. */
  onChange: (valor: string) => void;
};

export function CampoTelefone({ label = "Telefone", id, value, onChange, ...props }: CampoTelefoneProps) {
  return (
    <Field className="gap-1.5">
      <FieldLabel htmlFor={id} className={rotuloClasse}>{label}{props.required && " *"}</FieldLabel>
      <Input
        {...props}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder={props.placeholder ?? "(00) 00000-0000"}
        className={campoClasse}
        value={formatarTelefone(value)}
        onChange={(e) => onChange(formatarTelefone(e.target.value))}
      />
    </Field>
  );
}

type CadastroProps = {
  contato?: ContatoAgenda;
  categoriaInicial?: CategoriaContato;
  salvando: boolean;
  erro: string | null;
  aoSalvar: (form: FormularioContato) => Promise<void>;
  aoCancelar: () => void;
};

/** Formulário completo. Pode ser reutilizado em outros Dialogs. */
export function FormularioCadastroContato({ contato, categoriaInicial, salvando, erro, aoSalvar, aoCancelar }: CadastroProps) {
  const [form, setForm] = useState(() => {
    const inicial = contatoParaFormulario(contato);
    return categoriaInicial ? { ...inicial, categoria_tipo: categoriaInicial, categoria: categoriaInicial } : inicial;
  });
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const resumoRef = useRef<HTMLDivElement>(null);
  const mensagem = erroLocal || erro;
  useEffect(() => { if (mensagem) resumoRef.current?.focus(); }, [mensagem]);
  function alterar<K extends keyof FormularioContato>(key: K, value: FormularioContato[K]) {
    const valorNormalizado = typeof value === "string"
      ? value.toLocaleUpperCase("pt-BR")
      : value;
    setForm((atual) => ({ ...atual, [key]: valorNormalizado }));
    setErroLocal(null);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    let payload: FormularioContato;
    try { payload = prepararContato(form); }
    catch (e) { setErroLocal(userFacingMessage(e, "Revise os dados do formulário.")); return; }
    await aoSalvar(payload);
  }
  const campo = (key: keyof FormularioContato, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Campo key={key} id={`contato-${key}`} label={label} value={form[key].toLocaleUpperCase("pt-BR")} disabled={salvando}
      onChange={(e) => alterar(key, e.target.value)} {...props} />
  );
  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => void submit(e)} aria-busy={salvando}>
      <p className="text-xs text-muted-foreground">Os campos com * são obrigatórios.</p>
      {mensagem && <TransientNotice status="info"><div ref={resumoRef} tabIndex={-1} role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">{mensagem}</div></TransientNotice>}
      <section className="space-y-3" aria-labelledby="ac-identificacao">
        <h3 id="ac-identificacao" className={tituloSecao}>Identificação do contato</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("nome", "Nome do contato", { required: true, autoComplete: "name", autoFocus: true, placeholder: "Nome completo" })}
          <Campo id="contato-telefone" label="Telefone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000"
            value={formatarTelefone(form.telefone)} disabled={salvando} onChange={(e) => alterar("telefone", formatarTelefone(e.target.value))} />
          {campo("codigo_icao", "Aeroporto (ICAO)", { maxLength: 4, placeholder: "Ex.: SBCY" })}
          {campo("email", "E-mail", { type: "email", autoComplete: "email", placeholder: "contato@empresa.com.br" })}
          {categoriaInicial !== "HANGAR" && <Field className="gap-1.5">
            <FieldLabel htmlFor="contato-categoria" className={rotuloClasse}>Categoria *</FieldLabel>
            <select id="contato-categoria" className={selectClasse} value={form.categoria_tipo} required disabled={salvando || Boolean(categoriaInicial)}
              onChange={(e) => { const tipo = e.target.value; setErroLocal(null); setForm((atual) => ({ ...atual,
                categoria_tipo: tipo, categoria_personalizada: "", ...(tipo !== "HANGAR" ? { ...SEM_SERVICOS_HANGAR, atendimento_pista: "" } : {}),
              })); }}>
              <option value="">Selecione uma categoria</option>
              <option value="FORNECEDOR">FORNECEDOR</option>
              <option value="FORNECEDOR PEÇAS">FORNECEDOR PEÇAS</option>
              <option value="MANUTENÇÃO">MANUTENÇÃO</option>
              <option value="HANGAR">HANGAR</option>
              <option value="HOTEL">HOTEL</option>
              <option value="ABASTECIMENTO">ABASTECIMENTO</option>
              <option value="OUTRO">OUTRO</option>
            </select>
          </Field>}
          {form.categoria_tipo === "OUTRO" && campo("categoria_personalizada", "Qual categoria?", { required: true, placeholder: "Informe a categoria" })}
        </div>
      </section>
      <section className="space-y-3" aria-labelledby="ac-empresa">
        <h3 id="ac-empresa" className={tituloSecao}>Dados da empresa</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("empresa", "Empresa / nome fantasia", { autoComplete: "organization" })}
          {campo("razao_social", "Razão social")}
          {campo("cnpj", "CNPJ", { inputMode: "text", placeholder: "CNPJ da empresa" })}
        </div>
      </section>
      {form.categoria_tipo === "HANGAR" && (
        <section className="space-y-3" aria-labelledby="ac-servicos">
          <h3 id="ac-servicos" className={tituloSecao}>Serviços do hangar</h3>
          <fieldset className="grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-4" disabled={salvando}>
            <legend id="ac-atendimento-pista" className={rotuloClasse}>Possui atendimento de pista?</legend>
            <RadioGroup aria-labelledby="ac-atendimento-pista" orientation="horizontal" value={form.atendimento_pista}
              onValueChange={(valor) => { setErroLocal(null); setForm((atual) => ({ ...atual, atendimento_pista: valor, ...(valor === "SIM" ? {} : SEM_SERVICOS_HANGAR) })); }}>
              <RadioGroupItem value="SIM" label="Sim" disabled={salvando} />
              <RadioGroupItem value="NAO" label="Não" disabled={salvando} />
            </RadioGroup>
          </fieldset>
          {form.atendimento_pista === "SIM" && <fieldset className="grid gap-3 rounded-xl border border-border/70 bg-muted/20 p-4" disabled={salvando}>
            {([ ["ar_condicionado", "Ar condicionado"], ["pernoite", "Pernoite"] ] as const).map(([key, label]) => {
              const marcado = Boolean(form[key]);
              return <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,200px)] items-center gap-3">
                <div className="min-w-0 text-sm text-foreground">
                  <Switch checked={marcado} label={label} ariaLabel={label} onCheckedChange={(ligado) => alterar(key, ligado ? "SIM" : "")} />
                </div>
                {marcado && <Input id={`contato-${key}`} className={campoClasse} aria-label={`Valor de ${label} (R$)`}
                  value={form[key] === "SIM" ? "" : form[key]} inputMode="decimal" placeholder="Valor (R$)"
                  onChange={(e) => alterar(key, e.target.value || "SIM")} />}
              </div>;
            })}
            {SERVICOS.map((servico) => {
              const marcado = form[servico.disponibilidade] === "SIM";
              return <div key={servico.nome} className="grid grid-cols-[minmax(0,1fr)_minmax(0,200px)] items-center gap-3">
                <div className="min-w-0 text-sm text-foreground">
                  <Switch checked={marcado} label={servico.nome} ariaLabel={servico.nome}
                    onCheckedChange={(ligado) => { setErroLocal(null); setForm((atual) => ({ ...atual, [servico.disponibilidade]: ligado ? "SIM" : "NAO", [servico.valor]: "" })); }} />
                </div>
                {marcado && <Input id={`contato-${servico.valor}`} className={campoClasse} aria-label={`Valor de ${servico.nome} (R$)`}
                  value={form[servico.valor]} inputMode="decimal" placeholder="Valor (R$)"
                  onChange={(e) => { const valor = e.target.value; setErroLocal(null); setForm((atual) => ({ ...atual, [servico.valor]: valor })); }} />}
              </div>;
            })}
          </fieldset>}
        </section>
      )}
      <section className="space-y-3" aria-labelledby="ac-localizacao">
        <h3 id="ac-localizacao" className={tituloSecao}>Localização</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">{campo("endereco", "Endereço", { autoComplete: "street-address", placeholder: "Rua, número e complemento" })}</div>
          {campo("cidade", "Cidade", { autoComplete: "address-level2" })}
          <Field className="gap-1.5">
            <FieldLabel htmlFor="contato-uf" className={rotuloClasse}>UF</FieldLabel>
            <select id="contato-uf" className={selectClasse} value={form.uf} autoComplete="address-level1" disabled={salvando}
              onChange={(e) => alterar("uf", e.target.value)}>
              <option value="">Selecione</option>{form.uf && !UFS.includes(form.uf) && <option value={form.uf}>{form.uf}</option>}
              {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          </Field>
        </div>
      </section>
      <Field className="gap-1.5">
        <FieldLabel htmlFor="contato-observacoes" className={rotuloClasse}>Observações</FieldLabel>
        <Textarea id="contato-observacoes" value={form.observacoes.toLocaleUpperCase("pt-BR")} disabled={salvando}
          onChange={(e) => alterar("observacoes", e.target.value)} placeholder="Informações complementares sobre o contato" className="min-h-24 rounded-lg border-border/70 bg-background/70 text-sm" />
      </Field>
      <DialogFooter className="border-t border-border/60 pt-4">
        <Button type="button" variant="outline" disabled={salvando} onClick={aoCancelar} className="gap-2"><X size={16} aria-hidden="true" />Cancelar</Button>
        <Button type="submit" disabled={salvando} className="gap-2"><Save size={16} aria-hidden="true" />{salvando ? "Salvando…" : contato ? "Salvar alterações" : "Salvar"}</Button>
      </DialogFooter>
    </form>
  );
}

function descricaoServico(item: ContatoAgenda, servico: typeof SERVICOS[number]) {
  if (item[servico.disponibilidade] === "NAO") return "Não disponível";
  if (item[servico.disponibilidade] !== "SIM") return "Não informado";
  const valor = String(item[servico.valor] || "");
  if (valor === "GRATUITO") return "Disponível · gratuito";
  const numero = Number(valorDecimal(valor));
  return valor && Number.isFinite(numero) && numero > 0
    ? `Disponível · ${numero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "Disponível · valor não informado";
}

function Detalhes({ contato }: { contato: ContatoAgenda }) {
  const dados = [
    ["Aeroporto (ICAO)", contato.codigo_icao], ["Nome", contato.nome], ["Categoria", contato.categoria], ["Telefone", contato.telefone], ["E-mail", contato.email],
    ["Empresa", contato.empresa], ["Razão social", contato.razao_social], ["CNPJ", contato.cnpj],
    ["Endereço", contato.endereco], ["Cidade / UF", [contato.cidade, contato.uf].filter(Boolean).join(" / ")],
  ];
  const ehHangar = contato.categoria_tipo === "HANGAR" || contato.categoria === "HANGAR";
  return <dl className="ac-details">{dados.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Não informado"}</dd></div>)}
    {ehHangar && <>
      <div><dt>Atendimento de pista</dt><dd>{contato.atendimento_pista === "SIM" ? "Sim" : contato.atendimento_pista === "NAO" ? "Não" : "Não informado"}</dd></div>
      {([ ["ar_condicionado", "Ar condicionado"], ["pernoite", "Pernoite"] ] as const).map(([key, label]) => {
        const valor = String(contato[key] || "");
        if (!valor) return null;
        const preco = valor === "SIM" ? "Valor não informado" : Number(valorDecimal(valor)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
        return <div key={key}><dt>{label}</dt><dd>Disponível · {preco}</dd></div>;
      })}
    </>}
    {ehHangar && SERVICOS.map((servico) => <div key={servico.nome}><dt>{servico.nome}</dt><dd>{descricaoServico(contato, servico)}</dd></div>)}
    {contato.observacoes && <div className="ac-full"><dt>Observações</dt><dd>{contato.observacoes}</dd></div>}
  </dl>;
}

/** Substitui apenas o conteúdo da aba AGENDA. Os cotistas continuam no componente atual. */
export function AgendaContatos() {
  const [contatos, setContatos] = useState<ContatoAgenda[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cadastro, setCadastro] = useState(false);
  const [editando, setEditando] = useState<ContatoAgenda>();
  const [selecionado, setSelecionado] = useState<ContatoAgenda>();
  const [excluindo, setExcluindo] = useState<ContatoAgenda>();
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const mutationLock = useRef(false);
  const requestId = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requestId.current;
    setCarregando(true);
    try { const items = await buscarContatosShare(); if (id === requestId.current) { setContatos(items); setErro(null); } }
    catch (e) { if (id === requestId.current) setErro(userFacingMessage(e, "Não foi possível carregar a agenda.")); }
    finally { if (id === requestId.current) setCarregando(false); }
  }, []);
  useEffect(() => {
    const requestIdRef = requestId;
    void carregar();
    return () => { requestIdRef.current++; };
  }, [carregar]);
  const visiveis = useMemo(() => {
    const termo = normalizar(busca);
    return contatos.filter((item) => [item.nome, item.empresa, item.razao_social, item.categoria, item.email, item.telefone, item.cnpj, item.cidade]
      .some((value) => normalizar(String(value || "")).includes(termo)))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [contatos, busca]);

  function abrirCadastro(contato?: ContatoAgenda) { setEditando(contato); setErroForm(null); setAviso(null); setCadastro(true); }
  async function salvar(payload: FormularioContato) {
    if (mutationLock.current) return;
    mutationLock.current = true; setSalvando(true); setErroForm(null);
    try {
      const dados = { ...payload, categoria_tipo: payload.categoria_tipo as ContatoAgenda["categoria_tipo"] };
      if (editando) await atualizarContatoShare(editando.id, dados); else await criarContatoShare(dados);
      setCadastro(false); setEditando(undefined); setAviso(editando ? "Contato atualizado." : "Contato cadastrado.");
      await carregar();
    } catch (e) { setErroForm(userFacingMessage(e, "Não foi possível salvar o contato.")); }
    finally { mutationLock.current = false; setSalvando(false); }
  }
  async function excluir() {
    if (!excluindo || mutationLock.current) return;
    mutationLock.current = true; setRemovendo(true); setErroExclusao(null);
    try { await excluirContatoShare(excluindo.id); setExcluindo(undefined); setAviso("Contato removido."); await carregar(); }
    catch (e) { setErroExclusao(userFacingMessage(e, "Não foi possível remover o contato.")); }
    finally { mutationLock.current = false; setRemovendo(false); }
  }

  return (
    <section className="ac-root" aria-labelledby="ac-agenda-titulo">
      <header className="ac-toolbar">
        <div><h2 id="ac-agenda-titulo">Agenda de contatos</h2><p className="ac-muted">Contatos e fornecedores da empresa</p></div>
        <div className="ac-toolbar-actions">
          <div className="ac-search"><Search size={16} aria-hidden="true" /><input className="ac-control" type="search" value={busca}
            onChange={(e) => setBusca(e.target.value)} placeholder="Buscar na agenda" aria-label="Buscar por nome, empresa, categoria, telefone ou e-mail" /></div>
          <button type="button" className="ac-btn ac-btn--primary" onClick={() => abrirCadastro()}><Plus size={16} aria-hidden="true" />Novo contato</button>
        </div>
      </header>
      {aviso && <TransientNotice status="info"><div role="status" className="ac-notice">{aviso}</div></TransientNotice>}
      {erro && <TransientNotice status="error"><div role="alert" className="ac-notice ac-notice--error">{erro} <button type="button" className="ac-btn" onClick={() => void carregar()}>Tentar novamente</button></div></TransientNotice>}
      <p className="ac-muted" role="status">{carregando ? "Carregando contatos…" : `${visiveis.length} ${visiveis.length === 1 ? "contato encontrado" : "contatos encontrados"}`}</p>
      {visiveis.length > 0 ? <ul className="ac-cards" aria-busy={carregando}>
        {visiveis.map((item) => <li key={item.id}><article className="ac-card">
          <div className="ac-identity"><span className="ac-avatar" aria-hidden="true">{item.nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]?.toUpperCase()).join("") || "?"}</span>
            <div><h3 className="ac-wrap">{item.nome}</h3><p className="ac-muted ac-wrap">{item.empresa || item.razao_social || "Contato profissional"}</p></div>
          </div>
          {item.categoria && <div><span className="ac-badge">{item.categoria}</span></div>}
          <div className="ac-contact-data">
            {item.telefone && <a href={`tel:${item.telefone.replace(/[^\d+]/g, "")}`}><Phone size={15} aria-hidden="true" /><span className="ac-wrap">{item.telefone}</span></a>}
            {item.email && <a href={`mailto:${item.email}`}><Mail size={15} aria-hidden="true" /><span className="ac-wrap">{item.email}</span></a>}
            {(item.cidade || item.uf || item.endereco) && <p><MapPin size={15} aria-hidden="true" /><span className="ac-wrap">{[item.cidade, item.uf].filter(Boolean).join(" / ") || item.endereco}</span></p>}
            {!item.telefone && !item.email && !item.cidade && !item.uf && !item.endereco && <p>Sem dados adicionais de contato</p>}
          </div>
          <div className="ac-card-actions">
            <button type="button" className="ac-btn" onClick={() => setSelecionado(item)}><Eye size={16} aria-hidden="true" />Ver contato</button>
            <button type="button" className="ac-btn ac-btn--icon" aria-label={`Editar ${item.nome}`} title="Editar contato" onClick={() => abrirCadastro(item)}><Pencil size={16} aria-hidden="true" /></button>
            <button type="button" className="ac-btn ac-btn--icon ac-btn--danger" aria-label={`Excluir ${item.nome}`} title="Excluir contato" onClick={() => { setExcluindo(item); setErroExclusao(null); }}><Trash2 size={16} aria-hidden="true" /></button>
          </div>
        </article></li>)}
      </ul> : !carregando && !erro && <div className="ac-empty"><Users size={24} aria-hidden="true" style={{ margin: "0 auto 10px" }} />{busca ? "Nenhum contato corresponde à busca." : "Nenhum contato cadastrado. Clique em Novo contato para começar."}</div>}

      <Dialog open={cadastro} onOpenChange={(open) => { if (!salvando) { setCadastro(open); if (!open) setEditando(undefined); } }}>
        <DialogContent className="ac-dialog" onEscapeKeyDown={(e) => { if (salvando) e.preventDefault(); }} onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="ac-dialog-header"><DialogTitle>{editando ? "Editar contato" : "Novo contato"}</DialogTitle><DialogDescription>Preencha os dados para organizar o contato na agenda corporativa.</DialogDescription></DialogHeader>
          {cadastro && <FormularioCadastroContato key={editando?.id || "novo"} contato={editando} salvando={salvando} erro={erroForm} aoSalvar={salvar} aoCancelar={() => { setCadastro(false); setEditando(undefined); }} />}
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(selecionado)} onOpenChange={(open) => { if (!open) setSelecionado(undefined); }}>
        <DialogContent className="ac-dialog">
          <DialogHeader className="ac-dialog-header"><DialogTitle className="ac-wrap">{selecionado?.nome || "Contato"}</DialogTitle><DialogDescription>Dados cadastrados na agenda corporativa.</DialogDescription></DialogHeader>
          <div className="ac-form-body">{selecionado && <Detalhes contato={selecionado} />}</div>
          <div className="ac-footer"><button type="button" className="ac-btn" onClick={() => setSelecionado(undefined)}>Fechar</button><button type="button" className="ac-btn ac-btn--primary" onClick={() => { const item = selecionado; setSelecionado(undefined); abrirCadastro(item); }}><Pencil size={16} aria-hidden="true" />Editar contato</button></div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(excluindo)} onOpenChange={(open) => { if (!removendo && !open) setExcluindo(undefined); }}>
        <DialogContent className="ac-dialog" onInteractOutside={(e) => { if (removendo) e.preventDefault(); }}>
          <DialogHeader className="ac-dialog-header"><DialogTitle>Excluir contato</DialogTitle><DialogDescription className="ac-wrap">Deseja excluir {excluindo?.nome}? Essa ação remove o contato da agenda.</DialogDescription></DialogHeader>
          {erroExclusao && <TransientNotice status="error"><div role="alert" className="ac-notice ac-notice--error">{erroExclusao}</div></TransientNotice>}
          <div className="ac-footer"><button type="button" className="ac-btn" disabled={removendo} onClick={() => setExcluindo(undefined)}>Cancelar</button><button type="button" className="ac-btn ac-btn--danger" disabled={removendo} onClick={() => void excluir()}><Trash2 size={16} aria-hidden="true" />{removendo ? "Excluindo…" : "Excluir contato"}</button></div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default AgendaContatos;
