import { fraction, status } from './health.mjs'
import { aggregate } from './statistics.mjs'
import { initiativeOrder, skipTurn, slain } from './turns.mjs'

export const hidden = actor => actor.type === 'en' && actor.hn && !slain(actor)
export const portraitKey = actor => actor.type === 'pc' ? actor.name : actor.base || actor.name

export function snapshot(battle, party) {
  const players = new Set(battle.cs.filter(actor => actor.type === 'pc').map(actor => actor.name))
  const leaderboard = Object.create(null)
  for (const [name, stats] of Object.entries(aggregate([battle.log], party))) {
    if (players.has(name)) leaderboard[name] = [stats.dmg, stats.heal, stats.k]
  }

  // Hidden numbers follow encounter order, even when initiative changes.
  const masked = battle.cs.filter(hidden)
  function describe(actor) {
    const sk = skipTurn(actor) ? 1 : 0
    if (actor.type === 'pc') {
      return {
        id: actor.id, k: portraitKey(actor), n: actor.name, pc: 1,
        hp: actor.hp, max: actor.max, t: actor.temp, cd: actor.conds, sk,
        dr: actor.dr || 0, sb: actor.stab ? 1 : 0, dd: actor.dead ? 1 : 0
      }
    }
    const index = masked.indexOf(actor)
    const alias = masked.length > 1 ? 'Unknown ' + (index + 1) : 'Unknown creature'
    return {
      id: actor.id, k: index < 0 ? portraitKey(actor) : '', n: index < 0 ? actor.name : alias,
      st: status(actor), f: Math.round(10 * fraction(actor)) / 10, cd: actor.conds, sk
    }
  }
  return {
    round: battle.round, turn: battle.turn, fx: battle.fx || null, lb: leaderboard,
    cs: initiativeOrder(battle.cs).map(describe)
  }
}
