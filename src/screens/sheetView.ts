import { state } from '../state.ts'
import { escapeText } from '../../views/text.ts'
import { claimedId, sheetReady, sheetError } from '../multiplayer/sheets.ts'
import { sheetFields } from '../../views/sheet.ts'

export function claimView() {
  const o = state.roster.filter((x) => !state.claims[x.id] || state.claims[x.id] == state.userId)
  return `<label>Who are you playing?<select data-change=pme><option value=''>Choose your character</option>${o.map((x) => `<option value="${x.id}">${escapeText(x.n)}</option>`).join('')}</select></label>${state.roster.length ? '' : '<div class=mu>Waiting for the DM to set up the party…</div>'}`
}

export function readyView() {
  const rc = state.live?.rc ?? [],
    mp = claimedId(),
    me = rc.find((x) => x.id == mp),
    pick = mp
      ? `<div class=r><span>Playing <b>${escapeText((rc.find((x) => x.id == mp) || state.roster.find((x) => x.id == mp) || {}).n || '')}</b></span><button data-click=unclaim>Not me</button></div>`
      : claimView()
  return `<div class=card style='border-color:#c9a24a;text-align:center'><h3>⚔ Roll for initiative!</h3><div class=mu>The DM has called for initiative.</div></div><div class=card>${pick}<div class=r><input id=pi type=number inputmode=numeric placeholder='Your initiative total' value="${escapeText(state.initiativeInput)}" data-input=initiativeDraft style='flex:1'><button class=p data-click=psub>Submit</button></div>${me && me.ok ? '<div style="color:#3fa34d">✔ Locked in. You can resubmit to change it.</div>' : ''}</div><div class=card><h3>Party</h3>${rc.map((x) => `<div class=r><span>${x.ok ? '<b style="color:#3fa34d">✔</b>' : '<span class=mu>⏳</span>'} ${escapeText(x.n)}</span><span class=mu>${x.ok ? 'Ready' : 'Waiting…'}</span></div>`).join('')}</div>`
}
export const waitingView = (m: string) =>
  `<div class=card style='text-align:center;padding:20px 10px'><div style="width:220px;height:220px;margin:0 auto 12px;border-radius:26px;overflow:hidden;background:#fdfbf9;border:3px solid #c9a24a;box-shadow:0 0 24px #8b1a2288"><img src="corgi-run.gif" alt="" width=220 height=220 style="display:block"></div><div class=mu>${m}</div></div>`

export function sheetView() {
  if (!state.game)
    return `<div class='card mu'>${state.networkError ? escapeText(state.networkError) : 'Character sheets need the shared game. Check your connection.'}</div>`
  const pid = claimedId()
  if (!pid) return `<div class=card><h3>Your character</h3>${claimView()}</div>`
  if (!state.isOwner && !sheetReady)
    return `<div class=card>${sheetError ? 'Ask the DM to approve this sheet, then check access.' : 'Checking sheet access…'} <button data-click=checkAccess>Check access</button>${claimView()}</div>`
  const s = state.sheets[pid] || {},
    n = (state.roster.find((x) => x.id == pid) || {}).n || 'Your character'
  return `<div class=card><h3>${escapeText(n)}</h3><div class=mu>Your sheet. The DM can see and edit it, and your stats feed the combat tracker.</div>${sheetFields('player', s)}<div class=r><span class=mu>${escapeText(state.sheetMessage)}</span><button data-click=unclaim>Switch character</button></div></div>`
}
