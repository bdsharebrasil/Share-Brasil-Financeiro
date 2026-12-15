import { TransientNotice } from "@/components/ui/transient-notice";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Loader2 as SpinnerIcon,
  Plus,
  Save,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  AnimatedStepper,
  AnimatedStepPanel,
} from "@/components/envio-pagamento/AnimatedStepper";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buscarEmpresasMedicinaTrabalho, type ColaboradorGestao, type EmpresaMedicinaTrabalho } from "@/lib/colaborador-api";
import {
  dataBr,
  hojeLocal,
  nomeColaborador,
  validarArquivo,
} from "@/lib/gestao-colaboradores";
import {
  aplicarMascara,
  formatarCpf,
  formatarTelefone,
  TIPOS_CONTA,
  TIPOS_CHAVE_PIX,
} from "@/lib/cadastro-colaborador";
import {
  AvatarColaborador,
  AvisoGestao,
  DadoFicha,
} from "./ComponentesColaboradores";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { consultarCep, formatarCep } from "@/lib/cep";

export type CadastroColaborador = {
  values: Record<string, unknown>;
  exame?: File;
  anexos: Array<{ arquivo: File; nome: string; chave: string }>;
  foto?: File;
  solicitacao?: { empresaId: string; dataExame?: string; cargo?: string; riscosOcupacionais?: string; preferenciaAgendamento?: string; unidadeAtendimento?: string; documentoChaves: string[] };
};
const etapas = [
  "Dados pessoais",
  "Vínculo e acesso",
  "Dados bancários",
  "Admissão e documentos",
  "Revisão",
];
export const departamentos = [
  "Coordenador de Voo",
  "CTM",
  "Tripulante",
  "Financeiro",
  "Piloto Chefe",
  "Serviços Gerais",
  "Auxiliar Administrativo",
];
export const funcoes = [
  "Coordenador de Voo",
  "CTM",
  "Tripulante",
  "Financeiro",
  "Financeiro Master",
  "Piloto Chefe",
  "Serviços Gerais",
  "Auxiliar Administrativo",
];
const maiusculasOpcao = (value: string) => value.trim().toLocaleUpperCase("pt-BR");
export function opcoesDepartamento(atual: string) {
  return [
    ...new Set(
      [...departamentos, atual].filter(Boolean).map(maiusculasOpcao),
    ),
  ];
}
export function departamentoLegado(atual: string) {
  return !departamentos.some((item) => maiusculasOpcao(item) === maiusculasOpcao(atual));
}
export function opcoesFuncao(atual: string) {
  return [...new Set([...funcoes, atual].filter(Boolean).map(maiusculasOpcao))];
}
export function funcaoLegada(atual: string) {
  return !funcoes.some((item) => maiusculasOpcao(item) === maiusculasOpcao(atual));
}
const estados = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

