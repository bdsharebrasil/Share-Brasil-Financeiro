import * as React from 'react';
import { CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { CalendarPanel, dataISO, dataLocalISO } from './calendar-panel';

const estilo = 'flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-[13px] shadow-none transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'> & { botaoClassName?: string }>(
  ({ className, type, botaoClassName, ...props }, ref) => {
    if (type === 'date') return <DateInput {...props} className={className} botaoClassName={botaoClassName} ref={ref} />;
    return <input data-erp-field="" type={type} className={cn(estilo,className)} ref={ref} {...props} />;
  },
);
Input.displayName = 'Input';

const DateInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'> & { botaoClassName?: string }>(
  ({className, botaoClassName, ...props}, ref) => {
    const interno = React.useRef<HTMLInputElement | null>(null);
    const [aberto, setAberto] = React.useState(false);
    const [data, setData] = React.useState<Date>();
    const vincular = React.useCallback((node: HTMLInputElement | null) => {
      interno.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },[ref]);
    const confirmar = (date: Date) => {
      const el = interno.current;
      if (el && !el.disabled && !el.readOnly) {
        const valor = dataISO(date);
        if (el.value !== valor) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')?.set?.call(el,valor);
          el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        }
      }
      setAberto(false);
    };
    return <div className={cn("relative min-w-0 w-full", className?.split(/\s+/).filter(token => /^(?:flex-1|shrink-0|w-|max-w-|min-w-)/.test(token)))}>
      <input {...props} type="date" lang={props.lang ?? 'pt-BR'} data-erp-field="" ref={vincular}
        onPointerDown={event => {
          props.onPointerDown?.(event);
          if (!event.defaultPrevented && !props.disabled && !props.readOnly && event.button === 0) {
            event.preventDefault();
            setData(dataLocalISO(interno.current?.value ?? ''));
            setAberto(true);
          }
        }}
        className={cn(estilo,className,'share-date-native w-full pr-10')} />
      <Popover open={aberto} onOpenChange={open => { if (open) setData(dataLocalISO(interno.current?.value ?? '')); setAberto(open); }}>
        <PopoverTrigger asChild>
          <button type="button" disabled={props.disabled || props.readOnly} aria-label={props["aria-label"] ? `Abrir calendário: ${props["aria-label"]}` : "Abrir calendário"} className={cn("absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-foreground hover:bg-muted disabled:opacity-40", botaoClassName)}><CalendarDays size={16}/></button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={6} collisionPadding={12} className="z-[100] w-auto max-w-[calc(100vw-24px)] rounded-xl p-3">
          {aberto && <CalendarPanel value={data} min={dataLocalISO(String(props.min ?? ''))} max={dataLocalISO(String(props.max ?? ''))} onConfirm={confirmar} />}
        </PopoverContent>
      </Popover>
    </div>;
  },
);
DateInput.displayName = 'DateInput';
export { DateInput, Input };
