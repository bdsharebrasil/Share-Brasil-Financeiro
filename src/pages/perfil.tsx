import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Cropper from "react-easy-crop";
import { FileText, KeyRound, Loader2, LogOut, Moon, Pencil, Sun, Upload, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { errorCode, userFacingMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { useNavigate } from "react-router-dom";
import {
  atualizarPerfilColaborador,
  atualizarSenhaColaborador,
  buscarPerfilColaborador,
  carregarArquivoColaborador,
  enviarDocumentoPessoal,
  enviarFotoColaborador,
  excluirDocumentoPessoal,
  solicitarFerias,
  type DocumentoPessoal,
  type PerfilColaboradorResponse,
} from "@/lib/colaborador-api";
import { cartaoDashboard } from "@/components/dashboard/ComponentesDashboard";
import HoleritesPerfil from "@/components/HoleritesPerfil";
import { DeleteButton } from "@/components/motion/delete-button";
import { PasswordReveal } from "@/components/motion/micro-interactions/password-reveal";
import VisualizadorArquivoPerfil, { type ArquivoPerfil } from "@/components/VisualizadorArquivoPerfil";
import { ExtratoBancarioColaborador } from "@/components/colaboradores/ExtratoBancarioColaborador";
import { consultarCep, formatarCep } from "@/lib/cep";

type AbaPerfil = "dados" | "extrato" | "documentos" | "ferias";
type Tema = "dark" | "light";

const AVATAR_PADRAO = "/icon.pilot.png";
const TAMANHO_MAXIMO_FOTO = 10 * 1024 * 1024;
const ESTADOS_BRASILEIRO = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const TIPOS_CONTA_PERFIL = [
  { value: "corrente", label: "Conta corrente" },
  { value: "poupanca", label: "Poupança" },
  { value: "salario", label: "Conta salário" },
];
const TIPOS_CHAVE_PIX_PERFIL = [
  { value: "aleatoria", label: "Chave aleatória" },
  { value: "cpf", label: "CPF" },
  { value: "telefone", label: "Número celular" },
  { value: "email", label: "E-mail" },
];

type AreaCortada = { x: number; y: number; width: number; height: number };

async function criarFotoCortada(origem: string, area: AreaCortada, nomeOriginal: string) {
  const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
    const elemento = new Image();
    elemento.onload = () => resolve(elemento);
    elemento.onerror = () => reject(new Error("imagem_invalida"));
    elemento.src = origem;
  });
  const largura = Math.max(1, Math.round(area.width));
  const altura = Math.max(1, Math.round(area.height));
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const contexto = canvas.getContext("2d");
  if (!contexto) throw new Error("canvas_indisponivel");
  contexto.drawImage(imagem, area.x, area.y, area.width, area.height, 0, 0, largura, altura);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((resultado) => resultado ? resolve(resultado) : reject(new Error("canvas_vazio")), "image/jpeg", 0.92);
  });
  const nomeSemExtensao = nomeOriginal.replace(/\.[^/.]+$/, "") || "foto-perfil";
  const arquivo = new File([blob], `${nomeSemExtensao}-cortada.jpg`, { type: "image/jpeg" });
  return { arquivo, url: URL.createObjectURL(blob) };
}

const abas: Array<{ id: AbaPerfil; label: string }> = [
  { id: "dados", label: "Dados pessoais" },
  { id: "extrato", label: "Extrato bancário" },
  { id: "documentos", label: "Documentos pessoais" },
  { id: "ferias", label: "Férias" },
];

