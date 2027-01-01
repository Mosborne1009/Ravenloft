import { reconcileBattle } from '../domain/reconcile.ts'
import type { Campaign } from '../domain/model.ts'
import { state, mirrorStore, storageKey } from './state.ts'
import { showAlert as alert } from '../views/dialog.ts'
import { showDefeat, showFall } from './screens/effects.ts'
import { refresh } from './refresh.ts'
import * as storage from '../services/storage.ts'
import { publishLive, publishParty, scheduleSync } from './multiplayer/publish.ts'

export function replaceCampaign(incoming: Campaign) {
  state.campaign = incoming
  state.undoStack = []
  state.previousBattle = JSON.stringify(state.campaign.cur)
}

export async function saveMirror(json: string, time: number, localSaved: boolean) {
  const mirrored = await mirrorStore.set(json, time).catch(() => false)
  if (!localSaved && !mirrored) alert('Browser storage failed. Export JSON before closing this tab.')
}

export function saveCampaign() {
  const c = state.campaign.cur
  if (c) reconcileBattle(c, state.campaign.party)
  const now = JSON.stringify(c)
  if (now !== state.previousBattle) {
    try {
      const p = JSON.parse(state.previousBattle) as Campaign['cur']
      if (p && c && p.id == c.id) {
        const dd = c.cs.filter(
          (x) => x.type == 'en' && x.hp <= 0 && ((p.cs.find((y) => y.id == x.id) || {}).hp || 0) > 0,
        )
        if (dd.length) showDefeat(dd)
        const dn = c.cs.filter(
            (x) =>
              x.type == 'pc' && x.hp <= 0 && !x.dead && ((p.cs.find((y) => y.id == x.id) || {}).hp || 0) > 0,
          ),
          dx = c.cs.filter((x) => x.type == 'pc' && x.dead && !(p.cs.find((y) => y.id == x.id) || {}).dead)
        if (dx.length) showFall(dx, 1)
        else if (dn.length) showFall(dn, 0)
        if (c.won) {
          const r = Math.max(state.criticalUntil, state.defeatUntil) - Date.now()
          if (r > 0) setTimeout(() => refresh(), r + 80)
        }
      }
    } catch (e) {}
    state.undoStack.push(state.previousBattle)
    if (state.undoStack.length > 25) state.undoStack.shift()
    state.previousBattle = now
  }
  state.timestamp = Date.now()
  const json = JSON.stringify(state.campaign)
  const localSaved = storage.writeLocal(storageKey, json, state.timestamp)
  publishLive()
  refresh()
  saveMirror(json, state.timestamp, localSaved)
  publishParty()
  scheduleSync()
}

export function undo() {
  if (!state.undoStack.length) return
  state.previousBattle = state.undoStack.pop()!
  state.campaign.cur = JSON.parse(state.previousBattle) as Campaign['cur']
  if (
    state.campaign.cur &&
    state.campaign.battles.length &&
    state.campaign.battles[state.campaign.battles.length - 1].id == state.campaign.cur.id
  )
    state.campaign.battles.pop()
  saveCampaign()
}
