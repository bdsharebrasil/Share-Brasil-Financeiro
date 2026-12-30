import { userFacingMessage } from "@/lib/errors";
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Building2, Check, CreditCard, Landmark, Pencil, Plus, ReceiptText, Search, Tag, Trash2, Truck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { buscarConfiguracoesFinanceiras, excluirConfiguracao, salvarConfiguracao, type ConfiguracaoFinanceira, type ConfiguracoesFinanceiras } from '@/lib/configuracoes-financeiras-api';
import { IndicadorPagina } from '@/components/dashboard/ComponentesDashboard';
import { Collapsible, CollapsibleContent, CollapsibleIndicator, CollapsibleTrigger } from '@/components/motion/collapsible';

const TIPOS = [{ value: 'receita', label: 'RECEITA' }, { value: 'despesa', label: 'DESPESA' }, { value: 'entrada', label: 'ENTRADA' }, { value: 'saida', label: 'SAÍDA' }];
const GRUPOS_CATEGORIA_SHARE = [
  { value: 'DESPESAS EMPRESA', label: 'DESPESAS EMPRESA' },
  { value: 'DESPESAS PARTICULARES', label: 'DESPESAS PARTICULARES' },
  { value: 'DESPESAS REEMBOLSÁVEIS', label: 'DESPESAS REEMBOLSÁVEIS' },
  { value: 'FOLHA DE PAGAMENTO', label: 'FOLHA DE PAGAMENTO' },
  { value: 'IMPOSTOS', label: 'IMPOSTOS' },
  { value: 'RECEITAS OPERACIONAIS', label: 'RECEITAS OPERACIONAIS' },
  { value: 'OUTRAS ENTRADAS', label: 'OUTRAS ENTRADAS' },
  { value: 'REEMBOLSOS ENTRADAS', label: 'REEMBOLSOS ENTRADAS' },
];
const TIPOS_DESPESA_SHARE = [{ value: 'FIXO', label: 'FIXO' }, { value: 'VARIAVEL', label: 'VARIÁVEL' }];
const blank = { nome: '', tipo: 'despesa', banco: '', numero_conta: '', tipo_caixa: 'SHARE', razao_social: '', cnpj: '', chave_pix: '' };
const blankCategoriaShare = { grupo: 'DESPESAS EMPRESA', classificacao: 'VARIAVEL', reembolsavel: 0 };

type AbaConfiguracao = 'fornecedores' | 'contas' | 'caixa_share' | 'cliente';
type ConfigValue = string | number | boolean | null | undefined;
type ConfigItem = ConfiguracaoFinanceira;
type ConfigDraft = Record<string, ConfigValue>;
const ABAS = [{ id: 'fornecedores', label: 'Fornecedores favoritos', icon: Truck }, { id: 'contas', label: 'Contas', icon: Landmark }, { id: 'caixa_share', label: 'Caixa Share', icon: Tag }, { id: 'cliente', label: 'Cliente', icon: ReceiptText }] as const;

type ModalTipo = 'fornecedores' | 'contas_bancarias' | 'categorias_share' | 'categorias_cliente';
type ModalState = { tipo: ModalTipo; item: ConfigItem | null } | null;

function labelTipo(tipo: string) { return tipo === 'categorias_share' ? 'Categoria Share' : tipo === 'categorias_cliente' ? 'Categoria Cliente' : tipo === 'contas_bancarias' ? 'Conta bancária' : 'Fornecedor'; }
function display(item: ConfigItem, tipo: string) {
  if (tipo === 'fornecedores') return String(item.apelido || item.nome_completo || '');
  if (tipo === 'contas_bancarias') return `${item.banco ?? ''} — ${item.nome ?? ''}`;
  return String(item.nome ?? '');
}

