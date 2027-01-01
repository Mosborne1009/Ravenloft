import type { Battle, Party, LogEntry } from './model.ts'
import { AC } from '../data/actions.mjs'

interface Counters {
  dmg: number
  heal: number
  k: number
  hi: number
  cr: number
  sp: number
  by: Record<string, number>
  tk: number
  dn: number
  ms: number
  h: number
  ff?: number
  gz?: number
}
const actions: Record<string, { s: boolean }> = AC
function counters(): Counters {
  return { dmg: 0, heal: 0, k: 0, hi: 0, cr: 0, sp: 0, by: {}, tk: 0, dn: 0, ms: 0, h: 0 }
}

function credit(stats: Counters, event: LogEntry) {
  if (event.ty === 'Miss') {
    stats.ms++
    return
  }
  if (event.ty === 'Healing') {
    stats.heal += event.amt
  } else if (event.ff) {
    stats.ff = (stats.ff || 0) + event.amt
    return
  } else {
    stats.dmg += event.amt
    stats.hi = Math.max(stats.hi, event.amt)
    stats.by[event.ty] = (stats.by[event.ty] || 0) + event.amt
    if (event.gz) {
      stats.ms++
      stats.gz = (stats.gz || 0) + 1
    } else if (event.amt > 0) stats.h++
  }
  if (event.kill) stats.k++
  if (event.crit) stats.cr++
  if (actions[(event.act || '').toLowerCase()]?.s) stats.sp++
}

export function aggregate(logs: LogEntry[][], party: Party) {
  const results: Record<string, Counters> = Object.create(null)
  const member = (name: string) => (party || []).some((actor) => actor.name == name)
  const stats = (name: string) => (results[name] ??= counters())
  for (const log of logs) {
    for (const event of log) {
      if (event.ty === 'Death save') continue
      if (member(event.src)) credit(stats(event.src), event)
      if (member(event.tgt) && event.ty !== 'Healing' && event.ty !== 'Miss') {
        const target = stats(event.tgt)
        target.tk += event.amt
        if (event.kill) target.dn++
      }
    }
  }
  return results
}

export function victory(battle: Battle, party: Party) {
  const players = new Set(battle.cs.filter((actor) => actor.type === 'pc').map((actor) => actor.name))
  const totals = aggregate([battle.log], party)
  return {
    rounds: battle.round,
    en: battle.cs.filter((actor) => actor.type === 'en' && !actor.fled).length,
    fl: battle.cs.filter((actor) => actor.type === 'en' && actor.fled).length,
    rows: Object.entries(totals)
      .filter(([name]) => players.has(name))
      .sort((a, b) => b[1].dmg - a[1].dmg)
      .map(([n, s]) => ({ n, d: s.dmg, h: s.heal, k: s.k, hi: s.hi, c: s.cr })),
  }
}
