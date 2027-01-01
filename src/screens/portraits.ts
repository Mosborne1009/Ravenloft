import { sharedBattle } from '../state.ts'
import { activeBattle } from '../state.ts'
import type { Id, Actor } from '../../domain/model.ts'
import * as visibility from '../../domain/snapshot.ts'
import { escapeText } from '../../views/text.ts'
import { healthColor } from '../../views/combat.ts'
import { orderedActors, skipTurn, healthFraction } from '../selectors.ts'
import { state } from '../state.ts'
export const portraitKey = (actor: Actor) => visibility.portraitKey(actor)

export function avatar(src: string | undefined, n: string, cls?: string) {
  return src ? `<img class="av ${cls || ''}" src="${src}" alt="">` : ''
}

export function tile(o: {
  src?: string
  n: string
  en: boolean
  cur: boolean
  dn?: boolean
  c?: string
  p: number
  id?: Id
}) {
  return `<div class="tl ${o.en ? 'en' : 'pc'} ${o.cur ? 'cur' : ''} ${o.dn ? 'dn' : ''}" ${o.id ? `data-click=scrollActor data-arg="${escapeText(o.id)}"` : ''}><div class=ph>${o.src ? `<img src="${o.src}" alt="">` : escapeText((o.n || '?').trim()[0] || '?')}</div><div class=hp><i style="width:${Math.round(o.p * 100)}%;background:${o.c || healthColor(o.p)}"></i></div><span>${escapeText(o.n)}</span></div>`
}

export function turnStrip() {
  const s = orderedActors().filter((c) => !skipTurn(c))
  if (!s.length) return ''
  let i = s.findIndex((c) => c.id == activeBattle().turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i)),
    M = state.campaign.img || {}
  return `<div class=stp>${r.map((c, k) => tile({ src: M[portraitKey(c)], n: c.name, en: c.type == 'en', cur: k == 0 && !!activeBattle().turn, p: healthFraction(c), id: c.id })).join('')}</div>`
}

export function playerStrip() {
  const M = sharedBattle().im || {},
    s = sharedBattle().cs.filter((c) => !c.sk)
  if (!s.length) return ''
  let i = s.findIndex((c) => c.id == sharedBattle().turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i))
  return `<div class=stp>${r.map((c, k) => tile({ src: M[c.k], n: c.n, en: !c.pc, cur: k == 0 && !!sharedBattle().turn, p: c.pc ? (c.max ? c.hp / c.max : 0) : c.f != null ? Math.max(c.f, c.f > 0 ? 0.06 : 0) : c.st == 'Healthy' ? 1 : c.st == 'Bloodied' ? 0.4 : 0.1, c: c.pc ? '' : c.st == 'Healthy' ? '#3fa34d' : c.st == 'Bloodied' ? '#d4a72c' : '#c0392b' })).join('')}</div>`
}