export default function ConfiguracoesGestor() {
  const [dados, setDados] = useState<ConfiguracoesFinanceiras>({ fornecedores: [], contas_bancarias: [], categorias_share: [], categorias_cliente: [] });
  const [modal, setModal] = useState<ModalState>(null);
  const [form, setForm] = useState<ConfigDraft>(blank);
  const [busca, setBusca] = useState('');
  const [aba, setAba] = useState<AbaConfiguracao>('fornecedores');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(null), feedback.tipo === "ok" ? 2400 : 5000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function carregar() { setCarregando(true); try { setDados(await buscarConfiguracoesFinanceiras()); } catch (e) { setFeedback({ tipo: 'erro', texto: userFacingMessage(e, 'Não foi possível carregar as configurações.') }); } finally { setCarregando(false); } }
  useEffect(() => { void carregar(); }, []);
  function abrir(tipo: ModalTipo, item: ConfigItem | null = null) {
    const dadosForm: ConfigDraft = item ? { ...blank, ...item } : { ...blank };
    if (tipo === 'categorias_share') {
      dadosForm.grupo = item?.grupo ?? item?.grupo_categoria ?? blankCategoriaShare.grupo;
      dadosForm.classificacao = String(item?.classificacao ?? item?.tipo_despesa ?? blankCategoriaShare.classificacao).toUpperCase() === 'FIXO' ? 'FIXO' : 'VARIAVEL';
      dadosForm.reembolsavel = item?.reembolsavel === true || Number(item?.reembolsavel) === 1 ? 1 : 0;
      delete dadosForm.grupo_categoria;
      delete dadosForm.tipo_despesa;
    }
    setModal({ tipo, item });
    setForm(dadosForm);
    setFeedback(null);
  }
  function alterar(campo: string, valor: ConfigValue) { setForm((atual) => ({ ...atual, [campo]: valor })); }
  async function salvar(event: React.FormEvent) {
    event.preventDefault();
    if (!modal) return;
    setSalvando(true);
    setFeedback(null);
    try {
      const dadosSalvar: Record<string, unknown> = { ...form };
      if (modal.tipo === 'fornecedores') delete dadosSalvar.categoria_fornecedor;
      if (modal.tipo === 'categorias_share') {
        dadosSalvar.grupo_categoria = String(form.grupo || 'DESPESAS EMPRESA');
        dadosSalvar.tipo_despesa = form.classificacao === 'FIXO' ? 'FIXO' : 'VARIAVEL';
        dadosSalvar.reembolsavel = Number(form.reembolsavel) === 1 ? 1 : 0;
        delete dadosSalvar.grupo;
        delete dadosSalvar.classificacao;
      }
      await salvarConfiguracao(modal.tipo, dadosSalvar);
      setModal(null);
      setFeedback({ tipo: 'ok', texto: `${labelTipo(modal.tipo)} salvo com sucesso.` });
      await carregar();
    } catch (e) {
      setFeedback({ tipo: 'erro', texto: userFacingMessage(e, 'Não foi possível salvar.') });
    } finally { setSalvando(false); }
  }
  async function remover(tipo: NonNullable<ModalState>['tipo'], id: string) { if (!window.confirm('Excluir este cadastro?')) return; try { await excluirConfiguracao(tipo, id); setFeedback({ tipo: 'ok', texto: 'Cadastro excluído.' }); await carregar(); } catch (e) { setFeedback({ tipo: 'erro', texto: userFacingMessage(e, 'Não foi possível excluir.') }); } }

  const fornecedores = useMemo(() => dados.fornecedores.filter((item) => display(item, 'fornecedores').toLowerCase().includes(busca.toLowerCase())), [dados.fornecedores, busca]);
  const categoriasShareAgrupadas = useMemo(() => {
    const grupos = new Map<string, ConfigItem[]>();
    for (const item of dados.categorias_share) {
      const grupo = String(item.grupo_categoria ?? item.grupo ?? '').trim() || 'SEM GRUPO';
      grupos.set(grupo, [...(grupos.get(grupo) ?? []), item]);
    }
    const ordemGrupos = GRUPOS_CATEGORIA_SHARE.map((grupo) => grupo.value);
    return [...grupos.entries()]
      .sort(([a], [b]) => {
        const indiceA = ordemGrupos.indexOf(a);
        const indiceB = ordemGrupos.indexOf(b);
        return (indiceA < 0 ? Number.MAX_SAFE_INTEGER : indiceA) - (indiceB < 0 ? Number.MAX_SAFE_INTEGER : indiceB) || a.localeCompare(b, 'pt-BR');
      })
      .map(([grupo, categorias]) => {
        const porTipo = new Map<string, ConfigItem[]>();
        for (const categoria of categorias) {
          const tipo = String(categoria.tipo ?? '').trim().toLocaleUpperCase('pt-BR') || 'SEM TIPO';
          porTipo.set(tipo, [...(porTipo.get(tipo) ?? []), categoria]);
        }
        return {
          grupo,
          categorias,
          tipos: [...porTipo.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')),
        };
      });
  }, [dados.categorias_share]);
  const categoriasClienteOrdenadas = useMemo(() => [...dados.categorias_cliente].sort((a, b) => String(a.nome ?? '').localeCompare(String(b.nome ?? ''), 'pt-BR')), [dados.categorias_cliente]);
  return <div className="route-enter space-y-6">
    {feedback && <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${feedback.tipo === 'ok' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300'}`}>{feedback.tipo === 'ok' ? <Check size={15} /> : <span>!</span>}{feedback.texto}</div>}
    <nav className="flex flex-wrap gap-2" aria-label="Seções de configuração">{ABAS.map(({ id, label, icon: Icon }) => <Button key={id} type="button" size="sm" variant={aba === id ? "default" : "outline"} aria-current={aba === id ? "page" : undefined} onClick={() => setAba(id)}><Icon size={14} aria-hidden />{label}</Button>)}</nav>
    {carregando ? <div className="h-72 animate-pulse rounded-xl border border-border bg-card/60" /> : <div className="grid gap-4">
      {aba === 'fornecedores' && <Panel icon={<Truck size={17} />} title="Fornecedores favoritos" count={dados.fornecedores.length} color="amber" onAdd={() => abrir('fornecedores')}><div className="mb-3 relative"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar fornecedor" className="h-8 pl-8 text-[10px]" /></div>{fornecedores.map((item) => <Row key={item.id} text={display(item, 'fornecedores')} meta={item.categoria_fornecedor} onEdit={() => abrir('fornecedores', item)} onDelete={() => void remover('fornecedores', item.id)} />)}</Panel>}
      {aba === 'contas' && <Panel icon={<Landmark size={17} />} title="Contas bancárias" count={dados.contas_bancarias.length} color="blue" onAdd={() => abrir('contas_bancarias')}>{dados.contas_bancarias.map((item) => <Row key={item.id} text={display(item, 'contas_bancarias')} meta={item.tipo_caixa} onEdit={() => abrir('contas_bancarias', item)} onDelete={() => void remover('contas_bancarias', item.id)} />)}</Panel>}
      {aba === 'caixa_share' && <Panel icon={<Tag size={17} />} title="Caixa Share" count={dados.categorias_share.length} color="violet" onAdd={() => abrir('categorias_share')}>
        {categoriasShareAgrupadas.map(({ grupo, categorias, tipos }) => <Collapsible key={grupo} defaultOpen aria-label={`Grupo ${grupo}`} className="finance-config-group space-y-2 rounded-xl border border-violet-500/20 bg-violet-500/[.025] p-3">
          <CollapsibleTrigger className="finance-config-group-header min-h-0 rounded-lg border-b border-violet-500/20 pb-2 hover:bg-violet-500/[.04]">
            <h3 className="text-[11px] font-black uppercase tracking-wide text-violet-600 dark:text-violet-300">{grupo}</h3>
            <span className="text-[9px] text-muted-foreground">{categorias.length} categoria(s)</span>
            <CollapsibleIndicator />
          </CollapsibleTrigger>
          <CollapsibleContent contentClassName="space-y-2">
            {tipos.map(([tipo, itens]) => <div key={`${grupo}-${tipo}`} className="space-y-1.5">
              <h4 className="pt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{tipo} · {itens.length}</h4>
              {itens.sort((a, b) => String(a.nome ?? '').localeCompare(String(b.nome ?? ''), 'pt-BR')).map((item) => <Row key={item.id} text={String(item.nome ?? '')} meta={tipo} onEdit={() => abrir('categorias_share', item)} onDelete={() => void remover('categorias_share', item.id)} />)}
            </div>)}
          </CollapsibleContent>
        </Collapsible>)}
      </Panel>}
      {aba === 'cliente' && <Panel icon={<ReceiptText size={17} />} title="Caixa Cliente" count={dados.categorias_cliente.length} color="green" onAdd={() => abrir('categorias_cliente')}>
        {categoriasClienteOrdenadas.map((item) => {
          const subcategorias = [1, 2, 3, 4].flatMap((numero) => {
            const valor = String(item[`subcategoria_${numero}`] ?? '').trim();
            return valor ? [{ numero, valor }] : [];
          });
          return <Collapsible key={item.id} defaultOpen aria-label={`Categoria ${String(item.nome ?? '')}`} className="finance-config-group finance-config-group--client space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[.025] p-3">
            <div className="flex items-center gap-2 border-b border-emerald-500/20 pb-2">
              <CollapsibleTrigger className="min-h-0 flex-1 rounded-lg px-2 py-1 hover:bg-emerald-500/[.04]">
                <span className="min-w-0">
                  <strong className="block truncate text-[10px] font-semibold">{String(item.nome ?? '')}</strong>
                  <small className="mt-0.5 block text-[8px] uppercase tracking-wide text-muted-foreground">{subcategorias.length} subcategoria(s)</small>
                </span>
                <CollapsibleIndicator />
              </CollapsibleTrigger>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => abrir('categorias_cliente', item)} className="text-orange-700 dark:text-orange-400" title="Editar"><Pencil size={13} /></button>
                <button type="button" onClick={() => void remover('categorias_cliente', item.id)} className="text-red-700 dark:text-red-400" title="Excluir"><Trash2 size={13} /></button>
              </div>
            </div>
            <CollapsibleContent contentClassName="space-y-1 pl-2">
              {subcategorias.length ? subcategorias.map(({ numero, valor }) => <div key={numero} className="flex items-center gap-2 rounded-md border border-emerald-500/10 bg-background/60 px-3 py-2 text-[10px]">
                <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-300">Subcategoria {numero}</span>
                <span className="min-w-0 truncate text-foreground">{valor}</span>
              </div>) : <p className="text-[9px] italic text-muted-foreground">Nenhuma subcategoria cadastrada.</p>}
            </CollapsibleContent>
          </Collapsible>;
        })}
      </Panel>}
    </div>}
    {modal && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/65 p-4 pt-5 sm:pt-8" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}><form onSubmit={salvar} className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl"><div className="mb-5 flex items-start justify-between"><div><p className="text-[9px] font-black uppercase tracking-[.16em] text-primary">Configurações</p><h2 className="mt-1 text-lg font-extrabold">{modal.item ? 'Editar' : 'Adicionar'} {labelTipo(modal.tipo)}</h2></div><button type="button" onClick={() => setModal(null)} className="text-xl text-muted-foreground">×</button></div>    {modal.tipo === 'fornecedores' && <div className="grid gap-3 sm:grid-cols-2"><Field label="Nome completo" value={form.nome_completo ?? form.nome} onChange={(v) => alterar('nome_completo', v)} required /><Field label="Apelido" value={form.apelido} onChange={(v) => alterar('apelido', v)} /><Field label="Documento" value={form.documento} onChange={(v) => alterar('documento', v)} /><Field label="Telefone" value={form.telefone} onChange={(v) => alterar('telefone', v)} /><Field label="Cidade" value={form.cidade} onChange={(v) => alterar('cidade', v)} /></div>}{modal.tipo === 'contas_bancarias' && <div className="grid gap-3 sm:grid-cols-2"><Field label="Banco" value={form.banco} onChange={(v) => alterar('banco', v)} required /><Field label="Nome da conta" value={form.nome} onChange={(v) => alterar('nome', v)} required /><Field label="Número da conta" value={form.numero_conta} onChange={(v) => alterar('numero_conta', v)} /><Field label="CNPJ/razão social" value={form.razao_social} onChange={(v) => alterar('razao_social', v)} /><Field label="Chave Pix" value={form.chave_pix} onChange={(v) => alterar('chave_pix', v)} /><SelectField label="Caixa" value={form.tipo_caixa} options={[{ value: 'SHARE', label: 'SHARE' }, { value: 'CLIENTE', label: 'CLIENTE' }, { value: 'HOLDING', label: 'HOLDING' }]} onChange={(v) => alterar('tipo_caixa', v)} /></div>}{(modal.tipo === 'categorias_share' || modal.tipo === 'categorias_cliente') && <div className="grid gap-3 sm:grid-cols-2"><Field label="Nome da categoria" value={form.nome} onChange={(v) => alterar('nome', v)} required />{modal.tipo === 'categorias_share' && <><SelectField label="Tipo" value={form.tipo} options={TIPOS} onChange={(v) => alterar('tipo', v)} /><SelectField label="Grupo" value={form.grupo} options={GRUPOS_CATEGORIA_SHARE} onChange={(v) => alterar('grupo', v)} /><SelectField label="Tipo de despesa" value={form.classificacao} options={TIPOS_DESPESA_SHARE} onChange={(v) => alterar('classificacao', v)} /><label className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-[10px] font-semibold sm:col-span-2"><input type="checkbox" checked={Number(form.reembolsavel) === 1} onChange={(e) => alterar('reembolsavel', e.currentTarget.checked ? 1 : 0)} className="h-4 w-4 accent-primary" /><span>Despesa reembolsável?</span></label></>}{modal.tipo === 'categorias_cliente' && <><Field label="Subcategoria 1" value={form.subcategoria_1} onChange={(v) => alterar('subcategoria_1', v)} /><Field label="Subcategoria 2" value={form.subcategoria_2} onChange={(v) => alterar('subcategoria_2', v)} /><Field label="Subcategoria 3" value={form.subcategoria_3} onChange={(v) => alterar('subcategoria_3', v)} /><Field label="Subcategoria 4" value={form.subcategoria_4} onChange={(v) => alterar('subcategoria_4', v)} /></>}</div>}<div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancelar</Button><Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar no banco'}</Button></div></form></div>}
  </div>;
}

function Panel({ icon, title, count, color, onAdd, children }: { icon: ReactNode; title: string; count: number; color: 'amber' | 'blue' | 'violet' | 'green'; onAdd: () => void; children: ReactNode }) { return <section className="finance-config-panel flex min-h-[330px] flex-col rounded-xl border border-border bg-card/70 shadow-sm"><header className="finance-config-panel-header flex items-center justify-between gap-3 rounded-t-xl border-b border-border/70 p-4"><div className="flex items-center gap-2.5"><span className={`rounded-lg border p-2 ${color === 'amber' ? 'border-amber-400/30 text-amber-800 dark:text-amber-400' : color === 'green' ? 'border-emerald-400/30 text-emerald-700 dark:text-emerald-400' : color === 'violet' ? 'border-violet-400/30 text-violet-700 dark:text-violet-400' : 'border-primary/30 text-primary'}`}>{icon}</span><div><h2 className="text-xs font-extrabold">{title}</h2><p className="text-[9px] text-muted-foreground">{count} cadastro(s)</p></div></div><Button type="button" variant="outline" onClick={onAdd} className="h-8 gap-1 px-2.5 text-[10px]"><Plus size={12} /> Adicionar</Button></header><div className="flex-1 space-y-2 p-3">{children}</div></section>; }
function Row({ text, meta, onEdit, onDelete }: { text: string; meta?: ConfigValue; onEdit: () => void; onDelete: () => void }) { return <div className="finance-config-row group flex items-center gap-2 rounded-lg border border-primary/10 bg-primary/[.045] px-3 py-2.5"><div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold">{text}</p>{meta && <p className="mt-0.5 truncate text-[8px] uppercase tracking-wide text-muted-foreground">{meta}</p>}</div><button type="button" onClick={onEdit} className="text-orange-700 dark:text-orange-400 opacity-0 transition group-hover:opacity-100" title="Editar"><Pencil size={13} /></button><button type="button" onClick={onDelete} className="text-red-700 dark:text-red-400 opacity-0 transition group-hover:opacity-100" title="Excluir"><Trash2 size={13} /></button></div>; }
function Field({ label, value, onChange, required }: { label: string; value: ConfigValue; onChange: (value: string) => void; required?: boolean }) { return <label className="space-y-1 text-[10px] font-semibold">{label}{required && ' *'}<Input required={required} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} className="h-9 text-xs" /></label>; }
function SelectField({ label, value, options, onChange }: { label: string; value: ConfigValue; options: readonly { value: string; label: string }[]; onChange: (value: string) => void }) { return <label className="space-y-1 text-[10px] font-semibold">{label}<select value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs">{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>; }
