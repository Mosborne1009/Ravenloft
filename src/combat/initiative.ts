import { activeBattle } from '../state.ts'
import type { Id } from '../../domain/model.ts'
import { findActor, initiativeBonus, signedNumber } from '../selectors.ts'
import { state } from '../state.ts'
import { saveCampaign } from '../persistence.ts'
import * as turns from '../../domain/turns.ts'
import * as health from '../../domain/health.ts'
import { showAlert as alert } from '../../views/dialog.ts'
import { openDialog } from '../dialogs.ts'
import { escapeText } from '../../views/text.ts'

export function setInitiative(id: Id, v: string) {
  const c = findActor(id)
  c.init = +v || 0
  c.ox = 0
  if (activeBattle().rc && c.type == 'pc') c.rdy = true
  saveCampaign()
}

export function setDexterity(id: Id, v: string) {
  findActor(id).dx = +v || 0
  saveCampaign()
}

export function nextTurn() {
  if (!state.campaign.cur) return
  const next = turns.nextTurn(state.campaign.cur)
  if (!next) return
  Object.assign(state.campaign.cur, next)
  saveCampaign()
}

export function deathSave(id: Id, roll: 's' | 'f' | '1' | '20') {
  const actor = findActor(id)
  const { changes, entry } = health.deathSave(actor, roll, activeBattle().round)
  Object.assign(actor, changes)
  activeBattle().log.push(entry)
  saveCampaign()
}

export function rollEnemies() {
  if (!state.campaign.cur) return
  const es = activeBattle().cs.filter((c) => c.type == 'en')
  if (!es.length) return alert('No enemies in the fight yet.')
  es.forEach((c) => {
    const b = initiativeBonus(c.base),
      r = 1 + Math.floor(Math.random() * 20)
    c.ir = { r, b }
    c.init = r + b
    c.dx = b
    c.ox = 0
  })
  saveCampaign()
  openDialog(
    'Enemy initiative',
    [...es]
      .sort((a, b) => b.init - a.init)
      .map(
        (c, i) =>
          `<div class=r style='border-bottom:1px solid var(--ln);padding:5px 0'><span>${escapeText(c.name)}</span><span><span style='display:inline-block;animation:dr .6s both;animation-delay:${i * 0.08}s'>🎲</span> <b style='color:${c.ir!.r == 20 ? '#e0b43c' : c.ir!.r == 1 ? '#e0483c' : 'inherit'}'>${c.ir!.r}</b> ${signedNumber(c.ir!.b)} = <b style='font-size:1.15em'>${c.init}</b></span></div>`,
      )
      .join('') +
      `<div class=mu style='margin-top:6px'>Gold = natural 20, red = natural 1. Ties break by the bonus. You can still edit any Init on the cards.</div>`,
  )
}

export function startReadyCheck() {
  if (!activeBattle().cs.some((c) => c.type == 'pc'))
    return alert('Add your party members to the fight first.')
  activeBattle().cs.forEach((c) => {
    if (c.type == 'pc') c.rdy = false
  })
  activeBattle().rc = true
  state.appliedInitiatives = {}
  state.initiatives = {}
  if (state.game && state.isOwner) state.game.resetInitiatives().catch(() => {})
  if (activeBattle().cs.some((c) => c.type == 'en')) rollEnemies()
  else saveCampaign()
}

export function beginBattle() {
  activeBattle().rc = false
  nextTurn()
}

export function cancelReadyCheck() {
  activeBattle().rc = false
  saveCampaign()
}
