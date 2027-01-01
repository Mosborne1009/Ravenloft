import { escapeText } from './text.ts'

const fields = [
  ['cls', 'Class', 'text'],
  ['lvl', 'Level', 'number'],
  ['max', 'Max HP', 'number'],
  ['ac', 'AC', 'number'],
  ['sp', 'Speed (ft)', 'number'],
  ['pp', 'Passive Perception', 'number'],
  ['dc', 'Spell save DC', 'number'],
  ['rs', 'Resistances / immunities', 'text'],
  ['atk', 'Attacks & spells', 'textarea'],
  ['inv', 'Inventory', 'textarea'],
  ['nt', 'Notes', 'textarea'],
] as const

export type Sheet = Record<string, string | number>
type Role = 'dm' | 'player'
const prefix = (role: Role) => (role === 'dm' ? 'ds_' : 'sh_')

export function sheetFields(role: Role, sheet: Sheet) {
  const change = role === 'player' ? 'data-change="shSave"' : ''
  const grid: string[] = []
  const wide: string[] = []
  for (const [key, label, kind] of fields) {
    const id = prefix(role) + key
    const value = escapeText(sheet[key] ?? '')
    const number = kind === 'number' ? 'type=number inputmode=numeric' : ''
    const input =
      kind === 'textarea'
        ? `<textarea id="${id}" rows=3 ${change}>${value}</textarea>`
        : `<input id="${id}" ${number} value="${value}" ${change}>`
    const group = kind === 'textarea' || key === 'rs' ? wide : grid
    const title =
      role === 'dm' && key === 'sp' ? 'Speed' : role === 'dm' && key === 'rs' ? 'Resistances' : label
    group.push(`<label>${title}${input}</label>`)
  }
  return `<div class=g>${grid.join('')}</div>${wide.join('')}`
}

export function readSheet(role: Role, pid: string | number, original: Sheet = {}) {
  const result: Sheet = { ...original, pid, u: Date.now() }
  for (const [key, , kind] of fields) {
    const control = document.getElementById(prefix(role) + key)
    if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) continue
    const value = control.value
    if (kind !== 'number') result[key] = value
    else if (value !== '' && Number.isFinite(Number(value))) result[key] = Number(value)
    else delete result[key]
  }
  return result
}
