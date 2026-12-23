import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, CircleAlert, Edit3, List, PlaneTakeoff, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EstadoVazio, EtiquetaStatus } from "@/components/dashboard/ComponentesDashboard";
import { DiarioDiscrepancias } from "@/components/diario/DiarioConsumo";
import type { DiarioLancamento } from "@/lib/colaborador-api";
import { dataCurta, date, decimal, duration, nomeDestinoDiario, tabelaDiarioStorageKey, time, type Aba, type PreferenciasTabelaDiario } from "@/components/diario/lancamentos-formatacao";

function AjudaRegistros() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Ajuda sobre os registros de voo" className="no-print inline-flex size-8 shrink-0 items-center justify-center rounded-full text-primary hover:bg-muted focus-visible:outline-primary">
          <CircleAlert size={20} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label="Ajuda dos registros de voo" side="bottom" align="start" className="no-print w-80 max-w-[calc(100vw-2rem)] whitespace-normal text-sm">
        <dl className="m-0 space-y-3">
          <div>
            <dt className="font-semibold">Editar ou excluir</dt>
            <dd className="m-0 text-muted-foreground">Clique no número do voo (#). No celular, toque no voo para expandir e ver os botões de ação.</dd>
          </div>
          <div>
            <dt className="font-semibold">Expandir ou reduzir colunas</dt>
            <dd className="m-0 text-muted-foreground">No computador, arraste a borda direita da coluna. A largura fica salva neste navegador.</dd>
          </div>
        </dl>
      </PopoverContent>
    </Popover>
  );
}

