import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

export function DataLancamentoField({id,label,value,onChange,required=false,disabled=false,className,inputClassName}: Props) {
  return <div className={className ?? "space-y-1.5"}>
    <Label htmlFor={id} className="text-xs font-semibold text-foreground">{label}{required ? " *" : ""}</Label>
    <Input id={id} type="date" lang="pt-BR" required={required} disabled={disabled} className={inputClassName ?? "h-10 min-w-0"} value={value} onChange={event => onChange(event.target.value)} />
  </div>;
}
