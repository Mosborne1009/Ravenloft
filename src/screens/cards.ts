import { activeBattle } from '../state.ts'
import type { Actor } from '../../domain/model.ts'
import { slain, skipTurn, hidden, signedNumber } from '../selectors.ts'
import { state } from '../state.ts'
import { avatar, portraitKey } from './portraits.ts'
import { escapeText } from '../../views/text.ts'
import { healthBar, deathControls, conditionChips } from '../../views/combat.ts'

export function actorCard(c: Actor) {
  const id = c.id,
    gone = slain(c)
  return (
    `<div class="card ${activeBattle().turn == id ? 'turn' : ''} ${skipTurn(c) ? 'dn' : ''}" data-cid="${id}"><div class=r><b>${skipTurn(c) || activeBattle().rc || activeBattle().turn == id ? '' : `<span class=dh data-h="${id}" title="Drag to reorder">☰</span> `}${avatar((state.campaign.img || {})[portraitKey(c)], c.name, c.type)}${escapeText(c.name)}${hidden(c) ? ' <span title="Hidden from players">🙈</span>' : ''}</b><span class=mu>AC ${c.ac}${c.ir ? ` · 🎲${c.ir.r}${signedNumber(c.ir.b)}` : ''}</span><span><label style="margin:0;display:inline">Init <input type=number value=${c.init} data-change=setI data-arg="${escapeText(id)}"></label> <label style="margin:0;display:inline">Dex <input type=number value=${c.dx || 0} data-change=setD data-arg="${escapeText(id)}" style="width:56px"></label></span></div>${healthBar(c)}${deathControls(c, state.campaign.cur!)}<div class=r><span>${c.hp}/${c.max}${c.temp ? ` <span class=mu>+${c.temp} temp</span>` : ''}</span><span>${conditionChips(c, true)}</span></div>` +
    (c.lr != null
      ? `<div class=r><span class=mu>Legendary Resistance: ${c.lr}</span><button data-click=lr data-arg="${escapeText(id)}">Use one</button></div>`
      : '') +
    (c.note ? `<div class=mu>📝 ${escapeText(c.note)}</div>` : '') +
    (c.fled ? `<div class=mu>🏃 Fled the fight</div>` : '') +
    (c.type == 'en' && gone && (c.loot || []).length
      ? `<div class=mu>🧰 Loot: ${(c.loot ?? []).map((x) => escapeText(x.n)).join(', ')}</div>`
      : '') +
    (c.lm
      ? `<div class=r><span class=mu>Legendary actions: ${c.la}/${c.lm} (reset each round)</span><button data-click=la data-arg="${escapeText(id)}">Use one</button></div>`
      : '') +
    `<div class=r>${gone || c.fled ? '' : `<button class=p data-click=dm data-arg="${escapeText(id)}">Act</button>`}<button data-click=inf data-arg="${escapeText(id)}">Info</button>${c.type == 'en' && !gone ? `<button data-click=hn data-arg="${escapeText(id)}">${c.hn ? 'Reveal' : 'Hide name'}</button>` : ''}${gone || c.fled ? '' : `<button data-click=th data-arg="${escapeText(id)}">Temp HP</button><button data-click=cd data-arg="${escapeText(id)}">Cond</button>`}${gone ? '' : c.fled ? `<button data-click=rtn data-arg="${escapeText(id)}">Return</button>` : `<button data-click=dsg data-arg="${escapeText(id)}">Disengage</button><button data-click=flee data-arg="${escapeText(id)}">Flee</button>`}<button data-click=rm data-arg="${escapeText(id)}">✕</button></div></div>`
  )
}