export function LancamentosTableConfigurada({ usuarioId, aba, setAba, modoCelula, setModoCelula, lancamentos, closed, expandidos, setExpandidos, onEdit, onDelete, somenteLeitura = false, onDestacar, onAbrirAbastecimento, lancamentoDestacadoId }: { usuarioId?: string | null; aba: Aba; setAba: (value: Aba) => void; modoCelula: "ttotal" | "tvoo"; setModoCelula: (value: "ttotal" | "tvoo") => void; lancamentos: DiarioLancamento[]; closed: boolean; expandidos: string[]; setExpandidos: (value: string[] | ((current: string[]) => string[])) => void; onEdit?: (entry: DiarioLancamento) => void; onDelete?: (entry: DiarioLancamento) => void; somenteLeitura?: boolean; onDestacar?: () => void; onAbrirAbastecimento?: (abastecimentoId: string) => void; lancamentoDestacadoId?: string | null }) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startScroll: 0 });
  const isWithinTable = (event: React.SyntheticEvent<HTMLDivElement>) =>
    event.target instanceof Node && event.currentTarget.contains(event.target);
  const iniciarArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (event.pointerType !== "mouse" || (event.target as HTMLElement).closest("button")) {
      drag.current.moved = false;
      return;
    }
    const area = event.currentTarget;
    drag.current = { active: true, moved: false, startX: event.clientX, startScroll: area.scrollLeft };
    area.setPointerCapture(event.pointerId);
  };
  const moverArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (!drag.current.active || !scrollRef.current) return;
    const deslocamento = event.clientX - drag.current.startX;
    if (Math.abs(deslocamento) > 3) drag.current.moved = true;
    scrollRef.current.scrollLeft = drag.current.startScroll - deslocamento;
  };
  const pararArraste = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (drag.current.active && event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current.active = false;
  };
  const bloquearCliqueAposArraste = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isWithinTable(event)) return;
    if (!drag.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
    drag.current.moved = false;
  };
  const exibidos = aba === "emprestimos" ? lancamentos.filter((entry) => Boolean(entry.voo_emprestado)) : aba === "discrepancias" ? lancamentos.filter((entry) => entry.discrepancias?.trim() || entry.acoes_corretivas?.trim()) : lancamentos;
  useEffect(() => {
    if (!lancamentoDestacadoId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`diario-lancamento-${lancamentoDestacadoId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [lancamentoDestacadoId, exibidos]);
  const bloqueado = closed || somenteLeitura;
  const botaoCelula = <button type="button" onClick={() => setModoCelula(modoCelula === "tvoo" ? "ttotal" : "tvoo")} aria-pressed={modoCelula === "tvoo"} title="Alternar entre Célula Tempo Total e Célula Tempo Voo" className={`${modoCelula === "tvoo" ? "badge-violet" : "badge-info"} cursor-pointer whitespace-nowrap`}>{modoCelula === "tvoo" ? "Célula TVOO" : "Célula"} ⇄</button>;
  const colunas = useMemo(() => [
    { key: "ref", label: "", width: 52, className: "text-center text-primary", render: (entry: DiarioLancamento) => `#${entry.numero_sequencial}` },
    { key: "data", label: "DATA", width: 72, render: (entry: DiarioLancamento) => dataCurta(entry.data_registro) },
    { key: "de", label: "DE", width: 76, minimo: 68, render: (entry: DiarioLancamento) => entry.aerodromo_partida },
    { key: "para", label: "PARA", width: 76, minimo: 68, render: (entry: DiarioLancamento) => entry.aerodromo_chegada },
    { key: "ac", label: "AC", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_ac) },
    { key: "dep", label: "DEP", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_dep) },
    { key: "pou", label: "POU", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_pou) },
    { key: "cor", label: "COR", width: 68, render: (entry: DiarioLancamento) => time(entry.tempo_cor) },
    { key: "tvoo", label: "T VOO", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.tempo_voo) },
    { key: "tdia", label: "T DIA", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.horas_diurnas) },
    { key: "tnoit", label: "T NOIT", width: 92, className: "text-[var(--app-violet)]", render: (entry: DiarioLancamento) => duration(entry.horas_noturnas) },
    { key: "ifr", label: "IFR", width: 92, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => duration(entry.tempo_ifr) },
    { key: "ttotal", label: "T TOTAL", width: 92, className: "text-primary", render: (entry: DiarioLancamento) => duration(entry.tempo_total) },
    { key: "pousos", label: "POUSOS", width: 84, className: "text-center text-[var(--app-success)]", render: (entry: DiarioLancamento) => entry.pousos_total },
    { key: "abast", label: "ABAST+", width: 84, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => entry.abastecimento_id ? <button type="button" onClick={(event) => { event.stopPropagation(); onAbrirAbastecimento?.(entry.abastecimento_id!); }} title="Abrir abastecimento no Controle de Abastecimentos" aria-label={`Abrir abastecimento vinculado do lançamento ${entry.numero_sequencial} no Controle de Abastecimentos`} className="cursor-pointer font-black text-yellow-500 underline decoration-yellow-500 decoration-2 underline-offset-2 hover:opacity-80 dark:text-yellow-300">{decimal(entry.litros_combustivel_abastecido, 1)}</button> : decimal(entry.litros_combustivel_abastecido, 1) },
    { key: "fuel", label: "FUEL", width: 54, className: "text-[var(--app-warning)]", render: (entry: DiarioLancamento) => decimal(entry.litros_combustivel_inicio_voo, 1) },
    { key: "celula", label: modoCelula === "tvoo" ? "CÉLULA TVOO" : "CÉLULA", width: 160, render: (entry: DiarioLancamento) => { const valor = modoCelula === "tvoo" ? entry.celula_tvoo : entry.celula; return valor == null ? "—" : `${decimal(valor, 2)} h`; } },
    { key: "pic", label: "PIC", width: 100, render: (entry: DiarioLancamento) => entry.pic_nome_exibicao || entry.pic_nome || entry.pic_canac || "—" },
    { key: "sic", label: "SIC", width: 100, render: (entry: DiarioLancamento) => entry.sic_nome_exibicao || entry.sic_nome || entry.sic_canac || "—" },
    { key: "voopara", label: "VOO PARA", width: 120, render: (entry: DiarioLancamento) => nomeDestinoDiario(entry) },
  ], [modoCelula, onAbrirAbastecimento]);
  const colunasCartao = colunas.filter(({ key }) => aba === "resumo"
    ? ["dep", "pou", "cor", "ttotal", "celula", "voopara"].includes(key)
    : !["ref", "data", "de", "para", "tvoo"].includes(key));
  const totais = exibidos.reduce((acc, entry) => ({ voo: acc.voo + Math.round(Number(entry.tempo_voo || 0) * 60), total: acc.total + Math.round(Number(entry.tempo_total || 0) * 60), pousos: acc.pousos + Number(entry.pousos_total || 0), abast: acc.abast + Number(entry.litros_combustivel_abastecido || 0), fuel: acc.fuel + Number(entry.litros_combustivel_inicio_voo || 0) }), { voo: 0, total: 0, pousos: 0, abast: 0, fuel: 0 });
  const largurasPadrao = useMemo(() => Object.fromEntries(colunas.map((coluna) => [coluna.key, coluna.width])), [colunas]);
  const [largurasColunas, setLargurasColunas] = useState<Record<string, number>>(largurasPadrao);
  const [largurasCarregadas, setLargurasCarregadas] = useState(false);
  useEffect(() => {
    setLargurasCarregadas(false);
    if (!usuarioId) return;
    try {
      const salvo = JSON.parse(window.localStorage.getItem(tabelaDiarioStorageKey(usuarioId)) || "null") as { larguras?: Record<string, number>; versaoLarguras?: number } | null;
      const larguras = salvo?.versaoLarguras === 2 ? salvo.larguras || {} : {};
      setLargurasColunas(Object.fromEntries(colunas.map((coluna) => [coluna.key, typeof larguras[coluna.key] === "number" ? Math.max(coluna.minimo ?? 44, larguras[coluna.key]) : coluna.width])));
    } catch {
      setLargurasColunas(largurasPadrao);
    }
    setLargurasCarregadas(true);
  }, [usuarioId, colunas, largurasPadrao]);
  useEffect(() => {
    if (!usuarioId || !largurasCarregadas) return;
    try {
      const chave = tabelaDiarioStorageKey(usuarioId);
      const salvo = JSON.parse(window.localStorage.getItem(chave) || "null") as PreferenciasTabelaDiario & { larguras?: Record<string, number> } | null;
      window.localStorage.setItem(chave, JSON.stringify({ ...salvo, larguras: largurasColunas, versaoLarguras: 2 }));
    } catch {
      // Preferências locais são opcionais.
    }
  }, [usuarioId, largurasCarregadas, largurasColunas]);
  const iniciarRedimensionamento = (event: React.PointerEvent<HTMLSpanElement>, key: string, larguraAtual: number) => {
    event.preventDefault();
    event.stopPropagation();
    const inicioX = event.clientX;
    const minimo = colunas.find((coluna) => coluna.key === key)?.minimo ?? 44;
    const mover = (moveEvent: PointerEvent) => setLargurasColunas((current) => ({ ...current, [key]: Math.max(minimo, larguraAtual + moveEvent.clientX - inicioX) }));
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const finalizar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", finalizar);
      window.removeEventListener("pointercancel", finalizar);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", finalizar, { once: true });
    window.addEventListener("pointercancel", finalizar, { once: true });
  };
  const tab = (ativa: boolean, tom: "primary" | "warning" = "primary") =>
    `inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${ativa ? (tom === "primary" ? "border-primary/40 bg-card text-primary shadow-sm" : "border-[var(--app-warning-line)] bg-card text-[var(--app-warning)] shadow-sm") : "border-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground"}`;
  const totalEmprestimos = lancamentos.filter((entry) => Boolean(entry.voo_emprestado)).length;
  const totalDiscrepancias = lancamentos.filter((entry) => entry.discrepancias?.trim() || entry.acoes_corretivas?.trim()).length;
  return <section className="app-card overflow-hidden">
    <div className="app-section-header [html:not(.dark)_&]:!bg-[#101c2d] [html:not(.dark)_&]:!bg-none [html:not(.dark)_&]:!border-[rgba(134,148,172,0.42)]">
      <h2 className="app-row text-[15px] font-bold"><PlaneTakeoff size={13} /> Registros de Voo<span className="app-mobile-only"><AjudaRegistros /></span></h2>
      <div className="app-row">{closed && <EtiquetaStatus tone="amber">Mês fechado</EtiquetaStatus>}{onDestacar && <div className="app-desktop-only flex overflow-hidden divide-x rounded-lg border bg-white rtl:flex-row-reverse dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-900">
        <button type="button" aria-label="Enviar" className="px-4 py-2 font-medium text-gray-600 transition-colors duration-200 hover:bg-gray-100 sm:px-6 dark:text-gray-300 dark:hover:bg-gray-800"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" /></svg></button>
        <button type="button" aria-label="Arquivar" className="px-4 py-2 font-medium text-gray-600 transition-colors duration-200 hover:bg-gray-100 sm:px-6 dark:text-gray-300 dark:hover:bg-gray-800"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg></button>
        <button type="button" onClick={onDestacar} aria-label="Abrir lançamentos em janela flutuante" title="Abrir em janela flutuante" className="px-4 py-2 font-medium text-gray-600 transition-colors duration-200 hover:bg-gray-100 sm:px-6 dark:text-gray-300 dark:hover:bg-gray-800"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg></button>
      </div>}<span className="text-xs tabular-nums text-muted-foreground [html:not(.dark)_&]:!text-[rgba(232,236,246,1)]">{exibidos.length} {exibidos.length === 1 ? "voo" : "voos"}</span>
      </div>
    </div>
    <div className="app-row no-print flex-nowrap overflow-x-auto border-b border-border bg-secondary px-3 py-2" role="group" aria-label="Visualização dos registros">
      <button type="button" aria-pressed={aba === "todos"} onClick={() => setAba("todos")} className={tab(aba === "todos")}><List size={12} className="mr-1 inline" /> Todos os voos</button>
      <button type="button" aria-pressed={aba === "resumo"} onClick={() => setAba("resumo")} className={tab(aba === "resumo")}><List size={12} className="mr-1 inline" /> Resumo de Voo</button>
      <button type="button" aria-pressed={aba === "emprestimos"} onClick={() => setAba("emprestimos")} className={tab(aba === "emprestimos", "warning")}><PlaneTakeoff size={12} className="mr-1 inline" /> Voos empréstimo <span className="badge-warning ml-1">{totalEmprestimos}</span></button>
      <button type="button" aria-pressed={aba === "discrepancias"} onClick={() => setAba("discrepancias")} className={tab(aba === "discrepancias", "warning")}>Discrepâncias <span className="badge-warning ml-1">{totalDiscrepancias}</span></button>
    </div>
    <div className={aba === "discrepancias" ? "hidden" : ""}>
    {exibidos.length > 0 && aba !== "discrepancias" && (
      <div className="app-mobile-only">
        {exibidos.map((entry) => (
          <details id={`diario-lancamento-${entry.id}`} className={`group border-b border-border ${entry.id === lancamentoDestacadoId ? "bg-amber-200/60 dark:bg-amber-400/15" : ""}`} key={entry.id} open={expandidos.includes(entry.id) || entry.id === lancamentoDestacadoId} onToggle={(event) => { const aberto = event.currentTarget.open; setExpandidos((current) => aberto ? [...new Set([...current, entry.id])] : current.filter((id) => id !== entry.id)); }}>
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-3 [&::-webkit-details-marker]:hidden">
              <span><small className="block text-xs text-muted-foreground">#{entry.numero_sequencial} · {date(entry.data_registro)}</small>
                <strong className="break-words">{entry.trecho || `${entry.aerodromo_partida} → ${entry.aerodromo_chegada}`}</strong></span>
              <span><small className="block text-xs text-muted-foreground">Tempo de voo</small><b className="tabular-nums">{duration(entry.tempo_voo)}</b></span>
              <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </summary>
            <dl className="app-grid m-0 bg-secondary p-3 [--col:7rem]">
              {colunasCartao.map((coluna) => (
                <div key={coluna.key}><dt className="app-stat-label">{coluna.label}</dt><dd className="m-0 break-words font-semibold tabular-nums">{coluna.render(entry)}</dd></div>
              ))}
            </dl>
            {!bloqueado && <div className="app-row border-t border-border px-3 py-2">
              <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={() => onEdit?.(entry)}><Edit3 size={14} /> Editar</button>
              <button type="button" className="btn flex-1 text-[var(--app-danger)] sm:flex-none" onClick={() => onDelete?.(entry)}><Trash2 size={14} /> Excluir</button>
            </div>}
          </details>
        ))}
        <p className="m-0 bg-secondary px-3 py-2 text-[13px] tabular-nums"><strong>Totais</strong> · Voo {duration(totais.voo / 60)} · Total {duration(totais.total / 60)} · Pousos {totais.pousos} · Abastecido {decimal(totais.abast)} L · Combustível inicial {decimal(totais.fuel)} L</p>
      </div>
    )}
    {!exibidos.length ? <EstadoVazio label={aba === "emprestimos" ? "Nenhum voo empréstimo neste mês" : "Nenhum voo registrado neste mês"} /> : aba === "resumo" ? <div className="app-desktop-only"><div className="responsive-table rounded-none border-0 shadow-none"><table className="w-full text-left [&_th]:px-1.5 [&_td]:px-1.5"><thead><tr><th><AjudaRegistros /></th><th>DATA</th><th>TRECHO</th><th>DEP</th><th>POU</th><th className="text-primary">T VOO</th><th>T TOTAL</th><th>{botaoCelula}</th><th>VOO PARA</th></tr></thead><tbody>{exibidos.map((entry) => <tr key={entry.id} id={`diario-lancamento-${entry.id}`} className={entry.id === lancamentoDestacadoId ? "bg-amber-200/70 dark:bg-amber-400/20" : undefined}><td><button type="button" disabled={bloqueado} onClick={() => onEdit?.(entry)} className="font-mono font-bold text-primary underline decoration-primary/50 underline-offset-2 hover:text-primary/80">#{entry.numero_sequencial}</button></td><td className="whitespace-nowrap">{date(entry.data_registro)}</td><td className="font-mono font-bold">{entry.trecho || `${entry.aerodromo_partida} X ${entry.aerodromo_chegada}`}</td><td className="font-mono text-muted-foreground">{time(entry.tempo_dep)}</td><td className="font-mono text-muted-foreground">{time(entry.tempo_pou)}</td><td className="font-mono font-bold text-primary">{duration(entry.tempo_voo)}</td><td className="font-mono">{duration(entry.tempo_total)}</td><td className="font-mono">{colunas.find((coluna) => coluna.key === "celula")?.render(entry)}</td><td className="max-w-[260px] truncate font-bold">{nomeDestinoDiario(entry)}</td></tr>)}</tbody></table></div></div> : <div className="app-desktop-only"><div ref={scrollRef} className="responsive-table cursor-grab select-none rounded-none border-0 shadow-none active:cursor-grabbing" onPointerDown={iniciarArraste} onPointerMove={moverArraste} onPointerUp={pararArraste} onPointerCancel={pararArraste} onClickCapture={bloquearCliqueAposArraste}><table className="w-full min-w-[1400px] text-left lg:min-w-0" style={{ tableLayout: "fixed" }}><colgroup>{colunas.map((coluna) => <col key={coluna.key} style={{ width: largurasColunas[coluna.key] ?? coluna.width }} />)}</colgroup><thead className="sticky top-0 z-10 [html:not(.dark)_&]:bg-[#101c2d] [html:not(.dark)_&]:text-white"><tr>{colunas.map((coluna) => <th key={coluna.key} className={`relative select-none whitespace-nowrap border-r px-1.5 py-2 sm:px-2 sm:py-3 db-cabecalho ${coluna.className || ""}`} style={{ width: largurasColunas[coluna.key] ?? coluna.width }}>{coluna.key === "ref" ? <AjudaRegistros /> : coluna.key === "celula" ? <span className="pr-2">{botaoCelula}</span> : <span className="block truncate pr-2">{coluna.label}</span>}<span role="separator" aria-label={`Redimensionar coluna ${coluna.label || "de referência"}`} onPointerDown={(event) => iniciarRedimensionamento(event, coluna.key, largurasColunas[coluna.key] ?? coluna.width)} className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize rounded-sm bg-transparent transition-colors hover:bg-primary/70 active:bg-primary" /></th>)}</tr></thead><tbody>{exibidos.map((entry) => <tr key={entry.id} id={`diario-lancamento-${entry.id}`} className={entry.id === lancamentoDestacadoId ? "bg-amber-200/70 dark:bg-amber-400/20" : undefined}><td className="relative border-r border-border text-center font-mono font-bold text-primary"><DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" disabled={bloqueado} aria-label={`Ações do lançamento ${entry.numero_sequencial}`} className="underline underline-offset-2">#{entry.numero_sequencial}</button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={() => onEdit?.(entry)}><Edit3 size={14} /> Editar</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onDelete?.(entry)}><Trash2 size={14} /> Excluir</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu></td>{colunas.slice(1).map((coluna) => <td key={coluna.key} className={`overflow-hidden text-ellipsis whitespace-nowrap border-r border-border/60 px-1.5 sm:px-2 font-mono ${coluna.className || ""}`}>{coluna.render(entry)}</td>)}</tr>)}</tbody><tfoot className="sticky bottom-0 text-xs font-bold"><tr><td className="text-center text-primary">TOTAL</td><td colSpan={7} /><td className="font-mono text-primary">{duration(totais.voo / 60)}</td><td colSpan={3} /><td className="font-mono text-primary">{duration(totais.total / 60)}</td><td className="text-center text-[var(--app-success)]">{totais.pousos}</td><td className="text-[var(--app-warning)]">{decimal(totais.abast, 1)}</td><td className="text-[var(--app-warning)]">{decimal(totais.fuel, 1)}</td><td colSpan={4} /></tr></tfoot></table></div></div>}
    </div>
    {aba === "discrepancias" && <DiarioDiscrepancias lancamentos={lancamentos} fechado={bloqueado} onEdit={(entry) => onEdit?.(entry)} />}
  </section>;
}
