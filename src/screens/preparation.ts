import { state } from '../state.ts'
import { templates, monsterFeatures } from '../selectors.ts'
import { TPL } from '../../data/monsters.ts'
import { instances } from '../campaign/loot.ts'
import { escapeText } from '../../views/text.ts'
import { avatar } from './portraits.ts'
import { LL } from '../../data/items.ts'

export function preparationView() {
  const ed =
      state.editingEncounter && state.campaign.enc && state.campaign.enc[state.editingEncounter]
        ? state.editingEncounter
        : null,
    cnt: Record<string, number> = {}
  if (ed)
    state.campaign.enc[ed].forEach(([t, n]) => {
      cnt[t] = n
    })
  const et = state.editingTemplate && templates()[state.editingTemplate] ? state.editingTemplate : null,
    tv = et ? templates()[et] : [],
    isB = et && TPL[et] && !(state.campaign.tpl || {})[et],
    isO = et && TPL[et] && (state.campaign.tpl || {})[et]
  const key = ed || ''
  if (state.lootKey !== key) {
    state.lootDraft = ed
      ? ((state.campaign.loot || {})[ed] || []).map((x) => ({ n: x.n, d: x.d || '', e: x.e || '' }))
      : []
    state.lootKey = key
  }
  const inst: string[] = []
  Object.entries(cnt).forEach(([t, n]) => {
    if (n > 0) inst.push(...instances(t, n))
  })
  return (
    `<div class=card id=tform><h3>${et ? 'Editing enemy: ' + escapeText(et) : 'Custom enemy'}</h3><div class=fl><label>Name<input id=tn value="${escapeText(et || '')}"></label><label>HP<input id=th type=number inputmode=numeric value="${et ? tv[0] : ''}"></label><label>AC<input id=ta type=number inputmode=numeric value="${et ? tv[1] : ''}"></label><label>Initiative bonus<input id=ti type=number inputmode=numeric value="${et ? tv[2] || 0 : ''}"></label></div><label>Notes (attacks, traits, DCs)<textarea id=tnote rows=4>${et ? escapeText(monsterFeatures(et).t || '') : ''}</textarea></label><div class=r><button class=p data-click=addT>${et ? 'Save changes' : 'Save enemy'}</button>${et ? `<button data-k="${escapeText(et)}" data-click=pickImg>📷 ${(state.campaign.img || {})[et] ? 'Change' : 'Add'} portrait</button>${(state.campaign.img || {})[et] ? `<button data-k="${escapeText(et)}" data-click=delImg>Remove portrait</button>` : ''}${isB ? '' : `<button data-k="${escapeText(et)}" data-click=delT>${isO ? 'Reset to default' : 'Delete enemy'}</button>`}<button data-click=cancelTemplate>Cancel</button>` : ''}</div><div class=mu>Enter stats from your book once; they’re kept for every battle.</div></div><div class=card><h3>Enemy library</h3><input id=tq placeholder='Search enemies…' data-input=filterTemplates>${Object.keys(
      templates(),
    )
      .sort()
      .map((k) => {
        const v = templates()[k]
        return `<div class='r tr' data-n="${escapeText(k)}"><span>${avatar((state.campaign.img || {})[k], k, 'en')}<b>${escapeText(k)}</b> <span class=mu>HP ${v[0]} · AC ${v[1]}</span></span><button data-k="${escapeText(k)}" data-click=editT>Edit</button></div>`
      })
      .join(
        '',
      )}</div><div class=card><h3>Import monster library</h3><div class=mu>Choose a library file (.json) from Claude. It adds monsters and encounters and syncs to your other devices.</div><input type=file accept='.json,application/json' data-change=impF></div>` +
    `<div class=card><h3>${ed ? `Editing: ${escapeText(ed)}` : 'Build an encounter'}</h3>${ed ? `<input id=en value="${escapeText(ed)}" placeholder="Encounter name">` : `<input id=en placeholder="e.g. S1 – Death House: Cellar">`}<div class=g style="margin-top:8px">${Object.keys(
      templates(),
    )
      .map(
        (k) =>
          `<label style="display:flex;justify-content:space-between;align-items:center;color:var(--tx)">${escapeText(k)} <input type=number class=ec data-t="${escapeText(k)}" min=0 value=${cnt[k] || 0} data-input=lbSel></label>`,
      )
      .join(
        '',
      )}</div><h3 style='margin-top:14px'>Loot</h3><div id=lbl></div><div class=fl style='margin-top:6px'><label>Item<input id=li list=ldl autocomplete=off placeholder='Search items or "Scroll of Fireball"'></label><label>Dropped by<select id=le><option value="">Anywhere (not tied to an enemy)</option>${inst.map((x) => `<option>${escapeText(x)}</option>`).join('')}</select></label></div><div class=r><button data-click=addLoot>Add loot</button><button data-click=fillLoot>Autofill descriptions</button></div><datalist id=ldl>${LL.map((x) => `<option value="${escapeText(x)}">`).join('')}</datalist><div class=mu>Pick the enemy the item comes from. In battle, the loot shows on that enemy’s card once it is slain (DM only). Set the enemy counts above first so they appear in the list.</div>${ed ? `<div class=r><button class=p data-click=saveE>Save changes</button><button data-click=cancelE>Cancel</button></div>` : `<button class=p data-click=saveE>Save encounter</button>`}</div>` +
    Object.entries(state.campaign.enc || {})
      .map(
        ([k, v]) =>
          `<div class=card><div class=r><b>${escapeText(k)}</b><span><button data-click=editE data-k="${escapeText(k)}">Edit</button> <button data-click=delE data-k="${escapeText(k)}">Delete</button></span></div><div class=mu>${v.map((x) => x[1] + '× ' + escapeText(x[0])).join(', ')}${((state.campaign.loot || {})[k] || []).length ? ' · 🧰 ' + state.campaign.loot?.[k].length + ' loot' : ''}</div></div>`,
      )
      .join('')
  )
}
