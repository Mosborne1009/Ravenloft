import type { Loot } from '../../domain/model.ts'
import { state } from '../state.ts'
import { slain } from '../selectors.ts'
import { openDialog } from '../dialogs.ts'
import { escapeText } from '../../views/text.ts'

export function lootItems() {
  const c = state.campaign.cur,
    o: (Loot & { f: string })[] = []
  if (!c) return o
  c.cs.forEach((x) => {
    if (x.type == 'en' && slain(x)) (x.loot || []).forEach((i) => o.push({ ...i, f: x.name }))
  })
  ;(c.spare || []).forEach((i) => o.push({ ...i, f: '' }))
  return o
}

export function lootCard() {
  if (!state.campaign.cur) return ''
  const n = lootItems().length,
    h = state.campaign.cur.cs.filter((x) => x.type == 'en' && !slain(x) && (x.loot || []).length).length
  if (!n && !h) return ''
  return `<div class=card><div class=r><b>🧰 Loot (${n})</b><button data-click=lootD>View</button></div>${h ? `<div class=mu>${h} foe${h == 1 ? '' : 's'} still carry${h == 1 ? 'es' : ''} loot.</div>` : ''}</div>`
}

export function showLoot() {
  const it = lootItems()
  openDialog(
    'Loot (DM only)',
    it.length
      ? it
          .map(
            (x) =>
              `<div style='margin:8px 0'><b>${escapeText(x.n)}</b> <span class=mu>· ${x.f ? 'from ' + escapeText(x.f) : 'not tied to an enemy'}</span><div class=mu>${escapeText(x.d || '')}</div></div>`,
          )
          .join('')
      : '<div class=mu>Nothing has dropped yet.</div>',
    null,
    'Close',
  )
}

export function lootBlock() {
  const it = lootItems()
  return it.length
    ? `<div style='text-align:left;margin-top:10px'><b>🧰 Loot (DM only)</b>${it.map((x) => `<div class=mu>• ${escapeText(x.n)} — ${x.f ? 'from ' + escapeText(x.f) : 'not tied to an enemy'}</div>`).join('')}</div>`
    : ''
}
