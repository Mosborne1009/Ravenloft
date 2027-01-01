import { state, gameId } from '../state.ts'
import { sheetView, readyView, waitingView } from './sheetView.ts'
import { scoreboard } from './scoreboard.ts'
import { escapeText } from '../../views/text.ts'
import { victoryStart, victoryView } from './victory.ts'
import { battleList } from './battleList.ts'

export function playerView() {
  return (
    playerLayout() +
    (state.sheetOpen
      ? `<div class=ov data-click=backdrop><div style='width:100%;max-width:420px'>${sheetView()}<div class=r style='justify-content:center'><button class=p data-click=closeSheet>Close</button></div></div></div>`
      : '')
  )
}

export function playerLayout() {
  const nav = `<div class=r style='justify-content:center;gap:8px'><button class="${state.playerTab == 'b' ? 'p' : ''}" data-click=ptab data-arg="b">Battle${state.live && state.live.rc ? ' ❗' : ''}</button><button class="${state.sheetOpen ? 'p' : ''}" data-click=openSheet>My sheet</button><button class="${state.playerTab == 't' ? 'p' : ''}" data-click=ptab data-arg="t">My stats</button></div>`
  if (state.playerTab == 't') return nav + scoreboard()
  if (state.live && state.live.rc) return nav + readyView()

  if (!state.live)
    return (
      nav +
      (state.networkError || !window.FB_CONFIG || !gameId
        ? `<div class="card mu" style='text-align:center;padding:30px'>${state.networkError ? escapeText(state.networkError) : !window.FB_CONFIG ? 'Live view isn’t set up in this copy yet.' : 'Create a shared game on the Party tab to use the live view.'}</div>`
        : waitingView(state.game ? 'Waiting for the DM to start sharing…' : 'Connecting…'))
    )
  if (!state.live.victory && !state.live.none) {
    state.playerDone = false
    delete victoryStart.p
  }
  const pend =
      state.live.cs &&
      state.previousLive &&
      state.previousLive.cs &&
      state.live.cs.some(
        (c) =>
          !c.pc && c.st == 'Down' && (state.previousLive?.cs?.find((x) => x.id == c.id) || {}).st != 'Down',
      ),
    vhold =
      pend ||
      (state.effectReady && state.live.fx && state.live.fx.id !== state.effectId) ||
      Math.max(state.criticalUntil, state.defeatUntil) > Date.now()
  if (state.live.victory && !state.playerDone && !vhold)
    return (
      nav +
      victoryView(
        state.live.victory,
        `<div class=r style='justify-content:center;margin-top:12px'><button class=p data-click=pcont>Continue</button></div>`,
        'p',
      )
    )
  if (state.live.none || (state.live.victory && !vhold))
    return nav + waitingView('Waiting for the next battle…')
  return nav + battleList()
}
