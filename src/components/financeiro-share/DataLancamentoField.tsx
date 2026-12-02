import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { ptBR } from "date-fns/locale";
import { DayPicker } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
};

function dataIso(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function dataLocal(valor: string): Date | undefined {
  const match = valor.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const [, ano, mes, dia] = match;
  const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
  return data.getFullYear() === Number(ano) &&
    data.getMonth() === Number(mes) - 1 &&
    data.getDate() === Number(dia)
    ? data
    : undefined;
}

export function DataLancamentoField({
  id,
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  className,
  inputClassName,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const selecionada = dataLocal(value);

  return (
    <div className={className ?? "space-y-1.5"}>
      <Label htmlFor={id} className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {label}{required ? " *" : ""}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type="date"
          required={required}
          disabled={disabled}
          className={inputClassName ?? "h-10 min-w-0 flex-1"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <Popover open={aberto} onOpenChange={setAberto}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-10 w-10 shrink-0 border-border px-0"
              aria-label={`Abrir calendário: ${label}`}
              disabled={disabled}
            >
              <CalendarDays size={15} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={8} collisionPadding={12} className="z-[70] w-auto p-3">
            <DayPicker
              locale={ptBR}
              mode="single"
              selected={selecionada}
              onSelect={(data) => {
                onChange(data ? dataIso(data) : "");
                setAberto(false);
              }}
              showOutsideDays
              className="mx-auto"
              classNames={{
                months: "flex justify-center",
                month: "space-y-3",
                caption: "relative flex items-center justify-center pt-1",
                caption_label: "text-xs font-semibold",
                nav: "flex items-center justify-between",
                nav_button: "h-7 w-7 rounded-md border border-border bg-background p-1 text-foreground hover:bg-accent",
                nav_button_previous: "absolute left-0",
                nav_button_next: "absolute right-0",
                table: "w-full border-collapse",
                head_row: "flex",
                head_cell: "w-9 rounded-md text-[11px] font-normal text-muted-foreground",
                row: "mt-1 flex w-full",
                cell: "relative h-9 w-9 p-0 text-center text-xs focus-within:relative focus-within:z-20",
                day: "h-9 w-9 rounded-md p-0 text-xs font-normal text-foreground hover:bg-accent",
                day_selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                day_today: "border border-primary/50",
                day_outside: "text-muted-foreground opacity-40",
                day_disabled: "text-muted-foreground opacity-30",
                day_hidden: "invisible",
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
