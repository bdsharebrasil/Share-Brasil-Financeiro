# Padrões de Componentes UI Reutilizáveis

## Input com placeholder consistente
```tsx
import { Input } from '@/components/ui/input'

function InputPadrao({ placeholder, value, onChange, ...props }) {
  return (
    <Input
      placeholder={placeholder}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  )
}
```

## Select with controlled value
```tsx
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'

function SelectPadrao({ onValueChange, value, options }) {
  return (
    <Select onValueChange={(v) => onValueChange(v)} value={value}>
      <SelectTrigger>
        <SelectValue />
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </SelectTrigger>
    </Select>
  )
}
```

## Radio group consistente
```tsx
function RadioGroup({ options, value, onChange, name }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((opt) => (
        <div key={opt.value} className="flex items-center gap-1">
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={(e) => onChange(e.target.value)}
            className="rounded bg-emerald-500/10 text-emerald-400 cursor-pointer"
          />
          <label className="text-sm font-medium text-foreground">{opt.label}</label>
        </div>
      ))}
    </div>
  )
}
```
