import { state } from '../state.ts'
import { escapeText } from '../../views/text.ts'
import { healthColor } from '../../views/combat.ts'
import { partyStats } from '../selectors.ts'
import { avatar } from './portraits.ts'
import { gameLinks } from './links.ts'

export function partyView() {
  const on = state.game && state.isOwner,
    rows = on
      ? state.campaign.party
          .map((p) => {
            const u = state.claims[p.id],
              sh = state.sheets[p.id] || {}
            return `<div class=r><span><b>${escapeText(p.name)}</b> <span class=mu>• ${u ? 'claimed' : 'unclaimed'}${sh.cls ? ' · ' + escapeText(sh.cls) + (sh.lvl ? ' ' + sh.lvl : '') : ''}</span></span><span><button data-click=dmSheet data-arg="${escapeText(p.id)}">Sheet</button>${u ? ` <button data-click=approveSheet data-arg="${escapeText(p.id)}">Approve sheet</button><button data-click=relC data-arg="${escapeText(p.id)}">Release</button>` : ''}</span></div>`
          })
          .join('')
      : ''
  return (
    `<div class=card><h3>Add character</h3><div class=fl><label>Name<input id=pn></label><label>Max HP<input id=pm type=number inputmode=numeric></label><label>AC<input id=pa type=number inputmode=numeric></label><label>Passive Perception<input id=pp type=number inputmode=numeric></label><label>Spell save DC<input id=pd type=number inputmode=numeric></label><label>Speed (ft)<input id=ps type=number inputmode=numeric></label></div><label>Resistances / notes<input id=pr></label><button class=p data-click=addP>Add</button></div>` +
    (state.campaign.party.length
      ? `<div class=card><h3>Party health</h3>${state.campaign.party
          .map((p) => {
            const h = p.hp == null ? p.max : Math.min(p.hp, p.max),
              f = p.max ? h / p.max : 0
            return `<div style='margin:8px 0'><div class=r><span><b>${escapeText(p.name)}</b> ${p.dead ? '<span class=mu>☠ dead</span>' : ''}</span><span>HP <input type=number inputmode=numeric id=ph${p.id} value=${p.dead ? 0 : h} style='width:64px'> / ${p.max} <button data-click=setHP data-arg="${escapeText(p.id)}">Set</button></span></div><div style='height:8px;background:#0b0c10;border-radius:4px;overflow:hidden'><i style='display:block;height:100%;width:${Math.round(f * 100)}%;background:${healthColor(f)}'></i></div></div>`
          })
          .join(
            '',
          )}<div class=r><button class=p data-click=restAll>Long rest: everyone to full HP</button></div><div class=mu>Current HP carries from fight to fight and updates as you apply damage and healing.</div></div>`
      : '') +
    state.campaign.party
      .map((p) => {
        const s = partyStats(p)
        return `<div class=card><div class=r><span>${avatar((state.campaign.img || {})[p.name], p.name, 'pc')}<b>${escapeText(p.name)}</b> <span class=mu>${p.max} max HP · AC ${p.ac}</span>${s ? `<div class=mu>${s}</div>` : ''}</span><span><button data-k="${escapeText(p.name)}" data-click=pickImg>📷</button> <button data-click=edP data-arg="${escapeText(p.id)}">Edit</button> <button data-click=rmP data-arg="${escapeText(p.id)}">✕</button></span></div></div>`
      })
      .join('') +
    gameLinks() +
    (on
      ? `<div class=card><h3>Players &amp; sheets</h3>${rows || '<div class=mu>Add characters first.</div>'}<div class=mu>Players claim a character from their phone. Their sheet stats update your party automatically.</div></div>`
      : '') +
    `<div class=card><h3>Backup</h3><textarea id=bk rows=4 placeholder="Export fills this box; paste a backup here to import"></textarea><div class=r><button data-click=exp>Export JSON</button><button data-click=imp>Import JSON</button></div></div>`
  )
}
