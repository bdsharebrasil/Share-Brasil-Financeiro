import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, Gauge, ImageOff, Plane, Plus, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SlidingTabs, SlidingTabsList, SlidingTabsTab, SlidingTabsPanels, SlidingTabsPanel } from "@/components/ui/animated-sliding-tabs/src/components/sliding-tabs/Component";
import { atualizarAeronaveShare, buscarAerodromosCadastro, buscarAeronavesShare, buscarCategoriasPerformanceAeronave, buscarAeronaveShare, criarAeronaveShare, enviarImagemAeronave, type AeronavePayload, type AeronaveShare, type VencimentoAeronave } from "@/lib/colaborador-api";
import { userFacingMessage } from "@/lib/errors";
import { EstadoVazio } from "@/components/dashboard/ComponentesDashboard";
import { VencimentosAeronave } from "@/components/aeronaves/VencimentosAeronave";
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";

type Campo = { chave: string; rotulo: string; exemplo?: string; numero?: boolean; decimal?: boolean; obrigatorio?: boolean };
type Dados = Record<string, string>;
type Aba = "cadastro" | "performance" | "vencimentos";

const identificacao: Campo[] = [
  { chave: "matricula_registro", rotulo: "Matrícula", exemplo: "PR-XXX", obrigatorio: true },
  { chave: "fabricante", rotulo: "Fabricante", exemplo: "Cirrus", obrigatorio: true },
  { chave: "modelo", rotulo: "Modelo", exemplo: "SR20", obrigatorio: true },
  { chave: "numero_serie", rotulo: "Número de série", obrigatorio: true },
  { chave: "nome_proprietario", rotulo: "Proprietário", obrigatorio: true },
  { chave: "numero_motores", rotulo: "Número de motores", numero: true },
  { chave: "ano", rotulo: "Ano de fabricação", exemplo: "AAAA" },
  { chave: "base", rotulo: "Base", exemplo: "SBSP" },
  { chave: "preco_hora", rotulo: "Preço por hora (R$)" },
];
const desempenho: Campo[] = [
  { chave: "performance_categoria", rotulo: "Categoria de performance" },
  { chave: "performance_teto_servico_ft", rotulo: "Teto de serviço (ft)", numero: true },
  { chave: "performance_nivel_cruzeiro_min_ft", rotulo: "Cruzeiro mínimo (ft)", numero: true },
  { chave: "performance_nivel_cruzeiro_max_ft", rotulo: "Cruzeiro máximo (ft)", numero: true },
  { chave: "performance_velocidade_cruzeiro_kt", rotulo: "Velocidade de performance (kt)", numero: true },
  { chave: "velocidade_cruzeiro", rotulo: "Velocidade de cruzeiro cadastrada (kt)", numero: true },
  { chave: "consumo_combustivel", rotulo: "Consumo de combustível (L/h)", numero: true, decimal: true },
  { chave: "performance_taxa_subida_fpm", rotulo: "Taxa de subida (ft/min)", numero: true },
  { chave: "performance_taxa_descida_fpm", rotulo: "Taxa de descida (ft/min)", numero: true },
];
const equipamentos: Campo[] = [
  { chave: "operador", rotulo: "Operador (ICAO Item 18 · OPR/)", exemplo: "SHARE BRASIL AVIAÇÃO" },
  { chave: "designador_icao", rotulo: "Designador ICAO", exemplo: "SR20" },
  { chave: "equipamentos_icao", rotulo: "Comunicação e navegação (10a)", exemplo: "SDFGR" },
  { chave: "vigilancia_icao", rotulo: "Vigilância (10b)", exemplo: "LB1" },
  { chave: "pbn_icao", rotulo: "Designadores PBN (18)", exemplo: "B2C2" },
];
const suplementares: Campo[] = [
  { chave: "autonomia_padrao_minutos", rotulo: "Autonomia padrão (min)", exemplo: "250", numero: true },
  { chave: "cor_marcas", rotulo: "Cor e marcas da aeronave" },
  { chave: "radio_emergencia_icao", rotulo: "Rádio de emergência (R)", exemplo: "UHF VHF ELT" },
  { chave: "equipamento_sobrevivencia_icao", rotulo: "Equipamento de sobrevivência (S)", exemplo: "P D M J" },
  { chave: "coletes_salva_vidas_icao", rotulo: "Coletes salva-vidas (J)", exemplo: "L F U V" },
  { chave: "botes_icao", rotulo: "Botes (D)", exemplo: "Quantidade, capacidade, cobertura e cor" },
];
const campos = [...identificacao, ...desempenho, ...equipamentos, ...suplementares];
const selectClass = "campo";
function rotuloCategoriaPerformance(valor: string) {
  const termos: Record<string, string> = {
    JET: "Jato", TURBOJET: "Turbojato", TURBOFAN: "Turbofan", TURBOPROP: "Turboélice",
    PISTON: "A pistão", SINGLE: "Monomotor", MULTI: "Multimotor", TWIN: "Bimotor",
    LIGHT: "Leve", VERY: "Muito", MEDIUM: "Médio", MID: "Médio", MIDSIZE: "Médio",
    HEAVY: "Pesado", LARGE: "Grande", SMALL: "Pequeno", HELICOPTER: "Helicóptero",
    SUPER: "Super", LONG: "Longo", RANGE: "Alcance", AIRLINER: "Avião comercial",
    REGIONAL: "Regional", BUSINESS: "Executivo", OTHER: "Outra",
    SE: "Monomotor", ME: "Multimotor", SEP: "Monomotor a pistão", MEP: "Multimotor a pistão",
  };
  return valor.replace(/[_-]+/g, " ").split(/\s+/).map((termo) => termos[termo.toUpperCase()] ?? termo).join(" ");
}
const cadastroVazio: Dados = { status: "ativa", tipo_aeronave: "", aprovado_rvsm: "false", esteira_turbulencia: "" };

