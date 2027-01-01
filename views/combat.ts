import type { Actor, Battle, Condition, Id } from '../domain/model.ts'
import { fraction } from '../domain/health.ts'

import { escapeText } from './text.ts'
export const healthColor = (value: number) => (value > 0.5 ? '#3fa34d' : value > 0.25 ? '#d4a72c' : '#c0392b')

export function healthBar(actor: Pick<Actor, 'hp' | 'max'>) {
  const ratio = fraction(actor)
  return `<div class=hp><i style="width:${Math.round(ratio * 100)}%;background:${healthColor(ratio)}"></i></div>`
}

export function conditionChips(actor: { id: Id; conds?: Condition[]; cd?: Condition[] }, editable = false) {
  return (actor.conds || actor.cd || [])
    .map((condition, index) => {
      const action = editable
        ? `data-click="ci" data-arg="${escapeText(actor.id)}" data-extra="${index}"`
        : ''
      const concentrating = condition.n === 'Concentrating'
      const detail = concentrating && condition.x ? ' · ' + escapeText(condition.x) : ''
      const duration = condition.d == null ? '' : ':' + escapeText(condition.d)
      const source = !concentrating && condition.s ? ` <small>by ${escapeText(condition.s)}</small>` : ''
      return `<span class=ch ${action}>${escapeText(condition.n)}${detail}${duration}${source}</span>`
    })
    .join('')
}

export function deathControls(actor: Actor, battle: Battle) {
  if (actor.type !== 'pc' || actor.hp > 0) return ''
  if (actor.dead) return '<div class=r><b>☠ Dead</b></div>'
  if (actor.stab) return '<div class=r><b>Stable</b></div>'
  const due = battle.turn == actor.id && actor.dr != battle.round ? '<b>🎲 Death save due</b> · ' : ''
  const last = actor.dl ? ` <span class=mu>· last: ${escapeText(actor.dl)}</span>` : ''
  const buttons = [
    ['s', '✓'],
    ['f', '✗'],
    ['20', 'Nat 20 (+2 ✓)'],
    ['1', 'Nat 1 (+2 ✗)'],
  ].map(
    ([roll, label]) =>
      `<button data-click="ds" data-arg="${escapeText(actor.id)}" data-extra="${roll}">${label}</button>`,
  )
  return `<div class=r><span>${due}Death saves ✓${actor.ok || 0} ✗${actor.fl || 0}${last}</span><span>${buttons.join(' ')}</span></div>`
}
