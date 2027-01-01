import { activeBattle } from './state.ts'
import type { Id, Member, LogEntry, Actor, Template } from '../domain/model.ts'
import { state } from './state.ts'
import { PF, TPL, ENC, IB } from '../data/monsters.ts'
import * as turns from '../domain/turns.ts'
import * as health from '../domain/health.ts'
import { escapeText } from '../views/text.ts'
import * as statistics from '../domain/statistics.ts'
import * as visibility from '../domain/snapshot.ts'
export const monsterFeatures = (t = '') => {
  const x = (state.campaign.tpl || {})[t],
    b = PF[t] || {}
  return x && x[3] ? { ...b, t: x[3] } : b
}
export const templates = (): Record<string, Template> => ({ ...TPL, ...(state.campaign.tpl || {}) }),
  encounters = (): Record<string, [string, number][]> => ({ ...(state.campaign.enc || {}), ...ENC })
export const findActor = (id: Id | null) => activeBattle().cs.find((c) => c.id == id)!
export const orderedActors = () => turns.initiativeOrder(activeBattle().cs)
export const healthFraction = (actor: Actor) => health.fraction(actor)
export const healthStatus = health.status
export const skipTurn = (actor: Actor) => turns.skipTurn(actor)
export const slain = (actor: Actor) => turns.slain(actor)
export const initiativeBonus = (t = '') => {
  const x = (state.campaign.tpl || {})[t]
  return x && x[2] != null ? x[2] : IB[t] || 0
}
export const signedNumber = (n: number) => (n < 0 ? '−' : '+') + Math.abs(n)
export const partyStats = (p: Member) =>
  [
    p.pp ? 'Passive Perception ' + p.pp : '',
    p.dc ? 'Spell DC ' + p.dc : '',
    p.sp ? 'Speed ' + p.sp + ' ft' : '',
    p.rs ? escapeText(p.rs) : '',
  ]
    .filter(Boolean)
    .join(' · ')
export const aggregateStats = (logs: LogEntry[][]) => statistics.aggregate(logs, state.campaign.party)
export const hidden = (actor: Actor) => visibility.hidden(actor)
export const victory = () => statistics.victory(activeBattle(), state.campaign.party)
