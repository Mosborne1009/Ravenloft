import { state, isPlayer, gameId, select } from './state.ts'
import { criticalEffect, showDefeat } from './screens/effects.ts'
import { header, navigation } from '../views/navigation.ts'
import { playerView } from './screens/playerView.ts'
import { combatView } from './screens/combatView.ts'
import { preparationView } from './screens/preparation.ts'
import { partyView } from './screens/partyView.ts'
import { historyView, lifetimeView } from './screens/historyView.ts'
import { findActor, victory } from './selectors.ts'
import { actionDialog, infoDialog } from './screens/actionView.ts'
import { dialog } from '../views/dialog.ts'
import { victoryView } from './screens/victory.ts'
import { lootBlock } from './screens/rewards.ts'
import { renderLootDraft } from './campaign/loot.ts'

export function earlyEffects() {
  if (!state.live) return
  if (state.effectReady && state.live.fx && state.live.fx.id !== state.effectId) {
    state.effectId = state.live.fx.id
    state.criticalUntil = Date.now() + 4000
    criticalEffect(state.live.fx.k)
  }
  if (state.graphicReady && state.live.gfx && state.live.gfx.id !== state.graphicId) {
    const g = state.live.gfx
    state.graphicId = g.id
    state.caption = (g.c ? g.c + ' · ' : '') + (g.k == 'hit' ? 'NATURAL 20' : 'NATURAL 1')
    state.criticalUntil = Date.now() + 4000
    criticalEffect(g.k)
  }
}

export function render() {
  const a = document.activeElement,
    pl = state.mode == 'pl'
  /* don't redraw under a player who is typing */
  if (pl && a && a.id && a.id.indexOf('sh_') == 0) {
    earlyEffects()
    return
  }
  const k = state.live && state.live.rc ? JSON.stringify(state.live.rc) : ''
  if (pl && a && a.id == 'pi' && k === state.initiativeKey) {
    earlyEffects()
    return
  }
  state.initiativeKey = k
  if (pl && state.live) {
    if (!state.graphicReady) {
      state.graphicReady = true
      state.graphicId = state.live.gfx ? state.live.gfx.id : null
    } else if (state.live.gfx && state.live.gfx.id !== state.graphicId) {
      state.graphicId = state.live.gfx.id
      const g = state.live.gfx
      state.caption = g.c
        ? g.c + ' · ' + (g.k == 'hit' ? 'NATURAL 20' : 'NATURAL 1')
        : g.k == 'hit'
          ? 'NATURAL 20'
          : 'NATURAL 1'
      state.criticalUntil = Date.now() + 4000
      criticalEffect(g.k)
    }
  }
  if (pl && state.live && state.live.cs) {
    let fxk = null
    if (!state.effectReady) {
      state.effectReady = true
      state.effectId = state.live.fx ? state.live.fx.id : null
    } else if (state.live.fx && state.live.fx.id !== state.effectId) {
      state.effectId = state.live.fx.id
      fxk = state.live.fx.k
      state.criticalUntil = Date.now() + 4000
    }
    if (state.previousLive && state.previousLive.cs) {
      const d = state.live.cs.filter((c) => {
        const o = !c.pc && c.st == 'Down' && state.previousLive?.cs?.find((x) => x.id == c.id)
        return o && o.st != 'Down'
      })
      if (d.length) showDefeat(d.map((c) => ({ name: c.n })))
    }
    state.previousLive = state.live
    if (fxk) criticalEffect(fxk)
    if (state.live.victory && !state.playerDone) {
      const r = Math.max(state.criticalUntil, state.defeatUntil) - Date.now()
      if (r > 0) setTimeout(() => render(), r + 80)
    }
  }
  let h =
    header(pl, isPlayer, Boolean(state.sharing && gameId)) +
    (pl
      ? playerView()
      : {
          combat: combatView,
          prep: preparationView,
          party: partyView,
          hist: historyView,
          life: lifetimeView,
        }[state.activeTab]()) +
    (state.actionTarget &&
    state.campaign.cur &&
    (state.actionTarget == 'env' || findActor(state.actionTarget))
      ? actionDialog()
      : '') +
    (pl ? '' : navigation(state.activeTab))
  if (state.infoTarget && state.campaign.cur && findActor(state.infoTarget)) h += infoDialog()
  if (state.dialog) h += dialog(state.dialog)
  if (
    !pl &&
    state.campaign.cur &&
    state.campaign.cur.won &&
    !state.reviewedVictories[state.campaign.cur.id] &&
    Date.now() >= Math.max(state.criticalUntil, state.defeatUntil)
  )
    h += victoryView(
      victory(),
      lootBlock() +
        `<div class=r style='justify-content:center;margin-top:12px'><button data-click=vrev>Review battle</button><button class=p data-click=goHome>Save &amp; go home</button></div>`,
      'd' + state.campaign.cur.id,
    )
  select('#app').innerHTML = h
  renderLootDraft()
}
