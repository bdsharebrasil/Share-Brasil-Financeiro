import { AnimatedBadge } from "@/components/motion/animated-badge";
import { CenterMorphModal, CenterMorphModalContent, CenterMorphModalTrigger } from "@/components/motion/center-morph-modal";
import { Combobox as MotionCombobox } from "@/components/ui/motion/combobox/context";
import { ComboboxContent as MotionComboboxContent } from "@/components/ui/motion/combobox/content";
import { ComboboxInput as MotionComboboxInput, ComboboxTrigger as MotionComboboxTrigger, ComboboxValue as MotionComboboxValue } from "@/components/ui/motion/combobox/trigger";
import { ComboboxEmpty as MotionComboboxEmpty, ComboboxItem as MotionComboboxItem, ComboboxList as MotionComboboxList } from "@/components/ui/motion/combobox/list";
import { DownloadStatus } from "@/components/ui/download-status";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { MultiStepForm, type MultiStepStep } from "@/components/ui/multi-step-form";
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  FileText,
  Fuel,
  Paperclip,
  Phone,
  Plane,
  Plus,
  Send,
  Wrench,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import DragReorder from '@/components/ui/drag-reorder';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SearchableCombobox, type ComboboxItem } from '@/components/ui/searchableCombobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { errorCode, userFacingMessage } from '@/lib/errors';
import { mesclar } from './mesclar';
import './preparacao.css';
import { AirplaneLoader as Loader2 } from "@/components/ui/airplane-loader";
import { EnviarEmailClienteDialog } from "@/components/dashboard/financeiro/EnviarEmailClienteDialog";
import { MultiSelect, MultiSelectContent, MultiSelectEmpty, MultiSelectInput, MultiSelectItem, MultiSelectList, MultiSelectTrigger, MultiSelectValue } from "@/components/motion/multi-select";

export type TransportePreparacao = {
  json: (path: string, body?: unknown) => Promise<any>;
  arquivo: (path: string) => Promise<Blob>;
  enviar: (path: string, form: FormData) => Promise<any>;
  identidade: () => Promise<string | null>;
};

type AbaPreparacao = 'aeronave' | 'coordenacao' | 'resumo';

const ROTULOS: Record<string, string> = {
  PENDENTE: 'Pendente',
  EM_ANDAMENTO: 'Em andamento',
  CONCLUIDO: 'Concluído',
  NAO_REALIZADO: 'Não realizado',
  NAO_APLICAVEL: 'Não se aplica',
};

const ROTULOS_CURTOS: Array<{ id: string; label: string }> = [
  { id: 'CONCLUIDO', label: 'Feito' },
  { id: 'EM_ANDAMENTO', label: 'Em andamento' },
  { id: 'NAO_APLICAVEL', label: 'N/A' },
  { id: 'PENDENTE', label: 'Pendente' },
];

const CAFES: Record<string, string> = {
  INCLUIDO: 'Incluído na diária',
  A_PARTE: 'Pago à parte',
  NAO_OFERECE: 'Não oferece',
  A_CONFIRMAR: 'A confirmar',
};

const BADGE_ESTADO: Record<string, string> = {
  CONCLUIDO: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  EM_ANDAMENTO: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  PENDENTE: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  NAO_APLICAVEL: 'border-border bg-secondary text-muted-foreground',
  NAO_REALIZADO: 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300',
};

const resolvido = (s: any) => ['CONCLUIDO', 'NAO_APLICAVEL'].includes(s?.estado);

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const dataBR = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : v);

const momento = (v: any) => {
  if (!v) return '';
  const iso = String(v).replace(' ', 'T');
  const d = new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(iso) ? iso : `${iso}Z`);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR') : String(v);
};

const clone = (v: any) => JSON.parse(JSON.stringify(v));

const mensagens: Record<string, string> = {
  sem_permissao: 'Você não tem acesso à preparação deste voo.',
  nao_autorizado: 'Entre novamente para continuar.',
  voo_nao_encontrado: 'Este voo não foi encontrado.',
  versao_desatualizada: 'Outra pessoa atualizou esta preparação. Suas alterações foram preservadas para revisão.',
  preparacao_atualizando: 'A preparação está sendo atualizada. Tente novamente em alguns instantes.',
  reserva_incompleta: 'Para enviar o e-mail, confira check-in, check-out, hóspedes, quantidade de hóspedes e telefone de contato.',
  hotel_sem_email: 'Este hotel está sem e-mail cadastrado. Você pode manter a reserva pendente e concluir a preparação.',
  voo_encerrado: 'Este voo está encerrado e disponível para consulta.',
  falha_email_reserva: 'Não foi possível enviar a solicitação. Seus dados continuam salvos; tente novamente.',
  email_indisponivel: 'O envio de e-mail está indisponível no momento.',
  anexo_invalido: 'Selecione um PDF, JPG, PNG ou WEBP de até 10 MB.',
  abastecimento_invalido: 'Confira data, combustível, litros, preço e desconto do abastecimento realizado.',
  fornecedor_invalido: 'Selecione um fornecedor de combustível cadastrado.',
  aerodromo_nao_cadastrado: 'Cadastre o aeroporto antes de registrar o abastecimento realizado.',
};

const mensagemErro = (e: unknown) =>
  mensagens[errorCode(e) ?? ''] ||
  userFacingMessage(e, 'Não foi possível concluir a ação. Tente novamente.');

function normalizarAbaInicial(aba?: string): AbaPreparacao {
  if (aba === 'tripulacao' || aba === 'coordenacao') return 'coordenacao';
  if (aba === 'combustivel') return 'aeronave';
  if (aba === 'resumo') return 'resumo';
  return aba === 'aeronave' ? 'aeronave' : 'coordenacao';
}