function dadosIniciais(aeronave?: AeronaveShare): Dados {
  if (!aeronave) return { ...cadastroVazio };
  const dados = Object.fromEntries([...campos.map(c => c.chave), "status", "tipo_aeronave", "esteira_turbulencia", "url_imagem"].map(chave =>
    [chave, String(aeronave[chave as keyof AeronaveShare] ?? cadastroVazio[chave] ?? "")]));
  dados.aprovado_rvsm = aeronave.performance_aprovado_rvsm ? "true" : "false";
  for (const campo of campos) {
    if (!campo.numero) dados[campo.chave] = dados[campo.chave].toLocaleUpperCase("pt-BR");
  }
  return dados;
}

export default function AeronavesShareBrasil() {
  const [ativas, setAtivas] = useState<AeronaveShare[]>([]);
  const [inativas, setInativas] = useState<AeronaveShare[]>([]);
  const [categoriasPerformance, setCategoriasPerformance] = useState<string[]>([]);
  const [erroCategorias, setErroCategorias] = useState(false);
  const [aerodromos, setAerodromos] = useState<Array<{ id: string; nome: string; designativo_icao: string }>>([]);
  const [carregandoAerodromos, setCarregandoAerodromos] = useState(false);
  const carregarCategorias = useCallback(async () => {
    setErroCategorias(false);
    try {
      const { categorias } = await buscarCategoriasPerformanceAeronave();
      setCategoriasPerformance(categorias);
    } catch {
      setErroCategorias(true);
    }
  }, []);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [frota, setFrota] = useState("ativas");
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<Aba>("cadastro");
  const [editando, setEditando] = useState<AeronaveShare>();
  const [dados, setDados] = useState<Dados>(cadastroVazio);
  const [validacao, setValidacao] = useState<Record<string, string>>({});
  const [vencimentos, setVencimentos] = useState<VencimentoAeronave[]>([]);
  const [imagem, setImagem] = useState<File | null>(null);
  const [previewImagem, setPreviewImagem] = useState("");
  const [salvando, setSalvando] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const originais = useRef<Dados>(cadastroVazio);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const [ativas, inativas] = await Promise.all([buscarAeronavesShare("ativa"), buscarAeronavesShare("inativa")]);
      setAtivas(ativas.aeronaves);
      setInativas(inativas.aeronaves);
    } catch (error) {
      setErro(userFacingMessage(error, "Não foi possível carregar as aeronaves."));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    void carregarCategorias();
    setCarregandoAerodromos(true);
    buscarAerodromosCadastro()
      .then(({ aerodromos: itens }) => setAerodromos(itens))
      .catch(() => setAerodromos([]))
      .finally(() => setCarregandoAerodromos(false));
  }, [carregar, carregarCategorias]);
  useEffect(() => {
    if (!imagem) { setPreviewImagem(""); return; }
    const url = URL.createObjectURL(imagem);
    setPreviewImagem(url);
    return () => URL.revokeObjectURL(url);
  }, [imagem]);

  function iniciarFormulario(aeronave?: AeronaveShare) {
    const iniciais = dadosIniciais(aeronave);
    originais.current = iniciais;
    setEditando(aeronave);
    setDados(iniciais);
    setVencimentos(aeronave?.vencimentos ?? []);
    setImagem(null);
    setValidacao({});
    setAba("cadastro");
    setAberto(true);
  }

  async function abrirAeronave(id: string) {
    setAbrindo(id);
    try {
      iniciarFormulario((await buscarAeronaveShare(id)).aeronave);
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível abrir o cadastro da aeronave."));
    } finally {
      setAbrindo(null);
    }
  }

  const alterouVencimentos = JSON.stringify(vencimentos) !== JSON.stringify(editando?.vencimentos ?? []);
  function fecharFormulario(open: boolean) {
    if (open || salvando) return;
    const mudou = JSON.stringify(dados) !== JSON.stringify(originais.current) || Boolean(imagem) || alterouVencimentos;
    if (mudou && !window.confirm("Descartar as alterações não salvas?")) return;
    setAberto(false);
  }

  function atualizar(chave: string, valor: string) {
    const campo = campos.find((item) => item.chave === chave);
    const valorNormalizado = campo?.numero || ["status", "tipo_aeronave", "aprovado_rvsm", "url_imagem"].includes(chave)
      ? valor
      : valor.toLocaleUpperCase("pt-BR");
    setDados(atual => ({ ...atual, [chave]: valorNormalizado }));
    setValidacao(atual => ({ ...atual, [chave]: "" }));
  }

  function escolherImagem(file?: File) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      toast.error("Selecione uma imagem JPG, JPEG, PNG ou WEBP.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 25 MB.");
      return;
    }
    setImagem(file);
  }

  async function salvar(event: React.FormEvent) {
    event.preventDefault();
    if (salvando) return;
    const erros: Record<string, string> = {};
    for (const campo of campos) {
      const valor = dados[campo.chave]?.trim();
      if (campo.obrigatorio && !valor) erros[campo.chave] = "Campo obrigatório.";
      if (campo.numero && valor && (!Number.isFinite(Number(valor)) || Number(valor) < 0 || (!campo.decimal && !Number.isInteger(Number(valor))))) {
        erros[campo.chave] = "Informe um número válido.";
      }
    }
    const min = Number(dados.performance_nivel_cruzeiro_min_ft || 0);
    const max = Number(dados.performance_nivel_cruzeiro_max_ft || 0);
    const teto = Number(dados.performance_teto_servico_ft || 0);
    if ((max && min > max) || (teto && Math.max(min, max) > teto)) {
      erros.performance_nivel_cruzeiro_max_ft = "Confira o mínimo, o máximo e o teto de serviço.";
    }
    if (dados.designador_icao && !/^[a-z0-9]{2,4}$/i.test(dados.designador_icao.trim())) erros.designador_icao = "Use 2 a 4 caracteres do designador ICAO.";
    if (Number(dados.autonomia_padrao_minutos) > 5999) erros.autonomia_padrao_minutos = "Informe até 5.999 minutos.";
    if (vencimentos.some(item => !item.descricao.trim() || !item.data_vencimento)) erros.vencimentos = "Preencha o item e a data de cada vencimento.";
    if (Object.keys(erros).length) {
      setValidacao(erros);
      setAba(identificacao.some(campo => erros[campo.chave]) ? "cadastro" : Object.keys(erros).some(chave => chave !== "vencimentos") ? "performance" : "vencimentos");
      return;
    }

    setSalvando(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const [chave, valor] of Object.entries(dados)) {
        if (editando && valor === originais.current[chave]) continue;
        const campo = campos.find(item => item.chave === chave);
        payload[chave] = chave === "aprovado_rvsm" ? valor === "true" : campo?.numero ? (valor.trim() ? Number(valor) : null) : ["status", "tipo_aeronave", "url_imagem"].includes(chave) ? valor.trim() : valor.trim().toLocaleUpperCase("pt-BR");
      }
      if (imagem) payload.url_imagem = (await enviarImagemAeronave(imagem)).url;
      if (alterouVencimentos) {
        payload.vencimentos = vencimentos;
        if (editando) payload.vencimentos_revisao = editando.vencimentos_revisao;
      }
      if (editando) await atualizarAeronaveShare(editando.id, payload as AeronavePayload);
      else await criarAeronaveShare(payload as AeronavePayload);
      setAberto(false);
      setImagem(null);
      toast.success(editando ? "Alterações salvas." : "Aeronave cadastrada.");
      await carregar();
    } catch (error) {
      toast.error(userFacingMessage(error, "Não foi possível salvar a aeronave."));
    } finally {
      setSalvando(false);
    }
  }

  function campo({ chave, rotulo, exemplo, numero, decimal, obrigatorio }: Campo) {
    return (
      <div key={chave} className="min-w-0 space-y-1">
        <Label htmlFor={chave} className="text-xs">{rotulo}{obrigatorio && <span aria-hidden="true"> *</span>}</Label>
        <Input id={chave} type={numero ? "number" : "text"} min={numero ? 0 : undefined}
          step={numero ? (decimal ? "any" : 1) : undefined} value={dados[chave] ?? ""} placeholder={exemplo}
          onChange={event => atualizar(chave, event.target.value)} aria-required={obrigatorio}
          aria-invalid={Boolean(validacao[chave])} aria-describedby={validacao[chave] ? `${chave}-erro` : undefined} />
        {validacao[chave] && <p id={`${chave}-erro`} className="text-xs text-destructive">{validacao[chave]}</p>}
      </div>
    );
  }

  function lista(aeronaves: AeronaveShare[], mensagemVazia: string) {
    if (!aeronaves.length) return <EstadoVazio label={mensagemVazia} />;
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {aeronaves.map(aeronave => (
          <button key={aeronave.id} type="button" disabled={Boolean(abrindo)} onClick={() => void abrirAeronave(aeronave.id)}
            className="aero-card group min-w-0 overflow-hidden text-left [html:not(.dark)_&]:text-[rgba(41,41,42,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait">
            <div className="relative flex aspect-[2.6] items-center justify-center overflow-hidden bg-muted">
              {aeronave.url_imagem ? <img src={aeronave.url_imagem} alt="" loading="lazy" className="h-full w-full object-cover transition-transform motion-safe:group-hover:scale-[1.03]" /> : <Plane className="size-8 text-muted-foreground" />}
              {abrindo === aeronave.id && <Loader2 aria-label="Abrindo aeronave" className="absolute size-6 animate-spin text-primary" />}
            </div>
            <div className="p-3 [html:not(.dark)_&]:bg-[rgba(146,175,243,0.37)] [html:not(.dark)_&]:text-[rgba(59,59,59,1)]">
              <p className="text-sm font-semibold">{aeronave.matricula_registro}</p>
              <p className="truncate text-xs text-muted-foreground">{aeronave.fabricante} {aeronave.modelo}</p>
              <dl className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] [html:not(.dark)_&]:text-white">
                {[["Base", aeronave.base || "—"], ["Ano", aeronave.ano || "—"],
                  ["Cruzeiro", aeronave.performance_velocidade_cruzeiro_kt ? `${aeronave.performance_velocidade_cruzeiro_kt} kt` : "—"]].map(([r, v]) => (
                  <div key={r} className="rounded-md border border-border bg-muted px-1.5 py-1 shadow-[var(--app-inset)] [html:not(.dark)_&]:bg-[rgba(16,48,105,1)] [html:not(.dark)_&]:text-white">
                    <dt className="text-muted-foreground [html:not(.dark)_&]:text-[rgba(168,166,166,1)]">{r}</dt><dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </button>
        ))}
      </div>
    );
  }

  const preview = imagem ? previewImagem : dados.url_imagem;
  return (
    <div className="space-y-5">
      <header className="aero-card flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <h1 className="text-base font-semibold">Aeronaves</h1>
        <Button onClick={() => iniciarFormulario()} disabled={Boolean(abrindo)} size="sm" className="gap-2"><Plus className="size-4" /> Nova aeronave</Button>
      </header>
      {erro && <div role="alert" className="app-alert app-alert--error flex-wrap items-center justify-between">
        {erro}<Button variant="outline" size="sm" onClick={() => void carregar()}>Tentar novamente</Button>
      </div>}
      {carregando ? <Loader2 aria-label="Carregando aeronaves" className="mx-auto mt-10 size-6 animate-spin" /> : (
        <SlidingTabs value={frota} onValueChange={setFrota} className="space-y-4">
          <SlidingTabsList aria-label="Situação das aeronaves" className="w-fit max-w-full">
            <SlidingTabsTab value="ativas">Ativas ({ativas.length})</SlidingTabsTab>
            <SlidingTabsTab value="inativas">Inativas ({inativas.length})</SlidingTabsTab>
          </SlidingTabsList>
          <SlidingTabsPanels>
            <SlidingTabsPanel value="ativas">{lista(ativas, "Nenhuma aeronave ativa cadastrada.")}</SlidingTabsPanel>
            <SlidingTabsPanel value="inativas">{lista(inativas, "Nenhuma aeronave inativa cadastrada.")}</SlidingTabsPanel>
          </SlidingTabsPanels>
        </SlidingTabs>
      )}

      <Dialog open={aberto} onOpenChange={fecharFormulario}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-[847px] flex-col gap-0 overflow-hidden p-0 sm:w-full">
          <DialogHeader className="border-b border-border px-4 pb-3 pt-0 pr-11 text-left">
            <DialogTitle className="text-[13px]">{editando ? `${editando.matricula_registro} · ${editando.fabricante} ${editando.modelo}` : "Nova aeronave"}</DialogTitle>
            <DialogDescription className="text-[12px]">Os campos marcados com * são obrigatórios.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
              <SlidingTabs value={aba} onValueChange={valor => { if (valor === "cadastro" || valor === "performance" || valor === "vencimentos") setAba(valor); }} className="flex min-h-0 min-w-0 flex-1 flex-col">
                <div className="border-b border-transparent px-3 py-1 text-[12px] font-light sm:px-6">
                  <SlidingTabsList aria-label="Cadastro da aeronave" className="w-full !py-0 text-[8px] [html:not(.dark)_&_[data-active]]:overflow-hidden [html:not(.dark)_&_[data-active]]:rounded-[8px] [html:not(.dark)_&_[data-active]]:border [html:not(.dark)_&_[data-active]]:border-[rgba(8,77,143,1)]">
                    <SlidingTabsTab value="cadastro" className="min-w-0 flex-1 !text-[13px] !font-normal"><span className="flex items-center justify-center gap-1.5"><Plane className="hidden size-4 sm:block" />Cadastro</span></SlidingTabsTab>
                    <SlidingTabsTab value="performance" className="min-w-0 flex-1 !text-[13px] !font-normal"><span className="flex items-center justify-center gap-1.5"><Gauge className="hidden size-4 sm:block" />Performance</span></SlidingTabsTab>
                    <SlidingTabsTab value="vencimentos" className="min-w-0 flex-1 !text-[13px] !font-normal"><span className="flex items-center justify-center gap-1.5"><CalendarClock className="hidden size-4 sm:block" />Vencimentos</span></SlidingTabsTab>
                  </SlidingTabsList>
                </div>
                <div className="scroll-fino min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
                  <fieldset disabled={salvando} className="m-0 min-w-0 border-0 p-0">
                  <SlidingTabsPanels>
                    <SlidingTabsPanel value="cadastro">
                      <div className="space-y-3">
                        <Grupo titulo="Identificação e operação" tom="info">
                          {identificacao.map(item =>
                            item.chave === "base" ? (
                              <div key={item.chave} className="space-y-1">
                                <Label htmlFor="base" className="text-xs">Base</Label>
                                <SearchableCombobox
                                  id="base"
                                  items={aerodromos.map((aerodromo) => ({
                                    id: aerodromo.designativo_icao,
                                    label: `${aerodromo.designativo_icao} · ${aerodromo.nome}`,
                                  }))}
                                  value={dados.base || ""}
                                  onChange={(valor) => atualizar("base", valor)}
                                  placeholder={carregandoAerodromos ? "Carregando aeródromos..." : "Selecione a base"}
                                  searchPlaceholder="Buscar aeródromo por ICAO ou nome"
                                  emptyMessage="Nenhum aeródromo encontrado."
                                  clearable
                                  allowFreeText
                                  disabled={carregandoAerodromos}
                                />
                              </div>
                            ) : (
                              campo(item)
                            ),
                          )}
                          <div className="space-y-1">
                            <Label htmlFor="tipo_aeronave" className="text-xs">Tipo de aeronave</Label>
                            <select id="tipo_aeronave" value={dados.tipo_aeronave ?? ""} onChange={event => atualizar("tipo_aeronave", event.target.value)} className={selectClass}>
                              <option value="">Não informado</option><option value="PISTAO">Pistão</option><option value="TURBOELICE">Turboélice</option><option value="JATO">Jato</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="status" className="text-xs">Situação</Label>
                            <select id="status" value={dados.status || "ativa"} onChange={event => atualizar("status", event.target.value)} className={selectClass}>
                              <option value="ativa">Ativa</option><option value="inativa">Inativa</option><option value="cancelada">Cancelada</option>
                            </select>
                          </div>
                        </Grupo>
                        <Grupo titulo="Imagem da aeronave" tom="violet">
                          <div onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); escolherImagem(event.dataTransfer.files[0]); }}
                            className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border p-3">
                            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={event => escolherImagem(event.target.files?.[0])} />
                            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} className="gap-1.5"><Upload className="size-4" /> {preview ? "Substituir imagem" : "Selecionar imagem"}</Button>
                            <p className="text-center text-xs text-muted-foreground">JPG, PNG ou WEBP · até 25 MB</p>
                            {preview && <Button type="button" variant="ghost" size="sm" onClick={() => { setImagem(null); atualizar("url_imagem", ""); }} className="gap-1.5"><Trash2 className="size-4" /> Remover imagem</Button>}
                          </div>
                          <div className="flex min-h-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                            {preview ? <img src={preview} alt="Pré-visualização da aeronave" className="max-h-28 w-full object-cover" /> : <ImageOff className="size-5 text-muted-foreground" />}
                          </div>
                        </Grupo>
                      </div>
                    </SlidingTabsPanel>
                    <SlidingTabsPanel value="performance">
                      <div className="space-y-3">
                        <Grupo titulo="Desempenho de voo" tom="success">
                          <div className="space-y-1">
                            <Label htmlFor="performance_categoria" className="text-xs">Categoria de performance</Label>
                            <SearchableCombobox
                              id="performance_categoria"
                              items={[...new Set([...categoriasPerformance, dados.performance_categoria].filter(Boolean))].map((valor) => ({ id: valor, label: rotuloCategoriaPerformance(valor) }))}
                              value={dados.performance_categoria || ""}
                              onChange={(valor) => atualizar("performance_categoria", valor)}
                              placeholder="Selecione a categoria"
                              searchPlaceholder="Buscar categoria"
                              clearable
                            />
                            {erroCategorias && <button type="button" className="text-xs text-primary underline" onClick={() => void carregarCategorias()}>Recarregar categorias</button>}
                          </div>
                          {desempenho.filter(({ chave }) => chave !== "performance_categoria").map(campo)}
                          <div className="flex items-center gap-2 self-end pb-2">
                            <input id="aprovado_rvsm" type="checkbox" className="size-4 accent-primary" checked={dados.aprovado_rvsm === "true"} onChange={event => atualizar("aprovado_rvsm", String(event.target.checked))} />
                            <Label htmlFor="aprovado_rvsm">Aprovação RVSM</Label>
                          </div>
                        </Grupo>
                        <Grupo titulo="Identificação e equipamentos ICAO" tom="info">
                          {equipamentos.map(campo)}
                          <div className="space-y-1">
                            <Label htmlFor="esteira_turbulencia" className="text-xs">Categoria de esteira</Label>
                            <select id="esteira_turbulencia" value={dados.esteira_turbulencia ?? ""} onChange={event => atualizar("esteira_turbulencia", event.target.value)} className={selectClass}>
                              <option value="">Não informada</option><option value="L">L · Leve</option><option value="M">M · Média</option><option value="H">H · Pesada</option><option value="J">J · Super</option>
                            </select>
                          </div>
                        </Grupo>
                        <Grupo titulo="Informação suplementar · Item 19" tom="warning">{suplementares.map(campo)}</Grupo>
                      </div>
                    </SlidingTabsPanel>
                    <SlidingTabsPanel value="vencimentos">
                      <VencimentosAeronave aeronaveId={editando?.id} itens={vencimentos} aoAlterar={itens => { setVencimentos(itens); setValidacao(atual => ({ ...atual, vencimentos: "" })); }} erro={validacao.vencimentos} />
                    </SlidingTabsPanel>
                  </SlidingTabsPanels>
                  </fieldset>
                </div>
              </SlidingTabs>
            <DialogFooter className="flex-row flex-wrap justify-end gap-2 border-t border-border bg-background px-4 pb-0 pt-[7px] font-light sm:px-6">
              <Button type="button" variant="outline" className="px-[9px] py-[2px]" disabled={salvando} onClick={() => fecharFormulario(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando} className="gap-2 px-[9px] py-[2px]">{salvando ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                {editando ? "Salvar alterações" : "Cadastrar aeronave"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Grupo({ titulo, tom, children }: { titulo: string; tom?: "info" | "success" | "warning" | "violet"; children: React.ReactNode }) {
  return (
    <section className={`aero-grupo p-2.5 ${tom ? `aero-tom-${tom}` : ""}`}>
      <h2 className="mb-2 text-xs uppercase tracking-wide">{titulo}</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}
