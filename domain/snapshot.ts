import type { Actor, Battle, Party, Campaign } from './model.ts'
import { fraction, status } from './health.ts'
import { aggregate, victory } from './statistics.ts'
import { initiativeOrder, skipTurn, slain } from './turns.ts'

export const hidden = (actor: Actor) => actor.type === 'en' && actor.hn && !slain(actor)
export const portraitKey = (actor: Actor) => (actor.type === 'pc' ? actor.name : actor.base || actor.name)

export function snapshot(battle: Battle, party: Party) {
  const players = new Set(battle.cs.filter((actor) => actor.type === 'pc').map((actor) => actor.name))
  const leaderboard: Record<string, number[]> = Object.create(null)
  for (const [name, stats] of Object.entries(aggregate([battle.log], party))) {
    if (players.has(name)) leaderboard[name] = [stats.dmg, stats.heal, stats.k]
  }

  // Hidden numbers follow encounter order, even when initiative changes.
  const masked = battle.cs.filter(hidden)
  const aliasFor = (index: number) => (masked.length > 1 ? 'Unknown ' + (index + 1) : 'Unknown creature')
  function publicConditions(actor: Actor) {
    return (actor.conds ?? []).map(({ n, d, s, cc, x }) => {
      const index = masked.findIndex(
        (source) =>
          source.name === s || (source.base === s && !!s) || (cc != null && String(source.id) === String(cc)),
      )
      // Never forward a DM condition object or its private concentration link.
      const source = index >= 0 ? aliasFor(index) : s
      return {
        n,
        d,
        ...(n !== 'Concentrating' && source ? { s: source } : {}),
        ...(n === 'Concentrating' && !hidden(actor) && index < 0 && x ? { x } : {}),
      }
    })
  }
  function describe(actor: Actor) {
    const sk = skipTurn(actor) ? 1 : 0
    if (actor.type === 'pc') {
      return {
        id: actor.id,
        k: portraitKey(actor),
        n: actor.name,
        pc: 1,
        hp: actor.hp,
        max: actor.max,
        t: actor.temp,
        cd: publicConditions(actor),
        sk,
        dr: actor.dr || 0,
        sb: actor.stab ? 1 : 0,
        dd: actor.dead ? 1 : 0,
      }
    }
    const index = masked.indexOf(actor)
    return {
      id: actor.id,
      k: index < 0 ? portraitKey(actor) : '',
      n: index < 0 ? actor.name : aliasFor(index),
      st: status(actor),
      f: Math.round(10 * fraction(actor)) / 10,
      cd: publicConditions(actor),
      sk,
    }
  }
  return {
    round: battle.round,
    turn: battle.turn,
    fx: battle.fx || null,
    lb: leaderboard,
    cs: initiativeOrder(battle.cs).map(describe),
  }
}

// Keep the shared payload separate from the private DM campaign and sheets.
export function liveView(state: Campaign, sharing: boolean) {
  if (!sharing) return { off: 1 }
  const { cur, party, battles } = state
  const view = cur ? snapshot(cur, party) : { none: 1 }
  const logs = battles.map((battle) => battle.log)
  if (cur) logs.push(cur.log)
  const names = new Set(party.map((member) => member.name))
  const ls = Object.fromEntries(Object.entries(aggregate(logs, party)).filter(([name]) => names.has(name)))
  const im: Record<string, string> = {}
  if (cur && state.img) {
    for (const actor of cur.cs) {
      if (hidden(actor)) continue
      const key = portraitKey(actor)
      if (state.img[key]) im[key] = state.img[key]
    }
  }
  const victoryData = cur?.won ? victory(cur, party) : null
  const rc = cur?.rc
    ? cur.cs
        .filter((actor) => actor.type === 'pc')
        .map((actor) => ({ id: actor.pid || actor.id, n: actor.name, ok: !!actor.rdy }))
    : null
  return { ...view, ls, gfx: state.gfx || null, im, chest: null, victory: victoryData, rc }
}

type Shared = Extract<ReturnType<typeof liveView>, { ls: unknown }>
export type Live = Omit<Shared, 'none'> & Partial<ReturnType<typeof snapshot>> & { none?: number }
export type Character = ReturnType<typeof snapshot>['cs'][number]
export type PlayerCharacter = Extract<Character, { pc: number }>
