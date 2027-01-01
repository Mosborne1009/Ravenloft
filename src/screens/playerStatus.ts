import { sharedBattle } from '../state.ts'
import type { PlayerCharacter } from '../../domain/snapshot.ts'
import { claimedId } from '../multiplayer/sheets.ts'
import { state, isPlayer } from '../state.ts'
import { escapeText } from '../../views/text.ts'
import { healthStatus } from '../selectors.ts'
import { healthBar, conditionChips } from '../../views/combat.ts'
import { refresh } from '../refresh.ts'
let lastAlert = '',
  deathDismissed = false,
  previousSaves: number[] | null = null,
  saveAnimationStart = 0,
  dropAnimationStart = 0,
  previousHealth: number | null = null

export function dismissDeath() {
  deathDismissed = true
}

export function dismissDrop() {
  dropAnimationStart = 0
}

export function dismissSave() {
  saveAnimationStart = 0
}

export function myCharacter() {
  const pid = claimedId()
  if (!pid || !state.live?.cs) return null
  const n = (state.roster.find((x) => x.id == pid) || {}).n
  return sharedBattle().cs.find((c): c is PlayerCharacter => !!c.pc && c.n == n) || null
}

export function turnInfo() {
  const A = sharedBattle().cs.filter((c) => !c.sk),
    i = A.findIndex((c) => c.id == sharedBattle().turn),
    me = myCharacter()
  let d = null
  if (me && i >= 0) {
    const j = A.findIndex((c) => c.id == me.id)
    if (j >= 0) d = (j - i + A.length) % A.length
  }
  return { A, i, me, d }
}

export function playerAlert() {
  const t = turnInfo(),
    st = t.d === 0 ? 'up' : t.d === 1 ? 'deck' : ''
  if (st !== lastAlert) {
    lastAlert = st
  }
  document.title =
    st == 'up'
      ? "⚔ YOU'RE UP! – Critical Cowboy"
      : st == 'deck'
        ? "🔜 You're on deck – Critical Cowboy"
        : 'Critical Cowboy'
}

export function banner() {
  const t = turnInfo(),
    cur = t.A[t.i]
  if (!sharedBattle().turn || !cur) return ''
  if (!t.me)
    return `<div class=ban><small>Open <b style='display:inline;font-size:inherit'>My sheet</b> and choose your character to get “you’re up” alerts.</small></div>`
  const dwn = t.me.hp <= 0
  if (dwn && t.d === 0)
    return `<div class="ban up"><img class=tok src="reaper-run.gif" alt="" data-fallback=skull><b>${t.me.dr == sharedBattle().round ? 'Death save rolled' : 'Death saving throw'}</b><small>${t.me.dr == sharedBattle().round ? 'The roll is made. The result stays secret.' : 'Your fate is in the dice. The result stays secret.'}</small></div>`
  if (dwn && t.d === 1)
    return `<div class="ban deck"><b>🔜 You’re on deck</b><small>Your turn is a death saving throw. The result stays secret.</small></div>`
  if (t.d === 0)
    return `<div class="ban up"><b>⚔ YOU’RE UP, ${escapeText(t.me.n)}!</b><small>Round ${sharedBattle().round} · tell the DM what you do</small></div>`
  if (t.d === 1)
    return `<div class="ban deck"><b>🔜 You’re on deck</b><small>${escapeText(cur.n)} is up now. You’re next, so get ready!</small></div>`
  if (t.d === 2)
    return `<div class=ban><b>Almost up</b><small>${escapeText(cur.n)} is up. You’re 2 turns away.</small></div>`
  if (t.d != null && t.d > 2)
    return `<div class=ban><b>${escapeText(cur.n)}’s turn</b><small>You’re ${t.d} turns away.</small></div>`
  return `<div class=ban><b>${escapeText(cur.n)}’s turn</b></div>`
}

export function characterView(me: PlayerCharacter) {
  if (!me) return ''
  const img = (sharedBattle().im || {})[me.k],
    sx = healthStatus({ hp: me.hp, max: me.max })
  return `<div class="card mec"><div class=me>${img ? `<img src="${img}" alt="">` : `<div class=m0>${escapeText((me.n || '?')[0])}</div>`}<div style='flex:1;min-width:0'><big>${escapeText(me.n)}</big><div class=r><span>HP <b>${me.hp}/${me.max}</b>${me.t ? ` <span class=mu>+${me.t} temp</span>` : ''}</span><span class="st ${sx.replace(' ', '')}">${sx}</span></div>${healthBar({ hp: me.hp, max: me.max })}<div>${conditionChips(me)}</div></div></div></div>`
}

export function deathView() {
  const me = myCharacter()
  if (!me || !me.dd) {
    deathDismissed = false
    return ''
  }
  if (deathDismissed) return ''
  return `<div class=dscr><div class=dfl><img src="death-screen-v3.gif" alt="" data-fallback=skull></div><h1>YOU HAVE FALLEN</h1><div class=mu>Rest, ${escapeText(me.n)}. The mists of Barovia claim another soul.</div><button class=p data-click=dismissDeath>Continue watching</button></div>`
}

export function savesView(me: PlayerCharacter | null) {
  if (!me || me.dd) {
    previousSaves = null
    return ''
  }
  const cur = [me.sb || 0, me.hp > 0 ? 1 : 0],
    was = previousSaves
  previousSaves = cur
  if (was && (cur[0] > was[0] || (was[1] === 0 && cur[1] === 1))) {
    saveAnimationStart = Date.now()
    setTimeout(() => {
      saveAnimationStart = 0
      if (isPlayer || state.mode == 'pl') refresh()
    }, 6200)
  }
  if (!saveAnimationStart) return ''
  return `<div class=dscr data-click=dismissSave><img src="death-save.gif" alt="" data-fallback=save><h1>YOU HOLD ON</h1><div class=mu>The dice favor you tonight, ${escapeText(me.n)}.</div></div>`
}

export function deathPopup(me: PlayerCharacter | null) {
  const dn = !!(me && me.hp <= 0 && !me.dd),
    was = previousHealth
  previousHealth = me ? (dn ? 0 : 1) : null
  if (dn && was === 1) {
    dropAnimationStart = Date.now()
    setTimeout(() => {
      dropAnimationStart = 0
      if (isPlayer || state.mode == 'pl') refresh()
    }, 4200)
  }
  if (!dropAnimationStart || !dn) return ''
  return `<div class=dpop data-click=dismissDrop><img src="reaper-run.gif" alt="" data-fallback=skull><h1>YOU’RE DOWN</h1><div class=mu>Death saving throws begin on your turn.</div></div>`
}
