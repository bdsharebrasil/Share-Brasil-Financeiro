import { useEffect, useRef, useState } from "react";
import { Building2, CalendarDays, FileText, Wallet, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import AnexosDinamicosField, { type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { DataLancamentoField } from "@/components/financeiro-share/DataLancamentoField";
import { buscarOpcoesCaixaHolding, criarMovimentoHolding, type ContaBancaria } from "@/lib/financeiro-share-api";
import { buscarOpcoesEnvioPagamento } from "@/lib/colaborador-api";
import { enviarAnexoDocumentoSaida } from "@/lib/nfSaidaApi";
import { userFacingMessage } from "@/lib/errors";
import { parseReaisToCentavos } from "@/lib/money";
import { opcoesFormaPagamento, opcoesPeriodicidade } from "@/data/opcoes";
import { sugerirPeriodicidadeCategoria } from "@/lib/categoria-periodicidade";
import type { Periodicidade } from "@/types/financeiro";

type Props = { aberto: boolean; aoFechar: () => void; aoSalvar: () => Promise<void> };
type Holding = { id: string; nome: string; conta_bancaria?: string | null };
type HoldSocio = { id: string; nome: string; holding_id?: string | null };
type HoldSocioBruto = {
  id?: string;
  socio_id?: string;
  socioId?: string;
  cotista_id?: string;
  cotistaId?: string;
  nome?: string;
  nome_completo?: string;
  nome_socio?: string;
  holding_id?: string | null;
  holdingId?: string | null;
};
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const FLUXOS = ["SAIDA", "ENTRADA", "APORTE", "ESTORNO"] as const;
type FluxoHolding = (typeof FLUXOS)[number];
const LABEL_CLASS = "text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground";
const INPUT_CLASS = "h-10 rounded-xl border-input bg-background text-xs font-semibold tracking-wide text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/20";
const SELECT_CLASS = "h-10 rounded-xl border-input bg-background text-xs font-semibold tracking-wide text-foreground focus:ring-primary/20";

function normalizarSociosHolding(
  opcoes: {
    hold_socios?: HoldSocioBruto[];
    socios?: HoldSocioBruto[];
    holdings?: Array<{ id: string; socios?: HoldSocioBruto[] }>;
  },
): HoldSocio[] {
  const sociosAninhados = (opcoes.holdings || []).flatMap((holding) =>
    (holding.socios || []).map((socio) => ({
      ...socio,
      holding_id: socio.holding_id || socio.holdingId || holding.id,
    })),
  );
  const normalizados = [
    ...(opcoes.hold_socios || []),
    ...(opcoes.socios || []),
    ...sociosAninhados,
  ].map((socio) => ({
      id:
        socio.id ||
        socio.socio_id ||
        socio.socioId ||
        socio.cotista_id ||
        socio.cotistaId ||
        "",
      nome:
        socio.nome ||
        socio.nome_completo ||
        socio.nome_socio ||
        "",
      holding_id: socio.holding_id || socio.holdingId || null,
    }))
    .filter((socio) => socio.id && socio.nome);
  return [...new Map(normalizados.map((socio) => [socio.id, socio])).values()];
}

function SecaoFormulario({ titulo, icone: Icon, children }: { titulo: string; icone: LucideIcon; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={13} />
        </span>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground">{titulo}</h3>
      </div>
      {children}
    </section>
  );
}

export function NovoMovimentoHoldingDialog({ aberto, aoFechar, aoSalvar }: Props) {
  const chaveCriacao = useRef<string | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [holdingId, setHoldingId] = useState("");
  const [socios, setSocios] = useState<HoldSocio[]>([]);
  const [socioId, setSocioId] = useState("");
  const [contaId, setContaId] = useState("");
  const [tipoCaixa, setTipoCaixa] = useState<"HOLDING" | "SOCIO" | "SHARE">("HOLDING");
  const [data, setData] = useState(hoje);
  const [vencimento, setVencimento] = useState(hoje);
  const [descricao, setDescricao] = useState("");
  const [fluxo, setFluxo] = useState<FluxoHolding>("SAIDA");
  const [valor, setValor] = useState("");
  const [periodicidade, setPeriodicidade] = useState("EVENTUAL");
  const [formaPagamento, setFormaPagamento] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [categoriaNome, setCategoriaNome] = useState("");
  const [fornecedorId, setFornecedorId] = useState("");
  const [fornecedorNome, setFornecedorNome] = useState("");
  const [categoriasCliente, setCategoriasCliente] = useState<Array<{ id: string; nome: string; subcategoria_1?: string | null; subcategoria_2?: string | null; subcategoria_3?: string | null; subcategoria_4?: string | null }>>([]);
  const [subcategoriaCampo, setSubcategoriaCampo] = useState<"subcategoria_1" | "subcategoria_2" | "subcategoria_3" | "subcategoria_4" | "">("");
  const [fornecedores, setFornecedores] = useState<Array<{ id: string; label: string }>>([]);
  const [anexos, setAnexos] = useState<AnexoLinha[]>([]);
  const [observacoes, setObservacoes] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const entradaOuAporte = fluxo === "ENTRADA" || fluxo === "APORTE";
  const categoriaSelecionada = categoriasCliente.find((categoria) => categoria.id === categoriaId);
  const camposSubcategoria = ["subcategoria_1", "subcategoria_2", "subcategoria_3", "subcategoria_4"] as const;
  const subcategorias = camposSubcategoria.flatMap((campo) => {
    const nome = categoriaSelecionada?.[campo]?.trim();
    return nome ? [{ campo, nome }] : [];
  });
  const periodicidadeExigeEscolha = sugerirPeriodicidadeCategoria(categoriaSelecionada?.nome).exigeEscolha;

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    setErro(null);
    setCarregando(true);
    void Promise.all([
      buscarOpcoesCaixaHolding(),
      buscarOpcoesEnvioPagamento(),
    ]).then(([opcoes, opcoesEnvio]) => {
      if (!ativo) return;
      setHoldings(opcoes.holdings);
      setContas(opcoes.contas_bancarias || []);
      setHoldingId(atual => opcoes.holdings.some(h => h.id === atual) ? atual : opcoes.holdings[0]?.id ?? "");
      setSocios(normalizarSociosHolding(opcoes));
      setCategoriasCliente(opcoesEnvio.categorias_cliente || []);
      setFornecedores([
        ...(opcoesEnvio.fornecedores || []),
        ...(opcoesEnvio.fornecedores_combustivel || []).map(item => ({
          id: String(item.id || ""),
          label: String(item.nome_fornecedor || item.nome || item.label || ""),
        })).filter(item => item.id && item.label),
      ]);
    }).catch(cause => {
      if (ativo) setErro(userFacingMessage(cause, "Não foi possível carregar as holdings."));
    }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [aberto]);

  async function salvar() {
    if (salvando) return;
    const valorCentavos = parseReaisToCentavos(valor);
    if (!holdingId) return setErro("Selecione a holding.");
    if (!descricao.trim()) return setErro("Informe a descrição do movimento.");
    if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) return setErro("Informe um valor maior que zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErro("Informe uma data válida.");
    if (subcategorias.length > 0 && !subcategoriaCampo) return setErro("Selecione a subcategoria da categoria do cliente.");
    if (periodicidadeExigeEscolha && !periodicidade) return setErro("Selecione a periodicidade para esta categoria.");
    if (anexos.some(anexo => anexo.file && !anexo.url)) return setErro("Aguarde o envio dos anexos.");
    setSalvando(true);
    setErro(null);
    try {
      chaveCriacao.current ??= crypto.randomUUID();
      await criarMovimentoHolding({
        idempotency_key: chaveCriacao.current,
        holding_id: holdingId,
        socio_id: socioId || undefined,
        conta_bancaria_id: contaId || undefined,
        tipo_caixa: entradaOuAporte ? "HOLDING" : tipoCaixa,
        data_emissao: data,
        data_vencimento:
          fluxo === "ENTRADA" || fluxo === "APORTE"
            ? undefined
            : vencimento || data,
        descricao: descricao.trim(),
        fluxo,
        valor_centavos: valorCentavos,
        periodicidade,
        forma_pagamento: formaPagamento || undefined,
        categoria_id: categoriaId || null,
        categoria_nome: categoriaNome.trim() || null,
        subcategoria_1: subcategoriaCampo === "subcategoria_1" ? categoriaSelecionada?.subcategoria_1 || null : null,
        subcategoria_2: subcategoriaCampo === "subcategoria_2" ? categoriaSelecionada?.subcategoria_2 || null : null,
        subcategoria_3: subcategoriaCampo === "subcategoria_3" ? categoriaSelecionada?.subcategoria_3 || null : null,
        subcategoria_4: subcategoriaCampo === "subcategoria_4" ? categoriaSelecionada?.subcategoria_4 || null : null,
        fornecedor_id: fornecedorId || undefined,
        fornecedor_nome: fornecedorNome.trim() || null,
        anexos_json: anexos
          .filter(anexo => anexo.url)
          .map(anexo => ({
            tipo: anexo.tipo,
            numero: anexo.numero.trim() || null,
            url: anexo.url,
          })),
        observacoes: observacoes.trim() || null,
      });
      toast.success("Movimento da holding criado.");
      chaveCriacao.current = null;
      await aoSalvar();
      aoFechar();
    } catch (cause) {
      setErro(userFacingMessage(cause, "Não foi possível criar o movimento da holding."));
    } finally {
      setSalvando(false);
    }
  }

  const opcoesHolding = holdings.map(holding => ({ id: holding.id, label: holding.nome }));
  const tipoCaixaEfetivo = entradaOuAporte ? "HOLDING" : tipoCaixa;
  const opcoesConta = contas
    .filter(conta => !conta.tipo_caixa || conta.tipo_caixa.toUpperCase() === tipoCaixaEfetivo)
    .map(conta => ({
      id: conta.id,
      label: [conta.banco, conta.nome, conta.numero_conta].filter(Boolean).join(" · "),
    }));
  const opcoesSocio = socios
    .filter(socio => !socio.holding_id || socio.holding_id === holdingId)
    .map(socio => ({ id: socio.id, label: socio.nome }));
  const opcoesCategoria = categoriasCliente.map(categoria => ({
    id: categoria.id,
    label: categoria.nome,
  }));
  return (
    <Dialog open={aberto} onOpenChange={valorAberto => { if (!valorAberto && !salvando) aoFechar(); }}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[992px] overflow-y-auto rounded-[24px] border-border bg-background px-0 py-0 text-foreground shadow-2xl">
        <DialogHeader className="border-b border-border/60 px-5 pb-5 pt-5 text-left sm:px-6">
          <DialogTitle className="text-xl font-bold uppercase tracking-[-0.02em]">
            Novo lançamento da Holding
          </DialogTitle>
          <DialogDescription className="text-[11px] font-medium uppercase tracking-wide">
            Registre entradas e saídas na holding selecionada.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 bg-muted/30 px-4 py-4 sm:px-6">
          <SecaoFormulario titulo="Holding e classificação" icone={Building2}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="novo-holding-fluxo" className={LABEL_CLASS}>TIPO DE MOVIMENTO *</Label>
                <Select value={fluxo} onValueChange={(value) => {
                  const fluxoValido = FLUXOS.find((opcao) => opcao === value);
                  if (fluxoValido) {
                    setFluxo(fluxoValido);
                    if (fluxoValido === "ENTRADA" || fluxoValido === "APORTE") {
                      setTipoCaixa("HOLDING");
                      setContaId("");
                    }
                  }
                }} disabled={salvando}>
                  <SelectTrigger id="novo-holding-fluxo" className={SELECT_CLASS}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FLUXOS.map(tipo => (
                      <SelectItem key={tipo} value={tipo}>
                        {tipo === "SAIDA" ? "Saída" : tipo === "ENTRADA" ? "Entrada" : tipo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="novo-holding-id" className={LABEL_CLASS}>HOLDING *</Label>
                  <SearchableCombobox
                    id="novo-holding-id"
                    items={opcoesHolding}
                    value={holdingId}
                    onChange={setHoldingId}
                    placeholder={carregando ? "Carregando holdings..." : "Selecione a holding"}
                    searchPlaceholder="Buscar holding..."
                    emptyMessage="Nenhuma holding encontrada."
                    disabled={carregando || salvando}
                    className={`${SELECT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="novo-holding-socio" className={LABEL_CLASS}>SÓCIO DA HOLDING</Label>
                  <SearchableCombobox
                    id="novo-holding-socio"
                    items={opcoesSocio}
                    value={socioId}
                    onChange={setSocioId}
                    placeholder={holdingId ? "Selecione o sócio" : "Selecione a holding primeiro"}
                    searchPlaceholder="Buscar sócio..."
                    emptyMessage="Nenhum sócio encontrado para esta holding."
                    disabled={carregando || salvando || !holdingId}
                    clearable
                    className={`${SELECT_CLASS} w-full`}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                {!entradaOuAporte && (
                  <div className="space-y-1.5">
                    <Label htmlFor="novo-holding-tipo-caixa" className={LABEL_CLASS}>TIPO DA CONTA</Label>
                    <Select value={tipoCaixa} onValueChange={value => {
                      setTipoCaixa(value as "HOLDING" | "SOCIO" | "SHARE");
                      setContaId("");
                    }} disabled={salvando}>
                      <SelectTrigger id="novo-holding-tipo-caixa" className={SELECT_CLASS}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HOLDING">HOLDING</SelectItem>
                        <SelectItem value="SOCIO">SÓCIO</SelectItem>
                        <SelectItem value="SHARE">SHARE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className={`space-y-1.5 ${entradaOuAporte ? "sm:col-span-2" : ""}`}>
                  <Label htmlFor="novo-holding-conta" className={LABEL_CLASS}>CONTA</Label>
                  <SearchableCombobox
                    id="novo-holding-conta"
                    items={opcoesConta}
                    value={contaId}
                    onChange={setContaId}
                    placeholder="Selecione a conta"
                    searchPlaceholder="Buscar conta..."
                    emptyMessage="Nenhuma conta encontrada."
                    disabled={carregando || salvando}
                    clearable
                    className={`${SELECT_CLASS} w-full`}
                  />
                </div>
              </div>
            </div>
            </div>
          </SecaoFormulario>

          <SecaoFormulario titulo="Datas do lançamento" icone={CalendarDays}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DataLancamentoField
                id="novo-holding-data"
                label={entradaOuAporte ? "DATA" : "DATA DE EMISSÃO"}
                value={data}
                onChange={setData}
                required
                disabled={salvando}
                inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
              />
              {!entradaOuAporte && (
                <DataLancamentoField
                  id="novo-holding-vencimento"
                  label="VENCIMENTO"
                  value={vencimento}
                  onChange={setVencimento}
                  disabled={salvando}
                  inputClassName={`${INPUT_CLASS} min-w-0 flex-1 tabular-nums [color-scheme:light] dark:[color-scheme:dark]`}
                />
              )}
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-valor" className={LABEL_CLASS}>VALOR (R$) *</Label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-xs font-bold text-muted-foreground">R$</span>
                  <Input
                    id="novo-holding-valor"
                    className={`${INPUT_CLASS} pl-9 font-mono text-base font-bold tabular-nums`}
                    inputMode="decimal"
                    value={valor}
                    onChange={e => setValor(e.target.value)}
                    placeholder="0,00"
                    disabled={salvando}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-periodicidade" className={LABEL_CLASS}>PERIODICIDADE{periodicidadeExigeEscolha ? " *" : ""}</Label>
                <SearchableCombobox
                  id="novo-holding-periodicidade"
                  items={opcoesPeriodicidade}
                  value={periodicidade}
                  onChange={(value) => setPeriodicidade(value)}
                  placeholder="Selecione a periodicidade"
                  searchPlaceholder="Buscar periodicidade..."
                  emptyMessage="Nenhuma periodicidade encontrada."
                  disabled={salvando}
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-forma-pagamento" className={LABEL_CLASS}>FORMA DE PAGAMENTO</Label>
                <SearchableCombobox
                  id="novo-holding-forma-pagamento"
                  items={opcoesFormaPagamento}
                  value={formaPagamento}
                  onChange={setFormaPagamento}
                  placeholder="Selecione a forma"
                  searchPlaceholder="Buscar forma..."
                  emptyMessage="Nenhuma forma encontrada."
                  disabled={salvando}
                  clearable
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>
            </div>
          </SecaoFormulario>

          <SecaoFormulario titulo="Detalhes do lançamento" icone={FileText}>
            <div className="space-y-1.5">
              <Label htmlFor="novo-holding-descricao" className={LABEL_CLASS}>DESCRIÇÃO *</Label>
              <Input
                id="novo-holding-descricao"
                className={INPUT_CLASS}
                value={descricao}
                onChange={e => setDescricao(e.target.value)}
                placeholder="Informe a descrição do lançamento"
                disabled={salvando}
              />
            </div>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-categoria" className={LABEL_CLASS}>CATEGORIA</Label>
                <SearchableCombobox
                  id="novo-holding-categoria"
                  items={opcoesCategoria}
                  value={categoriaId}
                  onChange={(id, label) => {
                    setCategoriaId(id);
                    setCategoriaNome(label);
                    setSubcategoriaCampo("");
                    const sugestao = sugerirPeriodicidadeCategoria(categoriasCliente.find((item) => item.id === id)?.nome);
                    if (sugestao.periodicidade) setPeriodicidade(sugestao.periodicidade);
                    else if (sugestao.exigeEscolha) setPeriodicidade(""); else setPeriodicidade((atual) => atual || "EVENTUAL");
                  }}
                  placeholder="Selecione a categoria"
                  searchPlaceholder="Buscar categoria..."
                  emptyMessage="Nenhuma categoria cliente encontrada."
                  disabled={salvando || carregando}
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>
              {subcategorias.length > 0 && <div className="space-y-1.5">
                <Label htmlFor="novo-holding-subcategoria" className={LABEL_CLASS}>SUBCATEGORIA DO CLIENTE *</Label>
                <SearchableCombobox
                  id="novo-holding-subcategoria"
                  items={subcategorias.map(({ campo, nome }) => ({ id: campo, label: nome }))}
                  value={subcategoriaCampo}
                  onChange={(campo) => setSubcategoriaCampo(campo as typeof subcategoriaCampo)}
                  placeholder="Selecione a subcategoria"
                  searchPlaceholder="Buscar subcategoria..."
                  emptyMessage="Nenhuma subcategoria encontrada."
                  disabled={salvando || carregando}
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>}
              <div className="space-y-1.5">
                <Label htmlFor="novo-holding-fornecedor" className={LABEL_CLASS}>FORNECEDOR</Label>
                <SearchableCombobox
                  id="novo-holding-fornecedor"
                  items={fornecedores}
                  value={fornecedorId}
                  onChange={(id, label) => {
                    setFornecedorId(id);
                    setFornecedorNome(label);
                  }}
                  placeholder="Selecione o fornecedor"
                  searchPlaceholder="Buscar fornecedor..."
                  emptyMessage="Nenhum fornecedor encontrado."
                  disabled={salvando || carregando}
                  className={`${SELECT_CLASS} w-full`}
                />
              </div>
              </div>
              <AnexosDinamicosField
                anexos={anexos}
                onChange={setAnexos}
                uploadFile={async (arquivo, id) =>
                  (
                    await enviarAnexoDocumentoSaida(arquivo, arquivo.name, {
                      origem: "lancamento",
                      idempotencyKey: id,
                    })
                  ).url
                }
                heading="Documentos do lançamento"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                maxSizeMb={10}
                filaAnimada
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-holding-observacoes" className={LABEL_CLASS}>OBSERVAÇÕES</Label>
              <Textarea
                id="novo-holding-observacoes"
                className="min-h-24 rounded-xl border-input bg-background text-xs"
                value={observacoes}
                onChange={e => setObservacoes(e.target.value)}
                disabled={salvando}
              />
            </div>
          </SecaoFormulario>

          {erro && <p role="alert" className="text-sm font-medium text-destructive">{erro}</p>}
        </div>

        <DialogFooter className="border-t border-border/60 px-5 py-4 sm:px-6">
          <Button variant="outline" disabled={salvando} onClick={aoFechar}>Cancelar</Button>
          <Button disabled={salvando || carregando || holdings.length === 0} onClick={() => void salvar()}>
            {salvando ? "Salvando..." : <><Wallet size={15} className="mr-2" />Criar lançamento</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