function formatarData(value: string | null) {
  if (!value) return "Não informado";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

function PastaDocumento() {
  return (
    <svg viewBox="0 0 56 46" className="h-11 w-14" aria-hidden="true">
      <path d="M3 10a5 5 0 0 1 5-5h13l5 5h22a5 5 0 0 1 5 5v25H3Z" className="fill-[#2b5fb8]" />
      <rect x="8" y="13" width="39" height="26" rx="3" className="fill-[#f5f7fb]" />
      <path d="M3 21a4 4 0 0 1 4-4h13l4 4h25a4 4 0 0 1 4 4l-3 15a4 4 0 0 1-4 3H7a4 4 0 0 1-4-4Z" className="fill-[#5b8fe0]" />
      <path d="M7 24h39" className="stroke-white/40 [stroke-linecap:round] [stroke-width:1.5]" />
    </svg>
  );
}

function textoStatus(status: string) {
  return {
    pago: "Pago",
    pendente: "Pendente",
    cancelado: "Cancelado",
    em_analise: "Em análise",
    aprovado: "Aprovado",
    reprovado: "Reprovado",
    solicitada: "Solicitada",
    aprovada: "Aprovada",
    reprovada: "Reprovada",
    cancelada: "Cancelada",
  }[status] || status;
}

export default function Perfil({ tema, onAlternarTema }: { tema: Tema; onAlternarTema: () => void }) {
  const { toast } = useToast();
  const [aba, setAba] = useState<AbaPerfil>("dados");
  const [abaExtrato, setAbaExtrato] = useState<"movimentacoes" | "holerites">("movimentacoes");
  const [dados, setDados] = useState<PerfilColaboradorResponse | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [versaoFoto, setVersaoFoto] = useState(0);
  const [fotoDialogAberto, setFotoDialogAberto] = useState(false);
  const [arquivoFoto, setArquivoFoto] = useState<File | null>(null);
  const [fotoOrigemUrl, setFotoOrigemUrl] = useState<string | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);
  const [fotoPreviewFile, setFotoPreviewFile] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaCortada, setAreaCortada] = useState<AreaCortada | null>(null);
  const [gerandoPreview, setGerandoPreview] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const fotoOrigemUrlRef = useRef<string | null>(null);
  const fotoPreviewUrlRef = useRef<string | null>(null);
  const cepControllerRef = useRef<AbortController | null>(null);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [rg, setRg] = useState("");
  const [canac, setCanac] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cep, setCep] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [nomeBanco, setNomeBanco] = useState("");
  const [tipoConta, setTipoConta] = useState("");
  const [agencia, setAgencia] = useState("");
  const [conta, setConta] = useState("");
  const [tipoChavePix, setTipoChavePix] = useState("");
  const [pix, setPix] = useState("");
  const [editandoDados, setEditandoDados] = useState(false);
  const [tipoDocumento, setTipoDocumento] = useState("RG");
  const [documentoAberto, setDocumentoAberto] = useState<ArquivoPerfil | null>(null);
  const [documentoDialogAberto, setDocumentoDialogAberto] = useState(false);
  const [enviandoDocumento, setEnviandoDocumento] = useState(false);
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [observacoesFerias, setObservacoesFerias] = useState("");
  const [solicitandoFerias, setSolicitandoFerias] = useState(false);
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacaoSenha, setConfirmacaoSenha] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const navegar = useNavigate();

  const sair = async () => {
    if (saindo || !window.confirm("Deseja realmente sair da sua conta?")) return;
    setSaindo(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSaindo(false);
      toast({ title: "Não foi possível sair", description: "Tente novamente em instantes.", variant: "destructive" });
      return;
    }
    navegar("/login", { replace: true });
  };

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const response = await buscarPerfilColaborador();
      setDados(response);
      setNome(response?.perfil?.nome_completo || "");
      setCpf(response?.perfil?.cpf || "");
      setTelefone(response?.perfil?.telefone || "");
      setRg(response?.perfil?.rg || "");
      setCanac(response?.perfil?.canac || "");
      setDataNascimento(response?.perfil?.data_nascimento?.slice(0, 10) || "");
      setEndereco(response?.perfil?.endereco || "");
      setCep(formatarCep(response?.perfil?.cep || ""));
      setCidade(response?.perfil?.cidade || "");
      setUf(response?.perfil?.uf || "");
      setNomeBanco(response?.perfil?.nome_banco || "");
      setTipoConta(response?.perfil?.tipo_conta || "");
      setAgencia(response?.perfil?.agencia_numero || "");
      setConta(response?.perfil?.conta_numero || "");
      setTipoChavePix(response?.perfil?.tipo_chave_pix || "");
      setPix(response?.perfil?.pix || "");
    } catch {
      toast({ title: "Não foi possível carregar o perfil", description: "Tente atualizar a página.", variant: "destructive" });
    } finally {
      setCarregando(false);
    }
  }, [toast]);

  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => () => {
    if (fotoOrigemUrlRef.current) URL.revokeObjectURL(fotoOrigemUrlRef.current);
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current);
    cepControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    let ativo = true;
    let url: string | null = null;
    if (dados?.perfil.foto_url || dados?.perfil.url_avatar) {
      void carregarArquivoColaborador(`/api/colaborador/foto?v=${versaoFoto}`).then((blob) => {
        if (!ativo) return;
        url = URL.createObjectURL(blob);
        setFoto(url);
      }).catch(() => setFoto(null));
    } else {
      setFoto(null);
    }
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [dados?.perfil.foto_url, dados?.perfil.url_avatar, versaoFoto]);

  const salvarDados = async () => {
    if (!nome.trim()) return;
    setSalvando(true);
    try {
      const response = await atualizarPerfilColaborador({
        nome_completo: nome.trim(),
        cpf: cpf.trim() || null,
        telefone: telefone.trim() || null,
        rg: rg.trim() || null,
        canac: canac.trim() || null,
        data_nascimento: dataNascimento || null,
        endereco: endereco.trim() || null,
        cep: cep.trim() || null,
        cidade: cidade.trim() || null,
        uf: uf.trim() || null,
        nome_banco: nomeBanco.trim() || null,
        tipo_conta: tipoConta.trim() || null,
        agencia_numero: agencia.trim() || null,
        conta_numero: conta.trim() || null,
        tipo_chave_pix: tipoChavePix.trim() || null,
        pix: pix.trim() || null,
      });
      setDados((current) => current ? { ...current, perfil: response.perfil } : current);
      setEditandoDados(false);
      toast({ title: "Perfil atualizado", description: "Seus dados foram salvos." });
    } catch {
      toast({ title: "Falha ao salvar", description: "Não foi possível atualizar seus dados.", variant: "destructive" });
    } finally {
      setSalvando(false);
    }
  };

  const aoMudarCep = async (valor: string) => {
    const formatado = formatarCep(valor);
    setCep(formatado);
    cepControllerRef.current?.abort();
    if (formatado.replace(/\D/g, "").length !== 8) {
      setBuscandoCep(false);
      return;
    }
    const controller = new AbortController();
    cepControllerRef.current = controller;
    setBuscandoCep(true);
    try {
      const resultado = await consultarCep(formatado, controller.signal);
      if (!resultado || controller.signal.aborted) return;
      setCep(resultado.cep);
      setEndereco([resultado.logradouro, resultado.bairro].filter(Boolean).join(", ").toLocaleUpperCase("pt-BR"));
      setCidade(resultado.cidade.toLocaleUpperCase("pt-BR"));
      setUf(resultado.uf.toUpperCase());
    } finally {
      if (cepControllerRef.current === controller) setBuscandoCep(false);
    }
  };

  const cancelarEdicaoDados = () => {
    cepControllerRef.current?.abort();
    cepControllerRef.current = null;
    setBuscandoCep(false);
    if (!dados) return;
    setNome(dados.perfil.nome_completo || "");
    setCpf(dados.perfil.cpf || "");
    setTelefone(dados.perfil.telefone || "");
    setRg(dados.perfil.rg || "");
    setCanac(dados.perfil.canac || "");
    setDataNascimento(dados.perfil.data_nascimento?.slice(0, 10) || "");
    setEndereco(dados.perfil.endereco || "");
    setCep(formatarCep(dados.perfil.cep || ""));
    setCidade(dados.perfil.cidade || "");
    setUf(dados.perfil.uf || "");
    setNomeBanco(dados.perfil.nome_banco || "");
    setTipoConta(dados.perfil.tipo_conta || "");
    setAgencia(dados.perfil.agencia_numero || "");
    setConta(dados.perfil.conta_numero || "");
    setTipoChavePix(dados.perfil.tipo_chave_pix || "");
    setPix(dados.perfil.pix || "");
    setEditandoDados(false);
  };

  useEffect(() => {
    if (!fotoOrigemUrl || !areaCortada || !arquivoFoto) return;
    let ativo = true;
    setGerandoPreview(true);
    setFotoPreviewFile(null);
    if (fotoPreviewUrlRef.current) {
      URL.revokeObjectURL(fotoPreviewUrlRef.current);
      fotoPreviewUrlRef.current = null;
      setFotoPreviewUrl(null);
    }
    void criarFotoCortada(fotoOrigemUrl, areaCortada, arquivoFoto.name).then(({ arquivo, url }) => {
      if (!ativo) {
        URL.revokeObjectURL(url);
        return;
      }
      fotoPreviewUrlRef.current = url;
      setFotoPreviewUrl(url);
      setFotoPreviewFile(arquivo);
    }).catch(() => {
      if (ativo) toast({ title: "Falha ao preparar foto", description: "Não foi possível recortar esta imagem. Escolha outra e tente novamente.", variant: "destructive" });
    }).finally(() => {
      if (ativo) setGerandoPreview(false);
    });
    return () => { ativo = false; };
  }, [areaCortada, arquivoFoto, fotoOrigemUrl, toast]);

  const limparTrocaFoto = () => {
    if (fotoOrigemUrlRef.current) {
      URL.revokeObjectURL(fotoOrigemUrlRef.current);
      fotoOrigemUrlRef.current = null;
    }
    if (fotoPreviewUrlRef.current) {
      URL.revokeObjectURL(fotoPreviewUrlRef.current);
      fotoPreviewUrlRef.current = null;
    }
    setFotoDialogAberto(false);
    setArquivoFoto(null);
    setFotoOrigemUrl(null);
    setFotoPreviewUrl(null);
    setFotoPreviewFile(null);
    setAreaCortada(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setGerandoPreview(false);
  };

  const trocarFoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!arquivo || enviandoFoto) return;
    if (!arquivo.type.startsWith("image/") || arquivo.size > TAMANHO_MAXIMO_FOTO) {
      toast({ title: "Falha ao enviar foto", description: "Escolha uma imagem de até 10 MB e tente novamente.", variant: "destructive" });
      return;
    }
    if (fotoOrigemUrlRef.current) URL.revokeObjectURL(fotoOrigemUrlRef.current);
    if (fotoPreviewUrlRef.current) {
      URL.revokeObjectURL(fotoPreviewUrlRef.current);
      fotoPreviewUrlRef.current = null;
    }
    const origemUrl = URL.createObjectURL(arquivo);
    fotoOrigemUrlRef.current = origemUrl;
    setArquivoFoto(arquivo);
    setFotoOrigemUrl(origemUrl);
    setFotoPreviewFile(null);
    setFotoPreviewUrl(null);
    setAreaCortada(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setFotoDialogAberto(true);
  };

  const salvarFoto = async () => {
    if (!fotoPreviewFile || enviandoFoto || gerandoPreview) return;
    setEnviandoFoto(true);
    try {
      await enviarFotoColaborador(fotoPreviewFile);
      limparTrocaFoto();
      setVersaoFoto((versao) => versao + 1);
      await carregar();
      toast({ title: "Foto atualizada", description: "Sua foto foi alterada com sucesso." });
    } catch {
      toast({ title: "Falha ao enviar foto", description: "Escolha uma imagem de até 10 MB e tente novamente.", variant: "destructive" });
    } finally {
      setEnviandoFoto(false);
    }
  };

  const abrirDocumentoPessoal = (documento: DocumentoPessoal) => {
    setDocumentoAberto({ url: documento.arquivo_url, nome: documento.nome_arquivo, pessoal: true });
  };

  const removerDocumentoPessoal = async (documento: DocumentoPessoal) => {
    try {
      await excluirDocumentoPessoal(documento.id);
      setDados(current => current ? { ...current, documentos: (current.documentos ?? []).filter(item => item.id !== documento.id) } : current);
      toast({ title: "Documento excluído" });
    } catch (error) {
      toast({ title: "Não foi possível excluir o documento", description: userFacingMessage(error, "Tente novamente."), variant: "destructive" });
      throw error;
    }
  };

  const anexarDocumento = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = event.target.files?.[0];
    if (!arquivo) return;
    setEnviandoDocumento(true);
    try {
      await enviarDocumentoPessoal(tipoDocumento, arquivo);
      await carregar();
      setDocumentoDialogAberto(false);
      toast({ title: "Documento enviado", description: "O documento está em análise." });
    } catch {
      toast({ title: "Falha ao enviar documento", description: "Aceitamos PDF, JPG, PNG ou WEBP até 10 MB.", variant: "destructive" });
    } finally {
      setEnviandoDocumento(false);
      event.target.value = "";
    }
  };

  const alterarSenha = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (novaSenha.length < 6 || novaSenha !== confirmacaoSenha) {
      toast({ title: "Senha inválida", description: "Use pelo menos 6 caracteres e confirme a senha.", variant: "destructive" });
      return;
    }
    setSalvandoSenha(true);
    try {
      await atualizarSenhaColaborador(novaSenha);
      setNovaSenha("");
      setConfirmacaoSenha("");
      toast({ title: "Senha atualizada", description: "Sua senha foi alterada com sucesso." });
    } catch {
      toast({ title: "Falha ao alterar senha", description: "Não foi possível atualizar sua senha.", variant: "destructive" });
    } finally {
      setSalvandoSenha(false);
    }
  };

  const pedirFerias = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSolicitandoFerias(true);
    try {
      await solicitarFerias(dataInicio, dataFim, observacoesFerias);
      setDataInicio("");
      setDataFim("");
      setObservacoesFerias("");
      await carregar();
      toast({ title: "Solicitação enviada", description: "Aguarde a análise do departamento responsável." });
    } catch (error) {
      const message = errorCode(error) === "saldo_de_ferias_insuficiente"
        ? "O período solicitado ultrapassa seu saldo disponível."
        : userFacingMessage(error, "Confira as datas e tente novamente.");
      toast({ title: "Não foi possível solicitar férias", description: message, variant: "destructive" });
    } finally {
      setSolicitandoFerias(false);
    }
  };

  if (carregando) return <div className="flex min-h-[420px] items-center justify-center text-sm text-muted-foreground">Carregando perfil...</div>;
  if (!dados) return <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Perfil indisponível.</div>;

  const { perfil } = dados;
  const documentos = dados.documentos ?? [];
  const ferias = dados.ferias ?? [];
  const funcoes = dados.funcoes ?? [];
  const resumo_ferias = dados.resumo_ferias ?? { dias_direito: 30, dias_utilizados: 0, dias_disponiveis: 30 };
  const iniciais = (perfil.nome_completo || "CO").split(" ").filter(Boolean).slice(0, 2).map((item) => item[0]).join("").toUpperCase() || "CO";
  const rotuloPerfil = [perfil.tipo_user, ...funcoes.map((f) => f.funcao)].filter(Boolean).join(" · ") || "Colaborador";

  return (
    <div className="route-enter mx-auto w-full min-w-0 max-w-[1480px] space-y-4 pb-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-primary">Conta / Meu perfil</p>
          <h1 className="text-2xl font-extrabold tracking-[-.04em] md:text-[30px]">Meu perfil</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">Gerencie seus dados, documentos, pagamentos e férias.</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex items-center gap-2 overflow-hidden rounded-[10px] border border-border bg-card/70 p-1">
            <span className="px-2 text-[11px] font-bold text-muted-foreground">Aparência</span>
            <button type="button" onClick={tema === "dark" ? undefined : onAlternarTema} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-bold ${tema === "dark" ? "bg-[#183C5F] text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}><Moon size={13} /> Escuro</button>
            <button type="button" onClick={tema === "light" ? undefined : onAlternarTema} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-bold ${tema === "light" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}><Sun size={13} /> Claro</button>
          </div>
          <Button type="button" variant="outline" onClick={() => void sair()} disabled={saindo} className="gap-2 border-[#e77b80]/40 text-[#d96b72] hover:bg-[#e77b80]/10 hover:text-[#c9545d]">
            <LogOut size={14} /> {saindo ? "Saindo..." : "Sair"}
          </Button>
        </div>
      </div>

      <section className={`${cartaoDashboard} flex flex-col gap-4 p-5 sm:flex-row sm:items-center`}>
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[9826px] bg-primary/15 text-xl font-extrabold text-primary">
          <img src={foto || AVATAR_PADRAO} alt={`Foto de ${perfil.nome_completo}`} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.src = AVATAR_PADRAO; }} />
          <label htmlFor="foto-colaborador" className={`absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center overflow-hidden rounded-[9979px] border-2 border-card bg-primary text-primary-foreground ${enviandoFoto ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`} title={enviandoFoto ? "Enviando foto" : "Trocar foto"}><Pencil size={12} /><input id="foto-colaborador" type="file" accept="image/*" className="hidden" onChange={trocarFoto} disabled={enviandoFoto} /></label>
        </div>
        <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold">{perfil.nome_completo}</h2><p className="mt-1 text-xs text-muted-foreground">{rotuloPerfil} · {perfil.departamento || "Share Brasil"}</p><p className="mt-1 text-xs text-muted-foreground">{perfil.email}</p></div>
        <div className="grid gap-2 text-center sm:min-w-[230px]"><div className="rounded-lg border border-border/70 bg-secondary/25 p-2.5"><p className="text-[11px] text-muted-foreground">Férias disponíveis</p><p className="mt-1 font-mono text-lg font-bold text-primary">{resumo_ferias.dias_disponiveis} dias</p></div></div>
      </section>

      <Dialog open={fotoDialogAberto} onOpenChange={(aberto) => { if (!aberto && !enviandoFoto) limparTrocaFoto(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ajustar foto do perfil</DialogTitle>
            <DialogDescription>Arraste a imagem para centralizar o rosto e use o zoom para ajustar o enquadramento.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_150px]">
            <div className="space-y-3">
              <div className="relative h-[min(70vw,360px)] min-h-[240px] overflow-hidden rounded-lg bg-slate-950">
                {fotoOrigemUrl && <Cropper image={fotoOrigemUrl} crop={crop} zoom={zoom} aspect={1} cropShape="rect" showGrid onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setAreaCortada(pixels)} />}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold"><Label htmlFor="zoom-foto">Zoom</Label><span className="font-mono text-muted-foreground">{zoom.toFixed(1)}x</span></div>
                <div className="flex items-center gap-3"><span className="text-[11px] text-muted-foreground">1x</span><Slider id="zoom-foto" min={1} max={3} step={0.1} value={[zoom]} onValueChange={(valor) => setZoom(valor[0] ?? 1)} aria-label="Zoom da foto" disabled={enviandoFoto} /><span className="text-[11px] text-muted-foreground">3x</span></div>
              </div>
            </div>
            <div className="space-y-2"><p className="text-xs font-semibold">Prévia final</p><div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/30">{fotoPreviewUrl ? <img src={fotoPreviewUrl} alt="Prévia da foto recortada" className="h-full w-full object-cover" /> : <span className="px-4 text-center text-[11px] text-muted-foreground">{gerandoPreview ? "Gerando prévia..." : "A prévia aparecerá aqui"}</span>}</div></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={limparTrocaFoto} disabled={enviandoFoto}>Cancelar</Button>
            <Button type="button" onClick={() => void salvarFoto()} disabled={!fotoPreviewFile || gerandoPreview || enviandoFoto}>{enviandoFoto ? "Salvando..." : "Salvar foto"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <nav className="flex gap-1 overflow-x-auto rounded-[10px] border border-border bg-card/60 p-1">
        {abas.map((item) => <button key={item.id} type="button" onClick={() => setAba(item.id)} className={`overflow-hidden whitespace-nowrap rounded-[9px] px-3.5 py-2.5 text-[11px] font-bold transition-colors ${aba === item.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>{item.label}</button>)}
      </nav>

      {aba === "dados" && <section className={cartaoDashboard}>
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5"><UserRound size={16} className="text-primary" /><div><h2 className="text-sm font-bold tracking-tight">Dados pessoais</h2><p className="mt-0.5 text-xs text-muted-foreground">Informações cadastrais do colaborador.</p></div></div>
          {!editandoDados && <Button type="button" size="sm" variant="outline" onClick={() => setEditandoDados(true)}><Pencil size={15} />Editar dados</Button>}
        </div>
        <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="perfil-nome">Nome completo</Label><Input id="perfil-nome" value={nome} onChange={(event) => setNome(event.target.value)} disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-email">E-mail corporativo</Label><Input id="perfil-email" value={perfil.email} disabled /></div>
          <div className="space-y-2"><Label htmlFor="perfil-cpf">CPF</Label><Input id="perfil-cpf" value={cpf} onChange={(event) => setCpf(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-telefone">Telefone</Label><Input id="perfil-telefone" value={telefone} onChange={(event) => setTelefone(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label>Data de admissão</Label><Input value={formatarData(perfil.data_admissao)} disabled /></div>
          <div className="space-y-2"><Label htmlFor="perfil-nascimento">Data de nascimento</Label><Input id="perfil-nascimento" type="date" value={dataNascimento} onChange={(event) => setDataNascimento(event.target.value)} disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-rg">RG</Label><Input id="perfil-rg" value={rg} onChange={(event) => setRg(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-canac">CANAC</Label><Input id="perfil-canac" value={canac} onChange={(event) => setCanac(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-cep">CEP</Label><div className="relative"><Input id="perfil-cep" inputMode="numeric" autoComplete="postal-code" maxLength={9} value={cep} onChange={(event) => void aoMudarCep(event.target.value)} placeholder="00000-000" disabled={!editandoDados} className="pr-9 font-mono" />{buscandoCep && <Loader2 size={15} aria-label="Buscando CEP" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}</div></div>
          <div className="space-y-2 md:col-span-2"><Label htmlFor="perfil-endereco">Endereço</Label><Input id="perfil-endereco" value={endereco} onChange={(event) => setEndereco(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-cidade">Cidade</Label><Input id="perfil-cidade" value={cidade} onChange={(event) => setCidade(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-uf">UF</Label><Select value={uf} onValueChange={setUf} disabled={!editandoDados}><SelectTrigger id="perfil-uf" className="h-10"><SelectValue placeholder="Selecione o estado" /></SelectTrigger><SelectContent>{ESTADOS_BRASILEIRO.map((estado) => <SelectItem key={estado} value={estado}>{estado}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="perfil-banco">Banco</Label><Input id="perfil-banco" value={nomeBanco} onChange={(event) => setNomeBanco(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-tipo-conta">Tipo de conta</Label><Select value={tipoConta} onValueChange={setTipoConta} disabled={!editandoDados}><SelectTrigger id="perfil-tipo-conta" className="h-10"><SelectValue placeholder="Selecione o tipo" /></SelectTrigger><SelectContent>{TIPOS_CONTA_PERFIL.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="perfil-agencia">Agência</Label><Input id="perfil-agencia" value={agencia} onChange={(event) => setAgencia(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-conta">Conta</Label><Input id="perfil-conta" value={conta} onChange={(event) => setConta(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
          <div className="space-y-2"><Label htmlFor="perfil-tipo-pix">Tipo da chave Pix</Label><Select value={tipoChavePix} onValueChange={setTipoChavePix} disabled={!editandoDados}><SelectTrigger id="perfil-tipo-pix" className="h-10"><SelectValue placeholder="Selecione o tipo" /></SelectTrigger><SelectContent>{TIPOS_CHAVE_PIX_PERFIL.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="perfil-pix">Chave Pix</Label><Input id="perfil-pix" value={pix} onChange={(event) => setPix(event.target.value)} placeholder="Não informado" disabled={!editandoDados} /></div>
        </div>
        {editandoDados && <div className="flex justify-end gap-2 px-4 pb-4 sm:px-5"><Button type="button" variant="outline" onClick={cancelarEdicaoDados}>Cancelar</Button><Button type="button" onClick={() => void salvarDados()} disabled={salvando || buscandoCep || !nome.trim()}>{salvando ? "Salvando..." : buscandoCep ? "Buscando CEP..." : "Salvar alterações"}</Button></div>}
        <form className="mt-6 border-t border-border/70 pt-5" onSubmit={alterarSenha}>
          <div className="mb-4 flex items-center gap-2 px-[23px]"><KeyRound size={15} className="text-primary" /><div><h3 className="text-xs font-bold">Trocar senha</h3><p className="text-[11px] text-muted-foreground">Use pelo menos 6 caracteres.</p></div></div>
          <div className="grid gap-4 px-3.5 md:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="nova-senha">Nova senha</Label><PasswordReveal id="nova-senha" value={novaSenha} onValueChange={setNovaSenha} autoComplete="new-password" minLength={6} required labels={{ password: "Nova senha", show: "Mostrar nova senha", hide: "Ocultar nova senha" }} inputClassName="h-10 rounded-lg" /></div>
            <div className="space-y-2"><Label htmlFor="confirmacao-senha">Confirmar nova senha</Label><PasswordReveal id="confirmacao-senha" value={confirmacaoSenha} onValueChange={setConfirmacaoSenha} autoComplete="new-password" minLength={6} required labels={{ password: "Confirmar nova senha", show: "Mostrar confirmação da senha", hide: "Ocultar confirmação da senha" }} inputClassName="h-10 rounded-lg" /></div>
          </div>
          <div className="mt-4 flex justify-end px-[27px] py-3"><Button type="submit" disabled={salvandoSenha}>{salvandoSenha ? "Atualizando..." : "Atualizar senha"}</Button></div>
        </form>
      </section>}

      {aba === "extrato" && <section className={cartaoDashboard}>
        <div className="border-b border-border px-4 py-3 sm:px-5 sm:py-3.5"><h2 className="text-sm font-bold tracking-tight">Extrato bancário</h2><p className="mt-0.5 text-xs text-muted-foreground">Consulte suas movimentações e holerites.</p></div>
        <nav aria-label="Seções do extrato bancário" className="flex gap-1 border-b border-border px-4 pt-3">
          <button type="button" onClick={() => setAbaExtrato("movimentacoes")} aria-pressed={abaExtrato === "movimentacoes"} className={`rounded-t-md px-3 py-2 text-[11px] font-bold ${abaExtrato === "movimentacoes" ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"}`}>Movimentações</button>
          <button type="button" onClick={() => setAbaExtrato("holerites")} aria-pressed={abaExtrato === "holerites"} className={`rounded-t-md px-3 py-2 text-[11px] font-bold ${abaExtrato === "holerites" ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"}`}>Holerites</button>
        </nav>
        {abaExtrato === "holerites" ? <HoleritesPerfil /> : dados && <ExtratoBancarioColaborador colaboradorId={dados.perfil.id} />}
      </section>}

      {aba === "documentos" && <section className={cartaoDashboard}>
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <div><h2 className="text-sm font-bold tracking-tight">Meus documentos</h2><p className="mt-0.5 text-xs text-muted-foreground">Acompanhe os arquivos enviados.</p></div>
          <Button type="button" size="sm" onClick={() => setDocumentoDialogAberto(true)}><Upload size={15} />Adicionar novo documento</Button>
        </div>
        {documentos.length === 0 ? <div className="p-8 text-center text-xs text-muted-foreground">Nenhum documento enviado.</div> : <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 xl:grid-cols-4">{documentos.map((documento) => <div key={documento.id} className="flex min-w-0 flex-col items-center rounded-lg p-3 text-center"><button type="button" onClick={() => void abrirDocumentoPessoal(documento)} className="flex min-w-0 w-full flex-col items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`Abrir ${documento.nome_arquivo}`}><PastaDocumento /><span className="mt-2 line-clamp-2 w-full break-words text-xs font-medium" title={documento.nome_arquivo}>{documento.nome_arquivo}</span></button><DeleteButton className="mt-2" labels={{ delete: "Excluir documento", confirm: "Confirmar exclusão", cancel: "Cancelar", deleting: "Excluindo", deleted: "Excluído" }} onDelete={() => removerDocumentoPessoal(documento)} /></div>)}</div>}
      </section>}

      <Dialog open={documentoDialogAberto} onOpenChange={(aberto) => { if (!enviandoDocumento) setDocumentoDialogAberto(aberto); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Adicionar novo documento</DialogTitle><DialogDescription>Envie PDF, JPG, PNG ou WEBP de até 10 MB.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label htmlFor="tipo-documento">Tipo do documento</Label><Select value={tipoDocumento} onValueChange={setTipoDocumento}><SelectTrigger id="tipo-documento" className="h-10"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="RG">RG</SelectItem><SelectItem value="CPF">CPF</SelectItem><SelectItem value="CNH">CNH</SelectItem><SelectItem value="Comprovante de residência">Comprovante de residência</SelectItem><SelectItem value="Certidão">Certidão</SelectItem><SelectItem value="Outro">Outro</SelectItem></SelectContent></Select></div>
            <label htmlFor="arquivo-documento" className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-8 text-center hover:bg-primary/10"><FileText size={23} className="mb-2 text-primary" /><span className="text-xs font-bold">{enviandoDocumento ? "Enviando..." : "Clique para selecionar o arquivo"}</span><span className="mt-1 text-[11px] text-muted-foreground">O documento será enviado para análise</span><input id="arquivo-documento" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={anexarDocumento} disabled={enviandoDocumento} /></label>
          </div>
        </DialogContent>
      </Dialog>

      <VisualizadorArquivoPerfil arquivo={documentoAberto} onClose={() => setDocumentoAberto(null)} />

      {aba === "ferias" && <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]"><section className={cartaoDashboard}><div className="border-b border-border px-4 py-3 sm:px-5 sm:py-3.5"><h2 className="text-sm font-bold tracking-tight">Solicitar férias</h2><p className="mt-0.5 text-xs text-muted-foreground">Saldo disponível: <strong className="text-primary">{resumo_ferias.dias_disponiveis} dias</strong> de {resumo_ferias.dias_direito} dias.</p></div><form className="space-y-4 p-4 sm:p-5" onSubmit={pedirFerias}><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="ferias-inicio">Data de início</Label><Input id="ferias-inicio" type="date" value={dataInicio} onChange={(event) => setDataInicio(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="ferias-fim">Data de término</Label><Input id="ferias-fim" type="date" value={dataFim} onChange={(event) => setDataFim(event.target.value)} required /></div></div><div className="space-y-2"><Label htmlFor="ferias-observacoes">Observações</Label><Textarea id="ferias-observacoes" value={observacoesFerias} onChange={(event) => setObservacoesFerias(event.target.value)} placeholder="Observações opcionais" /></div><Button type="submit" disabled={solicitandoFerias}>{solicitandoFerias ? "Enviando..." : "Solicitar período"}</Button></form></section><section className={cartaoDashboard}><div className="border-b border-border px-4 py-3 sm:px-5 sm:py-3.5"><h2 className="text-sm font-bold tracking-tight">Minhas solicitações</h2><p className="mt-0.5 text-xs text-muted-foreground">Veja o status e os dias de cada pedido.</p></div>{ferias.length === 0 ? <div className="p-8 text-center text-xs text-muted-foreground">Nenhuma solicitação de férias.</div> : <div className="divide-y divide-border/70">{ferias.map((feria) => <div key={feria.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold">{formatarData(feria.data_inicio)} até {formatarData(feria.data_fim)}</p><p className="mt-1 text-[11px] text-muted-foreground">{feria.quantidade_dias} dias solicitados</p></div><span className="text-[11px] font-bold uppercase text-primary">{textoStatus(feria.status)}</span></div>{feria.motivo_reprovacao && <p className="mt-2 rounded-md bg-destructive/10 p-2 text-[11px] text-destructive">Motivo: {feria.motivo_reprovacao}</p>}</div>)}</div>}</section></div>}
    </div>
  );
}
