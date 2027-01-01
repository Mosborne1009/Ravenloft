import { lootCard } from './rewards.ts'
import { state } from '../state.ts'
import { graphicsControls, lineup } from './lineup.ts'
import { encounters, monsterFeatures, templates } from '../selectors.ts'
import { escapeText } from '../../views/text.ts'
import { portraitKey, turnStrip } from './portraits.ts'

export function combatView() {
  const chest = lootCard()
  if (!state.campaign.cur)
    return (
      chest +
      graphicsControls() +
      `<div class=card><h3>Start a battle</h3><div class=g>${Object.keys(encounters())
        .map((k) => `<button data-click=newB data-k="${escapeText(k)}">${escapeText(k)}</button>`)
        .join('')}</div><div class=r><button data-click=emptyBattle>Empty battle</button></div></div>`
    )
  const c = state.campaign.cur,
    t = c.cs.find((x) => x.id == c.turn),
    inIds = c.cs.map((x) => x.pid),
    free = state.campaign.party.filter((p) => !inIds.includes(p.id)),
    pcs = c.cs.filter((x) => x.type == 'pc')
  const ready = c.rc
    ? `<div class=card style='border-color:#c9a24a'><h3>⚔ Ready check · ${pcs.filter((x) => x.rdy).length}/${pcs.length}</h3><div class=stp style='flex-wrap:wrap;justify-content:center'>${pcs
        .map((x) => {
          const im = (state.campaign.img || {})[portraitKey(x)]
          return `<div class="tl big pc ${x.rdy ? '' : 'dn'}" style='cursor:default'><div class=ph>${im ? `<img src="${im}" alt="">` : escapeText((x.name || '?')[0])}${x.rdy ? '<div class=ov2>✔</div>' : ''}</div><span><b>${escapeText(x.name)}</b></span><span>${x.rdy ? 'Init ' + x.init : 'waiting…'}</span></div>`
        })
        .join(
          '',
        )}</div><div class=r><button class=p data-click=beginB>Begin battle</button><button data-click=cancelRC>Cancel</button></div><div class=mu>Players enter their own totals in Player view. You can also type a player’s Init on their card.</div></div>`
    : ''
  const lair = c.cs.some((x) => (monsterFeatures(x.base) || {}).lair)
    ? `<div class='card mu'>🏰 Lair actions on initiative 20 if fighting in the lair. Legendary actions at the end of other creatures’ turns.</div>`
    : ''
  const call =
    !c.rc && !c.turn && pcs.length ? `<button class=p data-click=startRC>⚔ Call for initiative</button>` : ''
  const roll = !c.turn ? `<button data-click=rollE>🎲 Roll enemy initiative</button>` : ''
  return (
    ready +
    chest +
    lair +
    `<div class=card><div class=r><b>Round ${c.round}</b><span class=mu>${t ? 'Turn: ' + escapeText(t.name) : 'Set initiative, then Next Turn'}</span></div><div class=r>${call}${roll}<button class=p data-click=nx>Next Turn</button><button data-click=dm data-arg="env">Environment</button><button data-click=undo>↶ Undo</button><button data-click=endB>End &amp; Save</button></div></div>${turnStrip()}${lineup()}<div class=card><h3>Add to fight</h3>${free.length > 1 ? `<div class=r><button class=p data-click=addAll>Add all (${free.length})</button><span class=mu>uses the HP shown for each</span></div>` : ''}${free.map((p) => `<div class=r><span>${escapeText(p.name)}</span><span>HP <input type=number id="h${p.id}" value=${p.hp == null ? p.max : Math.min(p.hp, p.max)}> <button data-click=addPC data-arg="${escapeText(p.id)}">Add</button></span></div>`).join('') || '<div class=mu>All party members are in (or add some on the Party tab).</div>'}<div class=r><select id=et style="flex:1">${Object.keys(
      templates(),
    )
      .map((k) => `<option>${escapeText(k)}</option>`)
      .join('')}</select><button data-click=addEnemy>Add enemy</button></div></div>`
  )
}