export default function PreparacaoVoo({
  vooId,
  api,
  aoSalvar,
  aoProgresso,
  escuro = false,
  abaInicial = 'coordenacao',
  abrirPendenciasInicial = false,
  abaUnica = false,
}: {
  vooId: string;
  api: TransportePreparacao;
  aoSalvar?: () => void;
  aoProgresso?: (n: number) => void;
  escuro?: boolean;
  abaInicial?: string;
  abrirPendenciasInicial?: boolean;
  abaUnica?: boolean;
}) {
  const root = `/api/interno/agendamento/${encodeURIComponent(vooId)}/preparacao`;
  const [registro, setRegistro] = useState<any>(null);
  const [dados, setDados] = useState<any>(null);
  const [opcoes, setOpcoes] = useState<any>({ hoteis: [], fornecedores: [] });
  const downloadAtivo = useRef<string | null>(null);
  const [downloadAtual, setDownloadAtual] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaPreparacao>(() => normalizarAbaInicial(abaInicial));
  const [etapaId, setEtapaId] = useState<string>('');
  const [escala, setEscala] = useState('e1');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [sujo, setSujo] = useState(false);
  const [offline, setOffline] = useState(false);
  const [versoes, setVersoes] = useState<any[] | null>(null);
  const [conflito, setConflito] = useState<any>(null);
  const [combustivel, setCombustivel] = useState<any>(null);
  const [novoFornecedor, setNovoFornecedor] = useState<any>(null);
  const [novoCadastro, setNovoCadastro] = useState<{tipo:'HOTEL'|'HANGAR'; servicoId:string; nome:string; cidade:string; icao:string; telefone:string; email:string; endereco:string} | null>(null);
  const [todos, setTodos] = useState(false);
  const [mostrarPendencias, setMostrarPendencias] = useState(abrirPendenciasInicial);
  const [reordenandoEtapa, setReordenandoEtapa] = useState(false);
  const [checklistsAbertos, setChecklistsAbertos] = useState<Record<string, boolean>>({});
  const [hospedesTripulacao, setHospedesTripulacao] = useState<any[]>([]);
  const [hotelAberto, setHotelAberto] = useState(false);
  const [hangarAberto, setHangarAberto] = useState(false);
  const [emailReserva, setEmailReserva] = useState<any>(null);

  const ref = useRef<any>(null);
  const atual = useRef<any>(null);
  const base = useRef<any>(null);
  const busy = useRef(false);
  const dirty = useRef(false);
  const sequencia = useRef(0);
  const cache = useRef('');
  const vivo = useRef(true);
  const conflitando = useRef(false);
  const enviarRef = useRef<(concluir?: boolean) => Promise<any>>(async () => null);
  const carregouRascunho = useRef(false);
  const pendenciasRef = useRef<HTMLElement>(null);
  const reqEmail = useRef<Record<string, { assinatura: string; id: string }>>({});
  const emailReservaRef = useRef<any>(null);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const aplicar = useCallback(
    (r: any, manter = false) => {
      atual.current = r;
      base.current = clone(r.dados);
      if (!manter) {
        ref.current = clone(r.dados);
        setDados(ref.current);
        dirty.current = false;
        setSujo(false);
      }
      setRegistro(r);
      if (cache.current) {
        try {
          sessionStorage.setItem(cache.current, JSON.stringify(r));
        } catch {}
      }
      aoProgresso?.(Object.values(r.dados.itens || {}).filter((x: any) => x.estado !== 'PENDENTE').length);
    },
    [aoProgresso],
  );

  const carregar = useCallback(async () => {
    try {
      const id = await api.identidade();
      cache.current = id ? `share:preparacao:${id}:${vooId}` : '';
      const r = await api.json(root);
      if (!vivo.current || dirty.current || busy.current) return;
      aplicar(r);
      setOffline(false);
      setErro('');
      if (!carregouRascunho.current && cache.current) {
        carregouRascunho.current = true;
        try {
          const draft = JSON.parse(sessionStorage.getItem(`${cache.current}:rascunho`) || 'null');
          if (draft) {
            const l = mesclar(draft.base, draft.dados, r.dados);
            const rr = mesclar(draft.base, draft.dados, r.dados, 'remoto');
            if (l.conflitos) {
              conflitando.current = true;
              setConflito({ local: l.dados, remoto: rr.dados, total: l.conflitos });
            } else {
              ref.current = l.dados;
              setDados(l.dados);
            }
            dirty.current = true;
            setSujo(true);
            setAviso('Rascunho local recuperado. Confira as alterações antes de concluir.');
          }
        } catch {}
      }
    } catch (e) {
      if (!vivo.current) return;
      const salvo = cache.current && sessionStorage.getItem(cache.current);
      if (salvo && !dirty.current) {
        try {
          const r = JSON.parse(salvo);
          const d = JSON.parse(sessionStorage.getItem(`${cache.current}:rascunho`) || 'null');
          if (d) r.dados = d.dados;
          aplicar(r);
          setOffline(true);
        } catch {
          setErro(mensagemErro(e));
        }
      } else {
        setErro(mensagemErro(e));
      }
    }
  }, [api, root, vooId, aplicar]);

  useEffect(() => {
    void carregar();
    void api
      .json(`${root}/opcoes`)
      .then((o) => {
        if (vivo.current) setOpcoes(o);
      })
      .catch(() => {
        if (vivo.current) {
          setAviso('Não foi possível carregar os cadastros. Você pode preencher os detalhes manualmente e tentar novamente.');
        }
      });
  }, [carregar, api, root]);

  useEffect(() => {
    const fn = () => {
      if (!dirty.current && !busy.current && document.visibilityState !== 'hidden') void carregar();
    };
    window.addEventListener('focus', fn);
    const t = setInterval(fn, 30000);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', fn);
    };
  }, [carregar]);

  useEffect(() => {
    const proxima = normalizarAbaInicial(abaInicial);
    setAba(proxima);
    setMostrarPendencias(proxima === 'resumo');
    setCombustivel(null);
  }, [abaInicial]);

  useEffect(() => {
    if (!abrirPendenciasInicial) return;
    setAba('resumo');
    setMostrarPendencias(true);
  }, [abrirPendenciasInicial]);

  useEffect(() => {
    if (!mostrarPendencias || !registro || !dados) return;
    requestAnimationFrame(() => pendenciasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [mostrarPendencias, registro, dados]);

  useEffect(() => {
    if (!sujo || conflito || offline) return;
    const t = setTimeout(() => void enviarRef.current(false), 1000);
    return () => clearTimeout(t);
  }, [dados, sujo, registro?.versao, conflito, offline]);

  useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', fn);
    return () => window.removeEventListener('beforeunload', fn);
  }, []);

  function alterar(fn: (d: any) => void) {
    if (offline || registro?.somente_leitura) return;
    const novo = clone(ref.current);
    fn(novo);
    ref.current = novo;
    sequencia.current++;
    dirty.current = true;
    setSujo(true);
    setDados(novo);
    if (cache.current) {
      try {
        sessionStorage.setItem(
          `${cache.current}:rascunho`,
          JSON.stringify({ dados: novo, base: base.current, versao: atual.current?.versao }),
        );
      } catch {}
    }
    setAviso('');
  }

  async function salvar(concluir = false) {
    if (busy.current || offline || conflitando.current || !ref.current) return null;
    busy.current = true;
    setOcupado(concluir ? 'concluir' : 'salvar');
    setErro('');
    const seq = sequencia.current;
    try {
      const r = await api.json(root + (concluir ? '/concluir' : ''), {
        versao: atual.current.versao,
        dados: ref.current,
      });
      if (!vivo.current) return null;
      const iguais = seq === sequencia.current;
      aplicar({ ...atual.current, ...r }, !iguais);
      if (iguais) {
        dirty.current = false;
        setSujo(false);
        if (cache.current) {
          try {
            sessionStorage.removeItem(`${cache.current}:rascunho`);
          } catch {}
        }
      }
      aoSalvar?.();
      if (concluir) setAviso('Preparação finalizada com sucesso.');
      return r;
    } catch (e: any) {
      if (!vivo.current) return null;
      if (errorCode(e) === 'versao_desatualizada') {
        const remoto = await api.json(root).catch(() => null);
        if (remoto) {
          const local = mesclar(base.current, ref.current, remoto.dados);
          const servidor = mesclar(base.current, ref.current, remoto.dados, 'remoto');
          atual.current = remoto;
          base.current = clone(remoto.dados);
          setRegistro(remoto);
          if (!local.conflitos) {
            ref.current = local.dados;
            setDados(local.dados);
            dirty.current = true;
            setSujo(true);
            setAviso('Alterações da equipe incorporadas. Salvando suas alterações.');
          } else {
            conflitando.current = true;
            setConflito({ local: local.dados, remoto: servidor.dados, total: local.conflitos });
            setErro(mensagemErro(e));
          }
        } else {
          setErro(mensagemErro(e));
        }
      } else {
        setErro(mensagemErro(e));
      }
      return null;
    } finally {
      busy.current = false;
      if (vivo.current) setOcupado('');
    }
  }

  enviarRef.current = salvar;

  function resolver(qual: 'local' | 'remoto') {
    const novo = conflito[qual];
    ref.current = novo;
    setDados(novo);
    setConflito(null);
    conflitando.current = false;
    dirty.current = true;
    setSujo(true);
    setErro('');
    if (cache.current) {
      try {
        sessionStorage.setItem(
          `${cache.current}:rascunho`,
          JSON.stringify({ dados: novo, base: base.current, versao: atual.current?.versao }),
        );
      } catch {}
    }
  }

  const readonly = offline || Boolean(registro?.somente_leitura) || Boolean(ocupado && ocupado !== 'salvar');
  const eOrigem = dados?.escalas?.find((e: any) => e.id === dados?.trechos?.[0]?.origem_escala_id) || dados?.escalas?.[0];
  const destinos = (dados?.escalas || []).filter((e: any) => e.id !== eOrigem?.id && dados?.trechos?.some((t: any) => t.destino_escala_id === e.id));
  const eAtual = dados?.escalas?.find((e: any) => e.id === escala) || dados?.escalas?.[0];
  const eHotel = dados?.trechos?.[0]?.destino_escala_id
    ? dados.escalas.find((e: any) => e.id === dados.trechos[0].destino_escala_id)
    : dados?.escalas?.[dados.escalas.length - 1];
  const papelAerodromo = (esc: any, idx: number, total: number) => {
    if (esc?.id === 'e1' || idx === 0) return 'Origem';
    if ((eHotel && esc?.id === eHotel.id) || (total > 1 && idx === total - 1)) return 'Destino';
    return `Trecho ${idx + 1}`;
  };
  const indiceAtual = Math.max(0, (dados?.escalas || []).findIndex((e: any) => e.id === eAtual?.id));
  const papelAerodromoAtual = papelAerodromo(eAtual, indiceAtual, dados?.escalas?.length || 1);

  function item(id: string, patch: any) {
    alterar((d) => {
      d.itens[id] = { ...d.itens[id], ...patch };
      if (id === 'reservas' && patch.estado === 'NAO_APLICAVEL') for (const e of d.escalas) for (const s of e.servicos) if (s.tipo === 'HOTEL') s.estado = 'NAO_APLICAVEL';
    });
  }

  async function marcarRespostasCompletas() {
    if (readonly || ocupado || conflito || offline) return;
    alterar((d) => {
      for (const secao of registro?.secoes || []) {
        for (const checklistItem of secao.itens || []) {
          if (checklistItem.id === 'abastecimento' || d.itens[checklistItem.id]?.estado === 'NAO_APLICAVEL') continue;
          if (checklistItem.tipo === 'oleo' && !String(d.nivel_oleo || '').trim()) continue;
          d.itens[checklistItem.id] = {
            ...d.itens[checklistItem.id],
            estado: 'CONCLUIDO',
          };
        }
      }
    });
    await salvar(false);
  }

  function servico(id: string, patch: any, campos = false) {
    alterar((d) => {
      const s = d.escalas.flatMap((e: any) => e.servicos).find((x: any) => x.id === id);
      if (s) {
        if (campos) s.dados = { ...s.dados, ...patch };
        else Object.assign(s, patch);
      }
    });
  }

  const campo = (titulo: string, valor: any, onChange: (v: string) => void, tipo = 'text', placeholder?: string) => (
    <Field key={titulo} className="gap-1.5">
      <FieldLabel className="text-xs font-semibold text-muted-foreground">{titulo}</FieldLabel>
      <Input
        type={tipo}
        value={valor ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        disabled={readonly}
        className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs"
      />
    </Field>
  );

  function situacao(r: any, onChange: (v: string) => void) {
    return (
      <Select value={r.estado} disabled={readonly} onValueChange={onChange}>
        <SelectTrigger
          aria-label="Situação"
          data-estado={r.estado}
          className={cn('h-10 min-w-[165px] rounded-lg text-xs font-semibold sm:h-9', BADGE_ESTADO[r.estado] || '')}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(ROTULOS).map(([k, v]) => (
            <SelectItem key={k} value={k}>
              {v}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  function botoesEstadoRapido(estadoAtual: string | undefined, onChange: (v: string) => void) {
    return (
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Situação do item">
        {ROTULOS_CURTOS.map((op) => {
          const ativo = (estadoAtual || 'PENDENTE') === op.id;
          const handleClick = (e: React.MouseEvent) => {
            onChange(op.id);
            // Efeito click-burst: mudar fundo temporariamente
            const el = e.currentTarget as HTMLElement;
            el.style.transition = 'background 0.15s';
            el.style.background = 'rgba(255,255,255,0.1)';
            setTimeout(() => { el.style.background = ''; }, 150);
          };
          return (
            <button
              key={op.id}
              type="button"
              disabled={readonly}
              aria-pressed={ativo}
              onClick={handleClick}
              className={cn(
                'inline-flex min-h-[38px] items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition-colors sm:min-h-[34px]',
                ativo
                  ? op.id === 'CONCLUIDO'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : op.id === 'NAO_APLICAVEL'
                      ? 'border-border bg-secondary text-foreground'
                      : op.id === 'EM_ANDAMENTO'
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {op.id === 'CONCLUIDO' && ativo && <Check size={13} className="mr-1" />}
              {op.label}
            </button>
          );
        })}
      </div>
    );
  }

  function selecionar(s: any, id: string, lista = opcoes) {
    if (!id) return;
    const hotel = s.tipo === 'HOTEL';
    const x = hotel
      ? lista.hoteis.find((itemH: any) => itemH.id === id)
      : lista.fornecedores.find((itemF: any) => `${itemF.origem}:${itemF.id}` === id);
    if (!x) return;
    const dadosCopiados: any = {
      nome: x.nome,
      telefone: x.telefone_reservas || x.telefone || '',
      email: x.email || x.email_comercial || '',
      endereco: x.endereco || '',
      cidade: x.cidade || x.nome_cidade || '',
      contato: x.contato || '',
      icao: x.codigo_icao || '',
      cadastro_copiado_em: new Date().toISOString(),
    };
    if (hotel) {
      Object.assign(dadosCopiados, {
        preco_single: String(x.preco_single ?? ''),
        preco_duplo: String(x.preco_duplo ?? ''),
        cafe_estado: x.cafe?.estado || 'A_CONFIRMAR',
        cafe_valor: x.cafe?.valor || '',
        cafe_oferece: x.cafe?.oferece ? 'SIM' : '',
      });
    } else {
      const k: any = { GPU: 'gpu', TRANSFER: 'transfer', AR_CONDICIONADO: 'ar_condicionado', HANGAR: 'pernoite' };
      const v = x[k[s.tipo]];
      if (k[s.tipo]) {
        dadosCopiados.disponibilidade = v === 'NAO' ? 'Não disponível' : v ? 'Disponível' : 'Não informado';
        dadosCopiados.valor = ['SIM', 'NAO'].includes(v) ? '' : String(x[`valor_${k[s.tipo]}`] || v || '');
        if (dadosCopiados.valor === 'GRATUITO') dadosCopiados.valor = 'Gratuito';
      }
      if (s.tipo === 'COMBUSTIVEL') {
        Object.assign(dadosCopiados, {
          nome_fornecedor: String(x.nome || ''),
          codigo_icao: String(x.codigo_icao || ''),
          pessoa_contato: String(x.contato || ''),
          telefone: String(x.telefone || ''),
          preco_jet: String(x.preco_jet ?? ''),
          preco_avgas: String(x.preco_avgas ?? ''),
        });
      }
    }
    alterar((d) => {
      const esc = d.escalas.find((e: any) => e.servicos.some((v: any) => v.id === s.id));
      const serv = esc?.servicos.find((v: any) => v.id === s.id);
      if (!serv) return;
      if (serv.cadastro_id !== x.id && serv.estado === 'CONCLUIDO') serv.estado = 'EM_ANDAMENTO';
      serv.cadastro_id = x.id;
      serv.origem = hotel ? 'hotel' : x.origem;
      serv.dados = { ...serv.dados, ...dadosCopiados };
      if (s.tipo === 'HANGAR') {
        for (const [tipo, k] of Object.entries({ GPU: 'gpu', TRANSFER: 'transfer', AR_CONDICIONADO: 'ar_condicionado' })) {
          const v = esc.servicos.find((sv: any) => sv.tipo === tipo);
          if (v && !v.cadastro_id) {
            v.cadastro_id = x.id;
            v.origem = x.origem;
            v.dados = {
              ...v.dados,
              ...dadosCopiados,
              disponibilidade: x[k] === 'NAO' ? 'Não disponível' : x[k] ? 'Disponível' : 'Não informado',
              valor: ['SIM', 'NAO'].includes(x[k]) ? '' : String(x[`valor_${k}`] || x[k] || ''),
            };
          }
        }
      }
    });
  }

  async function cadastrarHotelHangar() {
    const cadastro = novoCadastro;
    if (!cadastro?.nome.trim() || readonly || ocupado || offline) return;
    await acao('cadastro', async () => {
      const comum = { nome: cadastro.nome.trim(), cidade: cadastro.cidade.trim(), telefone: cadastro.telefone.trim(), email: cadastro.email.trim(), endereco: cadastro.endereco.trim() };
      const salvo = await api.json(cadastro.tipo === 'HOTEL' ? '/api/sharebrasil/hoteis' : '/api/sharebrasil/contatos',
        cadastro.tipo === 'HOTEL' ? comum : { ...comum, empresa: comum.nome, categoria: 'HANGAR', categoria_tipo: 'HANGAR', codigo_icao: cadastro.icao.trim().toUpperCase() });
      const atualizadas = await api.json(`${root}/opcoes`);
      setOpcoes(atualizadas);
      const serv = ref.current?.escalas.flatMap((e: any) => e.servicos).find((v: any) => v.id === cadastro.servicoId);
      if (serv) selecionar(serv, cadastro.tipo === 'HOTEL' ? String(salvo.id) : `agenda:${salvo.id}`, atualizadas);
      setNovoCadastro(null);
      setAviso('Cadastro criado e selecionado no checklist.');
    });
  }

  function formularioCadastro(tipo: 'HOTEL'|'HANGAR') {
    if (!novoCadastro || novoCadastro.tipo !== tipo) return null;
    return <div className="space-y-3 rounded-xl border border-border bg-card p-3">
      <h5 className="text-sm font-bold">{tipo === 'HOTEL' ? 'Cadastrar hotel' : 'Cadastrar hangar / FBO'}</h5>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['nome','cidade','telefone','email','endereco', ...(tipo === 'HANGAR' ? ['icao'] : [])] as const).map(k => {
          const chave = k as 'nome'|'cidade'|'telefone'|'email'|'endereco'|'icao';
          return campo(({nome:'Nome *',cidade:'Cidade',telefone:'Telefone',email:'E-mail',endereco:'Endereço',icao:'ICAO'})[chave], novoCadastro[chave], v => setNovoCadastro(atual => atual ? {...atual,[chave]:v} : null));
        })}
      </div>
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={!!ocupado || readonly || offline || !novoCadastro.nome.trim()} onClick={()=>void cadastrarHotelHangar()}>Salvar cadastro</Button><Button type="button" variant="outline" disabled={!!ocupado} onClick={()=>setNovoCadastro(null)}>Cancelar</Button></div>
    </div>;
  }

  async function cadastrarFornecedor() {
    if (!novoFornecedor?.nome_fornecedor?.trim()) return;
    await acao('fornecedor', async () => {
      const salvo = await api.json('/api/interno/abastecimentos/fornecedores', {
        nome_cidade: novoFornecedor.nome_cidade || '',
        codigo_icao: novoFornecedor.codigo_icao || '',
        nome_fornecedor: novoFornecedor.nome_fornecedor,
        pessoa_contato: novoFornecedor.pessoa_contato || '',
        telefone: novoFornecedor.telefone || '',
        preco_avgas: novoFornecedor.preco_avgas || null,
        preco_jet: novoFornecedor.preco_jet || null,
      });
      const opcoesAtualizadas = await api.json(`${root}/opcoes`);
      setOpcoes(opcoesAtualizadas);
      const f = (opcoesAtualizadas.fornecedores || []).find((x: any) => x.origem === 'combustivel' && x.id === salvo.id);
      if (f && combustivel) setCombustivel({ ...combustivel, fornecedor_id: salvo.id });
      if (f && dados?.escalas) {
        const serv = dados.escalas
          .flatMap((e: any) => e.servicos)
          .find((x: any) => x.tipo === 'COMBUSTIVEL' && x.id === `${eAtual.id}:COMBUSTIVEL`);
        if (serv) selecionar(serv, `combustivel:${salvo.id}`);
      }
      setNovoFornecedor(null);
      setAviso('Fornecedor cadastrado. Os dados podem ser editados neste checklist.');
    });
  }

  async function acao(tipo: string, fn: () => Promise<void>) {
    if (busy.current || readonly) return;
    if (dirty.current && !(await salvar())) return;
    busy.current = true;
    setOcupado(tipo);
    setErro('');
    try {
      await fn();
    } catch (e) {
      if (vivo.current) setErro(mensagemErro(e));
    } finally {
      busy.current = false;
      if (vivo.current) setOcupado('');
    }
  }

  async function anexar(s: any, file: File) {
    if (!file.size || file.size > 10 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErro(mensagens.anexo_invalido);
      return;
    }
    await acao('anexo', async () => {
      const f = new FormData();
      f.append('arquivo', file);
      f.append('servico_id', s.id);
      await api.enviar(`${root}/anexos`, f);
      const r = await api.json(root);
      aplicar(r);
      setAviso('Comprovante anexado.');
    });
  }

  const hospedesDoServico = (s: any) => {
    try {
      const parsed = JSON.parse(s.dados?.hospedes_json || 'null');
      if (Array.isArray(parsed)) return parsed.filter((x: any) => x && (x.nome || x.cpf));
    } catch {}
    const nomes = String(s.dados?.hospedes || '').split(/\n+/).map((x: string) => x.trim()).filter(Boolean);
    if (nomes.length) return nomes.map((nome) => ({ nome, cpf: '' }));
    return [
      ['piloto', registro?.voo?.piloto_nome, registro?.voo?.piloto_cpf, registro?.voo?.piloto_telefone],
      ['copiloto', registro?.voo?.copiloto_nome, registro?.voo?.copiloto_cpf, registro?.voo?.copiloto_telefone],
    ].filter(([, nome]) => nome).map(([id, nome, cpf, telefone]) => ({ id, nome, cpf: cpf || '', telefone: telefone || '' }));
  };

  const salvarHospedes = (s: any, lista: any[]) => {
    const validos = lista.map((x) => ({ id: x.id || undefined, nome: String(x.nome || '').trim(), cpf: String(x.cpf || '').trim(), telefone: String(x.telefone || '').trim() })).filter((x) => x.nome || x.cpf);
    servico(s.id, { hospedes_json: JSON.stringify(validos), hospedes: validos.map((x) => [x.nome, x.cpf].filter(Boolean).join(' — ')).join('\n'), quantidade_hospedes: String(validos.length) }, true);
  };

  const limparCadastro = (s: any) => {
    servico(s.id, { cadastro_id: '', origem: '' });
    servico(s.id, { nome: '', telefone: '', email: '', endereco: '', cidade: '', icao: '', cadastro_copiado_em: '' }, true);
  };

  async function reservar(s: any) {
    await acao('reserva', async () => {
      const assinatura = JSON.stringify([
        s.cadastro_id,
        s.dados,
        s.observacao === 'Solicitação enviada; aguardando confirmação do hotel.' ? '' : s.observacao,
      ]);
      const cacheKey = `${cache.current}:reserva:${s.id}`;
      let req = reqEmail.current[s.id];
      try {
        req = req || JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      } catch {}
      if (!req || req.assinatura !== assinatura) req = { assinatura, id: crypto.randomUUID() };
      reqEmail.current[s.id] = req;
      sessionStorage.setItem(cacheKey, JSON.stringify(req));
      const lista = hospedesDoServico(s);
      const qtd = Number(s.dados.quantidade_hospedes || lista.length || 0);
      if (!s.dados.checkin || !s.dados.checkout || s.dados.checkout <= s.dados.checkin || !lista.length || !Number.isInteger(qtd) || qtd < 1 || !s.dados.telefone_hospede) {
        throw new Error('reserva_incompleta');
      }
      const linhas = [
        'Olá,', '', 'Solicitamos a reserva de hospedagem abaixo:',
        `Hotel: ${s.dados.nome || 'Não informado'}`,
        `Voo: ${registro.voo.numero_voo || 'Não informado'} · Destino: ${eHotel?.icao || eHotel?.cidade || 'Não informado'}`,
        `Check-in: ${dataBR(s.dados.checkin)} · Check-out: ${dataBR(s.dados.checkout)}`,
        `Tipo de quarto: ${s.dados.tipo_quarto || 'Não informado'} · Quartos: ${s.dados.quartos || '1'}`,
        `Hóspedes (${qtd}):`, ...lista.map((x: any) => `- ${x.nome}${x.cpf ? ` — CPF: ${x.cpf}` : ''}`),
        `Telefone para contato: ${s.dados.telefone_hospede}`,
        `Café da manhã: ${CAFES[s.dados.cafe_estado] || 'A confirmar'}`,
        s.dados.observacoes ? `Observações: ${s.dados.observacoes}` : '', '',
        'Favor confirmar disponibilidade, tarifa e condições da reserva.', 'Atenciosamente,', 'Share Brasil',
      ].filter(Boolean).join('\n');
      const rascunho = { s: clone(s), escalaId: eHotel.id, requisicaoId: req.id, assinatura, destinatario: s.dados.email || '', assunto: `Solicitação de reserva — ${s.dados.nome || 'Hotel'} — Voo ${registro.voo.numero_voo || ''}`, mensagem: linhas };
      emailReservaRef.current = rascunho;
      setEmailReserva(rascunho);
    });
  }

  async function confirmarReservaEmail(emailId: string) {
    const p = emailReservaRef.current || emailReserva;
    if (!p) return;
    try {
      await api.json(`${root}/reservar-hotel/confirmar`, { requisicao_id: p.requisicaoId, escala_id: p.escalaId, servico_id: p.s.id, versao: atual.current.versao, email_id: emailId, destinatario: p.destinatario, assunto: p.assunto, mensagem: p.mensagem });
      const r = await api.json(root);
      aplicar(r);
      servico(p.s.id, { estado: 'EM_ANDAMENTO', observacao: 'Solicitação enviada; aguardando confirmação do hotel.' });
      emailReservaRef.current = null;
      setEmailReserva(null);
      setAviso('Solicitação enviada. A confirmação do hotel continua pendente.');
    } catch (e) { setErro(mensagemErro(e)); }
  }

  async function briefing() {
    if (busy.current || offline || conflitando.current || downloadAtivo.current || !atual.current) return;
    if (dirty.current && !(await salvar())) return;
    busy.current = true;
    setOcupado('pdf');
    setErro('');
    try {
      const emitido = await api.json(`${root}/emitir`, { versao: atual.current.versao });
      await baixar(`${root}/pdf?versao=${emitido.versao}`, `briefing-v${emitido.versao}.pdf`);
    } catch (e) {
      if (vivo.current) setErro(mensagemErro(e));
    } finally {
      busy.current = false;
      if (vivo.current) setOcupado('');
    }
  }

  async function baixar(path: string, nome: string) {
    if (downloadAtivo.current) return;
    downloadAtivo.current = path;
    setDownloadAtual(path);
    try {
      const blob = await api.arquivo(path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      downloadAtivo.current = null;
      setDownloadAtual(null);
    }
  }

  async function registrarCombustivel() {
    const local = combustivel?.escala_id;
    if (!local || !dados?.escalas?.some((e: any) => e.id === local)) return;
    if (
      combustivel.arquivo &&
      (!combustivel.arquivo.size ||
        combustivel.arquivo.size > 10 * 1024 * 1024 ||
        !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(combustivel.arquivo.type))
    ) {
      setErro(mensagens.anexo_invalido);
      return;
    }
    await acao('combustivel', async () => {
      const r = await api.json(`${root}/abastecimento-realizado`, {
        ...combustivel,
        escala_id: local,
      });
      if (combustivel.arquivo) {
        const f = new FormData();
        f.append('arquivo', combustivel.arquivo);
        f.append('tipo', 'comanda');
        await api.enviar(`/api/interno/abastecimentos/${r.id}/arquivo`, f);
      }
      const novo = await api.json(root);
      aplicar(novo);
      const salvo = clone(novo.dados);
      if (local === eOrigem?.id) salvo.itens.abastecimento = { ...salvo.itens.abastecimento, estado: 'CONCLUIDO', observacao: '' };
      const serv = salvo.escalas.find((e: any) => e.id === local)?.servicos.find((s: any) => s.tipo === 'COMBUSTIVEL');
      if (serv) { serv.estado = 'CONCLUIDO'; serv.observacao = ''; }
      const atualizado = await api.json(root, { versao: novo.versao, dados: salvo });
      aplicar({ ...novo, ...atualizado });
      aoSalvar?.();
      setCombustivel(null);
      setAviso(r.repetido ? 'Este abastecimento já está registrado.' : 'Abastecimento realizado registrado.');
    });
  }

  if (!registro || !dados) {
    return (
      <section className="pv flex flex-col items-center justify-center gap-3 py-10 text-center" data-escuro={escuro}>
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <p role="status" className="text-sm text-muted-foreground">
          {erro || 'Carregando preparação do voo…'}
        </p>
        {erro && (
          <Button type="button" variant="outline" onClick={() => void carregar()}>
            Tentar novamente
          </Button>
        )}
      </section>
    );
  }

  const secoesAeronave = (registro.secoes || []).filter((s: any) => s.segmento === 'aeronave');
  const etapaSelecionada = secoesAeronave.find((s: any) => s.id === etapaId) || secoesAeronave[0] || null;
  const secoesTripulacao = (registro.secoes || []).filter((s: any) => s.segmento === 'tripulacao');

  const servicoOpcionalNaoSolicitado = (s: any) => s.tipo === 'COMBUSTIVEL' && s.estado === 'PENDENTE' && !s.cadastro_id && !s.observacao?.trim() && !s.dados?.nome_fornecedor;
  const totalItensCheck = Object.keys(dados.itens || {}).length;
  const resolvidosCheck = Object.values(dados.itens || {}).filter((x: any) => resolvido(x)).length;

  const pendenciasDetalhadas: any[] = [
    ...Object.entries(dados.itens)
      .filter(([, r]: any) => !resolvido(r))
      .map(([id, r]: any) => {
        const sec = registro.secoes.find((x: any) => x.itens.some((i: any) => i.id === id));
        const it = sec?.itens.find((i: any) => i.id === id);
        return { etapa: sec?.titulo || 'Checklist', item: it?.label || id, estado: r.estado, tipo: 'item', id };
      }),
    ...dados.escalas.flatMap((e: any, idx: number) =>
      e.servicos
        .filter((s: any) => !['PLANO_VOO', 'METEO_NOTAM', 'BALIZAMENTO'].includes(s.tipo) && !(s.tipo === 'HOTEL' && dados.itens.reservas?.estado === 'NAO_APLICAVEL') && !servicoOpcionalNaoSolicitado(s) && !resolvido(s))
        .map((s: any) => ({
          etapa: `${papelAerodromo(e, idx, dados.escalas.length)} · ${e.icao || e.cidade || 'Aeródromo'}`,
          item: registro.tipos_servico.find((t: any) => t.id === s.tipo)?.nome || s.tipo,
          estado: s.estado,
          tipo: 'servico',
          id: s.id,
        })),
    ),
    ...dados.escalas.flatMap((e: any, idx: number) =>
      e.servicos
        .filter(
          (s: any) =>
            s.tipo === 'HOTEL' && dados.itens.reservas?.estado !== 'NAO_APLICAVEL' &&
            s.estado === 'CONCLUIDO' &&
            !['INCLUIDO', 'A_PARTE', 'NAO_OFERECE'].includes(s.dados.cafe_estado),
        )
        .map((s: any) => ({
          etapa: `${papelAerodromo(e, idx, dados.escalas.length)} · ${e.icao || e.cidade || 'Aeródromo'}`,
          item: `${registro.tipos_servico.find((t: any) => t.id === s.tipo)?.nome || 'Hotel'} · situação do café da manhã`,
          estado: 'A_CONFIRMAR',
          tipo: 'cafe',
          id: s.id,
        })),
    ),
    ...(!String(dados.nivel_oleo || '').trim()
      ? [{ etapa: 'Aeronave', item: 'Nível de óleo LH / RH', estado: 'PENDENTE', tipo: 'oleo' }]
      : []),
  ];

  const pendencias = pendenciasDetalhadas.length;
  const servicoPorId = (id: string) => dados.escalas.flatMap((e: any) => e.servicos).find((s: any) => s.id === id);
  const atualizarPendencia = (p: any, patch: any) => (p.tipo === 'item' ? item(p.id, patch) : servico(p.id, patch));

  const itensOrdenados = (sec: any) => {
    const ordem = dados.ordem_checklist?.[sec.id];
    if (!Array.isArray(ordem)) return sec.itens;
    const posicao = new Map(ordem.map((id: string, index: number) => [id, index]));
    return [...sec.itens].sort(
      (a: any, b: any) =>
        (posicao.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (posicao.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  };

  const reordenarItens = (secId: string, itens: any[]) =>
    alterar((d) => {
      d.ordem_checklist = { ...(d.ordem_checklist || {}), [secId]: itens.map((i) => i.id) };
    });

  const statusPreparacao = registro.finalizado_em
    ? pendencias
      ? `Finalizada · ${pendencias} pendência(s)`
      : 'Preparação finalizada'
    : `${resolvidosCheck}/${totalItensCheck} verificados`;

  const hotelServico = eHotel?.servicos?.find((s: any) => s.tipo === 'HOTEL');
  const hangarServico = eHotel?.servicos?.find((s: any) => s.tipo === 'HANGAR');
  const outrosServicosEscala = (eAtual?.servicos || []).filter(
    (s: any) =>
      !['PLANO_VOO', 'METEO_NOTAM', 'HOTEL', 'HANGAR', 'GPU', 'AR_CONDICIONADO', 'TRANSFER', 'BALIZAMENTO', 'COMBUSTIVEL'].includes(
        s.tipo,
      ),
  );

  const coordenacaoItens = (() => {
    const existentes = secoesTripulacao.flatMap((s: any) => s.itens);
    const porId = (id: string) => existentes.find((i: any) => i.id === id);
    const idsOrdenados = ['plano_voo', 'notam', 'comissaria', 'ipads', 'cartoes', 'documentacao_aeronave'];
    const baseItens = idsOrdenados
      .map((id) => porId(id))
      .filter(Boolean)
      .map((i: any) => ({
        id: i.id,
        label: i.label,
        record: dados.itens[i.id],
      }));
    const extras = existentes
      .filter((i: any) => !idsOrdenados.includes(i.id) && i.id !== 'reservas')
      .map((i: any) => ({
        id: i.id,
        label: i.label,
        record: dados.itens[i.id],
      }));
    return [...baseItens, ...extras];
  })();

  const seletorAerodromo = (labelTexto = 'Aeródromo do voo') =>
    dados.escalas?.length ? (
      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-secondary/35 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">{labelTexto}</p>
          <p className="text-xs text-muted-foreground">
            {eAtual
              ? `${papelAerodromoAtual}: ${eAtual.icao || 'Sem ICAO'}${eAtual.cidade ? ` · ${eAtual.cidade}` : ''}`
              : 'Selecione origem ou destino'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dados.escalas.map((esc: any) => {
            const idx = dados.escalas.findIndex((e: any) => e.id === esc.id);
            const ativa = esc.id === eAtual?.id;
            const papel = papelAerodromo(esc, idx, dados.escalas.length);
            return (
              <button
                key={esc.id}
                type="button"
                onClick={() => { setEscala(esc.id); setCombustivel(null); }}
                aria-pressed={ativa}
                className={cn(
                  'inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors',
                  ativa
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-secondary',
                )}
              >
                <span className={cn('text-[11px] font-medium', ativa ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
                  {papel}:
                </span>
                <span className="font-mono font-bold">{esc.icao || 'Definir'}</span>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const marcarSemAbastecimento = (local: any) => alterar((d) => {
    const observacao = `Não houve abastecimento em ${local.icao || 'neste local'}.`;
    if (local.id === eOrigem?.id) d.itens.abastecimento = { ...d.itens.abastecimento, estado: 'NAO_APLICAVEL', observacao };
    const s = d.escalas.find((e: any) => e.id === local.id)?.servicos.find((x: any) => x.tipo === 'COMBUSTIVEL');
    if (s) Object.assign(s, { estado: 'NAO_APLICAVEL', observacao });
    setCombustivel(null);
  });

  const confirmarAbastecimentoExistente = (local: any) => alterar((d) => {
    if (local.id === eOrigem?.id) d.itens.abastecimento = { ...d.itens.abastecimento, estado: 'CONCLUIDO', observacao: '' };
    const s = d.escalas.find((e: any) => e.id === local.id)?.servicos.find((x: any) => x.tipo === 'COMBUSTIVEL');
    if (s) Object.assign(s, { estado: 'CONCLUIDO', observacao: '' });
  });

  const renderAbastecimento = (local: any) => {
    if (!local) return null;
    const abastecimentosLocal = (registro.abastecimentos || []).filter((a: any) => a.escala_id === local.id || (!a.escala_id && a.local === local.icao));
    return (
          <div className="space-y-4 rounded-xl border border-border bg-secondary/20 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-bold text-foreground">Abastecimento {local.id === eOrigem?.id ? "na origem" : "no destino"} · {local.icao}</h4>
                <p className="text-xs text-muted-foreground">
                  Lance os litros, comanda e nota fiscal após o reabastecimento.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {abastecimentosLocal.length > 0 && !readonly && (
                  (local.id === eOrigem?.id && dados.itens.abastecimento?.estado !== 'CONCLUIDO') ||
                  local.servicos?.find((s: any) => s.tipo === 'COMBUSTIVEL')?.estado !== 'CONCLUIDO'
                ) && <Button type="button" variant="outline" onClick={() => confirmarAbastecimentoExistente(local)}>Confirmar registro existente</Button>}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => marcarSemAbastecimento(local)}
                  disabled={readonly || abastecimentosLocal.length > 0}
                  className="h-9 text-xs"
                >
                  Não aplicado
                </Button>
                {!readonly &&
                  combustivel?.escala_id !== local.id &&
                  abastecimentosLocal.length === 0 && (
                    <Button
                      type="button"
                      onClick={() =>
                        setCombustivel({
                          escala_id: local.id,
                          data: hoje(),
                          tipo_combustivel: 'Jet A-1',
                          litros: '',
                          valor_unitario: '',
                          desconto: '0',
                          numero_comanda: '',
                          numero_nf: '',
                          fornecedor_id: local?.servicos?.find((s: any) => s.tipo === 'COMBUSTIVEL')?.cadastro_id || '',
                        })
                      }
                      className="h-9 gap-1.5 text-xs"
                    >
                      <Plus size={14} />
                      Registrar abastecimento
                    </Button>
                  )}
              </div>
            </div>

            {abastecimentosLocal.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {abastecimentosLocal.map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg border border-border bg-card p-3 text-xs">
                    <div>
                      <strong className="font-mono text-foreground">{a.local}</strong>
                      <span className="ml-2 text-muted-foreground">{dataBR(a.data)}</span>
                    </div>
                    <span className="font-mono font-bold text-foreground">
                      {a.litros} L · R$ {a.valor_unitario}/L
                    </span>
                  </div>
                ))}
              </div>
            )}

            {combustivel?.escala_id === local.id && (
              <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {campo('Data', combustivel.data, (v) => setCombustivel({ ...combustivel, data: v }), 'date')}
                  {campo('Combustível', combustivel.tipo_combustivel, (v) =>
                    setCombustivel({ ...combustivel, tipo_combustivel: v }),
                  )}
                  <Field className="gap-1.5">
                    <FieldLabel className="text-xs font-semibold text-muted-foreground">Fornecedor</FieldLabel>
                    <Select
                      value={combustivel.fornecedor_id || '__NONE__'}
                      onValueChange={(v) => setCombustivel({ ...combustivel, fornecedor_id: v === '__NONE__' ? '' : v })}
                    >
                      <SelectTrigger aria-label="Fornecedor" className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">Selecione</SelectItem>
                        {opcoes.fornecedores
                          .filter((f: any) => f.categoria === 'COMBUSTIVEL' && Boolean(f.id))
                          .map((f: any) => (
                            <SelectItem key={f.origem + f.id} value={String(f.id)}>
                              {f.nome} · {f.codigo_icao}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  {(['litros', 'valor_unitario', 'desconto', 'numero_comanda', 'numero_nf'] as const).map((k) =>
                    campo(
                      {
                        litros: 'Litros abastecidos',
                        valor_unitario: 'Valor por litro',
                        desconto: 'Desconto',
                        numero_comanda: 'Comanda',
                        numero_nf: 'Nota fiscal',
                      }[k],
                      combustivel[k],
                      (v) => setCombustivel({ ...combustivel, [k]: v }),
                      ['litros', 'valor_unitario', 'desconto'].includes(k) ? 'number' : 'text',
                    ),
                  )}
                  <Field className="gap-1.5">
                    <FieldLabel className="text-xs font-semibold text-muted-foreground">Comprovante</FieldLabel>
                    <Input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => setCombustivel({ ...combustivel, arquivo: e.target.files?.[0] })}
                      className="h-11 rounded-lg text-xs sm:h-10"
                    />
                  </Field>
                </div>

                {opcoes.ultimo_diario && (
                  <label className="flex items-center gap-2 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={!!combustivel.lancamento_diario_id}
                      onChange={(e) =>
                        setCombustivel({
                          ...combustivel,
                          lancamento_diario_id: e.target.checked ? opcoes.ultimo_diario.id : '',
                        })
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    Vincular ao último trecho do diário: {opcoes.ultimo_diario.origem} → {opcoes.ultimo_diario.destino} (
                    {opcoes.ultimo_diario.data})
                  </label>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={!!ocupado} onClick={() => void registrarCombustivel()} className="h-10 text-xs">
                    Salvar abastecimento realizado
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setCombustivel(null)} className="h-10 text-xs">
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>

    );
  };

  const secaoConcluida = (chave: string) => Boolean(dados.checklist_concluido?.[chave]);

  const concluirSecao = (chave: string) => {
    alterar((d) => {
      d.checklist_concluido = { ...(d.checklist_concluido || {}), [chave]: new Date().toISOString() };
    });
    setChecklistsAbertos((v) => ({ ...v, [chave]: false }));
    void salvar(false);
  };

  const reabrirSecao = (chave: string) => {
    alterar((d) => {
      delete d.checklist_concluido?.[chave];
    });
    setChecklistsAbertos((v) => ({ ...v, [chave]: false }));
  };

  const renderPerguntas = (itens: any[], chave: string, passosPersonalizados?: MultiStepStep[]) => {
    const opcoesResposta = [
      { value: 'CONCLUIDO', label: 'Sim, conferido' },
      { value: 'NAO_REALIZADO', label: 'Não realizado' },
      { value: 'EM_ANDAMENTO', label: 'Em andamento' },
      { value: 'NAO_APLICAVEL', label: 'Não se aplica' },
      { value: 'PENDENTE', label: 'Deixar pendente' },
    ];
    const respostaDe = (i: any) => {
      const r = dados.itens[i.id];
      return r?.estado && r.estado !== 'PENDENTE' ? r.estado : r?.observacao ? 'PENDENTE' : '';
    };
    const respondida = (i: any) => (i.id === 'abastecimento' ? resolvido(dados.itens[i.id]) : Boolean(respostaDe(i)));
    const valores: Record<string, string> = Object.fromEntries(
      itens.flatMap((i) => [
        [`estado-${i.id}`, respostaDe(i)],
        [`observacao-${i.id}`, dados.itens[i.id]?.observacao || ''],
      ]),
    );
    const nivelOleoPendente = !String(dados.nivel_oleo || '').trim();
    const faltantes: Array<{ label: string }> = passosPersonalizados
      ? passosPersonalizados.filter((p) => !p.answered).map((p) => ({ label: p.title }))
      : itens.filter((i) => !respondida(i));
    const concluida = secaoConcluida(chave);
    const expandida = Boolean(checklistsAbertos[chave]);
    const steps: MultiStepStep[] = passosPersonalizados
      ? passosPersonalizados.map((p, indice) => ({
          ...p,
          canAdvance: indice === passosPersonalizados.length - 1 ? faltantes.length === 0 : undefined,
        }))
      : itens.map((i, indice) => {
      const r = dados.itens[i.id];
      const ultima = indice === itens.length - 1;
      const answered = resolvido(r);
      const description = r?.responsavel ? `Última atualização: ${r.responsavel} · ${momento(r.atualizado_em)}` : undefined;
      if (i.id === 'abastecimento') {
        return { id: i.id, title: i.label, description, answered, content: renderAbastecimento(eOrigem), canAdvance: ultima ? faltantes.length === 0 : resolvido(r), fields: [] };
      }
      const oleo = i.tipo === 'oleo';
      return {
        id: i.id,
        title: i.label,
        description,
        answered,
        canAdvance: ultima ? faltantes.length === 0 : undefined,
        content: oleo ? campo('Nível de óleo LH / RH', dados.nivel_oleo, (v) => alterar((d) => { d.nivel_oleo = v; })) : undefined,
        fields: [
          {
            id: `estado-${i.id}`,
            type: 'choice',
            label: 'Resposta',
            required: true,
            options: opcoesResposta.map((o) => ({ ...o, disabled: oleo && o.value === 'CONCLUIDO' && nivelOleoPendente })),
          },
          { id: `observacao-${i.id}`, type: 'textarea', label: 'Observação', placeholder: 'Observação ou motivo (opcional)' },
        ],
      };
    });

    const formulario = (
      <MultiStepForm
        key={chave}
        steps={steps}
        values={valores}
        onValuesChange={(next) => alterar((d) => {
          for (const i of itens) {
            if (i.id === 'abastecimento') continue;
            const estadoNovo = next[`estado-${i.id}`];
            const obsNova = next[`observacao-${i.id}`];
            if (estadoNovo === valores[`estado-${i.id}`] && obsNova === valores[`observacao-${i.id}`]) continue;
            const estado = estadoNovo || d.itens[i.id]?.estado || 'PENDENTE';
            d.itens[i.id] = { ...d.itens[i.id], estado, observacao: obsNova || (estado === 'PENDENTE' ? 'Pendente de conferência' : '') };
          }
        })}
        onBeforeNext={async () => !dirty.current || Boolean(await salvar(false))}
        onComplete={() => concluirSecao(chave)}
        initialStep={Math.max(0, passosPersonalizados ? steps.findIndex((s) => !s.answered) : itens.findIndex((i) => !respondida(i)))}
        readOnly={readonly || concluida}
        nextLabel="Próxima pergunta"
        backLabel="Pergunta anterior"
        submitLabel={`Concluir ${chave === 'coordenacao' ? 'coordenação' : chave === 'destino' ? 'destino' : 'aeronave'}`}
        restartLabel="Revisar perguntas"
        successTitle="Etapa revisada"
        successDescription="As respostas desta etapa foram salvas."
        className="max-w-none gap-4 border-0 bg-transparent p-0 shadow-none sm:p-0"
      />
    );

    if (concluida) {
      const cabecalho = (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>Checklist concluído</span>
            <span className="text-xs font-normal text-muted-foreground">{momento(dados.checklist_concluido[chave])}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={expandida}
              onClick={() => setChecklistsAbertos((v) => ({ ...v, [chave]: !expandida }))}
              className="gap-1.5"
            >
              <ChevronDown size={14} aria-hidden="true" className={cn('transition-transform', expandida && 'rotate-180')} />
              {expandida ? 'Recolher respostas' : 'Ver respostas'}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={readonly} onClick={() => reabrirSecao(chave)}>
              Reabrir
            </Button>
          </div>
        </div>
      );
      return expandida ? (
        <div className="space-y-4">
          {cabecalho}
          {formulario}
        </div>
      ) : cabecalho;
    }

    return (
      <>
        {faltantes.length > 0 && (
          <p role="status" className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
            Faltam {faltantes.length} pergunta(s) para concluir: {faltantes.map((i) => i.label).join(', ')}.
          </p>
        )}
        {formulario}
      </>
    );
  };

  return (
    <section className="pv space-y-5" data-escuro={escuro}>
      {/* Cabeçalho compacto de status da preparação */}
      <header className="flex flex-col gap-3 border-b border-border pt-0 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-foreground">Preparação e Check pré-voo</h3>
            <AnimatedBadge size="sm" status={pendencias > 0 ? "warning" : registro.finalizado_em ? "success" : "info"} contentKey={statusPreparacao}>{statusPreparacao}</AnimatedBadge>
          </div>
          <p className="text-xs text-muted-foreground" role="status">
            {offline
              ? `Modo offline · dados de ${momento(registro.atualizado_em) || 'última consulta'}`
              : ocupado === 'salvar'
                ? 'Salvando alterações…'
                : sujo
                  ? 'Alterações pendentes de sincronização automática'
                  : `Sincronizado · versão ${registro.versao}${registro.atualizado_por_nome ? ` · ${registro.atualizado_por_nome}` : ''}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!abaUnica && <Button
            type="button"
            variant="outline"
            onClick={() => void briefing()}
            disabled={!!ocupado || !!conflito || offline}
            className="h-10 gap-2 rounded-lg text-xs font-semibold"
          >
            {ocupado === 'pdf' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
            Briefing PDF
          </Button>}
          <Button
            type="button"
            variant="outline"
            aria-label="Marcar respostas como completas"
            onClick={() => void marcarRespostasCompletas()}
            disabled={readonly || sujo || !!ocupado || !!conflito || offline || resolvidosCheck >= totalItensCheck}
            className="h-10 gap-2 rounded-lg px-3 text-xs font-semibold"
          >
            <CheckCheck size={15} />
            <span>Marcar tudo como completo</span>
          </Button>
        </div>
      </header>

      {erro && <AnimatedBadge status="danger" size="md" className="mb-3 max-w-full whitespace-normal" role="alert" contentKey={erro}>{erro}</AnimatedBadge>}
      {aviso && <AnimatedBadge status="info" size="md" className="mb-3 max-w-full whitespace-normal" role="status" contentKey={aviso}>{aviso}</AnimatedBadge>}
      {conflito && (
        <div className="mb-3 space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs" role="alert">
          <AnimatedBadge status="warning" size="sm">Conflito de alterações</AnimatedBadge>
          <p className="font-semibold text-amber-900 dark:text-amber-200">
            {conflito.total} campo(s) foram alterados também por outro coordenador. Campos diferentes já foram combinados.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => resolver('local')}>
              Manter minhas alterações
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => resolver('remoto')}>
              Usar alterações da equipe
            </Button>
          </div>
        </div>
      )}

      <Tabs sound variant="pill" value={aba} onValueChange={(value) => {
        const proxima = normalizarAbaInicial(value);
        setAba(proxima);
        if (proxima === "resumo" && pendencias > 0) setMostrarPendencias(true);
      }} className="min-w-0">
        {!abaUnica && (
          <div className="mb-4 flex justify-center">
            <div className="w-full max-w-2xl rounded-2xl border border-border/80 bg-card p-2 shadow-sm">
              <TabsList className="mx-auto flex w-full flex-wrap items-center justify-center gap-1.5">
                {([
                  ['coordenacao', 'Coordenação', coordenacaoItens.filter((i: any) => !resolvido(i.record)).length, coordenacaoItens.length],
                  ['aeronave', 'Aeronave', secoesAeronave.reduce((total: number, sec: any) => total + sec.itens.filter((i: any) => !resolvido(dados.itens[i.id])).length, 0) + (!String(dados.nivel_oleo || '').trim() ? 1 : 0), secoesAeronave.reduce((total: number, sec: any) => total + sec.itens.length, 0) + 1],
                  ['resumo', 'Pendências', pendencias, Math.max(1, pendencias)],
                ] as const).map(([id, label, faltam, total]) => {
                  const concluidaAba =
                    id === 'coordenacao'
                      ? secaoConcluida('coordenacao')
                      : id === 'aeronave' && secoesAeronave.length > 0 && secoesAeronave.every((s: any) => secaoConcluida(s.id));
                  const corStatus =
                    id === 'resumo'
                      ? faltam === 0 ? 'bg-emerald-500' : 'bg-blue-500'
                      : concluidaAba
                        ? 'bg-emerald-500'
                        : faltam < total
                          ? 'bg-orange-500'
                          : 'bg-amber-400';
                  return (
                    <TabsTrigger key={id} value={id} className="gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold">
                      <span className={cn("size-2 shrink-0 rounded-full", corStatus)} aria-hidden />
                      <span>{label}</span>
                      {faltam > 0 && faltam < 100 && (
                        <span className="grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
                          {faltam}
                        </span>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
          </div>
        )}
        <TabsContent value="aeronave" className="mt-4 min-w-0">
        <div className="space-y-4">
          <div role="tablist" aria-label="Etapas do checklist da aeronave" className="flex w-full flex-wrap items-start justify-center gap-2">
            {secoesAeronave.map((s: any) => {
              const ativa = etapaSelecionada?.id === s.id;
              const label = s.id === 'despachante' ? 'Check externo' : s.id === 'interno' ? 'Check interno' : 'Segurança';
              const Icon = s.id === 'despachante' ? Wrench : s.id === 'interno' ? Plane : ClipboardList;
              const concluida = secaoConcluida(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  onClick={() => { setEtapaId(s.id); setReordenandoEtapa(false); }}
                  className={cn(
                    'inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:flex-none',
                    ativa
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : concluida
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5',
                  )}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                  {concluida && <Check size={13} aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {etapaSelecionada && (
            <section className="mt-4 space-y-3" role="tabpanel" aria-label={etapaSelecionada.titulo}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-foreground">{etapaSelecionada.titulo}</h4>
                <Button type="button" variant="outline" size="sm" disabled={readonly} onClick={() => setReordenandoEtapa(v => !v)}>
                  <ArrowUpDown size={14} /> {reordenandoEtapa ? 'Concluir ordem' : 'Reordenar'}
                </Button>
              </div>
              {reordenandoEtapa ? <DragReorder items={itensOrdenados(etapaSelecionada)}
                ariaLabel={`Itens da etapa ${etapaSelecionada.titulo}`} disabled={readonly}
                label={(i: any) => i.label} onReorder={(proximos: any[]) => reordenarItens(etapaSelecionada.id, proximos)}
                renderItem={(i: any) => <span className="text-sm text-foreground">{i.label}</span>} />
                : renderPerguntas(itensOrdenados(etapaSelecionada), etapaSelecionada.id)}
            </section>
          )}
        </div>
        </TabsContent>

      {/* BLOCO 2: COORDENAÇÃO, HOTEL & SERVIÇOS DE SOLO (tudo inline, sem context menu oculto ou modal aninhado) */}
        <TabsContent value="coordenacao" className="mt-4 min-w-0">
        <div className="space-y-5">
          {seletorAerodromo('Aeródromo para apoio de solo')}

          <h4 className="text-sm font-semibold text-foreground">Documentos, plano de voo e cabine</h4>
          {renderPerguntas(coordenacaoItens, 'coordenacao')}

          {/* Card expansível inline: Reservas de Hotel (Destino) */}
          {eHotel && hotelServico && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <button
                type="button"
                onClick={() => setHotelAberto((v) => !v)}
                aria-expanded={hotelAberto}
                className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-secondary/35"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Building2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        Reservas de hotel ({eHotel.icao || eHotel.cidade || 'Destino'})
                      </span>
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                          BADGE_ESTADO[dados.itens.reservas?.estado || hotelServico.estado] || BADGE_ESTADO.PENDENTE,
                        )}
                      >
                        {ROTULOS[dados.itens.reservas?.estado || hotelServico.estado] || 'Pendente'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {dados.itens.reservas?.estado === 'NAO_APLICAVEL' || hotelServico.estado === 'NAO_APLICAVEL' ? 'Sem reserva de hotel para este voo' : hotelServico.dados?.nome
                        ? `${hotelServico.dados.nome} · Café: ${CAFES[hotelServico.dados.cafe_estado] || 'A confirmar'}`
                        : 'Selecione o hotel e envie a reserva ou anexe comprovante'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={cn('shrink-0 text-muted-foreground transition-transform', hotelAberto && 'rotate-180')}
                />
              </button>

              {hotelAberto && (
                <div className="space-y-4 border-t border-border bg-secondary/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">Situação geral da reserva</span>
                    {botoesEstadoRapido(dados.itens.reservas?.estado || 'PENDENTE', (estado) => {
                      item('reservas', { estado });
                      servico(hotelServico.id, { estado });
                    })}
                  </div>

                  {dados.itens.reservas?.estado !== 'NAO_APLICAVEL' && hotelServico.estado !== 'NAO_APLICAVEL' && (() => {
                    const hotelItems: ComboboxItem[] = opcoes.hoteis.map((h: any) => ({
                      id: String(h.id),
                      label: String(h.nome || 'Hotel'),
                      descricao: [h.cidade || h.nome_cidade, h.codigo_icao].filter(Boolean).join(' · '),
                      cidade: h.cidade || h.nome_cidade || '',
                      icao: h.codigo_icao || '',
                    }));
                    const hotelAtual = hotelItems.find((h) => h.id === String(hotelServico.cadastro_id || ''));
                    const visiveis = todos
                      ? hotelItems
                      : hotelItems.filter(
                          (h: any) => {
                            const cidadeDestino = String(eHotel.cidade || '').trim().toLocaleLowerCase();
                            const icaoDestino = String(eHotel.icao || '').trim().toLocaleLowerCase();
                            return Boolean(cidadeDestino || icaoDestino) && [h.cidade, h.icao].some((v: any) => {
                              const valor = String(v || '').trim().toLocaleLowerCase();
                              return valor && (valor === cidadeDestino || valor === icaoDestino);
                            });
                          },
                        );
                    const itensHotel =
                      hotelAtual && !visiveis.some((h: any) => h.id === hotelAtual.id) ? [hotelAtual, ...visiveis] : visiveis;
                    const tripulantes = [
                      { id: 'piloto', nome: registro.voo.piloto_nome, cpf: registro.voo.piloto_cpf || '', telefone: registro.voo.piloto_telefone || '' },
                      { id: 'copiloto', nome: registro.voo.copiloto_nome, cpf: registro.voo.copiloto_cpf || '', telefone: registro.voo.copiloto_telefone || '' },
                    ].filter((x: any) => x.nome);
                    const hospedesAtuais = hospedesDoServico(hotelServico);
                    const tripulantesSelecionados = hospedesAtuais.map((x: any) => x.id || tripulantes.find((t: any) => t.nome === x.nome)?.id).filter(Boolean);
                    const hospedesManuais = hospedesAtuais.filter((x: any) => !x.id && !tripulantes.some((t: any) => t.nome === x.nome));

                    return (
                      <div className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field className="gap-1.5 sm:col-span-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <FieldLabel className="text-xs font-semibold text-muted-foreground">
                                Hotel cadastrado
                              </FieldLabel>
                              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                                <input
                                  type="checkbox"
                                  checked={todos}
                                  onChange={(ev) => setTodos(ev.target.checked)}
                                  className="h-4 w-4 accent-primary"
                                />
                                Buscar em todas as cidades
                              </label>
                            </div>
                            <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><SearchableCombobox
                              items={itensHotel}
                              value={String(hotelServico.cadastro_id || '')}
                              onChange={(id) => id ? selecionar(hotelServico, id) : limparCadastro(hotelServico)}
                              placeholder="Selecione um hotel"
                              selectedLabel={hotelServico.dados.nome || undefined}
                              searchPlaceholder="Buscar hotel por nome, cidade ou ICAO"
                              filterItem={(it, q) =>
                                `${it.label} ${it.descricao || ''}`.toLocaleLowerCase().includes(q.toLocaleLowerCase())
                              }
                              disabled={readonly}
                              clearable
                            /></div><Button type="button" variant="outline" size="icon" aria-label="Cadastrar hotel" title="Cadastrar hotel" disabled={readonly || !!ocupado || offline} onClick={()=>setNovoCadastro({tipo:'HOTEL',servicoId:hotelServico.id,nome:'',cidade:eHotel.cidade||'',icao:eHotel.icao||'',telefone:'',email:'',endereco:''})}><Plus size={16}/></Button></div>
                            {formularioCadastro('HOTEL')}
                          </Field>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {campo('Nome do hotel', hotelServico.dados.nome, (v) =>
                            servico(hotelServico.id, { nome: v }, true),
                          )}
                          {campo(
                            'Telefone do hotel',
                            hotelServico.dados.telefone,
                            (v) => servico(hotelServico.id, { telefone: v }, true),
                            'tel',
                          )}
                          {campo(
                            'E-mail do hotel',
                            hotelServico.dados.email,
                            (v) => servico(hotelServico.id, { email: v }, true),
                            'email',
                          )}
                          {campo('Endereço', hotelServico.dados.endereco, (v) =>
                            servico(hotelServico.id, { endereco: v }, true),
                          )}
                          {campo(
                            'Check-in',
                            hotelServico.dados.checkin,
                            (v) => servico(hotelServico.id, { checkin: v }, true),
                            'date',
                          )}
                          {campo(
                            'Check-out',
                            hotelServico.dados.checkout,
                            (v) => servico(hotelServico.id, { checkout: v }, true),
                            'date',
                          )}
                          <Field className="gap-1.5">
                            <FieldLabel className="text-xs font-semibold text-muted-foreground">Tipo de quarto</FieldLabel>
                            <Select value={['Single / Individual','Casal / Duplo','Casal / individual','Triplo'].includes(hotelServico.dados.tipo_quarto) ? hotelServico.dados.tipo_quarto : hotelServico.dados.tipo_quarto ? 'Outro (escrever)' : ''} disabled={readonly} onValueChange={(v) => servico(hotelServico.id, { tipo_quarto: v === 'Outro (escrever)' ? '' : v, tipo_quarto_outro: v === 'Outro (escrever)' ? hotelServico.dados.tipo_quarto_outro || '' : '' }, true)}>
                              <SelectTrigger className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs"><SelectValue placeholder="Selecione o tipo" /></SelectTrigger>
                              <SelectContent>{['Single / Individual','Casal / Duplo','Casal / individual','Triplo','Outro (escrever)'].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                            </Select>
                          </Field>
                          {(!['Single / Individual','Casal / Duplo','Casal / individual','Triplo'].includes(hotelServico.dados.tipo_quarto) || hotelServico.dados.tipo_quarto_outro) && campo('Outro tipo de quarto', hotelServico.dados.tipo_quarto_outro, (v) => servico(hotelServico.id, { tipo_quarto: v, tipo_quarto_outro: v }, true))}
                          {campo(
                            'Quantidade de quartos',
                            hotelServico.dados.quartos,
                            (v) => servico(hotelServico.id, { quartos: v }, true),
                            'number',
                          )}
                          {campo(
                            'Quantidade de hóspedes',
                            hotelServico.dados.quantidade_hospedes,
                            (v) => servico(hotelServico.id, { quantidade_hospedes: v }, true),
                            'number',
                          )}
                          {campo(
                            'Telefone do hóspede',
                            hotelServico.dados.telefone_hospede,
                            (v) => servico(hotelServico.id, { telefone_hospede: v }, true),
                            'tel',
                          )}
                          {campo(
                            'Valor acordado (R$)',
                            hotelServico.dados.valor_acordado,
                            (v) => servico(hotelServico.id, { valor_acordado: v }, true),
                            'number',
                          )}
                          <Field className="gap-1.5">
                            <FieldLabel className="text-xs font-semibold text-muted-foreground">
                              Cobrança do valor
                            </FieldLabel>
                            <Select
                              value={hotelServico.dados.valor_acordado_tipo || 'TOTAL'}
                              disabled={readonly}
                              onValueChange={(v) => servico(hotelServico.id, { valor_acordado_tipo: v }, true)}
                            >
                              <SelectTrigger aria-label="Valor acordado" className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="PESSOA">Por pessoa</SelectItem>
                                <SelectItem value="TOTAL">Valor total da reserva</SelectItem>
                              </SelectContent>
                            </Select>
                          </Field>
                          <Field className="gap-1.5">
                            <FieldLabel className="text-xs font-semibold text-muted-foreground">Café da manhã</FieldLabel>
                            <Select
                              value={hotelServico.dados.cafe_estado || 'A_CONFIRMAR'}
                              disabled={readonly}
                              onValueChange={(v) => servico(hotelServico.id, { cafe_estado: v }, true)}
                            >
                              <SelectTrigger aria-label="Café da manhã" className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(CAFES).map(([k, v]) => (
                                  <SelectItem key={k} value={k}>
                                    {v}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                          {hotelServico.dados.cafe_estado === 'A_PARTE' &&
                            campo(
                              'Valor do café (R$)',
                              hotelServico.dados.cafe_valor,
                              (v) => servico(hotelServico.id, { cafe_valor: v }, true),
                              'number',
                            )}
                        </div>

                        <Field className="gap-1.5 sm:col-span-2">
                          <FieldLabel className="text-xs font-semibold text-muted-foreground">
                            Tripulação e hóspedes
                          </FieldLabel>
                          <MultiSelect value={tripulantesSelecionados as string[]} disabled={readonly} onValueChange={(ids) => {
                            const selecionados = ids.map((id) => tripulantes.find((t: any) => t.id === id)).filter(Boolean);
                            const adicionais = hospedesManuais;
                            salvarHospedes(hotelServico, [...selecionados, ...adicionais]);
                            const telefone = selecionados.find((x: any) => x.telefone)?.telefone;
                            if (telefone) servico(hotelServico.id, { telefone_hospede: telefone }, true);
                          }}>
                            <MultiSelectTrigger className="rounded-lg"><MultiSelectValue placeholder="Selecione a tripulação" /></MultiSelectTrigger>
                            <MultiSelectContent><MultiSelectInput showIcon placeholder="Buscar tripulante" /><MultiSelectList ariaLabel="Tripulação escalada">
                              {tripulantes.map((t: any) => <MultiSelectItem key={t.id} value={t.id} textValue={t.nome} keywords={[t.cpf, t.telefone].filter(Boolean)}>{t.nome}{t.cpf ? ` · CPF ${t.cpf}` : ''}</MultiSelectItem>)}
                              {!tripulantes.length && <MultiSelectEmpty>Nenhum tripulante vinculado.</MultiSelectEmpty>}
                            </MultiSelectList></MultiSelectContent>
                          </MultiSelect>
                          <div className="space-y-2">
                            {hospedesManuais.map((h: any, i: number) => <div key={`${i}-${h.nome}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                              <Input value={h.nome || ''} disabled={readonly} placeholder="Nome completo" onChange={(ev) => { const n = [...hospedesAtuais]; const idx = n.indexOf(h); n[idx] = { ...n[idx], nome: ev.target.value }; salvarHospedes(hotelServico, n); }} className="h-10 rounded-lg text-xs" />
                              <Input value={h.cpf || ''} disabled={readonly} placeholder="CPF (opcional)" onChange={(ev) => { const n = [...hospedesAtuais]; const idx = n.indexOf(h); n[idx] = { ...n[idx], cpf: ev.target.value }; salvarHospedes(hotelServico, n); }} className="h-10 rounded-lg text-xs" />
                              <Button type="button" variant="outline" size="icon" aria-label="Remover hóspede" disabled={readonly} onClick={() => salvarHospedes(hotelServico, hospedesAtuais.filter((x: any) => x !== h))}><X size={14} /></Button>
                            </div>)}
                            <Button type="button" variant="outline" disabled={readonly} onClick={() => salvarHospedes(hotelServico, [...hospedesAtuais, { nome: '', cpf: '' }])} className="h-9 gap-1.5 text-xs"><Plus size={14} /> Adicionar hóspede</Button>
                          </div>
                        </Field>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            disabled={readonly || !!ocupado || !hotelServico.cadastro_id}
                            onClick={() => void reservar(hotelServico)}
                            className="h-10 gap-2 text-xs font-semibold"
                          >
                            <Send size={14} />
                            Enviar solicitação de reserva
                          </Button>
                          {!readonly && (
                            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-secondary">
                              <Paperclip size={14} />
                              Anexar comprovante
                              <input
                                type="file"
                                className="sr-only"
                                accept="application/pdf,image/jpeg,image/png,image/webp"
                                disabled={!!ocupado}
                                onChange={(ev) => {
                                  if (ev.target.files?.[0]) void anexar(hotelServico, ev.target.files[0]);
                                  ev.currentTarget.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>

                        {registro.reservas
                          ?.filter((r: any) => r.servico_id === hotelServico.id)
                          .map((r: any) => (
                            <p key={r.id} className="text-xs text-muted-foreground">
                              {r.status === 'ENVIADO'
                                ? 'Solicitação enviada'
                                : r.status === 'FALHA'
                                  ? 'Falha no envio'
                                  : 'Envio pendente'}{' '}
                              · {momento(r.enviado_em || r.criado_em)}
                            </p>
                          ))}
                        <div className="flex flex-wrap gap-2">
                          {registro.anexos
                            ?.filter((a: any) => a.servico_id === hotelServico.id)
                            .map((a: any) => (
                              <Button
                                type="button"
                                variant="outline"
                                key={a.id}
                                disabled={offline || Boolean(downloadAtual)}
                                onClick={() => void baixar(`${root}/anexos/${a.id}`, a.nome)}
                                className="h-9 gap-1.5 text-xs"
                              >
                                <DownloadStatus ativo={downloadAtual === `${root}/anexos/${a.id}`} rotulo={a.nome} />
                              </Button>
                            ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* Card expansível inline: Hangar e Serviços de Solo na Escala Ativa */}
          {eHotel && hangarServico && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <button
                type="button"
                onClick={() => setHangarAberto((v) => !v)}
                aria-expanded={hangarAberto}
                className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-secondary/35"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Wrench size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        Hangar e apoio de solo (Destino: {eHotel.icao || eHotel.cidade || 'Aeródromo'})
                      </span>
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                          BADGE_ESTADO[hangarServico.estado] || BADGE_ESTADO.PENDENTE,
                        )}
                      >
                        {ROTULOS[hangarServico.estado] || ROTULOS.PENDENTE}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      Hangaragem, GPU, ar-condicionado, transfer e balizamento
                    </p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={cn('shrink-0 text-muted-foreground transition-transform', hangarAberto && 'rotate-180')}
                />
              </button>

              {hangarAberto && (
                <div className="space-y-4 border-t border-border bg-secondary/15 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field className="gap-1.5">
                      <FieldLabel className="text-xs font-semibold text-muted-foreground">
                        Cadastro de hangar / FBO
                      </FieldLabel>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <MotionCombobox
                            value={hangarServico?.cadastro_id ? `${hangarServico.origem}:${hangarServico.cadastro_id}` : ''}
                            onValueChange={(id) => selecionar(hangarServico, id)}
                            disabled={readonly}
                          >
                            <MotionComboboxTrigger className="h-11 rounded-lg sm:h-10">
                              <MotionComboboxValue placeholder="Buscar hangar ou FBO" />
                              <MotionComboboxInput aria-label="Buscar hangar por nome, cidade ou ICAO" placeholder="Buscar por nome, cidade ou ICAO" className="h-8 border-0 bg-transparent p-0 text-sm outline-none" />
                            </MotionComboboxTrigger>
                            <MotionComboboxContent className="max-h-72 overflow-y-auto">
                              <MotionComboboxList>
                                {opcoes.fornecedores
                                  .filter((x: any) => !x.codigo_icao || !eHotel.icao || String(x.codigo_icao).toUpperCase() === String(eHotel.icao).toUpperCase())
                                  .map((x: any) => (
                                    <MotionComboboxItem
                                      key={`${x.origem}:${x.id}`}
                                      value={`${x.origem}:${x.id}`}
                                      textValue={String(x.nome || 'Fornecedor')}
                                      keywords={[x.cidade, x.codigo_icao, x.nome].filter(Boolean).map(String)}
                                    >
                                      <span className="flex min-w-0 flex-col"><span className="truncate font-medium">{x.nome || 'Fornecedor'}</span><span className="truncate text-[11px] text-muted-foreground">{[x.cidade, x.codigo_icao].filter(Boolean).join(' · ')}</span></span>
                                    </MotionComboboxItem>
                                  ))}
                                <MotionComboboxEmpty>Nenhum hangar encontrado neste destino.</MotionComboboxEmpty>
                              </MotionComboboxList>
                            </MotionComboboxContent>
                          </MotionCombobox>
                        </div>
                        <CenterMorphModal
                          open={Boolean(novoCadastro?.tipo === 'HANGAR')}
                          onOpenChange={(open) => { if (!open && novoCadastro?.tipo === 'HANGAR') setNovoCadastro(null); }}
                          labels={{ close: 'Fechar', dismiss: 'Fechar cadastro de hangar' }}
                        >
                          <CenterMorphModalTrigger>
                            <Button type="button" variant="outline" size="icon" aria-label="Cadastrar hangar" title="Cadastrar hangar" disabled={readonly || !!ocupado || offline} onClick={() => setNovoCadastro({tipo:'HANGAR',servicoId:hangarServico.id,nome:'',cidade:eHotel.cidade||'',icao:eHotel.icao||'',telefone:'',email:'',endereco:''})}><Plus size={16}/></Button>
                          </CenterMorphModalTrigger>
                          <CenterMorphModalContent ariaLabel="Cadastrar hangar ou FBO" closeButtonLabel="Fechar" className="max-h-[calc(100dvh-3rem)] w-full max-w-2xl overflow-y-auto">
                            {formularioCadastro('HANGAR')}
                          </CenterMorphModalContent>
                        </CenterMorphModal>
                      </div>
                    </Field>
                    {campo('Cidade do aeródromo', eHotel.cidade, (v) =>
                      alterar((d) => {
                        d.escalas.find((x: any) => x.id === eHotel.id).cidade = v;
                      }),
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {(['HANGAR', 'GPU', 'AR_CONDICIONADO', 'TRANSFER'] as const).map((tipo) => {
                      const s = eHotel.servicos.find((x: any) => x.tipo === tipo);
                      if (!s) return null;
                      const label = {
                        HANGAR: 'Hangar',
                        GPU: 'GPU',
                        AR_CONDICIONADO: 'Ar-condicionado',
                        TRANSFER: 'Transfer',
                      }[tipo];
                      return (
                        <section key={tipo} className="space-y-3 rounded-xl border border-border bg-card p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h5 className="text-sm font-bold text-foreground">{label}</h5>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={readonly}
                                aria-pressed={s.estado === 'CONCLUIDO'}
                                onClick={() => servico(s.id, { estado: 'CONCLUIDO' })}
                                className={cn(
                                  'min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold',
                                  s.estado === 'CONCLUIDO'
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-border bg-background text-foreground hover:bg-secondary',
                                )}
                              >
                                Concluir {label.toLowerCase()}
                              </button>
                              <button
                                type="button"
                                disabled={readonly}
                                aria-pressed={s.estado === 'NAO_APLICAVEL'}
                                onClick={() => servico(s.id, { estado: 'NAO_APLICAVEL' })}
                                className={cn(
                                  'min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold',
                                  s.estado === 'NAO_APLICAVEL'
                                    ? 'border-border bg-secondary text-foreground'
                                    : 'border-border bg-background text-muted-foreground hover:bg-secondary',
                                )}
                              >
                                N/A
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-secondary/35 p-1.5">
                            {[
                              ['DISPONIVEL', 'Disponível', 'CONCLUIDO'],
                              ['NAO_DISPONIVEL', 'Não disponível', 'NAO_REALIZADO'],
                              ['NAO_NECESSARIO', 'Não se aplica', 'NAO_APLICAVEL'],
                            ].map(([valor, texto, estado]) => (
                              <button
                                key={valor}
                                type="button"
                                disabled={readonly}
                                aria-pressed={s.dados.disponibilidade === valor}
                                onClick={() => { servico(s.id, { disponibilidade: valor }, true); servico(s.id, { estado }); }}
                                className={cn(
                                  'min-h-9 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                                  s.dados.disponibilidade === valor ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-background hover:text-foreground',
                                )}
                              >
                                {texto}
                              </button>
                            ))}
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {campo('Disponibilidade', s.dados.disponibilidade, (v) =>
                              servico(s.id, { disponibilidade: v }, true),
                            )}
                            {campo('Valor referência', s.dados.valor, (v) => servico(s.id, { valor: v }, true))}
                            {campo('Valor acordado', s.dados.valor_acordado, (v) =>
                              servico(s.id, { valor_acordado: v }, true),
                            )}
                            {tipo === 'HANGAR' && (
                              <Field className="gap-1.5">
                                <FieldLabel className="text-xs font-semibold text-muted-foreground">
                                  Balizamento
                                </FieldLabel>
                                <Select
                                  value={s.dados.balizamento || 'PENDENTE'}
                                  disabled={readonly}
                                  onValueChange={(v) => {
                                    servico(s.id, { balizamento: v }, true);
                                    servico(s.id, { estado: v === 'NAO_NECESSARIO' ? 'NAO_APLICAVEL' : v === 'PENDENTE' ? 'PENDENTE' : 'CONCLUIDO' });
                                  }}
                                >
                                  <SelectTrigger aria-label="Balizamento" className="h-11 rounded-lg text-sm sm:h-10 sm:text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="PENDENTE">A confirmar</SelectItem>
                                    <SelectItem value="FEITO">Feito</SelectItem>
                                    <SelectItem value="NAO_NECESSARIO">Não necessário</SelectItem>
                                  </SelectContent>
                                </Select>
                              </Field>
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Demais serviços no aeródromo selecionado (ex.: Comissaria / Atendimento especial) */}
          {outrosServicosEscala.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-foreground">
                Demais serviços em {eAtual?.icao || papelAerodromoAtual}
              </h4>
              {outrosServicosEscala.map((s: any) => (
                <article key={s.id} className="space-y-3 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm font-semibold text-foreground">
                      {registro.tipos_servico.find((t: any) => t.id === s.tipo)?.nome || s.tipo}
                    </strong>
                    {situacao(s, (estado) => servico(s.id, { estado }))}
                  </div>
                  {campo('Observação / motivo', s.observacao, (v) => servico(s.id, { observacao: v }))}
                </article>
              ))}
            </div>
          )}
        </div>
        </TabsContent>

      {/* BLOCO 4: BRIEFING & RESUMO COMPLETO */}
        <TabsContent value="resumo" className="mt-4 min-w-0">
          {pendencias > 0 && !mostrarPendencias && <Button type="button" variant="outline" onClick={() => setMostrarPendencias(true)}>Revisar pendências</Button>}
        </TabsContent>

      {/* Observações gerais da preparação */}
      <Field className="gap-1.5">
        <FieldLabel className="text-xs font-semibold text-muted-foreground">Observações gerais da preparação</FieldLabel>
        <Textarea
          value={dados.observacoes}
          disabled={readonly}
          onChange={(e) =>
            alterar((d) => {
              d.observacoes = e.target.value;
            })
          }
          placeholder="Registre recados operacionais para a tripulação ou coordenação..."
          className="min-h-[64px] rounded-xl text-xs"
        />
      </Field>

      {/* Lista interativa de pendências (quando expandida pelo rodapé) */}
      {mostrarPendencias && pendencias > 0 && (
        <section
          ref={pendenciasRef}
          className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4"
          aria-label="Detalhes das pendências"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-foreground">Pendências da preparação ({pendencias})</h4>
            <button
              type="button"
              onClick={() => setMostrarPendencias(false)}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Fechar
            </button>
          </div>
          {pendenciasDetalhadas.length ? (
            <div className="space-y-2.5">
              {pendenciasDetalhadas.map((p: any, i: number) => (
                <div
                  key={`${p.tipo}-${p.id ?? p.indice}-${i}`}
                  className="space-y-2.5 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="block text-xs font-bold text-foreground">{p.item}</strong>
                      <span className="text-xs text-muted-foreground">{p.etapa}</span>
                    </div>
                  </div>
                  {p.tipo === 'item' && p.id === 'abastecimento' && renderAbastecimento(eOrigem)}
                  {(p.tipo === 'servico' || (p.tipo === 'item' && p.id !== 'abastecimento')) && (
                    <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-start">
                      {situacao(p.tipo === 'item' ? dados.itens[p.id] : servicoPorId(p.id), (estado) =>
                        atualizarPendencia(p, { estado }),
                      )}
                      <Textarea
                        aria-label={`Observação: ${p.item}`}
                        placeholder="Observação ou motivo, se necessário"
                        value={(p.tipo === 'item' ? dados.itens[p.id] : servicoPorId(p.id))?.observacao || ''}
                        disabled={readonly}
                        onChange={(e) => atualizarPendencia(p, { observacao: e.target.value })}
                        className="min-h-[42px] rounded-lg text-xs"
                      />
                      <Button
                        type="button"
                        disabled={readonly}
                        onClick={() => atualizarPendencia(p, { estado: 'CONCLUIDO' })}
                        className="h-10 gap-1.5 text-xs"
                      >
                        <Check size={14} />
                        Concluir
                      </Button>
                    </div>
                  )}
                  {p.tipo === 'cafe' && (
                    <Field className="max-w-xs gap-1.5">
                      <FieldLabel className="text-xs font-semibold text-muted-foreground">Café da manhã</FieldLabel>
                      <Select
                        value=""
                        disabled={readonly}
                        onValueChange={(v) => {
                          if (v) servico(p.id, { cafe_estado: v }, true);
                        }}
                      >
                        <SelectTrigger aria-label="Café da manhã" className="h-10 rounded-lg text-xs">
                          <SelectValue placeholder="Defina a situação" />
                        </SelectTrigger>
                        <SelectContent>
                          {['INCLUIDO', 'A_PARTE', 'NAO_OFERECE'].map((k) => (
                            <SelectItem key={k} value={k}>
                              {CAFES[k]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                  {p.tipo === 'oleo' && (
                    <div className="max-w-xs">
                      {campo('Nível de óleo LH / RH', dados.nivel_oleo, (v) =>
                        alterar((d) => {
                          d.nivel_oleo = v;
                        }),
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 size={15} />
              Nenhuma pendência. Todos os itens foram resolvidos.
            </p>
          )}
        </section>
      )}

      </Tabs>

      {/* Rodapé fixo/acessível com botão primário claro */}
      <footer className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-border bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:bg-transparent sm:px-0 sm:pb-0">
        <div className="flex flex-wrap items-center gap-3">
          {pendencias > 0 && <button
            type="button"
            aria-expanded={mostrarPendencias}
            onClick={() => {
              const abrir = !mostrarPendencias;
              setMostrarPendencias(abrir);
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {pendencias} pendência(s) · {mostrarPendencias ? 'Ocultar detalhes' : 'Revisar pendências'}
          </button>}
         
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={readonly || !!ocupado || !!conflito}
            onClick={() => void salvar(false)}
            className="h-11 rounded-xl text-xs font-semibold sm:h-10"
          >
            {ocupado === 'salvar' && <Loader2 size={14} className="mr-1.5 animate-spin" />}
            Salvar agora
          </Button>
          <Button
            type="button"
            disabled={readonly || !!ocupado || !!conflito}
            onClick={() => void salvar(true)}
            className="h-11 gap-1.5 rounded-xl text-xs font-bold sm:h-10"
          >
            {ocupado === 'concluir' ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}
            Concluir preparação
          </Button>
        </div>
      </footer>

      {versoes && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-secondary/20 px-4">
          {versoes.map((v: any) => (
            <li key={v.versao} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="text-foreground">
                Versão {v.versao} · {momento(v.criado_em)} · {v.tipo === 'CONCLUSAO' ? 'Conclusão' : 'Atualização'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(downloadAtual)}
                onClick={() => void baixar(`${root}/pdf?versao=${v.versao}`, `briefing-v${v.versao}.pdf`)}
                className="h-8 text-xs"
              >
                <DownloadStatus ativo={downloadAtual === `${root}/pdf?versao=${v.versao}`} rotulo="Baixar PDF" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <EnviarEmailClienteDialog
        open={Boolean(emailReserva)}
        onOpenChange={(open) => { if (!open) { emailReservaRef.current = null; setEmailReserva(null); } }}
        destinatarioInicial={emailReserva?.destinatario || ''}
        assuntoSugerido={emailReserva?.assunto || ''}
        mensagemSugerida={emailReserva?.mensagem || ''}
        referencias={[vooId]}
        onDraftChange={(rascunho) => {
          emailReservaRef.current = emailReservaRef.current ? { ...emailReservaRef.current, ...rascunho } : emailReservaRef.current;
          setEmailReserva((atual: any) => atual ? { ...atual, ...rascunho } : atual);
        }}
        onSent={(emailId) => void confirmarReservaEmail(emailId)}
      />
    </section>
  );
}
