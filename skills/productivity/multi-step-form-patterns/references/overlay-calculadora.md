# Padrões de Overlay para Componentes de Relatório

## Regra Crítica: Overlay Calculator (AprovacaoRelatorioViagem.tsx)

### Problema
O overlay com `bg-black/70` em `AprovacaoRelatorioViagem.tsx:1216` consome o hook `useCalculadoraRelatorio` e causa o bug "quadrado escuro na frente do botão da calculadora".

### Padrão Aplicado
- **Máximo permitido**: `bg-black/30`
- **Proibido**: `bg-black/70`, `bg-black/80`, `bg-black/45`, `bg-black/40`
- **Por que**: Valores mais escuros (`/70` e acima) sobrepõem o fundo da calculadora e criam o efeito "quadrado escuro na frente"

### Outras Observações de Overlay
- Overlays `fixed inset-0 z-50` são candidatos principais quando há interação com hooks de cálculo
- Verificar sempre se o overlay está consumindo o hook correto antes de atribuir o bug a outro componente
- A justaposição `backdrop-blur-sm` com `bg-black/*` pode criar efeito visual indesejado em valores altos

### Verificação Rápida
```bash
# Grep para encontrar todos overlays bg-black no códigobase
grep -rn "bg-black/" src/ | grep "fixed inset-0 z-50"
```

### Exemplos
```tsx
// ✅ Correto - sobreposição leve
<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-sm sm:items-center sm:p-4">

// ❌ Erro - quadrado escuro
<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
```
