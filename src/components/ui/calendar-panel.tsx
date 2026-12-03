import { useState } from "react";
import { DayPicker } from "react-day-picker";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./calendar-panel.css";

export function dataLocalISO(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [, y, m, d] = match;
  const date = new Date(0);
  date.setFullYear(Number(y), Number(m) - 1, Number(d));
  date.setHours(12, 0, 0, 0);
  return date.getFullYear() === Number(y) && date.getMonth() === Number(m) - 1 && date.getDate() === Number(d) ? date : undefined;
}
export function dataISO(date: Date) {
  return `${String(date.getFullYear()).padStart(4,"0")}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
const meses = Array.from({length:12}, (_, i) => new Intl.DateTimeFormat("pt-BR",{month:"long"}).format(new Date(2024,i,1)));
type Props = { value?: Date; min?: Date; max?: Date; eventos?: Date[]; onConfirm: (date: Date) => void; onCancel: () => void };
export function CalendarPanel({value, min, max, eventos = [], onConfirm, onCancel}: Props) {
  const hoje = new Date();
  const inicial = value ?? (min && hoje < min ? min : max && hoje > max ? max : hoje);
  const [mes, setMes] = useState(new Date(inicial.getFullYear(),inicial.getMonth(),1));
  const [rascunho, setRascunho] = useState<Date | undefined>(value);
  const primeiroAno = Math.min(hoje.getFullYear()-100, inicial.getFullYear(), min?.getFullYear() ?? Infinity);
  const ultimoAno = Math.max(hoje.getFullYear()+30, inicial.getFullYear(), max?.getFullYear() ?? -Infinity);
  const anos = Array.from({length:ultimoAno-primeiroAno+1}, (_, i) => primeiroAno+i);
  const limites = [...(min ? [{before:min}] : []), ...(max ? [{after:max}] : [])];
  const mudarMes = (offset: number) => setMes(atual => new Date(atual.getFullYear(),atual.getMonth()+offset,1));
  const valido = rascunho && (!min || dataISO(rascunho) >= dataISO(min)) && (!max || dataISO(rascunho) <= dataISO(max));
  return <div className="share-calendar" data-theme-table="off" lang="pt-BR">
    <div className="share-calendar-nav">
      <button type="button" aria-label="Mês anterior" disabled={mes.getFullYear() === primeiroAno && mes.getMonth() === 0} onClick={() => mudarMes(-1)}><ChevronLeft size={15}/></button>
      <select aria-label="Mês" value={mes.getMonth()} onChange={e => setMes(new Date(mes.getFullYear(),Number(e.target.value),1))}>{meses.map((nome,i)=><option key={nome} value={i}>{nome}</option>)}</select>
      <select aria-label="Ano" value={mes.getFullYear()} onChange={e => setMes(new Date(Number(e.target.value),mes.getMonth(),1))}>{anos.map(ano=><option key={ano} value={ano}>{ano}</option>)}</select>
      <button type="button" aria-label="Próximo mês" disabled={mes.getFullYear() === ultimoAno && mes.getMonth() === 11} onClick={() => mudarMes(1)}><ChevronRight size={15}/></button>
    </div>
    <DayPicker locale={ptBR} mode="single" month={mes} onMonthChange={setMes} fromYear={primeiroAno} toYear={ultimoAno} selected={rascunho} onSelect={setRascunho} showOutsideDays fixedWeeks disabled={limites} modifiers={{evento:eventos}} modifiersClassNames={{evento:"share-calendar-event"}} classNames={{months:"share-calendar-months",month:"share-calendar-month",caption:"share-calendar-caption",table:"share-calendar-table",head_cell:"share-calendar-weekday",cell:"share-calendar-cell",day:"share-calendar-day",day_selected:"share-calendar-selected",day_today:"share-calendar-today",day_outside:"share-calendar-outside",day_disabled:"share-calendar-disabled",day_hidden:"share-calendar-hidden"}} />
    <div className="share-calendar-footer">
      <button type="button" onClick={onCancel}>Cancelar</button>
      <button type="button" className="share-calendar-confirm" disabled={!valido} onClick={() => { if (rascunho && valido) onConfirm(rascunho); }}>Concluir</button>
    </div>
  </div>;
}
