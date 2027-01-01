import type { Id } from '../../domain/model.ts'
import { findActor } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'
import { openDialog } from '../dialogs.ts'
import { select, state, randomId } from '../state.ts'
import { criticalEffect } from '../screens/effects.ts'

export function disengage(id: Id) {
  const c = findActor(id)
  c.conds = c.conds.filter((k) => k.n != 'Disengaged')
  c.conds.push({ n: 'Disengaged', d: 1, s: c.name })
  saveCampaign()
}

export function flee(id: Id) {
  openDialog(
    'Flee the fight?',
    '<div class=mu>They leave combat and are skipped. Use Return to bring them back.</div>',
    () => {
      findActor(id).fled = 1
      saveCampaign()
    },
    'Flee',
  )
}

export function returnToBattle(id: Id) {
  findActor(id).fled = 0
  saveCampaign()
}

export function triggerGraphic(k: string) {
  const c = ((select('#gfc') || {}).value || '').trim()
  state.campaign.gfx = { id: randomId(), k, c }
  state.caption = c
    ? c + ' · ' + (k == 'hit' ? 'NATURAL 20' : 'NATURAL 1')
    : k == 'hit'
      ? 'NATURAL 20'
      : 'NATURAL 1'
  saveCampaign()
  criticalEffect(k)
}
