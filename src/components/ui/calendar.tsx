import { useEffect, useId, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { CalendarPanel, dataISO, dataLocalISO } from "./calendar-panel";

const formatar = (date: Date) => dataISO(date).split("-").reverse().join("/");
export type CalendarEvent = { date: string; label: string; color?: "blue" | "green" | "red" | "yellow" };
type CalendarProps = { value?: Date | null; onChange?: (date: Date) => void; placeholder?: string; label?: string; events?: CalendarEvent[] };
export function Calendar({value,onChange,placeholder="DD/MM/AAAA",label,events=[]}: CalendarProps) {
  const id = useId();
  const [open,setOpen] = useState(false);
  const [selecionada,setSelecionada] = useState<Date | undefined>(value ?? undefined);
  const [texto,setTexto] = useState(value ? formatar(value) : "");
  useEffect(() => { setTexto(value ? formatar(value) : ""); setSelecionada(value ?? undefined); },[value]);
  const selecionar = (date: Date) => { setTexto(formatar(date)); setSelecionada(date); onChange?.(date); };
  return <div className="w-full">
    {label && <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-foreground">{label}</label>}
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 focus-within:ring-1 focus-within:ring-ring",open && "ring-1 ring-ring")}>
        <PopoverTrigger asChild><button type="button" aria-label="Abrir calendário" className="shrink-0 text-foreground"><CalendarIcon size={16}/></button></PopoverTrigger>
        <input id={id} type="text" inputMode="numeric" placeholder={placeholder} value={texto} onChange={e => {
          const digits=e.target.value.replace(/\D/g,"").slice(0,8);
          const str=[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join("/");
          setTexto(str);
          const date=dataLocalISO(str.split("/").reverse().join("-"));
          if(date) selecionar(date);
        }} className="min-w-0 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"/>
      </div>
      <PopoverContent align="start" collisionPadding={12} className="z-[100] w-auto max-w-[calc(100vw-24px)] rounded-xl p-3">
        {open && <CalendarPanel value={selecionada} eventos={events.flatMap(event => {const data=dataLocalISO(event.date);return data?[data]:[];})} onConfirm={date=>{selecionar(date);setOpen(false);}} onCancel={()=>setOpen(false)}/>}
      </PopoverContent>
    </Popover>
  </div>;
}
export default Calendar;