export function FormularioColaborador({
  inicial,
  salvando,
  erro,
  parcial,
  onCancel,
  onSave,
}: {
  inicial: ColaboradorGestao | null;
  salvando: boolean;
  erro: string;
  parcial: boolean;
  onCancel: () => void;
  onSave: (cadastro: CadastroColaborador) => Promise<void>;
}) {
  const [etapa, setEtapa] = useState(0);
  const totalEtapas = inicial ? 1 : etapas.length;
  const [erros, setErros] = useState<Record<string, string>>({});
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [empresasMedicina, setEmpresasMedicina] = useState<EmpresaMedicinaTrabalho[]>([]);
  const [empresaMedicinaId, setEmpresaMedicinaId] = useState("");
  const [solicitarKit, setSolicitarKit] = useState(false);
  const [anexos, setAnexos] = useState<string[]>(() => inicial ? [] : ["cpf_identidade", "ctps_digital", "comprovante_residencia", "certidao_civil", "titulo_eleitor", "reservista", "escolaridade_conselho", "dependentes", "foto_3x4", "aso"]);
  const nomesDocumentos: Record<string, string> = { cpf_identidade: "CPF e documento de identidade", ctps_digital: "CTPS Digital", comprovante_residencia: "Comprovante de residência atualizado", certidao_civil: "Certidão de nascimento ou casamento", titulo_eleitor: "Título de eleitor e quitação eleitoral", reservista: "Certificado de reservista ou dispensa militar", escolaridade_conselho: "Comprovante de escolaridade e conselho de classe", dependentes: "Documentos de dependentes", foto_3x4: "Foto 3x4", aso: "Atestado de Saúde Ocupacional" };
  const [realizado, setRealizado] = useState(
    Boolean(inicial?.exame_admissional_realizado),
  );
  const [uf, setUf] = useState(inicial?.uf?.toUpperCase() || "");
  const [tipoConta, setTipoConta] = useState(
    inicial?.tipo_conta || "corrente",
  );
  const [departamento, setDepartamento] = useState(
    (inicial?.departamentos_email || inicial?.departamento || "").toUpperCase(),
  );
  const [funcao, setFuncao] = useState(
    (inicial?.funcao || "").toLocaleUpperCase("pt-BR"),
  );
  const [tipoPix, setTipoPix] = useState(
    String(inicial?.tipo_chave_pix || "").toLowerCase(),
  );
  const [revisao, setRevisao] = useState<Record<string, FormDataEntryValue>>(
    {},
  );
  const [descartar, setDescartar] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const cepControllerRef = useRef<AbortController | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(false);
  const valoresIniciais = useRef<Record<string, unknown> | null>(null);
  const [novaFoto, setNovaFoto] = useState<File | null>(null);
  const [erroFoto, setErroFoto] = useState("");
  const [previaFoto, setPreviaFoto] = useState("");
  useEffect(() => {
    void buscarEmpresasMedicinaTrabalho().then(setEmpresasMedicina).catch(() => setEmpresasMedicina([]));
  }, []);
  useEffect(() => {
    if (!empresaMedicinaId && inicial?.exame_admissional_empresa && empresasMedicina.length) {
      const encontrada = empresasMedicina.find((empresa) => empresa.nome.toLowerCase() === inicial.exame_admissional_empresa?.toLowerCase());
      if (encontrada) setEmpresaMedicinaId(encontrada.id);
    }
  }, [empresaMedicinaId, empresasMedicina, inicial]);

  useEffect(() => {
    if (!novaFoto) return;
    const url = URL.createObjectURL(novaFoto);
    setPreviaFoto(url);
    return () => URL.revokeObjectURL(url);
  }, [novaFoto]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [etapa]);
  useEffect(() => () => cepControllerRef.current?.abort(), []);
  const fechar = () => {
    if (salvando) return;
    if (dirtyRef.current && !parcial) setDescartar(true);
    else onCancel();
  };
  const dados = () => new FormData(formRef.current!);
  function valores(formData: FormData): Record<string, unknown> {
    const values: Record<string, unknown> = Object.fromEntries(
      [...formData.entries()]
        .filter(
          ([key, value]) =>
            !(value instanceof File) && !key.startsWith("documento_"),
        )
        .map(([key, value]) => [key, value === "__NONE__" ? "" : value]),
    );
    values.exame_admissional_realizado = realizado;
    values.departamento = departamento.toUpperCase();
    values.departamentos_email = departamento.toUpperCase();
    if (empresaMedicinaId) {
      const empresa = empresasMedicina.find((item) => item.id === empresaMedicinaId);
      if (empresa) values.exame_admissional_empresa = empresa.nome.toUpperCase();
    }
    if (!inicial)
      values.email = `${String(values.email).trim().toLowerCase()}@share-brasil.com`;
    if (typeof values.uf === "string") values.uf = values.uf.toUpperCase();
    for (const [campo, valor] of Object.entries(values)) {
      if (typeof valor !== "string" || campo.startsWith("documento_")) continue;
      if (["email", "senha", "data_admissao", "data_nascimento", "exame_admissional_data", "exame_admissional_prazo", "empresa_medicina_trabalho_id", "tipo_conta", "tipo_chave_pix"].includes(campo)) continue;
      values[campo] = valor.trim().toLocaleUpperCase("pt-BR");
    }
    return values;
  }
  function alterados(formData: FormData) {
    return Object.fromEntries(
      Object.entries(valores(formData)).filter(
        ([key, value]) => value !== valoresIniciais.current?.[key],
      ),
    );
  }
  function validar(target: number, formData: FormData): Record<string, string> {
    const errors: Record<string, string> = {};
    const value = (key: string) => {
      const raw = String(formData.get(key) || "").trim();
      return raw === "__NONE__" ? "" : raw;
    };
    const required = (key: string, message: string) => {
      if (!value(key)) errors[key] = message;
    };
    if (target === 0) {
      required("nome_completo", "Informe o nome completo.");
      if (value("data_nascimento") && value("data_nascimento") > hojeLocal())
        errors.data_nascimento =
          "A data de nascimento não pode estar no futuro.";
      if (value("cpf") && value("cpf").replace(/\D/g, "").length !== 11)
        errors.cpf = "Informe os 11 números do CPF.";
      if (
        value("telefone") &&
        ![10, 11].includes(value("telefone").replace(/\D/g, "").length)
      )
        errors.telefone = "Informe o DDD e o telefone com 10 ou 11 números.";
    }
    if (target === 1) {
      if (!inicial) {
        required("email", "Informe o endereço de e-mail.");
        if (value("email") && !/^[a-zA-Z0-9._+-]+$/.test(value("email")))
          errors.email =
            "Digite apenas a parte antes de @share-brasil.com, sem espaços.";
        if (String(formData.get("senha") || "").length < 6)
          errors.senha = "Use pelo menos 6 caracteres.";
      }
      if (
        departamento.toUpperCase() === "TRIPULANTE" ||
        value("funcao").toUpperCase() === "TRIPULANTE" ||
        inicial?.funcoes?.some((f) => f.toLowerCase() === "tripulante")
      )
        required("canac", "Informe o CANAC do tripulante.");
    }
    if (target === 2) {
      const pix = value("pix");
      const tipo = value("tipo_chave_pix");
      if (pix && !tipo)
        errors.tipo_chave_pix = "Selecione o tipo da chave Pix.";
      if (tipo && !pix) errors.pix = "Informe a chave Pix.";
      if (pix && tipo === "cpf" && pix.replace(/\D/g, "").length !== 11)
        errors.pix = "Informe os 11 números do CPF da chave Pix.";
      if (
        pix &&
        tipo === "telefone" &&
        ![10, 11].includes(pix.replace(/\D/g, "").length)
      )
        errors.pix = "Informe o DDD e o telefone da chave Pix.";
      if (pix && tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pix))
        errors.pix = "Informe um e-mail válido para a chave Pix.";
    }
    if (target === 3) {
      if (realizado) {
        required("exame_admissional_data", "Informe a data do exame.");
        required("exame_admissional_local", "Informe a clínica do exame.");
        required("empresa_medicina_trabalho_id", "Selecione a empresa de medicina do trabalho.");
        const aso = anexos.find((id) => id === "aso");
        if (aso) {
          const file = formData.get(`documento_arquivo_${aso}`);
          if (!(file instanceof File && file.size) && !parcial) errors[`documento_arquivo_${aso}`] = "Anexe o Atestado de Saúde Ocupacional após o exame.";
        }
      } else if (solicitarKit) {
        required("empresa_medicina_trabalho_id", "Selecione a empresa de medicina do trabalho.");
        for (const key of ["cpf_identidade", "ctps_digital", "comprovante_residencia"]) {
          const file = formData.get(`documento_arquivo_${key}`);
          if (!(file instanceof File && file.size)) errors[`documento_arquivo_${key}`] = "Documento obrigatório para solicitar o kit.";
        }
      }
      for (const [key, file] of formData.entries()) if (file instanceof File && file.name) { const issue = validarArquivo(file); if (issue) errors[key] = issue; }
    }
    if (!inicial) return errors;
    const changes = alterados(formData);
    const mudou = (key: string) => key in changes;
    // Pendências do cadastro existente não impedem alterações em outras seções.
    return Object.fromEntries(
      Object.entries(errors).filter(([key]) => {
        if (formData.get(key) instanceof File)
          return Boolean((formData.get(key) as File).name) ||
            (key === "exame_admissional_arquivo" &&
              mudou("exame_admissional_realizado"));
        if (key === "pix" || key === "tipo_chave_pix")
          return mudou("pix") || mudou("tipo_chave_pix");
        if (key === "canac") return mudou(key) || mudou("departamento");
        if (key.startsWith("exame_admissional_"))
          return mudou(key) || mudou("exame_admissional_realizado");
        return mudou(key);
      }),
    );
  }
  function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    const problema = ["image/jpeg", "image/png", "image/webp"].includes(arquivo.type)
      ? validarArquivo(arquivo)
      : "Escolha uma imagem JPG, PNG ou WEBP.";
    setErroFoto(problema ?? "");
    setNovaFoto(problema ? null : arquivo);
  }
  function ir(next: number) {
    if (salvando) return;
    const formData = dados();
    if (next > etapa) {
      const errors = validar(etapa, formData);
      if (Object.keys(errors).length) {
        setErros(errors);
        requestAnimationFrame(() =>
          formRef.current
            ?.querySelector<HTMLElement>("[aria-invalid=true]")
            ?.focus(),
        );
        return;
      }
    }
    setErros({});
    setRevisao(
      Object.fromEntries(
        [...formData.entries()].map(([k, v]) => [k, v === "__NONE__" ? "" : v]),
      ),
    );
    setEtapa(next);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (etapa < totalEtapas - 1) {
      ir(etapa + 1);
      return;
    }
    const formData = dados();
    for (let i = 0; i < totalEtapas; i++) {
      const errors = validar(i, formData);
      if (Object.keys(errors).length) {
        setErros(errors);
        setEtapa(i);
        requestAnimationFrame(() =>
          formRef.current
            ?.querySelector<HTMLElement>("[aria-invalid=true]")
            ?.focus(),
        );
        return;
      }
    }
    const values = inicial ? alterados(formData) : valores(formData);
    if (inicial) {
      if ("funcao" in values) values.funcao_atual = inicial.funcao || "";
      // Na edição, a situação define o conjunto completo de dados do exame
      // que deve acompanhar a atualização, mesmo quando a situação não mudou.
      const atuais = valores(formData);
      const camposExame = realizado
        ? [
            "exame_admissional_realizado",
            "exame_admissional_data",
            "exame_admissional_local",
            "exame_admissional_empresa",
          ]
        : ["exame_admissional_realizado", "exame_admissional_prazo"];
      for (const campo of camposExame) values[campo] = atuais[campo];
    }
    const exame = formData.get("exame_admissional_arquivo");
    await onSave({
      values,
      foto: novaFoto ?? undefined,
      exame: exame instanceof File && exame.size ? exame : undefined,
      solicitacao: !realizado && solicitarKit && empresaMedicinaId ? { empresaId: empresaMedicinaId, dataExame: String(formData.get("exame_admissional_prazo") || ""), cargo: String(formData.get("departamento") || ""), riscosOcupacionais: String(formData.get("riscos_ocupacionais") || ""), preferenciaAgendamento: String(formData.get("preferencia_agendamento") || ""), unidadeAtendimento: String(formData.get("unidade_atendimento") || ""), documentoChaves: ["cpf_identidade", "ctps_digital", "comprovante_residencia"] } : undefined,
      anexos: anexos.flatMap((id) => {
        const file = formData.get(`documento_arquivo_${id}`);
        return file instanceof File && file.size
          ? [
              {
                arquivo: file,
                nome: String(formData.get(`documento_nome_${id}`) || file.name),
                chave: id,
              },
            ]
          : [];
      }),
    });
  }
  async function aoMudarCep(input: HTMLInputElement) {
    input.value = formatarCep(input.value);
    dirtyRef.current = true;
    cepControllerRef.current?.abort();
    if (input.value.replace(/\D/g, "").length !== 8) {
      setBuscandoCep(false);
      return;
    }
    const controller = new AbortController();
    cepControllerRef.current = controller;
    setBuscandoCep(true);
    try {
      const endereco = await consultarCep(input.value, controller.signal);
      if (!endereco || controller.signal.aborted) return;
      const campo = (name: string) => formRef.current?.elements.namedItem(name) as HTMLInputElement | null;
      const enderecoInput = campo("endereco");
      const cidadeInput = campo("cidade");
      if (enderecoInput) enderecoInput.value = [endereco.logradouro, endereco.bairro].filter(Boolean).join(", ").toLocaleUpperCase("pt-BR");
      if (cidadeInput) cidadeInput.value = endereco.cidade.toLocaleUpperCase("pt-BR");
      setUf(endereco.uf.toUpperCase());
      requestAnimationFrame(() => enderecoInput?.focus());
    } finally {
      if (cepControllerRef.current === controller) setBuscandoCep(false);
    }
  }
  const field = (
    name: string,
    titulo: string,
    options: {
      type?: string;
      wide?: boolean;
      help?: string;
      placeholder?: string;
      maxLength?: number;
      autoComplete?: string;
      mascara?: (value: string) => string;
      inputMode?: "text" | "numeric" | "tel";
      lowercase?: boolean;
    } = {},
  ) => (
    <Campo
      nome={name}
      titulo={titulo}
      erro={erros[name]}
      wide={options.wide}
      help={options.help}
    >
      <Input
        id={`rh-${name}`}
        name={name}
        type={options.type || "text"}
        defaultValue={
          options.mascara
            ? options.mascara(
                String(inicial?.[name as keyof ColaboradorGestao] || ""),
              )
            : (name === "data_admissao" && !inicial ? hojeLocal() : String(inicial?.[name as keyof ColaboradorGestao] || "")).slice(
                0,
                options.type === "date" ? 10 : undefined,
              )
        }
        inputMode={options.inputMode}
        onChange={(event) => {
          if (!options.lowercase && options.type !== "date" && options.type !== "password") event.currentTarget.value = event.currentTarget.value.toLocaleUpperCase("pt-BR");
          if (options.mascara) aplicarMascara(event.currentTarget, options.mascara);
        }}
        placeholder={options.placeholder}
        autoComplete={options.autoComplete}
        maxLength={options.maxLength}
        className="rh-input"
        aria-required={titulo.endsWith("*")}
        aria-invalid={Boolean(erros[name])}
        aria-describedby={erros[name] ? `rh-error-${name}` : undefined}
      />
    </Campo>
  );
  const arquivoCount = anexos.filter(
    (id) => (revisao[`documento_arquivo_${id}`] as File)?.size,
  ).length;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) fechar();
      }}
    >
      <DialogContent
        className="rh-dialog"
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          fechar();
        }}
        onPointerDownOutside={(e) => e.preventDefault()}
        aria-describedby="rh-form-desc"
      >
        <form
          ref={(form) => {
            formRef.current = form;
            // O diálogo monta o formulário no portal depois do componente pai.
            if (form && !valoresIniciais.current)
              valoresIniciais.current = valores(new FormData(form));
          }}
          onSubmit={submit}
          noValidate
          onChange={(e) => {
            dirtyRef.current = true;
            const key = (e.target as unknown as HTMLInputElement).name;
            if (key && erros[key])
              setErros((current) => {
                const next = { ...current };
                delete next[key];
                return next;
              });
          }}
          className="rh-form"
        >
          <header className="rh-form-header">
            <div>
              <div className="rh-eyebrow">GESTÃO DE COLABORADORES</div>
              <DialogTitle>
                {inicial ? "Editar colaborador" : "Novo colaborador"}
              </DialogTitle>
              <DialogDescription id="rh-form-desc">
                {inicial
                  ? "Atualize as informações pessoais do colaborador."
                  : "Cadastre a pessoa, prepare o acesso e organize a admissão."}
              </DialogDescription>
            </div>
            <button
              type="button"
              className="rh-btn rh-icon-btn"
              onClick={fechar}
              disabled={salvando}
              aria-label="Fechar cadastro"
            >
              <X size={18} />
            </button>
          </header>
          <div className="rh-form-body" ref={bodyRef}>
            {!inicial && (
              <AnimatedStepper
                atual={etapa}
                etapas={etapas.map((titulo, i) => ({ id: String(i), titulo }))}
                ariaLabel="Etapas do cadastro do colaborador"
              />
            )}
            <div className="rh-form-content">
              {descartar ? (
                <div className="rh-review-block" role="alert">
                  <h3>Descartar este preenchimento?</h3>
                  <p className="rh-section-desc">
                    As alterações ainda não foram salvas.
                  </p>
                  <div className="rh-actions">
                    <button
                      type="button"
                      className="rh-btn"
                      onClick={() => setDescartar(false)}
                    >
                      Continuar preenchendo
                    </button>
                    <button
                      type="button"
                      className="rh-btn rh-btn-danger"
                      onClick={onCancel}
                    >
                      Descartar
                    </button>
                  </div>
                </div>
              ) : null}
              {erro && <TransientNotice status="error"><AvisoGestao erro>{erro}</AvisoGestao></TransientNotice>}
              <div className="rh-panel-stack">
                <AnimatedStepPanel
                  etapa={etapa}
                  ativo={etapa === 0}
                  titulo={etapas[0]}
                  className="rh-panel"
                >
                  <p className="rh-section-desc">
                    Informações de identificação e contato.
                  </p>
                  {inicial && (
                    <div className="rh-foto-edicao">
                      {novaFoto ? (
                        <span className="rh-avatar rh-avatar-lg">
                          <img src={previaFoto} alt="" />
                        </span>
                      ) : (
                        <AvatarColaborador
                          nome={nomeColaborador(inicial)}
                          url={inicial.url_avatar}
                          colaboradorId={inicial.id}
                          grande
                        />
                      )}
                      <label className="rh-btn">
                        <Camera size={15} />
                        {novaFoto ? novaFoto.name : "Alterar foto"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={salvando}
                          onChange={(e) => escolherFoto(e.target.files?.[0])}
                        />
                      </label>
                      {erroFoto && <AvisoGestao erro>{erroFoto}</AvisoGestao>}
                    </div>
                  )}
                  <fieldset className="rh-fields" disabled={salvando}>
                    {field("nome_completo", "Nome completo *", {
                      wide: true,
                      autoComplete: "name",
                      placeholder: "Nome e sobrenome",
                    })}
                    {field("nome_exibicao", "Nome de exibição", {
                      placeholder: "Como prefere ser chamado",
                    })}
                    {field("data_nascimento", "Data de nascimento", {
                      type: "date",
                    })}
                    {field("cpf", "CPF", {
                      maxLength: 14,
                      placeholder: "000.000.000-00",
                      mascara: formatarCpf,
                      inputMode: "numeric",
                    })}
                    {field("rg", "RG")}
                    {field("telefone", "Telefone", {
                      type: "tel",
                      autoComplete: "tel",
                      placeholder: "(00)0000-0000",
                      mascara: formatarTelefone,
                      inputMode: "tel",
                    })}
                    <Campo nome="cep" titulo="CEP">
                      <div className="relative">
                        <Input
                          id="rh-cep"
                          name="cep"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          maxLength={9}
                          defaultValue={formatarCep(String(inicial?.cep || ""))}
                          placeholder="00000-000"
                          className="rh-input pr-9 font-mono"
                          onChange={(event) => void aoMudarCep(event.currentTarget)}
                        />
                        {buscandoCep && <SpinnerIcon size={15} aria-label="Buscando CEP" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
                      </div>
                    </Campo>
                    {field("endereco", "Endereço", {
                      wide: true,
                      autoComplete: "street-address",
                      placeholder: "Rua, número, bairro e complemento",
                    })}
                    {field("cidade", "Cidade", {
                      autoComplete: "address-level2",
                    })}
                    <Campo nome="uf" titulo="Estado">
                      <Select
                        name="uf"
                        value={uf || "__NONE__"}
                        onValueChange={(v) => {
                          setUf(v === "__NONE__" ? "" : v);
                          dirtyRef.current = true;
                        }}
                      >
                        <SelectTrigger id="rh-uf">
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">Selecione</SelectItem>
                          {estados.map((itemUf) => (
                            <SelectItem key={itemUf} value={itemUf}>
                              {itemUf}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Campo>
                    <Campo nome="departamento" titulo="Departamento">
                      <Select
                        name="departamento"
                        value={departamento || "__NONE__"}
                        onValueChange={(v) => {
                          setDepartamento(v === "__NONE__" ? "" : v.toUpperCase());
                          dirtyRef.current = true;
                        }}
                      >
                        <SelectTrigger id="rh-departamento">
                          <SelectValue placeholder="Selecione o departamento" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">Selecione o departamento</SelectItem>
                          {opcoesDepartamento(departamento).map((d) => (
                            <SelectItem key={d} value={d} disabled={departamentoLegado(d)}>
                              {departamentoLegado(d) ? `${d} (LEGADO)` : d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Campo>
                    <Campo nome="funcao" titulo="Função">
                      <Select
                        name="funcao"
                        value={funcao || "__NONE__"}
                        onValueChange={(v) => {
                          setFuncao(v === "__NONE__" ? "" : v.toLocaleUpperCase("pt-BR"));
                          dirtyRef.current = true;
                        }}
                      >
                        <SelectTrigger id="rh-funcao">
                          <SelectValue placeholder="Selecione a função" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">Sem função</SelectItem>
                          {opcoesFuncao(funcao).map((f) => (
                            <SelectItem key={f} value={f} disabled={funcaoLegada(f)}>
                              {funcaoLegada(f) ? `${f} (LEGADO)` : f}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Campo>
                  </fieldset>
                </AnimatedStepPanel>
                {!inicial && (
                  <>
                <AnimatedStepPanel
                  etapa={etapa}
                  ativo={etapa === 1}
                  titulo={etapas[1]}
                  className="rh-panel"
                >
                  <p className="rh-section-desc">
                    Lotação, admissão e acesso ao sistema.
                  </p>
                  <fieldset className="rh-fields" disabled={salvando}>
                    {field("data_admissao", "Data de admissão", {
                      type: "date",
                    })}
                    {field(
                      "canac",
                      `CANAC${departamento.toUpperCase() === "TRIPULANTE" ? " *" : ""}`,
                      { help: "Obrigatório para tripulantes." },
                    )}
                    <div className="rh-field-wide rh-form-divider">
                      <h4>Acesso ao sistema</h4>
                      <ShieldCheck size={18} className="rh-text-muted" />
                    </div>
                    <Campo
                      nome="email"
                      titulo="E-mail corporativo *"
                      erro={erros.email}
                      wide
                    >
                          <div className="rh-input-group">
                            <Input
                              id="rh-email"
                              name="email"
                              aria-required="true"
                              autoComplete="off"
                              placeholder="nome.sobrenome"
                              aria-invalid={Boolean(erros.email)}
                              aria-describedby={
                                erros.email ? "rh-error-email" : undefined
                              }
                              onChange={(e) => { e.currentTarget.value = e.currentTarget.value.toLowerCase(); }}
                              className="rh-input border-0 shadow-none focus-visible:ring-0"
                            />
                            <span>@share-brasil.com</span>
                          </div>
                    </Campo>
                    <Campo
                      nome="senha"
                      titulo="Senha inicial *"
                      erro={erros.senha}
                      help="Pelo menos 6 caracteres."
                      wide
                    >
                          <div className="rh-input-group">
                            <Input
                              id="rh-senha"
                              name="senha"
                              aria-required="true"
                              type={mostrarSenha ? "text" : "password"}
                              autoComplete="new-password"
                              onChange={(e) => { e.currentTarget.value = e.currentTarget.value.toLowerCase(); }}
                              aria-invalid={Boolean(erros.senha)}
                              aria-describedby={
                                erros.senha ? "rh-error-senha" : undefined
                              }
                              className="rh-input border-0 shadow-none focus-visible:ring-0"
                            />
                            <button
                              type="button"
                              onClick={() => setMostrarSenha((v) => !v)}
                              aria-label={
                                mostrarSenha ? "Ocultar senha" : "Mostrar senha"
                              }
                            >
                              {mostrarSenha ? (
                                <EyeOff size={17} />
                              ) : (
                                <Eye size={17} />
                              )}
                            </button>
                          </div>
                    </Campo>
                  </fieldset>
                </AnimatedStepPanel>
                <AnimatedStepPanel
                  etapa={etapa}
                  ativo={etapa === 2}
                  titulo={etapas[2]}
                  className="rh-panel"
                >
                  <p className="rh-section-desc">
                    Conta e chave Pix do colaborador.
                  </p>
                  <fieldset className="rh-fields" disabled={salvando}>
                    {field("nome_banco", "Banco", {
                      placeholder: "Nome do banco",
                    })}
                    <Campo nome="tipo_conta" titulo="Tipo de conta">
                      <Select
                        name="tipo_conta"
                        value={tipoConta}
                        onValueChange={(v) => {
                          setTipoConta(v);
                          dirtyRef.current = true;
                        }}
                      >
                        <SelectTrigger id="rh-tipo_conta">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIPOS_CONTA.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Campo>
                    {field("agencia_numero", "Agência", {
                      placeholder: "0000",
                    })}
                    {field("conta_numero", "Número da conta", {
                      placeholder: "00000-0",
                    })}
                    <Campo
                      nome="tipo_chave_pix"
                      titulo="Tipo de chave Pix"
                      erro={erros.tipo_chave_pix}
                    >
                      <Select
                        name="tipo_chave_pix"
                        value={tipoPix || "__NONE__"}
                        onValueChange={(v) => {
                          const next = v === "__NONE__" ? "" : v;
                          setTipoPix(next);
                          dirtyRef.current = true;
                          setErros((current) => {
                            if (!current.tipo_chave_pix) return current;
                            const copy = { ...current };
                            delete copy.tipo_chave_pix;
                            return copy;
                          });
                        }}
                      >
                        <SelectTrigger
                          id="rh-tipo_chave_pix"
                          aria-invalid={Boolean(erros.tipo_chave_pix)}
                          aria-describedby={
                            erros.tipo_chave_pix
                              ? "rh-error-tipo_chave_pix"
                              : undefined
                          }
                        >
                          <SelectValue placeholder="Sem chave Pix" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__NONE__">Sem chave Pix</SelectItem>
                          {TIPOS_CHAVE_PIX.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                          {tipoPix &&
                            !TIPOS_CHAVE_PIX.some(
                              (t) => t.value === tipoPix,
                            ) && (
                              <SelectItem value={tipoPix}>{tipoPix}</SelectItem>
                            )}
                        </SelectContent>
                      </Select>
                    </Campo>
                    {field("pix", "Chave Pix", {
                      placeholder:
                        tipoPix === "cpf"
                          ? "000.000.000-00"
                          : tipoPix === "telefone"
                            ? "(00)0000-0000"
                            : tipoPix === "email"
                              ? "nome@exemplo.com"
                              : "Digite a chave Pix",
                      mascara:
                        tipoPix === "cpf"
                          ? formatarCpf
                          : tipoPix === "telefone"
                            ? formatarTelefone
                            : undefined,
                    })}
                  </fieldset>
                </AnimatedStepPanel>
                <AnimatedStepPanel
                  etapa={etapa}
                  ativo={etapa === 3}
                  titulo={etapas[3]}
                  className="rh-panel"
                >
                  <p className="rh-section-desc">
                    Situação do exame e arquivos do colaborador.
                  </p>
                  <fieldset className="" disabled={salvando}>
                    <div className="rh-fields">
                      <Campo
                        nome="exame_admissional_realizado"
                        titulo="Situação do exame"
                      >
                        <Select
                          name="exame_admissional_realizado"
                          value={realizado ? "1" : "0"}
                          onValueChange={(v) => {
                            setRealizado(v === "1");
                            dirtyRef.current = true;
                          }}
                        >
                          <SelectTrigger id="rh-exame_admissional_realizado">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">Exame pendente</SelectItem>
                            <SelectItem value="1">Exame realizado</SelectItem>
                          </SelectContent>
                        </Select>
                      </Campo>
                      <div hidden={realizado}>
                        {field(
                          "exame_admissional_prazo",
                          "Data prevista/agendada do exame",
                          {
                            type: "date",
                          },
                        )}
                      </div>
                      <div hidden={!realizado}>
                        {field(
                          "exame_admissional_data",
                          `Data do exame${realizado ? " *" : ""}`,
                          { type: "date" },
                        )}
                      </div>
                      {realizado ? field("exame_admissional_local", "Clínica do exame *", { placeholder: "Nome da clínica ou endereço" }) : <label className="rh-field-wide rh-check-card"><input type="checkbox" checked={solicitarKit} onChange={(e) => setSolicitarKit(e.target.checked)} /> <span><strong>Solicitar kit à medicina do trabalho</strong><small>Envie os documentos obrigatórios para solicitar agendamento e guia.</small></span></label>}
                      {realizado && <Campo nome="empresa_medicina_trabalho_id" titulo="Empresa de medicina do trabalho *"><Select name="empresa_medicina_trabalho_id" value={empresaMedicinaId || "__NONE__"} onValueChange={(v) => { setEmpresaMedicinaId(v === "__NONE__" ? "" : v); dirtyRef.current = true; }}><SelectTrigger><SelectValue placeholder="Selecione a empresa" /></SelectTrigger><SelectContent><SelectItem value="__NONE__">Selecione a empresa</SelectItem>{empresasMedicina.map((empresa) => <SelectItem key={empresa.id} value={empresa.id}>{empresa.nome.toUpperCase()} · {empresa.email}</SelectItem>)}</SelectContent></Select></Campo>}
                      {!realizado && solicitarKit && <Campo nome="empresa_medicina_trabalho_id" titulo="Empresa de medicina do trabalho *"><Select name="empresa_medicina_trabalho_id" value={empresaMedicinaId || "__NONE__"} onValueChange={(v) => setEmpresaMedicinaId(v === "__NONE__" ? "" : v)}><SelectTrigger><SelectValue placeholder="Selecione a empresa" /></SelectTrigger><SelectContent><SelectItem value="__NONE__">Selecione a empresa</SelectItem>{empresasMedicina.map((empresa) => <SelectItem key={empresa.id} value={empresa.id}>{empresa.nome.toUpperCase()} · {empresa.email}</SelectItem>)}</SelectContent></Select></Campo>}
                      {!realizado && solicitarKit && <>{field("preferencia_agendamento", "Preferência de agendamento", { placeholder: "Dias e horários preferidos" })}{field("unidade_atendimento", "Unidade de atendimento", { placeholder: "Unidade desejada" })}{field("riscos_ocupacionais", "Riscos ocupacionais / exames previstos", { wide: true, placeholder: "Informe os riscos e exames previstos" })}</>}
                    </div>
                    <div className="rh-form-divider">
                      <h4>Documentos {inicial ? "adicionais" : "iniciais"}</h4>
                      <button
                        type="button"
                        className="rh-btn"
                        onClick={() =>
                          setAnexos((current) => [
                            ...current,
                            crypto.randomUUID(),
                          ])
                        }
                      >
                        <Plus size={15} /> Anexar
                      </button>
                    </div>
                    {!anexos.length && (
                      <p className="rh-inline-meta">
                        RG, CPF e outros documentos podem ser anexados agora ou
                        depois, na ficha.
                      </p>
                    )}
                    <div className="rh-file-list">
                      {anexos.map((id, i) => (
                        <div key={id} className="rh-upload">
                          <div
                            className="rh-actions"
                            style={{
                              justifyContent: "space-between",
                              marginBottom: 12,
                            }}
                          >
                            <strong style={{ fontSize: 12 }}>
                              Documento {i + 1}
                            </strong>
                            <button
                              type="button"
                              onClick={() =>
                                setAnexos((current) =>
                                  current.filter((item) => item !== id),
                                )
                              }
                              aria-label={`Remover documento ${i + 1}`}
                            >
                              <X size={16} />
                            </button>
                          </div>
                          <Field className="rh-field gap-1.5">
                            <FieldLabel>Nome do documento</FieldLabel>
                            <Input
                              name={`documento_nome_${id}`}
                              defaultValue={nomesDocumentos[id] || ""}
                              className="rh-input"
                              onChange={(e) => { e.currentTarget.value = e.currentTarget.value.toUpperCase(); }}
                              placeholder="Ex.: RG frente e verso"
                            />
                          </Field>
                          <Campo
                            nome={`documento_arquivo_${id}`}
                            titulo="Arquivo"
                            erro={erros[`documento_arquivo_${id}`]}
                          >
                            <input
                              disabled={!realizado && id === "aso"}
                              id={`rh-documento_arquivo_${id}`}
                              name={`documento_arquivo_${id}`}
                              type="file"
                              accept="application/pdf,image/jpeg,image/png,image/webp"
                              aria-invalid={Boolean(
                                erros[`documento_arquivo_${id}`],
                              )}
                              aria-describedby={
                                erros[`documento_arquivo_${id}`]
                                  ? `rh-error-documento_arquivo_${id}`
                                  : undefined
                              }
                            />
                          </Campo>
                        </div>
                      ))}
                    </div>
                    {anexos.length > 0 && (
                      <p className="rh-field-help" style={{ marginTop: 12 }}>
                        PDF, JPG, PNG ou WEBP · até 10 MB por arquivo.
                      </p>
                    )}
                  </fieldset>
                </AnimatedStepPanel>
                <AnimatedStepPanel
                  etapa={etapa}
                  ativo={etapa === 4}
                  titulo={etapas[4]}
                  className="rh-panel"
                >
                  <p className="rh-section-desc">
                    Confira os dados antes de concluir o cadastro.
                  </p>
                  <div>
                    <div className="rh-review-block">
                      <h4>
                        Identificação{" "}
                        <button
                          type="button"
                          className="rh-link"
                          onClick={() => ir(0)}
                        >
                          Editar
                        </button>
                      </h4>
                      <dl className="rh-review">
                        <DadoFicha
                          titulo="Nome completo"
                          valor={String(revisao.nome_completo || "")}
                        />
                        <DadoFicha
                          titulo="Nome de exibição"
                          valor={String(revisao.nome_exibicao || "")}
                        />
                        <DadoFicha
                          titulo="CPF"
                          valor={String(revisao.cpf || "")}
                        />
                        <DadoFicha
                          titulo="CEP"
                          valor={String(revisao.cep || "")}
                        />
                        <DadoFicha
                          titulo="Endereço"
                          valor={String(revisao.endereco || "")}
                        />
                        <DadoFicha
                          titulo="Telefone"
                          valor={String(revisao.telefone || "")}
                        />
                        <DadoFicha
                          titulo="Cidade / UF"
                          valor={[revisao.cidade, revisao.uf]
                            .filter(Boolean)
                            .join(" / ")}
                        />
                      </dl>
                    </div>
                    <div className="rh-review-block">
                      <h4>
                        Vínculo e acesso{" "}
                        <button
                          type="button"
                          className="rh-link"
                          onClick={() => ir(1)}
                        >
                          Editar
                        </button>
                      </h4>
                      <dl className="rh-review">
                        <DadoFicha titulo="Departamento" valor={departamento} />
                        <DadoFicha
                          titulo="Admissão"
                          valor={dataBr(String(revisao.data_admissao || ""))}
                        />
                        <DadoFicha
                          titulo="E-mail"
                          valor={`${revisao.email || ""}@share-brasil.com`}
                        />
                        <DadoFicha
                          titulo="CANAC"
                          valor={String(revisao.canac || "")}
                        />
                      </dl>
                    </div>
                    <div className="rh-review-block">
                      <h4>
                        Dados bancários{" "}
                        <button
                          type="button"
                          className="rh-link"
                          onClick={() => ir(2)}
                        >
                          Editar
                        </button>
                      </h4>
                      <dl className="rh-review">
                        <DadoFicha
                          titulo="Banco"
                          valor={String(revisao.nome_banco || "")}
                        />
                        <DadoFicha
                          titulo="Tipo de conta"
                          valor={
                            TIPOS_CONTA.find(
                              (t) => t.value === revisao.tipo_conta,
                            )?.label || String(revisao.tipo_conta || "")
                          }
                        />
                        <DadoFicha
                          titulo="Agência"
                          valor={String(revisao.agencia_numero || "")}
                        />
                        <DadoFicha
                          titulo="Número da conta"
                          valor={String(revisao.conta_numero || "")}
                        />
                        <DadoFicha
                          titulo="Tipo de chave Pix"
                          valor={
                            TIPOS_CHAVE_PIX.find(
                              (t) => t.value === revisao.tipo_chave_pix,
                            )?.label || String(revisao.tipo_chave_pix || "")
                          }
                        />
                        <DadoFicha
                          titulo="Chave Pix"
                          valor={String(revisao.pix || "")}
                        />
                      </dl>
                    </div>
                    <div className="rh-review-block">
                      <h4>
                        Admissão e documentos{" "}
                        <button
                          type="button"
                          className="rh-link"
                          onClick={() => ir(3)}
                        >
                          Editar
                        </button>
                      </h4>
                      <dl className="rh-review">
                        <DadoFicha
                          titulo="Exame admissional"
                          valor={realizado ? "Realizado" : "Pendente"}
                        />
                        <DadoFicha
                          titulo={
                            realizado ? "Data do exame" : "Prazo para realizar"
                          }
                          valor={dataBr(
                            String(
                              revisao[
                                realizado
                                  ? "exame_admissional_data"
                                  : "exame_admissional_prazo"
                              ] || "",
                            ),
                          )}
                        />
                        <DadoFicha
                          titulo="Documentos adicionais"
                          valor={`${arquivoCount} arquivo(s)`}
                        />
                      </dl>
                    </div>
                  </div>
                </AnimatedStepPanel>
                  </>
                )}
              </div>
            </div>
          </div>
          <footer className="rh-form-footer">
            <button
              type="button"
              className="rh-btn"
              disabled={salvando}
              onClick={() => (etapa ? ir(etapa - 1) : fechar())}
            >
              {etapa ? <ArrowLeft size={15} /> : null}
              {etapa
                ? "Voltar"
                : parcial ? "Concluir depois" : "Cancelar"}
            </button>
            {!inicial && (
              <small>Etapa {etapa + 1} de {etapas.length}</small>
            )}
            <button
              type="submit"
              disabled={salvando || descartar}
              className="rh-btn rh-btn-primary"
            >
              {salvando ? (
                <Loader2 size={16} className="rh-spin" />
              ) : etapa === totalEtapas - 1 ? (
                inicial ? <Save size={16} /> : <UserPlus size={16} />
              ) : null}
              {salvando
                ? "Salvando..."
                : etapa === totalEtapas - 1
                  ? inicial
                    ? "Salvar alterações"
                    : parcial
                      ? "Concluir envio"
                      : "Criar colaborador"
                  : "Continuar"}
              {etapa < totalEtapas - 1 && <ArrowRight size={15} />}
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Campo({
  nome,
  titulo,
  children,
  erro,
  wide = false,
  help,
}: {
  nome: string;
  titulo: string;
  children: ReactNode;
  erro?: string;
  wide?: boolean;
  help?: string;
}) {
  return (
    <Field className={`rh-field gap-1.5 ${wide ? "rh-field-wide" : ""}`}>
      <FieldLabel htmlFor={`rh-${nome}`}>{titulo}</FieldLabel>
      {children}
      {erro ? (
        <span className="rh-field-error" id={`rh-error-${nome}`}>
          {erro}
        </span>
      ) : help ? (
        <span className="rh-field-help">{help}</span>
      ) : null}
    </Field>
  );
}
