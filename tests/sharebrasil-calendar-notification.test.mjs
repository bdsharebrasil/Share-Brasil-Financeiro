import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const base = new URL('../src/', import.meta.url)
const topBar = readFileSync(new URL('components/layout/TopBar.tsx', base), 'utf8')
const layout = readFileSync(new URL('components/layout/LayoutInterno.tsx', base), 'utf8')
const shareBrasil = readFileSync(new URL('pages/ShareBrasil.tsx', base), 'utf8')

test('notificação do calendário mostra data e hora e encaminha o destino ao clicar', () => {
  assert.match(topBar, /item\.lembrete_calendario_data\.split\("-"\)[\s\S]*?item\.lembrete_calendario_hora\.slice\(0, 5\)/)
  assert.match(topBar, /item\.lembrete_calendario_id \|\| item\.tarefa_origem === "CALENDARIO"/)
  assert.match(topBar, /aoAbrirCalendario\(item\.lembrete_calendario_id, item\.lembrete_calendario_data\)/)
})

test('layout passa ID e data da notificação para a navegação do calendário', () => {
  assert.match(layout, /setItem\(CALENDARIO_NOTIFICADO_STORAGE, JSON\.stringify\(\{ id: lembreteId \|\| null, data: data \|\| null \}\)\)/)
})

test('calendário seleciona o mês e abre o lembrete notificado', () => {
  assert.match(shareBrasil, /target\.data\.slice\(0, 7\)/)
  assert.match(shareBrasil, /setCalendarEventToOpenId\(typeof target\.id === "string" \? target\.id : null\)/)
  assert.match(shareBrasil, /events\.find\(\(item\) => item\.id === openEventId\)/)
  assert.match(shareBrasil, /setSelectedEvent\(event\)/)
})

test('somente quem criou o lembrete vê controles de edição e exclusão', () => {
  assert.match(shareBrasil, /selectedEvent\.origem !== "ANIVERSARIO" && selectedEvent\.usuario_id === usuarioId[\s\S]*?onEdit\(selectedEvent\)[\s\S]*?onDelete\(evento\)/)
})
