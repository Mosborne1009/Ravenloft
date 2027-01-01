import { claimedId } from '../multiplayer/sheets.ts'
import { state } from '../state.ts'
import { escapeText } from '../../views/text.ts'
import { claimView } from './sheetView.ts'

export function scoreboard() {
  const mp = claimedId(),
    n = mp ? (state.roster.find((x) => x.id == mp) || {}).n : ''
  const L = (state.live && state.live.ls) || {}
  if (!state.live)
    return `<div class="card mu" style='text-align:center;padding:24px'>Stats show up once the DM is sharing the game.</div>`
  const blk = (k: string, s: (typeof L)[string], me: number) =>
    `<div class=card${me ? " style='border-color:#c9a24a'" : ''}><b>${escapeText(k)}${me ? ' (you)' : ''}</b><div class=g><span>Damage: ${s.dmg}</span><span>Healing: ${s.heal}</span><span>Kills: ${s.k}</span><span>Spells cast: ${s.sp}</span><span>Highest hit: ${s.hi}</span><span>Crits: ${s.cr}</span><span>Damage taken: ${s.tk}</span><span>Times downed: ${s.dn}</span><span>Misses: ${s.ms}</span>${s.ff ? `<span>Friendly fire: ${s.ff}</span>` : ''}${s.h + s.ms ? `<span>Hit rate: ${Math.round((100 * s.h) / (s.h + s.ms))}%</span>` : ''}</div><div class=mu>${
      Object.entries(s.by || {})
        .map(([t, v]) => t + ' ' + v)
        .join(' · ') || 'No damage dealt yet'
    }</div></div>`
  const ks = Object.keys(L).sort((a, b) => L[b].dmg - L[a].dmg)
  let h = n
    ? L[n]
      ? blk(n, L[n], 1)
      : `<div class="card mu">No stats for ${escapeText(n)} yet. They appear after your first attack, spell or heal.</div>`
    : `<div class=card><h3>Which character are you?</h3>${claimView()}</div>`
  if (ks.filter((k) => k != n).length)
    h +=
      `<h3 style='margin-top:14px'>Party</h3>` +
      ks
        .filter((k) => k != n)
        .map((k) => blk(k, L[k], 0))
        .join('')
  return (
    h + `<div class=mu style='text-align:center'>Across every battle so far, including the current one.</div>`
  )
}
