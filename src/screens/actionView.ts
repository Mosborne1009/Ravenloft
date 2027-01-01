import { activeBattle } from '../state.ts'
import { state } from '../state.ts'
import { findActor, monsterFeatures, slain, partyStats } from '../selectors.ts'
import { escapeText } from '../../views/text.ts'
import { AC, ACT, TYPES } from '../../data/actions.ts'
import { SPL } from '../../data/spells.ts'
import { portraitKey, avatar } from './portraits.ts'
import { FX } from '../../data/conditions.ts'

export function actionDialog() {
  const c = activeBattle(),
    s =
      state.actionTarget == 'env'
        ? { base: '', name: 'Environment / hazard' }
        : findActor(state.actionTarget),
    p = state.actionTarget != 'env' && monsterFeatures(s.base)
  return `<div class=ov><div class=card><h3>${escapeText(s.name)} acts</h3>${p ? `<div class=mu style='margin-bottom:6px'>${escapeText(p.t)}</div>` : ''}<label>Action / spell<input id=mx list=al data-input=fillT autocomplete=off placeholder="Type to search or write your own"></label><div id=sph class=mu style='margin:-2px 0 6px'></div><datalist id=al>${Object.values(
    AC,
  )
    .map((a) => a.n)
    .concat(Object.values(SPL).map((x) => x.n))
    .concat(Object.keys(ACT))
    .filter((n, i, a) => a.indexOf(n) == i)
    .map((n) => `<option value="${escapeText(n)}">`)
    .join(
      '',
    )}</datalist><label>Target(s)</label><div class=pbar><button type=button data-click=pkAll data-arg="pc">All party</button><button type=button data-click=pkAll data-arg="en">All enemies</button><button type=button data-click=pkAll data-arg="">Clear</button></div><div class=pgrid>${c.cs
    .filter((x) => !x.fled && (!slain(x) || (x.dead && x.type == 'pc')))
    .map((x) => {
      const im = state.campaign.img && state.campaign.img[portraitKey(x)],
        p = x.max ? Math.max(0, x.hp) / x.max : 0
      return `<div class="pk ${x.type == 'pc' ? 'pc' : 'en'} ${x.dead ? 'dd' : ''}" data-pk=${x.id} data-click=pkTog><input type=checkbox class=mt2 value=${x.id} hidden><select class=mm data-i=${x.id} hidden><option value=1>Full</option><option value=.5>½</option><option value=2>×2</option><option value=0>0</option></select><div class=pkc>✓</div><div class=pkv data-click=cycleTarget>Full</div><div class=pkp>${im ? `<img src="${im}" alt="">` : escapeText((x.name || '?').trim()[0] || '?')}</div>${x.dead ? '' : `<div class=pkh><i style="width:${Math.round(p * 100)}%;background:${p > 0.5 ? '#3fbf5a' : p > 0.25 ? '#e0b43c' : '#d4404a'}"></i></div>`}<div class=pkn>${escapeText(x.name)}<small>${x.dead ? '☠ needs Revivify' : x.hp + '/' + x.max}</small></div></div>`
    })
    .join(
      '',
    )}</div><div class=g><label>Amount (each) <button type=button data-click=rollA style='padding:2px 8px;margin-left:6px'>🎲 Roll</button><input type=text inputmode=text id=ma placeholder='12 or 3d6+2'></label><label>Type (Healing heals)<select id=mt>${TYPES.map((x) => `<option>${x}</option>`).join('')}</select></label></div><label><input type=checkbox id=mc> Critical hit</label><label><input type=checkbox id=mf> Friendly fire <span class=mu>(damage to an ally: not counted as damage dealt, hits, kills or crits. Hitting someone on your own side is flagged automatically.)</span></label><h3 style='font-size:14px;margin:12px 0 4px'>Effect on the targets (optional)</h3><div class=mu style='margin-bottom:4px'>Choose a spell like Bless or Hunter’s Mark above and this fills in. Leave Amount blank for a pure effect. Targets can include the caster.</div><div class=fl><label>Condition / effect<input id=ef list=cfl autocomplete=off placeholder='Blessed, Hunter’s Mark…'></label><label>Rounds (blank = until removed)<input id=er type=number inputmode=numeric></label></div><datalist id=cfl>${Object.keys(
    FX,
  )
    .map((k) => `<option value="${escapeText(k)}">`)
    .join(
      '',
    )}</datalist><label style='color:var(--tx);display:flex;gap:8px;align-items:center'><input type=checkbox id=ek> Caster is concentrating (effect ends with it)</label><div class=r><button class=p data-click=ap>Apply</button>${state.actionTarget == 'env' ? '' : `<button data-click=miss title='Log a missed attack'>Missed</button><button data-click=criticalFail title='Natural 1: log a critical fail'>Crit fail</button><button data-click=gz title='Missed, but a Graze weapon (Greatsword, Glaive) still deals your ability modifier. Put that number in Amount.'>Graze</button>`}<button data-click=cm>Cancel</button></div></div></div>`
}

export function infoDialog() {
  const c = findActor(state.infoTarget),
    p = monsterFeatures(c.base),
    pc = state.campaign.party.find((x) => x.id == c.pid),
    st = pc && partyStats(pc)
  return `<div class=ov><div class=card><h3>${escapeText(c.name)}</h3>${st ? `<div class=mu style='margin-bottom:6px'>${st}</div>` : ''}${p.t ? `<p>${escapeText(p.t)}</p>` : '<p class=mu>No profile. Use notes below.</p>'}<div class=r><span>${avatar((state.campaign.img || {})[portraitKey(c)], c.name, c.type) || '<span class=mu>No portrait</span>'}</span><span><button data-k="${escapeText(portraitKey(c))}" data-click=pickImg>📷 ${(state.campaign.img || {})[portraitKey(c)] ? 'Change' : 'Add'} portrait</button>${(state.campaign.img || {})[portraitKey(c)] ? ` <button data-k="${escapeText(portraitKey(c))}" data-click=delImg>Remove</button>` : ''}</span></div>${c.type == 'en' ? `<div class=fl><label>Name<input id=inn value="${escapeText(c.name)}"></label><label>Max HP<input id=inh type=number inputmode=numeric value=${c.max}></label><label>AC<input id=ina type=number inputmode=numeric value=${c.ac}></label></div>` : ''}<label>DM notes<textarea id=nt rows=3>${escapeText(c.note || '')}</textarea></label><div class=r><button class=p data-click=svN>Save</button><button data-click=closeInfo>Close</button></div></div></div>`
}
