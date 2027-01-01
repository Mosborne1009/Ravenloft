import type { Actor, Battle } from './model.ts'
export const slain = (actor: Actor) => (actor.type === 'en' && actor.hp <= 0) || actor.dead
export const skipTurn = (actor: Actor) => slain(actor) || actor.stab || actor.fled

export function initiativeOrder(actors: Actor[]) {
  // Stable sort preserves insertion order when all three keys tie.
  return [...actors].sort((a, b) => b.init - a.init || (b.ox || 0) - (a.ox || 0) || (b.dx || 0) - (a.dx || 0))
}

export function nextTurn(battle: Battle) {
  const order = initiativeOrder(battle.cs)
  if (!order.length) return null
  let index = order.findIndex((actor) => actor.id == battle.turn)
  const outgoing = order[index]
  const conditions = outgoing?.conds
    .map((effect) => (effect.d == null ? effect : { ...effect, d: effect.d - 1 }))
    .filter((effect) => effect.d == null || effect.d > 0)

  let round = battle.round
  let skipped = 0
  // Preserve the original bounded scan even when every actor is inactive.
  do {
    index++
    if (index >= order.length) {
      index = 0
      round++
    }
  } while (skipTurn(order[index]) && ++skipped <= order.length)

  const refresh = round > battle.round
  return {
    turn: order[index].id,
    round,
    cs: battle.cs.map((actor) => {
      let result = actor === outgoing ? { ...actor, conds: conditions } : actor
      if (refresh && actor.lm) result = { ...result, la: actor.lm }
      return result
    }),
  }
}
