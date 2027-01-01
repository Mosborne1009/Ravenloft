import { activeBattle } from '../state.ts'
import type { Id } from '../../domain/model.ts'
import { select, state, randomId } from '../state.ts'
import { parseAmount } from '../../domain/dice.ts'
import { nk, HNT, AC, TYPES } from '../../data/actions.ts'
import { SPL, SPF } from '../../data/spells.ts'
import { refresh } from '../refresh.ts'
import { showAlert as alert } from '../../views/dialog.ts'
import { findActor } from '../selectors.ts'
import * as health from '../../domain/health.ts'
import { saveCampaign } from '../persistence.ts'
import { criticalEffect } from '../screens/effects.ts'

export function rollAmount() {
  const e = select('#ma'),
    v = e.value.trim(),
    src = v && !/^\d+$/.test(v) ? v : state.spellDice
  if (!src) return
  const r = parseAmount(src)
  e.value = String(r)
  const h = select('#sph')
  if (h) h.dataset.r = ' · rolled ' + src + ' = ' + r
  showSpellHint()
}

export function showSpellHint() {
  const h = select('#sph')
  if (!h) return
  const k = nk(select('#mx').value),
    sp = SPL[k]
  h.textContent = sp
    ? 'Level ' +
      (sp.lv || 'cantrip') +
      (sp.d ? ' · ' + sp.d + ' ' + sp.t : '') +
      (sp.sv ? ' · ' + sp.sv : '') +
      (sp.k ? ' · concentration' : '') +
      (sp.note ? ' · ' + sp.note : '') +
      (h.dataset.r || '')
    : HNT[k] || ''
}

export function openAction(id: Id) {
  state.actionTarget = id
  refresh()
}

export function closeAction() {
  state.actionTarget = null
  refresh()
}

export function fillTargets() {
  const v = select('#mx').value,
    a = AC[v.trim().toLowerCase()]
  if (a) select('#mt').value = a.t
  const sp = SPF(v),
    sl = SPL[nk(v)]
  if (!a && HNT[nk(v)]) select('#mt').value = 'Other'
  select('#sph').dataset.r = ''
  state.spellDice = sl ? sl.d : ''
  if (state.autoEffect && !sp) {
    select('#ef').value = ''
    select('#er').value = ''
    state.autoEffect = false
  }
  if (sp || sl || HNT[nk(v)] || a) select('#ek').checked = false
  if (sl) {
    if (TYPES.includes(sl.t)) select('#mt').value = sl.t
    select('#ek').checked = sl.k
  }
  if (sp) {
    select('#ef').value = sp[1]
    select('#er').value = sp[2] == null ? '' : String(sp[2])
    select('#ek').checked = !!sp[3]
    state.autoEffect = true
  }
  showSpellHint()
}

export function graze() {
  if (!(parseAmount(select('#ma').value) > 0))
    return alert(
      'Enter the graze damage in Amount: the ability modifier you used for the attack (no other bonuses).',
    )
  state.grazing = 1
  try {
    applyAction()
  } finally {
    state.grazing = 0
  }
}

export function applyAction() {
  const ids = [...document.querySelectorAll<HTMLInputElement>('.mt2:checked')].map((x) => x.value)
  if (!ids.length) return alert('Pick at least one target.')
  const m: Record<string, number> = {}
  document.querySelectorAll<HTMLSelectElement>('.mm').forEach((x) => (m[x.dataset.i!] = +x.value))
  const cs = state.actionTarget == 'env' ? null : findActor(state.actionTarget),
    src = state.actionTarget == 'env' ? 'Environment/Unknown' : cs!.name,
    amt = parseAmount(select('#ma').value),
    ty = select('#mt').value,
    ffm = !!(select('#mf') && select('#mf').checked),
    act = select('#mx').value.trim() + (state.grazing ? ' (graze)' : ''),
    cr = select('#mc').checked && !state.grazing,
    ef = state.grazing ? '' : select('#ef').value.trim(),
    er = +select('#er').value,
    ek = state.grazing ? false : select('#ek').checked,
    nt: string[] = []
  if (ef) {
    if (ek && cs) {
      activeBattle().cs.forEach((x) => {
        x.conds = x.conds.filter((k) => k.cc != cs.id && !(x.id == cs.id && k.n == 'Concentrating'))
      })
      cs.conds.push({ n: 'Concentrating', d: null, s: cs.name, x: act || ef })
    }
    ids.forEach((id) => {
      const t = findActor(id)
      t.conds = t.conds.filter((k) => !(k.n == ef && k.s == src))
      t.conds.push({ n: ef, d: er > 0 ? er : null, s: src, cc: ek && cs ? cs.id : null, x: act || null })
    })
  }
  if (ek && cs && !ef) {
    activeBattle().cs.forEach((x) => {
      x.conds = x.conds.filter((k) => k.cc != cs.id && !(x.id == cs.id && k.n == 'Concentrating'))
    })
    cs.conds.push({ n: 'Concentrating', d: null, s: cs.name, x: act || 'spell' })
  }
  if (amt > 0 || (!ef && !(ek && cs)))
    ids.forEach((id) => {
      const target = findActor(id)
      const hit = health.resolveHit(target, {
        amount: amt,
        type: ty,
        multiplier: m[id] ?? 1,
        critical: cr,
        action: act,
      })
      if (!hit) return
      if (hit.needsRevival) {
        nt.push(
          target.name + ' is dead. Healing spells can’t help; Revivify (within 1 minute) or Raise Dead can.',
        )
        return
      }
      Object.assign(target, hit.changes)
      if (hit.dc) nt.push(target.name + ': concentration check, Con save DC ' + hit.dc)
      const friendly = ffm || (cs && target.id != cs.id && target.type == cs.type)
      activeBattle().log.push({
        r: activeBattle().round,
        src,
        tgt: target.name,
        amt: hit.amount!,
        ty,
        crit: cr,
        act,
        kill: hit.kill,
        gz: state.grazing ? 1 : 0,
        ff: ty != 'Healing' && friendly ? 1 : 0,
      })
    })
  if (cr && ty != 'Healing' && amt > 0) {
    state.criticalUntil = Date.now() + 4000
    activeBattle().fx = { id: randomId(), k: 'hit' }
  }
  state.actionTarget = null
  saveCampaign()
  if (cr && ty != 'Healing' && amt > 0) criticalEffect('hit')
  if (nt.length) alert(nt.join(' | '))
}

export function miss(cf?: number) {
  const cs = findActor(state.actionTarget),
    ids = [...document.querySelectorAll<HTMLInputElement>('.mt2:checked')].map((x) => findActor(x.value).name)
  activeBattle().log.push({
    r: activeBattle().round,
    src: cs.name,
    tgt: ids.join(', ') || '—',
    amt: 0,
    ty: 'Miss',
    act: (select('#mx').value.trim() + (cf === 1 ? ' (critical fail)' : '')).trim(),
  })
  if (cf === 1) activeBattle().fx = { id: randomId(), k: 'fail' }
  state.actionTarget = null
  saveCampaign()
  if (cf === 1) criticalEffect('fail')
}
