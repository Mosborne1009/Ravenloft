import { ITEMS } from '../../data/items.ts'
import { AC } from '../../data/actions.ts'
import { escapeText } from '../../views/text.ts'
import { state } from '../state.ts'

export function lootDescription(n: string) {
  const t = n.trim().replace(/'/g, '’'),
    k = t.toLowerCase()
  for (const i in ITEMS) if (i.toLowerCase() == k) return ITEMS[i]
  let m = t.match(/^scroll of (.+)$/i)
  if (m) {
    const a = AC[m[1].trim().toLowerCase().replace(/’/g, "'")]
    return (
      'One-use scroll of ' +
      m[1].trim() +
      (a && a.t && a.t != 'Healing' ? ' (' + a.t.toLowerCase() + ' damage)' : '') +
      '. Needs the spell on your class list, or an Arcana check to cast it.'
    )
  }
  m = t.match(/\+([123])\b/)
  if (m)
    return (
      '+' +
      m[1] +
      ' to attack and damage rolls if a weapon, or +' +
      m[1] +
      ' AC if armor or a shield. Counts as magical.'
    )
  return ''
}
export const instances = (t: string, n: number) =>
  n == 1 ? [t] : Array.from({ length: n }, (_, i) => t + ' ' + (i + 1))

export function selectLootTarget() {
  const e = document.querySelector<HTMLSelectElement>('#le')!
  if (!e) return
  const v = e.value,
    o: string[] = []
  document.querySelectorAll<HTMLInputElement>('.ec').forEach((x) => {
    const n = +x.value
    if (n > 0) o.push(...instances(x.dataset.t!, n))
  })
  e.innerHTML =
    '<option value="">Anywhere (not tied to an enemy)</option>' +
    o.map((x) => `<option>${escapeText(x)}</option>`).join('')
  if (o.includes(v)) e.value = v
}

export function renderLootDraft() {
  const e = document.getElementById('lbl')
  if (!e) return
  e.innerHTML = state.lootDraft.length
    ? state.lootDraft
        .map(
          (x, i) =>
            `<div class=r style='border-top:1px solid var(--ln);padding:4px 0'><span><b>${escapeText(x.n)}</b> <span class=mu>· ${x.e ? 'from ' + escapeText(x.e) : 'not tied to an enemy'}</span><div class=mu>${escapeText(x.d || '')}</div></span><button data-click=lbX data-arg="${escapeText(i)}">✕</button></div>`,
        )
        .join('')
    : '<div class=mu>No loot yet.</div>'
}

export function removeLoot(i: number) {
  state.lootDraft.splice(i, 1)
  renderLootDraft()
}

export function addLoot() {
  const li = document.querySelector<HTMLInputElement>('#li')!,
    n = li.value.trim()
  if (!n) return
  state.lootDraft.push({
    n,
    d: lootDescription(n),
    e: document.querySelector<HTMLSelectElement>('#le')!.value,
  })
  li.value = ''
  renderLootDraft()
}

export function fillLoot() {
  state.lootDraft.forEach((x) => {
    if (!x.d) x.d = lootDescription(x.n)
  })
  renderLootDraft()
}
