import { activeBattle } from '../state.ts'
import type { Id } from '../../domain/model.ts'
import { openDialog } from '../dialogs.ts'
import { select } from '../state.ts'
import { findActor } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'
import { CQ, FX } from '../../data/conditions.ts'
import { escapeText } from '../../views/text.ts'

export function temporaryHealth(id: Id) {
  openDialog(
    'Temp HP',
    `<input id=dv type=number inputmode=numeric placeholder='Amount'><div class=mu>Keeps the higher of old and new.</div>`,
    () => {
      const v = +select('#dv').value
      if (v > 0) {
        const c = findActor(id)
        c.temp = Math.max(c.temp, v)
        saveCampaign()
      }
    },
    'Add',
  )
}

export function chooseCondition(n: string) {
  const e = select('#dv'),
    v = e.value.trim()
  e.value = v ? v.replace(/,\s*$/, '') + ', ' + n : n
}

export function addCondition(id: Id) {
  openDialog(
    'Add conditions',
    `<input id=dv placeholder='Slow:3, Poisoned, Blessed:10'><div class=mu>Blank duration = permanent. Or tap one:</div><div class=r style='flex-wrap:wrap;gap:4px'>${CQ.map((n) => `<button type=button style='padding:3px 8px' data-click=cdq data-arg="${escapeText(n)}">${n}</button>`).join('')}</div>`,
    () => {
      const c = findActor(id)
      select('#dv')
        .value.split(',')
        .forEach((x) => {
          const [n, d] = x.split(':')
          if (n.trim()) c.conds.push({ n: n.trim(), d: d && +d > 0 ? +d : null })
        })
      saveCampaign()
    },
    'Add',
  )
}

export function editCondition(id: Id, i: number) {
  const c = findActor(id),
    k = c.conds[i],
    fx = FX[k.n.toLowerCase().replace('’', String.fromCharCode(39))] || 'No preset description.'
  openDialog(
    k.n,
    `<p>${escapeText(fx)}</p><div class=mu>${k.d != null ? k.d + ' rounds left' : 'Permanent'}${k.s ? ' · from ' + escapeText(k.s) : ''}${k.x ? ' · ' + escapeText(k.x) : ''}</div>`,
    () => {
      c.conds.splice(i, 1)
      saveCampaign()
    },
    'Remove',
  )
}

export function removeActor(id: Id) {
  openDialog(
    'Remove from combat?',
    '',
    () => {
      activeBattle().cs = activeBattle().cs.filter((c) => c.id != id)
      saveCampaign()
    },
    'Remove',
  )
}
